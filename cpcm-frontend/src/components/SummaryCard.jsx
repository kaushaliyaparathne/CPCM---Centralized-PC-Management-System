
import {
  Activity,
  CheckCircle2,
  XCircle,
  AlertTriangle,
} from 'lucide-react'

const themes = {
  blue: {
    gradient: 'from-slate-900 via-blue-950 to-indigo-950',
    accent: 'from-blue-500 to-cyan-400',
    icon: 'bg-blue-400/15 text-cyan-300 ring-blue-300/20',
    border: 'border-blue-200/20 hover:border-cyan-300/50',
    glow: 'bg-cyan-400/10',
  },

  green: {
    gradient: 'from-slate-900 via-emerald-950 to-teal-950',
    accent: 'from-emerald-500 to-teal-400',
    icon: 'bg-emerald-400/15 text-emerald-300 ring-emerald-300/20',
    border: 'border-emerald-200/20 hover:border-emerald-300/50',
    glow: 'bg-emerald-400/10',
  },

  red: {
    gradient: 'from-slate-900 via-rose-950 to-indigo-950',
    accent: 'from-rose-500 to-red-400',
    icon: 'bg-rose-400/15 text-rose-300 ring-rose-300/20',
    border: 'border-rose-200/20 hover:border-rose-300/50',
    glow: 'bg-rose-400/10',
  },

  purple: {
    gradient: 'from-slate-900 via-indigo-950 to-violet-950',
    accent: 'from-indigo-500 to-violet-400',
    icon: 'bg-indigo-400/15 text-indigo-300 ring-indigo-300/20',
    border: 'border-violet-200/20 hover:border-violet-300/50',
    glow: 'bg-violet-400/10',
  },
}

export default function SummaryCard({
  title,
  value,
  icon: Icon = Activity,
  color = 'blue',
  description = '',
}) {
  const theme = themes[color] || themes.blue

  const StatusIcon =
    color === 'green'
      ? CheckCircle2
      : color === 'red'
        ? XCircle
        : color === 'purple'
          ? AlertTriangle
          : Activity

  return (
    <article
      className={`
        group relative isolate overflow-hidden
        rounded-xl border
        bg-gradient-to-br
        p-5 sm:p-5
        shadow-lg shadow-blue-950/10
        transition-all duration-300 ease-out
        hover:-translate-y-1
        hover:shadow-xl hover:shadow-black/20
        ${theme.gradient}
        ${theme.border}
      `}
    >
      {/* Background Glow */}
      <div
        className={`
          pointer-events-none absolute
          -right-10 -top-10
          h-32 w-32 rounded-full
          opacity-40 blur-3xl
          transition-opacity duration-300
          group-hover:opacity-80
          ${theme.glow}
        `}
      />

      {/* Top Accent Line */}
      <div
        className={`
          absolute inset-x-0 top-0
          h-1 bg-gradient-to-r
          ${theme.accent}
        `}
      />

      {/* Main Content */}
      <div className="relative flex items-center justify-between gap-3">

        {/* Title and Value */}
        <div className="min-w-0 flex-1">

          <p className="truncate text-sm font-medium tracking-wide text-slate-300">
            {title}
          </p>

          <p className="mt-2 text-3xl font-bold tracking-tight text-white transition-transform duration-300 group-hover:translate-x-0.5">
            {value ?? 0}
          </p>

        </div>

        {/* Icon */}
        <div
          className={`
            flex h-12 w-12 shrink-0
            items-center justify-center
            rounded-xl ring-1
            shadow-inner shadow-white/5
            transition-all duration-300
            group-hover:scale-110
            ${theme.icon}
          `}
        >
          <Icon
            size={24}
            strokeWidth={1.8}
          />
        </div>

      </div>

      {/* Divider */}
      <div className="relative mt-5 h-px bg-gradient-to-r from-white/20 via-white/10 to-transparent" />

      {/* Footer Description */}
      <div className="relative mt-3 flex min-h-6 items-center gap-2">

        <span
          className={`
            flex h-6 w-6 shrink-0
            items-center justify-center
            rounded-lg ring-1
            ${theme.icon}
          `}
        >
          <StatusIcon size={13} strokeWidth={2} />
        </span>

        <p className="truncate text-xs font-medium text-slate-400">
          {description || 'CPCM system summary'}
        </p>

      </div>

    </article>
  )
}
