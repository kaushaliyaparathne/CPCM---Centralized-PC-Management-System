
import { useEffect, useRef, useState } from 'react'

import {
  Server,
  RefreshCw,
  Database,
  Download,
  Upload,
  CheckCircle2,
  XCircle,
  Clock,
  Save,
  Activity,
  ShieldCheck,
  AlertTriangle,
  LoaderCircle,
  Monitor,
  Info,
  Wifi,
  RotateCw,
  Globe,
  Layers,
  Code,
  Table,
  Timer,
  ToggleRight,
} from 'lucide-react'

// ==================================================
// CONFIGURATION
// ==================================================

const DEFAULT_API_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5000'

const SETTINGS_KEY = 'cpcm-system-settings'
const MAX_BACKUP_SIZE = 200 * 1024 * 1024
const CONNECTION_CHECK_INTERVAL = 5000

const DEFAULT_SETTINGS = {
  apiUrl: DEFAULT_API_URL,
  refreshInterval: 30,
  autoRefresh: true,
  confirmActions: true,
}

// ==================================================
// COMMON DESIGN
// ==================================================

const commonCard =
  'rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800'

const brandIconBox =
  'bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400'

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:focus:ring-blue-500/20'

const primaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:focus:ring-offset-slate-800'

const secondaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'

// ==================================================
// STAT CARD STYLES
// ==================================================

const statStyles = {
  blue: {
    card: 'border-blue-100 bg-blue-50 dark:border-blue-500/20 dark:bg-blue-500/10',
    icon: 'bg-white text-blue-600 dark:bg-blue-500/20 dark:text-blue-300',
    text: 'text-blue-700 dark:text-blue-300',
  },
  green: {
    card: 'border-emerald-100 bg-emerald-50 dark:border-emerald-500/20 dark:bg-emerald-500/10',
    icon: 'bg-white text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300',
    text: 'text-emerald-700 dark:text-emerald-300',
  },
  amber: {
    card: 'border-amber-100 bg-amber-50 dark:border-amber-500/20 dark:bg-amber-500/10',
    icon: 'bg-white text-amber-600 dark:bg-amber-500/20 dark:text-amber-300',
    text: 'text-amber-700 dark:text-amber-300',
  },
  red: {
    card: 'border-rose-100 bg-rose-50 dark:border-rose-500/20 dark:bg-rose-500/10',
    icon: 'bg-white text-rose-600 dark:bg-rose-500/20 dark:text-rose-300',
    text: 'text-rose-700 dark:text-rose-300',
  },
  violet: {
    card: 'border-violet-100 bg-violet-50 dark:border-violet-500/20 dark:bg-violet-500/10',
    icon: 'bg-white text-violet-600 dark:bg-violet-500/20 dark:text-violet-300',
    text: 'text-violet-700 dark:text-violet-300',
  },
}

const iconBoxStyles = {
  blue: brandIconBox,
  green:
    'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400',
  amber:
    'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400',
  violet:
    'bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-400',
  slate:
    'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
}

// ==================================================
// SETTINGS HELPERS
// ==================================================

function readSettings() {
  try {
    const stored = localStorage.getItem(SETTINGS_KEY)

    if (!stored) return DEFAULT_SETTINGS

    return {
      ...DEFAULT_SETTINGS,
      ...JSON.parse(stored),
    }
  } catch {
    return DEFAULT_SETTINGS
  }
}

function getDateFilename() {
  const now = new Date()

  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')

  return `cpcm-backup-${year}-${month}-${day}.sql`
}

function getDownloadFilename(response) {
  const disposition = response.headers.get('content-disposition')

  if (disposition) {
    const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i)

    if (utf8Match?.[1]) {
      try {
        return decodeURIComponent(utf8Match[1])
      } catch {
        // Use normal filename below.
      }
    }

    const normalMatch = disposition.match(/filename="?([^";]+)"?/i)

    if (normalMatch?.[1]) {
      return normalMatch[1]
    }
  }

  return getDateFilename()
}

// ==================================================
// REUSABLE COMPONENTS
// ==================================================

