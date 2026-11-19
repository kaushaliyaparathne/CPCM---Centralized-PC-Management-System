import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import {
  ClipboardList,
  RefreshCw,
  Search,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock3,
  Power,
  RotateCcw,
  PackageCheck,
  Files,
  Activity,
  Filter,
  Monitor,
  CalendarDays,
  User,
  X,
  ChevronDown,
  Trash2,
  CheckSquare,
  Square,
  ShieldAlert,
  MonitorCheck,
  MonitorX,
} from 'lucide-react'

// Global popup system (replaces the page's delete banners and window.confirm)
// Adjust this path if your AlertContext.jsx lives somewhere else.
import { useAlert } from '../context/AlertContext'

// ==================================================
// API CONFIGURATION
// ==================================================

const RAW_API_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5000'

const API_BASE_URL = RAW_API_URL
  .replace(/\/api\/?$/i, '')
  .replace(/\/+$/, '')

const LOGS_API_URL = `${API_BASE_URL}/api/activity-logs`
const DELETE_LOGS_API_URL = `${LOGS_API_URL}/bulk`
const SOFTWARE_HISTORY_API_URL = `${API_BASE_URL}/api/software/requests`

// ==================================================
// DESIGN
// ==================================================

const commonCard =
  'overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800'

const brandIconBox =
  'bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400'

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:focus:ring-blue-500/20'

const primaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:focus:ring-offset-slate-800'

const dangerButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 dark:focus:ring-offset-slate-800'

const theadClass =
  'bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-700/50 dark:text-slate-400'

const tbodyClass =
  'divide-y divide-slate-100 dark:divide-slate-700'

const thClass = 'px-5 py-4 font-semibold'

const EMPTY_LIST = []

// ==================================================
// STAT CARD STYLES
// ==================================================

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
  amber: {
    card: 'border-amber-100 bg-amber-50 dark:border-amber-500/20 dark:bg-amber-500/10',
    icon: 'bg-white text-amber-600 dark:bg-amber-500/20 dark:text-amber-300',
    text: 'text-amber-700 dark:text-amber-300',
    bar: 'bg-amber-500',
    track: 'bg-amber-100 dark:bg-amber-500/20',
  },
  red: {
    card: 'border-rose-100 bg-rose-50 dark:border-rose-500/20 dark:bg-rose-500/10',
    icon: 'bg-white text-rose-600 dark:bg-rose-500/20 dark:text-rose-300',
    text: 'text-rose-700 dark:text-rose-300',
    bar: 'bg-rose-500',
    track: 'bg-rose-100 dark:bg-rose-500/20',
  },
}

// ==================================================
// FILTER OPTIONS
// ==================================================

const actionTypes = [
  'All Actions',

  'PC Added',
  'PC Updated',
  'PC Deleted',
  'PC Online',
  'PC Offline',

  'Shutdown',
  'Restart',

  'Software Installation',
  'File Transfer',

  'Table Created',
  'Table Updated',
  'Table Deleted',
  'PC Assigned to Table',
  'PC Removed from Table',

  'Other',
]

const statusOptions = [
  'All Statuses',
  'Approved',
  'Success',
  'Pending',
  'Failed',
  'Error',
  'Rejected',
  'Unknown',
]

// ==================================================
// ERROR CLASS
// ==================================================

class AuthenticationError extends Error {
  constructor(message = 'Your session has expired. Please log in again.') {
    super(message)
    this.name = 'AuthenticationError'
  }
}

// ==================================================
// USER NORMALIZATION
// ==================================================

function formatUserName(value, fallback = 'System') {
  const name = String(value || '').trim()

  if (!name) return fallback

  const normalized = name.toLowerCase()

  if (normalized === 'admin' || normalized === 'cpcm admin') {
    return 'CPCM Admin'
  }

  return name
}

// ==================================================
// STATUS NORMALIZATION
// ==================================================

function normalizeStatus(status) {
  const value = String(status || '').toLowerCase().trim()

  if (value === 'approved') return 'Approved'

  if (
    ['success', 'successful', 'completed', 'complete', 'verified'].includes(value)
  ) {
    return 'Success'
  }

  if (['failed', 'failure'].includes(value)) return 'Failed'

  if (['rejected', 'declined'].includes(value)) return 'Rejected'

  if (value === 'error') return 'Error'

  if (
    [
      'pending',
      'running',
      'in_progress',
      'in progress',
      'processing',
      'waiting',
    ].includes(value)
  ) {
    return 'Pending'
  }

  return 'Unknown'
}

// ==================================================
// ACTION TEXT NORMALIZATION
// ==================================================

function normalizeActionText(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[_-]+/g, ' ')
    .replace(/[.:]/g, ' ')
    .replace(/\s+/g, ' ')
}

