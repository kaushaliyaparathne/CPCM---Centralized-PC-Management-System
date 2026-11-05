
import { useEffect, useState } from 'react'
import {
  Settings,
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
  HardDrive,
  RotateCw,
  Globe,
  Layers,
  Code,
  Table,
} from 'lucide-react'

const DEFAULT_API_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5000'

const SETTINGS_KEY = 'cpcm-system-settings'

const DEFAULT_SETTINGS = {
  apiUrl: DEFAULT_API_URL,
  refreshInterval: 30,
  autoRefresh: true,
  confirmActions: true,
}

const cardClass =
  'rounded-2xl border border-slate-200 bg-white p-6 shadow-sm'

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10'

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

function SectionHeader({
  icon: Icon,
  title,
  description,
  color = 'blue',
}) {
  const colors = {
    blue: 'bg-blue-50 text-blue-600',
    indigo: 'bg-indigo-50 text-indigo-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    sky: 'bg-sky-50 text-sky-600',
    slate: 'bg-slate-100 text-slate-600',
  }

  return (
    <div className="flex items-center gap-3">
      <div
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${colors[color]}`}
      >
        <Icon size={22} />
      </div>

      <div>
        <h2 className="text-base font-semibold text-slate-800">
          {title}
        </h2>

        <p className="mt-1 text-sm text-slate-500">
          {description}
        </p>
      </div>
    </div>
  )
}

function StatusBadge({ status }) {
  const styles = {
    connected: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    failed: 'bg-red-50 text-red-700 ring-red-600/20',
    checking: 'bg-blue-50 text-blue-700 ring-blue-600/20',
    idle: 'bg-slate-100 text-slate-600 ring-slate-500/20',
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
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-inset ${
        styles[status] || styles.idle
      }`}
    >
      <Icon
        size={14}
        className={status === 'checking' ? 'animate-spin' : ''}
      />

      {labels[status] || labels.idle}
    </span>
  )
}

function InfoRow({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <span className="flex items-center gap-2 text-sm text-slate-500">
        <Icon size={16} />
        {label}
      </span>

      <span className="text-right text-sm font-medium text-slate-800">
        {value}
      </span>
    </div>
  )
}

