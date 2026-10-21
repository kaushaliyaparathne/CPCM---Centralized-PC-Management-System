const menuItems = [
  { id: 'dashboard', icon: '▦', label: 'Dashboard' },
  { id: 'management', icon: '▣', label: 'PC Management' },
  { id: 'monitoring', icon: '◉', label: 'Status Monitoring' },
  { id: 'shutdown', icon: '⏻', label: 'Remote Shutdown' },
  { id: 'software', icon: '⇩', label: 'Software Installation' },
  { id: 'files', icon: '▤', label: 'File Sharing' },
]

function Sidebar({
  activePage = 'dashboard',
  onNavigate,
}) {
  return (
    <aside className="flex h-full w-full flex-col overflow-y-auto bg-cpcm-navy text-white">

      {/* Logo and System Title */}
      <div className="flex shrink-0 flex-col items-center border-b border-white/10 px-5 py-7 text-center">

        {/* CPCM Logo */}
        <div className="mb-4 flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl bg-white p-2 shadow-lg">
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
                  'text-5xl',
                  'font-extrabold',
                  'text-cpcm-blue'
                )
              }
            }}
          />
        </div>

        {/* App Name */}
        <h1 className="text-2xl font-extrabold tracking-[0.15em] text-white">
          C<span className="text-cpcm-blue">P</span>CM
        </h1>

        {/* Full System Name */}
        <p className="mt- max-w-[200px] text-xs font-medium leading-5 text-slate-300">
          Centralized PC Management System
        </p>
      </div>

      {/* Menu Heading */}
      <div className="shrink-0 px-5 pb-2 pt-6">
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
          Main Menu
        </p>
      </div>

      {/* Navigation Menu */}
      <nav
        className="flex-1 space-y-1 px-3 py-2"
        aria-label="Main navigation"
      >
        {menuItems.map((item) => {
          const isActive = activePage === item.id

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate?.(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`group flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium transition-all duration-200 ${
                isActive
                  ? 'bg-cpcm-blue text-white shadow-lg shadow-blue-950/20'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center text-lg ${
                  isActive
                    ? 'text-white'
                    : 'text-slate-400 group-hover:text-white'
                }`}
                aria-hidden="true"
              >
                {item.icon}
              </span>

              <span className="min-w-0 flex-1 leading-5">
                {item.label}
              </span>

              {isActive && (
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-white" />
              )}
            </button>
          )
        })}
      </nav>

      {/* Bottom Server Information */}
      <div className="mt-auto shrink-0 border-t border-white/10 p-4">
        <div className="flex items-center gap-3 rounded-xl bg-white/5 p-3">
          <span
            className="relative flex h-3 w-3 shrink-0"
            aria-hidden="true"
          >
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cpcm-green opacity-50" />
            <span className="relative inline-flex h-3 w-3 rounded-full bg-cpcm-green" />
          </span>

          <div className="min-w-0">
            <p className="text-xs font-semibold text-white">
              Local Server
            </p>

            <p className="mt-1 truncate text-[11px] text-slate-400">
              localhost:5000
            </p>
          </div>
        </div>

        <p className="mt-3 text-center text-[10px] text-slate-500">
          CPCM Management System
        </p>
      </div>
    </aside>
  )
}

export default Sidebar