
import { useEffect, useState } from 'react'

import {
  LayoutDashboard,
  Monitor,
  Power,
  PackageCheck,
  Files,
  ChevronRight,
  Server,
  Circle,
  RefreshCw,
  MapPin,
  ClipboardList,
  Settings,
  Bell,
} from 'lucide-react'

const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '')

const menuItems = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'management', label: 'PC Management', icon: Monitor },
  { id: 'shutdown', label: 'Power Management', icon: Power },
  { id: 'software', label: 'Software Deployment', icon: PackageCheck },
  { id: 'files', label: 'File Distribution', icon: Files },
  { id: 'locations', label: 'Table Management', icon: MapPin },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'logs', label: 'Activity Logs', icon: ClipboardList },
  { id: 'settings', label: 'Settings', icon: Settings },
]

function Sidebar({ activePage = 'dashboard', onNavigate }) {
  const [serverStatus, setServerStatus] = useState('checking')
  const [lastChecked, setLastChecked] = useState(null)

  // ==================================================
  // CHECK BACKEND SERVER STATUS
  // ==================================================

  useEffect(() => {
    let isMounted = true
    let controller

    const checkServer = async () => {
      controller?.abort()
      controller = new AbortController()

      try {
        const response = await fetch(`${API_URL}/`, {
          signal: controller.signal,
          cache: 'no-store',
        })

        if (!response.ok) {
          throw new Error('Backend is unavailable')
        }

        if (isMounted) {
          setServerStatus('online')
          setLastChecked(new Date())
        }
      } catch (error) {
        if (error.name !== 'AbortError' && isMounted) {
          setServerStatus('offline')
          setLastChecked(new Date())
        }
      }
    }

    checkServer()

    const interval = setInterval(checkServer, 15000)

    return () => {
      isMounted = false
      clearInterval(interval)
      controller?.abort()
    }
  }, [])

  // ==================================================
  // SERVER STATUS CONFIGURATION
  // ==================================================

  const statusConfig = {
    checking: {
      label: 'Checking server...',
      description: 'Verifying API connection',
      color: 'text-amber-300',
    },
    online: {
      label: 'Server Online',
      description: 'API connection established',
      color: 'text-emerald-300',
    },
    offline: {
      label: 'Server Offline',
      description: 'Unable to reach the API',
      color: 'text-rose-300',
    },
  }

  const currentStatus = statusConfig[serverStatus]

  // ==================================================
  // MANUAL SERVER CHECK
  // ==================================================

  const handleCheckServer = async () => {
    setServerStatus('checking')

    try {
      const response = await fetch(`${API_URL}/`, {
        cache: 'no-store',
      })

      if (!response.ok) {
        throw new Error('Server unavailable')
      }

      setServerStatus('online')
    } catch {
      setServerStatus('offline')
    } finally {
      setLastChecked(new Date())
    }
  }

  // ==================================================
  // SIDEBAR UI
  // ==================================================

  return (
    <aside className="flex h-full min-h-0 w-full flex-col overflow-hidden border-r border-cyan-300/15 bg-gradient-to-b from-slate-950 via-blue-950 to-indigo-950 text-white">

      {/* Branding */}
      <div className="relative flex shrink-0 flex-col items-center overflow-hidden border-b border-white/10 px-5 pb-6 pt-7 text-center">

        <div className="pointer-events-none absolute -left-12 top-0 h-32 w-32 rounded-full bg-cyan-500/15 blur-3xl" />

        <div className="pointer-events-none absolute -right-12 bottom-0 h-32 w-32 rounded-full bg-fuchsia-500/15 blur-3xl" />

        <div className="relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-2xl border border-cyan-200/50 bg-white p-2 shadow-xl shadow-cyan-950/30 ring-4 ring-cyan-300/10">
          <img
            src="/cpcm-logo.png"
            alt="CPCM Logo"
            className="h-full w-full object-contain"
            onError={(event) => {
              event.currentTarget.style.display = 'none'

              const container = event.currentTarget.parentElement

              if (container) {
                container.textContent = 'C'
                container.classList.add(
                  'text-6xl',
                  'font-extrabold',
                  'text-blue-600'
                )
              }
            }}
          />
        </div>

        <h1 className="relative mt-5 text-3xl font-extrabold tracking-[0.16em]">
          C<span className="text-cyan-300">P</span>CM
        </h1>

        <p className="relative mt-3 max-w-[220px] text-xs leading-5 tracking-wide text-blue-100/70">
          Centralized PC Management System
        </p>

        <div className="relative mt-4 flex items-center gap-2 rounded-full border border-cyan-300/20 bg-white/[0.06] px-3 py-1.5">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />

          <span className="text-[10px] font-medium tracking-wide text-cyan-100">
            LAB MANAGEMENT PORTAL
          </span>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain [scrollbar-color:#334155_transparent] [scrollbar-width:thin]">

        <div className="shrink-0 px-5 pb-2 pt-6">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-100/45">
            Main Menu
          </p>
        </div>

        <nav
          className="space-y-1.5 px-3 pb-5"
          aria-label="Main navigation"
        >
          {menuItems.map((item) => {
            const isActive = activePage === item.id
            const Icon = item.icon

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate?.(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`group relative flex min-h-[48px] w-full items-center gap-3 overflow-hidden rounded-xl px-3 py-2.5 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
                  isActive
                    ? 'border border-cyan-300/20 bg-gradient-to-r from-cyan-500/25 via-blue-500/25 to-indigo-500/25 font-semibold text-white shadow-lg shadow-blue-950/20'
                    : 'border border-transparent font-medium text-slate-300/75 hover:border-white/10 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                {isActive && (
                  <span className="absolute bottom-2 left-0 top-2 w-[3px] rounded-r-full bg-gradient-to-b from-cyan-300 to-blue-400" />
                )}

                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors ${
                    isActive
                      ? 'bg-gradient-to-br from-cyan-300/25 to-blue-400/20 text-cyan-200 ring-1 ring-cyan-200/20'
                      : 'bg-white/[0.05] text-slate-400 group-hover:bg-blue-400/10 group-hover:text-cyan-200'
                  }`}
                >
                  <Icon size={19} strokeWidth={1.9} />
                </span>

                <span className="min-w-0 flex-1 text-[13px] leading-5">
                  {item.label}
                </span>

                {isActive && (
                  <ChevronRight
                    size={16}
                    className="shrink-0 text-cyan-200"
                  />
                )}
              </button>
            )
          })}
        </nav>
      </div>

      {/* Backend Status */}
      <div className="shrink-0 border-t border-cyan-300/15 bg-slate-950/35 p-4">

        <div className="rounded-xl border border-white/10 bg-white/[0.045] p-3.5 shadow-lg shadow-black/10 backdrop-blur-xl">

          <div className="flex items-center gap-2.5">

            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-blue-300/10 bg-gradient-to-br from-cyan-400/15 to-blue-500/15">
              <Server size={17} className="text-cyan-300" />
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-100">
                Backend Server
              </p>

              <p
                className={`mt-1 text-[11px] font-medium ${currentStatus.color}`}
              >
                {currentStatus.label}
              </p>
            </div>

            <Circle
              size={9}
              fill="currentColor"
              className={currentStatus.color}
            />
          </div>

          <div className="mt-3 rounded-lg border border-white/[0.06] bg-black/20 px-3 py-2">
            <p className="truncate font-mono text-[11px] text-blue-100/65">
              {API_URL}
            </p>
          </div>

          <div className="mt-2 flex items-center justify-between gap-2">

            <p className="text-[10px] leading-4 text-slate-400">
              {lastChecked
                ? `Checked ${lastChecked.toLocaleTimeString()}`
                : currentStatus.description}
            </p>

            <button
              type="button"
              title="Check server again"
              aria-label="Check server again"
              onClick={handleCheckServer}
              className="rounded-md p-1.5 text-slate-400 transition hover:bg-cyan-300/10 hover:text-cyan-200 focus:outline-none focus:ring-2 focus:ring-cyan-400"
            >
              <RefreshCw size={13} />
            </button>
          </div>
        </div>

        <p className="mt-3 text-center text-[10px] text-blue-100/40">
          CPCM · Centralized PC Management
        </p>
      </div>
    </aside>
  )
}

export default Sidebar
