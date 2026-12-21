import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as XLSX from 'xlsx'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'

import {
  ChartNoAxesCombined,
  Monitor,
  MonitorCheck,
  MonitorX,
  Search,
  RefreshCw,
  Filter,
  Server,
  Wifi,
  WifiOff,
  CalendarDays,
  X,
  Package,
  CheckCircle2,
  XCircle,
  Clock3,
  FileSpreadsheet,
  FileText,
  Send,
  Inbox,
  File,
  HardDrive,
  CircleHelp,
  LayoutGrid,
} from 'lucide-react'

// ==================================================
// CONFIGURATION
// ==================================================

const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '')

const RECEIVED_HISTORY_KEY = 'cpcm-received-file-history'
const SEARCH_DEBOUNCE_MS = 350
const NOT_ASSIGNED = 'Not assigned'

const EMPTY_PC_SUMMARY = {
  total: 0,
  online: 0,
  offline: 0,
  other: 0,
}

const EMPTY_SOFTWARE_SUMMARY = {
  total: 0,
  success: 0,
  failed: 0,
  pending: 0,
  other: 0,
}

const PC_STATUS_TABS = [
  { value: 'all', label: 'All' },
  { value: 'online', label: 'Online' },
  { value: 'offline', label: 'Offline' },
  { value: 'unknown', label: 'Unknown' },
]

const DATE_KEYS = [
  'last_seen',
  'requested_at',
  'started_at',
  'completed_at',
  'created_at',
  'received_at',
]

const SIZE_KEYS = ['file_size', 'size']
const ID_KEYS = ['pc_id', 'display_id', 'target_id', 'id']

// ==================================================
// COMMON STYLES (same as PC Management)
// ==================================================

const cardClass =
  'rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800'

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:focus:ring-blue-500/20'

const primaryButton =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50'

const secondaryButton =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'

const excelButton =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/20'

const cellClass = 'px-3 py-2.5 align-middle'

// ==================================================
// HELPERS
// ==================================================

// Local date (yyyy-mm-dd). toISOString() uses UTC and can shift the day.
const toDateKey = (date) => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

const today = () => toDateKey(new Date())

const formatDate = (value) => {
  if (!value) return 'N/A'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return 'N/A'

  return date.toLocaleString()
}

const formatFileSize = (bytes) => {
  const size = Number(bytes)

  if (!Number.isFinite(size) || size < 0) return 'N/A'
  if (size === 0) return '0 B'

  const units = ['B', 'KB', 'MB', 'GB', 'TB']

  const index = Math.min(
    Math.floor(Math.log(size) / Math.log(1024)),
    units.length - 1
  )

  return `${(size / 1024 ** index).toFixed(index === 0 ? 0 : 2)} ${units[index]}`
}

const normalizeStatus = (status) =>
  String(status || 'unknown').toLowerCase().trim()

const capitalize = (value) =>
  value.charAt(0).toUpperCase() + value.slice(1).replaceAll('_', ' ')

function isValidSlot(value) {
  const slot = Number(value)

  return (
    value !== null &&
    value !== undefined &&
    value !== '' &&
    Number.isInteger(slot) &&
    slot >= 1
  )
}

const formatSlot = (value) =>
  isValidSlot(value)
    ? `Slot ${String(Number(value)).padStart(2, '0')}`
    : NOT_ASSIGNED

const getFileSummary = (data) => {
  const result = {
    total: data.length,
    success: 0,
    failed: 0,
    pending: 0,
    other: 0,
  }

  data.forEach((item) => {
    const status = normalizeStatus(item.status)

    if (
      ['success', 'completed', 'installed', 'received', 'sent'].includes(status)
    ) {
      result.success += 1
    } else if (['failed', 'error'].includes(status)) {
      result.failed += 1
    } else if (['pending', 'processing', 'in_progress'].includes(status)) {
      result.pending += 1
    } else {
      result.other += 1
    }
  })

  return result
}

// ==================================================
// SMALL COMPONENTS
// ==================================================

function getPCStatus(value) {
  const status = normalizeStatus(value)

  if (status === 'online') {
    return {
      label: 'Online',
      badge:
        'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400',
      dot: 'bg-emerald-500',
    }
  }

  if (status === 'offline') {
    return {
      label: 'Offline',
      badge:
        'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400',
      dot: 'bg-rose-500',
    }
  }

  return {
    label: 'Unknown',
    badge:
      'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-400',
    dot: 'bg-amber-500',
  }
}

// PC status badge (same look as PC Management).
function PCStatusBadge({ status }) {
  const item = getPCStatus(status)

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${item.badge}`}
    >
      <span className={`h-2 w-2 rounded-full ${item.dot}`} />
      {item.label}
    </span>
  )
}

// Software / file operation status badge.
function OperationStatusBadge({ status }) {
  const value = normalizeStatus(status)

  let style =
    'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-400'
  let Icon = Clock3

  if (['success', 'completed', 'installed', 'received', 'sent'].includes(value)) {
    style =
      'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400'
    Icon = CheckCircle2
  } else if (['failed', 'error'].includes(value)) {
    style =
      'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400'
    Icon = XCircle
  } else if (['installing', 'running', 'processing', 'in_progress'].includes(value)) {
    style =
      'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-400'
    Icon = RefreshCw
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold ${style}`}
    >
      <Icon size={12} />
      {capitalize(value)}
    </span>
  )
}

