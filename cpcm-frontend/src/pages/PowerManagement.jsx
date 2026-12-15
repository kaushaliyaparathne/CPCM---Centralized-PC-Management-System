import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import {
  Monitor,
  MonitorCheck,
  MonitorX,
  RefreshCw,
  Search,
  Power,
  RotateCcw,
  ShieldCheck,
  XCircle,
  Computer,
  Clock,
  CheckSquare,
  Square,
  CircleHelp,
} from 'lucide-react'

import { useAlert } from '../context/AlertContext'
import {
  LocationLabel,
  SlotBadge,
  getLocationSummary,
  getPCSearchText,
} from './PCLocationInfo'

const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '')

const PC_API_URL = `${API_URL}/api/pcs`
const POWER_API_URL = `${API_URL}/api/power`

const PC_STATUS_TABS = [
  { value: 'all', label: 'All' },
  { value: 'online', label: 'Online' },
  { value: 'offline', label: 'Offline' },
]

// ==========================================
// COMMON CPCM DESIGN
// ==========================================

const commonCard =
  'rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800'

const brandIconBox =
  'bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400'

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:focus:ring-blue-500/20'

const secondaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'

// ==========================================
// STAT CARD STYLES
// ==========================================

const statStyles = {
  blue: {
    card: 'border-blue-100 bg-blue-50 dark:border-blue-500/20 dark:bg-blue-500/10',
    icon: 'bg-white text-blue-600 dark:bg-blue-500/20 dark:text-blue-300',
    text: 'text-blue-700 dark:text-blue-300',
    bar: 'bg-blue-500',
    track: 'bg-blue-100 dark:bg-blue-500/20',
  },
  green: {
    card: 'border-emerald-100 bg-emerald-50 dark:border-emerald-500/20 dark:bg-emerald-500/10',
    icon: 'bg-white text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300',
    text: 'text-emerald-700 dark:text-emerald-300',
    bar: 'bg-emerald-500',
    track: 'bg-emerald-100 dark:bg-emerald-500/20',
  },
  red: {
    card: 'border-rose-100 bg-rose-50 dark:border-rose-500/20 dark:bg-rose-500/10',
    icon: 'bg-white text-rose-600 dark:bg-rose-500/20 dark:text-rose-300',
    text: 'text-rose-700 dark:text-rose-300',
    bar: 'bg-rose-500',
    track: 'bg-rose-100 dark:bg-rose-500/20',
  },
  amber: {
    card: 'border-amber-100 bg-amber-50 dark:border-amber-500/20 dark:bg-amber-500/10',
    icon: 'bg-white text-amber-600 dark:bg-amber-500/20 dark:text-amber-300',
    text: 'text-amber-700 dark:text-amber-300',
    bar: 'bg-amber-500',
    track: 'bg-amber-100 dark:bg-amber-500/20',
  },
}

// ==========================================
// HELPER FUNCTIONS
// ==========================================

function getStatus(pc) {
  const status = String(pc.status || '').toLowerCase()

  if (status === 'online') return 'Online'
  if (status === 'offline') return 'Offline'

  return 'Unknown'
}

// PC ICON COLOR BASED ON STATUS

function getPCIconStyle(pc) {
  const status = getStatus(pc)

  if (status === 'Online') {
    return 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400'
  }

  if (status === 'Offline') {
    return 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400'
  }

  return 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400'
}

function getPCArray(data) {
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.data)) return data.data
  if (Array.isArray(data?.pcs)) return data.pcs

  throw new Error(
    data?.message || 'The backend returned an unexpected PC list.'
  )
}

// Numeric display id of a PC. It is only used for ordering the list;
// the real database `id` is never changed and is still sent to the API.
// Falls back to the real id when display_id is missing.
function getPCDisplayId(pc) {
  const raw = pc?.display_id ?? pc?.displayId ?? pc?.id
  const value = Number(raw)

  return Number.isFinite(value) ? value : Number.MAX_SAFE_INTEGER
}