// System Information Card
function SystemInfoCard({ icon: Icon, label, value, detail }) {
  return (
    <div className="group rounded-xl border border-slate-200 bg-white p-4 transition hover:border-blue-200 hover:shadow-sm">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-600 transition group-hover:bg-blue-50 group-hover:text-blue-600">
          <Icon size={20} />
        </div>

        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500">
            {label}
          </p>

          <p className="mt-1 truncate text-sm font-semibold text-slate-800">
            {value}
          </p>

          {detail && (
            <p className="mt-1 text-xs text-slate-400">
              {detail}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

function SettingsPage({ onRefresh, authToken }) {
  const [settings, setSettings] = useState(readSettings)

  const [connectionStatus, setConnectionStatus] = useState('idle')
  const [connectionMessage, setConnectionMessage] = useState('')

  const [meshStatus, setMeshStatus] = useState('idle')
  const [meshMessage, setMeshMessage] = useState('')

  const [saving, setSaving] = useState(false)
  const [meshLoading, setMeshLoading] = useState(false)
  const [syncLoading, setSyncLoading] = useState(false)
  const [backupLoading, setBackupLoading] = useState(false)
  const [restoreLoading, setRestoreLoading] = useState(false)

  const [message, setMessage] = useState(null)

  const getApiUrl = () =>
    settings.apiUrl.trim().replace(/\/+$/, '')

  const getAuthHeaders = () => {
    if (!authToken) {
      throw new Error(
        'Authentication token is missing. Please log in again.',
      )
    }

    return {
      Accept: 'application/json',
      Authorization: `Bearer ${authToken}`,
    }
  }

  const showMessage = (type, text) => {
    setMessage({ type, text })
  }

  const updateSetting = (key, value) => {
    setSettings(current => ({
      ...current,
      [key]: value,
    }))
  }

  // Automatic PC inventory refresh
  useEffect(() => {
    if (!settings.autoRefresh) return undefined

    const interval = Number(settings.refreshInterval)

    if (!Number.isInteger(interval) || interval < 5) {
      return undefined
    }

    const timer = window.setInterval(() => {
      if (typeof onRefresh === 'function') {
        Promise.resolve(onRefresh()).catch(() => {})
      }
    }, interval * 1000)

    return () => window.clearInterval(timer)
  }, [
    settings.autoRefresh,
    settings.refreshInterval,
    onRefresh,
  ])

  // Save settings
  const handleSave = event => {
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
    } catch {
      showMessage('error', 'Unable to save settings.')
    } finally {
      setSaving(false)
    }
  }

  // Test backend connection
  const testConnection = async () => {
    setConnectionStatus('checking')
    setConnectionMessage('')

    try {
      const response = await fetch(`${getApiUrl()}/`, {
        method: 'GET',
        signal: AbortSignal.timeout(8000),
      })

      if (!response.ok) {
        throw new Error(
          `Server responded with HTTP ${response.status}.`,
        )
      }

      setConnectionStatus('connected')

      setConnectionMessage(
        'Backend server is reachable. Database connectivity is not verified by this test.',
      )
    } catch (error) {
      setConnectionStatus('failed')

      setConnectionMessage(
        error.name === 'TimeoutError'
          ? 'Connection timed out.'
          : error.message || 'Backend connection failed.',
      )
    }
  }

  // Manual PC inventory refresh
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

      showMessage(
        'error',
        'Unable to refresh PC inventory.',
      )
    }
  }

  // Test MeshCentral connection
  const checkMeshCentral = async () => {
    setMeshLoading(true)
    setMeshStatus('checking')
    setMeshMessage('')

    try {
      const response = await fetch(
        `${getApiUrl()}/api/meshcentral/status`,
        {
          method: 'GET',
          headers: {
            Accept: 'application/json',
          },
          signal: AbortSignal.timeout(15000),
        },
      )

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(
          data.message || `HTTP ${response.status}`,
        )
      }

      const connected =
        data.connected === true ||
        data.status === 'connected'

      if (!connected) {
        throw new Error(
          data.message || 'MeshCentral is not connected.',
        )
      }

      setMeshStatus('connected')

      setMeshMessage(
        data.message || 'MeshCentral connection successful.',
      )
    } catch (error) {
      console.error('MeshCentral connection error:', error)

      setMeshStatus('failed')

      setMeshMessage(
        error.name === 'TimeoutError'
          ? 'MeshCentral connection timed out.'
          : error.message || 'Unable to connect to MeshCentral.',
      )
    } finally {
      setMeshLoading(false)
    }
  }

  // Synchronize MeshCentral devices
  const handleMeshSync = async () => {
    if (syncLoading || meshLoading) return

    setSyncLoading(true)
    setMessage(null)

    try {
      const response = await fetch(
        `${getApiUrl()}/api/meshcentral/sync`,
        {
          method: 'POST',
          headers: {
            Accept: 'application/json',
          },
          signal: AbortSignal.timeout(120000),
        },
      )

      const data = await response.json().catch(() => ({}))

      if (!response.ok || data.success !== true) {
        throw new Error(
          data.message ||
          `Synchronization failed (HTTP ${response.status}).`,
        )
      }

      const total = Number(data.total ?? 0)
      const synced = Number(data.synced ?? 0)

      setMeshStatus('connected')

      setMeshMessage(
        `Synchronization completed. Total: ${total}, Synced: ${synced}.`,
      )

      showMessage(
        'success',
        `MeshCentral synchronization completed. Total devices: ${total}, Synced devices: ${synced}.`,
      )

      if (typeof onRefresh === 'function') {
        try {
          await onRefresh()
        } catch (refreshError) {
          console.error(
            'PC Inventory refresh failed:',
            refreshError,
          )

          showMessage(
            'error',
            `Devices synchronized successfully (${synced}/${total}), but PC Inventory refresh failed. Please refresh manually.`,
          )
        }
      }
    } catch (error) {
      console.error('MeshCentral synchronization error:', error)

      showMessage(
        'error',
        error.name === 'TimeoutError'
          ? 'Synchronization timed out. Please check the backend terminal.'
          : error.message || 'Unable to synchronize devices.',
      )
    } finally {
      setSyncLoading(false)
    }
  }

  // Download database backup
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
            Accept: 'application/sql, text/plain, */*',
          },
          signal: AbortSignal.timeout(30000),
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

      link.download = `cpcm-backup-${new Date()
        .toISOString()
        .replace(/[:.]/g, '-')}.sql`

      document.body.appendChild(link)
      link.click()
      link.remove()

      window.setTimeout(() => {
        URL.revokeObjectURL(downloadUrl)
      }, 1000)

      showMessage('success', 'Database backup downloaded successfully.')
    } catch (error) {
      console.error('Database backup error:', error)

      showMessage(
        'error',
        error.message || 'Unable to create database backup.',
      )
    } finally {
      setBackupLoading(false)
    }
  }

  // Restore database
  const handleRestore = async event => {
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

    const confirmed = window.confirm(
      `Restore database from "${file.name}"? Existing data may be overwritten. Make sure you have a current backup.`,
    )

    if (!confirmed) return

    setRestoreLoading(true)
    setMessage(null)

    try {
      const headers = getAuthHeaders()

      const formData = new FormData()
      formData.append('backup', file)

      const response = await fetch(
        `${getApiUrl()}/api/settings/restore`,
        {
          method: 'POST',
          headers: {
            Authorization: headers.Authorization,
            Accept: 'application/json',
          },
          body: formData,
          signal: AbortSignal.timeout(60000),
        },
      )

      const data = await response.json().catch(() => ({}))

      if (!response.ok || data.success !== true) {
        throw new Error(
          data.message ||
          `Restore failed (HTTP ${response.status}).`,
        )
      }

      showMessage(
        'success',
        data.message || 'Database restore completed.',
      )

      if (typeof onRefresh === 'function') {
        await onRefresh()
      }
    } catch (error) {
      console.error('Database restore error:', error)

      showMessage(
        'error',
        error.message || 'Unable to restore database.',
      )
    } finally {
      setRestoreLoading(false)
    }
  }

  return (
    <div className="min-h-full space-y-6 bg-slate-50/50 pb-8">

      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-600/20">
            <Settings size={25} />
          </div>

          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              System Settings
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Configure and maintain your CPCM management system.
            </p>
          </div>
        </div>

        <button
          type="submit"
          form="settings-form"
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving ? (
            <LoaderCircle size={17} className="animate-spin" />
          ) : (
            <Save size={17} />
          )}

          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>

      {/* Success / Error Message */}
      {message && (
        <div
          role={message.type === 'error' ? 'alert' : 'status'}
          className={`flex items-start gap-3 rounded-xl border p-4 ${
            message.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-700'
          }`}
        >
          {message.type === 'error' ? (
            <AlertTriangle size={19} className="mt-0.5 shrink-0" />
          ) : (
            <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
          )}

          <p className="text-sm font-medium">
            {message.text}
          </p>

          <button
            type="button"
            onClick={() => setMessage(null)}
            className="ml-auto opacity-60 hover:opacity-100"
            aria-label="Dismiss message"
          >
            <XCircle size={18} />
          </button>
        </div>
      )}

      {/* Backend Configuration */}
      <form
        id="settings-form"
        onSubmit={handleSave}
        className={cardClass}
      >
        <SectionHeader
          icon={Globe}
          title="Backend / API Configuration"
          description="Configure the address used to communicate with the backend."
          color="blue"
        />

        <div className="mt-6">
          <label
            htmlFor="apiUrl"
            className="mb-2 block text-sm font-semibold text-slate-700"
          >
            Backend API Base URL
          </label>

          <input
            id="apiUrl"
            type="url"
            value={settings.apiUrl}
            onChange={event =>
              updateSetting('apiUrl', event.target.value)
            }
            placeholder="http://localhost:5000"
            required
            className={inputClass}
          />

          <p className="mt-2 text-xs text-slate-500">
            Example: http://localhost:5000. For access from other
            computers, configure the server LAN IP, CORS and firewall.
          </p>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={testConnection}
            disabled={connectionStatus === 'checking'}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <Activity size={16} />
            Test Connection
          </button>

          <StatusBadge status={connectionStatus} />
        </div>

        {connectionMessage && (
          <p className="mt-3 text-xs text-slate-500">
            {connectionMessage}
          </p>
        )}
      </form>

      {/* Monitoring Configuration */}
      <section className={cardClass}>
        <SectionHeader
          icon={Activity}
          title="Monitoring Configuration"
          description="Control how frequently CPCM refreshes PC inventory information."
          color="indigo"
        />

        <div className="mt-6 divide-y divide-slate-100">
          <div className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-semibold text-slate-800">
                Automatic PC Refresh
              </p>

              <p className="mt-1 text-xs text-slate-500">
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
              className={`relative h-7 w-12 shrink-0 rounded-full transition ${
                settings.autoRefresh ? 'bg-blue-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow-sm transition-all ${
                  settings.autoRefresh ? 'left-6' : 'left-1'
                }`}
              />
            </button>
          </div>

          <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-semibold text-slate-800">
                Refresh Interval
              </p>

              <p className="mt-1 text-xs text-slate-500">
                Choose the automatic refresh frequency.
              </p>
            </div>

            <select
              value={settings.refreshInterval}
              onChange={event =>
                updateSetting(
                  'refreshInterval',
                  Number(event.target.value),
                )
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-500 sm:w-48"
            >
              <option value={5}>5 seconds</option>
              <option value={10}>10 seconds</option>
              <option value={30}>30 seconds</option>
              <option value={60}>1 minute</option>
              <option value={300}>5 minutes</option>
              <option value={600}>10 minutes</option>
            </select>
          </div>

          <div className="flex flex-col justify-between gap-3 pt-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-semibold text-slate-800">
                Manual Inventory Refresh
              </p>

              <p className="mt-1 text-xs text-slate-500">
                Refresh PC information immediately.
              </p>
            </div>

            <button
              type="button"
              onClick={handleRefresh}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <RefreshCw size={16} />
              Refresh Now
            </button>
          </div>
        </div>
      </section>

      {/* System Preferences */}
      <section className={cardClass}>
        <SectionHeader
          icon={ShieldCheck}
          title="System Preferences"
          description="Configure confirmation preferences for sensitive operations."
          color="emerald"
        />

        <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4 transition hover:bg-slate-50">
          <input
            type="checkbox"
            checked={settings.confirmActions}
            onChange={event =>
              updateSetting('confirmActions', event.target.checked)
            }
            className="mt-1 h-4 w-4 accent-blue-600"
          />

          <div>
            <p className="text-sm font-semibold text-slate-800">
              Confirm Sensitive Actions
            </p>

            <p className="mt-1 text-xs leading-5 text-slate-500">
              Require confirmation before sending shutdown or restart
              requests to laboratory computers.
            </p>
          </div>
        </label>

        <p className="mt-3 text-xs text-slate-400">
          Save your changes using the Save Settings button.
        </p>
      </section>

      {/* MeshCentral Integration */}
      <section className={cardClass}>
        <SectionHeader
          icon={Monitor}
          title="MeshCentral Integration"
          description="Manage the connection between CPCM and MeshCentral."
          color="sky"
        />

        <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <InfoRow
            icon={Wifi}
            label="Connection Status"
            value={<StatusBadge status={meshStatus} />}
          />

          <div className="border-t border-slate-200">
            <InfoRow
              icon={Layers}
              label="Device Group"
              value="CPCM-Lab-PCs"
            />
          </div>

          {meshMessage && (
            <p className="border-t border-slate-200 pt-3 text-xs text-slate-500">
              {meshMessage}
            </p>
          )}
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={checkMeshCentral}
            disabled={meshLoading || syncLoading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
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
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {syncLoading ? (
              <LoaderCircle size={16} className="animate-spin" />
            ) : (
              <RotateCw size={16} />
            )}

            {syncLoading ? 'Synchronizing...' : 'Sync Devices'}
          </button>
        </div>

        <p className="mt-4 text-xs leading-5 text-slate-500">
          MeshCentral URL, username and password must be securely
          configured in the backend .env file. Do not expose credentials
          in the frontend.
        </p>
      </section>

      {/* Database Backup & Restore */}
      <section className={cardClass}>
        <SectionHeader
          icon={Database}
          title="Database Backup & Restore"
          description="Protect and maintain CPCM database records."
          color="amber"
        />

        <div className="mt-6 grid gap-4 md:grid-cols-2">

          {/* Backup */}
          <div className="rounded-xl border border-slate-200 p-5 transition hover:border-blue-200 hover:shadow-sm">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Download size={22} />
            </div>

            <h3 className="mt-4 font-semibold text-slate-800">
              Create Database Backup
            </h3>

            <p className="mt-2 text-xs leading-5 text-slate-500">
              Download a copy of the CPCM database as an SQL backup file.
            </p>

            <button
              type="button"
              onClick={handleBackup}
              disabled={backupLoading || restoreLoading}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
            >
              {backupLoading ? (
                <LoaderCircle size={17} className="animate-spin" />
              ) : (
                <Download size={17} />
              )}

              {backupLoading ? 'Creating Backup...' : 'Backup Database'}
            </button>
          </div>

          {/* Restore */}
          <div className="rounded-xl border border-slate-200 p-5 transition hover:border-amber-200 hover:shadow-sm">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Upload size={22} />
            </div>

            <h3 className="mt-4 font-semibold text-slate-800">
              Restore Database
            </h3>

            <p className="mt-2 text-xs leading-5 text-slate-500">
              Restore database records using a trusted SQL backup file.
            </p>

            <label
              className={`mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 transition ${
                backupLoading || restoreLoading
                  ? 'pointer-events-none opacity-50'
                  : 'cursor-pointer hover:bg-slate-50'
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
                accept=".sql"
                onChange={handleRestore}
                disabled={backupLoading || restoreLoading}
                className="hidden"
              />
            </label>
          </div>
        </div>

        <div className="mt-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-800">
          <AlertTriangle size={19} className="mt-0.5 shrink-0" />

          <p className="text-xs leading-5">
            Restoring a backup may overwrite existing database records.
            Always create a separate backup first. Restore access must
            be restricted to authorized administrators. Only restore
            trusted SQL backup files because SQL files can execute
            database commands.
          </p>
        </div>
      </section>

      {/* System Information */}
      <section className={cardClass}>
        <SectionHeader
          icon={Info}
          title="System Information"
          description="Technical overview of the CPCM application and technologies."
          color="slate"
        />

        {/* Application Overview */}
        <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50/70 p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600 text-white">
              <Monitor size={24} />
            </div>

            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Centralized PC Management System
              </h3>

              <p className="mt-1 text-xs font-medium text-slate-500">
                CPCM
              </p>
            </div>
          </div>

          <p className="mt-4 text-sm leading-6 text-slate-600">
            A centralized web-based platform designed to monitor
            and manage laboratory computers through a single
            management dashboard.
          </p>
        </div>

        {/* Technology Cards */}
        <div className="mt-5">
          <h3 className="mb-3 text-sm font-semibold text-slate-700">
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

        {/* Main Purpose */}
        <div className="mt-5 rounded-xl border border-slate-200 p-4">
          <div className="flex items-center gap-2">
            <Info size={17} className="text-slate-500" />

            <h3 className="text-sm font-semibold text-slate-800">
              System Purpose
            </h3>
          </div>

          <p className="mt-2 text-xs leading-6 text-slate-500">
            CPCM enables administrators to manage laboratory
            computers from a central location. The system provides
            PC inventory management, system monitoring, power
            management, software deployment, file distribution
            and activity logging.
          </p>
        </div>
      </section>

    </div>
  )
}

export default SettingsPage
