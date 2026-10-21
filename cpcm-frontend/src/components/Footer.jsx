function Footer() {
  return (
    <footer className="mt-auto w-full border-t border-white/10 bg-cpcm-navy px-4 py-5 text-white sm:px-6 lg:px-8">

      <div className="flex flex-col items-center justify-between gap-3 text-center sm:flex-row sm:text-left">

        {/* System Name and Copyright */}
        <div className="flex flex-col items-center gap-1 sm:items-start">
          <p className="text-sm font-semibold tracking-wide text-white">
            C<span className="text-cpcm-blue">P</span>CM
            <span className="ml-2 font-normal text-slate-300">
              | Centralized PC Management System
            </span>
          </p>

          <p className="text-xs leading-5 text-slate-400">
            © {new Date().getFullYear()} CPCM. All rights reserved.
          </p>
        </div>

        {/* Version Information */}
        <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-2">
          <span className="h-2 w-2 rounded-full bg-cpcm-green" />

          <span className="text-xs font-medium text-slate-300">
            Version 1.0.0
          </span>
        </div>

      </div>
    </footer>
  )
}

export default Footer