// ==================================================
// ACTION TYPE DETECTION - FIXED
// ==================================================

function getActionType(log) {
  const rawAction =
    log.action_type ||
    log.action ||
    log.activity_type ||
    log.event_type ||
    ''

  const action = normalizeActionText(rawAction)

  const description = normalizeActionText(
    log.description ||
    log.details ||
    log.message ||
    '',
  )

  const valuesToCheck =
    !action || ['other', 'unknown', 'activity'].includes(action)
      ? [description, action]
      : [action, description]

  // ==================================================
  // PC MANAGEMENT
  // ==================================================

  for (const value of valuesToCheck) {
    // PC Added
    if (
      value === 'pc added' ||
      value === 'pc created' ||
      value === 'computer added' ||
      value === 'computer created' ||
      value.includes('pc added') ||
      value.includes('pc created') ||
      value.includes('computer added') ||
      value.includes('computer created') ||
      /added\s+pc\b/.test(value) ||
      /created\s+pc\b/.test(value) ||
      /pc\s+.+\s+was added/.test(value)
    ) {
      return 'PC Added'
    }

    // PC Updated
    if (
      value === 'pc updated' ||
      value === 'pc edited' ||
      value === 'computer updated' ||
      value === 'computer edited' ||
      value.includes('pc updated') ||
      value.includes('pc edited') ||
      value.includes('computer updated') ||
      value.includes('computer edited') ||
      /updated\s+pc\b/.test(value) ||
      /edited\s+pc\b/.test(value) ||
      /pc\s+.+\s+was updated/.test(value)
    ) {
      return 'PC Updated'
    }

    // PC Deleted
    if (
      value === 'pc deleted' ||
      value === 'pc removed' ||
      value === 'computer deleted' ||
      value.includes('pc deleted') ||
      value.includes('pc removed') ||
      value.includes('computer deleted') ||
      /deleted\s+pc\b/.test(value) ||
      /removed\s+pc\b/.test(value) ||
      /pc\s+.+\s+was deleted/.test(value)
    ) {
      return 'PC Deleted'
    }

    // PC Online
    if (
      value === 'pc online' ||
      value === 'pc came online' ||
      value === 'computer online' ||
      value.includes('pc came online') ||
      value.includes('pc is online') ||
      value.includes('computer is online') ||
      value.includes('connected to meshcentral')
    ) {
      return 'PC Online'
    }

    // PC Offline
    if (
      value === 'pc offline' ||
      value === 'pc went offline' ||
      value === 'computer offline' ||
      value.includes('pc went offline') ||
      value.includes('pc is offline') ||
      value.includes('computer is offline') ||
      value.includes('disconnected from meshcentral')
    ) {
      return 'PC Offline'
    }
  }

  // ==================================================
  // TABLE MANAGEMENT
  // ==================================================

  for (const value of valuesToCheck) {
    if (
      value.includes('table created') ||
      value.includes('table create') ||
      value.includes('create table') ||
      /table\s+.+\s+was created/.test(value) ||
      /created table/.test(value)
    ) {
      return 'Table Created'
    }

    if (
      value.includes('table updated') ||
      value.includes('table update') ||
      value.includes('update table') ||
      value.includes('table renamed') ||
      value.includes('rename table') ||
      /table\s+.+\s+was updated/.test(value) ||
      /renamed table/.test(value)
    ) {
      return 'Table Updated'
    }

    if (
      value.includes('table deleted') ||
      value.includes('table delete') ||
      value.includes('delete table') ||
      value.includes('table removed') ||
      /table\s+.+\s+was deleted/.test(value) ||
      /deleted table/.test(value)
    ) {
      return 'Table Deleted'
    }

    if (
      value.includes('pc assigned to table') ||
      value.includes('assigned pc to table') ||
      value.includes('assigned to table') ||
      value.includes('pc assigned') ||
      /assigned\s+.+\s+to table/.test(value)
    ) {
      return 'PC Assigned to Table'
    }

    if (
      value.includes('pc removed from table') ||
      value.includes('removed pc from table') ||
      value.includes('pc unassigned') ||
      value.includes('removed from table') ||
      value.includes('unassigned from table') ||
      /removed\s+.+\s+from table/.test(value)
    ) {
      return 'PC Removed from Table'
    }
  }

  // ==================================================
  // POWER MANAGEMENT
  // ==================================================

  if (
    action.includes('shutdown') ||
    action.includes('power off') ||
    description.includes('shutdown') ||
    description.includes('shut down')
  ) {
    return 'Shutdown'
  }

  if (
    action.includes('restart') ||
    action.includes('reboot') ||
    description.includes('restart') ||
    description.includes('reboot')
  ) {
    return 'Restart'
  }

  // ==================================================
  // SOFTWARE DEPLOYMENT
  // ==================================================

  if (
    action.includes('software') ||
    action.includes('install') ||
    action.includes('deployment') ||
    description.includes('software installation') ||
    description.includes('software installed')
  ) {
    return 'Software Installation'
  }

  // ==================================================
  // FILE DISTRIBUTION
  // ==================================================

  if (
    action.includes('file') ||
    action.includes('transfer') ||
    action.includes('distribution') ||
    description.includes('file transferred') ||
    description.includes('file received')
  ) {
    return 'File Transfer'
  }

  return 'Other'
}

