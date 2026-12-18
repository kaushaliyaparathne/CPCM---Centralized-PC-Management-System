
import {
  Monitor,
  ShieldCheck,
  Circle,
} from 'lucide-react'

function Footer() {
  const currentYear = new Date().getFullYear()

  return (
    <footer className="relative mt-auto w-full overflow-hidden border-t border-cyan-400/20 bg-gradient-to-r from-slate-950 via-blue-950 to-indigo-950 px-4 py-4 text-white sm:px-6 lg:px-8">

      {/* Background Glow */}
      <div className="pointer-events-none absolute -top-12 left-1/4 h-24 w-48 rounded-full bg-cyan-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-12 right-1/4 h-24 w-48 rounded-full bg-blue-500/10 blur-3xl" />

      <div className="relative flex flex-col items-center justify-between gap-4 sm:flex-row">

        {/* System Branding */}
        <div className="flex flex-col items-center gap-2 sm:items-start">

          <div className="flex items-center gap-3">

            {/* Logo */}
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-400/30 bg-gradient-to-br from-cyan-400/15 to-blue-500/15 shadow-lg shadow-cyan-950/30 transition-transform duration-300 hover:scale-105">
              <Monitor
                size={21}
                strokeWidth={1.8}
                className="text-cyan-300"
              />
            </div>

            {/* Project Name */}
            <div>
              <div className="flex items-center gap-2">
                <p className="text-base font-bold tracking-wider">
                  <span className="text-white">C</span>
                  <span className="text-cyan-300">P</span>
                  <span className="text-white">CM</span>
                </p>

                <span className="rounded-md border border-cyan-400/20 bg-cyan-400/10 px-1.5 py-0.5 text-[9px] font-semibold tracking-wider text-cyan-300">
                  SYSTEM
                </span>
              </div>

              <p className="text-xs text-slate-400">
                Centralized PC Management System
              </p>
            </div>

          </div>

          <p className="text-center text-xs leading-5 text-slate-500 sm:text-left">
            © {currentYear} CPCM. All rights reserved.
          </p>

        </div>

        {/* System Information */}
        <div className="flex flex-wrap items-center justify-center gap-3">

          {/* System Status */}
          <div className="flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/5 px-3 py-2 transition-colors duration-200 hover:bg-emerald-400/10">

            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-40" />

              <Circle
                size={8}
                className="relative fill-emerald-400 text-emerald-400"
              />
            </span>

            <span className="text-xs font-medium text-emerald-300">
              CPCM System
            </span>

          </div>

          {/* Version */}
          <div className="flex items-center gap-2 rounded-full border border-cyan-400/20 bg-white/[0.04] px-3 py-2 transition-colors duration-200 hover:bg-white/[0.08]">

            <ShieldCheck
              size={15}
              className="text-cyan-300"
            />

            <span className="text-xs font-medium text-slate-300">
              Version 1.0.0
            </span>

          </div>

        </div>

      </div>

    </footer>
  )
}

export default Footer
