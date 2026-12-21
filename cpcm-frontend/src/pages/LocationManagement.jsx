import { useEffect, useMemo, useRef, useState } from 'react'
import {
  MapPin,
  Monitor,
  RefreshCw,
  Search,
  Building2,
  Users,
  LayoutGrid,
  ChevronDown,
  Layers,
  Pencil,
  Trash2,
  Plus,
  Wifi,
  WifiOff,
  MonitorCheck,
  Server,
  X,
  Save,
} from 'lucide-react'

import { useAlert } from '../context/AlertContext'

// ==================================================
// CONFIGURATION
// ==================================================

const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '')

const PC_API_URL = `${API_URL}/api/pcs`

const TABLES_STORAGE_KEY = 'cpcm-lab-tables'

// Old versions kept the slot positions in the browser (localStorage).
// Slots now live in the database (pcs.position_slot). This key is only
// read once to move the old positions into the database.
const LEGACY_SLOTS_STORAGE_KEY = 'cpcm-lab-pc-slots'

const DEFAULT_LOCATION = 'Computer Lab 01'
const TABLE_CAPACITY = 6

// The PC connected to Table 01 / Slot 5 is the Main PC.
// It is shown as "Main PC" instead of its computer name.
const MAIN_PC_TABLE_NAME = 'Table 01'
const MAIN_PC_SLOT = 5
const MAIN_PC_LABEL = 'Main PC'

const EMPTY_LIST = []

const DEFAULT_TABLES = Array.from({ length: 8 }, (_, index) => ({
  id: String(index + 1),
  name: `Table ${String(index + 1).padStart(2, '0')}`,
}))

// ==================================================
// COMMON CPCM DESIGN
// ==================================================

const commonCard =
  'overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800'

const brandIconBox =
  'bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400'

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:focus:ring-blue-500/20'

const primaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:focus:ring-offset-slate-800'

const secondaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'

const theadClass =
  'bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-700/50 dark:text-slate-400'

const tbodyClass = 'divide-y divide-slate-100 dark:divide-slate-700'

const thClass = 'px-5 py-4 font-semibold'

const statStyles = {
  blue: {
    card: 'border-blue-100 bg-blue-50 dark:border-blue-500/20 dark:bg-blue-500/10',
    icon: 'bg-white text-blue-600 dark:bg-blue-500/20 dark:text-blue-300',
    text: 'text-blue-700 dark:text-blue-300',
    bar: 'bg-blue-500',
    track: 'bg-blue-100 dark:bg-blue-500/20',
  },
  green: {
    card: 'border-emerald-100 bg-emerald-50 dark:border-emerald-500/20 dark:bg-emerald-500/10',
    icon: 'bg-white text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300',
    text: 'text-emerald-700 dark:text-emerald-300',
    bar: 'bg-emerald-500',
    track: 'bg-emerald-100 dark:bg-emerald-500/20',
  },
  amber: {
    card: 'border-amber-100 bg-amber-50 dark:border-amber-500/20 dark:bg-amber-500/10',
    icon: 'bg-white text-amber-600 dark:bg-amber-500/20 dark:text-amber-300',
    text: 'text-amber-700 dark:text-amber-300',
    bar: 'bg-amber-500',
    track: 'bg-amber-100 dark:bg-amber-500/20',
  },
  violet: {
    card: 'border-violet-100 bg-violet-50 dark:border-violet-500/20 dark:bg-violet-500/10',
    icon: 'bg-white text-violet-600 dark:bg-violet-500/20 dark:text-violet-300',
    text: 'text-violet-700 dark:text-violet-300',
    bar: 'bg-violet-500',
    track: 'bg-violet-100 dark:bg-violet-500/20',
  },
}

const badgeStyles = {
  online:
    'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400',
  offline:
    'border border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400',
  unknown:
    'border border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-400',
}

const pcIconStyles = {
  online:
    'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400',
  offline:
    'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400',
  unknown:
    'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400',
}

// ==================================================
// STATUS NORMALIZATION
// ==================================================

function normalizePCStatus(status) {
  const value = String(status || '').trim().toLowerCase()

  if (
    ['online', 'connected', 'active', 'available', '1', 'true'].includes(value)
  ) {
    return 'online'
  }

  if (
    ['offline', 'disconnected', 'inactive', 'unavailable', '0', 'false'].includes(
      value,
    )
  ) {
    return 'offline'
  }

  return 'unknown'
}

// ==================================================
// MAIN PC HELPER
// ==================================================

// Optional: the backend can mark the Main PC itself (is_main_pc = true).
// When no PC is marked, the PC in Table 01 / Slot 5 is the Main PC.
function isFlaggedMainPC(pc) {
  const value = pc?.is_main_pc ?? pc?.is_main ?? pc?.isMainPC

  return (
    value === true ||
    value === 1 ||
    value === '1' ||
    String(value).toLowerCase() === 'true'
  )
}

// ==================================================
// TABLE STORAGE HELPERS
// ==================================================

// Read once when the component mounts, so every effect sees the real tables.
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
          table.name.trim().length > 0,
      )

    return valid ? parsed : DEFAULT_TABLES
  } catch (err) {
    console.error('Load tables error:', err)
    return DEFAULT_TABLES
  }
}

// ==================================================
// PC POSITION (SLOT) HELPERS
// ==================================================

