import { useState, useEffect, useCallback, useRef, memo } from 'react'

import {
  LogOut,
  ShieldCheck,
  RefreshCw,
  CalendarDays,
  Clock,
  Bell,
  CheckCheck,
  X,
  Info,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  ExternalLink,
} from 'lucide-react'

const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '')

const POLL_INTERVAL_MS = 30000

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const readStoredToken = () => {
  try {
    return localStorage.getItem('authToken') || localStorage.getItem('token')
  } catch {
    return null
  }
}

const isNotificationRead = (notification) =>
  notification?.is_read === true ||
  notification?.is_read === 1 ||
  notification?.isRead === true

const formatNotificationDate = (date) => {
  if (!date) return ''
  const parsed = new Date(date)
  if (Number.isNaN(parsed.getTime())) return ''

  return parsed.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const getNotificationIcon = (type) => {
  switch (String(type || 'info').toLowerCase()) {
    case 'success':
      return <CheckCircle2 size={18} className="text-emerald-500" />
    case 'warning':
      return <AlertTriangle size={18} className="text-amber-500" />
    case 'error':
      return <AlertCircle size={18} className="text-rose-500" />
    default:
      return <Info size={18} className="text-cyan-600" />
  }
}

/* ------------------------------------------------------------------ */
/* Live clock (own component so the per-second tick does not           */
/* re-render the whole topbar and the notification dropdown)           */
/* ------------------------------------------------------------------ */

const LiveClock = memo(function LiveClock() {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  const formattedDate = now.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })

  const formattedTime = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  })

  return (
    <div className="hidden items-center gap-3 rounded-xl border border-cyan-300/20 bg-white/[0.07] px-3 py-2 backdrop-blur-lg sm:flex">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-400/10 text-cyan-300">
        <CalendarDays size={17} />
      </div>

      <div>
        <p className="text-xs font-medium text-slate-300">{formattedDate}</p>

        <p className="mt-0.5 flex items-center gap-1.5 text-sm font-bold tabular-nums text-cyan-200">
          <Clock size={13} />
          {formattedTime}
        </p>
      </div>
    </div>
  )
})

/* ------------------------------------------------------------------ */
/* Topbar                                                              */
/* ------------------------------------------------------------------ */

