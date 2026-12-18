
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import {
  Bell,
  Check,
  CheckCheck,
  Trash2,
  RefreshCw,
  AlertCircle,
  Info,
  CheckCircle2,
  AlertTriangle,
  Clock3,
  Monitor,
  Search,
  Filter,
  X,
  CalendarDays,
} from 'lucide-react'

import { useAlert } from '../context/AlertContext'

// ==================================================
// API CONFIGURATION
// ==================================================

const RAW_API_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5000'

const API_BASE_URL = RAW_API_URL
  .replace(/\/api\/?$/i, '')
  .replace(/\/+$/, '')

const NOTIFICATIONS_API_URL =
  `${API_BASE_URL}/api/notifications`

const AUTO_REFRESH_MS = 10000

// ==================================================
// DESIGN
// ==================================================

const commonCard =
  'overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800'

const brandIconBox =
  'bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400'

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:focus:ring-blue-500/20'

const primaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:focus:ring-offset-slate-800'

const dangerButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-40'

// ==================================================
// HELPERS
// ==================================================

const isRead = (item) =>
  item.is_read === true ||
  item.is_read === 1 ||
  item.is_read === '1'

const getType = (item) => {
  const type = String(item?.type || '').toLowerCase()

  return ['success', 'error', 'warning', 'info'].includes(type)
    ? type
    : 'info'
}

function formatDate(value) {
  if (!value) return 'Unknown date'

  const normalized =
    typeof value === 'string'
      ? value.replace(' ', 'T')
      : value

  const date = new Date(normalized)

  if (Number.isNaN(date.getTime())) return 'Unknown date'

  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

async function readResponse(response) {
  const text = await response.text()

  if (!text) return {}

  try {
    return JSON.parse(text)
  } catch {
    throw new Error('Invalid server response.')
  }
}

function extractNotifications(data) {
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.notifications)) return data.notifications
  if (Array.isArray(data?.data)) return data.data

  throw new Error('Invalid notifications API response.')
}

function getTypeConfig(type) {
  const configs = {
    success: {
      icon: CheckCircle2,
      style:
        'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400',
      label: 'Success',
    },
    warning: {
      icon: AlertTriangle,
      style:
        'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400',
      label: 'Warning',
    },
    error: {
      icon: AlertCircle,
      style:
        'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400',
      label: 'Error',
    },
    info: {
      icon: Info,
      style:
        'bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400',
      label: 'Information',
    },
  }

  return configs[getType({ type })] || configs.info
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
  const styles = {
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
  }[color]

  return (
    <article className={`rounded-xl border p-5 ${styles.card}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`text-sm font-medium ${styles.text}`}>
            {title}
          </p>

          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {value}
          </p>
        </div>

        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${styles.icon}`}>
          <Icon size={22} strokeWidth={1.9} />
        </span>
      </div>

      <div className="mt-4">
        <div className={`h-1.5 w-full overflow-hidden rounded-full ${styles.track}`}>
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
    <select
      value={value}
      onChange={onChange}
      aria-label={label}
      className={`${inputClass} appearance-none`}
    >
      {options.map((option) => (
        <option key={option} value={option}>
          {option === 'all' ? 'All Categories' : option}
        </option>
      ))}
    </select>
  )
}

// ==================================================
// MAIN COMPONENT
// ==================================================

