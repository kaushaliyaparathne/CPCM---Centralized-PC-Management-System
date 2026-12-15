import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import {
  Monitor,
  Search,
  MonitorCheck,
  Trash2,
  Pencil,
  MonitorX,
  CircleHelp,
  CloudDownload,
  X,
  Save,
  Eye,
  Cpu,
  MemoryStick,
  HardDrive,
  Wifi,
  Activity,
  Clock3,
  RefreshCw,
  Server,
  Network,
  CalendarClock,
  CheckCircle2,
  AlertTriangle,
  Info,
  LayoutGrid,
} from 'lucide-react'

import { useAlert } from '../context/AlertContext'

// ==================================================
// API CONFIGURATION
// ==================================================

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '')

const API_URL = `${API_BASE_URL}/api/pcs`
const HARDWARE_API_URL = `${API_BASE_URL}/api/hardware`
const SYNC_URL = `${API_URL}/sync-meshcentral`

const AUTO_REFRESH_MS = 5000

const NOT_ASSIGNED = 'Not assigned'

// All / Online / Offline filter buttons
const PC_STATUS_TABS = [
  { value: 'all', label: 'All' },
  { value: 'online', label: 'Online' },
  { value: 'offline', label: 'Offline' },
]

// ==================================================
// SHARED TABLE MANAGEMENT CONFIGURATION
// (keep these identical to TableManagement.jsx)
// ==================================================

const TABLES_STORAGE_KEY = 'cpcm-lab-tables'
const DEFAULT_LOCATION = 'Computer Lab 01'
const TABLE_CAPACITY = 6

const DEFAULT_TABLES = Array.from({ length: 8 }, (_, index) => ({
  id: String(index + 1),
  name: `Table ${String(index + 1).padStart(2, '0')}`,
}))

const SLOT_NUMBERS = Array.from({ length: TABLE_CAPACITY }, (_, i) => i + 1)

// Same tables that Table Management saves (add / rename / delete).
function readSavedTables() {
  try {
    const saved = localStorage.getItem(TABLES_STORAGE_KEY)

    if (!saved) return DEFAULT_TABLES

    const parsed = JSON.parse(saved)

    const valid =
      Array.isArray(parsed) &&
      parsed.every(
        (table) =>
          table &&
          table.id !== undefined &&
          typeof table.name === 'string' &&
          table.name.trim().length > 0
      )

    return valid ? parsed : DEFAULT_TABLES
  } catch {
    return DEFAULT_TABLES
  }
}

function nameKey(value) {
  return String(value || '').trim().toLowerCase()
}

function isValidSlot(value) {
  const slot = Number(value)

  return (
    value !== null &&
    value !== undefined &&
    value !== '' &&
    Number.isInteger(slot) &&
    slot >= 1 &&
    slot <= TABLE_CAPACITY
  )
}

// Same logic as Table Management: a PC sits in the slot saved in the
// database (position_slot). PCs without a valid/unique slot take the first
// free slots. This is why both pages always show the same slot.
function resolveSlots(assignedPCs) {
  const slots = Array(TABLE_CAPACITY).fill(null)
  const unplaced = []

  assignedPCs.forEach((pc) => {
    const raw = pc.position_slot

    if (isValidSlot(raw) && !slots[Number(raw) - 1]) {
      slots[Number(raw) - 1] = pc
    } else {
      unplaced.push(pc)
    }
  })

  unplaced.forEach((pc) => {
    const freeIndex = slots.findIndex((item) => !item)

    if (freeIndex !== -1) slots[freeIndex] = pc
  })

  return slots
}

// PC Name, IP Address and OS are only displayed (they come from MeshCentral).
const EMPTY_FORM = {
  pc_name: '',
  ip_address: '',
  os: '',
  table_id: '',
  slot_number: '',
}

const readOnlyClass =
  'w-full cursor-not-allowed rounded-lg border border-slate-200 bg-slate-100 px-4 py-2.5 text-sm text-slate-500 outline-none dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-400'

// ==================================================
// API HELPERS
// ==================================================

function getAuthHeaders(authToken, extraHeaders = {}) {
  const token = String(
    authToken ||
      localStorage.getItem('authToken') ||
      localStorage.getItem('token') ||
      ''
  ).trim()

  if (!token) {
    throw new Error('Authentication token not found. Please login again.')
  }

  return {
    Accept: 'application/json',
    Authorization: `Bearer ${token.replace(/^Bearer\s+/i, '')}`,
    ...extraHeaders,
  }
}

async function readResponse(response) {
  const data = await response.json().catch(() => ({}))

  if (!response.ok || data?.success === false) {
    const error = new Error(
      data?.message ||
        data?.error ||
        `Request failed (HTTP ${response.status}).`
    )

    error.status = response.status
    throw error
  }

  return data
}

function getPCArray(data) {
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.pcs)) return data.pcs
  if (Array.isArray(data?.data)) return data.data
  if (Array.isArray(data?.data?.pcs)) return data.data.pcs

  throw new Error('Unexpected PC list response from server.')
}

// Handles common hardware API response formats.
function getHardwareObject(result) {
  const candidates = [
    result?.hardware,
    result?.data?.hardware,
    result?.data?.data?.hardware,
    result?.data,
    result?.data?.data,
    result,
  ]

  return (
    candidates.find(
      (item) =>
        item &&
        typeof item === 'object' &&
        !Array.isArray(item) &&
        (
          item.cpu ||
          item.memory ||
          item.disks ||
          item.operatingSystem ||
          item.network ||
          item.system
        )
    ) || null
  )
}

// ==================================================
// SLOT LABEL
// ==================================================

function getSlotLabel(pc = {}) {
  return isValidSlot(pc.position_slot)
    ? `Slot ${String(Number(pc.position_slot)).padStart(2, '0')}`
    : NOT_ASSIGNED
}

// Normalize PC details received from different API field names.
// `id` (database primary key) and `display_id` are kept untouched.
function normalizePC(pc = {}) {
  return {
    ...pc,
    pc_name:
      pc.pc_name ||
      pc.name ||
      pc.hostname ||
      pc.computerName ||
      pc.computer_name ||
      'Unknown PC',

    ip_address:
      pc.ip_address ||
      pc.ip ||
      pc.ipAddress ||
      pc.ipaddress ||
      'Not available',

    // The backend keeps the legacy `location` field, but the UI treats it as
    // the assigned table number. The old default lab name is not a table.
    location:
      !pc.location || nameKey(pc.location) === nameKey(DEFAULT_LOCATION)
        ? NOT_ASSIGNED
        : String(pc.location).trim(),

    slot_label: getSlotLabel(pc),

    os:
      pc.os ||
      pc.operating_system ||
      pc.operatingSystem ||
      '—',
  }
}

// ==================================================
// DISPLAY ID HELPER
// ==================================================

function assignDisplayIds(list) {
  const items = Array.isArray(list) ? list : []

  if (items.length === 0) return []

  const backendIds = items.map((pc) => Number(pc?.display_id))

  const backendIdsValid =
    backendIds.every((value) => Number.isInteger(value) && value > 0) &&
    new Set(backendIds).size === items.length

  if (backendIdsValid) {
    return items
      .map((pc, index) => ({ ...pc, display_id: backendIds[index] }))
      .sort((a, b) => a.display_id - b.display_id)
  }

  return items
    .map((pc, index) => ({ pc, index }))
    .sort((a, b) => {
      const x = Number(a.pc?.id)
      const y = Number(b.pc?.id)
      const xValid = Number.isFinite(x)
      const yValid = Number.isFinite(y)

      if (xValid && yValid && x !== y) return x - y
      if (xValid !== yValid) return xValid ? -1 : 1

      return a.index - b.index
    })
    .map(({ pc }, position) => ({ ...pc, display_id: position + 1 }))
}