// Ascending by display_id (real id only breaks ties).
function comparePCsByDisplayId(a, b) {
  const diff = getPCDisplayId(a) - getPCDisplayId(b)

  if (diff !== 0) return diff

  const idA = Number(a?.id)
  const idB = Number(b?.id)

  if (Number.isFinite(idA) && Number.isFinite(idB)) {
    return idA - idB
  }

  return String(a?.id ?? '').localeCompare(
    String(b?.id ?? ''),
    undefined,
    { numeric: true, sensitivity: 'base' },
  )
}

// ==========================================
// STATUS BADGE
// ==========================================

function StatusBadge({ status }) {
  const styles = {
    Online:
      'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400',
    Offline:
      'border border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400',
    Unknown:
      'border border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-400',
  }

  const dots = {
    Online: 'bg-emerald-500',
    Offline: 'bg-rose-500',
    Unknown: 'bg-amber-500',
  }

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${
        styles[status] || styles.Unknown
      }`}
    >
      <span className={`h-2 w-2 rounded-full ${dots[status] || dots.Unknown}`} />
      {status}
    </span>
  )
}

// ==========================================
// STATUS FILTER (All / Online / Offline)
// ==========================================

function StatusFilter({ value, onChange, counts }) {
  return (
    <div
      role="group"
      aria-label="Filter computers by status"
      className="inline-flex gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-700/60"
    >
      {PC_STATUS_TABS.map(option => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          aria-pressed={value === option.value}
          className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
            value === option.value
              ? 'bg-white text-blue-700 shadow-sm dark:bg-slate-800 dark:text-blue-300'
              : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          {option.label}
          <span className="ml-1.5 text-slate-400 dark:text-slate-500">
            {counts[option.value]}
          </span>
        </button>
      ))}
    </div>
  )
}

// ==========================================
// SUMMARY CARD
// ==========================================

function StatCard({ title, value, icon: Icon, description, color, share }) {
  const styles = statStyles[color]

  return (
    <article className={`rounded-xl border p-5 ${styles.card}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`text-sm font-medium ${styles.text}`}>{title}</p>

          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {value}
          </p>
        </div>

        <span
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${styles.icon}`}
        >
          <Icon size={22} strokeWidth={1.9} />
        </span>
      </div>

      <div className="mt-4">
        <div
          className={`h-1.5 w-full overflow-hidden rounded-full ${styles.track}`}
          role="progressbar"
          aria-valuenow={share}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${title} share`}
        >
          <div
            className={`h-full rounded-full transition-all duration-500 ${styles.bar}`}
            style={{ width: `${share}%` }}
          />
        </div>

        <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
          {description}
        </p>
      </div>
    </article>
  )
}

// ==========================================
// MAIN COMPONENT
// ==========================================