// ==================================================
// ACTION ICONS
// ==================================================

const actionConfig = {
  'PC Added': {
    icon: MonitorCheck,
    style: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400',
  },

  'PC Updated': {
    icon: Monitor,
    style: 'bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400',
  },

  'PC Deleted': {
    icon: MonitorX,
    style: 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400',
  },

  'PC Online': {
    icon: MonitorCheck,
    style: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400',
  },

  'PC Offline': {
    icon: MonitorX,
    style: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400',
  },

  Shutdown: {
    icon: Power,
    style: 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400',
  },

  Restart: {
    icon: RotateCcw,
    style: brandIconBox,
  },

  'Software Installation': {
    icon: PackageCheck,
    style: 'bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-400',
  },

  'File Transfer': {
    icon: Files,
    style: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400',
  },

  'Table Created': {
    icon: ClipboardList,
    style: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400',
  },

  'Table Updated': {
    icon: Activity,
    style: 'bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400',
  },

  'Table Deleted': {
    icon: Trash2,
    style: 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400',
  },

  'PC Assigned to Table': {
    icon: Monitor,
    style: 'bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-400',
  },

  'PC Removed from Table': {
    icon: XCircle,
    style: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400',
  },

  Other: {
    icon: Activity,
    style: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
  },
}

function ActionIcon({ action }) {
  const config = actionConfig[action] || actionConfig.Other
  const Icon = config.icon

  return (
    <span
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${config.style}`}
    >
      <Icon size={18} strokeWidth={1.8} />
    </span>
  )
}

// ==================================================
// STATUS BADGES
// ==================================================

const badgeStyles = {
  green:
    'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400',
  red:
    'border border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400',
  amber:
    'border border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-400',
  slate:
    'border border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-300',
}

const statusConfig = {
  Approved: { badge: badgeStyles.green, dot: 'bg-emerald-500' },
  Success: { badge: badgeStyles.green, dot: 'bg-emerald-500' },
  Pending: { badge: badgeStyles.amber, dot: 'bg-amber-500' },
  Failed: { badge: badgeStyles.red, dot: 'bg-rose-500' },
  Rejected: { badge: badgeStyles.red, dot: 'bg-rose-500' },
  Error: { badge: badgeStyles.red, dot: 'bg-rose-500' },
  Unknown: { badge: badgeStyles.slate, dot: 'bg-slate-400' },
}

function StatusBadge({ status }) {
  const normalized = normalizeStatus(status)
  const config = statusConfig[normalized] || statusConfig.Unknown

  return (
    <span
      className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${config.badge}`}
    >
      <span className={`h-2 w-2 rounded-full ${config.dot}`} />
      {normalized}
    </span>
  )
}

// ==================================================
// DATE FORMATTING
// ==================================================

function formatDate(value) {
  if (!value) return '—'

  const normalized =
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value)
      ? value.replace(' ', 'T')
      : value

  const date = new Date(normalized)

  if (Number.isNaN(date.getTime())) {
    return String(value)
  }

  return date.toLocaleString()
}

function getTimestamp(record) {
  const value =
    record.created_at ||
    record.timestamp ||
    record.activity_time ||
    record.requested_at ||
    record.started_at ||
    record.completed_at

  if (!value) return 0

  const normalized =
    typeof value === 'string' ? value.replace(' ', 'T') : value

  const timestamp = new Date(normalized).getTime()

  return Number.isNaN(timestamp) ? 0 : timestamp
}

// ==================================================
// API RESPONSE PARSER
// ==================================================

async function readApiResponse(response) {
  const responseText = await response.text()

  if (!responseText) return {}

  try {
    return JSON.parse(responseText)
  } catch {
    throw new Error(
      `Backend returned an invalid response (HTTP ${response.status}).`,
    )
  }
}

function extractRecords(data, source) {
  if (Array.isArray(data)) return data

  if (Array.isArray(data?.logs)) return data.logs

  if (Array.isArray(data?.requests)) return data.requests

  if (Array.isArray(data?.data)) return data.data

  if (data?.success === true && Number(data?.total) === 0) {
    return []
  }

  throw new Error(`Invalid ${source} API response.`)
}

