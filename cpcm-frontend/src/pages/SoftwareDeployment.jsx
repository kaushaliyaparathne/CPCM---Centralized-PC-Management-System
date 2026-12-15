import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import {
  AlertCircle,
  Boxes,
  CheckCircle2,
  Clock3,
  Download,
  FileUp,
  History as HistoryIcon,
  LoaderCircle,
  Monitor,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Rocket,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react'

import { useAlert } from '../context/AlertContext'

// --------------------------------------------------
// API configuration
// --------------------------------------------------

const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '')

const SOFTWARE_API_URL = `${API_URL}/api/software`
const PC_API_URL = `${API_URL}/api/pcs`

const HISTORY_POLL_INTERVAL = 3000

const EMPTY_LIST = []

const EMPTY_FORM = {
  software_name: '',
  version: '',
  description: '',
  installer: null,
}

// --------------------------------------------------
// COMMON CPCM DESIGN
// --------------------------------------------------

const commonCard =
  'overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800'

const brandIconBox =
  'bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400'

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:focus:ring-blue-500/20'

const primaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:focus:ring-offset-slate-800'

const secondaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'

const smallButton =
  'inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50'

const smallBlue = `${smallButton} border-blue-200 bg-white text-blue-700 hover:bg-blue-50 dark:border-blue-500/30 dark:bg-transparent dark:text-blue-300 dark:hover:bg-blue-500/10`

const smallRose = `${smallButton} border-rose-200 bg-white text-rose-600 hover:bg-rose-50 dark:border-rose-500/30 dark:bg-transparent dark:text-rose-300 dark:hover:bg-rose-500/10`

const smallGreen = `${smallButton} border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700`

const theadClass =
  'bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-700/50 dark:text-slate-400'

const tbodyClass = 'divide-y divide-slate-100 dark:divide-slate-700'

const thClass = 'px-5 py-4 font-semibold'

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
  violet: {
    card: 'border-violet-100 bg-violet-50 dark:border-violet-500/20 dark:bg-violet-500/10',
    icon: 'bg-white text-violet-600 dark:bg-violet-500/20 dark:text-violet-300',
    text: 'text-violet-700 dark:text-violet-300',
    bar: 'bg-violet-500',
    track: 'bg-violet-100 dark:bg-violet-500/20',
  },
  red: {
    card: 'border-rose-100 bg-rose-50 dark:border-rose-500/20 dark:bg-rose-500/10',
    icon: 'bg-white text-rose-600 dark:bg-rose-500/20 dark:text-rose-300',
    text: 'text-rose-700 dark:text-rose-300',
    bar: 'bg-rose-500',
    track: 'bg-rose-100 dark:bg-rose-500/20',
  },
}

const badgeStyles = {
  green:
    'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400',
  red: 'border border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400',
  blue: 'border border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-300',
  amber:
    'border border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-400',
}

// --------------------------------------------------
// Helpers
// --------------------------------------------------

async function readResponse(response) {
  let data = {}

  try {
    data = await response.json()
  } catch {
    data = {}
  }

  if (!response.ok || data.success === false) {
    const error = new Error(
      data.message || `Request failed. HTTP ${response.status}`,
    )
    error.status = response.status
    throw error
  }

  return data
}

function getArray(data, possibleKeys = []) {
  if (Array.isArray(data)) return data

  for (const key of possibleKeys) {
    if (Array.isArray(data?.[key])) return data[key]
  }

  if (Array.isArray(data?.data)) return data.data
  if (Array.isArray(data?.results)) return data.results

  return []
}

function formatDate(value) {
  if (!value) return '—'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return '—'

  return date.toLocaleString()
}

function normalizeStatus(status) {
  return String(status || '')
    .toLowerCase()
    .trim()
    .replace(/_/g, ' ')
}

function isPending(status) {
  return normalizeStatus(status) === 'pending'
}

function isInstalling(status) {
  return ['in progress', 'installing'].includes(normalizeStatus(status))
}

function isInProgress(status) {
  return isPending(status) || isInstalling(status)
}

function isSuccess(status) {
  return ['success', 'completed'].includes(normalizeStatus(status))
}

function isFailed(status) {
  return normalizeStatus(status) === 'failed'
}

function getStatusClass(status) {
  if (isSuccess(status)) return badgeStyles.green
  if (isFailed(status)) return badgeStyles.red
  if (isInstalling(status)) return badgeStyles.blue
  return badgeStyles.amber
}

function getStatusLabel(status) {
  if (isSuccess(status)) return 'Success'
  if (isFailed(status)) return 'Failed'
  if (isInstalling(status)) return 'Installing'
  return 'Pending'
}

function getPCName(pc) {
  return pc.pc_name || pc.name || `PC ${pc.id}`
}

// Normalize PC status consistently
function normalizePCStatus(status) {
  return String(status || 'unknown')
    .trim()
    .toLowerCase()
}

function getPCIconStyle(status) {
  const normalizedStatus = normalizePCStatus(status)

  if (normalizedStatus === 'online') {
    return 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400'
  }

  if (normalizedStatus === 'offline') {
    return 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400'
  }

  return 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400'
}

// Return the first non-empty value found in a list of possible keys
function pickValue(item, keys) {
  for (const key of keys) {
    const value = item?.[key]

    if (value !== undefined && value !== null && String(value).trim() !== '') {
      return value
    }
  }

  return null
}

function padNumber(value) {
  return String(value).padStart(2, '0')
}

// "1" -> "Table 01", "Table 1" -> "Table 1", "Lab A" -> "Lab A"
function formatLocation(value) {
  if (value === null || value === undefined || value === '') return null

  const text = String(value).trim()

  return /^\d+$/.test(text) ? `Table ${padNumber(text)}` : text
}

// "1" -> "Slot 01", "Slot 2" -> "Slot 2"
function formatSlot(value) {
  if (value === null || value === undefined || value === '') return null

  const text = String(value).trim()

  return /^\d+$/.test(text) ? `Slot ${padNumber(text)}` : text
}

function getPCInfo(pc) {
  return {
    ip: pickValue(pc, ['ip_address', 'ip']),
    location: formatLocation(
      pickValue(pc, ['location', 'table', 'table_no', 'table_number', 'lab', 'room']),
    ),
    slot: formatSlot(
      pickValue(pc, [
        'position',
        'slot',
        'slot_no',
        'slot_number',
        'position_slot',
        'seat',
      ]),
    ),
    os: pickValue(pc, [
      'os',
      'operating_system',
      'os_name',
      'os_version',
      'os_info',
    ]),
  }
}

// Find the PC related to an installation-history record and prepare
// the visible PC ID, assigned table and slot information.

