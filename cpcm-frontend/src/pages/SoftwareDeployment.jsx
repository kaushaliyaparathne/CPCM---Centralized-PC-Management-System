
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import {
  Activity,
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

// --------------------------------------------------
// API configuration
// --------------------------------------------------

const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '')

const SOFTWARE_API_URL = `${API_URL}/api/software`
const PC_API_URL = `${API_URL}/api/pcs`

const HISTORY_POLL_INTERVAL = 3000

const EMPTY_FORM = {
  software_name: '',
  version: '',
  description: '',
  install_command: '',
  silent_args: '',
  installer: null,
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
    throw new Error(
      data.message || `Request failed. HTTP ${response.status}`
    )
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
  if (isSuccess(status)) return 'bg-emerald-50 text-emerald-700 ring-emerald-200'
  if (isFailed(status)) return 'bg-red-50 text-red-700 ring-red-200'
  if (isInstalling(status)) return 'bg-blue-50 text-blue-700 ring-blue-200'
  return 'bg-amber-50 text-amber-700 ring-amber-200'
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

function defaultSilentArgs(type) {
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

function SectionHeader({ icon: Icon, step, title, subtitle, right }) {
  return (
    <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-6 py-5 sm:flex-row sm:items-center">
      <div className="flex items-start gap-4">
        <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-600/20">
          <Icon size={21} />
          <span className="absolute -bottom-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-white text-[10px] font-bold text-blue-700 shadow ring-1 ring-slate-200">
            {step}
          </span>
        </div>

        <div>
          <h2 className="text-lg font-semibold text-slate-800">{title}</h2>
          <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>
        </div>
      </div>

      {right}
    </div>
  )
}

function StatCard({ label, value, hint, icon: Icon, tone }) {
  const tones = {
    blue: 'from-blue-600 to-indigo-600 shadow-blue-600/25',
    green: 'from-emerald-500 to-teal-600 shadow-emerald-600/25',
    amber: 'from-amber-500 to-orange-500 shadow-amber-600/25',
    violet: 'from-violet-600 to-fuchsia-600 shadow-violet-600/25',
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-800">
            {value}
          </p>
          <p className="mt-1 text-xs text-slate-400">{hint}</p>
        </div>

        <div
          className={`flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-lg ${tones[tone]}`}
        >
          <Icon size={22} />
        </div>
      </div>
    </div>
  )
}

function FilterTabs({ options, value, onChange }) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            value === option.value
              ? 'bg-white text-blue-700 shadow-sm'
              : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          {option.label}
          {option.count !== undefined && (
            <span className="ml-1.5 text-slate-400">{option.count}</span>
          )}
        </button>
      ))}
    </div>
  )
}

