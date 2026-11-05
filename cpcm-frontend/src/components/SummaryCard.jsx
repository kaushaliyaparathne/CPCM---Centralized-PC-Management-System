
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
  },
  green: {
    gradient: 'from-slate-900 via-emerald-950 to-teal-950',
    accent: 'from-emerald-500 to-teal-400',
    icon: 'bg-emerald-400/15 text-emerald-300 ring-emerald-300/20',
    border: 'border-emerald-200/20 hover:border-emerald-300/50',
  },
  red: {
    gradient: 'from-slate-900 via-rose-950 to-indigo-950',
    accent: 'from-rose-500 to-red-400',
    icon: 'bg-rose-400/15 text-rose-300 ring-rose-300/20',
    border: 'border-rose-200/20 hover:border-rose-300/50',
  },
  purple: {
    gradient: 'from-slate-900 via-indigo-950 to-violet-950',
    accent: 'from-indigo-500 to-violet-400',
    icon: 'bg-indigo-400/15 text-indigo-300 ring-indigo-300/20',
    border: 'border-violet-200/20 hover:border-violet-300/50',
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

  return (
    <article
      className={`group relative overflow-hidden rounded-xl border bg-gradient-to-br p-5 shadow-lg shadow-blue-950/10 transition duration-300 hover:-translate-y-0.5 ${theme.gradient} ${theme.border}`}
    >
      <div
        className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${theme.accent}`}
      />

      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-300">
            {title}
          </p>

          <p className="mt-2 text-3xl font-bold tracking-tight text-white">
            {value}
          </p>
        </div>

        <div className={`rounded-xl p-3 ring-1 ${theme.icon}`}>
          <Icon size={25} />
        </div>
      </div>

      <div className="mt-5 h-px bg-white/10" />

      <div className="mt-3 flex items-center gap-2 text-xs text-slate-400">
        <span className={`rounded-full p-1 ${theme.icon}`}>
          {color === 'green' ? (
            <CheckCircle2 size={13} />
          ) : color === 'red' ? (
            <XCircle size={13} />
          ) : color === 'purple' ? (
            <AlertTriangle size={13} />
          ) : (
            <Activity size={13} />
          )}
        </span>

        {description || 'CPCM system summary'}
      </div>
    </article>
  )
}
