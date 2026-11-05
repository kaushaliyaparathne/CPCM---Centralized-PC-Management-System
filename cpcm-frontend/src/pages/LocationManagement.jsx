
import { useEffect, useMemo, useState } from 'react'
import {
  MapPin,
  Monitor,
  RefreshCw,
  Search,
  Building2,
  Users,
  LayoutGrid,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  Layers,
} from 'lucide-react'

const API_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5000'

const TABLE_STORAGE_KEY = 'cpcm-lab-table-assignments'
const TABLES_STORAGE_KEY = 'cpcm-lab-tables'

const DEFAULT_LOCATION = 'Computer Lab 01'

const DEFAULT_TABLES = Array.from(
  { length: 8 },
  (_, index) => ({
    id: String(index + 1),
    name: `Table ${String(index + 1).padStart(2, '0')}`,
  })
)

function LocationManagement({
  pcs = [],
  loading = false,
  onRefresh,
}) {
  const [tables, setTables] = useState(DEFAULT_TABLES)
  const [assignments, setAssignments] = useState({})
  const [search, setSearch] = useState('')
  const [selectedTable, setSelectedTable] = useState('all')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [saving, setSaving] = useState(false)

  // Load saved tables and PC assignments.
  useEffect(() => {
    try {
      const savedTables = localStorage.getItem(
        TABLES_STORAGE_KEY
      )

      const savedAssignments = localStorage.getItem(
        TABLE_STORAGE_KEY
      )

      if (savedTables) {
        const parsed = JSON.parse(savedTables)

        if (Array.isArray(parsed) && parsed.length > 0) {
          setTables(parsed)
        }
      }

      if (savedAssignments) {
        const parsed = JSON.parse(savedAssignments)

        if (
          parsed &&
          typeof parsed === 'object' &&
          !Array.isArray(parsed)
        ) {
          setAssignments(parsed)
        }
      }
    } catch {
      setError('Unable to load saved table assignments.')
    }
  }, [])

  // Save PC-to-table assignments.
  const saveAssignments = (nextAssignments) => {
    try {
      localStorage.setItem(
        TABLE_STORAGE_KEY,
        JSON.stringify(nextAssignments)
      )

      setAssignments(nextAssignments)
      return true
    } catch {
      setError('Could not save table assignments.')
      return false
    }
  }

  // Save table information.
  const saveTables = (nextTables) => {
    try {
      localStorage.setItem(
        TABLES_STORAGE_KEY,
        JSON.stringify(nextTables)
      )

      setTables(nextTables)
      return true
    } catch {
      setError('Could not save table information.')
      return false
    }
  }

  // Find PCs assigned to each table.
  const tableDetails = useMemo(() => {
    return tables.map((table) => {
      const assignedPCs = pcs.filter(
        (pc) =>
          String(assignments[String(pc.id)] || '') ===
          String(table.id)
      )

      return {
        ...table,
        assignedPCs,
      }
    })
  }, [tables, assignments, pcs])

  // PCs without a table assignment.
  const unassignedPCs = useMemo(() => {
    return pcs.filter(
      (pc) => !assignments[String(pc.id)]
    )
  }, [pcs, assignments])

  const assignedCount = pcs.length - unassignedPCs.length

  const filteredPCs = useMemo(() => {
    return pcs.filter((pc) => {
      const name = String(pc.pc_name || '').toLowerCase()
      const ip = String(pc.ip_address || '').toLowerCase()
      const query = search.toLowerCase()

      const matchesSearch =
        name.includes(query) || ip.includes(query)

      const matchesTable =
        selectedTable === 'all' ||
        (selectedTable === 'unassigned'
          ? !assignments[String(pc.id)]
          : String(assignments[String(pc.id)] || '') ===
            selectedTable)

      return matchesSearch && matchesTable
    })
  }, [pcs, search, selectedTable, assignments])

  // Assign or move a PC to another table.
  const handleAssignment = (pcId, tableId) => {
    setError('')
    setSuccess('')

    const nextAssignments = { ...assignments }

    if (tableId === '') {
      delete nextAssignments[String(pcId)]
    } else {
      nextAssignments[String(pcId)] = String(tableId)
    }

    if (saveAssignments(nextAssignments)) {
      setSuccess(
        tableId
          ? 'PC table assignment updated successfully.'
          : 'PC table assignment removed successfully.'
      )
    }
  }

  // Add a new table.
  const handleAddTable = () => {
    const nextNumber =
      tables.reduce((max, table) => {
        const match = table.name.match(/Table\s+(\d+)/i)
        return match
          ? Math.max(max, Number(match[1]))
          : max
      }, 0) + 1

    const newTable = {
      id: `table-${Date.now()}`,
      name: `Table ${String(nextNumber).padStart(2, '0')}`,
    }

    if (saveTables([...tables, newTable])) {
      setSuccess(`${newTable.name} added successfully.`)
      setError('')
    }
  }

  // Rename a table.
  const handleRenameTable = (table) => {
    const newName = window.prompt(
      'Enter the new table name:',
      table.name
    )

    if (newName === null) return

    const name = newName.trim()

    if (!name) {
      setError('Table name cannot be empty.')
      return
    }

    const duplicate = tables.some(
      (item) =>
        item.id !== table.id &&
        item.name.toLowerCase() === name.toLowerCase()
    )

    if (duplicate) {
      setError('This table name already exists.')
      return
    }

    const nextTables = tables.map((item) =>
      item.id === table.id
        ? { ...item, name }
        : item
    )

    if (saveTables(nextTables)) {
      setError('')
      setSuccess('Table name updated successfully.')
    }
  }

  // Delete a table only after handling its assigned PCs.
  const handleDeleteTable = (table) => {
    const assigned = tableDetails.find(
      (item) => item.id === table.id
    )?.assignedPCs || []

    const confirmed = window.confirm(
      `${table.name} has ${assigned.length} assigned PC(s). Delete this table and unassign those PCs?`
    )

    if (!confirmed) return

    const nextAssignments = { ...assignments }

    assigned.forEach((pc) => {
      delete nextAssignments[String(pc.id)]
    })

    const nextTables = tables.filter(
      (item) => item.id !== table.id
    )

    try {
      localStorage.setItem(
        TABLE_STORAGE_KEY,
        JSON.stringify(nextAssignments)
      )

      localStorage.setItem(
        TABLES_STORAGE_KEY,
        JSON.stringify(nextTables)
      )

      setAssignments(nextAssignments)
      setTables(nextTables)
      setSelectedTable('all')
      setError('')
      setSuccess(`${table.name} deleted successfully.`)
    } catch {
      setError('Unable to delete the table.')
    }
  }

  const handleRefresh = async () => {
    if (!onRefresh) return

    setError('')
    setSuccess('')

    try {
      await onRefresh()
      setSuccess('PC list refreshed successfully.')
    } catch {
      setError('Unable to refresh registered PCs.')
    }
  }

  return (
    <div className="space-y-6">

      {/* Page heading */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <MapPin className="text-blue-600" size={25} />

            <h1 className="text-2xl font-bold text-slate-800">
              Laboratory Location Management
            </h1>
          </div>

          <p className="mt-2 text-sm text-slate-500">
            Manage one computer laboratory, organize tables
            and assign registered PCs.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={loading || saving}
            className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={loading ? 'animate-spin' : ''}
            />
            Refresh PCs
          </button>

          <button
            type="button"
            onClick={handleAddTable}
            disabled={saving}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <LayoutGrid size={17} />
            Add Table
          </button>
        </div>
      </div>

      {/* Feedback */}
      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {success && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700"
        >
          <CheckCircle2 size={18} />
          {success}
        </div>
      )}

      {/* Summary cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">

        <SummaryCard
          title="Registered Locations"
          value={1}
          icon={Building2}
          color="blue"
        />

        <SummaryCard
          title="Registered Tables"
          value={tables.length}
          icon={LayoutGrid}
          color="indigo"
        />

        <SummaryCard
          title="Registered PCs"
          value={pcs.length}
          icon={Monitor}
          color="violet"
        />

        <SummaryCard
          title="Assigned PCs"
          value={assignedCount}
          icon={Users}
          color="emerald"
        />
      </div>

      {/* Main laboratory */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-5">

          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
              <Building2 size={25} />
            </div>

            <div>
              <h2 className="font-semibold text-slate-800">
                {DEFAULT_LOCATION}
              </h2>

              <p className="text-xs text-slate-500">
                One laboratory · {tables.length} tables · {pcs.length} registered PCs
              </p>
            </div>
          </div>

          <span className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
            {assignedCount} / {pcs.length} Assigned
          </span>
        </div>

        <div className="p-5">

          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-semibold text-slate-800">
                Table Management
              </h3>

              <p className="mt-1 text-xs text-slate-500">
                View tables and manage their PC assignments.
              </p>
            </div>

            <span className="text-xs text-slate-500">
              {unassignedPCs.length} unassigned PCs
            </span>
          </div>

          {tables.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 p-8 text-center">
              <Layers
                size={32}
                className="mx-auto mb-2 text-slate-400"
              />

              <p className="font-medium text-slate-700">
                No tables available
              </p>

              <p className="mt-1 text-sm text-slate-500">
                Add a table to organize your laboratory PCs.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

              {tableDetails.map((table) => (
                <div
                  key={table.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 transition hover:border-blue-300 hover:shadow-sm"
                >

                  <div className="flex items-start justify-between gap-2">

                    <div className="flex items-center gap-2">
                      <div className="rounded-lg bg-blue-50 p-2 text-blue-600">
                        <LayoutGrid size={20} />
                      </div>

                      <div>
                        <h4 className="font-semibold text-slate-800">
                          {table.name}
                        </h4>

                        <p className="text-xs text-slate-500">
                          {table.assignedPCs.length} PCs assigned
                        </p>
                      </div>
                    </div>

                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => handleRenameTable(table)}
                        title="Rename table"
                        className="rounded-md p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-600"
                      >
                        <span className="text-xs font-semibold">
                          Edit
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteTable(table)}
                        title="Delete table"
                        className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                      >
                        <span className="text-xs font-semibold">
                          Delete
                        </span>
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 space-y-2">

                    {table.assignedPCs.length > 0 ? (
                      table.assignedPCs.map((pc) => (
                        <div
                          key={pc.id}
                          className="flex items-center gap-2 rounded-lg bg-slate-50 p-2"
                        >
                          <Monitor
                            size={16}
                            className="shrink-0 text-slate-500"
                          />

                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-medium text-slate-700">
                              {pc.pc_name || `PC ${pc.id}`}
                            </p>

                            <p className="text-[11px] text-slate-400">
                              {pc.ip_address || 'No IP'}
                            </p>
                          </div>

                          <span
                            className={`h-2 w-2 rounded-full ${
                              String(pc.status || '').toLowerCase() === 'online'
                                ? 'bg-green-500'
                                : 'bg-slate-300'
                            }`}
                            title={pc.status || 'Unknown'}
                          />
                        </div>
                      ))
                    ) : (
                      <div className="rounded-lg border border-dashed border-slate-200 p-4 text-center">
                        <Monitor
                          size={22}
                          className="mx-auto mb-1 text-slate-300"
                        />

                        <p className="text-xs text-slate-400">
                          No PCs assigned
                        </p>
                      </div>
                    )}

                  </div>

                  <div className="mt-3 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTable(table.id)
                        document.getElementById('pc-assignment-list')?.scrollIntoView({
                          behavior: 'smooth',
                          block: 'start',
                        })
                      }}
                      className="w-full rounded-lg border border-blue-200 py-2 text-xs font-medium text-blue-700 hover:bg-blue-50"
                    >
                      Manage PC Assignments
                    </button>
                  </div>

                </div>
              ))}

            </div>
          )}
        </div>
      </div>

      {/* PC assignment section */}
      <div
        id="pc-assignment-list"
        className="overflow-hidden rounded-xl border border-slate-200 bg-white"
      >

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-5">

          <div>
            <h2 className="font-semibold text-slate-800">
              PC Table Assignments
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Select a table for each registered PC.
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search PC name or IP..."
              className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {/* Table filter */}
        <div className="flex flex-wrap gap-2 border-b border-slate-100 p-4">

          <button
            type="button"
            onClick={() => setSelectedTable('all')}
            className={`rounded-lg px-3 py-2 text-xs font-medium ${
              selectedTable === 'all'
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            All PCs ({pcs.length})
          </button>

          {tables.map((table) => (
            <button
              key={table.id}
              type="button"
              onClick={() => setSelectedTable(table.id)}
              className={`rounded-lg px-3 py-2 text-xs font-medium ${
                selectedTable === table.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {table.name} (
              {tableDetails.find((item) => item.id === table.id)?.assignedPCs.length || 0}
              )
            </button>
          ))}

          <button
            type="button"
            onClick={() => setSelectedTable('unassigned')}
            className={`rounded-lg px-3 py-2 text-xs font-medium ${
              selectedTable === 'unassigned'
                ? 'bg-orange-500 text-white'
                : 'bg-orange-50 text-orange-700 hover:bg-orange-100'
            }`}
          >
            Unassigned ({unassignedPCs.length})
          </button>
        </div>

        {/* PC list */}
        <div className="overflow-x-auto">

          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="p-4">PC Name</th>
                <th className="p-4">IP Address</th>
                <th className="p-4">Status</th>
                <th className="p-4">Assigned Table</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">

              {filteredPCs.map((pc) => (
                <tr
                  key={pc.id}
                  className="hover:bg-slate-50"
                >

                  <td className="p-4">
                    <div className="flex items-center gap-2">
                      <Monitor
                        size={18}
                        className="text-slate-500"
                      />

                      <span className="font-medium text-slate-800">
                        {pc.pc_name || `PC ${pc.id}`}
                      </span>
                    </div>
                  </td>

                  <td className="p-4 text-slate-500">
                    {pc.ip_address || 'Not available'}
                  </td>

                  <td className="p-4">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                      String(pc.status || '').toLowerCase() === 'online'
                        ? 'bg-green-50 text-green-700'
                        : String(pc.status || '').toLowerCase() === 'offline'
                          ? 'bg-red-50 text-red-700'
                          : 'bg-slate-100 text-slate-600'
                    }`}>
                      {pc.status || 'Unknown'}
                    </span>
                  </td>

                  <td className="p-4">
                    <div className="relative max-w-48">
                      <select
                        value={assignments[String(pc.id)] || ''}
                        onChange={(event) =>
                          handleAssignment(pc.id, event.target.value)
                        }
                        className="w-full appearance-none rounded-lg border border-slate-200 bg-white px-3 py-2 pr-8 text-sm outline-none focus:border-blue-500"
                      >
                        <option value="">
                          Unassigned
                        </option>

                        {tables.map((table) => (
                          <option
                            key={table.id}
                            value={table.id}
                          >
                            {table.name}
                          </option>
                        ))}
                      </select>

                      <ChevronDown
                        size={15}
                        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                      />
                    </div>
                  </td>

                </tr>
              ))}

              {filteredPCs.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    className="p-10 text-center"
                  >
                    <Monitor
                      size={30}
                      className="mx-auto mb-3 text-slate-300"
                    />

                    <p className="font-medium text-slate-700">
                      {pcs.length === 0
                        ? 'No PCs registered yet.'
                        : 'No matching PCs found.'}
                    </p>

                    <p className="mt-1 text-sm text-slate-500">
                      Register PCs through PC Inventory or MeshCentral synchronization.
                    </p>
                  </td>
                </tr>
              )}

            </tbody>
          </table>
        </div>

        <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
          Showing {filteredPCs.length} of {pcs.length} registered PCs
        </div>

      </div>
    </div>
  )
}

// Summary card component.
function SummaryCard({ title, value, icon: Icon, color }) {
  const colors = {
    blue: 'bg-blue-50 text-blue-600',
    indigo: 'bg-indigo-50 text-indigo-600',
    violet: 'bg-violet-50 text-violet-600',
    emerald: 'bg-emerald-50 text-emerald-600',
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-slate-500">
            {title}
          </p>

          <p className="mt-2 text-3xl font-bold text-slate-800">
            {value}
          </p>
        </div>

        <div className={`rounded-lg p-3 ${colors[color]}`}>
          <Icon size={25} />
        </div>
      </div>
    </div>
  )
}

export default LocationManagement