function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${getStatusClass(
        status
      )}`}
    >
      {isInstalling(status) && (
        <LoaderCircle size={12} className="animate-spin" />
      )}
      {getStatusLabel(status)}
    </span>
  )
}

const inputClass =
  'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100'

// --------------------------------------------------
// Main component
// --------------------------------------------------

function SoftwareDeployment({
  pcs: suppliedPCs = [],
  loading: pcsLoading = false,
  onRefresh,
  authToken = '',
}) {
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

  // History filters
  const [histFilter, setHistFilter] = useState('all')
  const [histSearch, setHistSearch] = useState('')

  const historyLoadingRef = useRef(false)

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
        (item) => item.approved === undefined || Number(item.approved) === 1
      )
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
  }, [
    authToken,
    loadPackages,
    loadPendingPackages,
    loadRequests,
    loadPCList,
  ])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  useEffect(() => {
    if (Array.isArray(suppliedPCs) && suppliedPCs.length > 0) {
      setPCs(suppliedPCs)
    }
  }, [suppliedPCs])

  // Drop selected PC ids that no longer exist.
  useEffect(() => {
    if (pcs.length === 0) return

    const availableIds = new Set(pcs.map((pc) => String(pc.id)))

    setSelectedPCs((previous) => {
      const next = previous.filter((id) => availableIds.has(String(id)))
      return next.length === previous.length ? previous : next
    })
  }, [pcs])

  // Clear selected software if it was deleted.
  useEffect(() => {
    if (!selectedSoftware) return

    const exists = approvedPackages.some(
      (item) => String(item.id) === String(selectedSoftware)
    )

    if (!exists) setSelectedSoftware('')
  }, [approvedPackages, selectedSoftware])

  // --------------------------------------------------
  // Selected package
  // --------------------------------------------------

  const selectedSoftwarePackage = useMemo(() => {
    return approvedPackages.find(
      (item) => String(item.id) === String(selectedSoftware)
    ) || null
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
  // Live history refresh while installations are running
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
    isInProgress(item.status)
  )

  useEffect(() => {
    if (!authToken || !hasActiveInstallation) return

    const timer = window.setInterval(
      refreshHistorySafely,
      HISTORY_POLL_INTERVAL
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

    setForm((previous) => ({
      ...previous,
      installer: file,
      silent_args:
        previous.silent_args ||
        defaultSilentArgs(extension.toUpperCase()),
    }))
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

    const formData = new FormData()

    formData.append('software_name', form.software_name.trim())
    formData.append('version', form.version.trim())
    formData.append('description', form.description.trim())
    formData.append('install_command', form.install_command.trim())
    formData.append('silent_args', form.silent_args.trim())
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
          'Software uploaded successfully. Waiting for admin approval.'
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
  // Package actions: approve / reject / delete / edit
  // --------------------------------------------------

  const handleApprove = async (packageId) => {
    if (!window.confirm('Are you sure you want to approve this software?')) {
      return
    }

    setProcessingId(packageId)
    setError('')
    setSuccess('')

    try {
      const response = await fetch(
        `${SOFTWARE_API_URL}/packages/${packageId}/approve`,
        { method: 'PUT', headers: getAuthHeaders() }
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

  const handleReject = async (packageId) => {
    if (
      !window.confirm(
        'Are you sure you want to reject and delete this software package?'
      )
    ) {
      return
    }

    setProcessingId(packageId)
    setError('')
    setSuccess('')

    try {
      const response = await fetch(
        `${SOFTWARE_API_URL}/packages/${packageId}/reject`,
        { method: 'DELETE', headers: getAuthHeaders() }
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

  const handleDeletePackage = async (packageId) => {
    if (
      !window.confirm(
        'Are you sure you want to delete this approved software package?'
      )
    ) {
      return
    }

    setDeletingPackageId(packageId)
    setError('')
    setSuccess('')

    try {
      const response = await fetch(
        `${SOFTWARE_API_URL}/packages/${packageId}`,
        { method: 'DELETE', headers: getAuthHeaders() }
      )

      const data = await readResponse(response)

      setSuccess(data.message || 'Software package deleted successfully.')

      setApprovedPackages((previous) =>
        previous.filter((item) => String(item.id) !== String(packageId))
      )

      await loadPackages()
    } catch (err) {
      console.error('Delete software package error:', err)
      setError(err.message || 'Failed to delete software package.')
    } finally {
      setDeletingPackageId(null)
    }
  }

  const openEdit = (item) => {
    setEditing(item)

    setEditForm({
      software_name: item.software_name || '',
      version: item.version || '',
      description: item.description || '',
      install_command: item.install_command || '',
      silent_args: item.silent_args || '',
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
            install_command: editForm.install_command.trim(),
            silent_args: editForm.silent_args.trim(),
          }),
        }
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
    const pending = pendingPackages.map((item) => ({
      ...item,
      approved: 0,
    }))

    const approved = approvedPackages.map((item) => ({
      ...item,
      approved: 1,
    }))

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

  const filteredPCs = useMemo(() => {
    const search = pcSearch.toLowerCase().trim()

    if (!search) return pcs

    return pcs.filter((pc) => {
      return (
        getPCName(pc).toLowerCase().includes(search) ||
        String(pc.ip_address || '').toLowerCase().includes(search) ||
        String(pc.location || '').toLowerCase().includes(search)
      )
    })
  }, [pcs, pcSearch])

  const allVisibleSelected =
    filteredPCs.length > 0 &&
    filteredPCs.every((pc) => selectedPCs.includes(String(pc.id)))

  const togglePC = (pcId) => {
    const normalizedId = String(pcId)

    setSelectedPCs((previous) =>
      previous.includes(normalizedId)
        ? previous.filter((id) => id !== normalizedId)
        : [...previous, normalizedId]
    )
  }

  const toggleAllPCs = () => {
    const visibleIds = filteredPCs.map((pc) => String(pc.id))

    if (allVisibleSelected) {
      setSelectedPCs((previous) =>
        previous.filter((id) => !visibleIds.includes(id))
      )
    } else {
      setSelectedPCs((previous) => [...new Set([...previous, ...visibleIds])])
    }
  }

  // --------------------------------------------------
  // Deploy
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
      (item) => String(item.id) === String(selectedSoftware)
    )

    if (!selectedPackage) {
      setError('Selected software package was not found.')
      return
    }

    if (
      !window.confirm(
        `Send ${selectedPackage.software_name} to ${selectedPCs.length} selected PC(s)?`
      )
    ) {
      return
    }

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
          `Installation request submitted for ${selectedPCs.length} PC(s).`
      )

      setSelectedPCs([])

      await loadRequests()

      window.setTimeout(refreshHistorySafely, 1500)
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

    if (
      !window.confirm(
        'Are you sure you want to delete this installation history record?'
      )
    ) {
      return
    }

    setDeletingHistoryId(targetId)
    setError('')
    setSuccess('')

    try {
      const response = await fetch(
        `${SOFTWARE_API_URL}/requests/${targetId}`,
        { method: 'DELETE', headers: getAuthHeaders() }
      )

      const data = await readResponse(response)

      setSuccess(data.message || 'Installation history deleted successfully.')

      setRequests((previous) =>
        previous.filter(
          (item) => String(getTargetId(item)) !== String(targetId)
        )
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

  const onlinePCCount = pcs.filter(
    (pc) => String(pc.status || '').toLowerCase() === 'online'
  ).length

  const statusCounts = {
    pending: requests.filter((item) => isPending(item.status)).length,
    installing: requests.filter((item) => isInstalling(item.status)).length,
    success: requests.filter((item) => isSuccess(item.status)).length,
    failed: requests.filter((item) => isFailed(item.status)).length,
  }

  const liveInstallations = requests.filter((item) =>
    isInProgress(item.status)
  )

  const visibleHistory = useMemo(() => {
    const search = histSearch.toLowerCase().trim()

    return requests.filter((item) => {
      if (histFilter === 'pending' && !isPending(item.status)) return false
      if (histFilter === 'installing' && !isInstalling(item.status)) return false
      if (histFilter === 'success' && !isSuccess(item.status)) return false
      if (histFilter === 'failed' && !isFailed(item.status)) return false

      if (!search) return true

      return (
        String(item.software_name || '').toLowerCase().includes(search) ||
        String(item.pc_name || '').toLowerCase().includes(search) ||
        String(item.message || '').toLowerCase().includes(search)
      )
    })
  }, [requests, histFilter, histSearch])

  // --------------------------------------------------
  // Loading screen
  // --------------------------------------------------

  if (pageLoading) {
    return (
      <div className="flex min-h-[300px] items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-slate-500">
          <LoaderCircle className="h-5 w-5 animate-spin" />
          Loading software deployment...
        </div>
      </div>
    )
  }

  const sectionClass =
    'overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm'

  // --------------------------------------------------
  // UI
  // --------------------------------------------------

  return (
    <div className="space-y-6">
      {/* Page header */}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-800">
            Software Deployment
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Upload, approve and install software on laboratory computers.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={refreshing ? 'animate-spin' : ''}
            />
            Refresh
          </button>

          <button
            type="button"
            onClick={() => {
              setShowForm((previous) => !previous)
              setError('')
              setSuccess('')
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-600/25 hover:from-blue-700 hover:to-indigo-700"
          >
            {showForm ? <X size={16} /> : <Plus size={16} />}
            {showForm ? 'Close Form' : 'Add Software'}
          </button>
        </div>
      </div>

      {/* Messages */}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertCircle size={19} className="mt-0.5 shrink-0" />
          <span>{error}</span>

          <button
            type="button"
            onClick={() => setError('')}
            className="ml-auto"
            aria-label="Close error"
          >
            <X size={17} />
          </button>
        </div>
      )}

      {success && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
        >
          <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
          <span>{success}</span>

          <button
            type="button"
            onClick={() => setSuccess('')}
            className="ml-auto"
            aria-label="Close success message"
          >
            <X size={17} />
          </button>
        </div>
      )}

      {/* 1. Dashboard summary */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Software"
          value={allPackages.length}
          hint="All uploaded packages"
          icon={Boxes}
          tone="blue"
        />

        <StatCard
          label="Approved Packages"
          value={approvedPackages.length}
          hint="Ready to deploy"
          icon={ShieldCheck}
          tone="green"
        />

        <StatCard
          label="Pending Requests"
          value={pendingPackages.length}
          hint="Waiting for approval"
          icon={Clock3}
          tone="amber"
        />

        <StatCard
          label="Successful Installations"
          value={statusCounts.success}
          hint={`${requests.length} total records · ${onlinePCCount} PC(s) online`}
          icon={CheckCircle2}
          tone="violet"
        />
      </div>

      {/* 3. Upload software */}

      {showForm && (
        <section className={sectionClass}>
          <SectionHeader
            icon={Upload}
            step="3"
            title="Upload Software"
            subtitle="Uploaded software must be approved before installation."
          />

          <form onSubmit={handleUpload} className="space-y-5 p-6">
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Software Name *
                </label>

                <input
                  type="text"
                  name="software_name"
                  value={form.software_name}
                  onChange={handleFormChange}
                  placeholder="e.g. Mozilla Firefox ESR"
                  required
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Version *
                </label>

                <input
                  type="text"
                  name="version"
                  value={form.version}
                  onChange={handleFormChange}
                  placeholder="e.g. 140.5.0"
                  required
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Description
              </label>

              <textarea
                name="description"
                value={form.description}
                onChange={handleFormChange}
                rows={2}
                placeholder="Short description of this software..."
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Installation Command
                </label>

                <input
                  type="text"
                  name="install_command"
                  value={form.install_command}
                  onChange={handleFormChange}
                  placeholder='e.g. msiexec /i "{installer}"'
                  className={`${inputClass} font-mono`}
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Silent Installation Arguments
                </label>

                <input
                  type="text"
                  name="silent_args"
                  value={form.silent_args}
                  onChange={handleFormChange}
                  placeholder="e.g. /qn /norestart"
                  className={`${inputClass} font-mono`}
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Installer File *
              </label>

              <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-5 py-8 text-center transition hover:border-blue-400 hover:bg-blue-50/60">
                <FileUp size={30} className="mb-3 text-blue-600" />

                <span className="text-sm font-medium text-slate-700">
                  {form.installer
                    ? form.installer.name
                    : 'Choose an installer file'}
                </span>

                <span className="mt-1 text-xs text-slate-500">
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
                <div className="mt-2 flex items-center justify-between rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-700">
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
            </div>

            <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={closeUploadForm}
                className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={uploading}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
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

      {/* 2. Software packages */}

      <section className={sectionClass}>
        <SectionHeader
          icon={Package}
          step="2"
          title="Software Packages"
          subtitle="Click an approved package to select it for deployment."
          right={
            <div className="relative w-full sm:max-w-[240px]">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                type="text"
                value={pkgSearch}
                onChange={(event) => setPkgSearch(event.target.value)}
                placeholder="Search packages..."
                className={`${inputClass} !py-2 pl-9`}
              />
            </div>
          }
        />

        <div className="space-y-5 p-6">
          <FilterTabs
            value={pkgFilter}
            onChange={setPkgFilter}
            options={[
              { value: 'all', label: 'All', count: allPackages.length },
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

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="px-5 py-4 font-semibold">Software</th>
                  <th className="px-5 py-4 font-semibold">Version</th>
                  <th className="px-5 py-4 font-semibold">Installer</th>
                  <th className="px-5 py-4 font-semibold">Status</th>
                  <th className="px-5 py-4 text-right font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {visiblePackages.map((item) => {
                  const approved = Number(item.approved) === 1
                  const busy = processingId === item.id
                  const deleting = deletingPackageId === item.id
                  const isSelected =
                    approved &&
                    String(selectedSoftware) === String(item.id)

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
                      className={`transition ${
                        approved
                          ? 'cursor-pointer'
                          : 'cursor-default'
                      } ${
                        isSelected
                          ? 'bg-blue-50 ring-1 ring-inset ring-blue-400'
                          : approved
                            ? 'hover:bg-blue-50/50'
                            : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                              isSelected
                                ? 'bg-blue-600 text-white'
                                : approved
                                  ? 'bg-blue-50 text-blue-600'
                                  : 'bg-amber-50 text-amber-600'
                            }`}
                          >
                            <Package size={19} />
                          </div>

                          <div className="min-w-0">
                            <p className="font-semibold text-slate-800">
                              {item.software_name || '—'}
                            </p>

                            <p className="mt-1 max-w-xs truncate text-xs text-slate-400">
                              {item.description || 'No description available'}
                            </p>

                            {isSelected && (
                              <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-blue-700">
                                <CheckCircle2 size={12} />
                                Selected for deployment
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                        {item.version || '—'}
                      </td>

                      <td className="px-5 py-4">
                        <div className="max-w-[250px]">
                          <p className="truncate text-xs text-slate-600">
                            {displayFilename(item.installer_filename) ||
                              'Installer file'}
                          </p>

                          <span className="mt-1 inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                            {getInstallerType(item.installer_filename)}
                          </span>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
                            approved
                              ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                              : 'bg-amber-50 text-amber-700 ring-amber-200'
                          }`}
                        >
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
                                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                              >
                                {busy ? (
                                  <LoaderCircle
                                    size={14}
                                    className="animate-spin"
                                  />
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
                                className="inline-flex items-center gap-1.5 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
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
                            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                          >
                            <Pencil size={14} />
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
                              className="inline-flex items-center gap-1.5 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                            >
                              {deleting ? (
                                <LoaderCircle
                                  size={14}
                                  className="animate-spin"
                                />
                              ) : (
                                <Trash2 size={14} />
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
                    <td
                      colSpan={5}
                      className="px-5 py-12 text-center"
                    >
                      <Package
                        size={32}
                        className="mx-auto mb-3 text-slate-300"
                      />

                      <p className="font-medium text-slate-600">
                        No software packages found
                      </p>

                      <p className="mt-1 text-sm text-slate-400">
                        Use Add Software to upload an installer.
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <p className="text-xs text-slate-400">
              Showing {visiblePackages.length} of {allPackages.length} software
              packages.
            </p>

            <p className="text-xs text-blue-600">
              <span className="font-semibold">Tip:</span> Click an approved
              package row to select it.
            </p>
          </div>
        </div>
      </section>

      {/* 4. Deploy software */}

      <section className={sectionClass}>
        <SectionHeader
          icon={Rocket}
          step="4"
          title="Deploy Software"
          subtitle="Select an approved package from the Software Packages table, choose computers, then start installation."
        />

        <div className="space-y-6 p-6">
          {/* Selected software display */}

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Selected Software
            </label>

            {selectedSoftwarePackage ? (
              <div className="flex flex-col justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/70 p-4 sm:flex-row sm:items-center">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
                    <Package size={21} />
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-semibold text-slate-800">
                        {selectedSoftwarePackage.software_name}
                      </p>

                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        <CheckCircle2 size={11} />
                        Approved
                      </span>
                    </div>

                    <p className="mt-1 text-xs text-slate-500">
                      Version {selectedSoftwarePackage.version || '—'}
                      {' · '}
                      {getInstallerType(
                        selectedSoftwarePackage.installer_filename
                      )}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={clearSoftwareSelection}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-blue-200 bg-white px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
                >
                  <X size={14} />
                  Clear Selection
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-slate-500">
                  <Package size={21} />
                </div>

                <div>
                  <p className="text-sm font-medium text-slate-700">
                    No software selected
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    Select an approved software package from the table above.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Target computers */}

          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-medium text-slate-700">
                Target Computers
              </p>

              <p className="mt-1 text-xs text-slate-500">
                {selectedPCs.length} of {pcs.length} computer(s) selected
              </p>
            </div>

            <div className="relative w-full sm:max-w-xs">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                type="text"
                value={pcSearch}
                onChange={(event) => setPCSearch(event.target.value)}
                placeholder="Search PC name, IP or location..."
                className={`${inputClass} !py-2 pl-9`}
              />
            </div>
          </div>

          {pcsLoading ? (
            <div className="py-8 text-center text-sm text-slate-500">
              Loading computers...
            </div>
          ) : pcs.length === 0 ? (
            <div className="rounded-2xl bg-slate-50 px-5 py-10 text-center">
              <Monitor size={30} className="mx-auto mb-2 text-slate-300" />

              <p className="text-sm font-medium text-slate-600">
                No computers found
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[650px] text-left text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="w-12 px-4 py-3">
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={toggleAllPCs}
                        aria-label="Select all visible PCs"
                        className="h-4 w-4 rounded border-slate-300"
                      />
                    </th>

                    <th className="px-4 py-3 font-semibold">PC Name</th>
                    <th className="px-4 py-3 font-semibold">IP Address</th>
                    <th className="px-4 py-3 font-semibold">Location</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {filteredPCs.map((pc) => {
                    const isSelected = selectedPCs.includes(String(pc.id))
                    const status = String(pc.status || 'unknown').toLowerCase()

                    return (
                      <tr
                        key={pc.id}
                        onClick={() => togglePC(pc.id)}
                        className={`cursor-pointer ${
                          isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => togglePC(pc.id)}
                            onClick={(event) => event.stopPropagation()}
                            aria-label={`Select ${getPCName(pc)}`}
                            className="h-4 w-4 rounded border-slate-300"
                          />
                        </td>

                        <td className="px-4 py-3 font-medium text-slate-800">
                          {getPCName(pc)}
                        </td>

                        <td className="px-4 py-3 text-slate-500">
                          {pc.ip_address || '—'}
                        </td>

                        <td className="px-4 py-3 text-slate-500">
                          {pc.location || '—'}
                        </td>

                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
                              status === 'online'
                                ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                                : status === 'offline'
                                  ? 'bg-red-50 text-red-700 ring-red-200'
                                  : 'bg-slate-100 text-slate-600 ring-slate-200'
                            }`}
                          >
                            {status.charAt(0).toUpperCase() + status.slice(1)}
                          </span>
                        </td>
                      </tr>
                    )
                  })}

                  {filteredPCs.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-8 text-center text-sm text-slate-400"
                      >
                        No matching computers found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* Deploy button */}

          <div className="flex flex-col justify-between gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center">
            <p className="text-sm text-slate-500">
              Ready to send to <strong>{selectedPCs.length}</strong> PC(s)
            </p>

            <button
              type="button"
              onClick={handleDeploy}
              disabled={
                deploying ||
                !selectedSoftwarePackage ||
                selectedPCs.length === 0
              }
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-md shadow-blue-600/25 hover:from-blue-700 hover:to-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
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

      {/* 5. Installation status */}

      <section className={sectionClass}>
        <SectionHeader
          icon={Activity}
          step="5"
          title="Installation Status"
          subtitle="Live progress of the current deployment."
          right={
            liveInstallations.length > 0 ? (
              <span className="inline-flex w-fit items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 ring-1 ring-inset ring-blue-200">
                <LoaderCircle size={13} className="animate-spin" />
                {liveInstallations.length} running
              </span>
            ) : null
          }
        />

        <div className="space-y-5 p-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              {
                label: 'Pending',
                value: statusCounts.pending,
                style: 'bg-amber-50 text-amber-700 ring-amber-200',
              },
              {
                label: 'Installing',
                value: statusCounts.installing,
                style: 'bg-blue-50 text-blue-700 ring-blue-200',
              },
              {
                label: 'Success',
                value: statusCounts.success,
                style: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
              },
              {
                label: 'Failed',
                value: statusCounts.failed,
                style: 'bg-red-50 text-red-700 ring-red-200',
              },
            ].map((tile) => (
              <div
                key={tile.label}
                className={`rounded-xl px-4 py-3 ring-1 ring-inset ${tile.style}`}
              >
                <p className="text-xs font-semibold">{tile.label}</p>
                <p className="mt-1 text-2xl font-bold">{tile.value}</p>
              </div>
            ))}
          </div>

          {liveInstallations.length === 0 ? (
            <div className="rounded-2xl bg-slate-50 px-5 py-8 text-center">
              <Activity size={28} className="mx-auto mb-2 text-slate-300" />

              <p className="text-sm font-medium text-slate-600">
                No installations are running
              </p>

              <p className="mt-1 text-xs text-slate-400">
                Running installations appear here with live updates.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {liveInstallations.map((item, index) => (
                <div
                  key={getTargetId(item) || `${item.request_id}-${index}`}
                  className="flex flex-col gap-3 rounded-xl border border-blue-100 bg-blue-50/40 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-800">
                      {item.software_name}{' '}
                      <span className="font-normal text-slate-400">
                        v{item.version || '—'}
                      </span>
                    </p>

                    <p className="mt-0.5 text-sm text-slate-600">
                      {item.pc_name || item.pc_id}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      {item.message || '—'}
                    </p>
                  </div>

                  <div className="shrink-0 sm:text-right">
                    <StatusBadge status={item.status} />

                    <p className="mt-2 text-xs text-slate-400">
                      Started: {formatDate(item.started_at || item.requested_at)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 6. Installation history */}

      <section className={sectionClass}>
        <SectionHeader
          icon={HistoryIcon}
          step="6"
          title="Installation History"
          subtitle="Previous deployment records, results and error messages."
          right={
            <div className="relative w-full sm:max-w-[240px]">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                type="text"
                value={histSearch}
                onChange={(event) => setHistSearch(event.target.value)}
                placeholder="Search history..."
                className={`${inputClass} !py-2 pl-9`}
              />
            </div>
          }
        />

        <div className="space-y-5 p-6">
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

          {visibleHistory.length === 0 ? (
            <div className="rounded-2xl bg-slate-50 px-5 py-12 text-center">
              <HistoryIcon size={32} className="mx-auto mb-3 text-slate-300" />

              <p className="font-medium text-slate-600">
                No installation history
              </p>

              <p className="mt-1 text-sm text-slate-400">
                Records appear here after deployment requests.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[1000px] text-left text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Software</th>
                    <th className="px-5 py-3 font-semibold">Target PC</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold">Message</th>
                    <th className="px-5 py-3 font-semibold">Requested</th>
                    <th className="px-5 py-3 font-semibold">Completed</th>
                    <th className="px-5 py-3 text-right font-semibold">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {visibleHistory.map((item, index) => {
                    const targetId = getTargetId(item)
                    const running = isInProgress(item.status)
                    const deletingThis =
                      deletingHistoryId !== null &&
                      String(deletingHistoryId) === String(targetId)

                    return (
                      <tr
                        key={
                          targetId ||
                          `${item.request_id}-${item.pc_id}-${index}`
                        }
                        className="hover:bg-slate-50"
                      >
                        <td className="px-5 py-4">
                          <div className="font-medium text-slate-800">
                            {item.software_name || '—'}
                          </div>

                          <div className="mt-1 text-xs text-slate-400">
                            Version {item.version || '—'}
                          </div>
                        </td>

                        <td className="px-5 py-4 text-slate-600">
                          {item.pc_name || item.pc_id || '—'}
                        </td>

                        <td className="px-5 py-4">
                          <StatusBadge status={item.status} />
                        </td>

                        <td
                          className={`max-w-[300px] break-words px-5 py-4 text-xs ${
                            isFailed(item.status)
                              ? 'text-red-600'
                              : 'text-slate-500'
                          }`}
                        >
                          {item.message || '—'}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-500">
                          {formatDate(item.requested_at)}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-500">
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
                            className="inline-flex items-center gap-1.5 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {deletingThis ? (
                              <LoaderCircle size={14} className="animate-spin" />
                            ) : (
                              <Trash2 size={14} />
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
        </div>
      </section>

      {/* Edit modal */}

      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Edit software package"
        >
          <form
            onSubmit={handleSaveEdit}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <h3 className="flex items-center gap-2 text-lg font-semibold text-slate-800">
                <Pencil size={18} className="text-blue-600" />
                Edit Software
              </h3>

              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="Close edit dialog"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4 p-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Software Name *
                  </label>

                  <input
                    type="text"
                    name="software_name"
                    value={editForm.software_name}
                    onChange={handleEditChange}
                    required
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Version *
                  </label>

                  <input
                    type="text"
                    name="version"
                    value={editForm.version}
                    onChange={handleEditChange}
                    required
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Description
                </label>

                <textarea
                  name="description"
                  value={editForm.description}
                  onChange={handleEditChange}
                  rows={2}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Installation Command
                </label>

                <input
                  type="text"
                  name="install_command"
                  value={editForm.install_command}
                  onChange={handleEditChange}
                  className={`${inputClass} font-mono`}
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Silent Installation Arguments
                </label>

                <input
                  type="text"
                  name="silent_args"
                  value={editForm.silent_args}
                  onChange={handleEditChange}
                  className={`${inputClass} font-mono`}
                />
              </div>

              <p className="text-xs text-slate-400">
                The installer file cannot be changed. Upload a new package
                if you need a different file.
              </p>
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-100 px-6 py-4">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={savingEdit}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {savingEdit && (
                  <LoaderCircle size={16} className="animate-spin" />
                )}
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export default SoftwareDeployment