function getHistoryPCDetails(item, pcs = []) {
  const historyPCId = pickValue(item, [
    'pc_id',
    'computer_id',
    'target_pc_id',
  ])

  const historyPCName = pickValue(item, [
    'pc_name',
    'computer_name',
    'hostname',
  ])

  // 1. First priority: Exact database ID match
  let matchedPC = historyPCId !== null
    ? pcs.find(
        (pc) => String(pc.id) === String(historyPCId),
      )
    : null

  // 2. Second priority: Display ID match
  if (!matchedPC && historyPCId !== null) {
    matchedPC = pcs.find(
      (pc) =>
        pc.display_id !== undefined &&
        pc.display_id !== null &&
        String(pc.display_id) === String(historyPCId),
    )
  }

  // 3. Last priority: PC name match
  if (!matchedPC && historyPCName) {
    const sameNamePCs = pcs.filter(
      (pc) =>
        getPCName(pc).toLowerCase() ===
        String(historyPCName).toLowerCase(),
    )

    // Only use name matching when it is unique
    if (sameNamePCs.length === 1) {
      matchedPC = sameNamePCs[0]
    }
  }

  const source = matchedPC || item
  const pcInfo = getPCInfo(source)

  const pcId =
    pickValue(matchedPC || {}, ['display_id', 'pc_number']) ||
    pickValue(item, ['display_id', 'pc_display_id']) ||
    pickValue(matchedPC || {}, ['id', 'pc_id']) ||
    historyPCId

  const location =
    pcInfo.location ||
    formatLocation(
      pickValue(item, [
        'location',
        'table',
        'table_no',
        'table_number',
        'lab',
        'room',
      ]),
    )

  const slot =
    pcInfo.slot ||
    formatSlot(
      pickValue(item, [
        'position',
        'slot',
        'slot_no',
        'slot_number',
        'position_slot',
        'seat',
      ]),
    )

  return {
    pc: matchedPC,
    pcName: matchedPC
      ? getPCName(matchedPC)
      : historyPCName || '—',
    pcId: pcId || '—',
    location: location || 'Not assigned',
    slot: slot || 'Not assigned',
  }
}

function getTargetId(item) {
  return item.target_id ?? item.id ?? null
}

function getInstallerType(filename) {
  const extension = String(filename || '')
    .split('.')
    .pop()
    ?.toLowerCase()

  if (extension === 'msi') return 'MSI'
  if (extension === 'exe') return 'EXE'

  return '—'
}

function defaultSilentArgs(extension) {
  const type = String(extension || '').toUpperCase()

  if (type === 'MSI') return '/qn /norestart'
  if (type === 'EXE') return '/S'

  return ''
}

function displayFilename(filename) {
  return String(filename || '').replace(/^\d{10,}-/, '')
}

// --------------------------------------------------
// Small presentational components
// --------------------------------------------------

function SectionHeader({ icon: Icon, title, subtitle, right }) {
  return (
    <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between dark:border-slate-700">
      <div className="flex items-center gap-3">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${brandIconBox}`}
        >
          <Icon size={22} strokeWidth={1.9} />
        </div>

        <div>
          <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {title}
          </h2>

          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {subtitle}
          </p>
        </div>
      </div>

      {right}
    </div>
  )
}

function SearchBox({ value, onChange, placeholder }) {
  return (
    <div className="relative w-full lg:w-64">
      <Search
        size={17}
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
      />

      <input
        type="search"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        aria-label={placeholder}
        className={`${inputClass} pl-10`}
      />
    </div>
  )
}

function EmptyState({ icon: Icon, title, text }) {
  return (
    <div className="px-5 py-12 text-center">
      <div
        className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl ${brandIconBox}`}
      >
        <Icon size={27} strokeWidth={1.8} />
      </div>

      <p className="font-semibold text-slate-800 dark:text-slate-200">
        {title}
      </p>

      {text && (
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500 dark:text-slate-400">
          {text}
        </p>
      )}
    </div>
  )
}

function StatCard({ label, value, hint, icon: Icon, tone, share }) {
  const styles = statStyles[tone]

  return (
    <article className={`rounded-xl border p-5 ${styles.card}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`text-sm font-medium ${styles.text}`}>{label}</p>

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
          aria-label={`${label} share`}
        >
          <div
            className={`h-full rounded-full transition-all duration-500 ${styles.bar}`}
            style={{ width: `${share}%` }}
          />
        </div>

        <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
          {hint}
        </p>
      </div>
    </article>
  )
}

function FilterTabs({ options, value, onChange }) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-700/60">
      {options.map((option) => (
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

          {option.count !== undefined && (
            <span className="ml-1.5 text-slate-400 dark:text-slate-500">
              {option.count}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}

function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${getStatusClass(
        status,
      )}`}
    >
      {isInstalling(status) ? (
        <LoaderCircle size={12} className="animate-spin" />
      ) : (
        <span className="h-2 w-2 rounded-full bg-current opacity-70" />
      )}
      {getStatusLabel(status)}
    </span>
  )
}

// PC status badge with normalized status
function PCStatusBadge({ status }) {
  const normalizedStatus = normalizePCStatus(status)

  const isOnline = normalizedStatus === 'online'
  const isOffline = normalizedStatus === 'offline'

  const style = isOnline
    ? badgeStyles.green
    : isOffline
      ? badgeStyles.red
      : badgeStyles.amber

  const label = isOnline ? 'Online' : isOffline ? 'Offline' : 'Unknown'

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${style}`}
    >
      <span
        className={`h-2 w-2 rounded-full bg-current ${
          isOnline ? 'animate-pulse' : 'opacity-70'
        }`}
      />
      {label}
    </span>
  )
}

function Field({ label, children }) {
  return (
    <div>
      <label className="mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-200">
        {label}
      </label>
      {children}
    </div>
  )
}

function Alert({ type, children, onClose }) {
  const isError = type === 'error'

  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${
        isError
          ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300'
          : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
      }`}
    >
      {isError ? (
        <AlertCircle size={19} className="mt-0.5 shrink-0" />
      ) : (
        <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
      )}

      <span className="flex-1">{children}</span>

      <button
        type="button"
        onClick={onClose}
        aria-label={isError ? 'Close error' : 'Close success message'}
        className={`rounded p-1 ${
          isError
            ? 'hover:bg-rose-100 dark:hover:bg-rose-500/20'
            : 'hover:bg-emerald-100 dark:hover:bg-emerald-500/20'
        }`}
      >
        <X size={17} />
      </button>
    </div>
  )
}

// --------------------------------------------------
// Main component
// --------------------------------------------------

