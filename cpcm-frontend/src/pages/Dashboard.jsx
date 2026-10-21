
import { useEffect, useState } from 'react'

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

function Dashboard({
  pcs = [],
  onlineCount = 0,
  offlineCount = 0,
  locationCount = 0,
  onViewPCs,
}) {
  const [slideIndex, setSlideIndex] = useState(0)

  // Automatically change the slide every 5 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      setSlideIndex((current) => (current + 1) % slides.length)
    }, 5000)

    return () => clearInterval(timer)
  }, [])

  // Show up to 5 PCs whose status is online
  const onlinePCs = [...pcs]
    .filter(
      (pc) => String(pc.status || '').toLowerCase() === 'online',
    )
    .reverse()
    .slice(0, 5)

  const statCards = [
    {
      title: 'Total PCs',
      value: pcs.length,
      description: 'Registered computers',
      icon: '▣',
      iconClass: 'bg-blue-100 text-blue-700',
      valueClass: 'text-cpcm-navy',
      borderClass: 'border-blue-200',
      iconLabel: 'Total computers',
    },
    {
      title: 'Online PCs',
      value: onlineCount,
      description: 'Currently reported online',
      icon: '●',
      iconClass: 'bg-green-100 text-green-700',
      valueClass: 'text-green-700',
      borderClass: 'border-green-200',
      iconLabel: 'Online computers',
    },
    {
      title: 'Offline PCs',
      value: offlineCount,
      description: 'Currently reported offline',
      icon: '●',
      iconClass: 'bg-red-100 text-red-700',
      valueClass: 'text-red-700',
      borderClass: 'border-red-200',
      iconLabel: 'Offline computers',
    },
    {
      title: 'Locations',
      value: locationCount,
      description: 'Registered locations',
      icon: '⌖',
      iconClass: 'bg-purple-100 text-purple-700',
      valueClass: 'text-cpcm-navy',
      borderClass: 'border-purple-200',
      iconLabel: 'Registered locations',
    },
  ]

  return (
    <section className="min-w-0 space-y-6 bg-cpcm-background p-4 sm:p-6">
      {/* Welcome Slideshow */}
      <section
        className="relative flex min-h-[270px] items-center overflow-hidden rounded-2xl bg-cover bg-center p-6 text-white shadow-md sm:min-h-[300px] sm:p-10"
        style={{
          backgroundImage: `linear-gradient(90deg, rgba(15, 32, 58, 0.94), rgba(15, 32, 58, 0.35)), url("${slides[slideIndex].image}")`,
        }}
        aria-label="CPCM welcome slideshow"
      >
        <div className="relative z-10 max-w-2xl">
          <p className="mb-3 text-xs font-bold tracking-[0.18em] text-blue-200">
            CENTRALIZED PC MANAGEMENT SYSTEM
          </p>

          <h2 className="mb-3 text-2xl font-bold sm:text-3xl">
            {slides[slideIndex].title}
          </h2>

          <p className="mb-6 max-w-xl text-sm leading-6 text-gray-200 sm:text-base">
            {slides[slideIndex].description}
          </p>

          <button
            className="rounded-lg bg-cpcm-blue px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-300 focus:ring-offset-2 focus:ring-offset-cpcm-navy"
            type="button"
            onClick={onViewPCs}
          >
            + Add New PC
          </button>
        </div>

        {/* Slideshow Indicators */}
        <div className="absolute bottom-5 right-5 z-10 flex items-center gap-2 sm:right-8">
          {slides.map((slide, index) => (
            <button
              key={slide.title}
              type="button"
              className={`h-2.5 rounded-full transition-all duration-300 ${
                slideIndex === index
                  ? 'w-7 bg-white'
                  : 'w-2.5 bg-white/50 hover:bg-white/80'
              }`}
              onClick={() => setSlideIndex(index)}
              aria-label={`Show slide ${index + 1}`}
              aria-pressed={slideIndex === index}
            />
          ))}
        </div>
      </section>

      {/* Statistics Cards */}
      <section
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        aria-label="PC statistics"
      >
        {statCards.map((stat) => (
          <div
            key={stat.title}
            className={`rounded-xl border ${stat.borderClass} bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-md`}
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-cpcm-muted">
                {stat.title}
              </p>

              <span
                aria-label={stat.iconLabel}
                title={stat.iconLabel}
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xl ${stat.iconClass}`}
              >
                {stat.icon}
              </span>
            </div>

            <h2 className={`text-3xl font-bold ${stat.valueClass}`}>
              {stat.value}
            </h2>

            <p className="mt-2 text-xs text-cpcm-muted">
              {stat.description}
            </p>
          </div>
        ))}
      </section>

      {/* Recently Online PCs Table */}
      <section className="overflow-hidden rounded-xl border border-cpcm-border bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-cpcm-border px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-cpcm-navy">
              Recently Online PCs
            </h2>

            <p className="mt-1 text-sm text-cpcm-muted">
              Computers currently marked as online.
            </p>
          </div>

          <button
            className="self-start rounded-lg px-3 py-2 text-sm font-semibold text-cpcm-blue transition hover:bg-blue-50 hover:text-blue-800 focus:outline-none focus:ring-2 focus:ring-cpcm-blue sm:self-auto"
            type="button"
            onClick={onViewPCs}
          >
            View all PCs →
          </button>
        </div>

        {onlinePCs.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-blue-100 text-2xl text-blue-700">
              ▣
            </div>

            <p className="font-semibold text-cpcm-text">
              No online PCs available.
            </p>

            <p className="mt-2 text-sm text-cpcm-muted">
              PCs will appear here when their status is reported as online.
            </p>
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead className="bg-cpcm-navy text-xs uppercase tracking-wide text-white">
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

              <tbody className="divide-y divide-cpcm-border">
                {onlinePCs.map((pc, index) => (
                  <tr
                    key={pc.id ?? pc.pc_name ?? index}
                    className="transition-colors duration-150 hover:bg-blue-50"
                  >
                    <td className="px-5 py-4 font-semibold text-cpcm-text">
                      {pc.pc_name || 'Unnamed PC'}
                    </td>

                    <td className="px-5 py-4 text-cpcm-muted">
                      {pc.ip_address || '—'}
                    </td>

                    <td className="px-5 py-4 text-cpcm-muted">
                      {pc.location || '—'}
                    </td>

                    <td className="px-5 py-4">
                      <span className="inline-flex items-center gap-2 rounded-full border border-green-200 bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
                        <span className="h-2 w-2 rounded-full bg-green-600" />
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
    </section>
  )
}

export default Dashboard