// ==================================================
// COMMON STYLES
// ==================================================

const cardClass =
  'rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800'

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:focus:ring-blue-500/20'

const primaryButton =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50'

const secondaryButton =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'

const cellClass = 'px-3 py-2.5 align-middle'

// ==================================================
// STATUS HELPERS
// ==================================================

function getStatus(value) {
  const status = String(value || 'unknown').trim().toLowerCase()

  if (status === 'online') {
    return {
      label: 'Online',
      badge:
        'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400',
      dot: 'bg-emerald-500',
      icon:
        'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400',
    }
  }

  if (status === 'offline') {
    return {
      label: 'Offline',
      badge:
        'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400',
      dot: 'bg-rose-500',
      icon:
        'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400',
    }
  }

  return {
    label: 'Unknown',
    badge:
      'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-400',
    dot: 'bg-amber-500',
    icon:
      'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400',
  }
}

function formatLastSeen(value) {
  if (!value) return 'Never'

  const date = new Date(value)

  return Number.isNaN(date.getTime())
    ? String(value).replace('T', ' ').slice(0, 19)
    : date.toLocaleString()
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

function formatGB(value) {
  if (value === null || value === undefined || value === '') return '—'

  const number = Number(value)

  return Number.isFinite(number) ? `${number.toFixed(2)} GB` : '—'
}

function formatPercent(value) {
  if (value === null || value === undefined || value === '') return '—'

  const number = Number(value)

  return Number.isFinite(number) ? `${number.toFixed(1)}%` : '—'
}

function clampPercent(value) {
  if (value === null || value === undefined || value === '') return 0

  const number = Number(value)

  return Number.isFinite(number) ? Math.min(100, Math.max(0, number)) : 0
}

function formatUptime(system = {}) {
  const days = Number(system.uptimeDays) || 0
  const hours = Number(system.uptimeHours) || 0
  const minutes = Number(system.uptimeMinutes) || 0

  return `${days} days, ${hours} hours, ${minutes} minutes`
}

// ==================================================
// SMALL COMPONENTS
// ==================================================

function StatusBadge({ status }) {
  const item = getStatus(status)

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${item.badge}`}
    >
      <span className={`h-2 w-2 rounded-full ${item.dot}`} />
      {item.label}
    </span>
  )
}

// All / Online / Offline filter buttons with PC counts.
function StatusFilter({ value, onChange, counts }) {
  return (
    <div
      role="group"
      aria-label="Filter PCs by status"
      className="inline-flex gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-700/60"
    >
      {PC_STATUS_TABS.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          aria-pressed={value === option.value}
          className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
            value === option.value
              ? 'bg-white text-blue-700 shadow-sm dark:bg-slate-800 dark:text-blue-300'
              : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          {option.label}
          <span className="ml-1.5 text-slate-400 dark:text-slate-500">
            {counts[option.value]}
          </span>
        </button>
      ))}
    </div>
  )
}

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

function SummaryCard({ title, count, description, icon: Icon, color }) {
  const styles = {
    blue: 'border-blue-200 bg-blue-50 text-blue-600 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-400',
    green:
      'border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400',
    red: 'border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400',
    amber:
      'border-amber-200 bg-amber-50 text-amber-600 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-400',
  }

  return (
    <article className={`rounded-xl border p-5 ${styles[color] || styles.blue}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium">{title}</p>
          <p className="mt-2 text-3xl font-bold text-slate-900 dark:text-slate-100">
            {count}
          </p>
        </div>

        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white dark:bg-slate-800">
          <Icon size={22} />
        </span>
      </div>

      <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
        {description}
      </p>
    </article>
  )
}

function Field({ id, label, children }) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-200"
      >
        {label}
      </label>
      {children}
    </div>
  )
}

function HardwareInfo({ label, value, icon: Icon, accent = 'blue' }) {
  const displayValue =
    value === 0
      ? '0'
      : value === null || value === undefined || value === ''
        ? '—'
        : value

  const iconColors = {
    blue: 'text-blue-600 dark:text-blue-400',
    cyan: 'text-cyan-600 dark:text-cyan-400',
    green: 'text-emerald-600 dark:text-emerald-400',
    orange: 'text-orange-600 dark:text-orange-400',
    slate: 'text-slate-500 dark:text-slate-400',
  }

  return (
    <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900/60">
      <div className="flex items-center gap-2">
        {Icon && (
          <Icon
            size={14}
            className={`shrink-0 ${iconColors[accent] || iconColors.blue}`}
          />
        )}
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {label}
        </p>
      </div>

      <p className="mt-2 break-words text-sm font-semibold text-slate-800 dark:text-slate-200">
        {displayValue}
      </p>
    </div>
  )
}

function HardwareProgress({ label, value, color = 'blue' }) {
  const percentage = clampPercent(value)

  const colors = {
    blue: 'bg-blue-500',
    green: 'bg-emerald-500',
    orange: 'bg-orange-500',
    cyan: 'bg-cyan-500',
  }

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
          {label}
        </span>

        <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
          {formatPercent(value)}
        </span>
      </div>

      <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
        <div
          className={`h-full rounded-full transition-all duration-700 ${colors[color] || colors.blue}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  )
}

function UsageChart({ title, value, subtitle, icon: Icon, color = 'blue' }) {
  const percentage = clampPercent(value)

  const colors = {
    blue: {
      ring: '#3b82f6',
      text: 'text-blue-600 dark:text-blue-400',
      icon: 'bg-blue-100 text-blue-600 dark:bg-blue-500/20 dark:text-blue-300',
    },
    green: {
      ring: '#10b981',
      text: 'text-emerald-600 dark:text-emerald-400',
      icon:
        'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300',
    },
    orange: {
      ring: '#f97316',
      text: 'text-orange-600 dark:text-orange-400',
      icon:
        'bg-orange-100 text-orange-600 dark:bg-orange-500/20 dark:text-orange-300',
    },
  }

  const style = colors[color] || colors.blue

  return (
    <div className={`${cardClass} p-5`}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold text-slate-800 dark:text-slate-100">
            {title}
          </h3>
          <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
            {subtitle || 'Current reading'}
          </p>
        </div>

        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${style.icon}`}
        >
          <Icon size={20} />
        </span>
      </div>

      <div className="mt-5 flex justify-center">
        <div
          className="relative flex h-36 w-36 items-center justify-center rounded-full"
          style={{
            background: `conic-gradient(${style.ring} ${percentage * 3.6}deg, #e2e8f0 0deg)`,
          }}
        >
          <div className="flex h-28 w-28 flex-col items-center justify-center rounded-full bg-white dark:bg-slate-800">
            <span className={`text-3xl font-bold ${style.text}`}>
              {formatPercent(value)}
            </span>
            <span className="mt-1 text-xs text-slate-400">Usage</span>
          </div>
        </div>
      </div>

      <p className="mt-4 text-center text-xs text-slate-500 dark:text-slate-400">
        Current hardware reading
      </p>
    </div>
  )
}