function SoftwareDeployment({
  pcs: suppliedPCs = EMPTY_LIST,
  loading: pcsLoading = false,
  onRefresh,
  authToken = '',
}) {
  const { showAlert, showConfirm } = useAlert()

  // Data
  const [approvedPackages, setApprovedPackages] = useState([])
  const [pendingPackages, setPendingPackages] = useState([])
  const [requests, setRequests] = useState([])
  const [pcs, setPCs] = useState(suppliedPCs)

  // Loading states
  const [pageLoading, setPageLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [deploying, setDeploying] = useState(false)
  const [processingId, setProcessingId] = useState(null)
  const [deletingPackageId, setDeletingPackageId] = useState(null)
  const [deletingHistoryId, setDeletingHistoryId] = useState(null)
  const [refreshing, setRefreshing] = useState(false)
  const [savingEdit, setSavingEdit] = useState(false)

  // Messages
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Upload form
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(EMPTY_FORM)
  const fileInputRef = useRef(null)

  // Edit modal
  const [editing, setEditing] = useState(null)
  const [editForm, setEditForm] = useState(EMPTY_FORM)

  // Package list filters
  const [pkgFilter, setPkgFilter] = useState('all')
  const [pkgSearch, setPkgSearch] = useState('')

  // Deploy
  const [selectedPCs, setSelectedPCs] = useState([])
  const [selectedSoftware, setSelectedSoftware] = useState('')
  const [pcSearch, setPCSearch] = useState('')
  const [pcFilter, setPCFilter] = useState('all')

  // History filters
  const [histFilter, setHistFilter] = useState('all')
  const [histSearch, setHistSearch] = useState('')

  const historyLoadingRef = useRef(false)
  const historyTimerRef = useRef(null)

  useEffect(() => {
    return () => window.clearTimeout(historyTimerRef.current)
  }, [])

  // --------------------------------------------------
  // Auth headers
  // --------------------------------------------------

  const getAuthHeaders = useCallback(() => {
    return {
      Accept: 'application/json',
      Authorization: `Bearer ${authToken}`,
    }
  }, [authToken])

  // --------------------------------------------------
  // Loaders
  // --------------------------------------------------

  const loadPackages = useCallback(async () => {
    const response = await fetch(`${SOFTWARE_API_URL}/packages`, {
      method: 'GET',
      headers: getAuthHeaders(),
      cache: 'no-store',
    })

    const data = await readResponse(response)
    const list = getArray(data, ['packages', 'software'])

    setApprovedPackages(
      list.filter(
        (item) => item.approved === undefined || Number(item.approved) === 1,
      ),
    )
  }, [getAuthHeaders])

  const loadPendingPackages = useCallback(async () => {
    const response = await fetch(`${SOFTWARE_API_URL}/pending`, {
      method: 'GET',
      headers: getAuthHeaders(),
      cache: 'no-store',
    })

    const data = await readResponse(response)

    setPendingPackages(getArray(data, ['packages', 'software', 'pending']))
  }, [getAuthHeaders])

  const loadRequests = useCallback(async () => {
    const response = await fetch(`${SOFTWARE_API_URL}/requests`, {
      method: 'GET',
      headers: getAuthHeaders(),
      cache: 'no-store',
    })

    const data = await readResponse(response)

    setRequests(getArray(data, ['requests', 'history', 'installations']))
  }, [getAuthHeaders])

  const loadPCList = useCallback(async () => {
    if (Array.isArray(suppliedPCs) && suppliedPCs.length > 0) {
      setPCs(suppliedPCs)
      return
    }

    const response = await fetch(PC_API_URL, {
      method: 'GET',
      headers: getAuthHeaders(),
      cache: 'no-store',
    })

    const data = await readResponse(response)

    setPCs(getArray(data, ['pcs']))
  }, [suppliedPCs, getAuthHeaders])

  const loadAll = useCallback(async () => {
    if (!authToken) {
      setPageLoading(false)
      setRefreshing(false)
      return
    }

    setError('')

    try {
      await Promise.all([
        loadPackages(),
        loadPendingPackages(),
        loadRequests(),
        loadPCList(),
      ])
    } catch (err) {
      console.error('Software deployment loading error:', err)
      setError(err.message || 'Unable to load software deployment data.')
    } finally {
      setPageLoading(false)
      setRefreshing(false)
    }
  }, [authToken, loadPackages, loadPendingPackages, loadRequests, loadPCList])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  useEffect(() => {
    if (Array.isArray(suppliedPCs) && suppliedPCs.length > 0) {
      setPCs(suppliedPCs)
    }
  }, [suppliedPCs])

  useEffect(() => {
    if (pcs.length === 0) return

    const availableIds = new Set(pcs.map((pc) => String(pc.id)))

    setSelectedPCs((previous) => {
      const next = previous.filter((id) => availableIds.has(String(id)))
      return next.length === previous.length ? previous : next
    })
  }, [pcs])

  useEffect(() => {
    if (!selectedSoftware) return

    const exists = approvedPackages.some(
      (item) => String(item.id) === String(selectedSoftware),
    )

    if (!exists) setSelectedSoftware('')
  }, [approvedPackages, selectedSoftware])

  // --------------------------------------------------
  // Selected package
  // --------------------------------------------------

  const selectedSoftwarePackage = useMemo(() => {
    return (
      approvedPackages.find(
        (item) => String(item.id) === String(selectedSoftware),
      ) || null
    )
  }, [approvedPackages, selectedSoftware])

  const handleSelectSoftware = (item) => {
    if (Number(item.approved) !== 1) return

    setSelectedSoftware(String(item.id))
    setError('')
    setSuccess('')
  }

  const clearSoftwareSelection = () => {
    setSelectedSoftware('')
    setError('')
    setSuccess('')
  }

  // --------------------------------------------------
  // Live history refresh
  // --------------------------------------------------

  const refreshHistorySafely = useCallback(async () => {
    if (historyLoadingRef.current) return

    historyLoadingRef.current = true

    try {
      await loadRequests()
    } catch (err) {
      console.error('History refresh failed:', err)
    } finally {
      historyLoadingRef.current = false
    }
  }, [loadRequests])

  const hasActiveInstallation = requests.some((item) =>
    isInProgress(item.status),
  )

  useEffect(() => {
    if (!authToken || !hasActiveInstallation) return

    const timer = window.setInterval(
      refreshHistorySafely,
      HISTORY_POLL_INTERVAL,
    )

    return () => window.clearInterval(timer)
  }, [authToken, hasActiveInstallation, refreshHistorySafely])

  // --------------------------------------------------
  // Refresh
  // --------------------------------------------------

  const handleRefresh = async () => {
    setRefreshing(true)
    setError('')
    setSuccess('')

    try {
      await loadAll()
      if (onRefresh) await onRefresh()
    } catch (err) {
      console.error('Refresh error:', err)
      setError(err.message || 'Refresh failed.')
    } finally {
      setRefreshing(false)
    }
  }

  // --------------------------------------------------
  // Upload form
  // --------------------------------------------------

  const handleFormChange = (event) => {
    const { name, value } = event.target
    setForm((previous) => ({ ...previous, [name]: value }))
  }

  const handleFileChange = (event) => {
    const file = event.target.files?.[0] || null

    if (!file) {
      setForm((previous) => ({ ...previous, installer: null }))
      return
    }

    const extension = file.name.split('.').pop()?.toLowerCase()

    if (!['msi', 'exe'].includes(extension)) {
      setError('Only .MSI and .EXE installer files are allowed.')
      event.target.value = ''
      setForm((previous) => ({ ...previous, installer: null }))
      return
    }

    setError('')
    setForm((previous) => ({ ...previous, installer: file }))
  }

  const clearInstaller = () => {
    setForm((previous) => ({ ...previous, installer: null }))
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const closeUploadForm = () => {
    setShowForm(false)
    setForm(EMPTY_FORM)
    setError('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleUpload = async (event) => {
    event.preventDefault()

    setError('')
    setSuccess('')

    if (!authToken) {
      setError('Authentication token is missing. Please log in again.')
      return
    }

    if (!form.software_name.trim()) {
      setError('Please enter the software name.')
      return
    }

    if (!form.version.trim()) {
      setError('Please enter the software version.')
      return
    }

    if (!form.installer) {
      setError('Please select an MSI or EXE installer file.')
      return
    }

    const extension = form.installer.name.split('.').pop()?.toLowerCase()

    const formData = new FormData()

    formData.append('software_name', form.software_name.trim())
    formData.append('version', form.version.trim())
    formData.append('description', form.description.trim())
    formData.append('silent_args', defaultSilentArgs(extension))
    formData.append('installer', form.installer)

    setUploading(true)

    try {
      const response = await fetch(`${SOFTWARE_API_URL}/packages`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
        body: formData,
      })

      const data = await readResponse(response)

      setSuccess(
        data.message ||
          'Software uploaded successfully. Waiting for admin approval.',
      )

      closeUploadForm()
      setPkgFilter('pending')

      await Promise.all([loadPendingPackages(), loadPackages()])
    } catch (err) {
      console.error('Software upload error:', err)
      setError(err.message || 'Software upload failed.')
    } finally {
      setUploading(false)
    }
  }

  // --------------------------------------------------
  // Approve software
  // --------------------------------------------------

  const handleApprove = async (packageId) => {
    const confirmed = await showConfirm({
      title: 'Approve Software?',
      message:
        'Are you sure you want to approve this software package?\n\n' +
        'After approval, this package will be available for deployment.',
      confirmText: 'Approve',
      cancelText: 'Cancel',
      danger: false,
    })

    if (!confirmed) return

    setProcessingId(packageId)
    setError('')
    setSuccess('')

    try {
      const response = await fetch(
        `${SOFTWARE_API_URL}/packages/${packageId}/approve`,
        { method: 'PUT', headers: getAuthHeaders() },
      )

      const data = await readResponse(response)

      setSuccess(data.message || 'Software package approved successfully.')

      await Promise.all([loadPendingPackages(), loadPackages()])
    } catch (err) {
      console.error('Software approval error:', err)
      setError(err.message || 'Could not approve software.')
    } finally {
      setProcessingId(null)
    }
  }

  // --------------------------------------------------
  // Reject software
  // --------------------------------------------------

  const handleReject = async (packageId) => {
    const confirmed = await showConfirm({
      title: 'Reject Software?',
      message:
        'Are you sure you want to reject and delete this software package?\n\n' +
        'This action cannot be undone.',
      confirmText: 'Reject',
      cancelText: 'Cancel',
      danger: true,
    })

    if (!confirmed) return

    setProcessingId(packageId)
    setError('')
    setSuccess('')

    try {
      const response = await fetch(
        `${SOFTWARE_API_URL}/packages/${packageId}/reject`,
        { method: 'DELETE', headers: getAuthHeaders() },
      )

      const data = await readResponse(response)

      setSuccess(data.message || 'Software package rejected successfully.')

      await loadPendingPackages()
    } catch (err) {
      console.error('Software rejection error:', err)
      setError(err.message || 'Could not reject software.')
    } finally {
      setProcessingId(null)
    }
  }

  // --------------------------------------------------
  // Delete approved package
  // --------------------------------------------------

  const handleDeletePackage = async (packageId) => {
    const confirmed = await showConfirm({
      title: 'Delete Software Package?',
      message:
        'Are you sure you want to delete this approved software package?\n\n' +
        'The package will no longer be available for deployment.',
      confirmText: 'Delete Package',
      cancelText: 'Cancel',
      danger: true,
    })

    if (!confirmed) return

    setDeletingPackageId(packageId)
    setError('')
    setSuccess('')

    try {
      const response = await fetch(
        `${SOFTWARE_API_URL}/packages/${packageId}`,
        { method: 'DELETE', headers: getAuthHeaders() },
      )

      const data = await readResponse(response)

      setSuccess(data.message || 'Software package deleted successfully.')

      setApprovedPackages((previous) =>
        previous.filter((item) => String(item.id) !== String(packageId)),
      )

      await loadPackages()
    } catch (err) {
      console.error('Delete software package error:', err)
      setError(err.message || 'Failed to delete software package.')
    } finally {
      setDeletingPackageId(null)
    }
  }

  // --------------------------------------------------
  // Edit software
  // --------------------------------------------------

  const openEdit = (item) => {
    setEditing(item)

    setEditForm({
      software_name: item.software_name || '',
      version: item.version || '',
      description: item.description || '',
      installer: null,
    })
  }

  const handleEditChange = (event) => {
    const { name, value } = event.target
    setEditForm((previous) => ({ ...previous, [name]: value }))
  }

  const handleSaveEdit = async (event) => {
    event.preventDefault()

    if (!editing) return

    if (!editForm.software_name.trim() || !editForm.version.trim()) {
      setError('Software name and version are required.')
      return
    }

    setSavingEdit(true)
    setError('')
    setSuccess('')

    try {
      const response = await fetch(
        `${SOFTWARE_API_URL}/packages/${editing.id}`,
        {
          method: 'PUT',
          headers: {
            ...getAuthHeaders(),
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            software_name: editForm.software_name.trim(),
            version: editForm.version.trim(),
            description: editForm.description.trim(),
          }),
        },
      )

      const data = await readResponse(response)

      setSuccess(data.message || 'Software package updated successfully.')
      setEditing(null)

      await Promise.all([loadPendingPackages(), loadPackages()])
    } catch (err) {
      console.error('Edit software error:', err)
      setError(err.message || 'Could not update software package.')
    } finally {
      setSavingEdit(false)
    }
  }

  // --------------------------------------------------
  // Combined package list
  // --------------------------------------------------

  const allPackages = useMemo(() => {
    const pending = pendingPackages.map((item) => ({ ...item, approved: 0 }))
    const approved = approvedPackages.map((item) => ({ ...item, approved: 1 }))

    return [...pending, ...approved]
  }, [pendingPackages, approvedPackages])

  const visiblePackages = useMemo(() => {
    const search = pkgSearch.toLowerCase().trim()

    return allPackages.filter((item) => {
      if (pkgFilter === 'approved' && item.approved !== 1) return false
      if (pkgFilter === 'pending' && item.approved !== 0) return false

      if (!search) return true

      return (
        String(item.software_name || '').toLowerCase().includes(search) ||
        String(item.version || '').toLowerCase().includes(search) ||
        String(item.installer_filename || '').toLowerCase().includes(search)
      )
    })
  }, [allPackages, pkgFilter, pkgSearch])

  // --------------------------------------------------
  // PC selection
  // --------------------------------------------------

  const pcStatusCounts = useMemo(
    () => ({
      all: pcs.length,
      online: pcs.filter((pc) => normalizePCStatus(pc.status) === 'online')
        .length,
      offline: pcs.filter((pc) => normalizePCStatus(pc.status) === 'offline')
        .length,
    }),
    [pcs],
  )

  const filteredPCs = useMemo(() => {
    const search = pcSearch.toLowerCase().trim()

    return pcs.filter((pc) => {
      const status = normalizePCStatus(pc.status)

      if (pcFilter === 'online' && status !== 'online') return false
      if (pcFilter === 'offline' && status !== 'offline') return false

      if (!search) return true

      // Search across every field of the PC
      return (
        getPCName(pc).toLowerCase().includes(search) ||
        Object.values(pc).some(
          (value) =>
            value !== null &&
            typeof value !== 'object' &&
            String(value).toLowerCase().includes(search),
        )
      )
    })
  }, [pcs, pcSearch, pcFilter])

  const allVisibleSelected =
    filteredPCs.length > 0 &&
    filteredPCs.every((pc) => selectedPCs.includes(String(pc.id)))

  const togglePC = (pcId) => {
    const normalizedId = String(pcId)

    setSelectedPCs((previous) =>
      previous.includes(normalizedId)
        ? previous.filter((id) => id !== normalizedId)
        : [...previous, normalizedId],
    )
  }

  const toggleAllPCs = () => {
    const visibleIds = filteredPCs.map((pc) => String(pc.id))

    if (allVisibleSelected) {
      setSelectedPCs((previous) =>
        previous.filter((id) => !visibleIds.includes(id)),
      )
    } else {
      setSelectedPCs((previous) => [...new Set([...previous, ...visibleIds])])
    }
  }

  const selectOnlinePCs = () => {
    const onlineIds = pcs
      .filter((pc) => normalizePCStatus(pc.status) === 'online')
      .map((pc) => String(pc.id))

    setSelectedPCs(onlineIds)
  }

  const clearPCSelection = () => setSelectedPCs([])

  // --------------------------------------------------
  // Deploy software
  // --------------------------------------------------

  const handleDeploy = async () => {
    setError('')
    setSuccess('')

    if (!authToken) {
      setError('Authentication token is missing. Please log in again.')
      return
    }

    if (!selectedSoftware) {
      setError('Please select an approved software package.')
      return
    }

    if (selectedPCs.length === 0) {
      setError('Please select at least one target PC.')
      return
    }

    const selectedPackage = approvedPackages.find(
      (item) => String(item.id) === String(selectedSoftware),
    )

    if (!selectedPackage) {
      setError('Selected software package was not found.')
      return
    }

    const confirmed = await showConfirm({
      title: 'Confirm Software Deployment',
      message:
        `Send ${selectedPackage.software_name} to ${selectedPCs.length} selected PC(s)?\n\n` +
        'The installation request will be submitted to the selected computers.',
      confirmText: 'Start Deployment',
      cancelText: 'Cancel',
      danger: false,
    })

    if (!confirmed) return

    setDeploying(true)

    try {
      const response = await fetch(`${SOFTWARE_API_URL}/requests`, {
        method: 'POST',
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          software_id: Number(selectedSoftware),
          pc_ids: selectedPCs.map(Number),
        }),
      })

      const data = await readResponse(response)

      setSuccess(
        data.message ||
          `Installation request submitted for ${selectedPCs.length} PC(s).`,
      )

      setSelectedPCs([])

      await loadRequests()

      window.clearTimeout(historyTimerRef.current)
      historyTimerRef.current = window.setTimeout(refreshHistorySafely, 1500)
    } catch (err) {
      console.error('Software deployment error:', err)
      setError(err.message || 'Software deployment request failed.')
    } finally {
      setDeploying(false)
    }
  }

  // --------------------------------------------------
  // Delete installation history
  // --------------------------------------------------

  const handleDeleteHistory = async (targetId) => {
    if (!targetId) {
      setError('Installation history ID is missing.')
      return
    }

    const confirmed = await showConfirm({
      title: 'Delete Installation History?',
      message:
        'Are you sure you want to delete this installation history record?\n\n' +
        'This action cannot be undone.',
      confirmText: 'Delete History',
      cancelText: 'Cancel',
      danger: true,
    })

    if (!confirmed) return

    setDeletingHistoryId(targetId)
    setError('')
    setSuccess('')

    try {
      const response = await fetch(
        `${SOFTWARE_API_URL}/requests/${targetId}`,
        {
          method: 'DELETE',
          headers: getAuthHeaders(),
        },
      )

      const data = await readResponse(response)

      setSuccess(data.message || 'Installation history deleted successfully.')

      setRequests((previous) =>
        previous.filter(
          (item) => String(getTargetId(item)) !== String(targetId),
        ),
      )

      await loadRequests()
    } catch (err) {
      console.error('Delete history error:', err)
      setError(err.message || 'Failed to delete installation history.')
    } finally {
      setDeletingHistoryId(null)
    }
  }

  // --------------------------------------------------
  // Statistics
  // --------------------------------------------------

  const onlinePCCount = pcStatusCounts.online

  const statusCounts = {
    pending: requests.filter((item) => isPending(item.status)).length,
    installing: requests.filter((item) => isInstalling(item.status)).length,
    success: requests.filter((item) => isSuccess(item.status)).length,
    failed: requests.filter((item) => isFailed(item.status)).length,
  }

  const totalPackages = allPackages.length

  const packagePercent = (value) =>
    totalPackages > 0 ? Math.round((value / totalPackages) * 100) : 0

  const successPercent =
    requests.length > 0
      ? Math.round((statusCounts.success / requests.length) * 100)
      : 0

  const visibleHistory = useMemo(() => {
    const search = histSearch.toLowerCase().trim()

    return requests.filter((item) => {
      if (histFilter === 'pending' && !isPending(item.status)) return false
      if (histFilter === 'installing' && !isInstalling(item.status)) return false
      if (histFilter === 'success' && !isSuccess(item.status)) return false
      if (histFilter === 'failed' && !isFailed(item.status)) return false

      if (!search) return true

      const pcDetails = getHistoryPCDetails(item, pcs)

      return (
        String(item.software_name || '').toLowerCase().includes(search) ||
        String(pcDetails.pcName || '').toLowerCase().includes(search) ||
        String(pcDetails.pcId || '').toLowerCase().includes(search) ||
        String(pcDetails.location || '').toLowerCase().includes(search) ||
        String(pcDetails.slot || '').toLowerCase().includes(search) ||
        String(item.message || '').toLowerCase().includes(search)
      )
    })
  }, [requests, pcs, histFilter, histSearch])

  // --------------------------------------------------
  // Loading screen
  // --------------------------------------------------

  if (pageLoading) {
    return (
      <div className="flex min-h-[300px] items-center justify-center bg-slate-50 dark:bg-slate-900">
        <div className="flex items-center gap-3 text-sm text-slate-500 dark:text-slate-400">
          <LoaderCircle className="h-5 w-5 animate-spin" />
          Loading software deployment...
        </div>
      </div>
    )
  }

  // --------------------------------------------------
  // UI
  // --------------------------------------------------

  return (
    <main className="min-w-0 space-y-6 bg-slate-50 p-4 text-slate-800 sm:p-6 lg:p-7 dark:bg-slate-900 dark:text-slate-200">
      {/* Page header */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Software Deployment
          </h1>

          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Upload, approve and install software on laboratory computers.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className={secondaryButtonClass}
          >
            <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
            Refresh
          </button>

          <button
            type="button"
            onClick={() => {
              setShowForm((previous) => !previous)
              setError('')
              setSuccess('')
            }}
            className={primaryButtonClass}
          >
            {showForm ? <X size={16} /> : <Plus size={16} />}
            {showForm ? 'Close Form' : 'Add Software'}
          </button>
        </div>
      </section>

      {/* Messages */}
      {error && (
        <Alert type="error" onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      {success && (
        <Alert type="success" onClose={() => setSuccess('')}>
          {success}
        </Alert>
      )}

      {/* Summary cards */}
      <section
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        aria-label="Software statistics"
      >
        <StatCard
          label="Total Software"
          value={totalPackages}
          hint="All uploaded packages"
          icon={Boxes}
          tone="blue"
          share={totalPackages > 0 ? 100 : 0}
        />

        <StatCard
          label="Approved Packages"
          value={approvedPackages.length}
          hint={`${packagePercent(approvedPackages.length)}% ready to deploy`}
          icon={ShieldCheck}
          tone="green"
          share={packagePercent(approvedPackages.length)}
        />

        <StatCard
          label="Pending Requests"
          value={pendingPackages.length}
          hint={`${packagePercent(pendingPackages.length)}% waiting for approval`}
          icon={Clock3}
          tone="amber"
          share={packagePercent(pendingPackages.length)}
        />

        <StatCard
          label="Successful Installations"
          value={statusCounts.success}
          hint={`${requests.length} records · ${onlinePCCount} PC(s) online`}
          icon={CheckCircle2}
          tone="violet"
          share={successPercent}
        />
      </section>

      {/* Upload software */}
      {showForm && (
        <section className={commonCard}>
          <SectionHeader
            icon={Upload}
            title="Upload Software"
            subtitle="Uploaded software must be approved before installation."
          />

          <form onSubmit={handleUpload} className="space-y-5 p-5 sm:p-6">
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <Field label="Software Name *">
                <input
                  type="text"
                  name="software_name"
                  value={form.software_name}
                  onChange={handleFormChange}
                  placeholder="e.g. Mozilla Firefox ESR"
                  required
                  className={inputClass}
                />
              </Field>

              <Field label="Version *">
                <input
                  type="text"
                  name="version"
                  value={form.version}
                  onChange={handleFormChange}
                  placeholder="e.g. 140.5.0"
                  required
                  className={inputClass}
                />
              </Field>
            </div>

            <Field label="Description">
              <textarea
                name="description"
                value={form.description}
                onChange={handleFormChange}
                rows={2}
                placeholder="Short description of this software..."
                className={inputClass}
              />
            </Field>

            <Field label="Installer File *">
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-5 py-8 text-center transition hover:border-blue-400 hover:bg-blue-50/60 dark:border-slate-600 dark:bg-slate-900/40 dark:hover:border-blue-500 dark:hover:bg-blue-500/10">
                <FileUp
                  size={30}
                  className="mb-3 text-blue-600 dark:text-blue-400"
                />

                <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  {form.installer
                    ? form.installer.name
                    : 'Choose an installer file'}
                </span>

                <span className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Supported formats: MSI and EXE
                </span>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".msi,.exe"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>

              {form.installer && (
                <div className="mt-2 flex items-center justify-between rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-700 dark:bg-blue-500/10 dark:text-blue-300">
                  <span className="truncate">{form.installer.name}</span>

                  <button
                    type="button"
                    onClick={clearInstaller}
                    className="ml-2 shrink-0"
                    aria-label="Remove selected installer"
                  >
                    <X size={15} />
                  </button>
                </div>
              )}
            </Field>

            <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-700">
              <button
                type="button"
                onClick={closeUploadForm}
                className={secondaryButtonClass}
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={uploading}
                className={primaryButtonClass}
              >
                {uploading ? (
                  <LoaderCircle size={17} className="animate-spin" />
                ) : (
                  <Upload size={17} />
                )}

                {uploading ? 'Uploading...' : 'Upload Software'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Software packages */}
      <section className={commonCard}>
        <SectionHeader
          icon={Package}
          title="Software Packages"
          subtitle="Click an approved package to select it for deployment."
          right={
            <SearchBox
              value={pkgSearch}
              onChange={(event) => setPkgSearch(event.target.value)}
              placeholder="Search packages..."
            />
          }
        />

        <div className="px-5 py-4 sm:px-6">
          <FilterTabs
            value={pkgFilter}
            onChange={setPkgFilter}
            options={[
              { value: 'all', label: 'All', count: totalPackages },
              {
                value: 'approved',
                label: 'Approved',
                count: approvedPackages.length,
              },
              {
                value: 'pending',
                label: 'Pending',
                count: pendingPackages.length,
              },
            ]}
          />
        </div>

        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[850px] border-collapse text-left text-sm">
            <thead className={theadClass}>
              <tr>
                <th scope="col" className={thClass}>Software</th>
                <th scope="col" className={thClass}>Version</th>
                <th scope="col" className={thClass}>Installer</th>
                <th scope="col" className={thClass}>Status</th>
                <th scope="col" className={`${thClass} text-right`}>Actions</th>
              </tr>
            </thead>

            <tbody className={tbodyClass}>
              {visiblePackages.map((item) => {
                const approved = Number(item.approved) === 1
                const busy = processingId === item.id
                const deleting = deletingPackageId === item.id
                const isSelected =
                  approved && String(selectedSoftware) === String(item.id)

                return (
                  <tr
                    key={`${approved ? 'a' : 'p'}-${item.id}`}
                    onClick={() => handleSelectSoftware(item)}
                    aria-selected={isSelected}
                    title={
                      approved
                        ? 'Click to select this software for deployment'
                        : 'This package must be approved before deployment'
                    }
                    className={`transition-colors ${
                      approved ? 'cursor-pointer' : 'cursor-default'
                    } ${
                      isSelected
                        ? 'bg-blue-50 ring-1 ring-inset ring-blue-400 dark:bg-blue-500/10'
                        : 'hover:bg-blue-50/50 dark:hover:bg-slate-700/40'
                    }`}
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                            isSelected
                              ? 'bg-blue-600 text-white'
                              : approved
                                ? brandIconBox
                                : 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400'
                          }`}
                        >
                          <Package size={18} strokeWidth={1.8} />
                        </span>

                        <div className="min-w-0">
                          <p className="font-semibold text-slate-800 dark:text-slate-200">
                            {item.software_name || '—'}
                          </p>

                          <p className="mt-0.5 max-w-xs truncate text-xs text-slate-400 dark:text-slate-500">
                            {item.description || 'No description available'}
                          </p>

                          {isSelected && (
                            <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-blue-700 dark:text-blue-300">
                              <CheckCircle2 size={12} />
                              Selected for deployment
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-slate-500 dark:text-slate-400">
                      {item.version || '—'}
                    </td>

                    <td className="px-5 py-4">
                      <div className="max-w-[250px]">
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {displayFilename(item.installer_filename) ||
                            'Installer file'}
                        </p>

                        <span className="mt-1 inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                          {getInstallerType(item.installer_filename)}
                        </span>
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${
                          approved ? badgeStyles.green : badgeStyles.amber
                        }`}
                      >
                        <span className="h-2 w-2 rounded-full bg-current opacity-70" />
                        {approved ? 'Approved' : 'Pending'}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex flex-wrap justify-end gap-2">
                        {!approved && (
                          <>
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation()
                                handleApprove(item.id)
                              }}
                              disabled={busy}
                              className={smallGreen}
                            >
                              {busy ? (
                                <LoaderCircle size={14} className="animate-spin" />
                              ) : (
                                <CheckCircle2 size={14} />
                              )}
                              Approve
                            </button>

                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation()
                                handleReject(item.id)
                              }}
                              disabled={busy}
                              className={smallRose}
                            >
                              <XCircle size={14} />
                              Reject
                            </button>
                          </>
                        )}

                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation()
                            openEdit(item)
                          }}
                          className={smallBlue}
                        >
                          <Pencil size={13} />
                          Edit
                        </button>

                        {approved && (
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation()
                              handleDeletePackage(item.id)
                            }}
                            disabled={deleting}
                            className={smallRose}
                          >
                            {deleting ? (
                              <LoaderCircle size={14} className="animate-spin" />
                            ) : (
                              <Trash2 size={13} />
                            )}

                            {deleting ? 'Deleting...' : 'Delete'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}

              {visiblePackages.length === 0 && (
                <tr>
                  <td colSpan={5}>
                    <EmptyState
                      icon={Package}
                      title="No software packages found"
                      text="Use Add Software to upload an installer."
                    />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-2 border-t border-slate-100 px-5 py-4 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6 dark:border-slate-700">
          <p className="text-slate-500 dark:text-slate-400">
            Showing {visiblePackages.length} of {totalPackages} software
            packages
          </p>

          <p className="text-blue-600 dark:text-blue-400">
            <span className="font-semibold">Tip:</span> Click an approved
            package row to select it.
          </p>
        </div>
      </section>

      {/* Deploy software */}
      <section className={commonCard}>
        <SectionHeader
          icon={Rocket}
          title="Deploy Software"
          subtitle="Select an approved package, choose computers, then start installation."
        />

        <div className="space-y-6 p-5 sm:p-6">
          <div>
            <p className="mb-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
              Selected Software
            </p>

            {selectedSoftwarePackage ? (
              <div className="flex flex-col justify-between gap-3 rounded-xl border border-blue-100 bg-blue-50 p-4 sm:flex-row sm:items-center dark:border-blue-500/20 dark:bg-blue-500/10">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-white text-blue-600 dark:bg-blue-500/20 dark:text-blue-300">
                    <Package size={22} strokeWidth={1.9} />
                  </span>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-semibold text-slate-900 dark:text-slate-100">
                        {selectedSoftwarePackage.software_name}
                      </p>

                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badgeStyles.green}`}
                      >
                        <CheckCircle2 size={11} />
                        Approved
                      </span>
                    </div>

                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      Version {selectedSoftwarePackage.version || '—'}
                      {' · '}
                      {getInstallerType(
                        selectedSoftwarePackage.installer_filename,
                      )}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={clearSoftwareSelection}
                  className={`${smallBlue} shrink-0 justify-center`}
                >
                  <X size={14} />
                  Clear Selection
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 dark:border-slate-600 dark:bg-slate-900/40">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-400">
                  <Package size={22} strokeWidth={1.9} />
                </span>

                <div>
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    No software selected
                  </p>

                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Select an approved software package from the table above.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Target computers */}
          <div>
            <div className="mb-4 flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
              <div>
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  Target Computers
                </p>

                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {selectedPCs.length} of {pcs.length} computer(s) selected
                </p>
              </div>

              <SearchBox
                value={pcSearch}
                onChange={(event) => setPCSearch(event.target.value)}
                placeholder="Search PC, IP, location, slot or OS..."
              />
            </div>

            {/* PC toolbar */}
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <FilterTabs
                value={pcFilter}
                onChange={setPCFilter}
                options={[
                  { value: 'all', label: 'All', count: pcStatusCounts.all },
                  {
                    value: 'online',
                    label: 'Online',
                    count: pcStatusCounts.online,
                  },
                  {
                    value: 'offline',
                    label: 'Offline',
                    count: pcStatusCounts.offline,
                  },
                ]}
              />

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={selectOnlinePCs}
                  disabled={pcStatusCounts.online === 0}
                  className={smallBlue}
                >
                  <CheckCircle2 size={13} />
                  Select all online
                </button>

                <button
                  type="button"
                  onClick={clearPCSelection}
                  disabled={selectedPCs.length === 0}
                  className={smallRose}
                >
                  <X size={13} />
                  Clear selection
                </button>
              </div>
            </div>

            {pcsLoading ? (
              <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                Loading computers...
              </div>
            ) : pcs.length === 0 ? (
              <div className="rounded-xl border border-slate-200 dark:border-slate-700">
                <EmptyState icon={Monitor} title="No computers found" />
              </div>
            ) : (
              <div className="w-full overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                <table className="w-full min-w-[900px] border-collapse text-left text-sm">
                  <thead className={theadClass}>
                    <tr>
                      <th scope="col" className="w-14 px-5 py-4">
                        <input
                          type="checkbox"
                          checked={allVisibleSelected}
                          onChange={toggleAllPCs}
                          aria-label="Select all visible PCs"
                          className="h-4 w-4 cursor-pointer accent-blue-600"
                        />
                      </th>

                      <th scope="col" className={thClass}>PC Name</th>
                      <th scope="col" className={thClass}>IP Address</th>
                      <th scope="col" className={thClass}>Location</th>
                      <th scope="col" className={thClass}>Position (Slot)</th>
                      <th scope="col" className={thClass}>OS</th>
                      <th scope="col" className={thClass}>Status</th>
                    </tr>
                  </thead>

                  <tbody className={tbodyClass}>
                    {filteredPCs.map((pc) => {
                      const isSelected = selectedPCs.includes(String(pc.id))
                      const status = normalizePCStatus(pc.status)
                      const info = getPCInfo(pc)

                      return (
                        <tr
                          key={pc.id}
                          onClick={() => togglePC(pc.id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-blue-50/70 dark:bg-blue-500/10'
                              : 'hover:bg-blue-50/50 dark:hover:bg-slate-700/40'
                          }`}
                        >
                          <td className="px-5 py-5">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => togglePC(pc.id)}
                              onClick={(event) => event.stopPropagation()}
                              aria-label={`Select ${getPCName(pc)}`}
                              className="h-4 w-4 cursor-pointer accent-blue-600"
                            />
                          </td>

                          {/* PC name */}
                          <td className="px-5 py-5">
                            <div className="flex items-center gap-4">
                              <span
                                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${getPCIconStyle(status)}`}
                              >
                                <Monitor size={21} strokeWidth={1.8} />
                              </span>

                              <div className="min-w-0">
                                <p className="truncate font-semibold text-slate-900 dark:text-slate-100">
                                  {getPCName(pc)}
                                </p>

                                <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
                                  ID: {pc.id}
                                </p>
                              </div>
                            </div>
                          </td>

                          {/* IP */}
                          <td className="whitespace-nowrap px-5 py-5 text-slate-500 dark:text-slate-400">
                            {info.ip || '—'}
                          </td>

                          {/* Location */}
                          <td className="px-5 py-5">
                            {info.location ? (
                              <span className="inline-flex whitespace-nowrap rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-300">
                                {info.location}
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>

                          {/* Slot */}
                          <td className="px-5 py-5">
                            {info.slot ? (
                              <span className="inline-flex whitespace-nowrap rounded-md border border-violet-200 bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-300">
                                {info.slot}
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>

                          {/* OS */}
                          <td className="px-5 py-5 text-slate-500 dark:text-slate-400">
                            {info.os || '—'}
                          </td>

                          {/* Status */}
                          <td className="px-5 py-5">
                            <PCStatusBadge status={status} />
                          </td>
                        </tr>
                      )
                    })}

                    {filteredPCs.length === 0 && (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-5 py-8 text-center text-sm text-slate-400 dark:text-slate-500"
                        >
                          No matching computers found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Deploy button */}
          <div className="flex flex-col justify-between gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center dark:border-slate-700">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Ready to send to{' '}
              <strong className="text-slate-800 dark:text-slate-200">
                {selectedPCs.length}
              </strong>{' '}
              PC(s)
            </p>

            <button
              type="button"
              onClick={handleDeploy}
              disabled={
                deploying || !selectedSoftwarePackage || selectedPCs.length === 0
              }
              className={primaryButtonClass}
            >
              {deploying ? (
                <LoaderCircle size={17} className="animate-spin" />
              ) : (
                <Download size={17} />
              )}

              {deploying ? 'Submitting...' : 'Install Software'}
            </button>
          </div>
        </div>
      </section>

      {/* Installation history */}
      <section className={commonCard}>
        <SectionHeader
          icon={HistoryIcon}
          title="Installation History"
          subtitle="Previous deployment records, results and error messages."
          right={
            <SearchBox
              value={histSearch}
              onChange={(event) => setHistSearch(event.target.value)}
              placeholder="Search history..."
            />
          }
        />

        <div className="px-5 py-4 sm:px-6">
          <FilterTabs
            value={histFilter}
            onChange={setHistFilter}
            options={[
              { value: 'all', label: 'All', count: requests.length },
              { value: 'success', label: 'Success', count: statusCounts.success },
              { value: 'failed', label: 'Failed', count: statusCounts.failed },
              {
                value: 'installing',
                label: 'Installing',
                count: statusCounts.installing,
              },
              { value: 'pending', label: 'Pending', count: statusCounts.pending },
            ]}
          />
        </div>

        {visibleHistory.length === 0 ? (
          <div className="border-t border-slate-100 dark:border-slate-700">
            <EmptyState
              icon={HistoryIcon}
              title="No installation history"
              text="Records appear here after deployment requests."
            />
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[1000px] border-collapse text-left text-sm">
              <thead className={theadClass}>
                <tr>
                  <th scope="col" className={thClass}>Software</th>
                  <th scope="col" className={thClass}>Target PC</th>
                  <th scope="col" className={thClass}>Status</th>
                  <th scope="col" className={thClass}>Message</th>
                  <th scope="col" className={thClass}>Requested</th>
                  <th scope="col" className={thClass}>Completed</th>
                  <th scope="col" className={`${thClass} text-right`}>Actions</th>
                </tr>
              </thead>

              <tbody className={tbodyClass}>
                {visibleHistory.map((item, index) => {
                  const targetId = getTargetId(item)
                  const historyPC = getHistoryPCDetails(item, pcs)
                  const running = isInProgress(item.status)
                  const deletingThis =
                    deletingHistoryId !== null &&
                    String(deletingHistoryId) === String(targetId)

                  return (
                    <tr
                      key={targetId || `${item.request_id}-${item.pc_id}-${index}`}
                      className="transition-colors hover:bg-blue-50/50 dark:hover:bg-slate-700/40"
                    >
                      <td className="px-5 py-4">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                          {item.software_name || '—'}
                        </div>

                        <div className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
                          Version {item.version || '—'}
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <div className="min-w-[180px]">
                          <p className="font-semibold text-slate-800 dark:text-slate-200">
                            {historyPC.pcName || '—'}
                          </p>

                          <div className="mt-2 flex flex-wrap gap-1.5">
                            <span className="inline-flex items-center rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-[10px] font-semibold text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-300">
                              ID: {historyPC.pcId}
                            </span>

                            <span className="inline-flex items-center rounded-md border border-violet-200 bg-violet-50 px-2 py-1 text-[10px] font-semibold text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-300">
                              {historyPC.location}
                            </span>

                            <span className="inline-flex items-center rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
                              {historyPC.slot}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <StatusBadge status={item.status} />
                      </td>

                      <td
                        className={`max-w-[300px] break-words px-5 py-4 text-xs ${
                          isFailed(item.status)
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {item.message || '—'}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-500 dark:text-slate-400">
                        {formatDate(item.requested_at)}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-500 dark:text-slate-400">
                        {formatDate(item.completed_at)}
                      </td>

                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteHistory(targetId)}
                          disabled={deletingThis || !targetId || running}
                          title={
                            running
                              ? 'Wait until the installation finishes'
                              : undefined
                          }
                          className={smallRose}
                        >
                          {deletingThis ? (
                            <LoaderCircle size={14} className="animate-spin" />
                          ) : (
                            <Trash2 size={13} />
                          )}

                          {deletingThis ? 'Deleting...' : 'Delete'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Edit modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Edit software package"
        >
          <form
            onSubmit={handleSaveEdit}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-800"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-700">
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-lg ${brandIconBox}`}
                >
                  <Pencil size={19} strokeWidth={1.9} />
                </span>

                <h3 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  Edit Software
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="Close edit dialog"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-700 dark:hover:text-slate-200"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4 p-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Software Name *">
                  <input
                    type="text"
                    name="software_name"
                    value={editForm.software_name}
                    onChange={handleEditChange}
                    required
                    className={inputClass}
                  />
                </Field>

                <Field label="Version *">
                  <input
                    type="text"
                    name="version"
                    value={editForm.version}
                    onChange={handleEditChange}
                    required
                    className={inputClass}
                  />
                </Field>
              </div>

              <Field label="Description">
                <textarea
                  name="description"
                  value={editForm.description}
                  onChange={handleEditChange}
                  rows={2}
                  className={inputClass}
                />
              </Field>

              <p className="text-xs text-slate-400 dark:text-slate-500">
                The installer file cannot be changed. Upload a new package if
                you need a different file.
              </p>
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-100 px-6 py-4 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className={secondaryButtonClass}
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={savingEdit}
                className={primaryButtonClass}
              >
                {savingEdit && <LoaderCircle size={16} className="animate-spin" />}
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  )
}

export default SoftwareDeployment