function PowerManagement({ authToken, onLogout }) {
  const { showAlert, showConfirm } = useAlert()

  const [pcs, setPcs] = useState([])
  const [selectedIds, setSelectedIds] = useState([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [action, setAction] = useState(null)
  const [processing, setProcessing] = useState(false)
  const [history, setHistory] = useState([])

  const reloadTimer = useRef(null)
  const mountedRef = useRef(true)

  // ==========================================
  // CLEANUP
  // ==========================================

  useEffect(() => {
    mountedRef.current = true

    return () => {
      mountedRef.current = false
      window.clearTimeout(reloadTimer.current)
    }
  }, [])

  // ==========================================
  // LOAD PCs
  // ==========================================

  const loadPCs = useCallback(async () => {
    if (!authToken) {
      setPcs([])
      setError('Please log in again to load laboratory PCs.')
      setLoading(false)
      return false
    }

    setLoading(true)
    setError('')

    try {
      const response = await fetch(PC_API_URL, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${authToken}`,
          Accept: 'application/json',
        },
        cache: 'no-store',
      })

      if (response.status === 401) {
        onLogout?.()
        return false
      }

      if (response.status === 403) {
        throw new Error(
          'Access denied. Admin permission is required.'
        )
      }

      if (!response.ok) {
        throw new Error(
          `Failed to load PCs. HTTP ${response.status}`
        )
      }

      const data = await response.json()

      if (data?.success === false) {
        throw new Error(
          data.message || 'Failed to load PC details.'
        )
      }

      const pcList = getPCArray(data)

      if (!mountedRef.current) return false

      setPcs(pcList)

      const currentIds = new Set(
        pcList.map(pc => String(pc.id))
      )

      setSelectedIds(previous =>
        previous.filter(id => currentIds.has(String(id)))
      )

      return true
    } catch (err) {
      if (!mountedRef.current) return false

      console.error('Power Management PC loading error:', err)

      setError(
        err.message || 'Unable to load laboratory PCs.'
      )

      return false
    } finally {
      if (mountedRef.current) {
        setLoading(false)
      }
    }
  }, [authToken, onLogout])

  useEffect(() => {
    loadPCs()
  }, [loadPCs])

  // ==========================================
  // COUNTS
  // ==========================================

  const statusCounts = useMemo(() => {
    const online = pcs.filter(pc => getStatus(pc) === 'Online').length
    const offline = pcs.filter(pc => getStatus(pc) === 'Offline').length

    return {
      all: pcs.length,
      online,
      offline,
      unknown: pcs.length - online - offline,
    }
  }, [pcs])

  const onlineCount = statusCounts.online
  const offlineCount = statusCounts.offline
  const unknownCount = statusCounts.unknown
  const totalCount = statusCounts.all

  const percent = value =>
    totalCount > 0
      ? Math.round((value / totalCount) * 100)
      : 0

  // ==========================================
  // FILTER + SORT PCs
  // Status: All / Online / Offline.
  // Search: name, IP, table, slot, OS.
  // Order: display_id ascending.
  // ==========================================

  const filteredPCs = useMemo(() => {
    const query = search.trim().toLowerCase()

    const list = pcs.filter(pc => {
      const status = getStatus(pc)

      if (statusFilter === 'online' && status !== 'Online') return false
      if (statusFilter === 'offline' && status !== 'Offline') return false

      if (!query) return true

      return getPCSearchText(pc).includes(query)
    })

    return [...list].sort(comparePCsByDisplayId)
  }, [pcs, search, statusFilter])

  const selectedPCs = useMemo(
    () =>
      pcs.filter(pc =>
        selectedIds.includes(String(pc.id))
      ),
    [pcs, selectedIds]
  )

  const visibleIds = useMemo(
    () => filteredPCs.map(pc => String(pc.id)),
    [filteredPCs]
  )

  const selectedVisibleCount = visibleIds.filter(id =>
    selectedIds.includes(id)
  ).length

  const allSelected =
    visibleIds.length > 0 &&
    selectedVisibleCount === visibleIds.length

  const someSelected =
    selectedVisibleCount > 0 && !allSelected

  const filtersActive = Boolean(search.trim()) || statusFilter !== 'all'

  // ==========================================
  // PC SELECTION
  // ==========================================

  const togglePC = id => {
    const value = String(id)

    setSelectedIds(previous =>
      previous.includes(value)
        ? previous.filter(selectedId => selectedId !== value)
        : [...previous, value]
    )
  }

  const toggleVisiblePCs = () => {
    setSelectedIds(previous => {
      const everyVisibleSelected =
        visibleIds.length > 0 &&
        visibleIds.every(id => previous.includes(id))

      if (everyVisibleSelected) {
        return previous.filter(id => !visibleIds.includes(id))
      }

      return [...new Set([...previous, ...visibleIds])]
    })
  }

  // ==========================================
  // POWER REQUEST
  // Supports both single and bulk requests
  // ==========================================

  const sendPowerRequest = async (type, targets) => {
    if (!authToken) {
      showAlert(
        'Your login session is missing. Please log in again.',
        'error'
      )
      return
    }

    if (!targets.length) {
      showAlert('Please select at least one PC.', 'warning')
      return
    }

    setProcessing(true)
    setAction(type)

    try {
      const isBulk = targets.length > 1

      const endpoint = isBulk
        ? `${POWER_API_URL}/bulk`
        : `${POWER_API_URL}/${encodeURIComponent(targets[0].id)}`

      const requestBody = isBulk
        ? {
            pcIds: targets.map(pc => Number(pc.id)),
            action: type,
            confirm: true,
          }
        : {
            action: type,
            confirm: true,
          }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
          Accept: 'application/json',
        },
        body: JSON.stringify(requestBody),
      })

      const data = await response.json().catch(() => ({}))

      if (response.status === 401) {
        onLogout?.()
        return
      }

      if (response.status === 403) {
        throw new Error(
          data.message || 'Admin permission is required.'
        )
      }

      // Record individual results returned by the backend.
      if (Array.isArray(data.results)) {
        const entries = data.results.map((result, index) => {
          const pc = targets.find(
            item => Number(item.id) === Number(result.pcId)
          )

          return {
            id: `${Date.now()}-${index}-${Math.random()}`,
            action: type,
            pc_name: result.pc || pc?.pc_name || `PC ${result.pcId}`,
            ip_address: pc?.ip_address || '',
            place: pc ? getLocationSummary(pc) : '',
            time: new Date().toLocaleString(),
            status: result.success ? 'Request accepted' : 'Failed',
            message: result.message || '',
          }
        })

        if (mountedRef.current) {
          setHistory(previous =>
            [...entries, ...previous].slice(0, 50)
          )
        }
      } else if (data.success === true) {
        const pc = targets[0]

        if (mountedRef.current) {
          setHistory(previous => [
            {
              id: `${Date.now()}-${Math.random()}`,
              action: type,
              pc_name: data.pc || pc.pc_name,
              ip_address: pc.ip_address || '',
              place: getLocationSummary(pc),
              time: new Date().toLocaleString(),
              status: 'Request accepted',
              message: data.message || '',
            },
            ...previous,
          ].slice(0, 50))
        }
      }

      // Handle bulk result
      if (Array.isArray(data.results)) {
        const successful = Number(data.successful || 0)
        const failed = Number(data.failed || 0)

        if (successful > 0) {
          showAlert(
            `${type.toUpperCase()} completed: ${successful} successful, ${failed} failed.`,
            failed > 0 ? 'warning' : 'success'
          )
        } else {
          showAlert(
            data.message || 'All selected PC power requests failed.',
            'error'
          )
        }

        // Refresh after commands have been sent.
        window.clearTimeout(reloadTimer.current)

        reloadTimer.current = window.setTimeout(() => {
          if (mountedRef.current) loadPCs()
        }, 3000)

        return
      }

      // Handle single PC result
      if (!response.ok || data.success !== true) {
        throw new Error(
          data.message ||
          `Power request failed. HTTP ${response.status}`
        )
      }

      showAlert(
        data.message || `${type} request sent successfully.`,
        'success'
      )

      window.clearTimeout(reloadTimer.current)

      reloadTimer.current = window.setTimeout(() => {
        if (mountedRef.current) loadPCs()
      }, 3000)

    } catch (err) {
      if (!mountedRef.current) return

      console.error('Power request error:', err)

      showAlert(
        err.message || 'The power request failed.',
        'error'
      )
    } finally {
      if (mountedRef.current) {
        setProcessing(false)
        setAction(null)
      }
    }
  }

  // ==========================================
  // POWER ACTION
  // ==========================================

  const handlePowerAction = async type => {
    if (processing) return

    if (selectedPCs.length === 0) {
      showAlert(
        'Please select at least one PC.',
        'warning'
      )
      return
    }

    // Do not silently exclude offline PCs.
    const onlineTargets = selectedPCs.filter(
      pc => getStatus(pc) === 'Online'
    )

    const offlineTargets = selectedPCs.filter(
      pc => getStatus(pc) !== 'Online'
    )

    if (onlineTargets.length === 0) {
      showAlert(
        'None of the selected PCs are Online. No power request was sent.',
        'error'
      )
      return
    }

    const label = type === 'shutdown' ? 'Shutdown' : 'Restart'

    const isBulk = onlineTargets.length > 1

    const targetDescription = isBulk
      ? `You selected ${selectedPCs.length} PCs. ${onlineTargets.length} are Online and ${offlineTargets.length} are Offline or Unknown.`
      : `You selected ${onlineTargets[0].pc_name || 'one PC'} (${getLocationSummary(onlineTargets[0])}).`

    const offlineNotice = offlineTargets.length > 0
      ? `\n\n${offlineTargets.length} Offline/Unknown PCs will not receive a command.`
      : ''

    const confirmed = await showConfirm({
      title: `Confirm ${label}`,
      message:
        `${targetDescription}\n\n` +
        `Are you sure you want to ${type} ${onlineTargets.length} online PC(s)?` +
        offlineNotice +
        '\n\nSave any work before continuing.',
      confirmText: `Confirm ${label}`,
      cancelText: 'Cancel',
      type: 'warning',
      danger: type === 'shutdown',
    })

    if (!confirmed) return

    if (!mountedRef.current) return

    await sendPowerRequest(type, onlineTargets)
  }

  // ==========================================
  // UI
  // ==========================================

  return (
    <main className="min-w-0 space-y-6 bg-slate-50 p-4 text-slate-800 sm:p-6 lg:p-7 dark:bg-slate-900 dark:text-slate-200">

      {/* PAGE HEADER */}

      <section className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Power Management
          </h1>

          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Manage shutdown and restart requests for laboratory computers.
          </p>
        </div>

        <button
          type="button"
          onClick={loadPCs}
          disabled={loading || processing}
          className={`${secondaryButtonClass} shrink-0`}
        >
          <RefreshCw
            size={16}
            className={loading ? 'animate-spin' : ''}
          />
          Refresh PCs
        </button>
      </section>

      {/* SECURITY NOTICE */}

      <section className="flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50 p-4 dark:border-blue-500/20 dark:bg-blue-500/10">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-blue-600 dark:bg-blue-500/20 dark:text-blue-300">
          <ShieldCheck size={21} />
        </div>

        <div>
          <p className="font-semibold text-blue-900 dark:text-blue-200">
            Protected Remote Power Control
          </p>

          <p className="mt-1 text-sm leading-6 text-blue-800 dark:text-blue-300">
            Commands are sent through the authenticated backend to MeshCentral.
            Only manage laboratory computers you are authorized to control.
          </p>
        </div>
      </section>

      {/* STATISTICS */}

      <section
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        aria-label="PC statistics"
      >
        <StatCard
          title="Registered PCs"
          value={totalCount}
          icon={Computer}
          description="Total registered computers"
          color="blue"
          share={totalCount > 0 ? 100 : 0}
        />

        <StatCard
          title="Online"
          value={onlineCount}
          icon={MonitorCheck}
          description={`${percent(onlineCount)}% of all PCs`}
          color="green"
          share={percent(onlineCount)}
        />

        <StatCard
          title="Offline"
          value={offlineCount}
          icon={MonitorX}
          description={`${percent(offlineCount)}% of all PCs`}
          color="red"
          share={percent(offlineCount)}
        />

        <StatCard
          title="Unknown"
          value={unknownCount}
          icon={CircleHelp}
          description={`${percent(unknownCount)}% of all PCs`}
          color="amber"
          share={percent(unknownCount)}
        />
      </section>

      {/* PC SELECTION */}

      <section className={`overflow-hidden ${commonCard}`}>
        <div className="border-b border-slate-100 px-5 py-5 sm:px-6 dark:border-slate-700">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${brandIconBox}`}
              >
                <Power size={22} strokeWidth={1.9} />
              </div>

              <div>
                <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  Select Target PCs
                </h2>

                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Select one or multiple online computers.
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative sm:w-72">
                <Search
                  size={17}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  type="search"
                  value={search}
                  onChange={event => setSearch(event.target.value)}
                  placeholder="Search PC, IP, table or slot..."
                  aria-label="Search PCs"
                  className={`${inputClass} pl-10`}
                />
              </div>

              <button
                type="button"
                onClick={toggleVisiblePCs}
                disabled={loading || processing || visibleIds.length === 0}
                className={secondaryButtonClass}
              >
                {allSelected
                  ? <Square size={16} />
                  : <CheckSquare size={16} />
                }

                {allSelected ? 'Deselect Visible' : 'Select Visible'}
              </button>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <StatusFilter
              value={statusFilter}
              onChange={setStatusFilter}
              counts={statusCounts}
            />

            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-500/10 dark:text-blue-300">
              {selectedIds.length} Selected
            </span>

            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
              {selectedPCs.filter(pc => getStatus(pc) === 'Online').length} Online Selected
            </span>

            <span className="text-xs text-slate-500 dark:text-slate-400">
              {filteredPCs.length} computers shown · Sorted by display ID
            </span>
          </div>
        </div>

        {/* LOAD ERROR */}

        {error && (
          <div
            role="alert"
            className="m-5 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 dark:border-rose-500/30 dark:bg-rose-500/10"
          >
            <XCircle size={20} className="mt-0.5 shrink-0 text-rose-600" />

            <div className="flex-1">
              <p className="text-sm font-semibold text-rose-800 dark:text-rose-300">
                Could not load PCs
              </p>

              <p className="mt-1 text-sm text-rose-700 dark:text-rose-300">
                {error}
              </p>
            </div>

            <button
              type="button"
              onClick={loadPCs}
              className="text-sm font-semibold text-rose-700 underline dark:text-rose-300"
            >
              Retry
            </button>
          </div>
        )}

        {/* PC TABLE */}

        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[980px] border-collapse text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-700/50 dark:text-slate-400">
              <tr>
                <th scope="col" className="w-12 px-5 py-4">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    ref={element => {
                      if (element) {
                        element.indeterminate = someSelected
                      }
                    }}
                    onChange={toggleVisiblePCs}
                    disabled={loading || processing || visibleIds.length === 0}
                    aria-label="Select all visible PCs"
                    className="h-4 w-4 cursor-pointer accent-blue-600"
                  />
                </th>

                <th scope="col" className="px-5 py-4 font-semibold">
                  PC Name
                </th>

                <th scope="col" className="px-5 py-4 font-semibold">
                  IP Address
                </th>

                <th scope="col" className="px-5 py-4 font-semibold">
                  Location
                </th>

                <th scope="col" className="px-5 py-4 font-semibold">
                  Position (Slot)
                </th>

                <th scope="col" className="px-5 py-4 font-semibold">
                  OS
                </th>

                <th scope="col" className="px-5 py-4 font-semibold">
                  Status
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center">
                    <div className="inline-flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                      <RefreshCw size={18} className="animate-spin" />
                      Loading laboratory PCs...
                    </div>
                  </td>
                </tr>
              ) : filteredPCs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center">
                    <div
                      className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl ${brandIconBox}`}
                    >
                      <Computer size={27} strokeWidth={1.8} />
                    </div>

                    <p className="font-semibold text-slate-800 dark:text-slate-200">
                      No PCs found
                    </p>

                    <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                      {filtersActive
                        ? 'Try a different search term or status filter.'
                        : 'No computers are available from the backend.'}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredPCs.map(pc => {
                  const status = getStatus(pc)
                  const id = String(pc.id)
                  const isSelected = selectedIds.includes(id)

                  return (
                    <tr
                      key={id}
                      onClick={() => togglePC(pc.id)}
                      onKeyDown={event => {
                        if (
                          event.key === 'Enter' ||
                          event.key === ' '
                        ) {
                          event.preventDefault()
                          togglePC(pc.id)
                        }
                      }}
                      tabIndex={0}
                      aria-selected={isSelected}
                      className={`
                        cursor-pointer outline-none transition-all duration-200
                        hover:bg-blue-50 dark:hover:bg-slate-700/50
                        focus-visible:ring-2 focus-visible:ring-inset
                        focus-visible:ring-blue-500
                        ${
                          isSelected
                            ? 'bg-blue-50/80 dark:bg-blue-500/15'
                            : 'bg-white dark:bg-slate-800'
                        }
                      `}
                    >
                      <td className="px-5 py-4">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onClick={event => event.stopPropagation()}
                          onChange={() => togglePC(pc.id)}
                          aria-label={`Select ${pc.pc_name || 'PC'}`}
                          className="h-4 w-4 cursor-pointer accent-blue-600"
                        />
                      </td>

                      <td className="px-5 py-4 font-semibold text-slate-800 dark:text-slate-200">
                        <div className="flex items-center gap-3">
                          <span
                            className={`
                              flex h-9 w-9 shrink-0 items-center justify-center rounded-lg
                              ${getPCIconStyle(pc)}
                            `}
                          >
                            <Monitor size={18} strokeWidth={1.8} />
                          </span>

                          <div>
                            <p>{pc.pc_name || 'Unnamed PC'}</p>

                            <p className="mt-0.5 text-xs font-normal text-slate-400 dark:text-slate-500">
                              ID: {pc.id}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4 text-slate-500 dark:text-slate-400">
                        {pc.ip_address || 'Not available'}
                      </td>

                      <td className="px-5 py-4 text-slate-500 dark:text-slate-400">
                        <LocationLabel pc={pc} />
                      </td>

                      <td className="px-5 py-4">
                        <SlotBadge pc={pc} />
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-slate-500 dark:text-slate-400">
                        {pc.os || pc.operating_system || '—'}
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

        <div className="flex flex-col gap-4 border-t border-slate-100 bg-slate-50 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6 dark:border-slate-700 dark:bg-slate-700/30">
          <div>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Power Actions
            </p>

            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {selectedIds.length === 0
                ? 'Select one or more PCs to enable power actions.'
                : `${selectedIds.length} PC(s) selected. ${selectedPCs.filter(pc => getStatus(pc) === 'Online').length} Online.`}
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={() => handlePowerAction('restart')}
              disabled={selectedIds.length === 0 || processing || loading}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-amber-200 bg-white px-5 py-2.5 text-sm font-semibold text-amber-700 transition hover:bg-amber-50 focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:cursor-not-allowed disabled:opacity-40 dark:border-amber-500/30 dark:bg-transparent dark:text-amber-300 dark:hover:bg-amber-500/10"
            >
              {processing && action === 'restart' ? (
                <RefreshCw size={16} className="animate-spin" />
              ) : (
                <RotateCcw size={16} />
              )}

              {processing && action === 'restart'
                ? 'Processing...'
                : 'Restart'}
            </button>

            <button
              type="button"
              onClick={() => handlePowerAction('shutdown')}
              disabled={selectedIds.length === 0 || processing || loading}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 dark:focus:ring-offset-slate-800"
            >
              {processing && action === 'shutdown' ? (
                <RefreshCw size={16} className="animate-spin" />
              ) : (
                <Power size={16} />
              )}

              {processing && action === 'shutdown'
                ? 'Processing...'
                : 'Shutdown '}
            </button>
          </div>
        </div>
      </section>

      {/* ACTION HISTORY */}

      <section className={`overflow-hidden ${commonCard}`}>
        <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-5 sm:px-6 dark:border-slate-700">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${brandIconBox}`}
          >
            <Clock size={22} strokeWidth={1.9} />
          </div>

          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Recent Action History
            </h2>

            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Recent power requests from this session.
            </p>
          </div>
        </div>

        {history.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <div
              className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl ${brandIconBox}`}
            >
              <Clock size={27} strokeWidth={1.8} />
            </div>

            <p className="font-semibold text-slate-800 dark:text-slate-200">
              No actions recorded yet
            </p>

            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              Power requests will appear here after they are sent.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-700">
            {history.map(entry => (
              <div
                key={entry.id}
                className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      entry.status === 'Failed'
                        ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400'
                        : entry.action === 'shutdown'
                          ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400'
                          : 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400'
                    }`}
                  >
                    {entry.action === 'shutdown' ? (
                      <Power size={18} />
                    ) : (
                      <RotateCcw size={18} />
                    )}
                  </span>

                  <div>
                    <p className="font-semibold capitalize text-slate-800 dark:text-slate-200">
                      {entry.action} — {entry.pc_name}
                    </p>

                    <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                      {entry.ip_address || 'IP unavailable'}
                      {entry.place ? ` · ${entry.place}` : ''}
                    </p>

                    {entry.message && (
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {entry.message}
                      </p>
                    )}

                    <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
                      {entry.time}
                    </p>
                  </div>
                </div>

                <span
                  className={`inline-flex w-fit items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${
                    entry.status === 'Failed'
                      ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      entry.status === 'Failed'
                        ? 'bg-rose-500'
                        : 'bg-emerald-500'
                    }`}
                  />

                  {entry.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* SECURITY FOOTER */}

      <section className={`flex items-start gap-3 p-4 ${commonCard}`}>
        <ShieldCheck
          size={20}
          className="mt-0.5 shrink-0 text-slate-500 dark:text-slate-400"
        />

        <div>
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            Remote Management Notice
          </p>

          <p className="mt-1 text-sm leading-6 text-slate-500 dark:text-slate-400">
            Only manage authorized laboratory computers. A successful API
            response confirms that the request was accepted; it does not
            independently confirm that the computer has completed the action.
          </p>
        </div>
      </section>

    </main>
  )
}

export default PowerManagement