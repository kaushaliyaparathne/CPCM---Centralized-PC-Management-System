import { useEffect, useMemo, useState } from 'react'

import {
  Monitor,
  MonitorCheck,
  MonitorX,
  MapPin,
  ArrowRight,
  Computer,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
} from 'lucide-react'

// ==========================================
// API CONFIGURATION
// ==========================================

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '')

const LOCATION_API_URL =
  import.meta.env.VITE_LOCATION_API_URL || `${API_BASE_URL}/api/tables`

const REFRESH_MS = 5000
const NOT_ASSIGNED = 'Not assigned'

// ==========================================
// DASHBOARD SLIDES
// ==========================================

const slides = [
  {
    title: 'Welcome to CPCM Dashboard',
    description:
      'Manage computers and monitor registered PC status from one place.',
    image:
      'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1400&q=80',
  },
  {
    title: 'Centralized PC Management',
    description:
      'View registered computers and manage your computer lab efficiently.',
    image:
      'https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=1400&q=80',
  },
  {
    title: 'Monitor Your Lab PCs',
    description:
      'Check computer availability and keep track of your registered devices.',
    image:
      'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1400&q=80',
  },
]

// ==========================================
// COMMON CPCM CARD DESIGN
// ==========================================

const commonCard =
  'rounded-xl border border-slate-200 bg-white shadow-sm transition-all duration-200 dark:border-slate-700 dark:bg-slate-800'

const cellClass = 'px-3 py-2.5 align-middle'

// ==========================================
// STAT CARDS
// ==========================================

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
  red: {
    card: 'border-rose-100 bg-rose-50 dark:border-rose-500/20 dark:bg-rose-500/10',
    icon: 'bg-white text-rose-600 dark:bg-rose-500/20 dark:text-rose-300',
    text: 'text-rose-700 dark:text-rose-300',
    bar: 'bg-rose-500',
    track: 'bg-rose-100 dark:bg-rose-500/20',
  },
  purple: {
    card: 'border-violet-100 bg-violet-50 dark:border-violet-500/20 dark:bg-violet-500/10',
    icon: 'bg-white text-violet-600 dark:bg-violet-500/20 dark:text-violet-300',
    text: 'text-violet-700 dark:text-violet-300',
    bar: 'bg-violet-500',
    track: 'bg-violet-100 dark:bg-violet-500/20',
  },
}

const EMPTY_LIST = []

const normalize = (value) => String(value ?? '').trim().toLowerCase()

// ==========================================
// PC FIELD HELPERS
// ==========================================

function normalizePC(pc = {}) {
  return {
    ...pc,
    pc_name:
      pc.pc_name ||
      pc.name ||
      pc.hostname ||
      pc.computerName ||
      pc.computer_name ||
      'Unnamed PC',
    ip_address: pc.ip_address || pc.ip || pc.ipAddress || '—',
    location:
      pc.location || pc.department || pc.table_name || pc.table || '—',
    os: pc.os || pc.operating_system || pc.operatingSystem || '—',
  }
}

function formatLastSeenParts(value) {
  if (!value) return { date: 'Never', time: '', full: 'Never' }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    const raw = String(value).trim().replace('T', ' ')
    const [datePart, ...rest] = raw.split(/\s+/)

    return {
      date: datePart || raw,
      time: rest.join(' ').slice(0, 11),
      full: raw,
    }
  }

  return {
    date: date.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
    }),
    time: date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }),
    full: date.toLocaleString(),
  }
}

function lastSeenTime(pc) {
  const time = new Date(pc?.last_seen ?? 0).getTime()

  return Number.isNaN(time) ? 0 : time
}

// ==========================================
// SLOT HELPERS
// ==========================================

const SLOT_VALUE_FIELDS = [
  'position_slot',
  'slot_number',
  'slot_no',
  'slot',
  'slot_label',
  'position',
  'table_slot',
  'seat_number',
  'seat',
]

const PC_ID_FIELDS = ['pc_id', 'computer_id', 'computerId', 'pcId']
const PC_NAME_FIELDS = ['pc_name', 'pcName', 'computer_name', 'computerName']
const PC_IP_FIELDS = ['ip_address', 'ipAddress', 'pc_ip']

function pickField(obj, fields) {
  for (const field of fields) {
    const value = obj?.[field]

    if (
      value !== undefined &&
      value !== null &&
      String(value).trim() !== ''
    ) {
      return value
    }
  }

  return null
}

