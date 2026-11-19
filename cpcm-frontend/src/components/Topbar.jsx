
import { useState, useEffect } from 'react'
import {
  LogOut,
  ShieldCheck,
  RefreshCw,
  CalendarDays,
  Clock,
} from 'lucide-react'

function Topbar({
  title = 'Dashboard',
  onLogout,
  onRefresh,
  adminName = 'Administrator',
}) {
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [currentTime, setCurrentTime] = useState(new Date())

  // Update date and time every second
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date())
    }, 1000)

    return () => clearInterval(timer)
  }, [])

  const initials = adminName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()

  const formattedDate = currentTime.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })

  const formattedTime = currentTime.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  })

  const handleRefresh = async () => {
    if (isRefreshing) return

    setIsRefreshing(true)

    try {
      if (typeof onRefresh === 'function') {
        await onRefresh()
      } else {
        console.warn('Refresh function was not provided by App.jsx.')
      }
    } catch (error) {
      console.error('Failed to refresh CPCM data:', error)
    } finally {
      setIsRefreshing(false)
    }
  }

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

        {/* Live Date and Time */}
        <div className="hidden items-center gap-3 rounded-xl border border-cyan-300/20 bg-white/[0.07] px-3 py-2 backdrop-blur-lg sm:flex">

          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-400/10 text-cyan-300">
            <CalendarDays size={17} />
          </div>

          <div>
            <p className="text-xs font-medium text-slate-300">
              {formattedDate}
            </p>

            <p className="mt-0.5 flex items-center gap-1.5 text-sm font-bold tabular-nums text-cyan-200">
              <Clock size={13} />
              {formattedTime}
            </p>
          </div>
        </div>

        {/* Refresh Button */}
        <button
          type="button"
          onClick={handleRefresh}
          disabled={isRefreshing}
          aria-label="Refresh system data"
          title="Refresh system data"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-300/20 bg-white/[0.07] text-cyan-100 backdrop-blur-lg transition hover:border-cyan-300/50 hover:bg-cyan-300/15 hover:text-white focus:outline-none focus:ring-2 focus:ring-cyan-400 disabled:cursor-wait disabled:opacity-70"
        >
          <RefreshCw
            size={19}
            strokeWidth={1.8}
            className={isRefreshing ? 'animate-spin' : ''}
          />
        </button>

        {/* Admin Profile */}
        <div className="hidden items-center gap-3 border-l border-white/15 pl-3 sm:flex sm:pl-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-cyan-300/40 bg-gradient-to-br from-cyan-400/20 to-blue-500/30 text-sm font-bold text-cyan-200 shadow-sm shadow-cyan-500/10">
            {initials || 'AD'}
          </div>

          <div className="hidden min-w-0 md:block">
            <p className="max-w-32 truncate text-sm font-semibold text-white">
              {adminName}
            </p>

            <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-300">
              <ShieldCheck
                size={12}
                className="text-emerald-300"
              />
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
          <span>Logout</span>
        </button>

      </div>
    </header>
  )
}

export default Topbar