function SectionHeader({
  icon: Icon,
  title,
  description,
  color = 'blue',
}) {
  return (
    <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-5 sm:px-6 dark:border-slate-700">
      <div
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${iconBoxStyles[color]}`}
      >
        <Icon size={22} strokeWidth={1.9} />
      </div>

      <div>
        <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
          {title}
        </h2>

        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {description}
        </p>
      </div>
    </div>
  )
}

function StatusBadge({ status }) {
  const styles = {
    connected:
      'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400',
    failed:
      'border border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400',
    checking:
      'border border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-300',
    idle:
      'border border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-400',
  }

  const labels = {
    connected: 'Connected',
    failed: 'Disconnected',
    checking: 'Checking...',
    idle: 'Not Checked',
  }

  const icons = {
    connected: CheckCircle2,
    failed: XCircle,
    checking: LoaderCircle,
    idle: Clock,
  }

  const Icon = icons[status] || Clock

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${
        styles[status] || styles.idle
      }`}
    >
      <Icon
        size={13}
        className={status === 'checking' ? 'animate-spin' : ''}
      />

      {labels[status] || labels.idle}
    </span>
  )
}

function StatusCard({ title, value, note, icon: Icon, color }) {
  const styles = statStyles[color] || statStyles.blue

  return (
    <article className={`rounded-xl border p-5 ${styles.card}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`text-sm font-medium ${styles.text}`}>
            {title}
          </p>

          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {value}
          </p>
        </div>

        <span
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${styles.icon}`}
        >
          <Icon size={22} strokeWidth={1.9} />
        </span>
      </div>

      <p className="mt-4 text-xs text-slate-600 dark:text-slate-400">
        {note}
      </p>
    </article>
  )
}

function InfoRow({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <span className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
        <Icon size={16} />
        {label}
      </span>

      <span className="text-right text-sm font-medium text-slate-800 dark:text-slate-200">
        {value}
      </span>
    </div>
  )
}