function formatSlot(raw) {
  if (raw === null || raw === undefined) return NOT_ASSIGNED

  const text = String(raw).trim()

  if (!text) return NOT_ASSIGNED

  if (/^\d+$/.test(text)) {
    const number = Number(text)

    return number > 0
      ? `Slot ${String(number).padStart(2, '0')}`
      : NOT_ASSIGNED
  }

  return text
}

function buildSlotLookup(payload) {
  const byId = new Map()
  const byName = new Map()
  const byIp = new Map()

  const visit = (node, depth = 0) => {
    if (!node || typeof node !== 'object' || depth > 6) return

    if (Array.isArray(node)) {
      node.forEach((item) => visit(item, depth + 1))
      return
    }

    const slot = pickField(node, SLOT_VALUE_FIELDS)

    if (slot !== null) {
      const nested = node.pc || node.computer || {}

      const id =
        pickField(node, PC_ID_FIELDS) ?? pickField(nested, ['id'])

      const name =
        pickField(node, PC_NAME_FIELDS) ??
        pickField(nested, PC_NAME_FIELDS)

      const ip =
        pickField(node, PC_IP_FIELDS) ??
        pickField(nested, PC_IP_FIELDS)

      if (id !== null) byId.set(String(id), slot)

      if (name !== null) {
        byName.set(String(name).trim().toLowerCase(), slot)
      }

      if (ip !== null) byIp.set(String(ip).trim(), slot)
    }

    Object.values(node).forEach((value) => visit(value, depth + 1))
  }

  visit(payload)

  return { byId, byName, byIp }
}

function findSlotForPC(pc, lookup) {
  if (!lookup) return null

  const name = String(pc.pc_name || pc.name || pc.hostname || '')
    .trim()
    .toLowerCase()

  const ip = String(pc.ip_address || pc.ip || '').trim()

  if (pc.id != null && lookup.byId.has(String(pc.id))) {
    return lookup.byId.get(String(pc.id))
  }

  if (name && lookup.byName.has(name)) {
    return lookup.byName.get(name)
  }

  if (ip && lookup.byIp.has(ip)) {
    return lookup.byIp.get(ip)
  }

  return null
}

// ==========================================
// AUTH TOKEN
//
// Looks for the login token in this order:
//   1. the authToken prop (passed from App.jsx)
//   2. well-known keys in localStorage, then sessionStorage
//   3. any storage key whose name contains "token"
//
// Values saved as JSON (for example {"token":"..."}) and
// values with quotes or a "Bearer " prefix are cleaned up.
// ==========================================

const TOKEN_KEYS = [
  'authToken',
  'token',
  'accessToken',
  'access_token',
  'jwt',
  'cpcm_token',
  'cpcmToken',
  'userToken',
]

function cleanToken(value) {
  if (value === null || value === undefined) return ''

  let text = String(value).trim()

  if (!text) return ''

  // JSON value, e.g. {"token":"abc"}
  if (text.startsWith('{')) {
    try {
      const parsed = JSON.parse(text)

      text = String(
        parsed?.token ||
          parsed?.accessToken ||
          parsed?.access_token ||
          '',
      ).trim()
    } catch {
      return ''
    }
  }

  return text
    .replace(/^["']|["']$/g, '')
    .replace(/^Bearer\s+/i, '')
    .trim()
}

function readTokenFromStorage(storage) {
  try {
    for (const key of TOKEN_KEYS) {
      const token = cleanToken(storage.getItem(key))

      if (token) return token
    }

    // Fallback: any key that looks like a token key.
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i)

      if (key && /token/i.test(key)) {
        const token = cleanToken(storage.getItem(key))

        if (token) return token
      }
    }
  } catch {
    // Storage may be blocked.
  }

  return ''
}

function getAuthToken(authToken) {
  return (
    cleanToken(authToken) ||
    readTokenFromStorage(window.localStorage) ||
    readTokenFromStorage(window.sessionStorage) ||
    ''
  )
}

// ==========================================
// PC ID SORT HELPER
// ==========================================

// Sort numerically: 1, 2, 3, 4, 10
// Prefer display_id, otherwise use database id.
function getPCSortId(pc) {
  const value = pc.display_id ?? pc.id

  if (value === null || value === undefined || String(value).trim() === '') {
    return null
  }

  const number = Number(value)

  return Number.isFinite(number) ? number : null
}

