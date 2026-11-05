
import { useCallback, useEffect, useMemo, useState } from 'react'

import {
  Monitor,
  MonitorCheck,
  MonitorX,
  MapPin,
  RefreshCw,
  Search,
  Power,
  RotateCcw,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Computer,
  X,
  Clock,
  CheckSquare,
  Square,
  Server,
  Activity,
} from 'lucide-react'

const API_URL = 'http://localhost:5000/api/pcs'
const POWER_API_URL = 'http://localhost:5000/api/power'

// ------------------------------
// HELPER FUNCTIONS
// ------------------------------

function getStatus(pc) {
  const status = String(pc.status || '').toLowerCase()

  if (status === 'online') return 'Online'
  if (status === 'offline') return 'Offline'

  return 'Unknown'
}

// ------------------------------
// STATUS BADGE
// ------------------------------

function StatusBadge({ status }) {
  const styles = {
    Online: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    Offline: 'bg-red-50 text-red-700 ring-red-600/20',
    Unknown: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  }

  const icons = {
    Online: MonitorCheck,
    Offline: MonitorX,
    Unknown: Monitor,
  }

  const Icon = icons[status] || Monitor

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
        styles[status] || styles.Unknown
      }`}
    >
      <Icon size={14} />
      {status}
    </span>
  )
}

// ------------------------------
// SUMMARY CARD
// ------------------------------

function StatCard({ title, value, icon: Icon, description, color }) {
  const colors = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-emerald-50 text-emerald-600',
    red: 'bg-red-50 text-red-600',
    gray: 'bg-slate-100 text-slate-600',
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>

          <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
            {value}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            {description}
          </p>
        </div>

        <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${colors[color] || colors.gray}`}>
          <Icon size={21} />
        </div>
      </div>
    </div>
  )
}

// ------------------------------
// MAIN COMPONENT
// ------------------------------

