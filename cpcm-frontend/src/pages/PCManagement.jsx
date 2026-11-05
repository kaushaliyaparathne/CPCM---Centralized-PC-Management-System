
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Monitor,
  Search,
  MonitorCheck,
  MapPin,
  Trash2,
  Pencil,
  MonitorX,
  CircleHelp,
  CloudDownload,
  X,
  Save,
} from 'lucide-react'

const API_URL = 'http://localhost:5000/api/pcs'
const SYNC_URL = `${API_URL}/sync-meshcentral`
const AUTO_REFRESH_MS = 5000

const EMPTY_FORM = {
  pc_name: '',
  ip_address: '',
  location: '',
  os: 'Windows 11',
}

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-50'

const primaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60'

const secondaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60'

async function readResponse(response) {
  const data = await response.json().catch(() => ({}))

  if (!response.ok || data?.success === false) {
    throw new Error(
      data?.message ||
        data?.error ||
        `Request failed (HTTP ${response.status}).`,
    )
  }

  return data
}

function getPCArray(data) {
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.pcs)) return data.pcs
  if (Array.isArray(data?.data)) return data.data

  throw new Error('Unexpected PC list response from server.')
}

function getStatus(value) {
  const status = String(value || 'unknown').trim().toLowerCase()

  if (status === 'online') {
    return {
      label: 'Online',
      badge: 'bg-green-100 text-green-700',
      dot: 'bg-green-500',
    }
  }

  if (status === 'offline') {
    return {
      label: 'Offline',
      badge: 'bg-red-100 text-red-700',
      dot: 'bg-red-500',
    }
  }

  return {
    label: 'Unknown',
    badge: 'bg-amber-100 text-amber-700',
    dot: 'bg-amber-500',
  }
}

function formatLastSeen(value) {
  if (!value) return 'Never'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return String(value).replace('T', ' ').slice(0, 19)
  }

  return date.toLocaleString()
}

function SummaryCard({ title, count, description, icon, iconClass }) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">{title}</p>
        <span className={iconClass}>{icon}</span>
      </div>

      <p className="mt-3 text-3xl font-bold text-slate-900">{count}</p>
      <p className="mt-1 text-xs text-slate-400">{description}</p>
    </article>
  )
}

