import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
  Clock,
  Monitor,
} from 'lucide-react'

// Adjust this path to where your AlertProvider file is located.
import { useAlert } from '../context/AlertContext'

const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '')

// New notifications (file transfers, software installs) are created
// in the background, so the list refreshes itself every 10 seconds.
const AUTO_REFRESH_MS = 10000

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

function Notifications({ authToken, onLogout }) {
  const { showAlert, showConfirm } = useAlert()

  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')

  // IDs already announced, so a toast appears only once per notification.
  const seenIdsRef = useRef(new Set())
  const initializedRef = useRef(false)

  const getHeaders = useCallback(() => ({
    Accept: 'application/json',
    Authorization: `Bearer ${authToken}`,
  }), [authToken])

  // The first load only records what already exists (no toast).
  // Every later refresh shows ONE toast for the new unread notifications
  // (AlertProvider displays a single toast at a time).
  const announceNewNotifications = useCallback((list) => {
    const seen = seenIdsRef.current

    if (!initializedRef.current) {
      list.forEach((item) => seen.add(item.id))
      initializedRef.current = true
      return
    }

    const fresh = list.filter(
      (item) => !seen.has(item.id) && !isRead(item)
    )

    list.forEach((item) => seen.add(item.id))

    if (fresh.length === 0) return

    if (fresh.length === 1) {
      const item = fresh[0]

      const text = item.pc_name
        ? `${item.title || 'New notification'} - ${item.pc_name}`
        : item.title || 'New notification'

      showAlert(text, getType(item))
      return
    }

    const types = fresh.map(getType)

    const summaryType = types.includes('error')
      ? 'error'
      : types.includes('warning')
        ? 'warning'
        : types.includes('success')
          ? 'success'
          : 'info'

    showAlert(
      `${fresh.length} new notifications received.`,
      summaryType
    )
  }, [showAlert])

  const loadNotifications = useCallback(async (mode = 'initial') => {
    if (!authToken) return

    if (mode === 'initial') setLoading(true)
    else if (mode === 'manual') setRefreshing(true)

    if (mode !== 'silent') setError('')

    try {
      const response = await fetch(
        `${API_URL}/api/notifications?limit=200`,
        {
          method: 'GET',
          headers: getHeaders(),
          cache: 'no-store',
        }
      )

      if (response.status === 401) {
        onLogout?.()
        return
      }

      if (!response.ok) {
        throw new Error(`Failed to load notifications (${response.status})`)
      }

      const data = await response.json()

      const list = Array.isArray(data)
        ? data
        : Array.isArray(data.notifications)
          ? data.notifications
          : Array.isArray(data.data)
            ? data.data
            : []

      announceNewNotifications(list)
      setNotifications(list)

      if (mode === 'manual') {
        showAlert('Notifications refreshed.', 'success')
      }
    } catch (err) {
      console.error('Notification loading error:', err)

      if (mode !== 'silent') {
        const message = err.message || 'Unable to load notifications.'

        setError(message)
        showAlert(message, 'error')
      }
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [
    authToken,
    getHeaders,
    onLogout,
    announceNewNotifications,
    showAlert,
  ])

  useEffect(() => {
    loadNotifications('initial')

    const timer = setInterval(() => {
      loadNotifications('silent')
    }, AUTO_REFRESH_MS)

    return () => clearInterval(timer)
  }, [loadNotifications])

  const markAsRead = async (id) => {
    try {
      const response = await fetch(
        `${API_URL}/api/notifications/${id}/read`,
        {
          method: 'PATCH',
          headers: getHeaders(),
        }
      )

      if (!response.ok) {
        throw new Error('Unable to mark notification as read.')
      }

      setNotifications((previous) =>
        previous.map((item) =>
          item.id === id
            ? { ...item, is_read: 1 }
            : item
        )
      )
    } catch (err) {
      showAlert(err.message, 'error')
    }
  }

  const markAllAsRead = async () => {
    try {
      const response = await fetch(
        `${API_URL}/api/notifications/read-all`,
        {
          method: 'PATCH',
          headers: getHeaders(),
        }
      )

      if (!response.ok) {
        throw new Error('Unable to mark all as read.')
      }

      setNotifications((previous) =>
        previous.map((item) => ({ ...item, is_read: 1 }))
      )

      showAlert('All notifications marked as read.', 'success')
    } catch (err) {
      showAlert(err.message, 'error')
    }
  }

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
        `${API_URL}/api/notifications/${id}`,
        {
          method: 'DELETE',
          headers: getHeaders(),
        }
      )

      if (!response.ok) {
        throw new Error('Unable to delete notification.')
      }

      setNotifications((previous) =>
        previous.filter((item) => item.id !== id)
      )

      showAlert('Notification deleted.', 'success')
    } catch (err) {
      showAlert(err.message, 'error')
    }
  }

  const clearAll = async () => {
    if (!notifications.length) return

    const confirmed = await showConfirm({
      title: 'Clear all notifications?',
      message:
        'All notifications will be permanently deleted. This cannot be undone.',
      confirmText: 'Clear all',
      cancelText: 'Cancel',
      danger: true,
    })

    if (!confirmed) return

    try {
      const response = await fetch(
        `${API_URL}/api/notifications/clear-all`,
        {
          method: 'DELETE',
          headers: getHeaders(),
        }
      )

      if (!response.ok) {
        throw new Error('Unable to clear notifications.')
      }

      setNotifications([])
      seenIdsRef.current.clear()

      showAlert('All notifications cleared.', 'success')
    } catch (err) {
      showAlert(err.message, 'error')
    }
  }

  const categories = useMemo(() => {
    const set = new Set()

    notifications.forEach((item) => {
      if (item.category) set.add(item.category)
    })

    return [...set]
  }, [notifications])

  const filteredNotifications = notifications.filter((item) => {
    if (filter === 'read' && !isRead(item)) return false
    if (filter === 'unread' && isRead(item)) return false

    if (
      categoryFilter !== 'all' &&
      item.category !== categoryFilter
    ) {
      return false
    }

    return true
  })

  const unreadCount = notifications.filter(
    (item) => !isRead(item)
  ).length

  const getTypeIcon = (type) => {
    switch (String(type || '').toLowerCase()) {
      case 'success':
        return <CheckCircle2 className="text-green-500" size={21} />
      case 'warning':
        return <AlertTriangle className="text-amber-500" size={21} />
      case 'error':
        return <AlertCircle className="text-red-500" size={21} />
      default:
        return <Info className="text-blue-500" size={21} />
    }
  }

  const formatDateTime = (date) => {
    if (!date) return 'Unknown date'

    const parsed = new Date(date)

    if (Number.isNaN(parsed.getTime())) return 'Unknown date'

    const datePart = parsed.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
    })

    const timePart = parsed.toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })

    return `${datePart}, ${timePart}`
  }

  return (
    <div className="space-y-6">

      {/* PAGE HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-100 p-3 text-blue-600">
              <Bell size={24} />
            </div>

            <div>
              <h1 className="text-2xl font-bold text-slate-800">
                Notifications
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                View and manage CPCM system notifications.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => loadNotifications('manual')}
            disabled={refreshing}
            className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={refreshing ? 'animate-spin' : ''}
            />
            Refresh
          </button>

          <button
            type="button"
            onClick={markAllAsRead}
            disabled={unreadCount === 0}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CheckCheck size={16} />
            Mark all as read
          </button>

          <button
            type="button"
            onClick={clearAll}
            disabled={notifications.length === 0}
            className="flex items-center gap-2 rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
          >
            <Trash2 size={16} />
            Clear all
          </button>
        </div>
      </div>

      {/* STATISTICS */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Total Notifications</p>
          <p className="mt-2 text-2xl font-bold text-slate-800">
            {notifications.length}
          </p>
        </div>

        <div className="rounded-xl border border-blue-100 bg-blue-50 p-5">
          <p className="text-sm text-blue-600">Unread Notifications</p>
          <p className="mt-2 text-2xl font-bold text-blue-700">
            {unreadCount}
          </p>
        </div>

        <div className="rounded-xl border border-green-100 bg-green-50 p-5">
          <p className="text-sm text-green-600">Read Notifications</p>
          <p className="mt-2 text-2xl font-bold text-green-700">
            {notifications.length - unreadCount}
          </p>
        </div>
      </div>

      {/* FILTERS */}

      <div className="flex flex-wrap items-center justify-between gap-3">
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
              className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                filter === item.id
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {categories.length > 0 && (
            <select
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600"
            >
              <option value="all">All categories</option>
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          )}

          <p className="text-sm text-slate-500">
            Showing {filteredNotifications.length} notifications
          </p>
        </div>
      </div>

      {/* ERROR */}

      {error && (
        <div
          className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          role="alert"
        >
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {/* NOTIFICATION LIST */}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">

        {loading ? (
          <div className="flex items-center justify-center gap-3 p-12 text-sm text-slate-500">
            <RefreshCw size={20} className="animate-spin" />
            Loading notifications...
          </div>
        ) : filteredNotifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 text-center">
            <div className="mb-4 rounded-full bg-slate-100 p-5 text-slate-400">
              <Bell size={30} />
            </div>

            <h3 className="font-semibold text-slate-700">
              No notifications found
            </h3>

            <p className="mt-1 text-sm text-slate-500">
              Notifications will appear here when CPCM generates them.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredNotifications.map((item) => {
              const read = isRead(item)

              return (
                <div
                  key={item.id}
                  className={`flex flex-col gap-4 p-5 transition hover:bg-slate-50 sm:flex-row sm:items-start ${
                    !read ? 'bg-blue-50/40' : 'bg-white'
                  }`}
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100">
                    {getTypeIcon(item.type)}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-slate-800">
                        {item.title || 'System Notification'}
                      </h3>

                      {!read && (
                        <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700">
                          Unread
                        </span>
                      )}

                      {item.category && (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                          {item.category}
                        </span>
                      )}
                    </div>

                    <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">
                      {item.message || 'No additional details.'}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-500">
                      {item.pc_name && (
                        <span className="flex items-center gap-1">
                          <Monitor size={13} />
                          {item.pc_name}
                        </span>
                      )}

                      {item.ip_address && (
                        <span>IP: {item.ip_address}</span>
                      )}

                      {item.location && (
                        <span>{item.location}</span>
                      )}

                      <span className="flex items-center gap-1">
                        <Clock size={13} />
                        {formatDateTime(item.created_at)}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {!read && (
                      <button
                        type="button"
                        onClick={() => markAsRead(item.id)}
                        title="Mark as read"
                        aria-label="Mark as read"
                        className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600"
                      >
                        <Check size={17} />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => deleteNotification(item.id)}
                      title="Delete notification"
                      aria-label="Delete notification"
                      className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

export default Notifications