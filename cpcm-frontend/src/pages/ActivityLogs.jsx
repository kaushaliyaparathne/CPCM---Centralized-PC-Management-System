
import { useCallback, useEffect, useMemo, useState } from 'react'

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
} from 'lucide-react'

// ==================================================
// API CONFIGURATION
// ==================================================

const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '')

const LOGS_API_URL = `${API_URL}/api/activity-logs`
const SOFTWARE_HISTORY_API_URL = `${API_URL}/api/software/requests`

// ==================================================
// FILTER OPTIONS
// ==================================================

const actionTypes = [
  'All Actions',
  'Shutdown',
  'Restart',
  'Software Installation',
  'File Transfer',
  'Other',
]

const statusOptions = [
  'All Statuses',
  'Success',
  'Failed',
  'Error',
  'Pending',
  'Unknown',
]

// ==================================================
// STATUS NORMALIZATION
// ==================================================

function normalizeStatus(status) {
  const value = String(status || '').toLowerCase().trim()

  if (
    [
      'success',
      'successful',
      'completed',
      'complete',
      'verified',
    ].includes(value)
  ) {
    return 'Success'
  }

  if (
    ['failed', 'failure'].includes(value)
  ) {
    return 'Failed'
  }

  if (value === 'error') {
    return 'Error'
  }

  if (
    [
      'pending',
      'running',
      'in_progress',
      'in progress',
      'processing',
    ].includes(value)
  ) {
    return 'Pending'
  }

  return 'Unknown'
}

// ==================================================
// ACTION TYPE
// ==================================================

function getActionType(log) {
  const action = String(
    log.action_type ||
    log.action ||
    log.activity_type ||
    ''
  ).toLowerCase()

  if (
    action.includes('shutdown') ||
    action.includes('power off')
  ) {
    return 'Shutdown'
  }

  if (
    action.includes('restart') ||
    action.includes('reboot')
  ) {
    return 'Restart'
  }

  if (
    action.includes('software') ||
    action.includes('install') ||
    action.includes('deployment')
  ) {
    return 'Software Installation'
  }

  if (
    action.includes('file') ||
    action.includes('transfer') ||
    action.includes('distribution')
  ) {
    return 'File Transfer'
  }

  return 'Other'
}

// ==================================================
// ACTION ICON
// ==================================================

function ActionIcon({ action }) {
  const icons = {
    Shutdown: Power,
    Restart: RotateCcw,
    'Software Installation': PackageCheck,
    'File Transfer': Files,
    Other: Activity,
  }

  const Icon = icons[action] || Activity

  return <Icon size={18} />
}

// ==================================================
// STATUS BADGE
// ==================================================