function sortPCsById(a, b) {
  const idA = getPCSortId(a)
  const idB = getPCSortId(b)

  if (idA !== null && idB !== null) {
    return idA - idB
  }

  if (idA !== null) return -1
  if (idB !== null) return 1

  return String(a.display_id ?? a.id ?? '').localeCompare(
    String(b.display_id ?? b.id ?? ''),
    undefined,
    { numeric: true, sensitivity: 'base' },
  )
}

// ==========================================
// SMALL COMPONENTS
// ==========================================

function SlotBadge({ label }) {
  const assigned = label !== NOT_ASSIGNED

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-1 text-xs font-semibold ${
        assigned
          ? 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300'
          : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-600 dark:bg-slate-700/40 dark:text-slate-400'
      }`}
    >
      <LayoutGrid size={13} className="shrink-0" />
      {label}
    </span>
  )
}

// ==========================================
// DASHBOARD COMPONENT
// ==========================================

function Dashboard({
  pcs = EMPTY_LIST,
  onlineCount,
  offlineCount,
  locationCount,
  onViewPCs,
  authToken,
}) {
  const [slideIndex, setSlideIndex] = useState(0)
  const [slotLookup, setSlotLookup] = useState(null)

  const safePCs = Array.isArray(pcs) ? pcs : EMPTY_LIST

  // ========================================
  // AUTO SLIDESHOW
  // ========================================

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSlideIndex((current) => (current + 1) % slides.length)
    }, 5000)

    return () => window.clearInterval(timer)
  }, [slideIndex])

  // ========================================
  // LOAD SLOTS FROM TABLE MANAGEMENT
  //
  // - No request is sent when there is no token.
  // - After a 401 the polling stops, so the console and the
  //   server are not flooded every 5 seconds.
  // - The effect restarts when the authToken prop changes.
  // ========================================

  useEffect(() => {
    let cancelled = false
    let unauthorized = false
    let timerId = null

    const stopPolling = () => {
      if (timerId !== null) {
        window.clearInterval(timerId)
        timerId = null
      }
    }

    const loadSlots = async () => {
      if (cancelled || unauthorized) return

      const token = getAuthToken(authToken)

      if (!token) {
        console.warn(
          '[Dashboard] No login token found. Slot data was not loaded.'
        )
        unauthorized = true
        stopPolling()
        return
      }

      try {
        const response = await fetch(LOCATION_API_URL, {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
          },
          cache: 'no-store',
        })

        if (response.status === 401) {
          console.warn(
            '[Dashboard] Slot request was rejected (401). Please log in again.'
          )
          unauthorized = true
          stopPolling()
          return
        }

        if (!response.ok) return

        const data = await response.json().catch(() => null)

        if (!cancelled && data) {
          setSlotLookup(buildSlotLookup(data))
        }
      } catch {
        // Slot data is optional.
      }
    }

    void loadSlots()

    timerId = window.setInterval(() => {
      void loadSlots()
    }, REFRESH_MS)

    return () => {
      cancelled = true
      stopPolling()
    }
  }, [authToken])

  // ========================================
  // CALCULATE PC STATISTICS
  // ========================================

  const calculatedStats = useMemo(() => {
    const online = safePCs.filter(
      (pc) => normalize(pc.status) === 'online',
    ).length

    const offline = safePCs.filter(
      (pc) => normalize(pc.status) === 'offline',
    ).length

    const locations = new Set(
      safePCs.map((pc) => normalize(pc.location)).filter(Boolean),
    ).size

    return {
      total: safePCs.length,
      online,
      offline,
      locations,
    }
  }, [safePCs])

  const totalOnline =
    typeof onlineCount === 'number'
      ? onlineCount
      : calculatedStats.online

  const totalOffline =
    typeof offlineCount === 'number'
      ? offlineCount
      : calculatedStats.offline

  const totalLocations =
    typeof locationCount === 'number'
      ? locationCount
      : calculatedStats.locations

  // ========================================
  // ONLINE PCs - SORT BY PC ID
  // ========================================

  const onlinePCs = useMemo(
    () =>
      safePCs
        .filter((pc) => normalize(pc.status) === 'online')
        .map((pc) => {
          const slotRaw =
            pickField(pc, SLOT_VALUE_FIELDS) ??
            findSlotForPC(pc, slotLookup)

          return {
            ...normalizePC(pc),
            slot_label: formatSlot(slotRaw),
          }
        })
        // Ascending PC ID order.
        // All online PCs are displayed.
        .sort(sortPCsById),
    [safePCs, slotLookup],
  )

  // ========================================
  // STATISTICS CARD DATA
  // ========================================

  const total = calculatedStats.total

  const percent = (value) =>
    total > 0 ? Math.round((value / total) * 100) : 0

  const statCards = [
    {
      title: 'Total PCs',
      value: total,
      note: 'Registered computers',
      icon: Monitor,
      color: 'blue',
      share: total > 0 ? 100 : 0,
    },
    {
      title: 'Online PCs',
      value: totalOnline,
      note: `${percent(totalOnline)}% of all PCs`,
      icon: MonitorCheck,
      color: 'green',
      share: percent(totalOnline),
    },
    {
      title: 'Offline PCs',
      value: totalOffline,
      note: `${percent(totalOffline)}% of all PCs`,
      icon: MonitorX,
      color: 'red',
      share: percent(totalOffline),
    },
    {
      title: 'Locations',
      value: totalLocations,
      note: 'Registered lab locations',
      icon: MapPin,
      color: 'purple',
      share: totalLocations > 0 ? 100 : 0,
    },
  ]

  // ========================================
  // SLIDESHOW NAVIGATION
  // ========================================

  const showSlide = (index) => {
    setSlideIndex((index + slides.length) % slides.length)
  }

  // ========================================
  // RENDER
  // ========================================

  return (
    <main className="min-w-0 space-y-6 bg-slate-50 p-4 sm:p-6 lg:p-7 dark:bg-slate-900">

      {/* PAGE HEADER */}

      <section>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          System Dashboard
        </h1>

        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Overview of laboratory computers and system activities.
        </p>
      </section>

      {/* WELCOME SLIDESHOW */}

      <section
        className="relative flex min-h-[280px] items-center overflow-hidden rounded-xl bg-cover bg-center p-6 text-white shadow-sm sm:min-h-[310px] sm:p-10"
        style={{
          backgroundImage: `linear-gradient(90deg, rgba(2,6,23,0.97) 0%, rgba(23,37,84,0.88) 52%, rgba(30,64,175,0.48) 100%), url("${slides[slideIndex].image}")`,
        }}
        aria-label="CPCM welcome slideshow"
        aria-roledescription="carousel"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full bg-cyan-400/10 blur-3xl"
        />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-1/3 h-56 w-56 rounded-full bg-blue-500/15 blur-3xl"
        />

        <div className="relative z-10 max-w-2xl">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-cyan-300/30 bg-blue-900/50 px-3 py-1.5 text-xs font-semibold tracking-wide text-cyan-100 backdrop-blur-sm">
            <Monitor size={15} className="text-cyan-300" />
            CENTRALIZED PC MANAGEMENT SYSTEM
          </div>

          <h2 className="mb-3 bg-gradient-to-r from-white via-cyan-100 to-blue-200 bg-clip-text text-2xl font-bold tracking-tight text-transparent sm:text-3xl lg:text-4xl">
            {slides[slideIndex].title}
          </h2>

          <p className="mb-7 max-w-xl text-sm leading-6 text-slate-200 sm:text-base">
            {slides[slideIndex].description}
          </p>
        </div>

        {/* PREVIOUS SLIDE */}

        <button
          type="button"
          onClick={() => showSlide(slideIndex - 1)}
          aria-label="Previous slide"
          className="absolute right-16 top-5 z-10 flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-slate-950/40 text-white backdrop-blur-sm transition hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-cyan-300"
        >
          <ChevronLeft size={19} />
        </button>

        {/* NEXT SLIDE */}

        <button
          type="button"
          onClick={() => showSlide(slideIndex + 1)}
          aria-label="Next slide"
          className="absolute right-5 top-5 z-10 flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-slate-950/40 text-white backdrop-blur-sm transition hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-cyan-300"
        >
          <ChevronRight size={19} />
        </button>

        {/* SLIDE INDICATORS */}

        <div className="absolute bottom-5 right-5 z-10 flex items-center gap-2 sm:right-8">
          {slides.map((slide, index) => (
            <button
              key={slide.title}
              type="button"
              onClick={() => showSlide(index)}
              aria-label={`Show slide ${index + 1}`}
              aria-pressed={slideIndex === index}
              className={`h-2.5 rounded-full transition-all duration-300 ${
                slideIndex === index
                  ? 'w-7 bg-cyan-300'
                  : 'w-2.5 bg-white/50 hover:bg-cyan-100/80'
              }`}
            />
          ))}
        </div>
      </section>

      {/* STATISTICS CARDS */}

      <section
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        aria-label="PC statistics"
      >
        {statCards.map((stat) => {
          const Icon = stat.icon
          const styles = statStyles[stat.color]

          return (
            <article
              key={stat.title}
              className={`rounded-xl border p-5 ${styles.card}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className={`text-sm font-medium ${styles.text}`}>
                    {stat.title}
                  </p>

                  <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                    {stat.value}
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
                  aria-valuenow={stat.share}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${stat.title} share`}
                >
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${styles.bar}`}
                    style={{ width: `${stat.share}%` }}
                  />
                </div>

                <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                  {stat.note}
                </p>
              </div>
            </article>
          )
        })}
      </section>

      {/* RECENTLY ONLINE PCs */}

      <section className={`overflow-hidden ${commonCard}`}>

        {/* SECTION HEADER */}

        <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6 dark:border-slate-700">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
              <Computer size={22} strokeWidth={1.9} />
            </div>

            <div>
              <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Recently Online PCs
              </h2>

              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Computers currently reported as online.
              </p>
            </div>
          </div>

          {/* VIEW ALL */}

          <button
            type="button"
            onClick={onViewPCs}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-slate-800"
          >
            View All PCs
            <ArrowRight size={16} />
          </button>
        </div>

        {/* EMPTY STATE */}

        {onlinePCs.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400">
              <Monitor size={27} strokeWidth={1.8} />
            </div>

            <p className="font-semibold text-slate-800 dark:text-slate-200">
              No online PCs available
            </p>

            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500 dark:text-slate-400">
              PCs will appear here when their status is reported as online.
            </p>
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-700/50 dark:text-slate-400">
                <tr>
                  {[
                    'ID',
                    'PC Name',
                    'IP Address',
                    'Location',
                    'Position (Slot)',
                    'OS',
                    'Status',
                    'Last Seen',
                  ].map((heading) => (
                    <th
                      key={heading}
                      scope="col"
                      className="whitespace-nowrap px-3 py-3 font-semibold"
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                {onlinePCs.map((pc, index) => {
                  const lastSeen = formatLastSeenParts(pc.last_seen)

                  return (
                    <tr
                      key={pc.id ?? pc.pc_name ?? index}
                      className="transition-colors hover:bg-blue-50/50 dark:hover:bg-slate-700/40"
                    >
                      {/* ID */}

                      <td
                        className={`${cellClass} w-14 font-semibold text-slate-700 dark:text-slate-200`}
                      >
                        {pc.display_id ?? pc.id ?? '—'}
                      </td>

                      {/* PC NAME */}

                      <td className={`${cellClass} min-w-[200px]`}>
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
                            <Monitor size={16} strokeWidth={1.8} />
                          </span>

                          <p
                            className="min-w-0 whitespace-normal break-words text-sm font-semibold leading-snug text-slate-800 dark:text-slate-200"
                            title={pc.pc_name}
                          >
                            {pc.pc_name}
                          </p>
                        </div>
                      </td>

                      {/* IP ADDRESS */}

                      <td
                        className={`${cellClass} whitespace-nowrap text-slate-500 dark:text-slate-400`}
                      >
                        {pc.ip_address}
                      </td>

                      {/* LOCATION */}

                      <td
                        className={`${cellClass} whitespace-nowrap text-slate-500 dark:text-slate-400`}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin
                            size={14}
                            className="shrink-0 text-violet-500"
                          />
                          {pc.location}
                        </span>
                      </td>

                      {/* POSITION (SLOT) */}

                      <td className={cellClass}>
                        <SlotBadge label={pc.slot_label} />
                      </td>

                      {/* OS */}

                      <td
                        className={`${cellClass} whitespace-nowrap text-slate-500 dark:text-slate-400`}
                      >
                        {pc.os}
                      </td>

                      {/* STATUS */}

                      <td className={cellClass}>
                        <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400">
                          <span className="h-2 w-2 rounded-full bg-emerald-500" />
                          Online
                        </span>
                      </td>

                      {/* LAST SEEN */}

                      <td
                        className={`${cellClass} whitespace-nowrap`}
                        title={lastSeen.full}
                      >
                        <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                          {lastSeen.date}
                        </p>

                        {lastSeen.time && (
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {lastSeen.time}
                          </p>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  )
}

export default Dashboard