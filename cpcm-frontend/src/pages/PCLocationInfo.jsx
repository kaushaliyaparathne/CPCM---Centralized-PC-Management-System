
const SLOTS_STORAGE_KEY = 'cpcm-lab-pc-slots'

function getLocation(pc) {
  return String(
    pc?.location ||
    pc?.table_name ||
    pc?.tableName ||
    '',
  ).trim()
}

function getSlotValue(pc) {
  const value =
    pc?.position_slot ??
    pc?.positionSlot ??
    pc?.slot_number ??
    pc?.slotNumber ??
    pc?.seat_number ??
    pc?.seatNumber ??
    pc?.slot ??
    pc?.position

  if (value !== undefined && value !== null && value !== '') {
    return value
  }

  try {
    if (pc?.id == null) return null

    const stored = localStorage.getItem(SLOTS_STORAGE_KEY)
    const parsed = stored ? JSON.parse(stored) : {}

    return parsed[String(pc.id)] ?? null
  } catch {
    return null
  }
}

function formatSlot(value) {
  if (value == null || value === '') return ''

  const match = String(value).match(/\d+/)

  return match
    ? `Slot ${String(Number(match[0])).padStart(2, '0')}`
    : String(value)
}

export function getPCSearchText(pc) {
  return [
    pc?.id,
    pc?.display_id,
    pc?.pc_name,
    pc?.ip_address,
    getLocation(pc),
    formatSlot(getSlotValue(pc)),
    pc?.status,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
}

export function getLocationSummary(pc) {
  if (!pc) return 'Unassigned'

  const location = getLocation(pc)
  const slot = formatSlot(getSlotValue(pc))

  return [location, slot].filter(Boolean).join(' · ') || 'Unassigned'
}

export function comparePCsByLocation(a, b) {
  const locationA = getLocation(a)
  const locationB = getLocation(b)

  const locationCompare = locationA.localeCompare(
    locationB,
    undefined,
    { numeric: true, sensitivity: 'base' },
  )

  if (locationCompare !== 0) {
    if (!locationA) return 1
    if (!locationB) return -1
    return locationCompare
  }

  const slotA = Number(getSlotValue(a)) || 999
  const slotB = Number(getSlotValue(b)) || 999

  if (slotA !== slotB) return slotA - slotB

  return String(a?.pc_name || '').localeCompare(
    String(b?.pc_name || ''),
    undefined,
    { numeric: true, sensitivity: 'base' },
  )
}

export function LocationLabel({ pc, location }) {
  const value = location ?? getLocation(pc)

  return (
    <span className="inline-flex max-w-full items-center rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-300">
      <span className="truncate">{value || 'Unassigned'}</span>
    </span>
  )
}

export function SlotBadge({ pc, slot }) {
  const value = formatSlot(slot ?? getSlotValue(pc))

  if (!value) {
    return (
      <span className="text-xs text-slate-400 dark:text-slate-500">
        Not assigned
      </span>
    )
  }

  return (
    <span className="inline-flex items-center rounded-md border border-violet-200 bg-violet-50 px-2 py-1 text-xs font-semibold text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-300">
      {value}
    </span>
  )
}
