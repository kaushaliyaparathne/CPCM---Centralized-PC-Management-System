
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
} from 'lucide-react'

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

// ==========================================
// STAT CARDS: LIGHT PASTEL COLOURS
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

// Safe default outside the component
const EMPTY_LIST = []

const normalize = (value) => String(value ?? '').trim().toLowerCase()

// ==========================================
// DASHBOARD COMPONENT
// ==========================================

function Dashboard({
  pcs = EMPTY_LIST,
  onlineCount,
  offlineCount,
  locationCount,
  onViewPCs,
}) {
  const [slideIndex, setSlideIndex] = useState(0)

  const safePCs = Array.isArray(pcs) ? pcs : EMPTY_LIST

  // Auto slideshow
  useEffect(() => {
    const timer = window.setInterval(() => {
      setSlideIndex((current) => (current + 1) % slides.length)
    }, 5000)

    return () => window.clearInterval(timer)
  }, [slideIndex])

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
  // RECENTLY ONLINE COMPUTERS
  // ========================================

  const onlinePCs = useMemo(
    () =>
      safePCs
        .filter((pc) => normalize(pc.status) === 'online')
        .slice(-5)
        .reverse(),
    [safePCs],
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
              {/* TITLE + ICON */}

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

              {/* PROGRESS BAR + NOTE */}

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
          /* PC TABLE */

          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-700/50 dark:text-slate-400">
                <tr>
                  <th scope="col" className="px-5 py-4 font-semibold">
                    PC Name
                  </th>

                  <th scope="col" className="px-5 py-4 font-semibold">
                    IP Address
                  </th>

                  <th scope="col" className="px-5 py-4 font-semibold">
                    Location
                  </th>

                  <th scope="col" className="px-5 py-4 font-semibold">
                    Status
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                {onlinePCs.map((pc, index) => (
                  <tr
                    key={pc.id ?? pc.pc_name ?? index}
                    className="transition-colors hover:bg-blue-50/50 dark:hover:bg-slate-700/40"
                  >
                    {/* PC NAME */}

                    <td className="px-5 py-4 font-semibold text-slate-800 dark:text-slate-200">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
                          <Monitor size={18} strokeWidth={1.8} />
                        </span>

                        {pc.pc_name || 'Unnamed PC'}
                      </div>
                    </td>

                    {/* IP ADDRESS */}

                    <td className="px-5 py-4 text-slate-500 dark:text-slate-400">
                      {pc.ip_address || '—'}
                    </td>

                    {/* LOCATION */}

                    <td className="px-5 py-4 text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-2">
                        <MapPin size={15} className="text-violet-500" />
                        {pc.location || '—'}
                      </span>
                    </td>

                    {/* STATUS */}

                    <td className="px-5 py-4">
                      <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400">
                        <span className="h-2 w-2 rounded-full bg-emerald-500" />
                        Online
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  )
}

export default Dashboard