function StatusBadge({ status }) {
  const normalized = normalizeStatus(status)

  const styles = {
    Success: 'bg-green-50 text-green-700 border-green-200',
    Failed: 'bg-red-50 text-red-700 border-red-200',
    Error: 'bg-orange-50 text-orange-700 border-orange-200',
    Pending: 'bg-blue-50 text-blue-700 border-blue-200',
    Unknown: 'bg-slate-100 text-slate-600 border-slate-200',
  }

  const icons = {
    Success: CheckCircle2,
    Failed: XCircle,
    Error: AlertTriangle,
    Pending: Clock3,
    Unknown: AlertTriangle,
  }

  const Icon = icons[normalized]

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${styles[normalized]}`}
    >
      <Icon size={14} />
      {normalized}
    </span>
  )
}

// ==================================================
// DATE FORMAT
// ==================================================

function formatDate(value) {
  if (!value) return '—'

  const normalizedValue =
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value)
      ? value.replace(' ', 'T')
      : value

  const date = new Date(normalizedValue)

  if (Number.isNaN(date.getTime())) {
    return String(value)
  }

  return date.toLocaleString()
}

// ==================================================
// EXTRACT API RECORDS
// ==================================================

function extractRecords(data, source) {
  if (Array.isArray(data)) {
    return data
  }

  if (Array.isArray(data?.logs)) {
    return data.logs
  }

  if (Array.isArray(data?.data)) {
    return data.data
  }

  if (Array.isArray(data?.requests)) {
    return data.requests
  }

  // Current activity API may return total: 0
  // without an empty logs array.

  if (
    source === 'activity' &&
    data?.success === true &&
    Number(data?.total) === 0
  ) {
    return []
  }

  throw new Error(
    `Invalid ${source} API response.`
  )
}

// ==================================================
// FETCH API
// ==================================================

async function fetchRecords(url, signal, source) {
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
    cache: 'no-store',
    signal,
  })

  if (!response.ok) {
    throw new Error(
      `${source} API returned HTTP ${response.status}.`
    )
  }

  const data = await response.json()

  if (data?.success === false) {
    throw new Error(
      data.message || `${source} API request failed.`
    )
  }

  return extractRecords(data, source)
}

// ==================================================
// SOFTWARE INSTALLATION LOG MAPPING
// ==================================================

function mapSoftwareInstallation(record) {
  const softwareName = record.software_name || 'Unknown Software'
  const version = record.version || 'Unknown Version'

  const message =
    record.message || 'No installation details available.'

  return {
    id: `software-install-${record.target_id}`,

    action_type: 'Software Installation',

    pc_name: record.pc_name || 'Unknown PC',

    ip_address: record.ip_address || null,

    software_name: softwareName,

    version,

    description: `${softwareName} (Version ${version})`,

    details: `${softwareName} - Version ${version}. ${message}`,

    message,

    status: record.status,

    performed_by:
      record.requested_by || 'CPCM Admin',

    created_at:
      record.requested_at ||
      record.started_at ||
      record.completed_at,

    target_id: record.target_id,

    request_id: record.request_id,
  }
}

// ==================================================
// SUMMARY CARD
// ==================================================

function SummaryCard({ title, value, icon: Icon, color }) {
  const colorClasses = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-green-50 text-green-600',
    red: 'bg-red-50 text-red-600',
    orange: 'bg-orange-50 text-orange-600',
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between gap-3">

        <div>
          <p className="text-sm text-slate-500">
            {title}
          </p>

          <p className="mt-2 text-3xl font-bold text-slate-800">
            {value}
          </p>
        </div>

        <div className={`rounded-lg p-3 ${colorClasses[color]}`}>
          <Icon size={25} />
        </div>

      </div>
    </div>
  )
}

// ==================================================
// MAIN ACTIVITY LOGS COMPONENT
// ==================================================

function ActivityLogs({
  loading: parentLoading = false,
  onRefresh,
}) {
  const [logs, setLogs] = useState([])

  const [loading, setLoading] = useState(true)

  const [error, setError] = useState('')

  const [search, setSearch] = useState('')

  const [actionFilter, setActionFilter] =
    useState('All Actions')

  const [statusFilter, setStatusFilter] =
    useState('All Statuses')

  // ==================================================
  // LOAD BOTH ACTIVITY AND SOFTWARE RECORDS
  // ==================================================

  const loadLogs = useCallback(async (signal) => {
    setLoading(true)
    setError('')

    try {
      const [activityRecords, softwareRecords] =
        await Promise.all([
          fetchRecords(
            LOGS_API_URL,
            signal,
            'activity'
          ),

          fetchRecords(
            SOFTWARE_HISTORY_API_URL,
            signal,
            'software'
          ),
        ])

      // Convert software installation records
      // into the same Activity Log structure.

      const softwareLogs = softwareRecords.map(
        mapSoftwareInstallation
      )

      // Combine both data sources.

      const combinedLogs = [
        ...activityRecords,
        ...softwareLogs,
      ]

      // Sort newest records first.

      combinedLogs.sort((a, b) => {
        const dateA = new Date(
          String(
            a.created_at ||
            a.timestamp ||
            a.activity_time ||
            ''
          ).replace(' ', 'T')
        ).getTime()

        const dateB = new Date(
          String(
            b.created_at ||
            b.timestamp ||
            b.activity_time ||
            ''
          ).replace(' ', 'T')
        ).getTime()

        return (
          (Number.isNaN(dateB) ? 0 : dateB) -
          (Number.isNaN(dateA) ? 0 : dateA)
        )
      })

      if (!signal?.aborted) {
        setLogs(combinedLogs)
      }

    } catch (err) {
      if (err.name === 'AbortError') {
        return
      }

      console.error(
        '[Activity Logs] Loading error:',
        err
      )

      if (!signal?.aborted) {
        setError(
          err.message ||
          'Cannot load activity records.'
        )
      }

    } finally {
      if (!signal?.aborted) {
        setLoading(false)
      }
    }
  }, [])

  // ==================================================
  // INITIAL LOAD
  // ==================================================

  useEffect(() => {
    const controller = new AbortController()

    loadLogs(controller.signal)

    return () => controller.abort()
  }, [loadLogs])

  // ==================================================
  // FILTER LOGS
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

      return (
        matchesSearch &&
        matchesAction &&
        matchesStatus
      )
    })
  }, [
    logs,
    search,
    actionFilter,
    statusFilter,
  ])

  // ==================================================
  // SUMMARY COUNTS
  // ==================================================

  const counts = useMemo(() => ({
    total: logs.length,

    success: logs.filter(
      (log) => normalizeStatus(log.status) === 'Success'
    ).length,

    failed: logs.filter(
      (log) => normalizeStatus(log.status) === 'Failed'
    ).length,

    errors: logs.filter(
      (log) => normalizeStatus(log.status) === 'Error'
    ).length,

  }), [logs])

  // ==================================================
  // REFRESH
  // ==================================================

  const handleRefresh = async () => {
    await loadLogs()

    if (onRefresh) {
      await onRefresh()
    }
  }

  // ==================================================
  // RENDER
  // ==================================================

  return (
    <div className="space-y-6">

      {/* HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-3">

        <div>
          <div className="flex items-center gap-2">

            <ClipboardList
              className="text-blue-600"
              size={26}
            />

            <h1 className="text-2xl font-bold text-slate-800">
              System Activity & Audit Logs
            </h1>

          </div>

          <p className="mt-1 text-sm text-slate-500">
            Monitor CPCM operations, software deployments,
            results and error details.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={loading || parentLoading}
          className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={loading ? 'animate-spin' : ''}
          />

          Refresh
        </button>

      </div>

      {/* ERROR */}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertTriangle
            size={19}
            className="mt-0.5 shrink-0"
          />

          <div>
            <p className="font-semibold">
              Unable to load activity logs
            </p>

            <p className="mt-1">
              {error}
            </p>

            <p className="mt-1 text-xs">
              Check /api/activity-logs and /api/software/requests.
            </p>
          </div>
        </div>
      )}

      {/* SUMMARY CARDS */}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <SummaryCard
          title="Total Activities"
          value={counts.total}
          icon={Activity}
          color="blue"
        />

        <SummaryCard
          title="Successful"
          value={counts.success}
          icon={CheckCircle2}
          color="green"
        />

        <SummaryCard
          title="Failed"
          value={counts.failed}
          icon={XCircle}
          color="red"
        />

        <SummaryCard
          title="Errors"
          value={counts.errors}
          icon={AlertTriangle}
          color="orange"
        />

      </div>

      {/* SEARCH AND FILTERS */}

      <div className="rounded-xl border border-slate-200 bg-white p-4">

        <div className="mb-4 flex items-center gap-2 font-semibold text-slate-800">

          <Filter
            size={18}
            className="text-blue-600"
          />

          Search and Filter Activities

        </div>

        <div className="grid gap-3 md:grid-cols-3">

          <div className="relative">

            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Search PC, software, action..."
              className="w-full rounded-lg border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-blue-500"
            />

          </div>

          <select
            value={actionFilter}
            onChange={(event) =>
              setActionFilter(event.target.value)
            }
            className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
          >
            {actionTypes.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value)
            }
            className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
          >
            {statusOptions.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>

        </div>
      </div>

      {/* ACTIVITY HISTORY */}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 p-5">

          <div>
            <h2 className="font-semibold text-slate-800">
              System Activity History
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Review system operations and software installation history.
            </p>
          </div>

          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
            {filteredLogs.length} records
          </span>

        </div>

        <div className="overflow-x-auto">

          <table className="w-full min-w-[950px] text-left text-sm">

            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="p-4">Date & Time</th>
                <th className="p-4">PC</th>
                <th className="p-4">Activity</th>
                <th className="p-4">Details</th>
                <th className="p-4">Performed By</th>
                <th className="p-4">Status</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">

              {filteredLogs.map((log, index) => {
                const action = getActionType(log)

                const details =
                  log.error_message ||
                  log.details ||
                  log.description ||
                  log.message ||
                  log.file_name ||
                  log.software_name ||
                  'No additional details'

                return (
                  <tr
                    key={log.id ?? `${log.target_id ?? 'log'}-${index}`}
                    className="align-top hover:bg-slate-50"
                  >

                    {/* DATE */}

                    <td className="whitespace-nowrap p-4 text-slate-600">

                      <div className="flex items-center gap-2">

                        <Clock3
                          size={15}
                          className="text-slate-400"
                        />

                        {formatDate(
                          log.created_at ||
                          log.timestamp ||
                          log.activity_time ||
                          log.requested_at
                        )}

                      </div>

                    </td>

                    {/* PC */}

                    <td className="p-4">

                      <div className="flex items-center gap-2">

                        <Monitor
                          size={17}
                          className="shrink-0 text-slate-400"
                        />

                        <div>

                          <p className="font-medium text-slate-800">
                            {log.pc_name || 'System'}
                          </p>

                          {log.ip_address && (
                            <p className="mt-1 text-xs text-slate-500">
                              {log.ip_address}
                            </p>
                          )}

                        </div>

                      </div>

                    </td>

                    {/* ACTIVITY */}

                    <td className="p-4">

                      <div className="flex items-center gap-2 font-medium text-slate-700">

                        <span className="rounded-lg bg-blue-50 p-2 text-blue-600">
                          <ActionIcon action={action} />
                        </span>

                        <span>
                          {action}
                        </span>

                      </div>

                      {log.software_name && (
                        <p className="mt-1 pl-1 text-xs text-slate-500">
                          {log.software_name}
                        </p>
                      )}

                    </td>

                    {/* DETAILS */}

                    <td className="max-w-xs whitespace-normal p-4">

                      <p className="break-words text-slate-700">
                        {details}
                      </p>

                      {log.version && (
                        <p className="mt-1 text-xs text-slate-500">
                          Version: {log.version}
                        </p>
                      )}

                    </td>

                    {/* PERFORMED BY */}

                    <td className="p-4 text-slate-600">
                      {log.performed_by ||
                        log.username ||
                        'System'}
                    </td>

                    {/* STATUS */}

                    <td className="p-4">
                      <StatusBadge status={log.status} />
                    </td>

                  </tr>
                )
              })}

              {/* EMPTY STATE */}

              {!loading &&
                !error &&
                filteredLogs.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-12 text-center">

                      <ClipboardList
                        size={34}
                        className="mx-auto mb-3 text-slate-300"
                      />

                      <p className="font-medium text-slate-700">
                        {logs.length === 0
                          ? 'No activity records available'
                          : 'No matching activities found'}
                      </p>

                      <p className="mt-1 text-sm text-slate-500">
                        {logs.length === 0
                          ? 'Records will appear after CPCM operations and software deployment requests.'
                          : 'Try changing your search or filter options.'}
                      </p>

                    </td>
                  </tr>
                )}

              {/* LOADING */}

              {loading && (
                <tr>
                  <td
                    colSpan={6}
                    className="p-10 text-center text-slate-500"
                  >
                    Loading activity records...
                  </td>
                </tr>
              )}

              {/* ERROR */}

              {error && !loading && (
                <tr>
                  <td
                    colSpan={6}
                    className="p-10 text-center text-slate-500"
                  >
                    Activity records could not be loaded.
                  </td>
                </tr>
              )}

            </tbody>
          </table>

        </div>

        {/* FOOTER */}

        <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
          Showing {filteredLogs.length} of {logs.length} activities
        </div>

      </div>

    </div>
  )
}

export default ActivityLogs