function SlotBadge({ label }) {
  const assigned = label !== NOT_ASSIGNED

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-1 text-xs font-semibold ${
        assigned
          ? 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300'
          : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-600 dark:bg-slate-700/40 dark:text-slate-400'
      }`}
    >
      <LayoutGrid size={13} className="shrink-0" />
      {label}
    </span>
  )
}

// Same colored card as PC Management.
function SummaryCard({ title, count, description, icon: Icon, color }) {
  const styles = {
    blue: 'border-blue-200 bg-blue-50 text-blue-600 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-400',
    green:
      'border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400',
    red: 'border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400',
    amber:
      'border-amber-200 bg-amber-50 text-amber-600 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-400',
  }

  return (
    <article className={`rounded-xl border p-5 ${styles[color] || styles.blue}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium">{title}</p>
          <p className="mt-2 text-3xl font-bold text-slate-900 dark:text-slate-100">
            {count ?? 0}
          </p>
        </div>

        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white dark:bg-slate-800">
          <Icon size={22} />
        </span>
      </div>

      <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
        {description}
      </p>
    </article>
  )
}

// All / Online / Offline / Unknown buttons with counts.
function StatusFilter({ value, onChange, counts }) {
  return (
    <div
      role="group"
      aria-label="Filter PCs by status"
      className="inline-flex gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-700/60"
    >
      {PC_STATUS_TABS.map((option) => (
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
            {counts[option.value] ?? 0}
          </span>
        </button>
      ))}
    </div>
  )
}

// ==================================================
// MAIN REPORTS COMPONENT
// ==================================================

