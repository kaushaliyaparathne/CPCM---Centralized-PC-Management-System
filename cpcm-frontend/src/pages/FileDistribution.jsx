import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import {
  FileText,
  FileImage,
  FileArchive,
  File as FileIcon,
  Upload,
  RefreshCw,
  Send,
  CheckCircle2,
  Clock3,
  XCircle,
  Monitor,
  Trash2,
  AlertCircle,
  Search,
  X,
  HardDrive,
  FolderOpen,
  ShieldAlert,
  FileDown,
  ArrowDownToLine,
  Wifi,
  CloudDownload,
  History,
  CalendarDays,
  Files,
  ArrowUpRight,
  ArrowDownLeft,
} from 'lucide-react'

import { useAlert } from '../context/AlertContext'
import {
  LocationLabel,
  SlotBadge,
  getLocationSummary,
  getPCSearchText,
} from './PCLocationInfo'

// ==================================================
// CONFIGURATION
// ==================================================

const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '')

const FILE_API_URL = `${API_URL}/api/file-distribution`
const MAX_FILE_SIZE = 100 * 1024 * 1024
const MAIN_RECEIVED_FOLDER = 'C:\\CPCM\\CPCM-Received'
const RECEIVED_HISTORY_KEY = 'cpcm-received-file-history'

const EMPTY_LIST = []

const PC_STATUS_TABS = [
  { value: 'all', label: 'All' },
  { value: 'online', label: 'Online' },
  { value: 'offline', label: 'Offline' },
]

const DEFAULT_HISTORY_FILTERS = {
  search: '',
  status: 'all',
}

const STATUS_FILTER_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'completed', label: 'Completed' },
  { value: 'pending', label: 'Pending' },
  { value: 'failed', label: 'Failed' },
]

const BLOCKED_EXTENSIONS = new Set([
  'msi', 'exe', 'msix', 'appx', 'appxbundle',
  'msixbundle', 'msp', 'mst', 'com', 'scr',
  'dll', 'sys', 'bat', 'cmd', 'ps1', 'psm1',
  'vbs', 'vbe', 'js', 'jse', 'jar', 'sh',
  'hta', 'reg',
])

const BLOCKED_FILE_MESSAGE =
  'Installer files are not allowed here. Please use Software Deployment.'

const SESSION_EXPIRED_MESSAGE =
  'Session expired. Please log out and log in again.'

// ==================================================
// DESIGN
// ==================================================

const commonCard =
  'overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800'

const brandIconBox =
  'bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400'

const greenIconBox =
  'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400'

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:focus:ring-blue-500/20'

const primaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:focus:ring-offset-slate-800'

const greenButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:focus:ring-offset-slate-800'

const secondaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'

const dangerButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-rose-500/30 dark:bg-transparent dark:text-rose-300 dark:hover:bg-rose-500/10'

const theadClass =
  'bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-700/50 dark:text-slate-400'

const tbodyClass = 'divide-y divide-slate-100 dark:divide-slate-700'
const thClass = 'px-5 py-4 font-semibold'

// ==================================================
// STAT STYLES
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

const badgeStyles = {
  green:
    'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400',
  red:
    'border border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400',
  blue:
    'border border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-300',
  amber:
    'border border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-400',
}

// ==================================================
// HELPERS
// ==================================================

function getFileExtension(name = '') {
  const cleanName = String(name).trim().toLowerCase()
  const dot = cleanName.lastIndexOf('.')

  return dot <= 0 ? '' : cleanName.substring(dot + 1)
}

function isBlockedFile(name = '') {
  return BLOCKED_EXTENSIONS.has(getFileExtension(name))
}

function formatBytes(bytes = 0) {
  const size = Number(bytes) || 0

  if (size < 1024) return `${size} B`
  if (size < 1024 ** 2) return `${(size / 1024).toFixed(1)} KB`
  if (size < 1024 ** 3) return `${(size / 1024 ** 2).toFixed(1)} MB`

  return `${(size / 1024 ** 3).toFixed(2)} GB`
}