// ==================================================
// AUTHENTICATED API REQUEST
// ==================================================

async function fetchRecords(url, authToken, signal, source, onLogout) {
  if (!authToken) {
    throw new AuthenticationError('Authentication token is missing.')
  }

  const cleanToken = String(authToken)
    .replace(/^Bearer\s+/i, '')
    .trim()

  if (!cleanToken) {
    throw new AuthenticationError('Authentication token is missing.')
  }

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${cleanToken}`,
    },
    cache: 'no-store',
    signal,
  })

  if (response.status === 401) {
    onLogout?.()
    throw new AuthenticationError()
  }

  const data = await readApiResponse(response)

  if (response.status === 403) {
    throw new Error(
      data?.message || 'Access denied. Admin permission is required.',
    )
  }

  if (!response.ok) {
    throw new Error(
      data?.message || `${source} API returned HTTP ${response.status}.`,
    )
  }

  if (data?.success === false) {
    throw new Error(data.message || `${source} API request failed.`)
  }

  return extractRecords(data, source)
}

// ==================================================
// SOFTWARE INSTALLATION HISTORY MAPPING
// ==================================================

function mapSoftwareInstallation(record) {
  const softwareName = record.software_name || 'Unknown Software'
  const version = record.version || 'Unknown Version'
  const message = record.message || 'No installation details available.'

  return {
    ...record,

    id: `software-install-${record.target_id ?? record.request_id ?? 'unknown'}`,

    _recordSource: 'software',

    action_type: 'Software Installation',

    pc_name: record.pc_name || 'Unknown PC',
    ip_address: record.ip_address || null,

    software_name: softwareName,
    version,

    description: `${softwareName} (Version ${version})`,
    details: `${softwareName} - Version ${version}. ${message}`,
    message,

    status: record.status,

    performed_by: formatUserName(record.requested_by, 'CPCM Admin'),

    created_at:
      record.requested_at || record.started_at || record.completed_at,
  }
}

// ==================================================
// SUMMARY CARD
// ==================================================

function SummaryCard({
  title,
  value,
  icon: Icon,
  color,
  description,
  share,
}) {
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

// ==================================================
// SELECT BOX
// ==================================================

function SelectBox({ value, onChange, options, label }) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={onChange}
        aria-label={label}
        className={`${inputClass} appearance-none pr-10`}
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>

      <ChevronDown
        size={15}
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
      />
    </div>
  )
}

// ==================================================
// MAIN COMPONENT
// ==================================================

function ActivityLogs({
  loading: parentLoading = false,
  onRefresh,
  authToken,
  onLogout,
}) {
  // Global popup system
  const { showAlert, showConfirm } = useAlert()

  const [logs, setLogs] = useState(EMPTY_LIST)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [search, setSearch] = useState('')
  const [actionFilter, setActionFilter] = useState('All Actions')
  const [statusFilter, setStatusFilter] = useState('All Statuses')

  const [selectedIds, setSelectedIds] = useState([])

  const [deleting, setDeleting] = useState(false)

  const requestControllerRef = useRef(null)
  const mountedRef = useRef(true)

  // ==================================================
  // LOAD RECORDS
  // ==================================================

  const loadLogs = useCallback(async (signal) => {
    if (!authToken) {
      setLogs([])
      setLoading(false)
      setError('Authentication token is missing. Please log in again.')
      return
    }

    setLoading(true)
    setError('')

    try {
      const [activityRecords, softwareRecords] = await Promise.all([
        fetchRecords(
          LOGS_API_URL,
          authToken,
          signal,
          'activity',
          onLogout,
        ),
        fetchRecords(
          SOFTWARE_HISTORY_API_URL,
          authToken,
          signal,
          'software',
          onLogout,
        ),
      ])

      if (signal?.aborted || !mountedRef.current) return

      const taggedActivityRecords = activityRecords.map((record) => ({
        ...record,
        _recordSource: 'activity',
      }))

      const softwareLogs = softwareRecords.map(mapSoftwareInstallation)

      const combinedLogs = [
        ...taggedActivityRecords,
        ...softwareLogs,
      ]

      combinedLogs.sort(
        (a, b) => getTimestamp(b) - getTimestamp(a),
      )

      setLogs(combinedLogs)

      const currentIds = new Set(
        taggedActivityRecords
          .filter((record) => {
            const id = Number(record.id)
            return Number.isSafeInteger(id) && id > 0
          })
          .map((record) => String(record.id)),
      )

      setSelectedIds((previous) =>
        previous.filter((id) => currentIds.has(String(id))),
      )
    } catch (err) {
      if (err.name === 'AbortError') return

      console.error('[Activity Logs] Loading error:', err)

      if (!signal?.aborted && mountedRef.current) {
        setError(err.message || 'Cannot load activity records.')
      }
    } finally {
      if (!signal?.aborted && mountedRef.current) {
        setLoading(false)
      }
    }
  }, [authToken, onLogout])

  // ==================================================
  // INITIAL LOAD AND CLEANUP
  // ==================================================

  useEffect(() => {
    mountedRef.current = true

    const controller = new AbortController()
    requestControllerRef.current = controller

    loadLogs(controller.signal)

    return () => {
      controller.abort()
      mountedRef.current = false
    }
  }, [loadLogs])

  // ==================================================
  // SUMMARY COUNTS
  // ==================================================

  const counts = useMemo(() => ({
    total: logs.length,

    success: logs.filter((log) =>
      ['Success', 'Approved'].includes(normalizeStatus(log.status)),
    ).length,

    pending: logs.filter(
      (log) => normalizeStatus(log.status) === 'Pending',
    ).length,

    failed: logs.filter((log) =>
      ['Failed', 'Error', 'Rejected'].includes(normalizeStatus(log.status)),
    ).length,
  }), [logs])

  const percent = (value) =>
    counts.total > 0
      ? Math.round((value / counts.total) * 100)
      : 0

  // ==================================================
  // FILTER RECORDS
  // ==================================================

  const filteredLogs = useMemo(() => {
    const query = search.trim().toLowerCase()

    return logs.filter((log) => {
      const actionType = getActionType(log)
      const status = normalizeStatus(log.status)

      const searchableText = [
        log.pc_name,
        log.ip_address,
        log.action_type,
        log.action,
        log.activity_type,
        log.description,
        log.details,
        log.message,
        log.error_message,
        log.performed_by,
        log.username,
        log.requested_by,
        log.file_name,
        log.software_name,
        log.version,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()

      const matchesSearch =
        !query || searchableText.includes(query)

      const matchesAction =
        actionFilter === 'All Actions' ||
        actionType === actionFilter

      const matchesStatus =
        statusFilter === 'All Statuses' ||
        status === statusFilter

      return matchesSearch && matchesAction && matchesStatus
    })
  }, [logs, search, actionFilter, statusFilter])

  // ==================================================
  // SELECTABLE RECORDS
  // ==================================================

  const selectableLogs = useMemo(() => {
    return filteredLogs.filter((log) => {
      const id = Number(log.id)

      return (
        log._recordSource === 'activity' &&
        Number.isSafeInteger(id) &&
        id > 0
      )
    })
  }, [filteredLogs])

  const selectableIds = useMemo(
    () => selectableLogs.map((log) => String(log.id)),
    [selectableLogs],
  )

  const selectedCount = selectedIds.length

  const allVisibleSelected =
    selectableIds.length > 0 &&
    selectableIds.every((id) => selectedIds.includes(id))

  const someVisibleSelected = selectableIds.some((id) =>
    selectedIds.includes(id),
  )

  // ==================================================
  // SELECT SINGLE RECORD
  // ==================================================

  const toggleSelection = useCallback((id) => {
    const numericId = Number(id)

    if (!Number.isSafeInteger(numericId) || numericId <= 0) {
      return
    }

    const recordId = String(numericId)

    setSelectedIds((previous) => {
      if (previous.includes(recordId)) {
        return previous.filter((item) => item !== recordId)
      }

      return [...previous, recordId]
    })
  }, [])

  // ==================================================
  // SELECT ALL
  // ==================================================

  const toggleSelectAll = () => {
    if (selectableIds.length === 0 || deleting) return

    if (allVisibleSelected) {
      setSelectedIds((previous) =>
        previous.filter((id) => !selectableIds.includes(id)),
      )
    } else {
      setSelectedIds((previous) => [
        ...new Set([...previous, ...selectableIds]),
      ])
    }
  }

  // ==================================================
  // ROW SELECTION
  // ==================================================

  const isLogSelectable = (log) => {
    const id = Number(log.id)

    return (
      log._recordSource === 'activity' &&
      Number.isSafeInteger(id) &&
      id > 0
    )
  }

  const handleRowClick = (log) => {
    if (!isLogSelectable(log) || deleting) return

    toggleSelection(log.id)
  }

  const handleRowKeyDown = (event, log) => {
    if (event.key !== 'Enter' && event.key !== ' ') return

    if (!isLogSelectable(log) || deleting) return

    event.preventDefault()
    toggleSelection(log.id)
  }

  // ==================================================
  // DELETE SELECTED RECORDS
  // ==================================================

  const handleDeleteSelected = async () => {
    if (!authToken) {
      onLogout?.()
      return
    }

    if (selectedIds.length === 0 || deleting) return

    const confirmed = await showConfirm({
      title: 'Delete activity records',
      message: `Are you sure you want to permanently delete ${selectedIds.length} selected activity record(s)?`,
      confirmText: 'Delete Records',
      cancelText: 'Cancel',
      danger: true,
    })

    // Cancelled: nothing is deleted.
    if (!confirmed) return

    setDeleting(true)

    try {
      const numericIds = selectedIds
        .map(Number)
        .filter((id) => Number.isSafeInteger(id) && id > 0)

      if (numericIds.length === 0) {
        throw new Error('No valid activity record IDs selected.')
      }

      const cleanToken = String(authToken)
        .replace(/^Bearer\s+/i, '')
        .trim()

      const response = await fetch(DELETE_LOGS_API_URL, {
        method: 'DELETE',

        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cleanToken}`,
        },

        body: JSON.stringify({
          ids: numericIds,
        }),
      })

      if (response.status === 401) {
        onLogout?.()
        throw new AuthenticationError()
      }

      const data = await readApiResponse(response)

      if (response.status === 403) {
        throw new Error(
          data?.message || 'Access denied. Admin permission is required.',
        )
      }

      if (!response.ok || data?.success !== true) {
        throw new Error(
          data?.message ||
            `Delete request failed. HTTP ${response.status}.`,
        )
      }

      const deletedIds = new Set(numericIds.map(String))

      setLogs((previous) =>
        previous.filter((log) => {
          if (log._recordSource !== 'activity') return true

          return !deletedIds.has(String(log.id))
        }),
      )

      setSelectedIds([])

      showAlert(
        data.message ||
          `${data.deletedCount ?? numericIds.length} activity record(s) deleted successfully.`,
        'success',
      )
    } catch (err) {
      console.error('[Activity Logs] Delete error:', err)

      showAlert(
        err.message || 'Unable to delete selected records.',
        'error',
      )
    } finally {
      if (mountedRef.current) {
        setDeleting(false)
      }
    }
  }

  // ==================================================
  // REFRESH
  // ==================================================

  const handleRefresh = async () => {
    if (loading || parentLoading || deleting) return

    requestControllerRef.current?.abort()

    const controller = new AbortController()
    requestControllerRef.current = controller

    await loadLogs(controller.signal)

    if (onRefresh) {
      await onRefresh()
    }
  }

  // ==================================================
  // CLEAR FILTERS
  // ==================================================

  const clearFilters = () => {
    setSearch('')
    setActionFilter('All Actions')
    setStatusFilter('All Statuses')
  }

  const hasFilters =
    search !== '' ||
    actionFilter !== 'All Actions' ||
    statusFilter !== 'All Statuses'

  // ==================================================
  // RENDER
  // ==================================================

  return (
    <main className="min-w-0 space-y-6 bg-slate-50 p-4 text-slate-800 sm:p-6 lg:p-7 dark:bg-slate-900 dark:text-slate-200">

      {/* PAGE HEADER */}

      <section className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Activity Logs
          </h1>

          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Monitor CPCM operations and system activities.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={loading || parentLoading || deleting}
          className={`${primaryButtonClass} shrink-0`}
        >
          <RefreshCw
            size={16}
            className={loading || parentLoading ? 'animate-spin' : ''}
          />
          Refresh
        </button>
      </section>

      {/* LOAD ERROR (kept inline because it carries a Try again action) */}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
        >
          <AlertTriangle size={19} className="mt-0.5 shrink-0" />

          <div className="min-w-0">
            <p className="font-semibold">
              Unable to load activity logs
            </p>

            <p className="mt-1 break-words">{error}</p>

            <div className="mt-2 space-y-1 text-xs opacity-80">
              <p>Activity API: {LOGS_API_URL}</p>
              <p>Software API: {SOFTWARE_HISTORY_API_URL}</p>
            </div>

            <button
              type="button"
              onClick={handleRefresh}
              disabled={loading || deleting}
              className="mt-3 font-semibold underline"
            >
              Try again
            </button>
          </div>
        </div>
      )}

      {/* SUMMARY CARDS */}

      <section
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        aria-label="Activity statistics"
      >
        <SummaryCard
          title="All Activities"
          value={counts.total}
          icon={Activity}
          color="blue"
          description="Total recorded activities"
          share={counts.total > 0 ? 100 : 0}
        />

        <SummaryCard
          title="Successful"
          value={counts.success}
          icon={CheckCircle2}
          color="green"
          description={`${percent(counts.success)}% successful and approved`}
          share={percent(counts.success)}
        />

        <SummaryCard
          title="Pending"
          value={counts.pending}
          icon={Clock3}
          color="amber"
          description={`${percent(counts.pending)}% currently processing`}
          share={percent(counts.pending)}
        />

        <SummaryCard
          title="Failed"
          value={counts.failed}
          icon={XCircle}
          color="red"
          description={`${percent(counts.failed)}% failed, rejected or errors`}
          share={percent(counts.failed)}
        />
      </section>

      {/* SEARCH AND FILTERS */}

      <section className={commonCard}>
        <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6 dark:border-slate-700">
          <div className="flex items-center gap-3">
            <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${brandIconBox}`}>
              <Filter size={22} strokeWidth={1.9} />
            </div>

            <div>
              <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Search &amp; Filters
              </h2>

              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Filter activities by PC, user, action type or status.
              </p>
            </div>
          </div>

          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <X size={13} />
              Clear filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 p-5 sm:p-6 md:grid-cols-[minmax(200px,1fr)_210px_190px]">
          <div className="relative">
            <Search
              size={17}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search PC, user, software..."
              aria-label="Search activities"
              className={`${inputClass} pl-10`}
            />
          </div>

          <SelectBox
            value={actionFilter}
            onChange={(event) => setActionFilter(event.target.value)}
            options={actionTypes}
            label="Filter by action type"
          />

          <SelectBox
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            options={statusOptions}
            label="Filter by status"
          />
        </div>
      </section>

      {/* ACTIVITY HISTORY */}

      <section className={commonCard}>

        {/* TABLE HEADER */}

        <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6 dark:border-slate-700">
          <div className="flex items-center gap-3">
            <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${brandIconBox}`}>
              <ClipboardList size={22} strokeWidth={1.9} />
            </div>

            <div>
              <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
                System Activity History
              </h2>

              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Click a row or checkbox to select activity records.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-500/10 dark:text-blue-300">
              {filteredLogs.length} Records
            </span>

            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
              {selectedCount} Selected
            </span>
          </div>
        </div>

        {/* SELECTION TOOLBAR */}

        <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50 px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 dark:border-slate-700 dark:bg-slate-700/30">
          <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
            {allVisibleSelected ? (
              <CheckSquare size={17} className="text-blue-600 dark:text-blue-400" />
            ) : someVisibleSelected ? (
              <CheckSquare size={17} className="text-blue-400" />
            ) : (
              <Square size={17} className="text-slate-400" />
            )}

            <span>
              {selectedCount > 0
                ? `${selectedCount} activity record(s) selected`
                : 'Click a row or checkbox to select records'}
            </span>
          </div>

          <button
            type="button"
            onClick={handleDeleteSelected}
            disabled={selectedCount === 0 || deleting}
            className={dangerButtonClass}
          >
            {deleting ? (
              <RefreshCw size={16} className="animate-spin" />
            ) : (
              <Trash2 size={16} />
            )}

            {deleting ? 'Deleting...' : 'Delete Selected'}
          </button>
        </div>

        {/* TABLE */}

        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[980px] border-collapse text-left text-sm">
            <thead className={theadClass}>
              <tr>
                <th scope="col" className="w-14 px-5 py-4 text-center">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    disabled={selectableIds.length === 0 || loading || deleting}
                    onChange={toggleSelectAll}
                    aria-label="Select all visible activity records"
                    className="h-4 w-4 cursor-pointer accent-blue-600 disabled:cursor-not-allowed"
                  />
                </th>

                <th scope="col" className={thClass}>
                  <span className="inline-flex items-center gap-2">
                    <CalendarDays size={14} />
                    Date &amp; Time
                  </span>
                </th>

                <th scope="col" className={thClass}>Activity</th>

                <th scope="col" className={thClass}>PC</th>

                <th scope="col" className={thClass}>
                  <span className="inline-flex items-center gap-2">
                    <User size={14} />
                    User
                  </span>
                </th>

                <th scope="col" className={thClass}>Status</th>
              </tr>
            </thead>

            <tbody className={tbodyClass}>
              {filteredLogs.map((log, index) => {
                const action = getActionType(log)

                const date =
                  log.created_at ||
                  log.timestamp ||
                  log.activity_time ||
                  log.requested_at ||
                  log.started_at ||
                  log.completed_at

                const user = formatUserName(
                  log.performed_by ||
                  log.username ||
                  log.requested_by,
                  'System',
                )

                const details =
                  log.error_message ||
                  log.details ||
                  log.description ||
                  log.message ||
                  log.file_name ||
                  log.software_name ||
                  'No additional details'

                const numericId = Number(log.id)
                const isSelectable = isLogSelectable(log)

                const isSelected =
                  isSelectable &&
                  selectedIds.includes(String(numericId))

                return (
                  <tr
                    key={
                      log._recordSource === 'activity'
                        ? `activity-${log.id ?? index}`
                        : `software-${log.target_id ?? log.request_id ?? index}`
                    }
                    aria-selected={isSelectable ? isSelected : undefined}
                    tabIndex={isSelectable ? 0 : undefined}
                    onClick={() => handleRowClick(log)}
                    onKeyDown={(event) => handleRowKeyDown(event, log)}
                    className={`align-middle transition-colors ${
                      isSelectable
                        ? 'cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500'
                        : 'cursor-default'
                    } ${
                      isSelected
                        ? 'bg-blue-50 dark:bg-blue-500/10'
                        : 'hover:bg-blue-50/50 dark:hover:bg-slate-700/40'
                    }`}
                  >
                    {/* CHECKBOX */}

                    <td
                      className="px-5 py-4 text-center"
                      onClick={(event) => event.stopPropagation()}
                    >
                      {isSelectable ? (
                        <input
                          type="checkbox"
                          checked={isSelected}
                          disabled={deleting}
                          onChange={() => toggleSelection(numericId)}
                          aria-label={`Select activity record ${numericId}`}
                          className="h-4 w-4 cursor-pointer accent-blue-600 disabled:cursor-not-allowed"
                        />
                      ) : (
                        <span
                          title="Software installation history is read-only here"
                          className="inline-flex text-slate-300 dark:text-slate-600"
                        >
                          <ShieldAlert size={16} />
                        </span>
                      )}
                    </td>

                    {/* DATE */}

                    <td className="whitespace-nowrap px-5 py-4 text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-2">
                        <Clock3 size={15} className="text-violet-500" />
                        {formatDate(date)}
                      </span>
                    </td>

                    {/* ACTIVITY */}

                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <ActionIcon action={action} />

                        <div className="min-w-0">
                          <p className="font-semibold text-slate-800 dark:text-slate-200">
                            {action}
                          </p>

                          <p
                            className="mt-0.5 max-w-[220px] truncate text-xs text-slate-500 dark:text-slate-400"
                            title={String(details)}
                          >
                            {details}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* PC */}

                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${brandIconBox}`}>
                          <Monitor size={18} strokeWidth={1.8} />
                        </span>

                        <div>
                          <p className="font-semibold text-slate-800 dark:text-slate-200">
                            {log.pc_name || 'System'}
                          </p>

                          {log.ip_address && (
                            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              {log.ip_address}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* USER */}

                    <td className="px-5 py-4 text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-2">
                        <User size={15} className="text-slate-400 dark:text-slate-500" />
                        {user}
                      </span>
                    </td>

                    {/* STATUS */}

                    <td className="px-5 py-4">
                      <StatusBadge status={log.status} />
                    </td>
                  </tr>
                )
              })}

              {/* LOADING */}

              {loading && (
                <tr>
                  <td colSpan={6} className="px-5 py-14 text-center">
                    <div
                      role="status"
                      className="flex items-center justify-center gap-3 text-sm text-slate-500 dark:text-slate-400"
                    >
                      <RefreshCw
                        size={18}
                        className="animate-spin text-blue-600 dark:text-blue-400"
                      />
                      Loading activity records...
                    </div>
                  </td>
                </tr>
              )}

              {/* EMPTY STATE */}

              {!loading && !error && filteredLogs.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center">
                    <div className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl ${brandIconBox}`}>
                      <ClipboardList size={27} strokeWidth={1.8} />
                    </div>

                    <p className="font-semibold text-slate-800 dark:text-slate-200">
                      {logs.length === 0
                        ? 'No activity records available'
                        : 'No matching activities found'}
                    </p>

                    <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500 dark:text-slate-400">
                      {logs.length === 0
                        ? 'Records will appear after CPCM operations.'
                        : 'Try changing your search or filter options.'}
                    </p>

                    {hasFilters && (
                      <button
                        type="button"
                        onClick={clearFilters}
                        className="mt-4 text-sm font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400"
                      >
                        Clear all filters
                      </button>
                    )}
                  </td>
                </tr>
              )}

              {/* ERROR STATE */}

              {error && !loading && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-12 text-center text-sm text-rose-600 dark:text-rose-400"
                  >
                    Activity records could not be loaded.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* FOOTER */}

        <div className="flex flex-col gap-2 border-t border-slate-100 px-5 py-4 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6 dark:border-slate-700">
          <p className="text-slate-500 dark:text-slate-400">
            Showing {filteredLogs.length} of {logs.length} activities
          </p>

          <p className="font-semibold text-slate-700 dark:text-slate-300">
            CPCM Activity Monitoring
          </p>
        </div>
      </section>
    </main>
  )
}

export default ActivityLogs