function Reports({ refreshing = false, onRefresh, authToken, onLogout }) {
  const [activeReport, setActiveReport] = useState('pcs')

  const [reportData, setReportData] = useState([])
  const [softwareData, setSoftwareData] = useState([])
  const [sharingData, setSharingData] = useState([])
  const [receivingData, setReceivingData] = useState([])

  const [summary, setSummary] = useState(EMPTY_PC_SUMMARY)
  const [softwareSummary, setSoftwareSummary] = useState(
    EMPTY_SOFTWARE_SUMMARY
  )

  // Remembers every table seen so the Table filter never shrinks.
  const [knownTables, setKnownTables] = useState([])

  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [tableFilter, setTableFilter] = useState('all')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')

  const [reportLoading, setReportLoading] = useState(true)
  const [exportLoading, setExportLoading] = useState(false)
  const [error, setError] = useState('')

  // Only the newest request is allowed to update the screen.
  const requestRef = useRef(0)

  // ==========================================
  // SEARCH DEBOUNCE
  // ==========================================

  useEffect(() => {
    const timerId = window.setTimeout(
      () => setDebouncedSearch(search.trim()),
      SEARCH_DEBOUNCE_MS
    )

    return () => window.clearTimeout(timerId)
  }, [search])

  // ==========================================
  // AUTH HEADERS
  // ==========================================

  const getHeaders = useCallback(
    () => ({
      Accept: 'application/json',
      Authorization: `Bearer ${authToken}`,
    }),
    [authToken]
  )

  // ==========================================
  // LOAD PC MANAGEMENT REPORT
  // ==========================================

  const loadPCReport = useCallback(async () => {
    if (!authToken) {
      setReportLoading(false)
      return
    }

    const requestId = ++requestRef.current

    setReportLoading(true)
    setError('')

    try {
      const params = new URLSearchParams()

      if (debouncedSearch) params.set('search', debouncedSearch)
      if (statusFilter !== 'all') params.set('status', statusFilter)
      if (tableFilter !== 'all') params.set('table', tableFilter)

      const query = params.toString()

      const [summaryResponse, pcsResponse] = await Promise.all([
        fetch(`${API_URL}/api/reports/summary`, {
          headers: getHeaders(),
          cache: 'no-store',
        }),

        fetch(`${API_URL}/api/reports/pcs${query ? `?${query}` : ''}`, {
          headers: getHeaders(),
          cache: 'no-store',
        }),
      ])

      if (requestId !== requestRef.current) return

      if (summaryResponse.status === 401 || pcsResponse.status === 401) {
        onLogout?.()
        throw new Error('Session expired. Please login again.')
      }

      if (!summaryResponse.ok || !pcsResponse.ok) {
        throw new Error('Unable to load PC Management Report.')
      }

      const summaryResult = await summaryResponse.json()
      const pcsResult = await pcsResponse.json()

      if (requestId !== requestRef.current) return

      if (!summaryResult.success || !pcsResult.success) {
        throw new Error(
          pcsResult.message ||
            summaryResult.message ||
            'PC report request failed.'
        )
      }

      const rows = Array.isArray(pcsResult.data) ? pcsResult.data : []

      setSummary(summaryResult.data || EMPTY_PC_SUMMARY)
      setReportData(rows)

      const tables = rows.map((pc) => pc.assigned_table).filter(Boolean)

      if (tables.length) {
        setKnownTables((current) =>
          [...new Set([...current, ...tables])].sort()
        )
      }
    } catch (err) {
      if (requestId !== requestRef.current) return

      console.error('CPCM PC Report Error:', err)
      setError(err.message || 'Unable to load PC report.')
    } finally {
      if (requestId === requestRef.current) setReportLoading(false)
    }
  }, [authToken, getHeaders, debouncedSearch, statusFilter, tableFilter, onLogout])

  // ==========================================
  // LOAD SOFTWARE DEPLOYMENT REPORT
  // ==========================================

  const loadSoftwareReport = useCallback(async () => {
    if (!authToken) {
      setReportLoading(false)
      return
    }

    const requestId = ++requestRef.current

    setReportLoading(true)
    setError('')

    try {
      const params = new URLSearchParams()

      if (debouncedSearch) params.set('search', debouncedSearch)
      if (statusFilter !== 'all') params.set('status', statusFilter)
      if (fromDate) params.set('from', fromDate)
      if (toDate) params.set('to', toDate)

      const query = params.toString()

      const response = await fetch(
        `${API_URL}/api/reports/software-deployments${query ? `?${query}` : ''}`,
        {
          headers: getHeaders(),
          cache: 'no-store',
        }
      )

      if (requestId !== requestRef.current) return

      if (response.status === 401) {
        onLogout?.()
        throw new Error('Session expired. Please login again.')
      }

      if (!response.ok) {
        const result = await response.json().catch(() => ({}))

        throw new Error(
          result.message || 'Unable to load Software Deployment Report.'
        )
      }

      const result = await response.json()

      if (requestId !== requestRef.current) return

      if (!result.success) {
        throw new Error(result.message || 'Software report request failed.')
      }

      setSoftwareData(Array.isArray(result.data) ? result.data : [])
      setSoftwareSummary(result.summary || EMPTY_SOFTWARE_SUMMARY)
    } catch (err) {
      if (requestId !== requestRef.current) return

      console.error('CPCM Software Report Error:', err)
      setError(err.message || 'Unable to load Software Deployment Report.')
    } finally {
      if (requestId === requestRef.current) setReportLoading(false)
    }
  }, [authToken, getHeaders, debouncedSearch, statusFilter, fromDate, toDate, onLogout])

  // ==========================================
  // LOAD FILE SHARING REPORT (Main PC -> Lab PCs)
  // ==========================================

  const loadFileSharingReport = useCallback(async () => {
    if (!authToken) {
      setReportLoading(false)
      return
    }

    const requestId = ++requestRef.current

    setReportLoading(true)
    setError('')

    try {
      const response = await fetch(`${API_URL}/api/file-distribution/history`, {
        headers: getHeaders(),
        cache: 'no-store',
      })

      if (requestId !== requestRef.current) return

      if (response.status === 401) {
        onLogout?.()
        throw new Error('Session expired. Please login again.')
      }

      if (!response.ok) {
        const result = await response.json().catch(() => ({}))

        throw new Error(result.message || 'Unable to load File Sharing Report.')
      }

      const result = await response.json()

      if (requestId !== requestRef.current) return

      if (!result.success) {
        throw new Error(
          result.message || 'File Sharing Report request failed.'
        )
      }

      setSharingData(Array.isArray(result.transfers) ? result.transfers : [])
    } catch (err) {
      if (requestId !== requestRef.current) return

      console.error('CPCM File Sharing Report Error:', err)
      setError(err.message || 'Unable to load File Sharing Report.')
    } finally {
      if (requestId === requestRef.current) setReportLoading(false)
    }
  }, [authToken, getHeaders, onLogout])

  // ==========================================
  // LOAD FILE RECEIVING REPORT (Lab PCs -> Main PC)
  // ==========================================

  const loadFileReceivingReport = useCallback(() => {
    const requestId = ++requestRef.current

    setReportLoading(true)
    setError('')

    try {
      const storedHistory = localStorage.getItem(RECEIVED_HISTORY_KEY)
      const parsedHistory = storedHistory ? JSON.parse(storedHistory) : []

      setReceivingData(Array.isArray(parsedHistory) ? parsedHistory : [])
    } catch (err) {
      console.error('CPCM File Receiving History Error:', err)

      setReceivingData([])
      setError('Unable to read File Receiving history from this browser.')
    } finally {
      if (requestId === requestRef.current) setReportLoading(false)
    }
  }, [])

  // ==========================================
  // LOAD ACTIVE REPORT
  // ==========================================

  useEffect(() => {
    if (activeReport === 'pcs') {
      loadPCReport()
    } else if (activeReport === 'software') {
      loadSoftwareReport()
    } else if (activeReport === 'sharing') {
      loadFileSharingReport()
    } else if (activeReport === 'receiving') {
      loadFileReceivingReport()
    }
  }, [
    activeReport,
    loadPCReport,
    loadSoftwareReport,
    loadFileSharingReport,
    loadFileReceivingReport,
  ])

  // ==========================================
  // REPORT COLUMNS
  // ==========================================

  const pcColumns = [
    { key: 'id', label: 'Database ID' },
    { key: 'display_id', label: 'PC ID' },
    { key: 'pc_name', label: 'PC Name' },
    { key: 'ip_address', label: 'IP Address' },
    { key: 'assigned_table', label: 'Assigned Table' },
    { key: 'position_slot', label: 'Position Slot' },
    { key: 'os', label: 'Operating System' },
    { key: 'status', label: 'Status' },
    { key: 'last_seen', label: 'Last Seen' },
  ]

  const softwareColumns = [
    { key: 'target_id', label: 'Target ID' },
    { key: 'request_id', label: 'Request ID' },
    { key: 'software_name', label: 'Software Name' },
    { key: 'version', label: 'Version' },
    { key: 'pc_id', label: 'PC ID' },
    { key: 'pc_name', label: 'PC Name' },
    { key: 'status', label: 'Installation Status' },
    { key: 'message', label: 'Message' },
    { key: 'requested_by', label: 'Requested By' },
    { key: 'requested_at', label: 'Requested At' },
    { key: 'started_at', label: 'Started At' },
    { key: 'completed_at', label: 'Completed At' },
  ]

  const sharingColumns = [
    { key: 'id', label: 'Transfer ID' },
    { key: 'original_filename', label: 'File Name' },
    { key: 'file_size', label: 'File Size' },
    { key: 'pc_id', label: 'Destination PC ID' },
    { key: 'pc_name', label: 'Destination PC Name' },
    { key: 'ip_address', label: 'IP Address' },
    { key: 'status', label: 'Transfer Status' },
    { key: 'created_at', label: 'Sent Date' },
    { key: 'completed_at', label: 'Completed Date' },
  ]

  const receivingColumns = [
    { key: 'file_name', label: 'File Name' },
    { key: 'file_path', label: 'File Path' },
    { key: 'size', label: 'File Size' },
    { key: 'pc_id', label: 'Source PC ID' },
    { key: 'pc_name', label: 'Source PC Name' },
    { key: 'status', label: 'Receiving Status' },
    { key: 'received_at', label: 'Received Date' },
  ]

  // ==========================================
  // ACTIVE REPORT CONFIG
  // ==========================================

  const reportConfig = {
    pcs: {
      title: 'PC Management Report',
      prefix: 'CPCM_PC_Report',
      columns: pcColumns,
      data: reportData,
      icon: Monitor,
      description: 'Computer details and current connection status.',
    },

    software: {
      title: 'Software Deployment Report',
      prefix: 'CPCM_Software_Deployment_Report',
      columns: softwareColumns,
      data: softwareData,
      icon: Package,
      description:
        'Software installation requests and PC-wise deployment status.',
    },

    sharing: {
      title: 'File Sharing Report',
      prefix: 'CPCM_File_Sharing_Report',
      columns: sharingColumns,
      data: sharingData,
      icon: Send,
      description: 'Files sent from the Main PC to laboratory computers.',
    },

    receiving: {
      title: 'File Receiving Report',
      prefix: 'CPCM_File_Receiving_Report',
      columns: receivingColumns,
      data: receivingData,
      icon: Inbox,
      description: 'Files received from laboratory computers to the Main PC.',
    },
  }

  const config = reportConfig[activeReport]
  const reportTitle = config.title
  const filePrefix = config.prefix
  const currentColumns = config.columns
  const ReportIcon = config.icon

  // ==========================================
  // FILE REPORT FILTERING (client side)
  // ==========================================

  const currentData = useMemo(() => {
    let data = config.data || []

    if (activeReport === 'sharing' || activeReport === 'receiving') {
      const keyword = search.trim().toLowerCase()

      if (keyword) {
        data = data.filter((item) =>
          [
            item.original_filename,
            item.file_name,
            item.file_path,
            item.pc_name,
            item.pc_id,
            item.ip_address,
            item.status,
          ].some((value) =>
            String(value ?? '').toLowerCase().includes(keyword)
          )
        )
      }

      if (statusFilter !== 'all') {
        data = data.filter(
          (item) => normalizeStatus(item.status) === statusFilter
        )
      }

      if (fromDate || toDate) {
        data = data.filter((item) => {
          const dateValue =
            activeReport === 'sharing' ? item.created_at : item.received_at

          if (!dateValue) return false

          const date = new Date(dateValue)

          if (Number.isNaN(date.getTime())) return false

          const dateOnly = toDateKey(date)

          if (fromDate && dateOnly < fromDate) return false
          if (toDate && dateOnly > toDate) return false

          return true
        })
      }
    }

    return data
  }, [config.data, activeReport, search, statusFilter, fromDate, toDate])

  // ==========================================
  // CURRENT SUMMARY
  // ==========================================

  const currentSummary = useMemo(() => {
    if (activeReport === 'pcs') return summary
    if (activeReport === 'software') return softwareSummary

    return getFileSummary(currentData)
  }, [activeReport, summary, softwareSummary, currentData])

  // ==========================================
  // SUMMARY CARDS
  // ==========================================

  const summaryCards = useMemo(() => {
    if (activeReport === 'pcs') {
      return [
        {
          label: 'Total PCs',
          value: summary.total,
          icon: Monitor,
          color: 'blue',
          description: 'Registered computers',
        },
        {
          label: 'Online PCs',
          value: summary.online,
          icon: MonitorCheck,
          color: 'green',
          description: 'Currently online',
        },
        {
          label: 'Offline PCs',
          value: summary.offline,
          icon: MonitorX,
          color: 'red',
          description: 'Currently offline',
        },
        {
          label: 'Other Status',
          value: summary.other,
          icon: CircleHelp,
          color: 'amber',
          description: 'Unknown or other',
        },
      ]
    }

    if (activeReport === 'software') {
      return [
        {
          label: 'Total Deployments',
          value: softwareSummary.total,
          icon: Package,
          color: 'blue',
          description: 'Total installation targets',
        },
        {
          label: 'Successful',
          value: softwareSummary.success,
          icon: CheckCircle2,
          color: 'green',
          description: 'Successfully installed',
        },
        {
          label: 'Failed',
          value: softwareSummary.failed,
          icon: XCircle,
          color: 'red',
          description: 'Installation failed',
        },
        {
          label: 'Pending',
          value: softwareSummary.pending,
          icon: Clock3,
          color: 'amber',
          description: 'Waiting or in progress',
        },
      ]
    }

    return [
      {
        label: 'Total Records',
        value: currentSummary.total,
        icon: File,
        color: 'blue',
        description: 'Total file records',
      },
      {
        label: 'Successful',
        value: currentSummary.success,
        icon: CheckCircle2,
        color: 'green',
        description: 'Completed operations',
      },
      {
        label: 'Failed',
        value: currentSummary.failed,
        icon: XCircle,
        color: 'red',
        description: 'Failed operations',
      },
      {
        label: 'Pending',
        value: currentSummary.pending,
        icon: Clock3,
        color: 'amber',
        description: 'Pending operations',
      },
    ]
  }, [activeReport, summary, softwareSummary, currentSummary])

  const pcStatusCounts = {
    all: summary.total,
    online: summary.online,
    offline: summary.offline,
    unknown: summary.other,
  }

  const hasActiveFilters =
    Boolean(search.trim()) ||
    statusFilter !== 'all' ||
    tableFilter !== 'all' ||
    Boolean(fromDate) ||
    Boolean(toDate)

  // ==========================================
  // EXPORT DATA FORMATTING
  // ==========================================

  const getExportValue = (row, column) => {
    const value = row[column.key]

    if (column.key === 'position_slot') return formatSlot(value)
    if (column.key === 'assigned_table') return value || NOT_ASSIGNED

    if (value === null || value === undefined || value === '') return ''

    if (DATE_KEYS.includes(column.key)) return formatDate(value)
    if (SIZE_KEYS.includes(column.key)) return formatFileSize(value)

    return value
  }

  // ==========================================
  // EXPORT EXCEL
  // ==========================================

  const exportExcel = () => {
    if (!currentData.length) return

    try {
      setExportLoading(true)

      const details = currentData.map((row) => {
        const formattedRow = {}

        currentColumns.forEach((column) => {
          formattedRow[column.label] = getExportValue(row, column)
        })

        return formattedRow
      })

      const summaryRows = [
        { Metric: 'Report Name', Value: reportTitle },
        { Metric: 'Generated Date', Value: new Date().toLocaleString() },
        { Metric: 'Total Records', Value: currentData.length },

        ...Object.entries(currentSummary).map(([key, value]) => ({
          Metric: capitalize(key),
          Value: value ?? 0,
        })),

        { Metric: 'Search Filter', Value: search || 'All' },
        { Metric: 'Status Filter', Value: statusFilter },

        ...(activeReport === 'pcs'
          ? [{ Metric: 'Table Filter', Value: tableFilter }]
          : [
              { Metric: 'From Date', Value: fromDate || 'All' },
              { Metric: 'To Date', Value: toDate || 'All' },
            ]),
      ]

      const workbook = XLSX.utils.book_new()

      const summarySheet = XLSX.utils.json_to_sheet(summaryRows)
      const detailsSheet = XLSX.utils.json_to_sheet(details)

      summarySheet['!cols'] = [{ wch: 24 }, { wch: 32 }]

      detailsSheet['!cols'] = currentColumns.map((column) => ({
        wch: Math.max(column.label.length + 4, 18),
      }))

      if (details.length) {
        detailsSheet['!autofilter'] = {
          ref: XLSX.utils.encode_range({
            s: { r: 0, c: 0 },
            e: { r: details.length, c: currentColumns.length - 1 },
          }),
        }
      }

      XLSX.utils.book_append_sheet(workbook, summarySheet, 'Summary')
      XLSX.utils.book_append_sheet(workbook, detailsSheet, 'Report Details')

      XLSX.writeFile(workbook, `${filePrefix}_${today()}.xlsx`)
    } catch (err) {
      console.error('Excel Export Error:', err)
      setError('Unable to export Excel report.')
    } finally {
      setExportLoading(false)
    }
  }

  // ==========================================
  // EXPORT PDF
  // ==========================================

  const exportPDF = () => {
    if (!currentData.length) return

    try {
      setExportLoading(true)

      const doc = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
      })

      const pageWidth = doc.internal.pageSize.getWidth()
      const pageHeight = doc.internal.pageSize.getHeight()

      doc.setFillColor(15, 35, 70)
      doc.rect(0, 0, pageWidth, 38, 'F')

      doc.setTextColor(255, 255, 255)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(19)
      doc.text('CPCM', 14, 15)

      doc.setFontSize(11)
      doc.setFont('helvetica', 'normal')
      doc.text('Centralized PC Management System', 14, 23)

      doc.setFontSize(15)
      doc.setFont('helvetica', 'bold')
      doc.text(reportTitle, 14, 32)

      doc.setTextColor(60, 70, 85)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9)

      doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 46)

      doc.text(`Total Records: ${currentData.length}`, pageWidth - 14, 46, {
        align: 'right',
      })

      const summaryY = 56

      doc.setFont('helvetica', 'bold')
      doc.setFontSize(11)
      doc.setTextColor(25, 45, 75)
      doc.text('Report Summary', 14, summaryY)

      const summaryEntries = Object.entries(currentSummary)
      const cardGap = 5

      const cardWidth =
        (pageWidth - 28 - cardGap * (summaryEntries.length - 1)) /
        summaryEntries.length

      summaryEntries.forEach(([key, value], index) => {
        const x = 14 + index * (cardWidth + cardGap)
        const y = summaryY + 5

        doc.setFillColor(242, 246, 252)
        doc.roundedRect(x, y, cardWidth, 18, 2, 2, 'F')

        doc.setFont('helvetica', 'normal')
        doc.setFontSize(8)
        doc.setTextColor(90, 100, 115)
        doc.text(capitalize(key), x + 4, y + 6)

        doc.setFont('helvetica', 'bold')
        doc.setFontSize(13)
        doc.setTextColor(25, 45, 75)
        doc.text(String(value ?? 0), x + 4, y + 14)
      })

      const filterY = summaryY + 31

      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8)
      doc.setTextColor(90, 100, 115)

      const filterText =
        activeReport === 'pcs'
          ? `Search: ${search || 'All'} | Status: ${statusFilter} | Table: ${tableFilter}`
          : `Search: ${search || 'All'} | Status: ${statusFilter} | From: ${fromDate || 'All'} | To: ${toDate || 'All'}`

      doc.text(filterText, 14, filterY)

      autoTable(doc, {
        head: [currentColumns.map((column) => column.label)],
        body: currentData.map((row) =>
          currentColumns.map((column) => {
            const value = getExportValue(row, column)
            return value === '' ? 'N/A' : String(value)
          })
        ),
        startY: filterY + 7,
        theme: 'grid',
        margin: { left: 14, right: 14, bottom: 17 },

        styles: {
          font: 'helvetica',
          fontSize: 7,
          cellPadding: 2.5,
          overflow: 'linebreak',
          textColor: [55, 65, 80],
          lineColor: [225, 230, 238],
          lineWidth: 0.15,
        },

        headStyles: {
          fillColor: [37, 99, 235],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 7,
        },

        alternateRowStyles: {
          fillColor: [245, 248, 252],
        },
      })

      // Footer is drawn after the table so "Page X of Y" has the real total.
      const totalPages = doc.internal.getNumberOfPages()

      for (let page = 1; page <= totalPages; page += 1) {
        doc.setPage(page)
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(8)
        doc.setTextColor(120, 130, 145)

        doc.text(
          'CPCM - Centralized PC Management System',
          14,
          pageHeight - 8
        )

        doc.text(`Page ${page} of ${totalPages}`, pageWidth - 14, pageHeight - 8, {
          align: 'right',
        })
      }

      doc.save(`${filePrefix}_${today()}.pdf`)
    } catch (err) {
      console.error('PDF Export Error:', err)
      setError('Unable to export PDF report.')
    } finally {
      setExportLoading(false)
    }
  }

  // ==========================================
  // REFRESH / CHANGE REPORT
  // ==========================================

  const handleRefresh = () => {
    if (activeReport === 'pcs') {
      loadPCReport()
      onRefresh?.()
    } else if (activeReport === 'software') {
      loadSoftwareReport()
    } else if (activeReport === 'sharing') {
      loadFileSharingReport()
    } else {
      loadFileReceivingReport()
    }
  }

  const changeReport = (report) => {
    if (report === activeReport) return

    setActiveReport(report)
    setSearch('')
    setDebouncedSearch('')
    setStatusFilter('all')
    setTableFilter('all')
    setFromDate('')
    setToDate('')
    setError('')
  }

  const clearFilters = () => {
    setSearch('')
    setDebouncedSearch('')
    setStatusFilter('all')
    setTableFilter('all')
    setFromDate('')
    setToDate('')
  }

  // ==========================================
  // TABLE CELL
  // ==========================================

  const renderCell = (row, column) => {
    const value = row[column.key]

    if (column.key === 'status') {
      return activeReport === 'pcs' ? (
        <PCStatusBadge status={value} />
      ) : (
        <OperationStatusBadge status={value} />
      )
    }

    if (column.key === 'position_slot') {
      return <SlotBadge label={formatSlot(value)} />
    }

    if (column.key === 'assigned_table') {
      return (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm text-slate-500 dark:text-slate-400">
          <LayoutGrid size={14} className="shrink-0 text-blue-500" />
          {value || NOT_ASSIGNED}
        </span>
      )
    }

    if (DATE_KEYS.includes(column.key)) {
      return (
        <span className="whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">
          {formatDate(value)}
        </span>
      )
    }

    if (SIZE_KEYS.includes(column.key)) {
      return (
        <span className="whitespace-nowrap text-xs font-medium text-slate-600 dark:text-slate-300">
          {formatFileSize(value)}
        </span>
      )
    }

    if (ID_KEYS.includes(column.key)) {
      return (
        <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-200">
          {value ?? 'N/A'}
        </span>
      )
    }

    if (column.key === 'pc_name') {
      return (
        <span
          title={String(value ?? '')}
          className="block max-w-[240px] truncate text-sm font-semibold text-slate-800 dark:text-slate-200"
        >
          {value ?? 'N/A'}
        </span>
      )
    }

    return (
      <span
        title={String(value ?? '')}
        className="block max-w-[240px] truncate text-sm text-slate-500 dark:text-slate-400"
      >
        {value ?? 'N/A'}
      </span>
    )
  }

  // ==========================================
  // MAIN UI
  // ==========================================

  const reportTabs = [
    { key: 'pcs', label: 'PC Management Report', icon: Monitor },
    { key: 'software', label: 'Software Deployment Report', icon: Package },
    { key: 'sharing', label: 'File Sharing Report', icon: Send },
    { key: 'receiving', label: 'File Receiving Report', icon: Inbox },
  ]

  const searchPlaceholder =
    activeReport === 'pcs'
      ? 'Search PC name, IP address, OS...'
      : activeReport === 'software'
        ? 'Search software, version, PC name or ID...'
        : 'Search file name, PC name, PC ID...'

  const dateLabel =
    activeReport === 'software'
      ? 'Requested Date'
      : activeReport === 'sharing'
        ? 'Sent Date'
        : 'Received Date'

  const recordLabel =
    activeReport === 'pcs'
      ? 'PC records'
      : activeReport === 'software'
        ? 'deployment records'
        : 'file records'

  return (
    <main className="min-w-0 space-y-6 bg-slate-50 p-4 text-slate-800 sm:p-6 lg:p-7 dark:bg-slate-900 dark:text-slate-200">
      {/* PAGE HEADER */}

      <section className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
            <ChartNoAxesCombined size={23} />
          </div>

          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Reports & Analytics
            </h1>

            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              View and analyze centralized PC management data.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={reportLoading || refreshing}
            className={secondaryButton}
          >
            <RefreshCw
              size={16}
              className={reportLoading || refreshing ? 'animate-spin' : ''}
            />
            Refresh
          </button>

          <button
            type="button"
            onClick={exportExcel}
            disabled={reportLoading || exportLoading || !currentData.length}
            className={excelButton}
          >
            <FileSpreadsheet size={16} />
            {exportLoading ? 'Exporting...' : 'Export Excel'}
          </button>

          <button
            type="button"
            onClick={exportPDF}
            disabled={reportLoading || exportLoading || !currentData.length}
            className={primaryButton}
          >
            <FileText size={16} />
            Export PDF
          </button>
        </div>
      </section>

      {/* ERROR */}

      {error && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
        >
          <p>{error}</p>

          <button
            type="button"
            onClick={() => setError('')}
            aria-label="Dismiss error"
            className="rounded p-1 hover:bg-rose-100 dark:hover:bg-rose-500/20"
          >
            <X size={17} />
          </button>
        </div>
      )}

      {/* REPORT TABS */}

      <nav
        aria-label="Report type"
        className={`${cardClass} flex flex-wrap gap-2 p-2`}
      >
        {reportTabs.map((tab) => {
          const TabIcon = tab.icon
          const active = activeReport === tab.key

          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => changeReport(tab.key)}
              aria-pressed={active}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
                active
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              <TabIcon size={17} />
              {tab.label}
            </button>
          )
        })}
      </nav>

      {/* SUMMARY CARDS */}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map((card) => (
          <SummaryCard
            key={card.label}
            title={card.label}
            count={card.value}
            description={card.description}
            icon={card.icon}
            color={card.color}
          />
        ))}
      </section>

      {/* REPORT SECTION */}

      <section className={`${cardClass} overflow-hidden`}>
        {/* SECTION HEADER + FILTERS */}

        <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 sm:px-6 dark:border-slate-700">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400">
                <ReportIcon size={22} />
              </div>

              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {reportTitle}
                </h2>

                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {config.description}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <div className="relative">
                <Search
                  size={17}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={searchPlaceholder}
                  aria-label="Search report"
                  className={`${inputClass} pl-10 sm:w-72`}
                />
              </div>

              {activeReport === 'pcs' ? (
                <>
                  <StatusFilter
                    value={statusFilter}
                    onChange={setStatusFilter}
                    counts={pcStatusCounts}
                  />

                  <select
                    value={tableFilter}
                    onChange={(event) => setTableFilter(event.target.value)}
                    aria-label="Filter by table"
                    className={`${inputClass} sm:w-44`}
                  >
                    <option value="all">All Tables</option>

                    {knownTables.map((table) => (
                      <option key={table} value={table}>
                        {table}
                      </option>
                    ))}
                  </select>
                </>
              ) : (
                <div className="relative">
                  <Filter
                    size={15}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />

                  <select
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                    aria-label="Filter by status"
                    className={`${inputClass} pl-9 sm:w-44`}
                  >
                    <option value="all">All Status</option>
                    <option value="success">Success</option>
                    <option value="completed">Completed</option>
                    <option value="installed">Installed</option>
                    <option value="received">Received</option>
                    <option value="sent">Sent</option>
                    <option value="failed">Failed</option>
                    <option value="error">Error</option>
                    <option value="pending">Pending</option>
                    <option value="installing">Installing</option>
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* DATE FILTER */}

          {activeReport !== 'pcs' && (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <CalendarDays size={15} />
                {dateLabel}
              </div>

              <div className="flex flex-wrap gap-2">
                <input
                  type="date"
                  value={fromDate}
                  max={toDate || undefined}
                  onChange={(event) => setFromDate(event.target.value)}
                  aria-label="From date"
                  className={`${inputClass} !w-auto`}
                />

                <input
                  type="date"
                  value={toDate}
                  min={fromDate || undefined}
                  onChange={(event) => setToDate(event.target.value)}
                  aria-label="To date"
                  className={`${inputClass} !w-auto`}
                />

                {(fromDate || toDate) && (
                  <button
                    type="button"
                    onClick={() => {
                      setFromDate('')
                      setToDate('')
                    }}
                    className={secondaryButton}
                  >
                    <X size={15} />
                    Clear Dates
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* REPORT TABLE */}

        {reportLoading ? (
          <div className="flex items-center justify-center gap-3 px-5 py-12">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-200 border-t-blue-600" />
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Loading {reportTitle}...
            </p>
          </div>
        ) : currentData.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400">
              <ReportIcon size={27} />
            </div>

            <h3 className="font-semibold text-slate-800 dark:text-slate-200">
              No records found
            </h3>

            <p className="mx-auto mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
              {hasActiveFilters
                ? 'Change the search or filters and try again.'
                : 'There is no data available for this report yet.'}
            </p>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className={`${secondaryButton} mt-4`}
              >
                <X size={16} />
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[1000px] border-collapse text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-700/50 dark:text-slate-400">
                <tr>
                  {currentColumns.map((column) => (
                    <th
                      key={column.key}
                      scope="col"
                      className="whitespace-nowrap px-3 py-3 font-semibold"
                    >
                      {column.label}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                {currentData.map((row, index) => (
                  <tr
                    key={row.id ?? row.target_id ?? `${activeReport}-${index}`}
                    className="transition-colors hover:bg-blue-50/50 dark:hover:bg-slate-700/40"
                  >
                    {currentColumns.map((column) => (
                      <td key={column.key} className={cellClass}>
                        {renderCell(row, column)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* TABLE FOOTER */}

        <div className="flex flex-col gap-2 border-t border-slate-100 px-5 py-4 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6 dark:border-slate-700">
          <p className="text-slate-500 dark:text-slate-400">
            Showing{' '}
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              {currentData.length}
            </span>{' '}
            {recordLabel}
          </p>

          <p className="flex items-center gap-2 text-xs text-slate-400 dark:text-slate-500">
            <CalendarDays size={14} />
            Generated: {new Date().toLocaleDateString()} · CPCM
          </p>
        </div>
      </section>

      {/* FILE RECEIVING HISTORY NOTE */}

      {activeReport === 'receiving' && (
        <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 dark:border-blue-500/20 dark:bg-blue-500/10">
          <HardDrive
            size={18}
            className="mt-0.5 shrink-0 text-blue-600 dark:text-blue-400"
          />

          <div>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              File Receiving History
            </p>

            <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">
              This report reads the receiving history saved by the File
              Distribution page in this browser. Only records saved in the
              receiving history are displayed here.
            </p>
          </div>
        </div>
      )}
    </main>
  )
}

export default Reports