function getFileIcon(name = '') {
  const ext = getFileExtension(name)

  if (['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(ext)) {
    return FileImage
  }

  if (['zip', 'rar', '7z'].includes(ext)) {
    return FileArchive
  }

  if (
    [
      'pdf', 'doc', 'docx', 'txt',
      'xlsx', 'xls', 'csv',
      'ppt', 'pptx', 'rtf',
    ].includes(ext)
  ) {
    return FileText
  }

  return FileIcon
}

function getStatusStyle(status) {
  const value = String(status || 'pending').toLowerCase()

  if (['completed', 'success'].includes(value)) {
    return badgeStyles.green
  }

  if (['failed', 'error'].includes(value)) {
    return badgeStyles.red
  }

  if (['sending', 'in_progress', 'processing'].includes(value)) {
    return badgeStyles.blue
  }

  return badgeStyles.amber
}

// ==================================================
// PC STATUS
// ==================================================

function getPCStatus(status) {
  const value = String(status || '').trim().toLowerCase()

  if (['online', 'connected', 'active'].includes(value)) {
    return 'online'
  }

  if (['offline', 'disconnected', 'inactive'].includes(value)) {
    return 'offline'
  }

  return 'unknown'
}

function getPCStatusStyle(status) {
  const value = getPCStatus(status)

  if (value === 'online') return badgeStyles.green
  if (value === 'offline') return badgeStyles.red

  return badgeStyles.amber
}

function getPCIconStyle(status) {
  const value = getPCStatus(status)

  if (value === 'online') {
    return 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400'
  }

  if (value === 'offline') {
    return 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400'
  }

  return 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400'
}

function getPCStatusDot(status) {
  const value = getPCStatus(status)

  if (value === 'online') return 'bg-emerald-500'
  if (value === 'offline') return 'bg-rose-500'

  return 'bg-amber-500'
}

// Operating system text of a PC (API field names may vary).
function getPCOS(pc) {
  const keys = [
    'os',
    'operating_system',
    'os_name',
    'os_version',
    'os_info',
  ]

  for (const key of keys) {
    const value = pc?.[key]

    if (value !== undefined && value !== null && String(value).trim() !== '') {
      return String(value)
    }
  }

  return ''
}

// ==================================================
// PC DISPLAY ID
//
// display_id is only used for showing and ordering PCs
// (in ascending order). The real database `id` is never
// changed and is still the value sent to the API.
// ==================================================

// Numeric display id of a PC. Falls back to the real id when
// display_id is missing, so the PC is still sorted sensibly.
function getPCDisplayId(pc) {
  const raw = pc?.display_id ?? pc?.displayId ?? pc?.id
  const value = Number(raw)

  return Number.isFinite(value) ? value : Number.MAX_SAFE_INTEGER
}

// Ascending by display_id (real id only breaks ties).
function comparePCsByDisplayId(a, b) {
  const diff = getPCDisplayId(a) - getPCDisplayId(b)

  if (diff !== 0) return diff

  return Number(a?.id) - Number(b?.id) || 0
}

function readReceivedHistory() {
  try {
    const stored = localStorage.getItem(RECEIVED_HISTORY_KEY)
    const parsed = stored ? JSON.parse(stored) : []

    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function saveReceivedHistory(list) {
  try {
    localStorage.setItem(RECEIVED_HISTORY_KEY, JSON.stringify(list))
    return true
  } catch {
    return false
  }
}

function getRemoteFilePath(file) {
  return file.path || file.fullPath || file.file_path || file.name || ''
}

function isRemoteDirectory(file) {
  return Boolean(
    file.isDirectory ||
    file.is_directory ||
    file.type === 'directory' ||
    file.type === 'folder',
  )
}

// Read the target PC id from a transfer record (API field names may vary).
function getTransferPCId(item) {
  const value =
    item.pc_id ??
    item.target_pc_id ??
    item.pcId ??
    item.targetPcId ??
    null

  return value == null ? null : String(value)
}

function getStatusGroup(status) {
  const value = String(status || 'pending').toLowerCase()

  if (['completed', 'success'].includes(value)) return 'completed'
  if (['failed', 'error'].includes(value)) return 'failed'

  return 'pending'
}

function areFiltersActive(filters) {
  return Boolean(filters.search.trim() || filters.status !== 'all')
}

// ==================================================
// MAIN COMPONENT
// ==================================================

function FileDistribution({
  pcs = EMPTY_LIST,
  authToken,
  loadingPCs = false,
}) {
  const { showAlert, showConfirm } = useAlert()

  // Keep the latest showAlert in a ref so data loaders do not
  // re-run (and re-fetch) every time the alert context changes.
  const showAlertRef = useRef(showAlert)

  useEffect(() => {
    showAlertRef.current = showAlert
  }, [showAlert])

  const [activeTab, setActiveTab] = useState('shared')

  // Shared files
  const [selectedFile, setSelectedFile] = useState(null)
  const [selectedPCs, setSelectedPCs] = useState([])
  const [search, setSearch] = useState('')
  const [transfers, setTransfers] = useState([])
  const [sending, setSending] = useState(false)
  const [refreshingTransfers, setRefreshingTransfers] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [historyFilters, setHistoryFilters] = useState(DEFAULT_HISTORY_FILTERS)

  const fileInputRef = useRef(null)
  const historyRequestRef = useRef(0)

  // Received files
  const [remotePCId, setRemotePCId] = useState('')
  const [remoteFiles, setRemoteFiles] = useState([])
  const [remoteSearch, setRemoteSearch] = useState('')
  const [sourceSearch, setSourceSearch] = useState('')
  const [sourceFilter, setSourceFilter] = useState('online')
  const [targetFilter, setTargetFilter] = useState('all')
  const [selectedRemoteFiles, setSelectedRemoteFiles] = useState([])
  const [remoteLoading, setRemoteLoading] = useState(false)
  const [receivingFiles, setReceivingFiles] = useState(false)
  const [receivedHistory, setReceivedHistory] = useState(readReceivedHistory)
  const [error, setError] = useState('')

  // Prevent old remote requests overwriting current PC files
  const remoteRequestRef = useRef(0)

  // ==================================================
  // SELECTED REMOTE PC
  // ==================================================

  const selectedRemotePC = useMemo(
    () => pcs.find((pc) => String(pc.id) === String(remotePCId)) || null,
    [pcs, remotePCId],
  )

  const selectedRemotePCStatus = selectedRemotePC
    ? getPCStatus(selectedRemotePC.status)
    : null

  // ==================================================
  // PC LISTS
  // ==================================================

  // Every PC in ascending display_id order (the real id is not touched).
  const sortedPCs = useMemo(
    () => [...pcs].sort(comparePCsByDisplayId),
    [pcs],
  )

  const onlinePCs = useMemo(
    () => pcs.filter((pc) => getPCStatus(pc.status) === 'online'),
    [pcs],
  )

  // Counts for the All / Online / Offline filter buttons.
  const statusCounts = useMemo(
    () => ({
      all: pcs.length,
      online: pcs.filter((pc) => getPCStatus(pc.status) === 'online').length,
      offline: pcs.filter((pc) => getPCStatus(pc.status) === 'offline').length,
    }),
    [pcs],
  )

  // File Receive - Select PC (All / Online / Offline, by display_id)
  const sourcePCs = useMemo(() => {
    const term = sourceSearch.trim().toLowerCase()

    return sortedPCs.filter((pc) => {
      const status = getPCStatus(pc.status)

      if (sourceFilter === 'online' && status !== 'online') return false
      if (sourceFilter === 'offline' && status !== 'offline') return false

      if (!term) return true

      return (
        getPCSearchText(pc).includes(term) ||
        getPCOS(pc).toLowerCase().includes(term) ||
        String(pc.pc_name || '').toLowerCase().includes(term) ||
        String(pc.id).includes(term)
      )
    })
  }, [sortedPCs, sourceSearch, sourceFilter])

  // File Share - Select Target PCs (All / Online / Offline, by display_id)
  const filteredPCs = useMemo(() => {
    const term = search.trim().toLowerCase()

    return sortedPCs.filter((pc) => {
      const status = getPCStatus(pc.status)

      if (targetFilter === 'online' && status !== 'online') return false
      if (targetFilter === 'offline' && status !== 'offline') return false

      if (!term) return true

      return (
        getPCSearchText(pc).includes(term) ||
        getPCOS(pc).toLowerCase().includes(term)
      )
    })
  }, [sortedPCs, search, targetFilter])

  // Remove selected PCs that no longer exist in the PC list.
  useEffect(() => {
    if (pcs.length === 0) return

    const availableIds = new Set(pcs.map((pc) => String(pc.id)))

    setSelectedPCs((current) => {
      const next = current.filter((id) => availableIds.has(String(id)))

      return next.length === current.length ? current : next
    })
  }, [pcs])

  // ==================================================
  // SELECTED PC KEY
  // ==================================================

  const selectedPCKey = useMemo(
    () =>
      [...selectedPCs]
        .sort((a, b) => Number(a) - Number(b))
        .join(','),
    [selectedPCs],
  )

  // ==================================================
  // LOAD TRANSFER HISTORY
  //
  // - No PC selected  -> ALL shared file history
  // - PC(s) selected  -> history of the selected PC(s) only
  // - PC(s) deselected -> ALL history again
  //
  // This only READS history. Nothing is deleted from
  // the database here; records are removed only when
  // the user clicks the Delete button.
  // ==================================================

  const loadTransfers = useCallback(async () => {
    const requestId = ++historyRequestRef.current

    if (!authToken) {
      setTransfers([])
      setRefreshingTransfers(false)
      return
    }

    setRefreshingTransfers(true)
    setError('')

    try {
      const query = new URLSearchParams()

      if (selectedPCKey) {
        query.set('pcIds', selectedPCKey)
      }

      const queryString = query.toString()

      const response = await fetch(
        `${FILE_API_URL}/history${queryString ? `?${queryString}` : ''}`,
        {
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          cache: 'no-store',
        },
      )

      const data = await response.json().catch(() => ({}))

      if (response.status === 401) {
        throw new Error(SESSION_EXPIRED_MESSAGE)
      }

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || 'Failed to load transfer history.',
        )
      }

      // Prevent an older request from replacing newer results.
      if (requestId !== historyRequestRef.current) return

      setTransfers(
        Array.isArray(data.transfers) ? data.transfers : [],
      )
    } catch (err) {
      if (requestId !== historyRequestRef.current) return

      // Keep the records already on screen. A failed refresh
      // must not make existing history look like it is gone.
      setError(err.message)
      showAlertRef.current(err.message, 'error')
    } finally {
      if (requestId === historyRequestRef.current) {
        setRefreshingTransfers(false)
      }
    }
  }, [authToken, selectedPCKey])

  useEffect(() => {
    loadTransfers()

    return () => {
      historyRequestRef.current += 1
    }
  }, [loadTransfers])

  // Safety filter on the client: even if the API returns more rows than
  // requested, only the selected PC(s) are shown. With no selection,
  // every record is shown.
  const visibleTransfers = useMemo(() => {
    if (selectedPCs.length === 0) return transfers

    return transfers.filter((item) => {
      const pcId = getTransferPCId(item)

      // Rows without a PC id cannot be matched, so keep them.
      return pcId === null || selectedPCs.includes(pcId)
    })
  }, [transfers, selectedPCs])

  // Search / status filters applied on top of the PC filter.
  const filteredTransfers = useMemo(() => {
    const term = historyFilters.search.trim().toLowerCase()

    return visibleTransfers.filter((item) => {
      if (term) {
        const pc = pcs.find(
          (entry) => String(entry.id) === String(getTransferPCId(item)),
        )

        const text = [
          item.original_filename,
          item.file_name,
          item.filename,
          item.pc_name,
          item.target_pc_name,
          item.ip_address,
          pc ? getLocationSummary(pc) : '',
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()

        if (!text.includes(term)) return false
      }

      if (
        historyFilters.status !== 'all' &&
        getStatusGroup(item.status) !== historyFilters.status
      ) {
        return false
      }

      return true
    })
  }, [visibleTransfers, historyFilters, pcs])

  const updateHistoryFilter = (key, value) =>
    setHistoryFilters((current) => ({ ...current, [key]: value }))

  const resetHistoryFilters = () =>
    setHistoryFilters(DEFAULT_HISTORY_FILTERS)

  // ==================================================
  // PC SELECTION
  // ==================================================

  const allVisibleSelected =
    filteredPCs.length > 0 &&
    filteredPCs.every((pc) => selectedPCs.includes(String(pc.id)))

  const togglePC = (id) => {
    const value = String(id)

    setSelectedPCs((current) =>
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value],
    )
  }

  const toggleVisiblePCs = () => {
    const visibleIds = filteredPCs.map((pc) => String(pc.id))

    setSelectedPCs((current) =>
      allVisibleSelected
        ? current.filter((id) => !visibleIds.includes(id))
        : [...new Set([...current, ...visibleIds])],
    )
  }

  const clearPCSelection = () => setSelectedPCs([])

  // ==================================================
  // SELECT FILE
  // ==================================================

  const handleFileChange = (event) => {
    const file = event.target.files?.[0]

    if (!file) return

    if (isBlockedFile(file.name)) {
      setSelectedFile(null)
      event.target.value = ''
      showAlert(BLOCKED_FILE_MESSAGE, 'error')
      return
    }

    if (file.size > MAX_FILE_SIZE) {
      setSelectedFile(null)
      event.target.value = ''
      showAlert('Maximum file size is 100 MB.', 'error')
      return
    }

    if (file.size === 0) {
      setSelectedFile(null)
      event.target.value = ''
      showAlert('Empty files cannot be distributed.', 'error')
      return
    }

    setSelectedFile(file)
    showAlert(`Selected: ${file.name}`, 'success')
  }

  const removeSelectedFile = () => {
    setSelectedFile(null)

    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  // ==================================================
  // DISTRIBUTE FILE
  // ==================================================

  const handleDistribute = async (event) => {
    event.preventDefault()

    if (!authToken) {
      showAlert('Please log in again.', 'error')
      return
    }

    if (!selectedFile) {
      showAlert('Please select a file.', 'warning')
      return
    }

    if (isBlockedFile(selectedFile.name)) {
      showAlert(BLOCKED_FILE_MESSAGE, 'error')
      return
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      showAlert('Maximum file size is 100 MB.', 'error')
      return
    }

    if (selectedPCs.length === 0) {
      showAlert('Select at least one target PC.', 'warning')
      return
    }

    const confirmed = await showConfirm({
      title: 'Distribute file',
      message: `Distribute "${selectedFile.name}" to ${selectedPCs.length} PC(s)?`,
      confirmText: 'Send Files',
      cancelText: 'Cancel',
      type: 'info',
    })

    if (!confirmed) return

    setSending(true)

    try {
      const formData = new FormData()

      formData.append('file', selectedFile)
      formData.append('targetPcIds', JSON.stringify(selectedPCs))

      const response = await fetch(`${FILE_API_URL}/upload`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
        body: formData,
      })

      const result = await response.json().catch(() => ({}))

      if (response.status === 401) {
        throw new Error(SESSION_EXPIRED_MESSAGE)
      }

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || 'File distribution failed.',
        )
      }

      showAlert(
        result.message || 'File distributed successfully.',
        'success',
      )

      setSelectedFile(null)

      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }

      await loadTransfers()
    } catch (err) {
      showAlert(err.message, 'error')
    } finally {
      setSending(false)
    }
  }

  // ==================================================
  // LOAD REMOTE FILES
  // ==================================================

  const loadRemoteFiles = useCallback(
    async (pcId = remotePCId) => {
      const requestId = ++remoteRequestRef.current

      if (!authToken || !pcId) {
        setRemoteFiles([])
        setSelectedRemoteFiles([])
        setRemoteLoading(false)
        return
      }

      setRemoteLoading(true)

      try {
        const response = await fetch(
          `${FILE_API_URL}/remote-files/${encodeURIComponent(pcId)}`,
          {
            headers: {
              Accept: 'application/json',
              Authorization: `Bearer ${authToken}`,
            },
            cache: 'no-store',
          },
        )

        const data = await response.json().catch(() => ({}))

        if (response.status === 401) {
          throw new Error(SESSION_EXPIRED_MESSAGE)
        }

        if (!response.ok || !data.success) {
          throw new Error(
            data.message || 'Unable to read the Sub PC folder.',
          )
        }

        if (requestId !== remoteRequestRef.current) return

        // Keep only valid file entries from API response.
        setRemoteFiles(
          Array.isArray(data.files) ? data.files : [],
        )

        setSelectedRemoteFiles([])
      } catch (err) {
        if (requestId !== remoteRequestRef.current) return

        setRemoteFiles([])
        setSelectedRemoteFiles([])
        showAlertRef.current(err.message, 'error')
      } finally {
        if (requestId === remoteRequestRef.current) {
          setRemoteLoading(false)
        }
      }
    },
    [authToken, remotePCId],
  )

  // ==================================================
  // CHANGE SOURCE PC
  // ==================================================

  const selectRemotePC = (pcId) => {
    const value = pcId ? String(pcId) : ''

    if (value === String(remotePCId)) return

    // Invalidate any previous request immediately.
    remoteRequestRef.current += 1

    setRemotePCId(value)
    setRemoteFiles([])
    setSelectedRemoteFiles([])
    setRemoteSearch('')

    if (value) {
      loadRemoteFiles(value)
    } else {
      setRemoteLoading(false)
    }
  }

  // ==================================================
  // SELECT REMOTE FILES
  // ==================================================

  const toggleRemoteFile = (filePath) => {
    if (!filePath) return

    const file = remoteFiles.find(
      (item) => getRemoteFilePath(item) === filePath,
    )

    if (!file || isRemoteDirectory(file)) return

    const fileName = file.name || file.file_name || filePath

    if (isBlockedFile(fileName)) {
      showAlert(BLOCKED_FILE_MESSAGE, 'error')
      return
    }

    setSelectedRemoteFiles((current) =>
      current.includes(filePath)
        ? current.filter((item) => item !== filePath)
        : [...current, filePath],
    )
  }

  // ==================================================
  // RECEIVE FILES
  // ==================================================

  const handleReceiveFiles = async () => {
    if (!authToken) {
      showAlert('Please log in again.', 'error')
      return
    }

    if (!remotePCId || selectedRemoteFiles.length === 0) {
      showAlert(
        'Select a Sub PC and at least one file.',
        'warning',
      )
      return
    }

    const selectedPC = pcs.find(
      (pc) => String(pc.id) === String(remotePCId),
    )

    const pcName = selectedPC?.pc_name || `PC ${remotePCId}`

    // Validate selected paths again before sending.
    const validFiles = selectedRemoteFiles.filter((filePath) => {
      const file = remoteFiles.find(
        (item) => getRemoteFilePath(item) === filePath,
      )

      return (
        file &&
        !isRemoteDirectory(file) &&
        !isBlockedFile(file.name || file.file_name || filePath)
      )
    })

    if (validFiles.length === 0) {
      showAlert(
        'No valid files selected. Folders and installer files cannot be received.',
        'warning',
      )
      return
    }

    const confirmed = await showConfirm({
      title: 'Receive files',
      message: `Receive ${validFiles.length} file(s) from ${pcName}?\n\nDestination:\n${MAIN_RECEIVED_FOLDER}`,
      confirmText: 'Receive Files',
      cancelText: 'Cancel',
      type: 'info',
    })

    if (!confirmed) return

    setReceivingFiles(true)

    try {
      const response = await fetch(
        `${FILE_API_URL}/remote-files/${encodeURIComponent(remotePCId)}/receive`,
        {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ files: validFiles }),
        },
      )

      const result = await response.json().catch(() => ({}))

      if (response.status === 401) {
        throw new Error(SESSION_EXPIRED_MESSAGE)
      }

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || 'Failed to receive files.',
        )
      }

      const receivedAt = new Date().toISOString()

      const newHistory = validFiles.map((filePath) => {
        const file = remoteFiles.find(
          (item) => getRemoteFilePath(item) === filePath,
        )

        return {
          id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
          file_name:
            file?.name ||
            file?.file_name ||
            filePath.split(/[\\/]/).pop(),
          file_path: filePath,
          pc_id: remotePCId,
          pc_name: pcName,
          pc_place: selectedPC ? getLocationSummary(selectedPC) : '',
          size: Number(file?.size || 0),
          status: 'completed',
          received_at: receivedAt,
          destination: MAIN_RECEIVED_FOLDER,
        }
      })

      const updated = [...newHistory, ...receivedHistory].slice(0, 500)

      setReceivedHistory(updated)

      if (!saveReceivedHistory(updated)) {
        showAlert(
          'Received history could not be saved locally.',
          'warning',
        )
      }

      showAlert(
        result.message || 'Files received successfully.',
        'success',
      )

      setSelectedRemoteFiles([])

      await loadRemoteFiles(remotePCId)
    } catch (err) {
      showAlert(err.message, 'error')
    } finally {
      setReceivingFiles(false)
    }
  }

  // ==================================================
  // DELETE SHARED HISTORY
  // (only runs when the user clicks Delete on a record)
  // ==================================================

  const handleDelete = async (item) => {
    if (!authToken) {
      showAlert('Please log in again.', 'error')
      return
    }

    if (
      item.id == null ||
      !Number.isSafeInteger(Number(item.id)) ||
      Number(item.id) <= 0
    ) {
      showAlert('Invalid transfer record ID.', 'error')
      return
    }

    const fileName =
      item.original_filename ||
      item.file_name ||
      item.filename ||
      'this file'

    const confirmed = await showConfirm({
      title: 'Delete transfer record',
      message: `Delete transfer record for "${fileName}"?`,
      confirmText: 'Delete',
      cancelText: 'Cancel',
      danger: true,
    })

    if (!confirmed) return

    const id = String(item.id)

    setDeletingId(id)

    try {
      const response = await fetch(
        `${FILE_API_URL}/history/${encodeURIComponent(id)}`,
        {
          method: 'DELETE',
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
        },
      )

      const result = await response.json().catch(() => ({}))

      if (response.status === 401) {
        throw new Error(SESSION_EXPIRED_MESSAGE)
      }

      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Delete failed.')
      }

      setTransfers((current) =>
        current.filter((transfer) => String(transfer.id) !== id),
      )

      showAlert('Transfer record deleted.', 'success')
    } catch (err) {
      showAlert(err.message, 'error')
    } finally {
      setDeletingId(null)
    }
  }

  // ==================================================
  // DELETE RECEIVED HISTORY
  // ==================================================

  const handleDeleteReceivedHistory = async (item) => {
    const confirmed = await showConfirm({
      title: 'Delete history record',
      message: `Delete received history for "${item.file_name}"?`,
      confirmText: 'Delete',
      cancelText: 'Cancel',
      danger: true,
    })

    if (!confirmed) return

    const updated = receivedHistory.filter(
      (record) => record.id !== item.id,
    )

    setReceivedHistory(updated)
    saveReceivedHistory(updated)

    showAlert('Received history record deleted.', 'success')
  }

  const clearReceivedHistory = async () => {
    if (!receivedHistory.length) return

    const confirmed = await showConfirm({
      title: 'Clear received history',
      message: 'Clear all received file history?',
      confirmText: 'Clear History',
      cancelText: 'Cancel',
      danger: true,
    })

    if (!confirmed) return

    setReceivedHistory([])

    try {
      localStorage.removeItem(RECEIVED_HISTORY_KEY)
    } catch {
      // Ignore local storage errors.
    }

    showAlert('Received history cleared.', 'success')
  }

  // ==================================================
  // COUNTS
  // ==================================================

  const completedCount = visibleTransfers.filter((item) =>
    ['completed', 'success'].includes(
      String(item.status || '').toLowerCase(),
    ),
  ).length

  const failedCount = visibleTransfers.filter((item) =>
    ['failed', 'error'].includes(
      String(item.status || '').toLowerCase(),
    ),
  ).length

  const pendingCount = visibleTransfers.filter((item) =>
    ['pending', 'sending', 'in_progress', 'processing'].includes(
      String(item.status || '').toLowerCase(),
    ),
  ).length

  const transferPercent = (value) =>
    visibleTransfers.length > 0
      ? Math.round((value / visibleTransfers.length) * 100)
      : 0

  const visibleRemoteFiles = remoteFiles.filter((file) =>
    String(file.name || file.file_name || '')
      .toLowerCase()
      .includes(remoteSearch.trim().toLowerCase()),
  )

  const remoteFileCount = remoteFiles.filter(
    (file) =>
      !isRemoteDirectory(file) &&
      !isBlockedFile(file.name || file.file_name || ''),
  ).length

  const selectedPercent =
    remoteFileCount > 0
      ? Math.round(
          (selectedRemoteFiles.length / remoteFileCount) * 100,
        )
      : 0

  // ==================================================
  // UI
  // ==================================================

  return (
    <main className="min-w-0 space-y-6 bg-slate-50 p-4 text-slate-800 sm:p-6 lg:p-7 dark:bg-slate-900 dark:text-slate-200">
      <section>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          File Distribution
        </h1>

        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Share files between the Main PC and laboratory computers.
        </p>
      </section>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
        >
          <AlertCircle size={19} className="mt-0.5 shrink-0" />
          <p className="flex-1">{error}</p>

          <button
            type="button"
            onClick={() => setError('')}
            aria-label="Close error"
            className="rounded p-1 hover:bg-rose-100 dark:hover:bg-rose-500/20"
          >
            <X size={17} />
          </button>
        </div>
      )}

      {/* MAIN TABS */}

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <TabCard
          active={activeTab === 'shared'}
          onClick={() => setActiveTab('shared')}
          tone="blue"
          icon={ArrowUpRight}
          title="Shared Files"
          description="Send documents, images and supported files from the Main PC to laboratory computers."
          count={`${visibleTransfers.length} transfer records`}
        />

        <TabCard
          active={activeTab === 'received'}
          onClick={() => setActiveTab('received')}
          tone="green"
          icon={ArrowDownLeft}
          title="Received Files"
          description="Browse laboratory computer files and receive selected files into the Main PC."
          count={`${receivedHistory.length} received records`}
        />
      </section>

      {/* ==================================================
          SHARED FILES
      ================================================== */}

      {activeTab === 'shared' && (
        <>
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard
              icon={Monitor}
              label="Registered PCs"
              value={pcs.length}
              note="Total registered computers"
              color="blue"
              share={pcs.length > 0 ? 100 : 0}
            />

            <SummaryCard
              icon={CheckCircle2}
              label="Completed Transfers"
              value={completedCount}
              note={`${transferPercent(completedCount)}% of shown records`}
              color="green"
              share={transferPercent(completedCount)}
            />

            <SummaryCard
              icon={Clock3}
              label="Pending Transfers"
              value={pendingCount}
              note={`${transferPercent(pendingCount)}% of shown records`}
              color="amber"
              share={transferPercent(pendingCount)}
            />

            <SummaryCard
              icon={XCircle}
              label="Failed Transfers"
              value={failedCount}
              note={`${transferPercent(failedCount)}% of shown records`}
              color="red"
              share={transferPercent(failedCount)}
            />
          </section>

          <form onSubmit={handleDistribute} className="space-y-6">
            {/* FILE SELECTION */}

            <section className={commonCard}>
              <SectionHeader
                icon={Upload}
                title="Select File"
                subtitle="Choose a supported file from the Main PC."
              />

              <div className="p-5 sm:p-6">
                <input
                  ref={fileInputRef}
                  type="file"
                  onChange={handleFileChange}
                  className="hidden"
                  id="cpcm-file-input"
                />

                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  <label
                    htmlFor="cpcm-file-input"
                    className="flex min-h-44 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-5 py-8 text-center transition hover:border-blue-400 hover:bg-blue-50/50 dark:border-slate-600 dark:bg-slate-900/40 dark:hover:border-blue-500 dark:hover:bg-blue-500/10"
                  >
                    <div
                      className={`mb-4 flex h-14 w-14 items-center justify-center rounded-xl ${brandIconBox}`}
                    >
                      <Upload size={26} strokeWidth={1.8} />
                    </div>

                    <p className="font-semibold text-slate-800 dark:text-slate-200">
                      Click to browse files
                    </p>

                    <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                      Select a document, image or archive
                    </p>

                    <span className="mt-4 rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-slate-500 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:ring-slate-600">
                      Maximum file size: 100 MB
                    </span>
                  </label>

                  <div className="flex flex-col justify-center gap-4">
                    <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
                      <ShieldAlert size={17} className="mt-0.5 shrink-0" />

                      <p>
                        Installer files are not allowed here. Use Software
                        Deployment to install software.
                      </p>
                    </div>

                    {selectedFile ? (
                      <div className="flex items-center gap-3 rounded-xl border border-blue-100 bg-blue-50 p-3 dark:border-blue-500/20 dark:bg-blue-500/10">
                        {(() => {
                          const Icon = getFileIcon(selectedFile.name)

                          return (
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-white text-blue-600 dark:bg-blue-500/20 dark:text-blue-300">
                              <Icon size={22} strokeWidth={1.9} />
                            </div>
                          )
                        })()}

                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                            {selectedFile.name}
                          </p>

                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            {formatBytes(selectedFile.size)}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={removeSelectedFile}
                          className="rounded-lg p-2 text-rose-500 transition hover:bg-rose-100 dark:hover:bg-rose-500/20"
                          title="Remove file"
                          aria-label="Remove selected file"
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 text-xs text-slate-500 dark:border-slate-600 dark:bg-slate-900/40 dark:text-slate-400">
                        No file selected yet.
                      </div>
                    )}

                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <HardDrive size={15} />
                      Target folder: C:\CPCM\CPCM-Shared
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* PC SELECTION */}

            <section className={commonCard}>
              <SectionHeader
                icon={Monitor}
                title="Select Target PCs"
                subtitle="Choose laboratory computers to receive the selected file."
                right={
                  <span className="w-fit rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-500/10 dark:text-blue-300">
                    {selectedPCs.length} Selected
                  </span>
                }
              />

              <div className="p-5 sm:p-6">
                <div className="flex flex-col gap-3 sm:flex-row">
                  <div className="relative flex-1">
                    <Search
                      size={17}
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />

                    <input
                      type="search"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Search PC name, IP, table, slot or OS..."
                      aria-label="Search target PCs"
                      className={`${inputClass} pl-10`}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={toggleVisiblePCs}
                    disabled={!filteredPCs.length}
                    className={secondaryButtonClass}
                  >
                    {allVisibleSelected ? 'Deselect All' : 'Select All'}
                  </button>

                  {selectedPCs.length > 0 && (
                    <button
                      type="button"
                      onClick={clearPCSelection}
                      className={secondaryButtonClass}
                    >
                      <X size={15} />
                      Clear
                    </button>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {filteredPCs.length} computer(s) shown · Sorted by display
                    ID
                  </p>

                  <StatusFilter
                    value={targetFilter}
                    onChange={setTargetFilter}
                    counts={statusCounts}
                    tone="blue"
                  />
                </div>

                <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
                  {loadingPCs ? (
                    <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                      <RefreshCw
                        size={20}
                        className="mx-auto mb-2 animate-spin"
                      />
                      Loading computers...
                    </div>
                  ) : filteredPCs.length === 0 ? (
                    <EmptyState icon={Monitor} title="No PCs found" />
                  ) : (
                    <div className="max-h-[480px] w-full overflow-auto">
                      <table className="w-full min-w-[900px] border-collapse text-left text-sm">
                        <thead className={`sticky top-0 z-10 ${theadClass}`}>
                          <tr>
                            <th scope="col" className="w-14 px-5 py-4">
                              <input
                                type="checkbox"
                                checked={allVisibleSelected}
                                onChange={toggleVisiblePCs}
                                aria-label="Select all visible PCs"
                                className="h-4 w-4 cursor-pointer accent-blue-600"
                              />
                            </th>
                            <th scope="col" className={thClass}>PC Name</th>
                            <th scope="col" className={thClass}>IP Address</th>
                            <th scope="col" className={thClass}>Location</th>
                            <th scope="col" className={thClass}>
                              Position (Slot)
                            </th>
                            <th scope="col" className={thClass}>OS</th>
                            <th scope="col" className={thClass}>Status</th>
                          </tr>
                        </thead>

                        <tbody className={tbodyClass}>
                          {filteredPCs.map((pc) => {
                            const id = String(pc.id)
                            const checked = selectedPCs.includes(id)
                            const status = getPCStatus(pc.status)
                            const os = getPCOS(pc)

                            return (
                              <tr
                                key={id}
                                onClick={() => togglePC(id)}
                                className={`cursor-pointer transition-colors ${
                                  checked
                                    ? 'bg-blue-50/70 dark:bg-blue-500/10'
                                    : 'hover:bg-blue-50/50 dark:hover:bg-slate-700/40'
                                }`}
                              >
                                <td className="px-5 py-5">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => togglePC(id)}
                                    onClick={(event) => event.stopPropagation()}
                                    aria-label={`Select ${pc.pc_name || `PC ${id}`}`}
                                    className="h-4 w-4 cursor-pointer accent-blue-600"
                                  />
                                </td>

                                <td className="px-5 py-5">
                                  <div className="flex items-center gap-4">
                                    <span
                                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${getPCIconStyle(status)}`}
                                    >
                                      <Monitor size={21} strokeWidth={1.8} />
                                    </span>

                                    <div className="min-w-0">
                                      <p className="truncate font-semibold text-slate-900 dark:text-slate-100">
                                        {pc.pc_name || `PC ${id}`}
                                      </p>

                                      <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
                                        ID: {id}
                                      </p>
                                    </div>
                                  </div>
                                </td>

                                <td className="whitespace-nowrap px-5 py-5 text-slate-500 dark:text-slate-400">
                                  {pc.ip_address || '—'}
                                </td>

                                <td className="px-5 py-5">
                                  <LocationLabel pc={pc} />
                                </td>

                                <td className="px-5 py-5">
                                  <SlotBadge pc={pc} />
                                </td>

                                <td className="px-5 py-5 text-slate-500 dark:text-slate-400">
                                  {os || '—'}
                                </td>

                                <td className="px-5 py-5">
                                  <span
                                    className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold capitalize ${getPCStatusStyle(status)}`}
                                  >
                                    <span
                                      className={`h-2 w-2 rounded-full ${getPCStatusDot(status)} ${
                                        status === 'online'
                                          ? 'animate-pulse'
                                          : ''
                                      }`}
                                    />
                                    {status}
                                  </span>
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* SEND BUTTON */}

            <section
              className={`flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6 ${commonCard}`}
            >
              <div>
                <h2 className="font-bold text-slate-900 dark:text-slate-100">
                  Ready to distribute?
                </h2>

                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {selectedFile
                    ? `${selectedFile.name} · ${selectedPCs.length} target PC(s)`
                    : 'Select a file and at least one target PC.'}
                </p>
              </div>

              <button
                type="submit"
                disabled={
                  sending ||
                  loadingPCs ||
                  !selectedFile ||
                  selectedPCs.length === 0
                }
                className={primaryButtonClass}
              >
                {sending ? (
                  <RefreshCw size={17} className="animate-spin" />
                ) : (
                  <Send size={17} />
                )}

                {sending ? 'Distributing...' : 'Send Files'}
              </button>
            </section>
          </form>

          <TransferHistory
            transfers={filteredTransfers}
            totalCount={visibleTransfers.length}
            filters={historyFilters}
            onFilterChange={updateHistoryFilter}
            onResetFilters={resetHistoryFilters}
            pcs={pcs}
            selectedPCs={selectedPCs}
            onRemovePC={togglePC}
            onClearSelection={clearPCSelection}
            refreshing={refreshingTransfers}
            deletingId={deletingId}
            onRefresh={loadTransfers}
            onDelete={handleDelete}
          />
        </>
      )}

      {/* ==================================================
          RECEIVED FILES
      ================================================== */}

      {activeTab === 'received' && (
        <>
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard
              icon={Monitor}
              label="Online PCs"
              value={onlinePCs.length}
              note={`${pcs.length} registered computers`}
              color="blue"
              share={
                pcs.length > 0
                  ? Math.round((onlinePCs.length / pcs.length) * 100)
                  : 0
              }
            />

            <SummaryCard
              icon={Files}
              label="Available Remote Files"
              value={remoteFileCount}
              note={remotePCId ? 'In the selected Sub PC' : 'Select a Sub PC'}
              color="green"
              share={remoteFileCount > 0 ? 100 : 0}
            />

            <SummaryCard
              icon={CheckCircle2}
              label="Received Files"
              value={receivedHistory.length}
              note="Saved in received history"
              color="green"
              share={receivedHistory.length > 0 ? 100 : 0}
            />

            <SummaryCard
              icon={ArrowDownToLine}
              label="Selected Files"
              value={selectedRemoteFiles.length}
              note={`${selectedPercent}% of available files`}
              color="amber"
              share={selectedPercent}
            />
          </section>

          <section className={commonCard}>
            <SectionHeader
              icon={Wifi}
              title="Receive Files from Sub PCs"
              subtitle="Browse and receive files stored in the selected laboratory computer."
              right={
                <div className="rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 dark:border-emerald-500/20 dark:bg-emerald-500/10">
                  <p className="text-xs font-medium uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                    Main PC Destination
                  </p>

                  <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-100">
                    <FolderOpen
                      size={16}
                      className="text-emerald-600 dark:text-emerald-400"
                    />
                    {MAIN_RECEIVED_FOLDER}
                  </p>
                </div>
              }
            />

            <div className="space-y-5 p-5 sm:p-6">
              {/* SOURCE PC */}

              <div className="space-y-4">
                <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
                  <div>
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      File Receive – Select PC
                    </p>

                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {sourcePCs.length} computer(s) shown · Sorted by display ID · Choose one
                      computer to browse its files
                    </p>
                  </div>

                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <div className="relative w-full sm:w-64">
                      <Search
                        size={17}
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                      />

                      <input
                        type="search"
                        value={sourceSearch}
                        onChange={(event) => setSourceSearch(event.target.value)}
                        placeholder="Search PC, IP, table, slot or OS..."
                        aria-label="Search source PCs"
                        className={`${inputClass} pl-10`}
                      />
                    </div>

                    <StatusFilter
                      value={sourceFilter}
                      onChange={setSourceFilter}
                      counts={statusCounts}
                      tone="green"
                    />

                    <button
                      type="button"
                      onClick={() => loadRemoteFiles()}
                      disabled={!remotePCId || remoteLoading || receivingFiles}
                      className={secondaryButtonClass}
                    >
                      <RefreshCw
                        size={16}
                        className={remoteLoading ? 'animate-spin' : ''}
                      />
                      Refresh Folder
                    </button>
                  </div>
                </div>

                {/* Selected source PC */}

                {selectedRemotePC && (
                  <div className="flex flex-wrap items-center gap-3 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 dark:border-emerald-500/20 dark:bg-emerald-500/10">
                    <span
                      className={`flex h-11 w-11 items-center justify-center rounded-lg ${getPCIconStyle(selectedRemotePCStatus)}`}
                    >
                      <Monitor size={21} strokeWidth={1.8} />
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                        Selected source
                      </p>

                      <p className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                        {selectedRemotePC.pc_name || `PC ${selectedRemotePC.id}`}
                      </p>

                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400">
                        <span>ID: {selectedRemotePC.id}</span>

                        <span>
                          {selectedRemotePC.ip_address || 'No IP address'}
                        </span>

                        <LocationLabel pc={selectedRemotePC} />

                        <SlotBadge pc={selectedRemotePC} />
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold capitalize ${getPCStatusStyle(selectedRemotePCStatus)}`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${getPCStatusDot(selectedRemotePCStatus)}`}
                      />
                      {selectedRemotePCStatus}
                    </span>

                    <button
                      type="button"
                      onClick={() => selectRemotePC('')}
                      disabled={receivingFiles}
                      className={secondaryButtonClass}
                    >
                      <X size={15} />
                      Clear
                    </button>
                  </div>
                )}

                {selectedRemotePC && selectedRemotePCStatus !== 'online' && (
                  <p className="flex items-center gap-2 text-xs text-amber-600 dark:text-amber-400">
                    <AlertCircle size={14} />
                    This computer is not online. Its files may not be readable.
                  </p>
                )}

                {/* Source PC table - All / Online / Offline, ascending by display_id */}

                <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
                  {loadingPCs ? (
                    <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                      <RefreshCw
                        size={20}
                        className="mx-auto mb-2 animate-spin"
                      />
                      Loading registered computers...
                    </div>
                  ) : sourcePCs.length === 0 ? (
                    <EmptyState
                      icon={Monitor}
                      title="No computers found"
                      text={
                        pcs.length === 0
                          ? 'No registered PCs are currently available.'
                          : 'No computers match your search or filter.'
                      }
                    />
                  ) : (
                    <div className="max-h-[360px] w-full overflow-auto">
                      <table className="w-full min-w-[900px] border-collapse text-left text-sm">
                        <thead className={`sticky top-0 z-10 ${theadClass}`}>
                          <tr>
                            <th scope="col" className="w-14 px-5 py-4">
                              <span className="sr-only">Select</span>
                            </th>
                            <th scope="col" className={thClass}>PC Name</th>
                            <th scope="col" className={thClass}>IP Address</th>
                            <th scope="col" className={thClass}>Location</th>
                            <th scope="col" className={thClass}>
                              Position (Slot)
                            </th>
                            <th scope="col" className={thClass}>OS</th>
                            <th scope="col" className={thClass}>Status</th>
                          </tr>
                        </thead>

                        <tbody className={tbodyClass}>
                          {sourcePCs.map((pc) => {
                            // `id` is the real database id (used for API calls).
                            // `display_id` is only used for showing / ordering.
                            const id = String(pc.id)
                            const checked = String(remotePCId) === id
                            const status = getPCStatus(pc.status)
                            const os = getPCOS(pc)

                            return (
                              <tr
                                key={id}
                                onClick={() => {
                                  if (!receivingFiles) selectRemotePC(id)
                                }}
                                aria-selected={checked}
                                className={`transition-colors ${
                                  receivingFiles
                                    ? 'cursor-not-allowed opacity-70'
                                    : 'cursor-pointer'
                                } ${
                                  checked
                                    ? 'bg-emerald-50/70 ring-1 ring-inset ring-emerald-400 dark:bg-emerald-500/10'
                                    : 'hover:bg-blue-50/50 dark:hover:bg-slate-700/40'
                                }`}
                              >
                                <td className="px-5 py-5">
                                  <input
                                    type="radio"
                                    name="source-pc"
                                    checked={checked}
                                    disabled={receivingFiles}
                                    onChange={() => selectRemotePC(id)}
                                    onClick={(event) => event.stopPropagation()}
                                    aria-label={`Select ${pc.pc_name || `PC ${id}`}`}
                                    className="h-4 w-4 cursor-pointer accent-emerald-600"
                                  />
                                </td>

                                <td className="px-5 py-5">
                                  <div className="flex items-center gap-4">
                                    <span
                                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${getPCIconStyle(status)}`}
                                    >
                                      <Monitor size={21} strokeWidth={1.8} />
                                    </span>

                                    <div className="min-w-0">
                                      <p className="truncate font-semibold text-slate-900 dark:text-slate-100">
                                        {pc.pc_name || `PC ${id}`}
                                      </p>

                                      <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
                                        ID: {id}
                                      </p>
                                    </div>
                                  </div>
                                </td>

                                <td className="whitespace-nowrap px-5 py-5 text-slate-500 dark:text-slate-400">
                                  {pc.ip_address || '—'}
                                </td>

                                <td className="px-5 py-5">
                                  <LocationLabel pc={pc} />
                                </td>

                                <td className="px-5 py-5">
                                  <SlotBadge pc={pc} />
                                </td>

                                <td className="px-5 py-5 text-slate-500 dark:text-slate-400">
                                  {os || '—'}
                                </td>

                                <td className="px-5 py-5">
                                  <span
                                    className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold capitalize ${getPCStatusStyle(status)}`}
                                  >
                                    <span
                                      className={`h-2 w-2 rounded-full ${getPCStatusDot(status)} ${
                                        status === 'online'
                                          ? 'animate-pulse'
                                          : ''
                                      }`}
                                    />
                                    {status}
                                  </span>
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Remote folder: C:\CPCM\CPCM-Received
                </p>
              </div>

              {/* REMOTE FILE HEADER */}

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-slate-100">
                    Remote Files
                  </h3>

                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {remotePCId
                      ? `${remoteFileCount} file(s) available`
                      : 'Select a Sub PC to browse its folder.'}
                  </p>
                </div>

                <div className="relative w-full sm:max-w-xs">
                  <Search
                    size={17}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />

                  <input
                    type="search"
                    value={remoteSearch}
                    onChange={(event) => setRemoteSearch(event.target.value)}
                    placeholder="Search remote files..."
                    aria-label="Search remote files"
                    className={`${inputClass} pl-10`}
                  />
                </div>
              </div>

              {/* REMOTE FILE LIST */}

              <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
                <div
                  className={`grid grid-cols-[minmax(0,1fr)_100px_90px] gap-3 px-5 py-4 font-semibold ${theadClass}`}
                >
                  <span>File Name</span>
                  <span>Type</span>
                  <span className="text-right">Size</span>
                </div>

                {remoteLoading ? (
                  <div className="p-12 text-center">
                    <RefreshCw
                      size={24}
                      className="mx-auto mb-3 animate-spin text-emerald-600 dark:text-emerald-400"
                    />

                    <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                      Reading remote folder...
                    </p>

                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Connecting to the selected Sub PC.
                    </p>
                  </div>
                ) : !remotePCId ? (
                  <EmptyState
                    icon={Monitor}
                    title="No Sub PC selected"
                    text="Choose a computer above to view its files."
                  />
                ) : visibleRemoteFiles.length === 0 ? (
                  <EmptyState
                    icon={FolderOpen}
                    title="No files found"
                    text="The folder may be empty, or no files match your search."
                  />
                ) : (
                  visibleRemoteFiles.map((file, index) => {
                    const fileName =
                      file.name || file.file_name || 'Unnamed file'

                    const filePath = getRemoteFilePath(file)
                    const Icon = getFileIcon(fileName)
                    const isDirectory = isRemoteDirectory(file)
                    const blocked = !isDirectory && isBlockedFile(fileName)
                    const checked = selectedRemoteFiles.includes(filePath)

                    return (
                      <label
                        key={`${filePath}-${index}`}
                        className={`grid grid-cols-[minmax(0,1fr)_100px_90px] items-center gap-3 border-t border-slate-100 px-5 py-3 transition-colors dark:border-slate-700 ${
                          checked
                            ? 'bg-emerald-50/70 dark:bg-emerald-500/10'
                            : 'hover:bg-blue-50/50 dark:hover:bg-slate-700/40'
                        } ${
                          isDirectory || blocked
                            ? 'cursor-not-allowed opacity-70'
                            : 'cursor-pointer'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={
                              isDirectory ||
                              blocked ||
                              receivingFiles ||
                              !filePath
                            }
                            onChange={() => toggleRemoteFile(filePath)}
                            aria-label={`Select ${fileName}`}
                            className="h-4 w-4 shrink-0 accent-emerald-600"
                          />

                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                              checked ? greenIconBox : brandIconBox
                            }`}
                          >
                            {isDirectory ? (
                              <FolderOpen size={18} strokeWidth={1.8} />
                            ) : (
                              <Icon size={18} strokeWidth={1.8} />
                            )}
                          </span>

                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold text-slate-800 dark:text-slate-200">
                              {fileName}
                            </span>

                            <span className="mt-0.5 block truncate text-xs text-slate-400 dark:text-slate-500">
                              {file.relativePath || filePath}
                            </span>

                            {blocked && (
                              <span className="mt-1 block text-[11px] font-medium text-rose-600 dark:text-rose-400">
                                Installer files are not allowed
                              </span>
                            )}
                          </span>
                        </span>

                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {isDirectory
                            ? 'Folder'
                            : getFileExtension(fileName).toUpperCase() ||
                              'File'}
                        </span>

                        <span className="text-right text-xs font-medium tabular-nums text-slate-500 dark:text-slate-400">
                          {isDirectory
                            ? '—'
                            : formatBytes(Number(file.size || 0))}
                        </span>
                      </label>
                    )
                  })
                )}
              </div>

              {/* RECEIVE ACTION */}

              <div className="flex flex-col gap-4 rounded-xl border border-emerald-100 bg-emerald-50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-emerald-500/20 dark:bg-emerald-500/10">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300">
                    <ArrowDownToLine size={20} strokeWidth={1.9} />
                  </span>

                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {selectedRemoteFiles.length} file(s) selected
                    </p>

                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      Files will be copied into the Main PC Received Files
                      folder.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleReceiveFiles}
                  disabled={
                    !remotePCId ||
                    selectedRemoteFiles.length === 0 ||
                    receivingFiles ||
                    remoteLoading
                  }
                  className={greenButtonClass}
                >
                  {receivingFiles ? (
                    <RefreshCw size={17} className="animate-spin" />
                  ) : (
                    <FileDown size={17} />
                  )}

                  {receivingFiles
                    ? 'Receiving Files...'
                    : 'Receive Selected Files'}
                </button>
              </div>
            </div>
          </section>

          <ReceivedHistory
            history={receivedHistory}
            onDelete={handleDeleteReceivedHistory}
            onClear={clearReceivedHistory}
          />
        </>
      )}

      <p className="pb-3 text-center text-xs text-slate-400 dark:text-slate-500">
        CPCM · Centralized PC Management System
      </p>
    </main>
  )
}

// ==================================================
// STATUS FILTER (All / Online / Offline)
// ==================================================

function StatusFilter({ value, onChange, counts, tone = 'blue' }) {
  const activeText =
    tone === 'green'
      ? 'text-emerald-700 dark:text-emerald-300'
      : 'text-blue-700 dark:text-blue-300'

  return (
    <div
      role="group"
      aria-label="Filter computers by status"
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
              ? `bg-white shadow-sm dark:bg-slate-800 ${activeText}`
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

// ==================================================
// TAB CARD
// ==================================================

function TabCard({
  active,
  onClick,
  tone,
  icon: Icon,
  title,
  description,
  count,
}) {
  const styles = statStyles[tone]

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-xl border p-5 text-left transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 ${
        active
          ? styles.card
          : 'border-slate-200 bg-white shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700/60'
      }`}
    >
      <div className="flex items-start gap-3">
        <span
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${
            active
              ? styles.icon
              : tone === 'green'
                ? greenIconBox
                : brandIconBox
          }`}
        >
          <Icon size={22} strokeWidth={1.9} />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h2
              className={`text-base font-bold ${
                active
                  ? styles.text
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {title}
            </h2>

            {active && (
              <CheckCircle2
                size={19}
                className={`shrink-0 ${styles.text}`}
              />
            )}
          </div>

          <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-400">
            {description}
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-200/70 pt-3 dark:border-slate-700">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
          <Files size={14} />
          {count}
        </span>

        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            active
              ? styles.icon
              : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
          }`}
        >
          {active ? 'Active' : 'Open'}
        </span>
      </div>
    </button>
  )
}

// ==================================================
// SECTION HEADER
// ==================================================

function SectionHeader({
  icon: Icon,
  title,
  subtitle,
  right,
  tone = 'blue',
}) {
  return (
    <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between dark:border-slate-700">
      <div className="flex items-center gap-3">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${
            tone === 'green' ? greenIconBox : brandIconBox
          }`}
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

// ==================================================
// EMPTY STATE
// ==================================================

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

// ==================================================
// SUMMARY CARD
// ==================================================

function SummaryCard({
  icon: Icon,
  label,
  value,
  note,
  color,
  share,
}) {
  const styles = statStyles[color]

  return (
    <article className={`rounded-xl border p-5 ${styles.card}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`text-sm font-medium ${styles.text}`}>
            {label}
          </p>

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
          {note}
        </p>
      </div>
    </article>
  )
}

// ==================================================
// SHARED TRANSFER HISTORY
// ==================================================

function TransferHistory({
  transfers,
  totalCount,
  filters,
  onFilterChange,
  onResetFilters,
  pcs,
  selectedPCs,
  onRemovePC,
  onClearSelection,
  refreshing,
  deletingId,
  onRefresh,
  onDelete,
}) {
  const hasSelection = selectedPCs.length > 0
  const filtersActive = areFiltersActive(filters)

  const selectedPCDetails = selectedPCs.map((id) => {
    const pc = pcs.find(
      (item) => String(item.id) === String(id),
    )

    return {
      id: String(id),
      name: pc?.pc_name || `PC ${id}`,
    }
  })

  return (
    <section className={commonCard}>
      <SectionHeader
        icon={History}
        title="Shared Files History"
        subtitle="Shows all shared file history, or only the selected PC(s)."
        right={
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className={secondaryButtonClass}
          >
            <RefreshCw
              size={15}
              className={refreshing ? 'animate-spin' : ''}
            />
            Refresh
          </button>
        }
      />

      <div className="space-y-3 border-b border-slate-100 px-5 py-4 sm:px-6 dark:border-slate-700">
        <div className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 dark:border-blue-500/20 dark:bg-blue-500/10">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-blue-700 dark:text-blue-300">
              Showing History For
            </p>

            {hasSelection && (
              <button
                type="button"
                onClick={onClearSelection}
                className="text-xs font-semibold text-blue-700 underline-offset-2 hover:underline dark:text-blue-300"
              >
                Show all PCs
              </button>
            )}
          </div>

          {hasSelection ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {selectedPCDetails.map((pc) => (
                <span
                  key={pc.id}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-blue-800 ring-1 ring-blue-200 dark:bg-blue-500/20 dark:text-blue-200 dark:ring-blue-500/30"
                >
                  <Monitor size={12} />
                  {pc.name}

                  <button
                    type="button"
                    onClick={() => onRemovePC(pc.id)}
                    className="rounded-full p-0.5 text-blue-500 transition hover:bg-blue-100 dark:hover:bg-blue-500/30"
                    aria-label={`Remove ${pc.name}`}
                    title="Remove from selection"
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-1 text-sm font-bold text-blue-800 dark:text-blue-200">
              All PCs
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {hasSelection
              ? 'Only transfers sent to the selected PC(s) are shown. Deselect them to see all history again.'
              : 'Showing shared file history for all PCs. Select a PC in "Select Target PCs" to filter.'}
          </p>

          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
            {filtersActive
              ? `${transfers.length} of ${totalCount} record(s)`
              : `${transfers.length} record(s)`}
          </span>
        </div>

        {/* FILTERS */}

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900/40">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <div>
              <label
                htmlFor="history-search"
                className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Search
              </label>

              <div className="relative">
                <Search
                  size={16}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  id="history-search"
                  type="search"
                  value={filters.search}
                  onChange={(event) =>
                    onFilterChange('search', event.target.value)
                  }
                  placeholder="File name, PC name, IP, table or slot..."
                  className={`${inputClass} pl-9`}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="history-status"
                className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Status
              </label>

              <select
                id="history-status"
                value={filters.status}
                onChange={(event) =>
                  onFilterChange('status', event.target.value)
                }
                className={inputClass}
              >
                {STATUS_FILTER_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filtersActive && (
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={onResetFilters}
                className={secondaryButtonClass}
              >
                <X size={15} />
                Clear Filters
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <table className="w-full min-w-[800px] border-collapse text-left text-sm">
          <thead className={theadClass}>
            <tr>
              <th scope="col" className={thClass}>File</th>
              <th scope="col" className={thClass}>Target PC</th>
              <th scope="col" className={thClass}>Date</th>
              <th scope="col" className={thClass}>Status</th>
              <th scope="col" className={`${thClass} text-right`}>Action</th>
            </tr>
          </thead>

          <tbody className={tbodyClass}>
            {refreshing && totalCount === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-12 text-center">
                  <RefreshCw
                    size={25}
                    className="mx-auto animate-spin text-blue-600 dark:text-blue-400"
                  />

                  <p className="mt-3 text-sm font-semibold text-slate-600 dark:text-slate-300">
                    Loading transfer history...
                  </p>
                </td>
              </tr>
            ) : transfers.length === 0 ? (
              <tr>
                <td colSpan={5}>
                  <EmptyState
                    icon={FolderOpen}
                    title={
                      filtersActive
                        ? 'No records match your filters'
                        : hasSelection
                          ? 'No shared files for the selected PC(s)'
                          : 'No shared files yet'
                    }
                    text={
                      filtersActive
                        ? 'Try a different search or status, or clear the filters.'
                        : hasSelection
                          ? 'No files have been transferred to the selected PC(s) yet.'
                          : 'Files you distribute to laboratory computers will appear here.'
                    }
                  />
                </td>
              </tr>
            ) : (
              transfers.map((item, index) => {
                const fileName =
                  item.original_filename ||
                  item.file_name ||
                  item.filename ||
                  'Unknown file'

                const Icon = getFileIcon(fileName)
                const isDeleting = deletingId === String(item.id)

                // Current table and slot of the target PC.
                const targetPC = pcs.find(
                  (pc) => String(pc.id) === String(getTransferPCId(item)),
                )

                return (
                  <tr
                    key={item.id ?? `${item.pc_id}-${index}`}
                    className="transition-colors hover:bg-blue-50/50 dark:hover:bg-slate-700/40"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${brandIconBox}`}
                        >
                          <Icon size={18} strokeWidth={1.8} />
                        </span>

                        <span className="max-w-56 truncate font-semibold text-slate-800 dark:text-slate-200">
                          {fileName}
                        </span>
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-800 dark:text-slate-200">
                        {item.pc_name || item.target_pc_name || '—'}
                      </p>

                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {item.ip_address || '—'}
                      </p>

                      {targetPC && (
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {getLocationSummary(targetPC)}
                        </p>
                      )}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-slate-500 dark:text-slate-400">
                      {item.created_at
                        ? new Date(item.created_at).toLocaleString()
                        : '—'}
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold capitalize ${getStatusStyle(item.status)}`}
                      >
                        <span className="h-2 w-2 rounded-full bg-current opacity-70" />
                        {String(item.status || 'pending').replace(/_/g, ' ')}
                      </span>

                      {item.error_message && (
                        <p className="mt-1 max-w-48 text-xs text-rose-600 dark:text-rose-400">
                          {item.error_message}
                        </p>
                      )}
                    </td>

                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => onDelete(item)}
                        disabled={deletingId !== null}
                        title="Delete transfer record"
                        aria-label="Delete transfer record"
                        className={dangerButtonClass}
                      >
                        {isDeleting ? (
                          <RefreshCw size={14} className="animate-spin" />
                        ) : (
                          <Trash2 size={14} />
                        )}
                        Delete
                      </button>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="border-t border-slate-100 px-5 py-4 text-sm sm:px-6 dark:border-slate-700">
        <p className="text-slate-500 dark:text-slate-400">
          Total records displayed:{' '}
          <strong className="text-slate-700 dark:text-slate-200">
            {transfers.length}
          </strong>
        </p>
      </div>
    </section>
  )
}

// ==================================================
// RECEIVED FILE HISTORY
// ==================================================

function ReceivedHistory({ history, onDelete, onClear }) {
  return (
    <section className={commonCard}>
      <SectionHeader
        icon={History}
        tone="green"
        title="Received Files History"
        subtitle="View files received from laboratory computers."
        right={
          history.length > 0 ? (
            <button
              type="button"
              onClick={onClear}
              className={dangerButtonClass}
            >
              <Trash2 size={14} />
              Clear History
            </button>
          ) : null
        }
      />

      <div className="w-full overflow-x-auto">
        <table className="w-full min-w-[850px] border-collapse text-left text-sm">
          <thead className={theadClass}>
            <tr>
              <th scope="col" className={thClass}>Received File</th>
              <th scope="col" className={thClass}>Source PC</th>
              <th scope="col" className={thClass}>Size</th>
              <th scope="col" className={thClass}>Received Date</th>
              <th scope="col" className={thClass}>Status</th>
              <th scope="col" className={`${thClass} text-right`}>Action</th>
            </tr>
          </thead>

          <tbody className={tbodyClass}>
            {history.length === 0 ? (
              <tr>
                <td colSpan={6}>
                  <EmptyState
                    icon={CloudDownload}
                    title="No received files yet"
                    text="Files received from Sub PCs will appear here."
                  />
                </td>
              </tr>
            ) : (
              history.map((item) => {
                const Icon = getFileIcon(item.file_name)

                return (
                  <tr
                    key={item.id}
                    className="transition-colors hover:bg-blue-50/50 dark:hover:bg-slate-700/40"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${greenIconBox}`}
                        >
                          <Icon size={18} strokeWidth={1.8} />
                        </span>

                        <div className="min-w-0">
                          <p className="max-w-64 truncate font-semibold text-slate-800 dark:text-slate-200">
                            {item.file_name}
                          </p>

                          <p className="mt-0.5 max-w-64 truncate text-xs text-slate-400 dark:text-slate-500">
                            {item.file_path}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-800 dark:text-slate-200">
                        {item.pc_name}
                      </p>

                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        PC ID: {item.pc_id}
                        {item.pc_place ? ` · ${item.pc_place}` : ''}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-slate-500 dark:text-slate-400">
                      {formatBytes(item.size)}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-2">
                        <CalendarDays size={14} className="text-violet-500" />
                        {item.received_at
                          ? new Date(item.received_at).toLocaleString()
                          : '—'}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${badgeStyles.green}`}
                      >
                        <span className="h-2 w-2 rounded-full bg-emerald-500" />
                        Completed
                      </span>
                    </td>

                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => onDelete(item)}
                        title="Delete history record"
                        aria-label="Delete history record"
                        className={dangerButtonClass}
                      >
                        <Trash2 size={14} />
                        Delete
                      </button>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {history.length > 0 && (
        <div className="border-t border-slate-100 px-5 py-4 text-sm sm:px-6 dark:border-slate-700">
          <p className="text-slate-500 dark:text-slate-400">
            Total received records:{' '}
            <strong className="text-slate-700 dark:text-slate-200">
              {history.length}
            </strong>
          </p>
        </div>
      )}
    </section>
  )
}

export default FileDistribution