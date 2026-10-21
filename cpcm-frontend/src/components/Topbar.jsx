function Topbar({
  title = 'Dashboard',
  onRefresh,
  refreshing = false,
  adminName = 'Administrator',
}) {
  return (
    <header className="sticky top-0 z-30 flex min-h-[76px] w-full items-center justify-between gap-4 border-b border-white/10 bg-cpcm-navy px-4 py-3 text-white shadow-md sm:px-6 lg:px-8">

      {/* Page Title and Subtitle */}
      <div className="min-w-0 flex-1">
        <h1 className="flex min-w-0 items-center gap-2 text-lg font-bold sm:text-2xl">

          {/* CPCM Branding */}
          <span className="shrink-0 text-white">
            C<span className="text-cpcm-blue">P</span>CM
          </span>

          <span className="shrink-0 text-slate-500">/</span>

          {/* Current Page */}
          <span className="truncate text-cpcm-blue">
            {title}
          </span>
        </h1>

        {/* System Subtitle */}
        <p className="mt-1 truncate text-xs text-slate-300 sm:text-sm">
          Centralized PC Management System
        </p>
      </div>

      {/* Right Side Actions */}
      <div className="flex shrink-0 items-center gap-2 sm:gap-3">

        {/* Refresh Button */}
        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing || !onRefresh}
          title="Refresh PC information"
          aria-label="Refresh PC information"
          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/10 px-3 text-sm font-semibold text-white transition hover:bg-cpcm-blue focus:outline-none focus:ring-2 focus:ring-cpcm-blue disabled:cursor-not-allowed disabled:opacity-60 sm:px-4"
        >
          <svg
            className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M20 7v5h-5" />
            <path d="M4 17v-5h5" />
            <path d="M5.6 9A7 7 0 0 1 18 6l2 6" />
            <path d="M4 12l2 6a7 7 0 0 0 12.4-3" />
          </svg>

          <span className="hidden sm:inline">
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </span>
        </button>

        {/* Notifications */}
        <button
          type="button"
          aria-label="Notifications"
          title="Notifications"
          onClick={() =>
            window.alert(
              'Notifications will be available when alerts are implemented.'
            )
          }
          className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/10 text-white transition hover:border-cpcm-blue hover:bg-white/15 focus:outline-none focus:ring-2 focus:ring-cpcm-blue"
        >
          <svg
            className="h-5 w-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
            <path d="M10 21h4" />
          </svg>

          {/* Visual indicator only */}
          <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-cpcm-blue ring-2 ring-cpcm-navy" />
        </button>

        {/* Admin Profile */}
        <div className="flex items-center gap-2 border-l border-white/15 pl-3 sm:gap-3 sm:pl-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-cpcm-blue/40 bg-cpcm-blue/20 text-sm font-bold text-blue-200">
            {adminName
              .split(' ')
              .filter(Boolean)
              .slice(0, 2)
              .map((part) => part[0])
              .join('')
              .toUpperCase()}
          </div>

          <div className="hidden min-w-0 sm:block">
            <p className="max-w-32 truncate text-sm font-semibold text-white">
              {adminName}
            </p>

            <p className="mt-0.5 text-xs text-slate-400">
              System Admin
            </p>
          </div>
        </div>

      </div>
    </header>
  )
}

export default Topbar