function HardwareSection({
  title,
  description,
  icon: Icon,
  children,
  accent = 'blue',
}) {
  const accents = {
    blue: 'bg-blue-100 text-blue-600 dark:bg-blue-500/20 dark:text-blue-300',
    green:
      'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300',
    orange:
      'bg-orange-100 text-orange-600 dark:bg-orange-500/20 dark:text-orange-300',
    cyan: 'bg-cyan-100 text-cyan-600 dark:bg-cyan-500/20 dark:text-cyan-300',
    slate:
      'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
  }

  return (
    <section className={`${cardClass} overflow-hidden`}>
      <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-700">
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${accents[accent] || accents.blue}`}
        >
          <Icon size={20} />
        </span>

        <div>
          <h3 className="font-bold text-slate-900 dark:text-slate-100">
            {title}
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {description}
          </p>
        </div>
      </div>

      <div className="p-5">{children}</div>
    </section>
  )
}

// ==================================================
// PC IDENTITY CARD IN HARDWARE MODAL
// ==================================================

function PCIdentity({ pc }) {
  const normalizedPC = normalizePC(pc)
  const status = getStatus(pc.status)

  const identityCards = [
    {
      label: 'PC Name',
      value: normalizedPC.pc_name,
      icon: Monitor,
      color:
        'bg-blue-50 border-blue-200 dark:bg-blue-500/10 dark:border-blue-500/20',
      iconColor: 'bg-blue-100 text-blue-600 dark:bg-blue-500/20 dark:text-blue-300',
      labelColor: 'text-blue-700 dark:text-blue-300',
    },
    {
      label: 'IP Address',
      value: normalizedPC.ip_address,
      icon: Network,
      color:
        'bg-cyan-50 border-cyan-200 dark:bg-cyan-500/10 dark:border-cyan-500/20',
      iconColor: 'bg-cyan-100 text-cyan-600 dark:bg-cyan-500/20 dark:text-cyan-300',
      labelColor: 'text-cyan-700 dark:text-cyan-300',
    },
    {
      label: 'Table Number',
      value: normalizedPC.location,
      icon: LayoutGrid,
      color:
        'bg-sky-50 border-sky-200 dark:bg-sky-500/10 dark:border-sky-500/20',
      iconColor: 'bg-sky-100 text-sky-600 dark:bg-sky-500/20 dark:text-sky-300',
      labelColor: 'text-sky-700 dark:text-sky-300',
    },
    {
      label: 'Position (Slot)',
      value: normalizedPC.slot_label,
      icon: LayoutGrid,
      color:
        'bg-indigo-50 border-indigo-200 dark:bg-indigo-500/10 dark:border-indigo-500/20',
      iconColor:
        'bg-indigo-100 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300',
      labelColor: 'text-indigo-700 dark:text-indigo-300',
    },
  ]

  return (
    <div className="border-b border-blue-500/20 p-4 sm:px-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {identityCards.map((item) => {
          const Icon = item.icon

          return (
            <div
              key={item.label}
              className={`flex min-w-0 items-center gap-3 rounded-xl border p-3 ${item.color}`}
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${item.iconColor}`}
              >
                <Icon size={19} />
              </span>

              <div className="min-w-0">
                <p className={`text-xs font-semibold ${item.labelColor}`}>
                  {item.label}
                </p>
                <p className="mt-1 break-all text-sm font-bold text-slate-800 dark:text-slate-100">
                  {item.value}
                </p>
              </div>
            </div>
          )
        })}
      </div>

      <div className="mt-3">
        <span
          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${status.badge}`}
        >
          <span className={`h-2 w-2 rounded-full ${status.dot}`} />
          {status.label}
        </span>
      </div>
    </div>
  )
}

// ==================================================
// HARDWARE MODAL
// ==================================================

function HardwareModal({
  pc,
  data,
  loading,
  error,
  onClose,
  onRefresh,
}) {
  if (!pc) return null

  const normalizedPC = normalizePC(pc)
  const hardware = getHardwareObject(data)

  const cpu = hardware?.cpu || {}
  const memory = hardware?.memory || {}
  const disks = Array.isArray(hardware?.disks) ? hardware.disks : []
  const os = hardware?.operatingSystem || {}
  const network = hardware?.network || {}
  const system = hardware?.system || {}

  const adapters = Array.isArray(network.adapters) ? network.adapters : []
  const configurations = Array.isArray(network.configurations)
    ? network.configurations
    : []

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 p-2 backdrop-blur-sm sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="hardware-modal-title"
        className="flex max-h-[95vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-slate-50 shadow-2xl dark:bg-slate-900"
      >
        {/* MODAL HEADER */}

        <div className="relative shrink-0 overflow-hidden bg-gradient-to-r from-blue-700 via-blue-600 to-cyan-600 text-white">
          <div className="absolute -right-10 -top-20 h-56 w-56 rounded-full bg-white/10" />
          <div className="absolute -bottom-24 left-1/3 h-48 w-48 rounded-full bg-cyan-300/10" />

          <div className="relative flex items-center justify-between gap-4 px-5 py-5 sm:px-7">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15">
                <Monitor size={25} />
              </span>

              <div className="min-w-0">
                <h2
                  id="hardware-modal-title"
                  className="text-lg font-bold sm:text-xl"
                >
                  Hardware Monitoring
                </h2>
                <p className="mt-1 text-sm text-blue-100">
                  Computer hardware and system information
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close hardware details"
              className="rounded-lg p-2 transition hover:bg-white/15"
            >
              <X size={22} />
            </button>
          </div>

          <PCIdentity pc={normalizedPC} />
        </div>

        {/* MODAL CONTENT */}

        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          {loading ? (
            <div className="flex min-h-80 flex-col items-center justify-center gap-4">
              <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-100 text-blue-600 dark:bg-blue-500/20 dark:text-blue-300">
                <Activity size={30} className="animate-pulse" />
              </span>

              <div className="text-center">
                <p className="font-semibold text-slate-800 dark:text-slate-100">
                  Collecting Hardware Information
                </p>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Connecting to {normalizedPC.pc_name}...
                </p>
              </div>

              <div className="h-1.5 w-48 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                <div className="h-full w-1/2 animate-pulse rounded-full bg-blue-600" />
              </div>
            </div>
          ) : error ? (
            <div className="flex min-h-80 flex-col items-center justify-center text-center">
              <span className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">
                <AlertTriangle size={30} />
              </span>

              <h3 className="font-bold text-slate-900 dark:text-slate-100">
                Unable to retrieve hardware details
              </h3>

              <p className="mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
                {error}
              </p>

              <button
                type="button"
                onClick={onRefresh}
                className={`${primaryButton} mt-5`}
              >
                <RefreshCw size={16} />
                Try Again
              </button>
            </div>
          ) : hardware ? (
            <div className="space-y-5">
              {/* RESOURCE OVERVIEW */}

              <section>
                <div className="mb-4">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    Resource Overview
                  </h3>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    Current CPU, memory and storage utilization
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  <UsageChart
                    title="CPU Usage"
                    value={cpu.usagePercent}
                    subtitle={cpu.name || 'Processor'}
                    icon={Cpu}
                    color="blue"
                  />

                  <UsageChart
                    title="Memory Usage"
                    value={memory.usagePercent}
                    subtitle={`${formatGB(memory.usedGB)} / ${formatGB(memory.totalGB)}`}
                    icon={MemoryStick}
                    color="green"
                  />

                  <UsageChart
                    title="Storage Usage"
                    value={disks[0]?.usagePercent}
                    subtitle={
                      disks.length
                        ? `${disks.length} storage device(s) detected`
                        : 'No storage information'
                    }
                    icon={HardDrive}
                    color="orange"
                  />
                </div>
              </section>

              {/* CPU */}

              <HardwareSection
                title="Processor Information"
                description="CPU specifications and utilization"
                icon={Cpu}
                accent="blue"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <HardwareInfo label="Processor Name" value={cpu.name} />
                  <HardwareInfo label="Manufacturer" value={cpu.manufacturer} />
                  <HardwareInfo
                    label="Maximum Clock Speed"
                    value={
                      cpu.maxClockMHz != null
                        ? `${cpu.maxClockMHz} MHz`
                        : '—'
                    }
                  />
                  <HardwareInfo label="CPU Cores" value={cpu.cores} />
                  <HardwareInfo
                    label="Logical Processors"
                    value={cpu.logicalProcessors}
                  />
                </div>

                <div className="mt-5">
                  <HardwareProgress
                    label="CPU Utilization"
                    value={cpu.usagePercent}
                    color="blue"
                  />
                </div>
              </HardwareSection>

              {/* MEMORY */}

              <HardwareSection
                title="Memory Information"
                description="Installed RAM and memory utilization"
                icon={MemoryStick}
                accent="green"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <HardwareInfo
                    label="Total RAM"
                    value={formatGB(memory.totalGB)}
                    accent="green"
                  />
                  <HardwareInfo
                    label="Used RAM"
                    value={formatGB(memory.usedGB)}
                    accent="green"
                  />
                  <HardwareInfo
                    label="Free RAM"
                    value={formatGB(memory.freeGB)}
                    accent="green"
                  />
                  <HardwareInfo
                    label="Memory Usage"
                    value={formatPercent(memory.usagePercent)}
                    accent="green"
                  />
                </div>

                <div className="mt-5">
                  <HardwareProgress
                    label="RAM Utilization"
                    value={memory.usagePercent}
                    color="green"
                  />
                </div>
              </HardwareSection>

              {/* STORAGE */}

              <HardwareSection
                title="Storage Devices"
                description="Disk capacity and available storage"
                icon={HardDrive}
                accent="orange"
              >
                {disks.length > 0 ? (
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    {disks.map((disk, index) => (
                      <div
                        key={`${disk.drive || 'disk'}-${index}`}
                        className="rounded-xl border border-orange-200 bg-orange-50/60 p-4 dark:border-orange-500/20 dark:bg-orange-500/5"
                      >
                        <div className="mb-4 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-100 text-orange-600 dark:bg-orange-500/20 dark:text-orange-300">
                              <HardDrive size={21} />
                            </span>

                            <div>
                              <p className="font-bold text-slate-900 dark:text-slate-100">
                                {disk.drive || `Disk ${index + 1}`}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                {disk.volumeName || 'Local Disk'}
                              </p>
                            </div>
                          </div>

                          <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-bold text-orange-700 dark:bg-orange-500/20 dark:text-orange-300">
                            {formatPercent(disk.usagePercent)}
                          </span>
                        </div>

                        <HardwareProgress
                          label="Disk Usage"
                          value={disk.usagePercent}
                          color="orange"
                        />

                        <div className="mt-4 grid grid-cols-3 gap-2">
                          <HardwareInfo
                            label="Total"
                            value={formatGB(disk.totalGB)}
                            accent="orange"
                          />
                          <HardwareInfo
                            label="Used"
                            value={formatGB(disk.usedGB)}
                            accent="orange"
                          />
                          <HardwareInfo
                            label="Free"
                            value={formatGB(disk.freeGB)}
                            accent="orange"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    No disk information available.
                  </p>
                )}
              </HardwareSection>

              {/* OPERATING SYSTEM */}

              <HardwareSection
                title="Operating System"
                description="Windows version and computer details"
                icon={Server}
                accent="blue"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <HardwareInfo label="Operating System" value={os.name} />
                  <HardwareInfo label="Version" value={os.version} />
                  <HardwareInfo label="Build Number" value={os.build} />
                  <HardwareInfo label="Architecture" value={os.architecture} />
                  <HardwareInfo
                    label="Computer Name"
                    value={system.computerName || normalizedPC.pc_name}
                  />
                </div>
              </HardwareSection>

              {/* NETWORK */}

              <HardwareSection
                title="Network Information"
                description="Network adapters, IP addresses and connection status"
                icon={Wifi}
                accent="cyan"
              >
                {adapters.length > 0 ? (
                  <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                    {adapters.map((adapter, index) => (
                      <div
                        key={`${adapter.name || 'adapter'}-${index}`}
                        className="rounded-xl border border-cyan-200 p-4 dark:border-cyan-500/20"
                      >
                        <div className="mb-3 flex items-center gap-2">
                          <Wifi size={18} className="text-cyan-600 dark:text-cyan-400" />
                          <p className="font-bold text-slate-900 dark:text-slate-100">
                            {adapter.name || 'Network Adapter'}
                          </p>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <HardwareInfo
                            label="Description"
                            value={adapter.description}
                            accent="cyan"
                          />
                          <HardwareInfo
                            label="MAC Address"
                            value={adapter.macAddress}
                            accent="cyan"
                          />
                          <HardwareInfo
                            label="Link Speed"
                            value={adapter.linkSpeed}
                            accent="cyan"
                          />
                          <HardwareInfo
                            label="Status"
                            value={adapter.status}
                            accent="cyan"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    No network adapter information available.
                  </p>
                )}

                {configurations.length > 0 && (
                  <div className="mt-5">
                    <h4 className="mb-3 text-sm font-bold text-slate-800 dark:text-slate-200">
                      IPv4 Configuration
                    </h4>

                    <div className="space-y-2">
                      {configurations.map((item, index) => (
                        <div
                          key={`${item.adapter || 'network'}-${index}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-100 bg-cyan-50 px-4 py-3 dark:border-cyan-500/20 dark:bg-cyan-500/10"
                        >
                          <span className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                            <Network size={16} className="text-cyan-600 dark:text-cyan-400" />
                            {item.adapter || 'Network'}
                          </span>

                          <span className="break-all text-sm font-bold text-slate-900 dark:text-slate-100">
                            {Array.isArray(item.ipv4)
                              ? item.ipv4.join(', ')
                              : item.ipv4 || 'No IPv4 address'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </HardwareSection>

              {/* SYSTEM INFORMATION */}

              <HardwareSection
                title="System Information"
                description="PC uptime and last startup information"
                icon={Activity}
                accent="slate"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <HardwareInfo
                    label="System Uptime"
                    value={formatUptime(system)}
                    icon={Clock3}
                    accent="slate"
                  />

                  <HardwareInfo
                    label="Last Boot Time"
                    value={system.lastBootTime}
                    icon={CalendarClock}
                    accent="slate"
                  />

                  <HardwareInfo
                    label="Computer Name"
                    value={system.computerName || normalizedPC.pc_name}
                    icon={Monitor}
                    accent="slate"
                  />
                </div>
              </HardwareSection>

              {/* COLLECTION INFO */}

              <div className="flex flex-col gap-2 rounded-xl border border-blue-200 bg-blue-50 p-4 dark:border-blue-500/20 dark:bg-blue-500/10 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-blue-800 dark:text-blue-300">
                  <CheckCircle2 size={17} />
                  Hardware information collected
                </div>

                <p className="text-xs text-blue-700 dark:text-blue-300">
                  Last collected: {formatLastSeen(hardware.collectedAt)}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex min-h-64 flex-col items-center justify-center text-center">
              <Info size={32} className="text-slate-400" />
              <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                No hardware information available.
              </p>
            </div>
          )}
        </div>

        {/* MODAL FOOTER */}

        <div className="flex shrink-0 flex-col-reverse gap-3 border-t border-slate-200 bg-white px-5 py-4 dark:border-slate-700 dark:bg-slate-800 sm:flex-row sm:justify-between">
          <button
            type="button"
            onClick={onClose}
            className={secondaryButton}
          >
            <X size={16} />
            Close
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className={primaryButton}
          >
            <RefreshCw
              size={16}
              className={loading ? 'animate-spin' : ''}
            />
            {loading ? 'Collecting...' : 'Refresh Hardware'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ==================================================
// MAIN PC MANAGEMENT COMPONENT
// ==================================================

function PCManagement({
  pcs: suppliedPCs,
  loading: suppliedLoading = false,
  refreshing: suppliedRefreshing = false,
  onRefresh,
  authToken,
  onLogout,
}) {
  const { showAlert, showConfirm } = useAlert()

  const [localPCs, setLocalPCs] = useState([])
  const [localLoading, setLocalLoading] = useState(true)

  // Tables defined in Table Management (shared through localStorage).
  const [tables, setTables] = useState(readSavedTables)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  const [syncing, setSyncing] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)

  const [form, setForm] = useState({ ...EMPTY_FORM })
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Hardware modal state
  const [selectedHardwarePC, setSelectedHardwarePC] = useState(null)
  const [hardwareData, setHardwareData] = useState(null)
  const [hardwareLoading, setHardwareLoading] = useState(false)
  const [hardwareError, setHardwareError] = useState('')

  const refreshInFlight = useRef(false)
  const onRefreshRef = useRef(onRefresh)
  const hardwareRequestId = useRef(0)
  const hardwareController = useRef(null)
  const hardwareRequestPC = useRef(null)

  useEffect(() => {
    onRefreshRef.current = onRefresh
  }, [onRefresh])

  const useParentPCs =
    Array.isArray(suppliedPCs) && typeof onRefresh === 'function'

  const rawPCList = useParentPCs ? suppliedPCs : localPCs
  const loading = useParentPCs ? suppliedLoading : localLoading

  // ==================================================
  // KEEP TABLES IN SYNC WITH TABLE MANAGEMENT
  // ==================================================

  const refreshTables = useCallback(() => {
    const next = readSavedTables()

    setTables((current) =>
      JSON.stringify(current) === JSON.stringify(next) ? current : next
    )
  }, [])

  useEffect(() => {
    const onStorage = (event) => {
      if (!event.key || event.key === TABLES_STORAGE_KEY) refreshTables()
    }

    window.addEventListener('storage', onStorage)
    window.addEventListener('focus', refreshTables)

    const timerId = window.setInterval(refreshTables, AUTO_REFRESH_MS)

    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('focus', refreshTables)
      window.clearInterval(timerId)
    }
  }, [refreshTables])

  // ==================================================
  // PC LIST (with the same table / slot logic as Table Management)
  // ==================================================

  const basePCs = useMemo(() => assignDisplayIds(rawPCList), [rawPCList])

  // table name -> slot layout (array of TABLE_CAPACITY PCs / nulls)
  const layouts = useMemo(() => {
    const map = new Map()

    tables.forEach((table) => {
      const assigned = basePCs.filter(
        (pc) => nameKey(pc.location) === nameKey(table.name)
      )

      map.set(nameKey(table.name), resolveSlots(assigned))
    })

    return map
  }, [basePCs, tables])

  const pcList = useMemo(
    () =>
      basePCs.map((pc) => {
        const layout = layouts.get(nameKey(pc.location))

        if (!layout) return { ...pc, position_slot: null }

        const index = layout.findIndex(
          (item) => item && String(item.id) === String(pc.id)
        )

        return { ...pc, position_slot: index === -1 ? null : index + 1 }
      }),
    [basePCs, layouts]
  )

  // ==================================================
  // AUTH ERROR HANDLING
  // ==================================================

  const handleRequestError = useCallback(
    (err) => {
      if (
        err?.status === 401 ||
        /token.*(invalid|expired|required|not found)/i.test(
          err?.message || ''
        )
      ) {
        if (typeof onLogout === 'function') onLogout()
      }
    },
    [onLogout]
  )

  // ==================================================
  // LOAD PCs
  // ==================================================

  const loadPCs = useCallback(
    async (silent = false) => {
      if (refreshInFlight.current) return

      refreshInFlight.current = true

      if (!silent) {
        setError('')
        if (!useParentPCs) setLocalLoading(true)
      }

      try {
        if (useParentPCs) {
          const result = await onRefreshRef.current()

          if (result === false) {
            throw new Error('Unable to load PCs from the backend.')
          }

          return
        }

        const response = await fetch(API_URL, {
          method: 'GET',
          headers: getAuthHeaders(authToken),
          cache: 'no-store',
        })

        const data = await readResponse(response)
        setLocalPCs(getPCArray(data))
      } catch (err) {
        handleRequestError(err)

        if (!silent) setError(err.message || 'Unable to load PCs.')
        throw err
      } finally {
        refreshInFlight.current = false

        if (!useParentPCs && !silent) {
          setLocalLoading(false)
        }
      }
    },
    [useParentPCs, authToken, handleRequestError]
  )

  // ==================================================
  // AUTO REFRESH
  // ==================================================

  useEffect(() => {
    let cancelled = false

    const refresh = async (silent = false) => {
      if (cancelled || refreshInFlight.current) return

      try {
        await loadPCs(silent)
      } catch {
        // Silent automatic refresh.
      }
    }

    void refresh(false)

    const timerId = window.setInterval(() => {
      void refresh(true)
    }, AUTO_REFRESH_MS)

    return () => {
      cancelled = true
      window.clearInterval(timerId)
    }
  }, [loadPCs])

  // ==================================================
  // STATISTICS
  // ==================================================

  const onlineCount = pcList.filter(
    (pc) => getStatus(pc.status).label === 'Online'
  ).length

  const offlineCount = pcList.filter(
    (pc) => getStatus(pc.status).label === 'Offline'
  ).length

  const unknownCount = pcList.length - onlineCount - offlineCount
  const totalCount = pcList.length

  // Counts shown on the All / Online / Offline filter buttons.
  const statusCounts = {
    all: totalCount,
    online: onlineCount,
    offline: offlineCount,
  }

  const percent = (value) =>
    totalCount > 0 ? Math.round((value / totalCount) * 100) : 0

  // ==================================================
  // SEARCH AND FILTER
  // (pcList is already in ascending display_id order)
  // ==================================================

  const filteredPCs = useMemo(() => {
    const query = search.trim().toLowerCase()

    return pcList.filter((originalPC) => {
      const pc = normalizePC(originalPC)

      const matchesSearch =
        !query ||
        [
          pc.display_id,
          pc.pc_name,
          pc.ip_address,
          pc.location,
          pc.slot_label,
          pc.os,
          pc.status,
          pc.last_seen,
        ].some((value) =>
          String(value ?? '').toLowerCase().includes(query)
        )

      const status = getStatus(pc.status).label.toLowerCase()
      const matchesStatus =
        statusFilter === 'all' || status === statusFilter

      return matchesSearch && matchesStatus
    })
  }, [pcList, search, statusFilter])

  // ==================================================
  // TABLE NUMBER / SLOT OPTIONS FOR THE EDIT FORM
  // ==================================================

  const selectedTable = useMemo(
    () =>
      tables.find((table) => String(table.id) === String(form.table_id)) ||
      null,
    [tables, form.table_id]
  )

  // Slots of the selected table already used by OTHER PCs.
  const occupiedSlots = useMemo(() => {
    const map = new Map()

    if (editingId === null || !selectedTable) return map

    const layout = layouts.get(nameKey(selectedTable.name)) || []

    layout.forEach((pc, index) => {
      if (pc && String(pc.id) !== String(editingId)) {
        map.set(index + 1, normalizePC(pc).pc_name)
      }
    })

    return map
  }, [layouts, selectedTable, editingId])

  // Number of PCs per table (to disable full tables).
  function tableUsage(table) {
    const layout = layouts.get(nameKey(table.name)) || []

    const count = layout.filter(Boolean).length
    const hasCurrentPC = layout.some(
      (pc) => pc && String(pc.id) === String(editingId)
    )

    return { count, hasCurrentPC }
  }

  function firstFreeSlot(table) {
    const layout = layouts.get(nameKey(table.name)) || []

    const index = layout.findIndex(
      (pc) => !pc || String(pc.id) === String(editingId)
    )

    return index === -1 ? '' : String(index + 1)
  }

  // ==================================================
  // EDIT FORM
  // ==================================================

  function resetEditForm() {
    setEditingId(null)
    setForm({ ...EMPTY_FORM })
  }

  function handleChange(event) {
    const { name, value } = event.target

    setForm((current) => {
      const next = { ...current, [name]: value }

      // Changing the table picks the first free slot of that table.
      if (name === 'table_id') {
        const table = tables.find((item) => String(item.id) === String(value))

        next.slot_number = table ? firstFreeSlot(table) : ''
      }

      return next
    })
  }

  function handleEdit(originalPC) {
    const pc = normalizePC(originalPC)

    // Uses the database id, never display_id.
    if (pc.id === undefined || pc.id === null) {
      setError('This PC has no valid ID and cannot be edited.')
      return
    }

    refreshTables()

    const currentTable = readSavedTables().find(
      (table) => nameKey(table.name) === nameKey(pc.location)
    )

    setEditingId(pc.id)

    setForm({
      pc_name: pc.pc_name,
      ip_address: pc.ip_address,
      os: pc.os,
      table_id: currentTable ? String(currentTable.id) : '',
      slot_number:
        currentTable && isValidSlot(originalPC.position_slot)
          ? String(Number(originalPC.position_slot))
          : '',
    })

    setError('')
    setSuccess('')

    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function handleSaveEdit(event) {
    event.preventDefault()

    if (editingId === null) return

    const table = selectedTable
    const slotNumber =
      form.slot_number === '' ? null : Number(form.slot_number)

    if (table && slotNumber === null) {
      setError('Please select a Position (Slot) for this table.')
      return
    }

    // One slot can hold only one PC.
    if (table) {
      const layout = layouts.get(nameKey(table.name)) || []
      const occupant = layout[slotNumber - 1]

      if (occupant && String(occupant.id) !== String(editingId)) {
        setError(
          `${table.name} / Slot ${String(slotNumber).padStart(2, '0')} is already used by ${normalizePC(occupant).pc_name}.`
        )
        return
      }

      const { count, hasCurrentPC } = tableUsage(table)

      if (!hasCurrentPC && count >= TABLE_CAPACITY) {
        setError(`${table.name} is full. Maximum ${TABLE_CAPACITY} PCs.`)
        return
      }
    }

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      // PC Name, IP Address and OS are not editable here, so the CURRENT
      // values from the latest list are sent back unchanged.
      const currentPC = normalizePC(
        pcList.find((raw) => String(raw.id) === String(editingId)) || {}
      )

      const currentOS = currentPC.os === '—' ? 'Other' : currentPC.os

      // Same payload format as Location Management:
      // location = table name, position_slot = slot number.
      const response = await fetch(
        `${API_URL}/${encodeURIComponent(String(editingId))}`,
        {
          method: 'PUT',
          headers: getAuthHeaders(authToken, {
            'Content-Type': 'application/json',
          }),
          body: JSON.stringify({
            pc_name: currentPC.pc_name,
            ip_address: currentPC.ip_address,
            os: currentOS,
            location: table ? table.name : DEFAULT_LOCATION,
            position_slot: table ? slotNumber : null,
          }),
        }
      )

      await readResponse(response)

      resetEditForm()
      setSuccess('PC table number and slot updated successfully.')

      try {
        await loadPCs(true)
      } catch {
        setError(
          'PC was updated, but the list could not refresh automatically.'
        )
      }
    } catch (err) {
      handleRequestError(err)
      setError(err.message || 'Unable to update PC details.')
    } finally {
      setSaving(false)
    }
  }

  // ==================================================
  // HARDWARE MONITORING
  // ==================================================

  const loadHardwareDetails = useCallback(
    async (pc, options = {}) => {
      if (pc?.id === undefined || pc?.id === null) {
        setHardwareError('Invalid PC ID.')
        return
      }

      // Do not send hardware commands to PCs that are not online.
      if (String(pc.status || '').toLowerCase() !== 'online') {
        setHardwareError('This PC is offline. Connect the PC and try again.')
        setHardwareLoading(false)
        return
      }

      const pcId = String(pc.id)

      // Ignore repeated clicks for the same PC while its request is running.
      if (
        !options.force &&
        hardwareController.current &&
        hardwareRequestPC.current === pcId
      ) {
        return
      }

      // A new PC selection or manual refresh cancels the previous request.
      if (hardwareController.current) {
        hardwareController.current.abort()
      }

      const controller = new AbortController()
      hardwareController.current = controller
      hardwareRequestPC.current = pcId

      const requestId = ++hardwareRequestId.current
      const timeoutId = window.setTimeout(() => controller.abort(), 40000)

      setHardwareLoading(true)
      setHardwareError('')
      setHardwareData(null)

      try {
        const response = await fetch(
          `${HARDWARE_API_URL}/${encodeURIComponent(pcId)}`,
          {
            method: 'GET',
            headers: getAuthHeaders(authToken),
            cache: 'no-store',
            signal: controller.signal,
          }
        )

        const result = await readResponse(response)

        if (
          requestId !== hardwareRequestId.current ||
          controller.signal.aborted
        ) return

        const hardware = getHardwareObject(result)

        if (!hardware) {
          throw new Error(
            'Hardware information was not returned by the server.'
          )
        }

        setHardwareData({ hardware })
      } catch (err) {
        if (requestId !== hardwareRequestId.current) return

        if (err?.name === 'AbortError') {
          // Closing the modal or selecting another PC is an intentional abort.
          if (hardwareController.current === controller) {
            setHardwareError(
              'The hardware request took too long. Check the PC and MeshCentral agent, then try again.'
            )
          }
          return
        }

        handleRequestError(err)
        setHardwareError(
          err.message || 'Unable to retrieve hardware information.'
        )
      } finally {
        window.clearTimeout(timeoutId)

        if (requestId === hardwareRequestId.current) {
          setHardwareLoading(false)
        }

        if (hardwareController.current === controller) {
          hardwareController.current = null
          hardwareRequestPC.current = null
        }
      }
    },
    [authToken, handleRequestError]
  )

  function handleViewHardware(originalPC) {
    if (
      !originalPC ||
      originalPC.id === undefined ||
      originalPC.id === null
    ) {
      setError('This PC has no valid ID.')
      return
    }

    const selectedPC = normalizePC(originalPC)

    if (String(selectedPC.status || '').toLowerCase() !== 'online') {
      setHardwareError('This PC is offline. Connect the PC before viewing hardware information.')
      setSelectedHardwarePC(selectedPC)
      setHardwareData(null)
      setHardwareLoading(false)
      return
    }

    setSelectedHardwarePC(selectedPC)
    setHardwareData(null)
    setHardwareError('')

    void loadHardwareDetails(selectedPC)
  }

  function handleCloseHardware() {
    hardwareRequestId.current += 1

    if (hardwareController.current) {
      hardwareController.current.abort()
      hardwareController.current = null
    }

    hardwareRequestPC.current = null
    setSelectedHardwarePC(null)
    setHardwareData(null)
    setHardwareError('')
    setHardwareLoading(false)
  }

  // ==================================================
  // MESHCENTRAL SYNC
  // ==================================================

  async function handleSync() {
    setSyncing(true)
    setError('')
    setSuccess('')

    try {
      const response = await fetch(SYNC_URL, {
        method: 'POST',
        headers: getAuthHeaders(authToken),
      })

      const result = await readResponse(response)

      try {
        await loadPCs(true)
      } catch {
        // Refresh can happen again automatically.
      }

      const syncedCount =
        result.synced ??
        result.data?.synced ??
        result.data?.count

      const changedCount =
        result.ipChanged ??
        result.data?.ipChanged ??
        0

      setSuccess(
        typeof syncedCount === 'number'
          ? `MeshCentral sync completed. ${syncedCount} PC(s) synchronized, ${changedCount} IP address(es) changed.`
          : 'MeshCentral sync completed. PC list refreshed.'
      )
    } catch (err) {
      handleRequestError(err)
      setError(
        err.message ||
          'Unable to synchronize PCs. Check the backend and MeshCentral connection.'
      )
    } finally {
      setSyncing(false)
    }
  }

  // ==================================================
  // DELETE PC
  // ==================================================

  async function handleDelete(originalPC) {
    const pc = normalizePC(originalPC)

    // Uses the database id, never display_id.
    if (pc.id === undefined || pc.id === null) {
      showAlert('This PC has no valid ID and cannot be deleted.', 'error')
      return
    }

    const confirmed = await showConfirm({
      title: 'Delete PC?',
      message:
        `Are you sure you want to delete ${pc.pc_name}?\n\n` +
        'This will remove the PC from CPCM Database and MeshCentral.',
      confirmText: 'Delete PC',
      cancelText: 'Cancel',
      danger: true,
    })

    if (!confirmed) return

    setDeletingId(pc.id)
    setError('')
    setSuccess('')

    try {
      const response = await fetch(
        `${API_URL}/${encodeURIComponent(String(pc.id))}`,
        {
          method: 'DELETE',
          headers: getAuthHeaders(authToken),
        }
      )

      const result = await readResponse(response)

      if (String(editingId) === String(pc.id)) {
        resetEditForm()
      }

      if (
        selectedHardwarePC &&
        String(selectedHardwarePC.id) === String(pc.id)
      ) {
        handleCloseHardware()
      }

      showAlert(result.message || 'PC successfully deleted.', 'success')

      try {
        await loadPCs(true)
      } catch {
        showAlert(
          'PC was deleted, but the list could not refresh.',
          'warning'
        )
      }
    } catch (err) {
      handleRequestError(err)
      showAlert(err.message || 'Unable to delete PC.', 'error')
    } finally {
      setDeletingId(null)
    }
  }

  // ==================================================
  // BUSY STATE
  // ==================================================

  const busy =
    loading ||
    suppliedRefreshing ||
    saving ||
    syncing ||
    deletingId !== null

  const isFiltered = Boolean(search) || statusFilter !== 'all'

  // ==================================================
  // MAIN UI
  // ==================================================

  return (
    <>
      <main className="min-w-0 space-y-6 bg-slate-50 p-4 text-slate-800 sm:p-6 lg:p-7 dark:bg-slate-900 dark:text-slate-200">
        {/* PAGE HEADER */}

        <section className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              PC Management
            </h1>

            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Monitor laboratory computers and manage registered PC details.
            </p>

            <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
              Automatic list refresh: every 5 seconds.
            </p>
          </div>

          <button
            type="button"
            onClick={handleSync}
            disabled={busy}
            className={`${primaryButton} shrink-0`}
          >
            <CloudDownload
              size={17}
              className={syncing ? 'animate-pulse' : ''}
            />
            {syncing ? 'Syncing...' : 'Sync MeshCentral'}
          </button>
        </section>

        {/* ERROR MESSAGE */}

        {error && (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
          >
            <p>{error}</p>
            <button
              type="button"
              onClick={() => setError('')}
              aria-label="Dismiss error"
              className="rounded p-1 hover:bg-rose-100 dark:hover:bg-rose-500/20"
            >
              <X size={17} />
            </button>
          </div>
        )}

        {/* SUCCESS MESSAGE */}

        {success && (
          <div
            role="status"
            className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
          >
            <p>{success}</p>
            <button
              type="button"
              onClick={() => setSuccess('')}
              aria-label="Dismiss success"
              className="rounded p-1 hover:bg-emerald-100 dark:hover:bg-emerald-500/20"
            >
              <X size={17} />
            </button>
          </div>
        )}

        {/* EDIT FORM */}

        {editingId !== null && (
          <section
            className={`${cardClass} border-blue-200 p-5 sm:p-6 dark:border-blue-500/40`}
          >
            <div className="mb-5 flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400">
                <Pencil size={20} />
              </div>

              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Edit PC Details
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  PC Name, IP Address and OS are synced from MeshCentral
                  (read-only). Table Number and Slot use the same tables as
                  Table Management.
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-5">
              <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                <Field id="pc_name" label="PC Name 🔒">
                  <input
                    id="pc_name"
                    value={form.pc_name}
                    readOnly
                    tabIndex={-1}
                    className={readOnlyClass}
                  />
                </Field>

                <Field id="ip_address" label="IP Address 🔒">
                  <input
                    id="ip_address"
                    value={form.ip_address}
                    readOnly
                    tabIndex={-1}
                    className={readOnlyClass}
                  />
                </Field>

                <Field id="os" label="Operating System 🔒">
                  <input
                    id="os"
                    value={form.os}
                    readOnly
                    tabIndex={-1}
                    className={readOnlyClass}
                  />
                </Field>

                <Field id="table_id" label="Table Number">
                  <select
                    id="table_id"
                    name="table_id"
                    value={form.table_id}
                    onChange={handleChange}
                    disabled={busy}
                    className={inputClass}
                  >
                    <option value="">
                      Unassigned ({DEFAULT_LOCATION})
                    </option>

                    {tables.map((table) => {
                      const { count, hasCurrentPC } = tableUsage(table)
                      const isFull = !hasCurrentPC && count >= TABLE_CAPACITY

                      return (
                        <option
                          key={table.id}
                          value={table.id}
                          disabled={isFull}
                        >
                          {table.name} ({count}/{TABLE_CAPACITY} PCs)
                          {isFull ? ' - Full' : ''}
                        </option>
                      )
                    })}
                  </select>
                </Field>

                <Field id="slot_number" label="Position (Slot)">
                  <select
                    id="slot_number"
                    name="slot_number"
                    value={form.slot_number}
                    onChange={handleChange}
                    disabled={busy || !selectedTable}
                    className={inputClass}
                  >
                    {!selectedTable && (
                      <option value="">Select a table first</option>
                    )}

                    {SLOT_NUMBERS.map((number) => {
                      const usedBy = occupiedSlots.get(number)

                      return (
                        <option
                          key={number}
                          value={number}
                          disabled={Boolean(usedBy)}
                        >
                          Slot {String(number).padStart(2, '0')}
                          {usedBy ? ` — used by ${usedBy}` : ''}
                        </option>
                      )
                    })}
                  </select>
                </Field>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={busy}
                  className={primaryButton}
                >
                  <Save size={17} />
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    resetEditForm()
                    setError('')
                    setSuccess('')
                  }}
                  disabled={busy}
                  className={secondaryButton}
                >
                  <X size={17} />
                  Cancel
                </button>
              </div>
            </form>
          </section>
        )}

        {/* STATISTICS */}

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            title="Total PCs"
            count={totalCount}
            description="Registered computers"
            icon={Monitor}
            color="blue"
          />

          <SummaryCard
            title="Online PCs"
            count={onlineCount}
            description={`${percent(onlineCount)}% of all PCs`}
            icon={MonitorCheck}
            color="green"
          />

          <SummaryCard
            title="Offline PCs"
            count={offlineCount}
            description={`${percent(offlineCount)}% of all PCs`}
            icon={MonitorX}
            color="red"
          />

          <SummaryCard
            title="Unknown PCs"
            count={unknownCount}
            description={`${percent(unknownCount)}% of all PCs`}
            icon={CircleHelp}
            color="amber"
          />
        </section>

        {/* PC TABLE */}

        <section className={`${cardClass} overflow-hidden`}>
          <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 sm:px-6 xl:flex-row xl:items-center xl:justify-between dark:border-slate-700">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400">
                <Monitor size={22} />
              </div>

              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Laboratory PCs
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Manage PCs and monitor their hardware information.
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative">
                <Search
                  size={17}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search ID, name, IP, table, slot..."
                  aria-label="Search PCs"
                  className={`${inputClass} pl-10 sm:w-64`}
                />
              </div>

              <StatusFilter
                value={statusFilter}
                onChange={setStatusFilter}
                counts={statusCounts}
              />
            </div>
          </div>

          {/* LOADING */}

          {loading ? (
            <div className="flex items-center justify-center gap-3 px-5 py-12">
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-200 border-t-blue-600" />
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Loading PC details...
              </p>
            </div>
          ) : filteredPCs.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400">
                <Monitor size={27} />
              </div>

              <h3 className="font-semibold text-slate-800 dark:text-slate-200">
                {isFiltered ? 'No matching PCs found' : 'No PCs registered yet'}
              </h3>

              <p className="mx-auto mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
                {isFiltered
                  ? 'Change the search or filter and try again.'
                  : 'Install the MeshCentral agent on a lab PC, then click Sync MeshCentral.'}
              </p>
            </div>
          ) : (
            <div className="w-full overflow-x-auto">
              <table className="w-full min-w-[980px] border-collapse text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-700/50 dark:text-slate-400">
                  <tr>
                    {[
                      'ID',
                      'PC Name',
                      'IP Address',
                      'Table Number',
                      'Position (Slot)',
                      'OS',
                      'Status',
                      'Last Seen',
                      'Actions',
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
                  {filteredPCs.map((originalPC, index) => {
                    const pc = normalizePC(originalPC)
                    const status = getStatus(pc.status)
                    const lastSeen = formatLastSeenParts(pc.last_seen)

                    return (
                      <tr
                        key={pc.id ?? pc.pc_name ?? index}
                        className="transition-colors hover:bg-blue-50/50 dark:hover:bg-slate-700/40"
                      >
                        {/* ID */}
                        <td
                          className={`${cellClass} w-14 font-semibold text-slate-700 dark:text-slate-200`}
                          title={
                            pc.id != null ? `Database ID: ${pc.id}` : undefined
                          }
                        >
                          {pc.display_id ?? index + 1}
                        </td>

                        {/* PC NAME */}
                        <td className={`${cellClass} min-w-[200px]`}>
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${status.icon}`}
                              title={`${status.label} PC`}
                            >
                              <Monitor size={16} />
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

                        {/* TABLE NUMBER */}
                        <td
                          className={`${cellClass} whitespace-nowrap text-slate-500 dark:text-slate-400`}
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <LayoutGrid
                              size={14}
                              className="shrink-0 text-blue-500"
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
                          <StatusBadge status={pc.status} />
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

                        {/* ACTIONS */}
                        <td className={cellClass}>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleViewHardware(originalPC)}
                              disabled={
                                busy ||
                                hardwareLoading ||
                                pc.id == null ||
                                status.label !== 'Online'
                              }
                              title={
                                status.label !== 'Online'
                                  ? 'PC must be online to view hardware'
                                  : 'Hardware'
                              }
                              aria-label={`View hardware of ${pc.pc_name}`}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-200 bg-white text-emerald-700 transition hover:bg-emerald-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:cursor-not-allowed disabled:opacity-40 dark:border-emerald-500/30 dark:bg-transparent dark:text-emerald-300 dark:hover:bg-emerald-500/10"
                            >
                              <Eye size={17} />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleEdit(originalPC)}
                              disabled={busy || pc.id == null}
                              title="Edit"
                              aria-label={`Edit ${pc.pc_name}`}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-blue-200 bg-white text-blue-700 transition hover:bg-blue-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 disabled:cursor-not-allowed disabled:opacity-40 dark:border-blue-500/30 dark:bg-transparent dark:text-blue-300 dark:hover:bg-blue-500/10"
                            >
                              <Pencil size={16} />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDelete(originalPC)}
                              disabled={busy || pc.id == null}
                              title={
                                String(deletingId) === String(pc.id)
                                  ? 'Deleting...'
                                  : 'Delete'
                              }
                              aria-label={`Delete ${pc.pc_name}`}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-rose-200 bg-white text-rose-600 transition hover:bg-rose-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 disabled:cursor-not-allowed disabled:opacity-40 dark:border-rose-500/30 dark:bg-transparent dark:text-rose-300 dark:hover:bg-rose-500/10"
                            >
                              {String(deletingId) === String(pc.id) ? (
                                <RefreshCw size={16} className="animate-spin" />
                              ) : (
                                <Trash2 size={16} />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* TABLE FOOTER */}

          <div className="flex flex-col gap-2 border-t border-slate-100 px-5 py-4 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6 dark:border-slate-700">
            <p className="text-slate-500 dark:text-slate-400">
              Showing {filteredPCs.length} of {pcList.length} PCs
            </p>

            <p className="font-semibold text-slate-700 dark:text-slate-300">
              {onlineCount} online · {offlineCount} offline · {unknownCount} unknown
            </p>
          </div>
        </section>
      </main>

      {/* HARDWARE MODAL */}

      {selectedHardwarePC && (
        <HardwareModal
          pc={selectedHardwarePC}
          data={hardwareData}
          loading={hardwareLoading}
          error={hardwareError}
          onClose={handleCloseHardware}
          onRefresh={() => loadHardwareDetails(selectedHardwarePC, { force: true })}
        />
      )}
    </>
  )
}

export default PCManagement