function Topbar({
  title = 'Dashboard',
  onLogout,
  onSyncMeshCentral,
  adminName = 'Administrator',
  authToken,
  onViewNotifications,
}) {
  const [isSyncingMeshCentral, setIsSyncingMeshCentral] = useState(false)
  const [meshSyncStatus, setMeshSyncStatus] = useState('idle')
  const [lastMeshSync, setLastMeshSync] = useState(null)
  const [meshSyncMessage, setMeshSyncMessage] = useState('')

  // Automatically dismiss sync feedback after a short, readable interval.
  useEffect(() => {
    if (meshSyncStatus === 'idle' || meshSyncStatus === 'syncing') return undefined

    const timeout = setTimeout(() => {
      setMeshSyncStatus('idle')
      setMeshSyncMessage('')
    }, meshSyncStatus === 'error' ? 4500 : 2800)

    return () => clearTimeout(timeout)
  }, [meshSyncStatus, meshSyncMessage])

  const [showNotifications, setShowNotifications] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loadingNotifications, setLoadingNotifications] = useState(false)
  const [notificationError, setNotificationError] = useState('')

  const notificationRef = useRef(null)
  const bellButtonRef = useRef(null)
  const abortRef = useRef(null)
  const sessionExpiredRef = useRef(false)

  // Authentication headers
  const getAuthHeaders = useCallback(() => {
    const token = authToken || readStoredToken()

    return {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    }
  }, [authToken])

  // A new token means a new session: allow polling again
  useEffect(() => {
    sessionExpiredRef.current = false
  }, [authToken])

  // Close dropdown on outside click / Escape
  useEffect(() => {
    if (!showNotifications) return undefined

    const handleOutsideClick = (event) => {
      if (
        notificationRef.current &&
        !notificationRef.current.contains(event.target)
      ) {
        setShowNotifications(false)
      }
    }

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setShowNotifications(false)
        bellButtonRef.current?.focus()
      }
    }

    document.addEventListener('pointerdown', handleOutsideClick)
    document.addEventListener('keydown', handleEscape)

    return () => {
      document.removeEventListener('pointerdown', handleOutsideClick)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [showNotifications])

  // Fetch notifications (list and unread count are independent, so one
  // failing does not throw away the other)
  const fetchNotifications = useCallback(async () => {
    const token = authToken || readStoredToken()

    if (!token || sessionExpiredRef.current) return

    // Cancel any request still in flight
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    const headers = getAuthHeaders()
    const { signal } = controller

    try {
      setLoadingNotifications(true)
      setNotificationError('')

      const [listResult, countResult] = await Promise.allSettled([
        fetch(`${API_URL}/api/notifications?limit=5&page=1`, {
          method: 'GET',
          headers,
          signal,
        }),
        fetch(`${API_URL}/api/notifications/unread-count`, {
          method: 'GET',
          headers,
          signal,
        }),
      ])

      if (signal.aborted) return

      const listResponse =
        listResult.status === 'fulfilled' ? listResult.value : null
      const countResponse =
        countResult.status === 'fulfilled' ? countResult.value : null

      if (listResponse?.status === 401 || countResponse?.status === 401) {
        sessionExpiredRef.current = true
        throw new Error('Your session has expired. Please log in again.')
      }

      if (!listResponse?.ok) {
        throw new Error('Unable to load notifications.')
      }

      const listData = await listResponse.json()

      const list = Array.isArray(listData)
        ? listData
        : listData.notifications || listData.data || []

      if (signal.aborted) return

      setNotifications(Array.isArray(list) ? list : [])

      let count = null

      if (countResponse?.ok) {
        const countData = await countResponse.json()
        const parsed = Number(
          countData.count ??
            countData.unreadCount ??
            countData.unread_count ??
            0
        )
        count = Number.isFinite(parsed) ? parsed : null
      }

      if (signal.aborted) return

      // Fallback: count unread items in the loaded list
      setUnreadCount(
        count ?? list.filter((item) => !isNotificationRead(item)).length
      )
    } catch (error) {
      if (error?.name === 'AbortError' || signal.aborted) return

      console.error('Notification loading error:', error)
      setNotificationError(error.message || 'Failed to load notifications.')
    } finally {
      if (!signal.aborted) {
        setLoadingNotifications(false)
      }
    }
  }, [authToken, getAuthHeaders])

  // Initial load + polling (paused while the tab is hidden)
  useEffect(() => {
    fetchNotifications()

    const interval = setInterval(() => {
      if (!document.hidden) fetchNotifications()
    }, POLL_INTERVAL_MS)

    const handleVisibility = () => {
      if (!document.hidden) fetchNotifications()
    }

    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', handleVisibility)
      abortRef.current?.abort()
    }
  }, [fetchNotifications])

  const handleNotificationToggle = () => {
    const next = !showNotifications
    setShowNotifications(next)
    if (next) fetchNotifications()
  }

  const closeNotifications = () => setShowNotifications(false)

  // Mark one notification as read (optimistic, rolls back on failure)
  const handleMarkAsRead = async (notificationId) => {
    const target = notifications.find((item) => item.id === notificationId)

    if (!target || isNotificationRead(target)) return

    setNotifications((previous) =>
      previous.map((item) =>
        item.id === notificationId
          ? { ...item, is_read: 1, isRead: true }
          : item
      )
    )
    setUnreadCount((previous) => Math.max(0, previous - 1))

    try {
      const response = await fetch(
        `${API_URL}/api/notifications/${notificationId}/read`,
        { method: 'PATCH', headers: getAuthHeaders() }
      )

      if (!response.ok) {
        throw new Error('Unable to mark notification as read.')
      }
    } catch (error) {
      console.error('Mark notification as read error:', error)

      // Roll back
      setNotifications((previous) =>
        previous.map((item) =>
          item.id === notificationId ? { ...target } : item
        )
      )
      setUnreadCount((previous) => previous + 1)
    }
  }

  // Mark all notifications as read
  const handleMarkAllAsRead = async () => {
    const snapshot = notifications
    const previousCount = unreadCount

    setNotifications((previous) =>
      previous.map((item) => ({ ...item, is_read: 1, isRead: true }))
    )
    setUnreadCount(0)

    try {
      const response = await fetch(`${API_URL}/api/notifications/read-all`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
      })

      if (!response.ok) {
        throw new Error('Unable to mark all notifications as read.')
      }
    } catch (error) {
      console.error('Mark all notifications as read error:', error)

      setNotifications(snapshot)
      setUnreadCount(previousCount)
    }
  }

  // Trigger the backend MeshCentral sync from the global top bar.
  // If App.jsx provides the existing PC Management handler, reuse it;
  // otherwise call the CPCM manual-sync API directly.
  const handleMeshCentralSync = async () => {
    if (isSyncingMeshCentral) return

    setIsSyncingMeshCentral(true)
    setMeshSyncStatus('syncing')
    setMeshSyncMessage('Synchronizing PCs with MeshCentral...')

    try {
      let result

      if (typeof onSyncMeshCentral === 'function') {
        result = await onSyncMeshCentral()
      } else {
        const response = await fetch(`${API_URL}/api/pcs/sync-meshcentral`, {
          method: 'POST',
          headers: getAuthHeaders(),
        })

        const data = await response.json().catch(() => ({}))
        if (!response.ok) {
          throw new Error(
            data.message || data.error || `MeshCentral sync failed (${response.status}).`
          )
        }
        result = data
      }

      // Let pages such as PC Management reload their PC data after sync.
      window.dispatchEvent(
        new CustomEvent('cpcm:meshcentral-synced', { detail: result || {} })
      )

      setMeshSyncStatus('success')
      setMeshSyncMessage('MeshCentral synchronization completed successfully.')
      setLastMeshSync(new Date())
    } catch (error) {
      console.error('MeshCentral synchronization failed:', error)
      setMeshSyncStatus('error')
      setMeshSyncMessage(error?.message || 'MeshCentral synchronization failed.')
    } finally {
      setIsSyncingMeshCentral(false)
    }
  }

  // adminName can be null/non-string even though it has a default
  const displayName = String(adminName || '').trim() || 'Administrator'

  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()

  const showErrorState = Boolean(notificationError) && notifications.length === 0
  const showErrorBanner = Boolean(notificationError) && notifications.length > 0

  return (
    <header className="sticky top-0 z-30 flex min-h-[76px] w-full items-center justify-between gap-3 border-b border-cyan-300/15 bg-gradient-to-r from-slate-950 via-blue-950 to-indigo-950 px-4 py-3 text-white shadow-lg shadow-blue-950/20 backdrop-blur-2xl sm:px-6 lg:px-8">
      {/* Page Title */}
      <div className="min-w-0 flex-1">
        <h1 className="flex min-w-0 items-center gap-2 text-lg font-bold sm:text-2xl">
          <span className="shrink-0 tracking-tight text-white">
            C<span className="text-cyan-300">P</span>CM
          </span>

          <span className="shrink-0 text-white/30">/</span>

          <span className="truncate bg-gradient-to-r from-cyan-300 via-blue-300 to-fuchsia-300 bg-clip-text text-transparent">
            {title}
          </span>
        </h1>

        <p className="mt-1 truncate text-xs text-slate-300 sm:text-sm">
          Centralized PC Management System
        </p>
      </div>

      {/* Header Actions */}
      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <LiveClock />

        {/* Notification Bell and Dropdown */}
        <div ref={notificationRef} className="sm:relative">
          <button
            ref={bellButtonRef}
            type="button"
            onClick={handleNotificationToggle}
            aria-label={
              unreadCount > 0
                ? `Notifications, ${unreadCount} unread`
                : 'Notifications'
            }
            aria-expanded={showNotifications}
            aria-haspopup="true"
            title="Notifications"
            className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-300/20 bg-white/[0.07] text-cyan-100 backdrop-blur-lg transition hover:border-cyan-300/50 hover:bg-cyan-300/15 hover:text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
          >
            <Bell size={19} strokeWidth={1.8} />

            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-slate-950 bg-rose-500 px-1 text-[10px] font-bold text-white shadow-lg">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div
              role="dialog"
              aria-label="Notifications"
              /* Mobile: pinned under the header so it never runs off-screen.
                 sm and up: anchored to the bell. */
              className="fixed inset-x-3 top-[84px] z-50 overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-800 shadow-2xl shadow-black/30 sm:absolute sm:inset-x-auto sm:right-0 sm:top-14 sm:w-[360px]"
            >
              {/* Dropdown Header */}
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Notifications
                  </h3>

                  <p className="mt-0.5 text-xs text-slate-500">
                    {unreadCount} unread notification
                    {unreadCount !== 1 ? 's' : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllAsRead}
                      title="Mark all as read"
                      className="flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-cyan-700 transition hover:bg-cyan-50"
                    >
                      <CheckCheck size={15} />
                      <span className="hidden sm:inline">Read all</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={closeNotifications}
                    aria-label="Close"
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-200 hover:text-slate-900"
                  >
                    <X size={17} />
                  </button>
                </div>
              </div>

              {/* Inline error when we still have older data to show */}
              {showErrorBanner && (
                <div className="flex items-center justify-between gap-2 border-b border-rose-100 bg-rose-50 px-4 py-2 text-xs text-rose-700">
                  <span className="truncate">{notificationError}</span>
                  <button
                    type="button"
                    onClick={fetchNotifications}
                    className="shrink-0 font-semibold underline"
                  >
                    Retry
                  </button>
                </div>
              )}

              {/* Notification List */}
              <div className="max-h-[380px] overflow-y-auto">
                {loadingNotifications &&
                  notifications.length === 0 &&
                  !notificationError && (
                    <div className="flex flex-col items-center justify-center py-10">
                      <RefreshCw
                        size={22}
                        className="animate-spin text-cyan-600"
                      />
                      <p className="mt-3 text-xs text-slate-500">
                        Loading notifications...
                      </p>
                    </div>
                  )}

                {showErrorState && (
                  <div className="px-4 py-8 text-center">
                    <AlertCircle
                      size={25}
                      className="mx-auto text-rose-500"
                    />

                    <p className="mt-2 text-sm font-medium text-slate-700">
                      Unable to load notifications
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      {notificationError}
                    </p>

                    <button
                      type="button"
                      onClick={fetchNotifications}
                      className="mt-3 rounded-lg bg-cyan-50 px-3 py-2 text-xs font-semibold text-cyan-700 hover:bg-cyan-100"
                    >
                      Try again
                    </button>
                  </div>
                )}

                {!loadingNotifications &&
                  !notificationError &&
                  notifications.length === 0 && (
                    <div className="flex flex-col items-center justify-center px-4 py-10">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100">
                        <Bell size={22} className="text-slate-400" />
                      </div>

                      <p className="mt-3 text-sm font-semibold text-slate-700">
                        No notifications
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        You are all caught up!
                      </p>
                    </div>
                  )}

                {notifications.map((notification, index) => {
                  const isRead = isNotificationRead(notification)

                  return (
                    <button
                      key={notification.id ?? index}
                      type="button"
                      onClick={() => handleMarkAsRead(notification.id)}
                      className={`flex w-full gap-3 border-b border-slate-100 px-4 py-3 text-left transition hover:bg-slate-50 ${
                        !isRead ? 'bg-cyan-50/60' : 'bg-white'
                      }`}
                    >
                      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100">
                        {getNotificationIcon(notification.type)}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate text-sm font-semibold text-slate-800">
                            {notification.title || 'Notification'}
                          </p>

                          {!isRead && (
                            <span
                              className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-cyan-500"
                              aria-label="Unread"
                            />
                          )}
                        </div>

                        <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-600">
                          {notification.message || 'No additional details.'}
                        </p>

                        <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] text-slate-400">
                          {notification.category && (
                            <span className="rounded-md bg-slate-100 px-2 py-1 font-medium text-slate-500">
                              {notification.category}
                            </span>
                          )}

                          <span>
                            {formatNotificationDate(
                              notification.created_at || notification.createdAt
                            )}
                          </span>
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>

              {/* Dropdown Footer */}
              <div className="border-t border-slate-200 bg-slate-50 p-3">
                <button
                  type="button"
                  onClick={() => {
                    closeNotifications()

                    if (typeof onViewNotifications === 'function') {
                      onViewNotifications()
                    }
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800"
                >
                  View all notifications
                  <ExternalLink size={14} />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Global MeshCentral Sync Button */}
        <div className="relative">
          <button
            type="button"
            onClick={handleMeshCentralSync}
            disabled={isSyncingMeshCentral}
            aria-label="Refresh MeshCentral devices"
            title={meshSyncMessage || 'Refresh PC data from MeshCentral'}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-cyan-300/25 bg-cyan-400/10 px-3 text-sm font-semibold text-cyan-100 backdrop-blur-lg transition hover:border-cyan-300/60 hover:bg-cyan-300/20 hover:text-white focus:outline-none focus:ring-2 focus:ring-cyan-400 disabled:cursor-wait disabled:opacity-70 sm:px-3.5"
          >
            <RefreshCw
              size={17}
              strokeWidth={1.9}
              className={isSyncingMeshCentral ? 'animate-spin' : ''}
            />
            <span>
              {isSyncingMeshCentral ? 'Refreshing...' : 'Refresh'}
            </span>
          </button>

          {meshSyncStatus !== 'idle' && (
            <div
              role="status"
              aria-live="polite"
              className={`fixed right-4 top-20 z-[60] flex w-[min( calc(100vw-2rem), 360px)] items-start gap-3 rounded-2xl border px-4 py-3 text-sm shadow-2xl shadow-slate-950/15 backdrop-blur-xl transition-all duration-300 ${
                meshSyncStatus === 'success'
                  ? 'border-emerald-200/80 bg-white/95 text-emerald-800'
                  : meshSyncStatus === 'error'
                    ? 'border-rose-200/80 bg-white/95 text-rose-700'
                    : 'border-cyan-200/80 bg-white/95 text-slate-700'
              }`}
            >
              <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                meshSyncStatus === 'success'
                  ? 'bg-emerald-100 text-emerald-600'
                  : meshSyncStatus === 'error'
                    ? 'bg-rose-100 text-rose-600'
                    : 'bg-cyan-100 text-cyan-700'
              }`}>
                {meshSyncStatus === 'success' ? (
                  <CheckCircle2 size={18} />
                ) : meshSyncStatus === 'error' ? (
                  <AlertCircle size={18} />
                ) : (
                  <RefreshCw size={18} className="animate-spin" />
                )}
              </span>

              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {meshSyncStatus === 'success'
                    ? 'Refresh completed'
                    : meshSyncStatus === 'error'
                      ? 'Refresh failed'
                      : 'Refreshing MeshCentral'}
                </p>
                <p className="mt-0.5 text-xs leading-5 opacity-80">
                  {meshSyncMessage}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setMeshSyncStatus('idle')
                  setMeshSyncMessage('')
                }}
                aria-label="Dismiss message"
                className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={16} />
              </button>
            </div>
          )}
        </div>

        {/* Admin Profile */}
        <div className="hidden items-center gap-3 border-l border-white/15 pl-3 sm:flex sm:pl-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-cyan-300/40 bg-gradient-to-br from-cyan-400/20 to-blue-500/30 text-sm font-bold text-cyan-200 shadow-sm shadow-cyan-500/10">
            {initials || 'AD'}
          </div>

          <div className="hidden min-w-0 md:block">
            <p className="max-w-32 truncate text-sm font-semibold text-white">
              {displayName}
            </p>

            <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-300">
              <ShieldCheck size={12} className="text-emerald-300" />
              System Admin
            </p>
          </div>
        </div>

        {/* Logout */}
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 text-sm font-semibold text-rose-200 transition hover:border-rose-400/60 hover:bg-rose-600 hover:text-white focus:outline-none focus:ring-2 focus:ring-rose-400 sm:px-4"
          aria-label="Logout"
          title="Logout"
        >
          <LogOut size={17} />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </div>
    </header>
  )
}

export default Topbar