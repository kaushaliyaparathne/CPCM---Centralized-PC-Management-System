
import { useEffect, useMemo, useState } from 'react'
import {
  Monitor,
  MonitorCheck,
  MonitorX,
  MapPin,
  ArrowRight,
  CheckCircle2,
  Computer,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'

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

const statStyles = {
  blue: {
    icon: 'bg-blue-50 text-blue-600 ring-blue-100',
    accent: 'bg-blue-500',
    trend: 'text-blue-700 bg-blue-50',
  },
  green: {
    icon: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
    accent: 'bg-emerald-500',
    trend: 'text-emerald-700 bg-emerald-50',
  },
  red: {
    icon: 'bg-rose-50 text-rose-600 ring-rose-100',
    accent: 'bg-rose-500',
    trend: 'text-rose-700 bg-rose-50',
  },
  purple: {
    icon: 'bg-violet-50 text-violet-600 ring-violet-100',
    accent: 'bg-violet-500',
    trend: 'text-violet-700 bg-violet-50',
  },
}

function Dashboard({
  pcs = [],
  onlineCount,
  offlineCount,
  locationCount,
  onViewPCs,
}) {
  const [slideIndex, setSlideIndex] = useState(0)

  const safePCs = Array.isArray(pcs) ? pcs : []

  // Welcome slideshow: change slides every 5 seconds.
  useEffect(() => {
    const timer = window.setInterval(() => {
      setSlideIndex((current) => (current + 1) % slides.length)
    }, 5000)

    return () => window.clearInterval(timer)
  }, [])

  const calculatedStats = useMemo(() => {
    const online = safePCs.filter(
      (pc) => String(pc.status ?? '').trim().toLowerCase() === 'online',
    ).length

    const offline = safePCs.filter(
      (pc) => String(pc.status ?? '').trim().toLowerCase() === 'offline',
    ).length

    const locations = new Set(
      safePCs
        .map((pc) => String(pc.location ?? '').trim().toLowerCase())
        .filter(Boolean),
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

  const onlinePCs = useMemo(
    () =>
      safePCs
        .filter(
          (pc) =>
            String(pc.status ?? '').trim().toLowerCase() === 'online',
        )
        .slice(-5)
        .reverse(),
    [safePCs],
  )

  const statCards = [
    {
      title: 'Total PCs',
      value: calculatedStats.total,
      description: 'Registered computers',
      icon: Monitor,
      color: 'blue',
    },
    {
      title: 'Online PCs',
      value: totalOnline,
      description: 'Reported as online',
      icon: MonitorCheck,
      color: 'green',
    },
    {
      title: 'Offline PCs',
      value: totalOffline,
      description: 'Reported as offline',
      icon: MonitorX,
      color: 'red',
    },
    {
      title: 'Locations',
      value: totalLocations,
      description: 'Registered lab locations',
      icon: MapPin,
      color: 'purple',
    },
  ]

  const showSlide = (index) => {
    setSlideIndex((index + slides.length) % slides.length)
  }

  return (
    <main className="min-w-0 space-y-6 bg-slate-50 p-4 sm:p-6 lg:p-7">
      <section>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          System Dashboard
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          Overview of laboratory computers and system activities.
        </p>
      </section>

      {/* Welcome Slideshow */}
      <section
        className="relative flex min-h-[280px] items-center overflow-hidden rounded-2xl bg-gradient-to-r from-slate-950 via-blue-950 to-indigo-950 bg-cover bg-center p-6 text-white shadow-lg shadow-blue-950/20 sm:min-h-[310px] sm:p-10"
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
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-cyan-300/30 bg-blue-900/50 px-3 py-1.5 text-xs font-semibold tracking-wide text-cyan-100 shadow-sm shadow-cyan-950/20 backdrop-blur-sm">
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

        <button
          type="button"
          onClick={() => showSlide(slideIndex - 1)}
          aria-label="Previous slide"
          className="absolute right-16 top-5 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-cyan-200/30 bg-slate-950/40 text-cyan-50 shadow-sm backdrop-blur-sm transition hover:border-cyan-200/60 hover:bg-cyan-400/20 focus:outline-none focus:ring-2 focus:ring-cyan-300"
        >
          <ChevronLeft size={19} />
        </button>

        <button
          type="button"
          onClick={() => showSlide(slideIndex + 1)}
          aria-label="Next slide"
          className="absolute right-5 top-5 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-cyan-200/30 bg-slate-950/40 text-cyan-50 shadow-sm backdrop-blur-sm transition hover:border-cyan-200/60 hover:bg-cyan-400/20 focus:outline-none focus:ring-2 focus:ring-cyan-300"
        >
          <ChevronRight size={19} />
        </button>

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
                  ? 'w-7 bg-cyan-300 shadow-sm shadow-cyan-300/50'
                  : 'w-2.5 bg-white/50 hover:bg-cyan-100/80'
              }`}
            />
          ))}
        </div>
      </section>

      {/* Statistics Cards */}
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
              className="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-lg hover:shadow-slate-200/60"
            >
              <div className={`absolute inset-x-0 top-0 h-1 ${styles.accent}`} />

              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-slate-500">
                    {stat.title}
                  </p>

                  <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                    {stat.value}
                  </h2>
                </div>

                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ring-1 transition duration-300 group-hover:scale-105 ${styles.icon}`}
                >
                  <Icon size={23} strokeWidth={1.9} />
                </div>
              </div>

              <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-4">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full ${styles.trend}`}
                >
                  <CheckCircle2 size={14} />
                </span>

                <p className="text-xs font-medium text-slate-500">
                  {stat.description}
                </p>
              </div>
            </article>
          )
        })}
      </section>

      {/* Recently Online PCs */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 ring-1 ring-blue-100">
              <Computer size={22} strokeWidth={1.9} />
            </div>

            <div>
              <h2 className="text-lg font-bold tracking-tight text-slate-900">
                Recently Online PCs
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Computers currently reported as online.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onViewPCs}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
          >
            View All PCs
            <ArrowRight size={16} />
          </button>
        </div>

        {onlinePCs.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 ring-1 ring-blue-100">
              <Monitor size={27} strokeWidth={1.8} />
            </div>

            <p className="font-semibold text-slate-800">
              No online PCs available
            </p>

            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
              PCs will appear here when their status is reported as online.
            </p>
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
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

              <tbody className="divide-y divide-slate-100">
                {onlinePCs.map((pc, index) => (
                  <tr
                    key={pc.id ?? pc.pc_name ?? index}
                    className="transition-colors hover:bg-blue-50/50"
                  >
                    <td className="px-5 py-4 font-semibold text-slate-800">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                          <Monitor size={18} strokeWidth={1.8} />
                        </span>
                        {pc.pc_name || 'Unnamed PC'}
                      </div>
                    </td>

                    <td className="px-5 py-4 text-slate-500">
                      {pc.ip_address || '—'}
                    </td>

                    <td className="px-5 py-4 text-slate-500">
                      <span className="inline-flex items-center gap-2">
                        <MapPin size={15} className="text-violet-500" />
                        {pc.location || '—'}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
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