function Notifications({ authToken, onLogout }) {
  const { showAlert, showConfirm } = useAlert()

  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')

  const [filter, setFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [search, setSearch] = useState('')

  const seenIdsRef = useRef(new Set())
  const initializedRef = useRef(false)
  const requestRef = useRef(null)
  const mountedRef = useRef(false)

  // --------------------------------------------------
  // HEADERS
  // --------------------------------------------------

  const getHeaders = useCallback(() => {
    const token = String(authToken || '')
      .replace(/^Bearer\s+/i, '')
      .trim()

    return {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    }
  }, [authToken])

  // --------------------------------------------------
  // NEW NOTIFICATION ALERTS
  // --------------------------------------------------

  const announceNewNotifications = useCallback((list) => {
    const seen = seenIdsRef.current

    if (!initializedRef.current) {
      list.forEach((item) => seen.add(String(item.id)))
      initializedRef.current = true
      return
    }

    const fresh = list.filter(
      (item) =>
        !seen.has(String(item.id)) &&
        !isRead(item),
    )

    list.forEach((item) => seen.add(String(item.id)))

    if (!fresh.length) return

    if (fresh.length === 1) {
      const item = fresh[0]

      const message = item.pc_name
        ? `${item.title || 'New notification'} - ${item.pc_name}`
        : item.title || 'New notification'

      showAlert(message, getType(item))
      return
    }

    const type = fresh.some((item) => getType(item) === 'error')
      ? 'error'
      : fresh.some((item) => getType(item) === 'warning')
        ? 'warning'
        : 'info'

    showAlert(
      `${fresh.length} new notifications received.`,
      type,
    )
  }, [showAlert])

  // --------------------------------------------------
  // LOAD NOTIFICATIONS
  // --------------------------------------------------

  const loadNotifications = useCallback(async (mode = 'initial') => {
    if (!authToken) {
      setNotifications([])
      setLoading(false)
      setError('Authentication token is missing.')
      return
    }

    if (mode === 'initial') setLoading(true)
    if (mode === 'manual') setRefreshing(true)

    if (mode !== 'silent') setError('')

    const controller = new AbortController()
    requestRef.current = controller

    try {
      const response = await fetch(
        `${NOTIFICATIONS_API_URL}?limit=200`,
        {
          method: 'GET',
          headers: getHeaders(),
          cache: 'no-store',
          signal: controller.signal,
        },
      )

      if (response.status === 401) {
        onLogout?.()
        return
      }

      const data = await readResponse(response)

      if (!response.ok) {
        throw new Error(
          data?.message || `Unable to load notifications (${response.status}).`,
        )
      }

      const list = extractNotifications(data)

      if (!mountedRef.current || controller.signal.aborted) return

      announceNewNotifications(list)
      setNotifications(list)

      if (mode === 'manual') {
        showAlert('Notifications refreshed.', 'success')
      }
    } catch (err) {
      if (err.name === 'AbortError') return

      console.error('[Notifications] Loading error:', err)

      if (mode !== 'silent' && mountedRef.current) {
        setError(err.message || 'Unable to load notifications.')
        showAlert(err.message || 'Unable to load notifications.', 'error')
      }
    } finally {
      if (mountedRef.current && !controller.signal.aborted) {
        setLoading(false)
        setRefreshing(false)
      }
    }
  }, [
    authToken,
    getHeaders,
    onLogout,
    announceNewNotifications,
    showAlert,
  ])

  // --------------------------------------------------
  // AUTO REFRESH
  // --------------------------------------------------

  useEffect(() => {
    mountedRef.current = true

    loadNotifications('initial')

    const timer = setInterval(() => {
      loadNotifications('silent')
    }, AUTO_REFRESH_MS)

    return () => {
      mountedRef.current = false
      clearInterval(timer)
      requestRef.current?.abort()
    }
  }, [loadNotifications])

  // --------------------------------------------------
  // MARK AS READ
  // --------------------------------------------------

  const markAsRead = async (id) => {
    try {
      const response = await fetch(
        `${NOTIFICATIONS_API_URL}/${id}/read`,
        {
          method: 'PATCH',
          headers: getHeaders(),
        },
      )

      const data = await readResponse(response)

      if (response.status === 401) {
        onLogout?.()
        return
      }

      if (!response.ok) {
        throw new Error(data?.message || 'Unable to mark notification as read.')
      }

      setNotifications((previous) =>
        previous.map((item) =>
          item.id === id
            ? { ...item, is_read: 1 }
            : item,
        ),
      )
    } catch (err) {
      showAlert(err.message, 'error')
    }
  }

  // --------------------------------------------------
  // MARK ALL AS READ
  // --------------------------------------------------

  const markAllAsRead = async () => {
    if (!unreadCount) return

    try {
      const response = await fetch(
        `${NOTIFICATIONS_API_URL}/read-all`,
        {
          method: 'PATCH',
          headers: getHeaders(),
        },
      )

      const data = await readResponse(response)

      if (response.status === 401) {
        onLogout?.()
        return
      }

      if (!response.ok) {
        throw new Error(data?.message || 'Unable to mark all as read.')
      }

      setNotifications((previous) =>
        previous.map((item) => ({
          ...item,
          is_read: 1,
        })),
      )

      showAlert('All notifications marked as read.', 'success')
    } catch (err) {
      showAlert(err.message, 'error')
    }
  }

  // --------------------------------------------------
  // DELETE NOTIFICATION
  // --------------------------------------------------

  const deleteNotification = async (id) => {
    const confirmed = await showConfirm({
      title: 'Delete notification?',
      message: 'This notification will be permanently deleted.',
      confirmText: 'Delete',
      cancelText: 'Cancel',
      danger: true,
    })

    if (!confirmed) return

    try {
      const response = await fetch(
        `${NOTIFICATIONS_API_URL}/${id}`,
        {
          method: 'DELETE',
          headers: getHeaders(),
        },
      )

      const data = await readResponse(response)

      if (response.status === 401) {
        onLogout?.()
        return
      }

      if (!response.ok) {
        throw new Error(data?.message || 'Unable to delete notification.')
      }

      setNotifications((previous) =>
        previous.filter((item) => item.id !== id),
      )

      showAlert('Notification deleted successfully.', 'success')
    } catch (err) {
      showAlert(err.message, 'error')
    }
  }

  // --------------------------------------------------
  // CLEAR ALL
  // --------------------------------------------------

  const clearAll = async () => {
    if (!notifications.length) return

    const confirmed = await showConfirm({
      title: 'Clear all notifications?',
      message: 'All notifications will be permanently deleted. This cannot be undone.',
      confirmText: 'Clear all',
      cancelText: 'Cancel',
      danger: true,
    })

    if (!confirmed) return

    try {
      const response = await fetch(
        `${NOTIFICATIONS_API_URL}/clear-all`,
        {
          method: 'DELETE',
          headers: getHeaders(),
        },
      )

      const data = await readResponse(response)

      if (response.status === 401) {
        onLogout?.()
        return
      }

      if (!response.ok) {
        throw new Error(data?.message || 'Unable to clear notifications.')
      }

      setNotifications([])
      seenIdsRef.current.clear()

      showAlert('All notifications cleared.', 'success')
    } catch (err) {
      showAlert(err.message, 'error')
    }
  }

  // --------------------------------------------------
  // CATEGORY OPTIONS
  // --------------------------------------------------

  const categories = useMemo(() => {
    return [
      ...new Set(
        notifications
          .map((item) => item.category)
          .filter(Boolean),
      ),
    ].sort()
  }, [notifications])

  // --------------------------------------------------
  // SUMMARY
  // --------------------------------------------------

  const unreadCount = useMemo(
    () => notifications.filter((item) => !isRead(item)).length,
    [notifications],
  )

  const readCount = notifications.length - unreadCount

  const percentage = (value) =>
    notifications.length
      ? Math.round((value / notifications.length) * 100)
      : 0

  // --------------------------------------------------
  // SEARCH AND FILTER
  // --------------------------------------------------

  const filteredNotifications = useMemo(() => {
    const query = search.trim().toLowerCase()

    return notifications.filter((item) => {
      const read = isRead(item)

      const matchesRead =
        filter === 'all' ||
        (filter === 'read' && read) ||
        (filter === 'unread' && !read)

      const matchesCategory =
        categoryFilter === 'all' ||
        item.category === categoryFilter

      const searchableText = [
        item.title,
        item.message,
        item.category,
        item.pc_name,
        item.ip_address,
        item.location,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()

      const matchesSearch =
        !query || searchableText.includes(query)

      return matchesRead && matchesCategory && matchesSearch
    })
  }, [notifications, filter, categoryFilter, search])

  const hasFilters =
    search !== '' ||
    filter !== 'all' ||
    categoryFilter !== 'all'

  const clearFilters = () => {
    setSearch('')
    setFilter('all')
    setCategoryFilter('all')
  }

  // ==================================================
  // RENDER
  // ==================================================

  return (
    <main className="min-w-0 space-y-6 bg-slate-50 p-4 text-slate-800 sm:p-6 lg:p-7 dark:bg-slate-900 dark:text-slate-200">

      {/* PAGE HEADER */}

      <section className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-center gap-3">
          <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${brandIconBox}`}>
            <Bell size={24} />
          </div>

          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Notifications
            </h1>

            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              View and manage CPCM system notifications.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => loadNotifications('manual')}
            disabled={loading || refreshing}
            className={`${primaryButtonClass} shrink-0`}
          >
            <RefreshCw
              size={16}
              className={refreshing ? 'animate-spin' : ''}
            />
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </button>

          <button
            type="button"
            onClick={markAllAsRead}
            disabled={unreadCount === 0}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-blue-200 bg-white px-4 py-2.5 text-sm font-semibold text-blue-700 transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-blue-500/30 dark:bg-slate-800 dark:text-blue-400 dark:hover:bg-blue-500/10"
          >
            <CheckCheck size={16} />
            Mark all as read
          </button>

          <button
            type="button"
            onClick={clearAll}
            disabled={notifications.length === 0}
            className={dangerButtonClass}
          >
            <Trash2 size={16} />
            Clear all
          </button>
        </div>
      </section>

      {/* SUMMARY CARDS */}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <SummaryCard
          title="Total Notifications"
          value={notifications.length}
          icon={Bell}
          color="blue"
          description="Total recorded notifications"
          share={notifications.length ? 100 : 0}
        />

        <SummaryCard
          title="Unread Notifications"
          value={unreadCount}
          icon={AlertCircle}
          color="amber"
          description={`${percentage(unreadCount)}% waiting to be reviewed`}
          share={percentage(unreadCount)}
        />

        <SummaryCard
          title="Read Notifications"
          value={readCount}
          icon={CheckCircle2}
          color="green"
          description={`${percentage(readCount)}% already reviewed`}
          share={percentage(readCount)}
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
                Find notifications by title, PC, category or message.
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

        <div className="grid grid-cols-1 gap-3 p-5 sm:p-6 md:grid-cols-[minmax(200px,1fr)_220px]">
          <div className="relative">
            <Search
              size={17}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search notifications, PC, IP address..."
              aria-label="Search notifications"
              className={`${inputClass} pl-10`}
            />
          </div>

          <SelectBox
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
            options={['all', ...categories]}
            label="Filter by category"
          />
        </div>

        {/* READ STATUS FILTERS */}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-4 sm:px-6 dark:border-slate-700">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'all', label: 'All' },
              { id: 'unread', label: 'Unread' },
              { id: 'read', label: 'Read' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                  filter === item.id
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <p className="text-sm text-slate-500 dark:text-slate-400">
            Showing {filteredNotifications.length} of {notifications.length} notifications
          </p>
        </div>
      </section>

      {/* ERROR */}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
        >
          <AlertTriangle size={19} className="mt-0.5 shrink-0" />

          <div className="min-w-0">
            <p className="font-semibold">
              Unable to load notifications
            </p>

            <p className="mt-1 break-words">{error}</p>

            <button
              type="button"
              onClick={() => loadNotifications('manual')}
              disabled={loading || refreshing}
              className="mt-3 font-semibold underline"
            >
              Try again
            </button>
          </div>
        </div>
      )}

      {/* NOTIFICATION HISTORY */}

      <section className={commonCard}>
        <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6 dark:border-slate-700">
          <div className="flex items-center gap-3">
            <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${brandIconBox}`}>
              <Bell size={22} strokeWidth={1.9} />
            </div>

            <div>
              <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Notification History
              </h2>

              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                View system alerts and notification details.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-500/10 dark:text-blue-300">
              {filteredNotifications.length} Records
            </span>

            <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
              {unreadCount} Unread
            </span>
          </div>
        </div>

        {/* NOTIFICATION LIST */}

        {loading ? (
          <div className="flex items-center justify-center gap-3 px-5 py-16 text-sm text-slate-500 dark:text-slate-400">
            <RefreshCw size={20} className="animate-spin text-blue-600 dark:text-blue-400" />
            Loading notifications...
          </div>
        ) : error && notifications.length === 0 ? (
          <div className="px-5 py-14 text-center text-sm text-slate-500 dark:text-slate-400">
            Notifications could not be loaded.
          </div>
        ) : filteredNotifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-5 py-14 text-center">
            <div className={`mb-4 flex h-14 w-14 items-center justify-center rounded-xl ${brandIconBox}`}>
              <Bell size={27} strokeWidth={1.8} />
            </div>

            <h3 className="font-semibold text-slate-800 dark:text-slate-200">
              {notifications.length === 0
                ? 'No notifications available'
                : 'No matching notifications found'}
            </h3>

            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500 dark:text-slate-400">
              {notifications.length === 0
                ? 'Notifications will appear here when CPCM generates system activities.'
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
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-700">
            {filteredNotifications.map((item) => {
              const read = isRead(item)
              const config = getTypeConfig(item.type)
              const Icon = config.icon

              return (
                <article
                  key={item.id}
                  className={`flex flex-col gap-4 px-5 py-5 transition-colors sm:flex-row sm:items-start sm:px-6 ${
                    !read
                      ? 'bg-blue-50/50 dark:bg-blue-500/5'
                      : 'bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700/30'
                  }`}
                >
                  {/* ICON */}

                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${config.style}`}>
                    <Icon size={21} strokeWidth={1.8} />
                  </span>

                  {/* DETAILS */}

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-slate-800 dark:text-slate-200">
                        {item.title || 'System Notification'}
                      </h3>

                      {!read && (
                        <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-300">
                          Unread
                        </span>
                      )}

                      {read && (
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400">
                          Read
                        </span>
                      )}

                      {item.category && (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                          {item.category}
                        </span>
                      )}
                    </div>

                    <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-600 dark:text-slate-400">
                      {item.message || 'No additional details available.'}
                    </p>

                    {/* METADATA */}

                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                      {item.pc_name && (
                        <span className="inline-flex items-center gap-1.5">
                          <Monitor size={14} />
                          {item.pc_name}
                        </span>
                      )}

                      {item.ip_address && (
                        <span>
                          IP: {item.ip_address}
                        </span>
                      )}

                      {item.location && (
                        <span>
                          {item.location}
                        </span>
                      )}

                      <span className="inline-flex items-center gap-1.5">
                        <Clock3 size={14} className="text-violet-500" />
                        {formatDate(item.created_at)}
                      </span>
                    </div>
                  </div>

                  {/* ACTIONS */}

                  <div className="flex shrink-0 items-center gap-2 sm:pt-1">
                    {!read && (
                      <button
                        type="button"
                        onClick={() => markAsRead(item.id)}
                        title="Mark as read"
                        aria-label={`Mark ${item.title || 'notification'} as read`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-400 dark:hover:border-blue-500/30 dark:hover:bg-blue-500/10 dark:hover:text-blue-400"
                      >
                        <Check size={17} />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => deleteNotification(item.id)}
                      title="Delete notification"
                      aria-label={`Delete ${item.title || 'notification'}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-400 dark:hover:border-rose-500/30 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}

        {/* FOOTER */}

        <div className="flex flex-col gap-2 border-t border-slate-100 px-5 py-4 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6 dark:border-slate-700">
          <p className="text-slate-500 dark:text-slate-400">
            Showing {filteredNotifications.length} of {notifications.length} notifications
          </p>

          <p className="font-semibold text-slate-700 dark:text-slate-300">
            CPCM Notification Management
          </p>
        </div>
      </section>
    </main>
  )
}

export default Notifications