function PCManagement({
  pcs: suppliedPCs,
  loading: suppliedLoading = false,
  refreshing: suppliedRefreshing = false,
  onRefresh,
}) {
  const [localPCs, setLocalPCs] = useState([])
  const [localLoading, setLocalLoading] = useState(true)

  const [selectedIds, setSelectedIds] = useState([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  const [syncing, setSyncing] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)

  const [form, setForm] = useState({ ...EMPTY_FORM })
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const refreshInFlight = useRef(false)

  const useParentPCs =
    Array.isArray(suppliedPCs) && typeof onRefresh === 'function'

  const pcList = useParentPCs ? suppliedPCs : localPCs
  const loading = useParentPCs ? suppliedLoading : localLoading

  const loadPCs = useCallback(
    async (silent = false) => {
      if (refreshInFlight.current) return

      refreshInFlight.current = true

      if (!silent) {
        setError('')
        if (!useParentPCs) setLocalLoading(true)
      }

      try {
        if (useParentPCs) {
          const result = await onRefresh()

          if (result === false) {
            throw new Error('Unable to load PCs from the backend.')
          }

          return
        }

        const response = await fetch(API_URL, {
          cache: 'no-store',
        })

        const data = await readResponse(response)
        setLocalPCs(getPCArray(data))

        if (!silent) setError('')
      } catch (err) {
        if (!silent) {
          setError(err.message || 'Unable to load PCs.')
        }

        throw err
      } finally {
        refreshInFlight.current = false

        if (!useParentPCs && !silent) {
          setLocalLoading(false)
        }
      }
    },
    [onRefresh, useParentPCs],
  )

  // Load the PC list initially and reload it every 5 seconds.
  useEffect(() => {
    let cancelled = false

    const refresh = async (silent = false) => {
      if (cancelled || refreshInFlight.current) return

      try {
        await loadPCs(silent)
      } catch {
        // Silent automatic refresh errors do not interrupt the page.
      }
    }

    void refresh(false)

    const timerId = window.setInterval(() => {
      void refresh(true)
    }, AUTO_REFRESH_MS)

    return () => {
      cancelled = true
      window.clearInterval(timerId)
    }
  }, [loadPCs])

  // Remove selections for PCs that no longer exist.
  useEffect(() => {
    const currentIds = new Set(pcList.map((pc) => String(pc.id)))

    setSelectedIds((previous) =>
      previous.filter((id) => currentIds.has(String(id))),
    )
  }, [pcList])

  const onlineCount = pcList.filter(
    (pc) => getStatus(pc.status).label === 'Online',
  ).length

  const offlineCount = pcList.filter(
    (pc) => getStatus(pc.status).label === 'Offline',
  ).length

  const unknownCount = pcList.length - onlineCount - offlineCount

  const filteredPCs = useMemo(() => {
    const query = search.trim().toLowerCase()

    return pcList.filter((pc) => {
      const matchesSearch =
        !query ||
        [
          pc.pc_name,
          pc.ip_address,
          pc.location,
          pc.department,
          pc.os,
          pc.operating_system,
          pc.status,
          pc.last_seen,
        ].some((value) =>
          String(value ?? '').toLowerCase().includes(query),
        )

      const status = getStatus(pc.status).label.toLowerCase()
      const matchesStatus =
        statusFilter === 'all' || status === statusFilter

      return matchesSearch && matchesStatus
    })
  }, [pcList, search, statusFilter])

  function resetEditForm() {
    setEditingId(null)
    setForm({ ...EMPTY_FORM })
  }

  function handleChange(event) {
    const { name, value } = event.target

    setForm((current) => ({
      ...current,
      [name]: value,
    }))
  }

  // Manually synchronize the CPCM records with MeshCentral.
  async function handleSync() {
    setSyncing(true)
    setError('')
    setSuccess('')

    try {
      const response = await fetch(SYNC_URL, {
        method: 'POST',
      })

      const result = await readResponse(response)

      await loadPCs(true)

      const syncedCount =
        result.synced ??
        result.data?.synced ??
        result.data?.count

      setSuccess(
        typeof syncedCount === 'number'
          ? `MeshCentral sync completed. ${syncedCount} PC(s) synchronized.`
          : 'MeshCentral sync completed. PC list refreshed.',
      )
    } catch (err) {
      setError(
        err.message ||
          'Unable to synchronize PCs. Check the backend and MeshCentral connection.',
      )
    } finally {
      setSyncing(false)
    }
  }

  function handleEdit(pc) {
    if (pc.id === undefined || pc.id === null) {
      setError('This PC has no valid ID and cannot be edited.')
      return
    }

    setEditingId(pc.id)

    setForm({
      pc_name: pc.pc_name || '',
      ip_address: pc.ip_address || '',
      location: pc.location || '',
      os: pc.os || pc.operating_system || 'Other',
    })

    setError('')
    setSuccess('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function handleSaveEdit(event) {
    event.preventDefault()

    if (editingId === null) return

    const pcName = form.pc_name.trim()
    const ipAddress = form.ip_address.trim()
    const location = form.location.trim()

    if (!pcName || !ipAddress || !location || !form.os) {
      setError('Please fill in all required fields.')
      return
    }

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const response = await fetch(
        `${API_URL}/${encodeURIComponent(String(editingId))}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pc_name: pcName,
            ip_address: ipAddress,
            location,
            os: form.os,
            operating_system: form.os,
          }),
        },
      )

      await readResponse(response)

      resetEditForm()
      setSuccess('PC details updated successfully.')

      try {
        await loadPCs(true)
      } catch {
        setError(
          'PC was updated, but the list could not refresh automatically.',
        )
      }
    } catch (err) {
      setError(err.message || 'Unable to update PC details.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(pc) {
    if (pc.id === undefined || pc.id === null) {
      setError('This PC has no valid ID and cannot be deleted.')
      return
    }

    const confirmed = window.confirm(
      `Delete ${pc.pc_name || 'this PC'} from the CPCM database? This will not uninstall its MeshCentral agent.`,
    )

    if (!confirmed) return

    setDeletingId(pc.id)
    setError('')
    setSuccess('')

    try {
      const response = await fetch(
        `${API_URL}/${encodeURIComponent(String(pc.id))}`,
        { method: 'DELETE' },
      )

      await readResponse(response)

      if (String(editingId) === String(pc.id)) {
        resetEditForm()
      }

      setSelectedIds((previous) =>
        previous.filter((id) => String(id) !== String(pc.id)),
      )

      setSuccess('PC record deleted from CPCM.')

      try {
        await loadPCs(true)
      } catch {
        setError(
          'PC was deleted, but the list could not refresh automatically.',
        )
      }
    } catch (err) {
      setError(err.message || 'Unable to delete PC.')
    } finally {
      setDeletingId(null)
    }
  }

  const busy =
    loading ||
    suppliedRefreshing ||
    saving ||
    syncing ||
    deletingId !== null

  return (
    <section className="min-h-full space-y-6 bg-slate-50 p-4 text-slate-800 sm:p-6 lg:p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            PC Management
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Monitor laboratory computers and manage registered PC details.
          </p>

          <p className="mt-1 text-xs text-slate-400">
            Automatic list refresh: every 5 seconds
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleSync}
            disabled={busy}
            className={primaryButtonClass}
          >
            <CloudDownload
              size={17}
              className={syncing ? 'animate-pulse' : ''}
            />
            {syncing ? 'Syncing...' : 'Sync MeshCentral'}
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <p>{error}</p>

          <button
            type="button"
            onClick={() => setError('')}
            aria-label="Dismiss error"
            className="rounded p-1 hover:bg-red-100"
          >
            <X size={17} />
          </button>
        </div>
      )}

      {success && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
        >
          <p>{success}</p>

          <button
            type="button"
            onClick={() => setSuccess('')}
            aria-label="Dismiss success"
            className="rounded p-1 hover:bg-green-100"
          >
            <X size={17} />
          </button>
        </div>
      )}

      {editingId !== null && (
        <section className="rounded-xl border border-blue-200 bg-white p-5 shadow-sm">
          <div className="mb-5">
            <h2 className="text-lg font-bold text-slate-900">
              Edit PC Details
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Update the selected PC record. This does not change its
              MeshCentral agent settings.
            </p>
          </div>

          <form onSubmit={handleSaveEdit} className="space-y-5">
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
              <div>
                <label
                  htmlFor="pc_name"
                  className="mb-2 block text-sm font-semibold"
                >
                  PC Name *
                </label>

                <input
                  id="pc_name"
                  name="pc_name"
                  value={form.pc_name}
                  onChange={handleChange}
                  required
                  maxLength={100}
                  disabled={busy}
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="ip_address"
                  className="mb-2 block text-sm font-semibold"
                >
                  IP Address *
                </label>

                <input
                  id="ip_address"
                  name="ip_address"
                  value={form.ip_address}
                  onChange={handleChange}
                  required
                  maxLength={45}
                  disabled={busy}
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="location"
                  className="mb-2 block text-sm font-semibold"
                >
                  Location *
                </label>

                <input
                  id="location"
                  name="location"
                  value={form.location}
                  onChange={handleChange}
                  required
                  maxLength={150}
                  disabled={busy}
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="os"
                  className="mb-2 block text-sm font-semibold"
                >
                  Operating System *
                </label>

                <select
                  id="os"
                  name="os"
                  value={form.os}
                  onChange={handleChange}
                  required
                  disabled={busy}
                  className={inputClass}
                >
                  <option value="Windows 11">Windows 11</option>
                  <option value="Windows 10">Windows 10</option>
                  <option value="Linux">Linux</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={busy}
                className={primaryButtonClass}
              >
                <Save size={17} />
                {saving ? 'Saving...' : 'Save Changes'}
              </button>

              <button
                type="button"
                onClick={() => {
                  resetEditForm()
                  setError('')
                  setSuccess('')
                }}
                disabled={busy}
                className={secondaryButtonClass}
              >
                <X size={17} />
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Total PCs"
          count={pcList.length}
          description="Registered computers"
          icon={<Monitor size={22} />}
          iconClass="text-blue-600"
        />

        <SummaryCard
          title="Online PCs"
          count={onlineCount}
          description="Reported online"
          icon={<MonitorCheck size={22} />}
          iconClass="text-green-600"
        />

        <SummaryCard
          title="Offline PCs"
          count={offlineCount}
          description="Reported offline"
          icon={<MonitorX size={22} />}
          iconClass="text-red-600"
        />

        <SummaryCard
          title="Unknown PCs"
          count={unknownCount}
          description="Status not confirmed"
          icon={<CircleHelp size={22} />}
          iconClass="text-amber-600"
        />
      </div>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-200 px-5 py-5 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Laboratory PCs
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              PC records from CPCM and synchronized MeshCentral devices.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search PCs..."
                aria-label="Search PCs"
                className={`${inputClass} pl-9 sm:w-64`}
              />
            </div>

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              aria-label="Filter PCs by status"
              className={`${inputClass} sm:w-44`}
            >
              <option value="all">All statuses</option>
              <option value="online">Online</option>
              <option value="offline">Offline</option>
              <option value="unknown">Unknown</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div
            className="flex items-center justify-center gap-3 px-5 py-12"
            role="status"
          >
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-200 border-t-blue-600" />
            <p className="text-sm text-slate-500">
              Loading PC details...
            </p>
          </div>
        ) : filteredPCs.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <Monitor size={36} className="mx-auto mb-3 text-slate-300" />

            <h3 className="font-semibold text-slate-900">
              {search || statusFilter !== 'all'
                ? 'No matching PCs found'
                : 'No PCs registered yet'}
            </h3>

            <p className="mt-2 text-sm text-slate-500">
              {search || statusFilter !== 'all'
                ? 'Change the search or filter and try again.'
                : 'Install the MeshCentral agent on a lab PC, then click Sync MeshCentral.'}
            </p>
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[1100px] border-collapse text-left text-sm">
              <thead className="bg-slate-100">
                <tr>
                  {[
                    'ID',
                    'PC Name',
                    'IP Address',
                    'Location',
                    'Operating System',
                    'Status',
                    'Last Seen',
                    'Actions',
                  ].map((heading) => (
                    <th
                      key={heading}
                      className="px-5 py-4 text-xs font-semibold uppercase tracking-wide text-slate-500"
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200">
                {filteredPCs.map((pc, index) => {
                  const status = getStatus(pc.status)

                  return (
                    <tr
                      key={pc.id ?? pc.pc_name ?? index}
                      className="transition hover:bg-blue-50/50"
                    >
                      <td className="px-5 py-4 text-slate-500">
                        {pc.id ?? '—'}
                      </td>

                      <td className="px-5 py-4 font-semibold text-slate-800">
                        {pc.pc_name || 'Unnamed PC'}
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        {pc.ip_address || '—'}
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        <span className="inline-flex items-center gap-2">
                          <MapPin size={15} className="text-slate-400" />
                          {pc.location || pc.department || '—'}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        {pc.os || pc.operating_system || '—'}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${status.badge}`}
                        >
                          <span
                            className={`h-2 w-2 rounded-full ${status.dot}`}
                          />
                          {status.label}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-slate-500">
                        {formatLastSeen(pc.last_seen)}
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleEdit(pc)}
                            disabled={busy || pc.id == null}
                            className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-white px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
                          >
                            <Pencil size={13} />
                            Edit
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDelete(pc)}
                            disabled={busy || pc.id == null}
                            className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                          >
                            <Trash2 size={13} />
                            {String(deletingId) === String(pc.id)
                              ? 'Deleting...'
                              : 'Delete'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-col gap-2 border-t border-slate-200 px-5 py-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="text-slate-500">
            Showing {filteredPCs.length} of {pcList.length} PCs
          </p>

          <p className="font-semibold text-slate-700">
            {onlineCount} online · {offlineCount} offline · {unknownCount} unknown
          </p>
        </div>
      </section>
    </section>
  )
}

export default PCManagement