function PowerManagement({ authToken }) {
  const [pcs, setPcs] = useState([])
  const [selectedIds, setSelectedIds] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [action, setAction] = useState(null)
  const [processing, setProcessing] = useState(false)
  const [result, setResult] = useState(null)
  const [history, setHistory] = useState([])

  // ------------------------------
  // LOAD PCS
  // ------------------------------

  const loadPCs = useCallback(async () => {
    if (!authToken) {
      setPcs([])
      setError('Please log in again to load laboratory PCs.')
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    try {
      const response = await fetch(API_URL, {
        headers: {
          Authorization: `Bearer ${authToken}`,
          Accept: 'application/json',
        },
        cache: 'no-store',
      })

      if (!response.ok) {
        throw new Error(
          response.status === 401
            ? 'Your login session is invalid or expired. Please log in again.'
            : `Failed to load PCs. HTTP ${response.status}`
        )
      }

      const data = await response.json()

      if (!Array.isArray(data)) {
        throw new Error('The backend did not return a valid PC list.')
      }

      setPcs(data)

      const currentIds = new Set(data.map((pc) => String(pc.id)))

      setSelectedIds((previous) =>
        previous.filter((id) => currentIds.has(String(id)))
      )
    } catch (err) {
      setError(err.message || 'Unable to load laboratory PCs.')
    } finally {
      setLoading(false)
    }
  }, [authToken])

  useEffect(() => {
    loadPCs()
  }, [loadPCs])

  // ------------------------------
  // FILTER PCS
  // ------------------------------

  const filteredPCs = useMemo(() => {
    const query = search.trim().toLowerCase()

    if (!query) return pcs

    return pcs.filter((pc) => {
      const details = [
        pc.pc_name,
        pc.ip_address,
        pc.location,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()

      return details.includes(query)
    })
  }, [pcs, search])

  const selectedPCs = useMemo(
    () =>
      pcs.filter((pc) =>
        selectedIds.includes(String(pc.id))
      ),
    [pcs, selectedIds]
  )

  const visibleIds = useMemo(
    () => filteredPCs.map((pc) => String(pc.id)),
    [filteredPCs]
  )

  const selectedVisibleCount = visibleIds.filter((id) =>
    selectedIds.includes(id)
  ).length

  const allSelected =
    visibleIds.length > 0 &&
    selectedVisibleCount === visibleIds.length

  const someSelected =
    selectedVisibleCount > 0 && !allSelected

  // ------------------------------
  // COUNTS
  // ------------------------------

  const onlineCount = pcs.filter(
    (pc) => getStatus(pc) === 'Online'
  ).length

  const offlineCount = pcs.filter(
    (pc) => getStatus(pc) === 'Offline'
  ).length

  const unknownCount = pcs.length - onlineCount - offlineCount

  // ------------------------------
  // PC SELECTION
  // ------------------------------

  const togglePC = (id) => {
    const value = String(id)

    setSelectedIds((previous) =>
      previous.includes(value)
        ? previous.filter((selectedId) => selectedId !== value)
        : [...previous, value]
    )

    setResult(null)
  }

  const toggleVisiblePCs = () => {
    setSelectedIds((previous) => {
      const everyVisibleSelected =
        visibleIds.length > 0 &&
        visibleIds.every((id) => previous.includes(id))

      if (everyVisibleSelected) {
        return previous.filter((id) => !visibleIds.includes(id))
      }

      return [...new Set([...previous, ...visibleIds])]
    })

    setResult(null)
  }

  // ------------------------------
  // OPEN CONFIRMATION
  // ------------------------------

  const openConfirmation = (type) => {
    if (selectedPCs.length === 0) {
      setResult({
        type: 'warning',
        message: 'Please select one online PC first.',
      })
      return
    }

    if (selectedPCs.length !== 1) {
      setResult({
        type: 'warning',
        message: 'For safety, select only one PC for each power action.',
      })
      return
    }

    if (getStatus(selectedPCs[0]) !== 'Online') {
      setResult({
        type: 'error',
        message: 'The selected PC is not Online. No power request was sent.',
      })
      return
    }

    setResult(null)
    setAction(type)
  }

  // ------------------------------
  // CONFIRM POWER ACTION
  // ------------------------------

  const confirmAction = async () => {
    if (!action || selectedPCs.length !== 1 || processing) return

    const pc = selectedPCs[0]

    if (getStatus(pc) !== 'Online') {
      setResult({
        type: 'error',
        message: 'The selected PC is not Online. No request was sent.',
      })
      setAction(null)
      return
    }

    if (!authToken) {
      setResult({
        type: 'error',
        message: 'Your login session is missing. Please log in again.',
      })
      setAction(null)
      return
    }

    setProcessing(true)
    setResult(null)

    try {
      const response = await fetch(
        `${POWER_API_URL}/${encodeURIComponent(pc.id)}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            action,
            confirm: true,
          }),
        }
      )

      const data = await response.json().catch(() => ({}))

      if (!response.ok || data.success !== true) {
        throw new Error(
          data.message || `Power request failed. HTTP ${response.status}`
        )
      }

      setHistory((previous) => [
        {
          id: `${Date.now()}-${Math.random()}`,
          action,
          pc_name: pc.pc_name,
          ip_address: pc.ip_address,
          time: new Date().toLocaleString(),
          status: 'Request accepted',
        },
        ...previous,
      ].slice(0, 10))

      setResult({
        type: 'success',
        message: data.message || `${action} request sent to ${pc.pc_name}.`,
      })

      window.setTimeout(() => {
        loadPCs()
      }, 3000)

    } catch (err) {
      setResult({
        type: 'error',
        message: err.message || 'The power request failed.',
      })
    } finally {
      setProcessing(false)
      setAction(null)
    }
  }

  // ------------------------------
  // UI
  // ------------------------------

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-7">

        {/* HEADER */}

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-blue-600">
              <Power size={17} />
              <span>CPCM / Power Management</span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Remote Power Control
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              Manage shutdown and restart requests for laboratory computers.
            </p>
          </div>

          <button
            type="button"
            onClick={loadPCs}
            disabled={loading || processing}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={loading ? 'animate-spin' : ''}
            />
            Refresh PCs
          </button>
        </div>

        {/* SECURITY NOTICE */}

        <div className="flex items-start gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-blue-600">
            <ShieldCheck size={21} />
          </div>

          <div>
            <p className="font-semibold text-blue-900">
              Protected Remote Power Control
            </p>

            <p className="mt-1 text-sm leading-6 text-blue-800">
              Commands are sent through the authenticated backend to MeshCentral.
              Only manage laboratory computers you are authorized to control.
            </p>
          </div>
        </div>

        {/* STATISTICS */}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="Registered PCs"
            value={pcs.length}
            icon={Computer}
            description="Total registered computers"
            color="blue"
          />

          <StatCard
            title="Online"
            value={onlineCount}
            icon={MonitorCheck}
            description="Currently reported online"
            color="green"
          />

          <StatCard
            title="Offline"
            value={offlineCount}
            icon={MonitorX}
            description="Currently reported offline"
            color="red"
          />

          <StatCard
            title="Unknown"
            value={unknownCount}
            icon={Activity}
            description="Status not confirmed"
            color="gray"
          />
        </div>

        {/* PC SELECTION */}

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Select Target PC
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Choose one online computer for a shutdown or restart request.
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative sm:w-72">
                  <Search
                    size={17}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />

                  <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search PC, IP or location..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-blue-400 focus:bg-white focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <button
                  type="button"
                  onClick={toggleVisiblePCs}
                  disabled={loading || visibleIds.length === 0}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-700 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {allSelected ? (
                    <Square size={16} />
                  ) : (
                    <CheckSquare size={16} />
                  )}

                  {allSelected ? 'Deselect Visible' : 'Select Visible'}
                </button>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
                {selectedIds.length} Selected
              </span>

              <span className="text-xs text-slate-500">
                {filteredPCs.length} computers shown
              </span>
            </div>
          </div>

          {/* ERROR */}

          {error && (
            <div className="m-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4">
              <XCircle size={20} className="mt-0.5 shrink-0 text-red-600" />

              <div className="flex-1">
                <p className="text-sm font-semibold text-red-800">
                  Could not load PCs
                </p>

                <p className="mt-1 text-sm text-red-700">
                  {error}
                </p>
              </div>

              <button
                type="button"
                onClick={loadPCs}
                className="text-sm font-semibold text-red-700 underline"
              >
                Retry
              </button>
            </div>
          )}

          {/* PC TABLE */}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead className="bg-slate-50">
                <tr className="border-y border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                  <th className="w-12 px-5 py-4">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      ref={(element) => {
                        if (element) element.indeterminate = someSelected
                      }}
                      onChange={toggleVisiblePCs}
                      disabled={loading || visibleIds.length === 0}
                      aria-label="Select all visible PCs"
                      className="h-4 w-4 cursor-pointer accent-blue-600"
                    />
                  </th>

                  <th className="px-5 py-4 font-semibold">PC Name</th>
                  <th className="px-5 py-4 font-semibold">IP Address</th>
                  <th className="px-5 py-4 font-semibold">Location</th>
                  <th className="px-5 py-4 font-semibold">Status</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-12 text-center">
                      <div className="inline-flex items-center gap-2 text-sm text-slate-500">
                        <RefreshCw size={18} className="animate-spin" />
                        Loading laboratory PCs...
                      </div>
                    </td>
                  </tr>
                ) : filteredPCs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-12 text-center">
                      <Computer size={32} className="mx-auto text-slate-300" />

                      <p className="mt-3 font-semibold text-slate-700">
                        No PCs found
                      </p>

                      <p className="mt-1 text-sm text-slate-500">
                        {search
                          ? 'Try a different search term.'
                          : 'No computers are available from the backend.'}
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredPCs.map((pc) => {
                    const status = getStatus(pc)
                    const id = String(pc.id)
                    const isSelected = selectedIds.includes(id)

                    return (
                      <tr
                        key={id}
                        className={`transition hover:bg-slate-50 ${
                          isSelected ? 'bg-blue-50/50' : ''
                        }`}
                      >
                        <td className="px-5 py-4">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => togglePC(pc.id)}
                            aria-label={`Select ${pc.pc_name || 'PC'}`}
                            className="h-4 w-4 cursor-pointer accent-blue-600"
                          />
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                              <Monitor size={19} />
                            </div>

                            <div>
                              <p className="font-semibold text-slate-900">
                                {pc.pc_name || 'Unnamed PC'}
                              </p>

                              <p className="mt-0.5 text-xs text-slate-400">
                                ID: {pc.id}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-4 text-sm text-slate-600">
                          {pc.ip_address || 'Not available'}
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex items-center gap-1.5 text-sm text-slate-600">
                            <MapPin size={15} className="shrink-0 text-slate-400" />
                            {pc.location || 'Not assigned'}
                          </div>
                        </td>

                        <td className="px-5 py-4">
                          <StatusBadge status={status} />
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* POWER ACTIONS */}

          <div className="flex flex-col gap-4 border-t border-slate-200 bg-slate-50 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-slate-800">
                Power Actions
              </p>

              <p className="mt-1 text-sm text-slate-500">
                {selectedIds.length === 1
                  ? 'One PC selected.'
                  : 'Select exactly one PC to enable power actions.'}
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => openConfirmation('restart')}
                disabled={selectedIds.length !== 1 || processing || loading}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-200 bg-white px-5 py-2.5 text-sm font-semibold text-amber-700 transition hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <RotateCcw size={16} />
                Restart
              </button>

              <button
                type="button"
                onClick={() => openConfirmation('shutdown')}
                disabled={selectedIds.length !== 1 || processing || loading}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Power size={16} />
                Shutdown
              </button>
            </div>
          </div>
        </section>

        {/* RESULT MESSAGE */}

        {result && (
          <div
            role="status"
            className={`flex items-start gap-3 rounded-xl border p-4 ${
              result.type === 'warning'
                ? 'border-amber-200 bg-amber-50'
                : result.type === 'error'
                  ? 'border-red-200 bg-red-50'
                  : 'border-emerald-200 bg-emerald-50'
            }`}
          >
            {result.type === 'warning' ? (
              <AlertTriangle size={20} className="mt-0.5 shrink-0 text-amber-600" />
            ) : result.type === 'error' ? (
              <XCircle size={20} className="mt-0.5 shrink-0 text-red-600" />
            ) : (
              <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-emerald-600" />
            )}

            <p className="flex-1 text-sm text-slate-700">
              {result.message}
            </p>

            <button
              type="button"
              onClick={() => setResult(null)}
              aria-label="Dismiss message"
              className="text-slate-500 hover:text-slate-800"
            >
              <X size={18} />
            </button>
          </div>
        )}

        {/* ACTION HISTORY */}

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-3 border-b border-slate-200 p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
              <Clock size={20} />
            </div>

            <div>
              <h2 className="font-bold text-slate-900">
                Recent Action History
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Recent power requests from this session.
              </p>
            </div>
          </div>

          {history.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <Clock size={28} className="mx-auto text-slate-300" />

              <p className="mt-3 text-sm font-semibold text-slate-700">
                No actions recorded yet
              </p>

              <p className="mt-1 text-sm text-slate-500">
                Power requests will appear here after they are accepted.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {history.map((entry) => (
                <div
                  key={entry.id}
                  className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                        entry.action === 'shutdown'
                          ? 'bg-red-50 text-red-600'
                          : 'bg-amber-50 text-amber-600'
                      }`}
                    >
                      {entry.action === 'shutdown' ? (
                        <Power size={18} />
                      ) : (
                        <RotateCcw size={18} />
                      )}
                    </div>

                    <div>
                      <p className="font-semibold capitalize text-slate-900">
                        {entry.action} — {entry.pc_name}
                      </p>

                      <p className="mt-1 text-sm text-slate-500">
                        {entry.ip_address || 'IP unavailable'}
                      </p>

                      <p className="mt-1 text-xs text-slate-400">
                        {entry.time}
                      </p>
                    </div>
                  </div>

                  <span className="w-fit rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                    {entry.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* SECURITY FOOTER */}

        <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <ShieldCheck size={20} className="mt-0.5 shrink-0 text-slate-500" />

          <div>
            <p className="text-sm font-semibold text-slate-800">
              Remote Management Notice
            </p>

            <p className="mt-1 text-sm leading-6 text-slate-500">
              Only manage authorized laboratory computers. A successful API
              response confirms that the request was accepted; it does not
              independently confirm that the computer has completed the action.
            </p>
          </div>
        </div>
      </div>

      {/* CONFIRMATION MODAL */}

      {action && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !processing) {
              setAction(null)
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="power-confirm-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div
              className={`flex h-12 w-12 items-center justify-center rounded-xl ${
                action === 'shutdown'
                  ? 'bg-red-50 text-red-600'
                  : 'bg-amber-50 text-amber-600'
              }`}
            >
              {action === 'shutdown' ? (
                <Power size={24} />
              ) : (
                <RotateCcw size={24} />
              )}
            </div>

            <h2
              id="power-confirm-title"
              className="mt-4 text-xl font-bold text-slate-900"
            >
              Confirm {action === 'shutdown' ? 'Shutdown' : 'Restart'}
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-600">
              You selected{' '}
              <strong>{selectedPCs[0]?.pc_name || 'one PC'}</strong>.
              Are you sure you want to send the{' '}
              {action === 'shutdown' ? 'shutdown' : 'restart'} request?
            </p>

            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3">
              <p className="text-sm font-semibold text-amber-900">
                Please confirm carefully
              </p>

              <p className="mt-1 text-sm leading-6 text-amber-800">
                This action can interrupt the selected computer and its user.
                Save any work before continuing.
              </p>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setAction(null)}
                disabled={processing}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={confirmAction}
                disabled={processing}
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition disabled:opacity-50 ${
                  action === 'shutdown'
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-amber-600 hover:bg-amber-700'
                }`}
              >
                {processing && (
                  <RefreshCw size={16} className="animate-spin" />
                )}

                {processing
                  ? 'Processing...'
                  : `Confirm ${action === 'shutdown' ? 'Shutdown' : 'Restart'}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default PowerManagement