function SystemInfoCard({
  icon: Icon,
  label,
  value,
  detail,
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:bg-blue-50/50 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700/40">
      <div className="flex items-center gap-3">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${brandIconBox}`}
        >
          <Icon size={20} strokeWidth={1.8} />
        </div>

        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {label}
          </p>

          <p className="mt-1 truncate text-sm font-semibold text-slate-800 dark:text-slate-200">
            {value}
          </p>

          {detail && (
            <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
              {detail}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

// ==================================================
// MAIN SETTINGS PAGE
// ==================================================

function SettingsPage({ onRefresh, authToken }) {
  const [settings, setSettings] = useState(readSettings)

  const [connectionStatus, setConnectionStatus] = useState('checking')
  const [connectionMessage, setConnectionMessage] = useState('Checking backend connection...')

  const [meshStatus, setMeshStatus] = useState(
    authToken ? 'checking' : 'idle',
  )
  const [meshMessage, setMeshMessage] = useState(
    authToken
      ? 'Checking MeshCentral connection...'
      : 'Please log in to check MeshCentral.',
  )

  const [saving, setSaving] = useState(false)
  const [meshLoading, setMeshLoading] = useState(false)
  const [syncLoading, setSyncLoading] = useState(false)

  const [backupLoading, setBackupLoading] = useState(false)
  const [restoreLoading, setRestoreLoading] = useState(false)

  const [message, setMessage] = useState(null)

  const [backendMonitoring, setBackendMonitoring] = useState(true)
  const [meshMonitoring, setMeshMonitoring] = useState(true)

  const backendCheckRef = useRef(false)
  const meshCheckRef = useRef(false)

  const onRefreshRef = useRef(onRefresh)

  useEffect(() => {
    onRefreshRef.current = onRefresh
  }, [onRefresh])

  // ==================================================
  // API HELPERS
  // ==================================================

  const getApiUrl = () =>
    String(settings.apiUrl || DEFAULT_API_URL)
      .trim()
      .replace(/\/+$/, '')

  const getAuthHeaders = () => {
    if (!authToken) {
      throw new Error(
        'Authentication token is missing. Please log in again.',
      )
    }

    return {
      Authorization: `Bearer ${authToken}`,
      Accept: 'application/json',
    }
  }

  const showMessage = (type, text) => {
    setMessage({ type, text })
  }

  const updateSetting = (key, value) => {
    setSettings((current) => ({
      ...current,
      [key]: value,
    }))
  }

  // ==================================================
  // AUTOMATIC PC INVENTORY REFRESH
  // ==================================================

  useEffect(() => {
    if (!settings.autoRefresh) return undefined

    const interval = Number(settings.refreshInterval)

    if (!Number.isInteger(interval) || interval < 5) {
      return undefined
    }

    const timer = window.setInterval(() => {
      if (typeof onRefreshRef.current === 'function') {
        Promise.resolve(onRefreshRef.current()).catch((error) => {
          console.error(
            'Automatic inventory refresh error:',
            error,
          )
        })
      }
    }, interval * 1000)

    return () => window.clearInterval(timer)
  }, [settings.autoRefresh, settings.refreshInterval])

  // ==================================================
  // SAVE SETTINGS
  // ==================================================

  const handleSave = (event) => {
    event.preventDefault()
    setMessage(null)

    const url = getApiUrl()
    const interval = Number(settings.refreshInterval)

    if (!/^https?:\/\/.+/i.test(url)) {
      showMessage('error', 'Please enter a valid backend URL.')
      return
    }

    if (
      !Number.isInteger(interval) ||
      interval < 5 ||
      interval > 3600
    ) {
      showMessage(
        'error',
        'Refresh interval must be between 5 and 3600 seconds.',
      )
      return
    }

    setSaving(true)

    try {
      const nextSettings = {
        ...settings,
        apiUrl: url,
        refreshInterval: interval,
      }

      localStorage.setItem(
        SETTINGS_KEY,
        JSON.stringify(nextSettings),
      )

      setSettings(nextSettings)

      showMessage('success', 'Settings saved successfully.')
    } catch (error) {
      console.error('Settings save error:', error)

      showMessage('error', 'Unable to save settings.')
    } finally {
      setSaving(false)
    }
  }

  // ==================================================
  // BACKEND CONNECTION CHECK
  // ==================================================

  const runBackendCheck = async (silent = false) => {
    if (backendCheckRef.current) return

    backendCheckRef.current = true

    if (!silent) {
      setConnectionStatus('checking')
      setConnectionMessage('Checking backend connection...')
    }

    try {
      const response = await fetch(`${getApiUrl()}/`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(8000),
        cache: 'no-store',
      })

      if (!response.ok) {
        throw new Error(
          `Server responded with HTTP ${response.status}.`,
        )
      }

      setConnectionStatus('connected')
      setConnectionMessage(
        'Backend is connected and responding successfully.',
      )
    } catch (error) {
      console.error('Backend connection check failed:', error)

      setConnectionStatus('failed')

      setConnectionMessage(
        error.name === 'TimeoutError'
          ? 'Backend connection timed out.'
          : 'Backend is disconnected. Retrying automatically.',
      )
    } finally {
      backendCheckRef.current = false
    }
  }

  const testConnection = async () => {
    setBackendMonitoring(true)
    await runBackendCheck(false)
  }

  // ==================================================
  // AUTOMATIC BACKEND MONITORING
  // ==================================================

  useEffect(() => {
    if (!backendMonitoring) return undefined

    runBackendCheck(true)

    const timer = window.setInterval(() => {
      runBackendCheck(true)
    }, CONNECTION_CHECK_INTERVAL)

    return () => window.clearInterval(timer)
  }, [backendMonitoring, settings.apiUrl])

  // ==================================================
  // MANUAL PC INVENTORY REFRESH
  // ==================================================

  const handleRefresh = async () => {
    if (typeof onRefresh !== 'function') {
      showMessage(
        'error',
        'PC refresh function is not connected in App.jsx.',
      )
      return
    }

    try {
      await onRefresh()

      showMessage(
        'success',
        'PC inventory refreshed successfully.',
      )
    } catch (error) {
      console.error('Inventory refresh error:', error)

      showMessage('error', 'Unable to refresh PC inventory.')
    }
  }

  // ==================================================
  // MESHCENTRAL CONNECTION CHECK
  // ==================================================

  const runMeshCentralCheck = async (silent = false) => {
    if (meshCheckRef.current) return

    if (!authToken) {
      setMeshStatus('idle')
      setMeshMessage('Please log in to check MeshCentral.')
      return
    }

    meshCheckRef.current = true

    if (!silent) {
      setMeshLoading(true)
      setMeshStatus('checking')
      setMeshMessage('Checking MeshCentral connection...')
    }

    try {
      const response = await fetch(
        `${getApiUrl()}/api/meshcentral/status`,
        {
          method: 'GET',
          headers: getAuthHeaders(),
          signal: AbortSignal.timeout(15000),
          cache: 'no-store',
        },
      )

      const data = await response.json().catch(() => ({}))

      if (!response.ok || data.connected !== true) {
        throw new Error(
          data.message || `MeshCentral responded with HTTP ${response.status}.`,
        )
      }

      setMeshStatus('connected')
      setMeshMessage(
        'MeshCentral is connected and responding successfully.',
      )
    } catch (error) {
      console.error(
        'MeshCentral connection check failed:',
        error,
      )

      setMeshStatus('failed')

      setMeshMessage(
        error.name === 'TimeoutError'
          ? 'MeshCentral connection timed out. Retrying automatically.'
          : error.message ||
            'MeshCentral is disconnected. Retrying automatically.',
      )
    } finally {
      meshCheckRef.current = false

      if (!silent) {
        setMeshLoading(false)
      }
    }
  }

  const checkMeshCentral = async () => {
    setMeshMonitoring(true)
    await runMeshCentralCheck(false)
  }

  // ==================================================
  // AUTOMATIC MESHCENTRAL MONITORING
  // ==================================================

  useEffect(() => {
    if (!meshMonitoring || !authToken) return undefined

    runMeshCentralCheck(true)

    const timer = window.setInterval(() => {
      runMeshCentralCheck(true)
    }, CONNECTION_CHECK_INTERVAL)

    return () => window.clearInterval(timer)
  }, [meshMonitoring, settings.apiUrl, authToken])

  // ==================================================
  // SYNCHRONIZE MESHCENTRAL DEVICES
  // ==================================================

  // ==================================================
// SYNCHRONIZE MESHCENTRAL DEVICES
// POST /api/pcs/sync-meshcentral
// ==================================================

const handleMeshSync = async () => {
  if (syncLoading || meshLoading) return

  if (!authToken) {
    showMessage(
      'error',
      'Authentication token is missing. Please log in again.',
    )
    return
  }

  setSyncLoading(true)
  setMessage(null)

  try {
    const response = await fetch(
      `${getApiUrl()}/api/pcs/sync-meshcentral`,
      {
        method: 'POST',
        headers: getAuthHeaders(),
        signal: AbortSignal.timeout(120000),
        cache: 'no-store',
      },
    )

    const data = await response.json().catch(() => ({}))

    // Handle failed or busy synchronization.
    if (
      !response.ok ||
      data.success !== true ||
      data.busy === true
    ) {
      throw new Error(
        data.message ||
          `Synchronization failed (HTTP ${response.status}).`,
      )
    }

    // Calculate synchronized device count.
    const total = Number(data.total ?? 0)

    const added = Number(data.added ?? 0)
    const updated = Number(data.updated ?? 0)

    const synced = added + updated

    const failed = Number(data.failed ?? 0)
    const skipped = Number(data.skipped ?? 0)

    // Update MeshCentral status.
    setMeshStatus('connected')

    setMeshMessage(
      `Synchronization completed. Total: ${total}, Added: ${added}, Updated: ${updated}, Synced: ${synced}.`,
    )

    showMessage(
      'success',
      `MeshCentral synchronization completed. Total: ${total}, Added: ${added}, Updated: ${updated}, Synced: ${synced}.`,
    )

    // Refresh PC inventory after successful synchronization.
    if (typeof onRefreshRef.current === 'function') {
      try {
        await onRefreshRef.current()
      } catch (refreshError) {
        console.error(
          'PC Inventory refresh failed:',
          refreshError,
        )

        showMessage(
          'error',
          `Synchronization completed (${synced}/${total}), but PC Inventory refresh failed.`,
        )
      }
    }

    // Log summary for debugging.
    console.log('MeshCentral synchronization completed:', {
      total,
      added,
      updated,
      synced,
      failed,
      skipped,
    })

  } catch (error) {
    console.error(
      'MeshCentral synchronization error:',
      error,
    )

    const errorMessage =
      error.name === 'TimeoutError' ||
      error.name === 'AbortError'
        ? 'Synchronization timed out. Please check the backend terminal.'
        : error.message ||
          'Unable to synchronize devices.'

    showMessage('error', errorMessage)

    setMeshMessage(errorMessage)

  } finally {
    setSyncLoading(false)
  }
}

  // ==================================================
  // DOWNLOAD DATABASE BACKUP
  // GET /api/settings/backup
  // ==================================================

  const handleBackup = async () => {
    if (backupLoading || restoreLoading) return

    setBackupLoading(true)
    setMessage(null)

    try {
      const headers = getAuthHeaders()

      const response = await fetch(
        `${getApiUrl()}/api/settings/backup`,
        {
          method: 'GET',
          headers: {
            ...headers,
            Accept: 'application/sql, application/octet-stream, */*',
          },
          signal: AbortSignal.timeout(120000),
        },
      )

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))

        throw new Error(
          errorData.message ||
            `Backup failed (HTTP ${response.status}).`,
        )
      }

      const blob = await response.blob()

      if (!blob.size) {
        throw new Error('The backup file is empty.')
      }

      const downloadUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')

      link.href = downloadUrl
      link.download = getDownloadFilename(response)

      document.body.appendChild(link)
      link.click()
      link.remove()

      window.setTimeout(() => {
        URL.revokeObjectURL(downloadUrl)
      }, 2000)

      showMessage(
        'success',
        `Database backup downloaded successfully. File: ${link.download}`,
      )
    } catch (error) {
      console.error('Database backup error:', error)

      showMessage(
        'error',
        error.name === 'TimeoutError'
          ? 'Database backup timed out. Check the backend terminal.'
          : error.message || 'Unable to create database backup.',
      )
    } finally {
      setBackupLoading(false)
    }
  }

  // ==================================================
  // RESTORE DATABASE
  // POST /api/settings/restore
  // ==================================================

  const handleRestore = async (event) => {
    const file = event.target.files?.[0]

    event.target.value = ''

    if (!file) return

    if (!/\.sql$/i.test(file.name)) {
      showMessage(
        'error',
        'Please select a valid .sql backup file.',
      )
      return
    }

    if (file.size === 0) {
      showMessage('error', 'The selected backup file is empty.')
      return
    }

    if (file.size > MAX_BACKUP_SIZE) {
      showMessage(
        'error',
        'Backup file is too large. Maximum allowed size is 200 MB.',
      )
      return
    }

    if (!authToken) {
      showMessage(
        'error',
        'Authentication token is missing. Please log in again.',
      )
      return
    }

    const confirmed = window.confirm(
      `Restore database from "${file.name}"?\n\n` +
        'Existing database records may be overwritten.\n\n' +
        'CPCM will create an automatic safety backup before restoration.\n\n' +
        'Only continue with a trusted SQL backup file.\n\n' +
        'Do you want to continue?',
    )

    if (!confirmed) return

    setRestoreLoading(true)
    setMessage(null)

    try {
      const formData = new FormData()

      formData.append('backup', file)

      const response = await fetch(
        `${getApiUrl()}/api/settings/restore`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${authToken}`,
            Accept: 'application/json',
          },
          body: formData,
          signal: AbortSignal.timeout(600000),
        },
      )

      const data = await response.json().catch(() => ({}))

      if (!response.ok || data.success !== true) {
        throw new Error(
          data.message ||
            data.error ||
            `Restore failed (HTTP ${response.status}).`,
        )
      }

      showMessage(
        'success',
        data.safetyBackup
          ? `${data.message} Safety backup: ${data.safetyBackup}`
          : data.message ||
              'Database restore completed successfully.',
      )

      if (typeof onRefreshRef.current === 'function') {
        try {
          await onRefreshRef.current()
        } catch (refreshError) {
          console.error(
            'PC inventory refresh after restore failed:',
            refreshError,
          )
        }
      }
    } catch (error) {
      console.error('Database restore error:', error)

      showMessage(
        'error',
        error.name === 'TimeoutError'
          ? 'Database restore timed out. Check the backend terminal and database before retrying.'
          : error.message || 'Unable to restore database.',
      )
    } finally {
      setRestoreLoading(false)
    }
  }

  // ==================================================
  // PAGE DISPLAY VALUES
  // ==================================================

  const intervalLabel =
    settings.refreshInterval >= 60
      ? `${settings.refreshInterval / 60} min`
      : `${settings.refreshInterval} sec`

  const backendValue = {
    connected: 'Connected',
    failed: 'Disconnected',
    checking: 'Checking...',
    idle: 'Not Checked',
  }[connectionStatus]

  const meshValue = {
    connected: 'Connected',
    failed: 'Disconnected',
    checking: 'Checking...',
    idle: 'Not Checked',
  }[meshStatus]

  // ==================================================
  // PAGE UI
  // ==================================================

  return (
    <main className="min-w-0 space-y-6 bg-slate-50 p-4 text-slate-800 sm:p-6 lg:p-7 dark:bg-slate-900 dark:text-slate-200">

      {/* PAGE HEADER */}

      <section className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Settings
          </h1>

          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Configure and maintain your CPCM management system.
          </p>
        </div>

        <button
          type="submit"
          form="settings-form"
          disabled={saving}
          className={`${primaryButtonClass} shrink-0`}
        >
          {saving ? (
            <LoaderCircle size={17} className="animate-spin" />
          ) : (
            <Save size={17} />
          )}

          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </section>

      {/* SUCCESS / ERROR MESSAGE */}

      {message && (
        <div
          role={message.type === 'error' ? 'alert' : 'status'}
          className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${
            message.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300'
              : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
          }`}
        >
          {message.type === 'error' ? (
            <AlertTriangle size={19} className="mt-0.5 shrink-0" />
          ) : (
            <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
          )}

          <p className="flex-1 font-medium">
            {message.text}
          </p>

          <button
            type="button"
            onClick={() => setMessage(null)}
            className={`rounded p-1 ${
              message.type === 'error'
                ? 'hover:bg-rose-100 dark:hover:bg-rose-500/20'
                : 'hover:bg-emerald-100 dark:hover:bg-emerald-500/20'
            }`}
            aria-label="Dismiss message"
          >
            <XCircle size={17} />
          </button>
        </div>
      )}

      {/* SYSTEM STATUS CARDS */}

      <section
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        aria-label="System status"
      >
        <StatusCard
          title="Backend"
          value={backendValue}
          note={settings.apiUrl}
          icon={Server}
          color={
            connectionStatus === 'connected'
              ? 'green'
              : connectionStatus === 'failed'
                ? 'red'
                : 'blue'
          }
        />

        <StatusCard
          title="MeshCentral"
          value={meshValue}
          note="Device group: CPCM-Lab-PCs"
          icon={Wifi}
          color={
            meshStatus === 'connected'
              ? 'green'
              : meshStatus === 'failed'
                ? 'red'
                : 'violet'
          }
        />

        <StatusCard
          title="Automatic Refresh"
          value={settings.autoRefresh ? 'On' : 'Off'}
          note="PC inventory auto refresh"
          icon={ToggleRight}
          color={settings.autoRefresh ? 'green' : 'amber'}
        />

        <StatusCard
          title="Refresh Interval"
          value={intervalLabel}
          note="Saved with Save Settings"
          icon={Timer}
          color="amber"
        />
      </section>

      {/* BACKEND CONFIGURATION */}

      <form
        id="settings-form"
        onSubmit={handleSave}
        className={commonCard}
      >
        <SectionHeader
          icon={Globe}
          title="Backend / API Configuration"
          description="Configure the address used to communicate with the backend."
          color="blue"
        />

        <div className="p-5 sm:p-6">
          <label
            htmlFor="apiUrl"
            className="mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-200"
          >
            Backend API Base URL
          </label>

          <input
            id="apiUrl"
            type="url"
            value={settings.apiUrl}
            onChange={(event) =>
              updateSetting('apiUrl', event.target.value)
            }
            placeholder="http://localhost:5000"
            required
            className={inputClass}
          />

          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Example: http://localhost:5000. For access from other
            computers, configure the server LAN IP, CORS and firewall.
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={testConnection}
              disabled={connectionStatus === 'checking'}
              className={secondaryButtonClass}
            >
              <Activity size={16} />
              Test Connection
            </button>

            <StatusBadge status={connectionStatus} />
          </div>

          {connectionMessage && (
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              {connectionMessage}
            </p>
          )}
        </div>
      </form>

      {/* MONITORING CONFIGURATION */}

      <section className={commonCard}>
        <SectionHeader
          icon={Activity}
          title="Monitoring Configuration"
          description="Control how frequently CPCM refreshes PC inventory information."
          color="violet"
        />

        <div className="divide-y divide-slate-100 px-5 sm:px-6 dark:divide-slate-700">

          <div className="flex flex-col justify-between gap-4 py-5 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Automatic PC Refresh
              </p>

              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Automatically refresh PC inventory while this page is open.
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-label="Automatic PC Refresh"
              aria-checked={settings.autoRefresh}
              onClick={() =>
                updateSetting('autoRefresh', !settings.autoRefresh)
              }
              className={`relative h-7 w-12 shrink-0 rounded-full transition focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-slate-800 ${
                settings.autoRefresh
                  ? 'bg-blue-600'
                  : 'bg-slate-300 dark:bg-slate-600'
              }`}
            >
              <span
                className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow-sm transition-all ${
                  settings.autoRefresh ? 'left-6' : 'left-1'
                }`}
              />
            </button>
          </div>

          <div className="flex flex-col justify-between gap-3 py-5 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Refresh Interval
              </p>

              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Choose the automatic refresh frequency.
              </p>
            </div>

            <select
              value={settings.refreshInterval}
              onChange={(event) =>
                updateSetting(
                  'refreshInterval',
                  Number(event.target.value),
                )
              }
              aria-label="Refresh interval"
              className={`${inputClass} sm:w-48`}
            >
              <option value={5}>5 seconds</option>
              <option value={10}>10 seconds</option>
              <option value={30}>30 seconds</option>
              <option value={60}>1 minute</option>
              <option value={300}>5 minutes</option>
              <option value={600}>10 minutes</option>
            </select>
          </div>

          <div className="flex flex-col justify-between gap-3 py-5 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Manual Inventory Refresh
              </p>

              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Refresh PC information immediately.
              </p>
            </div>

            <button
              type="button"
              onClick={handleRefresh}
              className={secondaryButtonClass}
            >
              <RefreshCw size={16} />
              Refresh Now
            </button>
          </div>
        </div>
      </section>

      {/* SYSTEM PREFERENCES */}

      <section className={commonCard}>
        <SectionHeader
          icon={ShieldCheck}
          title="System Preferences"
          description="Configure confirmation preferences for sensitive operations."
          color="green"
        />

        <div className="p-5 sm:p-6">
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4 transition-colors hover:bg-blue-50/50 dark:border-slate-700 dark:hover:bg-slate-700/40">
            <input
              type="checkbox"
              checked={settings.confirmActions}
              onChange={(event) =>
                updateSetting(
                  'confirmActions',
                  event.target.checked,
                )
              }
              className="mt-1 h-4 w-4 accent-blue-600"
            />

            <div>
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Confirm Sensitive Actions
              </p>

              <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
                Require confirmation before sending shutdown or restart
                requests to laboratory computers.
              </p>
            </div>
          </label>

          <p className="mt-3 text-xs text-slate-400 dark:text-slate-500">
            Save your changes using the Save Settings button.
          </p>
        </div>
      </section>

      {/* MESHCENTRAL INTEGRATION */}

      <section className={commonCard}>
        <SectionHeader
          icon={Monitor}
          title="MeshCentral Integration"
          description="Manage the connection between CPCM and MeshCentral."
          color="blue"
        />

        <div className="p-5 sm:p-6">
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 dark:border-slate-700 dark:bg-slate-900/40">

            <InfoRow
              icon={Wifi}
              label="Connection Status"
              value={<StatusBadge status={meshStatus} />}
            />

            <div className="border-t border-slate-200 dark:border-slate-700">
              <InfoRow
                icon={Layers}
                label="Device Group"
                value="CPCM-Lab-PCs"
              />
            </div>

            {meshMessage && (
              <p className="border-t border-slate-200 py-3 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                {meshMessage}
              </p>
            )}
          </div>

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={checkMeshCentral}
              disabled={meshLoading || syncLoading}
              className={secondaryButtonClass}
            >
              {meshLoading ? (
                <LoaderCircle size={16} className="animate-spin" />
              ) : (
                <Wifi size={16} />
              )}

              Test Connection
            </button>

            <button
              type="button"
              onClick={handleMeshSync}
              disabled={syncLoading || meshLoading}
              className={primaryButtonClass}
            >
              {syncLoading ? (
                <LoaderCircle size={16} className="animate-spin" />
              ) : (
                <RotateCw size={16} />
              )}

              {syncLoading ? 'Synchronizing...' : 'Sync Devices'}
            </button>
          </div>

          <p className="mt-4 text-xs leading-5 text-slate-500 dark:text-slate-400">
            MeshCentral URL, username and password must be securely
            configured in the backend .env file. Do not expose credentials
            in the frontend.
          </p>

          {meshMonitoring && (
            <p className="mt-2 text-xs text-blue-600 dark:text-blue-400">
              Automatic connection monitoring is active (every 5 seconds).
            </p>
          )}
        </div>
      </section>

      {/* DATABASE BACKUP AND RESTORE */}

      <section className={commonCard}>
        <SectionHeader
          icon={Database}
          title="Database Backup & Restore"
          description="Protect and maintain CPCM database records."
          color="amber"
        />

        <div className="p-5 sm:p-6">
          <div className="grid gap-4 md:grid-cols-2">

            {/* BACKUP CARD */}

            <div className="rounded-xl border border-blue-100 bg-blue-50 p-5 dark:border-blue-500/20 dark:bg-blue-500/10">
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-white text-blue-600 dark:bg-blue-500/20 dark:text-blue-300">
                <Download size={22} strokeWidth={1.9} />
              </div>

              <h3 className="mt-4 font-bold text-slate-900 dark:text-slate-100">
                Create Database Backup
              </h3>

              <p className="mt-2 text-xs leading-5 text-slate-600 dark:text-slate-400">
                Download a copy of the CPCM database as an SQL backup file.
              </p>

              <button
                type="button"
                onClick={handleBackup}
                disabled={backupLoading || restoreLoading}
                className={`${primaryButtonClass} mt-5 w-full`}
              >
                {backupLoading ? (
                  <LoaderCircle size={17} className="animate-spin" />
                ) : (
                  <Download size={17} />
                )}

                {backupLoading ? 'Creating Backup...' : 'Backup Database'}
              </button>
            </div>

            {/* RESTORE CARD */}

            <div className="rounded-xl border border-amber-100 bg-amber-50 p-5 dark:border-amber-500/20 dark:bg-amber-500/10">
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-white text-amber-600 dark:bg-amber-500/20 dark:text-amber-300">
                <Upload size={22} strokeWidth={1.9} />
              </div>

              <h3 className="mt-4 font-bold text-slate-900 dark:text-slate-100">
                Restore Database
              </h3>

              <p className="mt-2 text-xs leading-5 text-slate-600 dark:text-slate-400">
                Restore database records using a trusted SQL backup file.
              </p>

              <label
                className={`${secondaryButtonClass} mt-5 w-full ${
                  backupLoading || restoreLoading
                    ? 'pointer-events-none opacity-50'
                    : 'cursor-pointer'
                }`}
              >
                {restoreLoading ? (
                  <LoaderCircle size={17} className="animate-spin" />
                ) : (
                  <Upload size={17} />
                )}

                {restoreLoading ? 'Restoring...' : 'Select Backup File'}

                <input
                  type="file"
                  accept=".sql,application/sql"
                  onChange={handleRestore}
                  disabled={backupLoading || restoreLoading}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* RESTORE WARNING */}

          <div className="mt-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
            <AlertTriangle size={19} className="mt-0.5 shrink-0" />

            <p className="text-xs leading-5">
              Restoring a backup may overwrite existing database records.
              CPCM creates a safety backup before restoration. Only restore
              trusted SQL backup files because SQL files can execute
              database commands.
            </p>
          </div>

          {/* BACKUP LOCATION */}

          <div className="mt-4 flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900/40">
            <Database
              size={18}
              className="mt-0.5 shrink-0 text-slate-500 dark:text-slate-400"
            />

            <div>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Backup Storage Location
              </p>

              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                C:\CPCM\Backups
              </p>

              <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                Backup files are stored on the backend computer. Downloaded
                files are also saved to your browser's download folder.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SYSTEM INFORMATION */}

      <section className={commonCard}>
        <SectionHeader
          icon={Info}
          title="System Information"
          description="Technical overview of the CPCM application and technologies."
          color="slate"
        />

        <div className="space-y-5 p-5 sm:p-6">

          {/* APPLICATION OVERVIEW */}

          <div className="rounded-xl border border-blue-100 bg-blue-50 p-5 dark:border-blue-500/20 dark:bg-blue-500/10">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-white text-blue-600 dark:bg-blue-500/20 dark:text-blue-300">
                <Monitor size={24} strokeWidth={1.9} />
              </div>

              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Centralized PC Management System
                </h3>

                <p className="mt-1 text-xs font-medium text-blue-700 dark:text-blue-300">
                  CPCM
                </p>
              </div>
            </div>

            <p className="mt-4 text-sm leading-6 text-slate-600 dark:text-slate-300">
              A centralized web-based platform designed to monitor and
              manage laboratory computers through a single management
              dashboard.
            </p>
          </div>

          {/* TECHNOLOGY STACK */}

          <div>
            <h3 className="mb-3 text-sm font-semibold text-slate-700 dark:text-slate-200">
              Technology Stack
            </h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <SystemInfoCard
                icon={Monitor}
                label="Application"
                value="CPCM"
                detail="Centralized PC Management"
              />

              <SystemInfoCard
                icon={Server}
                label="Backend Framework"
                value="Node.js / Express"
                detail="Server-side application"
              />

              <SystemInfoCard
                icon={Code}
                label="Frontend Framework"
                value="React / Vite"
                detail="User interface"
              />

              <SystemInfoCard
                icon={Database}
                label="Database"
                value="MySQL"
                detail="cpcm_db"
              />

              <SystemInfoCard
                icon={Table}
                label="Database Management"
                value="MySQL Workbench"
                detail="Database administration tool"
              />

              <SystemInfoCard
                icon={Layers}
                label="Device Management"
                value="MeshCentral"
                detail="Remote PC management"
              />
            </div>
          </div>

          {/* SYSTEM PURPOSE */}

          <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
            <div className="flex items-center gap-2">
              <Info
                size={17}
                className="text-slate-500 dark:text-slate-400"
              />

              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                System Purpose
              </h3>
            </div>

            <p className="mt-2 text-xs leading-6 text-slate-500 dark:text-slate-400">
              CPCM enables administrators to manage laboratory computers
              from a central location. The system provides PC inventory
              management, power management, software deployment, file
              distribution, table management and activity logging.
            </p>
          </div>
        </div>
      </section>
    </main>
  )
}

export default SettingsPage