// Old browser-only slot data (used once for the migration).
function readLegacySlots() {
  try {
    const stored = localStorage.getItem(LEGACY_SLOTS_STORAGE_KEY)
    const parsed = stored ? JSON.parse(stored) : {}

    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed
      : {}
  } catch {
    return {}
  }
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

// Returns an array with one entry per table slot (1..TABLE_CAPACITY).
// A PC goes in the slot saved in the database (pcs.position_slot).
// PCs without a valid or unique slot fall into the first free slots.
// `legacyMap` is only used by the one-time migration.
function resolveSlots(assignedPCs, legacyMap = {}) {
  const slots = Array(TABLE_CAPACITY).fill(null)
  const unplaced = []

  assignedPCs.forEach((pc) => {
    const raw = pc.position_slot ?? legacyMap[String(pc.id)]

    if (isValidSlot(raw) && !slots[Number(raw) - 1]) {
      slots[Number(raw) - 1] = pc
    } else {
      unplaced.push(pc)
    }
  })

  unplaced.forEach((pc) => {
    const freeIndex = slots.findIndex((item) => !item)

    if (freeIndex !== -1) {
      slots[freeIndex] = pc
    }
  })

  return slots
}

// ==================================================
// MAIN COMPONENT
// ==================================================

function LocationManagement({
  pcs = EMPTY_LIST,
  loading = false,
  onRefresh,
  authToken = '',
}) {
  // NOTE: showPrompt is NOT used any more. AlertContext does not provide it,
  // so the Rename button used to crash. Rename uses its own modal below.
  const { showAlert, showConfirm } = useAlert()

  const [tables, setTables] = useState(readSavedTables)
  const [search, setSearch] = useState('')
  const [selectedTable, setSelectedTable] = useState('all')
  const [saving, setSaving] = useState(false)

  // Rename modal state
  const [renameTarget, setRenameTarget] = useState(null)
  const [renameValue, setRenameValue] = useState('')
  const [renameError, setRenameError] = useState('')

  const migratedRef = useRef(false)
  const renameInputRef = useRef(null)

  // ==================================================
  // SAVE TABLE DEFINITIONS
  // ==================================================

  const saveTables = (nextTables) => {
    try {
      localStorage.setItem(TABLES_STORAGE_KEY, JSON.stringify(nextTables))
      setTables(nextTables)
      return true
    } catch (err) {
      console.error('Save tables error:', err)
      showAlert('Unable to save table information.', 'error')
      return false
    }
  }

  // ==================================================
  // GET TABLE / PCs
  // ==================================================

  const getPCsForTable = (table) => {
    return pcs.filter(
      (pc) =>
        String(pc.location || '').trim().toLowerCase() ===
        table.name.trim().toLowerCase(),
    )
  }

  const getTableForPC = (pc) => {
    return tables.find(
      (table) =>
        table.name.trim().toLowerCase() ===
        String(pc.location || '').trim().toLowerCase(),
    )
  }

  // ==================================================
  // SAVE PC LOCATION + SLOT IN THE pcs TABLE (BACKEND)
  //
  // `slot` is always sent, so the backend never clears or
  // changes it by accident:
  //   number 1..6 -> saved in pcs.position_slot
  //   null        -> slot cleared
  // ==================================================

  const updatePCLocation = async (pc, newLocation, slot = null) => {
    if (!authToken) {
      throw new Error('Authentication token is missing. Please log in again.')
    }

    if (!pc?.id) {
      throw new Error('Invalid PC information.')
    }

    const pcName = String(pc.pc_name || '').trim()
    const ipAddress = String(pc.ip_address || '').trim()
    const operatingSystem = String(
      pc.os || pc.operating_system || '',
    ).trim()

    if (!pcName || !ipAddress || !operatingSystem) {
      throw new Error(
        `Cannot update ${pcName || `PC ${pc.id}`}: PC name, IP address or OS information is missing.`,
      )
    }

    const response = await fetch(
      `${PC_API_URL}/${encodeURIComponent(pc.id)}`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          pc_name: pcName,
          ip_address: ipAddress,
          location: newLocation,
          position_slot: isValidSlot(slot) ? Number(slot) : null,
          os: operatingSystem,
        }),
      },
    )

    const data = await response.json().catch(() => ({}))

    if (!response.ok || data.success === false) {
      throw new Error(
        data.message || `Failed to update ${pcName}. HTTP ${response.status}`,
      )
    }

    return true
  }

  // ==================================================
  // REFRESH PC DATA
  // ==================================================

  const refreshPCData = async () => {
    if (onRefresh) {
      const result = await onRefresh()

      if (result === false) {
        throw new Error(
          'The PC list could not be refreshed. Please refresh again.',
        )
      }
    }
  }

  // ==================================================
  // RECORD ACTIVITY IN DATABASE
  // ==================================================

  const recordActivity = async ({
    action_type,
    pc_id = null,
    pc_name = null,
    ip_address = null,
    description = '',
  }) => {
    if (!authToken) {
      console.error('Activity logging skipped: Authentication token missing.')
      return false
    }

    try {
      const response = await fetch(`${API_URL}/api/activity-logs`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          pc_id,
          pc_name,
          ip_address,
          action_type,
          description,
        }),
      })

      const data = await response.json().catch(() => ({}))

      if (!response.ok || data.success === false) {
        throw new Error(data.message || `HTTP ${response.status}`)
      }

      return true
    } catch (err) {
      console.error(`Activity log failed: ${action_type}`, err)
      return false
    }
  }

  // ==================================================
  // TABLE DETAILS (slot positions come from the database)
  // ==================================================

  const tableDetails = useMemo(() => {
    return tables.map((table) => {
      const assignedPCs = pcs.filter(
        (pc) =>
          String(pc.location || '').trim().toLowerCase() ===
          table.name.trim().toLowerCase(),
      )

      const onlineCount = assignedPCs.filter(
        (pc) => normalizePCStatus(pc.status) === 'online',
      ).length

      const offlineCount = assignedPCs.filter(
        (pc) => normalizePCStatus(pc.status) === 'offline',
      ).length

      const unknownCount = assignedPCs.filter(
        (pc) => normalizePCStatus(pc.status) === 'unknown',
      ).length

      return {
        ...table,
        assignedPCs,
        slots: resolveSlots(assignedPCs),
        onlineCount,
        offlineCount,
        unknownCount,
        availableSlots: Math.max(
          0,
          TABLE_CAPACITY - assignedPCs.length,
        ),
      }
    })
  }, [tables, pcs])

  // PC id -> slot number (1..TABLE_CAPACITY) inside its table.
  const pcSlotById = useMemo(() => {
    const map = {}

    tableDetails.forEach((table) => {
      table.slots.forEach((pc, index) => {
        if (pc) {
          map[String(pc.id)] = index + 1
        }
      })
    })

    return map
  }, [tableDetails])

  // ==================================================
  // MAIN PC
  // The PC connected to Table 01 / Slot 5 (or a PC the backend marks with
  // is_main_pc) is shown as "Main PC". Its real database id and computer
  // name are not changed - only the displayed label.
  // ==================================================

  const mainPCId = useMemo(() => {
    const flagged = pcs.find(isFlaggedMainPC)

    if (flagged) return String(flagged.id)

    const mainTable = tableDetails.find(
      (table) =>
        table.name.trim().toLowerCase() === MAIN_PC_TABLE_NAME.toLowerCase(),
    )

    const mainPC = mainTable?.slots[MAIN_PC_SLOT - 1]

    return mainPC ? String(mainPC.id) : null
  }, [pcs, tableDetails])

  const isMainPC = (pc) =>
    mainPCId !== null && String(pc?.id) === mainPCId

  // Name shown on screen: "Main PC" or the normal computer name.
  const getPCLabel = (pc) =>
    isMainPC(pc) ? MAIN_PC_LABEL : pc?.pc_name || `PC ${pc?.id}`

  // ==================================================
  // ONE-TIME MIGRATION
  //
  // PCs that are assigned to a table but have no slot in the database
  // yet (older data) get their slot saved in pcs.position_slot.
  // Positions saved by the old localStorage version are reused.
  // ==================================================

  useEffect(() => {
    if (migratedRef.current || !authToken || pcs.length === 0) return

    migratedRef.current = true

    const migrate = async () => {
      const legacy = readLegacySlots()
      let changed = false

      for (const table of tables) {
        const assigned = pcs.filter(
          (pc) =>
            String(pc.location || '').trim().toLowerCase() ===
            table.name.trim().toLowerCase(),
        )

        if (assigned.every((pc) => isValidSlot(pc.position_slot))) continue

        const layout = resolveSlots(assigned, legacy)

        for (let index = 0; index < layout.length; index += 1) {
          const pc = layout[index]

          if (!pc || Number(pc.position_slot) === index + 1) continue

          try {
            await updatePCLocation(pc, pc.location, index + 1)
            changed = true
          } catch (err) {
            console.error('Slot migration error:', err)
          }
        }
      }

      if (changed) {
        try {
          await onRefresh?.()
        } catch (err) {
          console.error('Slot migration refresh error:', err)
        }
      }

      try {
        localStorage.removeItem(LEGACY_SLOTS_STORAGE_KEY)
      } catch {
        // Nothing to clean up.
      }
    }

    void migrate()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pcs, tables, authToken])

  // ==================================================
  // RENAME MODAL: focus input + Escape to close
  // ==================================================

  useEffect(() => {
    if (!renameTarget) return undefined

    const focusTimer = window.setTimeout(() => {
      renameInputRef.current?.focus()
      renameInputRef.current?.select()
    }, 50)

    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !saving) {
        setRenameTarget(null)
        setRenameValue('')
        setRenameError('')
      }
    }

    window.addEventListener('keydown', onKeyDown)

    return () => {
      window.clearTimeout(focusTimer)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [renameTarget, saving])

  // ==================================================
  // UNASSIGNED PCs
  // ==================================================

  const unassignedPCs = useMemo(() => {
    const tableNames = new Set(
      tables.map((table) => table.name.trim().toLowerCase()),
    )

    return pcs.filter(
      (pc) =>
        !tableNames.has(
          String(pc.location || '').trim().toLowerCase(),
        ),
    )
  }, [pcs, tables])

  const assignedCount = pcs.length - unassignedPCs.length

  const onlineCount = pcs.filter(
    (pc) => normalizePCStatus(pc.status) === 'online',
  ).length

  const percent = (value, total) =>
    total > 0 ? Math.round((value / total) * 100) : 0

  const totalCapacity = tables.length * TABLE_CAPACITY

  // ==================================================
  // SEARCH AND FILTER
  // ==================================================

  const filteredPCs = useMemo(() => {
    const query = search.trim().toLowerCase()

    return pcs.filter((pc) => {
      const mainLabel =
        mainPCId !== null && String(pc.id) === mainPCId
          ? MAIN_PC_LABEL
          : ''

      const matchesSearch =
        String(pc.pc_name || '').toLowerCase().includes(query) ||
        String(pc.ip_address || '').toLowerCase().includes(query) ||
        mainLabel.toLowerCase().includes(query)

      const assignedTable = tables.find(
        (table) =>
          table.name.trim().toLowerCase() ===
          String(pc.location || '').trim().toLowerCase(),
      )

      const matchesTable =
        selectedTable === 'all' ||
        (selectedTable === 'unassigned'
          ? !assignedTable
          : String(assignedTable?.id || '') === String(selectedTable))

      return matchesSearch && matchesTable
    })
  }, [pcs, search, selectedTable, tables, mainPCId])

  // ==================================================
  // ASSIGN / UNASSIGN PC
  // Location and slot are saved together in the pcs table.
  // ==================================================

  const handleAssignment = async (pcId, tableId) => {
    const pc = pcs.find((item) => String(item.id) === String(pcId))

    if (!pc) {
      showAlert('PC not found.', 'error')
      return
    }

    const currentTable = getTableForPC(pc)

    const targetTable = tableId
      ? tables.find((table) => String(table.id) === String(tableId))
      : null

    if (tableId && !targetTable) {
      showAlert('Selected table does not exist.', 'error')
      return
    }

    if (targetTable) {
      const assignedPCs = getPCsForTable(targetTable)

      if (
        assignedPCs.length >= TABLE_CAPACITY &&
        String(currentTable?.id || '') !== String(targetTable.id)
      ) {
        showAlert(
          `${targetTable.name} is full. Maximum ${TABLE_CAPACITY} PCs are allowed.`,
          'warning',
        )
        return
      }
    }

    if (
      String(currentTable?.id || '') === String(targetTable?.id || '')
    ) {
      return
    }

    const newLocation = targetTable
      ? targetTable.name
      : DEFAULT_LOCATION

    // First free slot of the target table (null when unassigning).
    let newSlot = null

    if (targetTable) {
      const others = getPCsForTable(targetTable).filter(
        (item) => String(item.id) !== String(pc.id),
      )

      const freeIndex = resolveSlots(others).findIndex((item) => !item)

      newSlot = freeIndex === -1 ? null : freeIndex + 1
    }

    // Name shown in messages before the move.
    const displayName = getPCLabel(pc)

    try {
      setSaving(true)

      await updatePCLocation(pc, newLocation, newSlot)

      await refreshPCData()

      if (currentTable) {
        await recordActivity({
          action_type: 'PC Removed from Table',
          pc_id: pc.id,
          pc_name: pc.pc_name,
          ip_address: pc.ip_address,
          description: targetTable
            ? `${pc.pc_name} moved from ${currentTable.name} to ${targetTable.name}.`
            : `${pc.pc_name} removed from ${currentTable.name}.`,
        })
      }

      if (targetTable) {
        await recordActivity({
          action_type: 'PC Assigned to Table',
          pc_id: pc.id,
          pc_name: pc.pc_name,
          ip_address: pc.ip_address,
          description: `${pc.pc_name} assigned to ${targetTable.name}, slot ${newSlot}.`,
        })

        showAlert(
          `${displayName} assigned to ${targetTable.name} (slot ${newSlot}) successfully.`,
          'success',
        )
      } else {
        showAlert(`${displayName} unassigned successfully.`, 'success')
      }
    } catch (err) {
      console.error('PC assignment error:', err)
      showAlert(err.message || 'Unable to update PC assignment.', 'error')
    } finally {
      setSaving(false)
    }
  }

  // ==================================================
  // CHANGE PC POSITION (SLOT) INSIDE ITS TABLE
  // If the chosen slot is taken, the two PCs swap places.
  // Both changes are saved in the pcs table.
  // ==================================================

  const handleSlotChange = async (pc, value) => {
    const slot = Number(value)
    const table = getTableForPC(pc)

    if (!table || !isValidSlot(slot)) {
      return
    }

    const layout = resolveSlots(getPCsForTable(table))

    const currentIndex = layout.findIndex(
      (item) => item && String(item.id) === String(pc.id),
    )

    if (currentIndex === slot - 1) return

    const occupant = layout[slot - 1]
    const oldSlot = currentIndex === -1 ? null : currentIndex + 1

    // Names shown in messages before the move.
    const displayName = getPCLabel(pc)
    const occupantName = occupant ? getPCLabel(occupant) : ''

    try {
      setSaving(true)

      await updatePCLocation(pc, pc.location, slot)

      if (occupant) {
        try {
          await updatePCLocation(occupant, occupant.location, oldSlot)
        } catch (swapError) {
          // Put the first PC back so two PCs never share one slot.
          try {
            await updatePCLocation(pc, pc.location, oldSlot)
          } catch (rollbackError) {
            console.error('Slot swap rollback error:', rollbackError)
          }

          throw swapError
        }
      }

      await refreshPCData()

      await recordActivity({
        action_type: 'PC Position Changed',
        pc_id: pc.id,
        pc_name: pc.pc_name,
        ip_address: pc.ip_address,
        description: occupant
          ? `${pc.pc_name} moved to slot ${slot} of ${table.name}; swapped with ${occupant.pc_name}.`
          : `${pc.pc_name} moved to slot ${slot} of ${table.name}.`,
      })

      showAlert(
        occupant
          ? `${displayName} is now in slot ${slot} (swapped with ${occupantName}).`
          : `${displayName} is now in slot ${slot} of ${table.name}.`,
        'success',
      )
    } catch (err) {
      console.error('Slot change error:', err)
      showAlert(err.message || 'Unable to change PC position.', 'error')

      try {
        await onRefresh?.()
      } catch {
        // The list refreshes again automatically.
      }
    } finally {
      setSaving(false)
    }
  }

  // ==================================================
  // ADD TABLE
  // ==================================================

  const handleAddTable = async () => {
    const nextNumber =
      tables.reduce((max, table) => {
        const match = table.name.match(/Table\s+(\d+)/i)
        return match ? Math.max(max, Number(match[1])) : max
      }, 0) + 1

    const newTable = {
      id: `table-${Date.now()}`,
      name: `Table ${String(nextNumber).padStart(2, '0')}`,
    }

    if (saveTables([...tables, newTable])) {
      await recordActivity({
        action_type: 'Table Created',
        pc_name: newTable.name,
        description: `${newTable.name} was created.`,
      })

      showAlert(`${newTable.name} added successfully.`, 'success')
    }
  }

  // ==================================================
  // RENAME TABLE (own modal - does not need showPrompt)
  // ==================================================

  // Pencil button: opens the rename modal.
  const handleRenameTable = (table) => {
    setRenameTarget(table)
    setRenameValue(table.name)
    setRenameError('')
  }

  const closeRenameModal = () => {
    if (saving) return

    setRenameTarget(null)
    setRenameValue('')
    setRenameError('')
  }

  // The location changes for every PC, so each PC's slot is sent again
  // (the backend clears the slot on a location change when it is not sent).
  const submitRename = async (event) => {
    event?.preventDefault()

    if (!renameTarget || saving) return

    const table = renameTarget
    const name = renameValue.trim()

    if (!name) {
      setRenameError('Table name cannot be empty.')
      return
    }

    if (name.toLowerCase() === DEFAULT_LOCATION.toLowerCase()) {
      setRenameError('This name is reserved for the laboratory location.')
      return
    }

    if (
      tables.some(
        (item) =>
          String(item.id) !== String(table.id) &&
          item.name.trim().toLowerCase() === name.toLowerCase(),
      )
    ) {
      setRenameError('This table name already exists.')
      return
    }

    // Nothing changed.
    if (name === table.name) {
      closeRenameModal()
      return
    }

    const assignedPCs = getPCsForTable(table)
    const updatedPCs = []

    try {
      setSaving(true)
      setRenameError('')

      for (const pc of assignedPCs) {
        await updatePCLocation(pc, name, pcSlotById[String(pc.id)])
        updatedPCs.push(pc)
      }

      const nextTables = tables.map((item) =>
        String(item.id) === String(table.id)
          ? { ...item, name }
          : item,
      )

      if (!saveTables(nextTables)) {
        throw new Error(
          'PC locations were updated, but table information could not be saved.',
        )
      }

      setRenameTarget(null)
      setRenameValue('')

      await refreshPCData()

      await recordActivity({
        action_type: 'Table Updated',
        pc_name: name,
        description: `Table renamed from "${table.name}" to "${name}". ${assignedPCs.length} PC(s) updated.`,
      })

      showAlert(
        `${table.name} renamed to ${name} successfully.`,
        'success',
      )
    } catch (err) {
      console.error('Rename table error:', err)

      // Try to restore PCs already updated if rename fails.
      for (const pc of updatedPCs) {
        try {
          await updatePCLocation(pc, table.name, pcSlotById[String(pc.id)])
        } catch (rollbackError) {
          console.error('Rename rollback error:', rollbackError)
        }
      }

      setRenameError(
        err.message ||
          'Unable to rename table. Please check PC assignments.',
      )

      try {
        await onRefresh?.()
      } catch {
        // The list refreshes again automatically.
      }
    } finally {
      setSaving(false)
    }
  }

  // ==================================================
  // DELETE TABLE
  // PCs move to the default location and their slot is cleared.
  // ==================================================

  const handleDeleteTable = async (table) => {
    const assignedPCs = getPCsForTable(table)

    const confirmed = await showConfirm({
      title: 'Delete table',
      message: `${table.name} has ${assignedPCs.length} assigned PC(s).\n\nDelete this table and move those PCs to ${DEFAULT_LOCATION}?`,
      confirmText: 'Delete Table',
      cancelText: 'Cancel',
      danger: true,
    })

    if (!confirmed) return

    const updatedPCs = []

    try {
      setSaving(true)

      for (const pc of assignedPCs) {
        await updatePCLocation(pc, DEFAULT_LOCATION, null)
        updatedPCs.push(pc)
      }

      const nextTables = tables.filter(
        (item) => String(item.id) !== String(table.id),
      )

      if (!saveTables(nextTables)) {
        throw new Error(
          'PC locations were updated, but table information could not be saved.',
        )
      }

      setSelectedTable('all')

      await refreshPCData()

      await recordActivity({
        action_type: 'Table Deleted',
        pc_name: table.name,
        description: `${table.name} was deleted. ${assignedPCs.length} PC(s) moved to ${DEFAULT_LOCATION}.`,
      })

      for (const pc of assignedPCs) {
        await recordActivity({
          action_type: 'PC Removed from Table',
          pc_id: pc.id,
          pc_name: pc.pc_name,
          ip_address: pc.ip_address,
          description: `${pc.pc_name} removed from ${table.name} because the table was deleted.`,
        })
      }

      showAlert(
        `${table.name} deleted successfully. ${assignedPCs.length} PC(s) moved to ${DEFAULT_LOCATION}.`,
        'success',
      )
    } catch (err) {
      console.error('Delete table error:', err)

      // Restore PCs (location and slot) if deletion fails partway through.
      for (const pc of updatedPCs) {
        try {
          await updatePCLocation(pc, table.name, pcSlotById[String(pc.id)])
        } catch (rollbackError) {
          console.error('Delete rollback error:', rollbackError)
        }
      }

      showAlert(
        err.message ||
          'Unable to delete table. Please check PC assignments.',
        'error',
      )

      await onRefresh?.()
    } finally {
      setSaving(false)
    }
  }

  // ==================================================
  // REFRESH PCs
  // ==================================================

  const handleRefresh = async () => {
    if (!onRefresh) return

    try {
      setSaving(true)

      await refreshPCData()

      showAlert('PC list refreshed successfully.', 'success')
    } catch (err) {
      showAlert(err.message || 'Unable to refresh PCs.', 'error')
    } finally {
      setSaving(false)
    }
  }

  // ==================================================
  // SELECT TABLE
  // ==================================================

  const handleSelectTable = (tableId) => {
    setSelectedTable(
      String(selectedTable) === String(tableId) ? 'all' : tableId,
    )

    document.getElementById('pc-assignment-list')?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    })
  }

  // ==================================================
  // UI
  // ==================================================

  return (
    <>
      <main className="min-w-0 space-y-6 bg-slate-50 p-4 text-slate-800 sm:p-6 lg:p-7 dark:bg-slate-900 dark:text-slate-200">

        {/* PAGE HEADER */}

        <section className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Table Management
            </h1>

            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Manage laboratory tables and organize connected computers.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={loading || saving}
              className={secondaryButtonClass}
            >
              <RefreshCw
                size={16}
                className={loading || saving ? 'animate-spin' : ''}
              />
              Refresh
            </button>

            <button
              type="button"
              onClick={handleAddTable}
              disabled={saving}
              className={primaryButtonClass}
            >
              <Plus size={17} />
              Add Table
            </button>
          </div>
        </section>

        {/* SUMMARY */}

        <section
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
          aria-label="Table statistics"
        >
          <SummaryCard
            title="Laboratories"
            value="01"
            icon={Building2}
            color="blue"
            subtitle="Active location"
            share={100}
          />

          <SummaryCard
            title="Total Tables"
            value={tables.length}
            icon={LayoutGrid}
            color="violet"
            subtitle={`${totalCapacity} PC slots in total`}
            share={tables.length > 0 ? 100 : 0}
          />

          <SummaryCard
            title="Registered PCs"
            value={pcs.length}
            icon={Monitor}
            color="green"
            subtitle={`${onlineCount} online`}
            share={percent(onlineCount, pcs.length)}
          />

          <SummaryCard
            title="Assigned PCs"
            value={assignedCount}
            icon={Users}
            color="amber"
            subtitle={`${unassignedPCs.length} unassigned`}
            share={percent(assignedCount, pcs.length)}
          />
        </section>

        {/* LABORATORY OVERVIEW */}

        <section className={commonCard}>
          <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between dark:border-slate-700">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${brandIconBox}`}
              >
                <Building2 size={22} strokeWidth={1.9} />
              </div>

              <div>
                <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  {DEFAULT_LOCATION}
                </h2>

                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Laboratory floor overview · {tables.length} tables
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs">
              <StatusLegend color="bg-emerald-500" label="Online" />
              <StatusLegend color="bg-rose-500" label="Offline" />
              <StatusLegend color="bg-amber-500" label="Unknown" />
              <StatusLegend
                color="bg-slate-300 dark:bg-slate-600"
                label="Empty slot"
              />
            </div>
          </div>

          <div className="p-5 sm:p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-slate-100">
                  Laboratory Floor Layout
                </h3>

                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Each PC is shown in the slot saved in the database. Change a
                  slot from the Position column below.
                </p>
              </div>

              <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-500/10 dark:text-blue-300">
                {assignedCount} / {pcs.length} PCs assigned
              </span>
            </div>

            {tables.length === 0 ? (
              <EmptyState
                icon={Layers}
                title="No tables available"
                text="Add a table to start organizing laboratory PCs."
              />
            ) : (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5 dark:border-slate-700 dark:bg-slate-900/40">

                <div className="mb-5 flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white py-3 dark:border-slate-700 dark:bg-slate-800">
                  <Monitor size={17} className="text-slate-400" />

                  <span className="text-xs font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400">
                    Laboratory workstation area
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {tableDetails.map((table) => {
                    const selected =
                      String(selectedTable) === String(table.id)

                    const full =
                      table.assignedPCs.length >= TABLE_CAPACITY

                    return (
                      <article
                        key={table.id}
                        className={`rounded-xl border bg-white p-4 transition-colors dark:bg-slate-800 ${
                          selected
                            ? 'border-blue-500 ring-2 ring-blue-100 dark:ring-blue-500/20'
                            : 'border-slate-200 hover:border-blue-300 dark:border-slate-700 dark:hover:border-blue-500/50'
                        }`}
                      >
                        <div className="mb-4 flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => handleSelectTable(table.id)}
                            className="flex min-w-0 items-center gap-3 text-left"
                          >
                            <span
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                                selected
                                  ? 'bg-blue-600 text-white'
                                  : brandIconBox
                              }`}
                            >
                              <LayoutGrid size={18} strokeWidth={1.8} />
                            </span>

                            <span className="min-w-0">
                              <span className="block truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                                {table.name}
                              </span>

                              <span className="block text-xs text-slate-500 dark:text-slate-400">
                                {table.assignedPCs.length} / {TABLE_CAPACITY} PCs
                              </span>
                            </span>
                          </button>

                          <div className="flex shrink-0 gap-1">
                            <button
                              type="button"
                              onClick={() => handleRenameTable(table)}
                              disabled={saving}
                              title="Rename"
                              aria-label={`Rename ${table.name}`}
                              className="rounded-md p-1.5 text-slate-400 transition hover:bg-blue-50 hover:text-blue-600 disabled:opacity-50 dark:hover:bg-blue-500/10 dark:hover:text-blue-300"
                            >
                              <Pencil size={14} />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteTable(table)}
                              disabled={saving}
                              title="Delete"
                              aria-label={`Delete ${table.name}`}
                              className="rounded-md p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleSelectTable(table.id)}
                          className="w-full"
                          title={`View ${table.name} PCs`}
                        >
                          <div className="grid grid-cols-3 gap-2">
                            {table.slots.map((pc, index) => {
                              const status = pc
                                ? normalizePCStatus(pc.status)
                                : null

                              const slotStyle = !pc
                                ? 'border-dashed border-slate-200 bg-slate-50 text-slate-300 dark:border-slate-600 dark:bg-slate-900/40 dark:text-slate-600'
                                : status === 'online'
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400'
                                  : status === 'offline'
                                    ? 'border-rose-200 bg-rose-50 text-rose-500 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400'
                                    : 'border-amber-200 bg-amber-50 text-amber-600 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-400'

                              return (
                                <div
                                  key={index}
                                  className={`flex min-w-0 flex-col items-center justify-center rounded-lg border px-1 py-3 ${slotStyle}`}
                                  title={
                                    pc
                                      ? `Slot ${index + 1}: ${getPCLabel(pc)} - ${status}`
                                      : `Slot ${index + 1}: Empty`
                                  }
                                >
                                  {pc ? (
                                    <>
                                      {isMainPC(pc) ? (
                                        <Server size={20} />
                                      ) : (
                                        <MonitorCheck size={20} />
                                      )}

                                      <span className="mt-1 text-[10px] font-bold">
                                        Slot {index + 1}
                                      </span>

                                      <span className="w-full truncate text-center text-[9px] font-medium opacity-80">
                                        {getPCLabel(pc)}
                                      </span>
                                    </>
                                  ) : (
                                    <>
                                      <Plus size={18} />

                                      <span className="mt-1 text-[10px]">
                                        Slot {index + 1}
                                      </span>

                                      <span className="text-[9px]">Empty</span>
                                    </>
                                  )}
                                </div>
                              )
                            })}
                          </div>
                        </button>

                        <div className="mt-4">
                          <div className="mb-1.5 flex justify-between text-xs">
                            <span className="font-medium text-slate-500 dark:text-slate-400">
                              Table capacity
                            </span>

                            <span
                              className={`font-semibold ${
                                full
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {table.assignedPCs.length}/{TABLE_CAPACITY}
                            </span>
                          </div>

                          <div
                            className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700"
                            role="progressbar"
                            aria-valuenow={table.assignedPCs.length}
                            aria-valuemin={0}
                            aria-valuemax={TABLE_CAPACITY}
                            aria-label={`${table.name} capacity`}
                          >
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                full ? 'bg-amber-500' : 'bg-blue-500'
                              }`}
                              style={{
                                width: `${Math.min(
                                  100,
                                  (table.assignedPCs.length / TABLE_CAPACITY) *
                                    100,
                                )}%`,
                              }}
                            />
                          </div>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-700">
                          <span className="flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                            <Wifi size={12} />
                            {table.onlineCount} Online
                          </span>

                          <span className="flex items-center gap-1 text-xs font-medium text-rose-500 dark:text-rose-400">
                            <WifiOff size={12} />
                            {table.offlineCount} Offline
                          </span>

                          {table.unknownCount > 0 && (
                            <span className="flex items-center gap-1 text-xs font-medium text-amber-600 dark:text-amber-400">
                              <Monitor size={12} />
                              {table.unknownCount} Unknown
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => handleSelectTable(table.id)}
                          className={`mt-3 w-full rounded-lg py-2 text-xs font-semibold transition ${
                            selected
                              ? 'bg-blue-600 text-white'
                              : 'border border-slate-200 text-slate-600 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-blue-500/10 dark:hover:text-blue-300'
                          }`}
                        >
                          {selected ? 'Selected Table' : 'Manage Table'}
                        </button>
                      </article>
                    )
                  })}
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-700">
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <Server size={15} />
                    <span>Centralized PC Management</span>
                  </div>

                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Total capacity: {totalCapacity} PCs
                  </span>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* PC ASSIGNMENTS */}

        <section
          id="pc-assignment-list"
          className={`scroll-mt-4 ${commonCard}`}
        >
          <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between dark:border-slate-700">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${brandIconBox}`}
              >
                <MapPin size={22} strokeWidth={1.9} />
              </div>

              <div>
                <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  PC Table Assignments
                </h2>

                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Assign computers to tables and choose the slot each one
                  sits in.
                </p>
              </div>
            </div>

            <div className="relative w-full lg:w-64">
              <Search
                size={17}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search PC name or IP..."
                aria-label="Search PCs"
                className={`${inputClass} pl-10`}
              />
            </div>
          </div>

          {/* FILTERS */}

          <div className="flex flex-wrap gap-2 border-b border-slate-100 px-5 py-4 sm:px-6 dark:border-slate-700">
            <FilterButton
              active={selectedTable === 'all'}
              onClick={() => setSelectedTable('all')}
            >
              All PCs ({pcs.length})
            </FilterButton>

            {tableDetails.map((table) => (
              <FilterButton
                key={table.id}
                active={String(selectedTable) === String(table.id)}
                onClick={() => setSelectedTable(table.id)}
              >
                {table.name} ({table.assignedPCs.length})
              </FilterButton>
            ))}

            <button
              type="button"
              onClick={() => setSelectedTable('unassigned')}
              aria-pressed={selectedTable === 'unassigned'}
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                selectedTable === 'unassigned'
                  ? 'bg-amber-500 text-white'
                  : 'bg-amber-50 text-amber-700 hover:bg-amber-100 dark:bg-amber-500/10 dark:text-amber-300 dark:hover:bg-amber-500/20'
              }`}
            >
              Unassigned ({unassignedPCs.length})
            </button>
          </div>

          {/* PC TABLE */}

          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead className={theadClass}>
                <tr>
                  <th scope="col" className={thClass}>Computer</th>
                  <th scope="col" className={thClass}>IP Address</th>
                  <th scope="col" className={thClass}>Status</th>
                  <th scope="col" className={thClass}>Assigned Table</th>
                  <th scope="col" className={thClass}>Position (Slot)</th>
                </tr>
              </thead>

              <tbody className={tbodyClass}>
                {filteredPCs.map((pc) => {
                  const status = normalizePCStatus(pc.status)
                  const assignedTable = getTableForPC(pc)
                  const main = isMainPC(pc)
                  const label = getPCLabel(pc)

                  const tableDetail = assignedTable
                    ? tableDetails.find(
                        (item) =>
                          String(item.id) === String(assignedTable.id),
                      )
                    : null

                  const currentSlot = pcSlotById[String(pc.id)] || ''

                  return (
                    <tr
                      key={pc.id}
                      className="transition-colors hover:bg-blue-50/50 dark:hover:bg-slate-700/40"
                    >
                      <td className="px-5 py-4 font-semibold text-slate-800 dark:text-slate-200">
                        <div className="flex items-center gap-3">
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${pcIconStyles[status]}`}
                          >
                            {main ? (
                              <Server size={18} strokeWidth={1.8} />
                            ) : (
                              <Monitor size={18} strokeWidth={1.8} />
                            )}
                          </span>

                          <div>
                            <p>{label}</p>

                            <p className="mt-0.5 text-xs font-normal text-slate-400 dark:text-slate-500">
                              ID: {pc.id}
                              {main && pc.pc_name ? ` · ${pc.pc_name}` : ''}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4 text-slate-500 dark:text-slate-400">
                        {pc.ip_address || 'Not available'}
                      </td>

                      <td className="px-5 py-4">
                        <StatusBadge status={status} />
                      </td>

                      <td className="px-5 py-4">
                        <div className="relative max-w-52">
                          <select
                            value={assignedTable?.id || ''}
                            disabled={saving}
                            onChange={(e) =>
                              handleAssignment(pc.id, e.target.value)
                            }
                            aria-label={`Assign ${label} to a table`}
                            className={`${inputClass} appearance-none py-2 pr-9 text-xs font-medium`}
                          >
                            <option value="">Unassigned</option>

                            {tables.map((table) => {
                              const count = getPCsForTable(table).length

                              const isFull =
                                count >= TABLE_CAPACITY &&
                                String(assignedTable?.id || '') !==
                                  String(table.id)

                              return (
                                <option
                                  key={table.id}
                                  value={table.id}
                                  disabled={isFull}
                                >
                                  {table.name}
                                  {isFull ? ' (Full)' : ''}
                                </option>
                              )
                            })}
                          </select>

                          <ChevronDown
                            size={15}
                            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                          />
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        {assignedTable && tableDetail ? (
                          <div className="relative max-w-56">
                            <select
                              value={currentSlot}
                              disabled={saving}
                              onChange={(e) =>
                                handleSlotChange(pc, e.target.value)
                              }
                              aria-label={`Choose the slot of ${label} in ${assignedTable.name}`}
                              className={`${inputClass} appearance-none py-2 pr-9 text-xs font-medium`}
                            >
                              {Array.from(
                                { length: TABLE_CAPACITY },
                                (_, index) => {
                                  const slotNumber = index + 1
                                  const occupant = tableDetail.slots[index]

                                  const takenByOther =
                                    occupant &&
                                    String(occupant.id) !== String(pc.id)

                                  return (
                                    <option
                                      key={slotNumber}
                                      value={slotNumber}
                                    >
                                      {takenByOther
                                        ? `Slot ${slotNumber} - swap with ${getPCLabel(occupant)}`
                                        : `Slot ${slotNumber}`}
                                    </option>
                                  )
                                },
                              )}
                            </select>

                            <ChevronDown
                              size={15}
                              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                            />
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 dark:text-slate-500">
                            Assign a table first
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                })}

                {filteredPCs.length === 0 && (
                  <tr>
                    <td colSpan={5}>
                      <EmptyState
                        icon={Monitor}
                        title={
                          pcs.length === 0
                            ? 'No PCs registered yet'
                            : 'No matching PCs found'
                        }
                        text="Register PCs through PC Management or MeshCentral synchronization."
                      />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col gap-2 border-t border-slate-100 px-5 py-4 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6 dark:border-slate-700">
            <p className="text-slate-500 dark:text-slate-400">
              Showing {filteredPCs.length} of {pcs.length} PCs
            </p>

            <p className="font-semibold text-slate-700 dark:text-slate-300">
              {unassignedPCs.length} computers need assignment
            </p>
          </div>
        </section>
      </main>

      {/* RENAME TABLE MODAL */}

      {renameTarget && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeRenameModal()
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="rename-table-title"
            className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-slate-800"
          >
            <form onSubmit={submitRename}>
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-700">
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${brandIconBox}`}
                  >
                    <Pencil size={19} />
                  </span>

                  <div>
                    <h2
                      id="rename-table-title"
                      className="text-base font-bold text-slate-900 dark:text-slate-100"
                    >
                      Rename table
                    </h2>

                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Current name: {renameTarget.name}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={closeRenameModal}
                  disabled={saving}
                  aria-label="Close rename dialog"
                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-3 px-5 py-5">
                <label
                  htmlFor="rename-table-input"
                  className="block text-sm font-semibold text-slate-700 dark:text-slate-200"
                >
                  New table name
                </label>

                <input
                  id="rename-table-input"
                  ref={renameInputRef}
                  type="text"
                  value={renameValue}
                  onChange={(event) => {
                    setRenameValue(event.target.value)
                    if (renameError) setRenameError('')
                  }}
                  disabled={saving}
                  placeholder="Table name"
                  maxLength={40}
                  autoComplete="off"
                  className={inputClass}
                />

                {renameError && (
                  <p
                    role="alert"
                    className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                  >
                    {renameError}
                  </p>
                )}

                {getPCsForTable(renameTarget).length > 0 && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {getPCsForTable(renameTarget).length} assigned PC(s) will
                    be moved to the new table name.
                  </p>
                )}
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50 px-5 py-4 sm:flex-row sm:justify-end dark:border-slate-700 dark:bg-slate-900/40">
                <button
                  type="button"
                  onClick={closeRenameModal}
                  disabled={saving}
                  className={secondaryButtonClass}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving || !renameValue.trim()}
                  className={primaryButtonClass}
                >
                  {saving ? (
                    <RefreshCw size={16} className="animate-spin" />
                  ) : (
                    <Save size={16} />
                  )}
                  {saving ? 'Renaming...' : 'Rename'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}

// ==================================================
// SUMMARY CARD
// ==================================================

function SummaryCard({
  title,
  value,
  icon: Icon,
  color,
  subtitle,
  share,
}) {
  const styles = statStyles[color]

  return (
    <article className={`rounded-xl border p-5 ${styles.card}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`text-sm font-medium ${styles.text}`}>
            {title}
          </p>

          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {value}
          </p>
        </div>

        <span
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${styles.icon}`}
        >
          <Icon size={22} strokeWidth={1.9} />
        </span>
      </div>

      <div className="mt-4">
        <div
          className={`h-1.5 w-full overflow-hidden rounded-full ${styles.track}`}
          role="progressbar"
          aria-valuenow={share}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${title} share`}
        >
          <div
            className={`h-full rounded-full transition-all duration-500 ${styles.bar}`}
            style={{ width: `${share}%` }}
          />
        </div>

        <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
          {subtitle}
        </p>
      </div>
    </article>
  )
}

// ==================================================
// EMPTY STATE
// ==================================================

function EmptyState({ icon: Icon, title, text }) {
  return (
    <div className="px-5 py-12 text-center">
      <div
        className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl ${brandIconBox}`}
      >
        <Icon size={27} strokeWidth={1.8} />
      </div>

      <p className="font-semibold text-slate-800 dark:text-slate-200">
        {title}
      </p>

      {text && (
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500 dark:text-slate-400">
          {text}
        </p>
      )}
    </div>
  )
}

// ==================================================
// STATUS LEGEND
// ==================================================

function StatusLegend({ color, label }) {
  return (
    <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
      <span className={`h-2 w-2 rounded-full ${color}`} />
      {label}
    </span>
  )
}

// ==================================================
// FILTER BUTTON
// ==================================================

function FilterButton({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
        active
          ? 'bg-blue-600 text-white'
          : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-300 dark:hover:bg-slate-600'
      }`}
    >
      {children}
    </button>
  )
}

// ==================================================
// PC STATUS BADGE
// ==================================================

function StatusBadge({ status }) {
  const current = normalizePCStatus(status)

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${badgeStyles[current]}`}
    >
      <span
        className={`h-2 w-2 rounded-full ${
          current === 'online'
            ? 'bg-emerald-500'
            : current === 'offline'
              ? 'bg-rose-500'
              : 'bg-amber-500'
        }`}
      />

      {current.charAt(0).toUpperCase() + current.slice(1)}
    </span>
  )
}

export default LocationManagement