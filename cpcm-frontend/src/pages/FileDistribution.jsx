import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  FileText,
  FileImage,
  FileArchive,
  File as FileIcon,
  Upload,
  RefreshCw,
  Send,
  CheckCircle2,
  Clock3,
  XCircle,
  Monitor,
  Trash2,
  AlertCircle,
  Search,
  X,
  HardDrive,
  FolderOpen,
  ShieldAlert,
  Download,
  FileDown,
  ArrowDownToLine,
  Wifi,
  CloudDownload,
} from 'lucide-react'

import { ToastContainer, toast } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'

// ==================================================
// CONFIGURATION
// ==================================================

const FILE_API_URL = 'http://localhost:5000/api/file-distribution'
const MAX_FILE_SIZE = 100 * 1024 * 1024

const MAIN_RECEIVED_FOLDER = 'C:\\CPCM\\CPCM-Received'

// Software installers must use Software Deployment.
const BLOCKED_EXTENSIONS = new Set([
  'msi', 'exe', 'msix', 'appx', 'appxbundle',
  'msixbundle', 'msp', 'mst', 'com', 'scr',
  'dll', 'sys', 'bat', 'cmd', 'ps1', 'psm1',
  'vbs', 'vbe', 'js', 'jse', 'jar', 'sh',
  'hta', 'reg',
])

const BLOCKED_FILE_MESSAGE =
  'Installer files are not allowed here. Please use Software Deployment.'

// ==================================================
// HELPERS
// ==================================================

function getFileExtension(name = '') {
  const cleanName = name.trim().toLowerCase()
  const dot = cleanName.lastIndexOf('.')

  return dot <= 0 ? '' : cleanName.substring(dot + 1)
}

function isBlockedFile(name = '') {
  return BLOCKED_EXTENSIONS.has(getFileExtension(name))
}

function formatBytes(bytes = 0) {
  const size = Number(bytes) || 0

  if (size < 1024) return `${size} B`
  if (size < 1024 ** 2) return `${(size / 1024).toFixed(1)} KB`
  if (size < 1024 ** 3) return `${(size / 1024 ** 2).toFixed(1)} MB`

  return `${(size / 1024 ** 3).toFixed(2)} GB`
}

function getFileIcon(name = '') {
  const ext = getFileExtension(name)

  if (['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(ext)) {
    return FileImage
  }

  if (['zip', 'rar', '7z'].includes(ext)) {
    return FileArchive
  }

  if ([
    'pdf', 'doc', 'docx', 'txt',
    'xlsx', 'xls', 'csv',
    'ppt', 'pptx', 'rtf',
  ].includes(ext)) {
    return FileText
  }

  return FileIcon
}

function getFileUrl(item) {
  if (!item.file_url) return ''

  if (item.file_url.startsWith('http')) {
    return item.file_url
  }

  return `http://localhost:5000${item.file_url.startsWith('/') ? '' : '/'}${item.file_url}`
}

function getStatusStyle(status) {
  const value = String(status || 'pending').toLowerCase()

  if (['completed', 'success'].includes(value)) {
    return 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
  }

  if (['failed', 'error'].includes(value)) {
    return 'bg-red-50 text-red-700 ring-red-600/20'
  }

  if (['sending', 'in_progress', 'processing'].includes(value)) {
    return 'bg-blue-50 text-blue-700 ring-blue-600/20'
  }

  return 'bg-amber-50 text-amber-700 ring-amber-600/20'
}

// ==================================================
// MAIN COMPONENT
// ==================================================

function FileDistribution({
  pcs = [],
  authToken,
  loadingPCs = false,
}) {
  // Shared files
  const [selectedFile, setSelectedFile] = useState(null)
  const [selectedPCs, setSelectedPCs] = useState([])
  const [search, setSearch] = useState('')
  const [transfers, setTransfers] = useState([])

  const [sending, setSending] = useState(false)
  const [refreshingTransfers, setRefreshingTransfers] = useState(false)
  const [deletingId, setDeletingId] = useState(null)

  // Received files
  const [activeTab, setActiveTab] = useState('shared')
  const [remotePCId, setRemotePCId] = useState('')
  const [remoteFiles, setRemoteFiles] = useState([])
  const [remoteSearch, setRemoteSearch] = useState('')
  const [selectedRemoteFiles, setSelectedRemoteFiles] = useState([])
  const [remoteLoading, setRemoteLoading] = useState(false)
  const [receivingFiles, setReceivingFiles] = useState(false)

  const [error, setError] = useState('')

  const fileInputRef = useRef(null)

  // ==================================================
  // LOAD TRANSFER HISTORY
  // ==================================================

  const loadTransfers = useCallback(async () => {
    if (!authToken) return

    setRefreshingTransfers(true)
    setError('')

    try {
      const response = await fetch(`${FILE_API_URL}/history`, {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        cache: 'no-store',
      })

      const data = await response.json().catch(() => ({}))

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to load transfer history.')
      }

      setTransfers(
        Array.isArray(data.transfers) ? data.transfers : []
      )
    } catch (err) {
      setError(err.message)
      toast.error(err.message)
    } finally {
      setRefreshingTransfers(false)
    }
  }, [authToken])

  useEffect(() => {
    loadTransfers()
  }, [loadTransfers])

  // ==================================================
  // PC FILTERING
  // ==================================================

  const filteredPCs = useMemo(() => {
    const term = search.trim().toLowerCase()

    return pcs.filter((pc) => {
      const details = [
        pc.pc_name,
        pc.ip_address,
        pc.location,
        pc.department,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()

      return details.includes(term)
    })
  }, [pcs, search])

  const allVisibleSelected =
    filteredPCs.length > 0 &&
    filteredPCs.every((pc) =>
      selectedPCs.includes(String(pc.id))
    )

  const togglePC = (id) => {
    const value = String(id)

    setSelectedPCs((current) =>
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value]
    )
  }

  const toggleVisiblePCs = () => {
    const visibleIds = filteredPCs.map((pc) => String(pc.id))

    setSelectedPCs((current) =>
      allVisibleSelected
        ? current.filter((id) => !visibleIds.includes(id))
        : [...new Set([...current, ...visibleIds])]
    )
  }

  // ==================================================
  // SELECT FILE
  // ==================================================

  const handleFileChange = (event) => {
    const file = event.target.files?.[0]

    if (!file) return

    if (isBlockedFile(file.name)) {
      setSelectedFile(null)
      event.target.value = ''
      toast.error(BLOCKED_FILE_MESSAGE)
      return
    }

    if (file.size > MAX_FILE_SIZE) {
      setSelectedFile(null)
      event.target.value = ''
      toast.error('Maximum file size is 100 MB.')
      return
    }

    if (file.size === 0) {
      setSelectedFile(null)
      event.target.value = ''
      toast.error('Empty files cannot be distributed.')
      return
    }

    setSelectedFile(file)
    toast.success(`Selected: ${file.name}`)
  }

  const removeSelectedFile = () => {
    setSelectedFile(null)

    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  // ==================================================
  // DISTRIBUTE FILE TO SUB PCS
  // ==================================================

  const handleDistribute = async (event) => {
    event.preventDefault()

    if (!authToken) {
      toast.error('Please log in again.')
      return
    }

    if (!selectedFile) {
      toast.warning('Please select a file.')
      return
    }

    if (isBlockedFile(selectedFile.name)) {
      toast.error(BLOCKED_FILE_MESSAGE)
      return
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      toast.error('Maximum file size is 100 MB.')
      return
    }

    if (selectedPCs.length === 0) {
      toast.warning('Select at least one target PC.')
      return
    }

    const confirmed = window.confirm(
      `Distribute "${selectedFile.name}" to ${selectedPCs.length} PC(s)?`
    )

    if (!confirmed) return

    setSending(true)

    try {
      const formData = new FormData()

      formData.append('file', selectedFile)
      formData.append('targetPcIds', JSON.stringify(selectedPCs))

      const response = await fetch(`${FILE_API_URL}/upload`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
        body: formData,
      })

      const result = await response.json().catch(() => ({}))

      if (!response.ok || !result.success) {
        throw new Error(result.message || 'File distribution failed.')
      }

      toast.success(result.message || 'File distributed successfully.')

      setSelectedFile(null)
      setSelectedPCs([])

      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }

      await loadTransfers()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSending(false)
    }
  }

  // ==================================================
  // LOAD REMOTE FILES FROM SUB PC
  // ==================================================

  const loadRemoteFiles = useCallback(async (pcId = remotePCId) => {
    if (!authToken || !pcId) {
      setRemoteFiles([])
      return
    }

    setRemoteLoading(true)

    try {
      const response = await fetch(
        `${FILE_API_URL}/remote-files/${encodeURIComponent(pcId)}`,
        {
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          cache: 'no-store',
        }
      )

      const data = await response.json().catch(() => ({}))

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || 'Unable to read the Sub PC folder.'
        )
      }

      setRemoteFiles(
        Array.isArray(data.files) ? data.files : []
      )

      setSelectedRemoteFiles([])
    } catch (err) {
      setRemoteFiles([])
      toast.error(err.message)
    } finally {
      setRemoteLoading(false)
    }
  }, [authToken, remotePCId])

  const handleRemotePCChange = (event) => {
    const pcId = event.target.value

    setRemotePCId(pcId)
    setRemoteFiles([])
    setSelectedRemoteFiles([])

    if (pcId) {
      loadRemoteFiles(pcId)
    }
  }

  const toggleRemoteFile = (filePath) => {
    setSelectedRemoteFiles((current) =>
      current.includes(filePath)
        ? current.filter((item) => item !== filePath)
        : [...current, filePath]
    )
  }

  // ==================================================
  // RECEIVE FILES TO MAIN PC
  // ==================================================

  const handleReceiveFiles = async () => {
    if (!authToken) {
      toast.error('Please log in again.')
      return
    }

    if (!remotePCId || selectedRemoteFiles.length === 0) {
      toast.warning('Select a Sub PC and at least one file.')
      return
    }

    const selectedPC = pcs.find(
      (pc) => String(pc.id) === String(remotePCId)
    )

    const pcName = selectedPC?.pc_name || `PC ${remotePCId}`

    const confirmed = window.confirm(
      `Receive ${selectedRemoteFiles.length} file(s) from ${pcName}?\n\nDestination:\n${MAIN_RECEIVED_FOLDER}`
    )

    if (!confirmed) return

    setReceivingFiles(true)

    try {
      const response = await fetch(
        `${FILE_API_URL}/remote-files/${encodeURIComponent(remotePCId)}/receive`,
        {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            files: selectedRemoteFiles,
          }),
        }
      )

      const result = await response.json().catch(() => ({}))

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || 'Failed to receive files.'
        )
      }

      toast.success(
        result.message || 'Files received successfully.'
      )

      setSelectedRemoteFiles([])

      await loadRemoteFiles(remotePCId)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setReceivingFiles(false)
    }
  }

  // ==================================================
  // DELETE TRANSFER HISTORY
  // ==================================================

  const handleDelete = async (item) => {
    if (!authToken) {
      toast.error('Please log in again.')
      return
    }

    if (
      item.id == null ||
      !Number.isSafeInteger(Number(item.id)) ||
      Number(item.id) <= 0
    ) {
      toast.error('Invalid transfer record ID.')
      return
    }

    const fileName =
      item.original_filename ||
      item.file_name ||
      item.filename ||
      'this file'

    if (!window.confirm(`Delete transfer record for "${fileName}"?`)) {
      return
    }

    const id = String(item.id)

    setDeletingId(id)

    try {
      const response = await fetch(
        `${FILE_API_URL}/history/${encodeURIComponent(id)}`,
        {
          method: 'DELETE',
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
        }
      )

      const result = await response.json().catch(() => ({}))

      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Delete failed.')
      }

      setTransfers((current) =>
        current.filter((transfer) => String(transfer.id) !== id)
      )

      toast.success('Transfer record deleted.')
    } catch (err) {
      toast.error(err.message)
    } finally {
      setDeletingId(null)
    }
  }

  // ==================================================
  // COUNTS
  // ==================================================

  const completedCount = transfers.filter((item) =>
    ['completed', 'success'].includes(
      String(item.status || '').toLowerCase()
    )
  ).length

  const failedCount = transfers.filter((item) =>
    ['failed', 'error'].includes(
      String(item.status || '').toLowerCase()
    )
  ).length

  const pendingCount = transfers.filter((item) =>
    ['pending', 'sending', 'in_progress', 'processing'].includes(
      String(item.status || '').toLowerCase()
    )
  ).length

  const visibleRemoteFiles = remoteFiles.filter((file) =>
    String(file.name || file.file_name || '')
      .toLowerCase()
      .includes(remoteSearch.trim().toLowerCase())
  )

  // ==================================================
  // UI
  // ==================================================

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-6 lg:p-8">

      <ToastContainer
        position="top-right"
        autoClose={3000}
        newestOnTop
        closeOnClick
        pauseOnHover
        theme="colored"
      />

      <div className="mx-auto max-w-7xl space-y-7">

        {/* HEADER */}

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-blue-600">
              <FolderOpen size={17} />
              CPCM / File Distribution
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              File Sharing & Distribution
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              Share files between the Main PC and laboratory computers.
            </p>
          </div>

          <button
            type="button"
            onClick={loadTransfers}
            disabled={refreshingTransfers}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={refreshingTransfers ? 'animate-spin' : ''}
            />
            Refresh History
          </button>
        </div>

        {/* ERROR */}

        {error && (
          <div className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={19} />
            <p className="flex-1">{error}</p>

            <button
              type="button"
              onClick={() => setError('')}
              aria-label="Close error"
            >
              <X size={18} />
            </button>
          </div>
        )}

        {/* SUMMARY CARDS */}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

          <SummaryCard
            icon={Monitor}
            label="Registered PCs"
            value={pcs.length}
            color="blue"
          />

          <SummaryCard
            icon={CheckCircle2}
            label="Completed Transfers"
            value={completedCount}
            color="green"
          />

          <SummaryCard
            icon={Clock3}
            label="Pending Transfers"
            value={pendingCount}
            color="amber"
          />

          <SummaryCard
            icon={XCircle}
            label="Failed Transfers"
            value={failedCount}
            color="red"
          />

        </div>

        {/* TAB NAVIGATION */}

        <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">

          <button
            type="button"
            onClick={() => setActiveTab('shared')}
            className={`inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition ${
              activeTab === 'shared'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Send size={17} />
            Shared Files
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('received')}
            className={`inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition ${
              activeTab === 'received'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Download size={17} />
            Received Files
          </button>

        </div>

        {/* ==================================================
            SHARED FILES
        ================================================== */}

        {activeTab === 'shared' && (
          <>

            <form
              onSubmit={handleDistribute}
              className="space-y-6"
            >

              <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">

                {/* FILE SELECTION */}

                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-2">

                  <SectionHeading
                    number="01"
                    title="Select File"
                    description="Choose a document or supported file from the Main PC."
                  />

                  <input
                    ref={fileInputRef}
                    type="file"
                    onChange={handleFileChange}
                    accept={[
                      '.pdf', '.doc', '.docx',
                      '.ppt', '.pptx', '.xls',
                      '.xlsx', '.csv', '.txt',
                      '.rtf', '.jpg', '.jpeg',
                      '.png', '.gif', '.webp',
                      '.zip', '.rar', '.7z',
                    ].join(',')}
                    className="hidden"
                    id="cpcm-file-input"
                  />

                  <label
                    htmlFor="cpcm-file-input"
                    className="mt-6 flex min-h-52 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-5 py-8 text-center transition hover:border-blue-400 hover:bg-blue-50/50"
                  >
                    <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-100 text-blue-600">
                      <Upload size={26} />
                    </div>

                    <p className="font-semibold text-slate-800">
                      Click to browse files
                    </p>

                    <p className="mt-2 text-xs text-slate-500">
                      Select a document, image or archive
                    </p>

                    <span className="mt-4 rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-slate-500 ring-1 ring-slate-200">
                      Maximum file size: 100 MB
                    </span>
                  </label>

                  <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                    <ShieldAlert size={17} className="mt-0.5 shrink-0" />

                    <p>
                      MSI and EXE installers are not allowed here.
                      Use Software Deployment to install software.
                    </p>
                  </div>

                  {selectedFile && (
                    <div className="mt-4 flex items-center gap-3 rounded-xl border border-blue-100 bg-blue-50 p-3">

                      {(() => {
                        const Icon = getFileIcon(selectedFile.name)

                        return (
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-blue-600">
                            <Icon size={22} />
                          </div>
                        )
                      })()}

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-800">
                          {selectedFile.name}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          {formatBytes(selectedFile.size)}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={removeSelectedFile}
                        className="rounded-lg p-2 text-red-500 transition hover:bg-red-100"
                        title="Remove file"
                      >
                        <Trash2 size={17} />
                      </button>

                    </div>
                  )}

                  <div className="mt-5 flex items-center gap-2 text-xs text-slate-500">
                    <HardDrive size={15} />
                    Files are sent to the target PC shared folder.
                  </div>

                </section>

                {/* PC SELECTION */}

                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-3">

                  <div className="flex flex-wrap items-start justify-between gap-3">

                    <SectionHeading
                      number="02"
                      title="Select Target PCs"
                      description="Choose laboratory computers that should receive the file."
                    />

                    <span className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
                      {selectedPCs.length} Selected
                    </span>

                  </div>

                  <div className="mt-6 flex flex-col gap-3 sm:flex-row">

                    <div className="relative flex-1">
                      <Search
                        size={17}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                      />

                      <input
                        type="search"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Search PC name, IP or location..."
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-blue-400 focus:bg-white focus:ring-2 focus:ring-blue-100"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={toggleVisiblePCs}
                      disabled={!filteredPCs.length}
                      className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
                    >
                      {allVisibleSelected ? 'Deselect All' : 'Select All'}
                    </button>

                  </div>

                  <div className="mt-4 overflow-hidden rounded-xl border border-slate-200">

                    <div className="flex items-center justify-between border-b bg-slate-50 px-4 py-3">
                      <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Available Computers
                      </span>

                      <span className="text-xs text-slate-500">
                        {filteredPCs.length} PCs
                      </span>
                    </div>

                    <div className="max-h-[330px] overflow-y-auto">

                      {loadingPCs ? (
                        <div className="p-10 text-center text-sm text-slate-500">
                          <RefreshCw size={20} className="mx-auto mb-2 animate-spin" />
                          Loading computers...
                        </div>
                      ) : filteredPCs.length === 0 ? (
                        <div className="p-10 text-center">
                          <Monitor size={28} className="mx-auto mb-2 text-slate-300" />
                          <p className="text-sm font-medium text-slate-600">
                            No PCs found
                          </p>
                        </div>
                      ) : (
                        filteredPCs.map((pc) => {
                          const id = String(pc.id)
                          const checked = selectedPCs.includes(id)

                          return (
                            <label
                              key={id}
                              className={`flex cursor-pointer items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5 transition last:border-b-0 ${
                                checked ? 'bg-blue-50' : 'hover:bg-slate-50'
                              }`}
                            >

                              <div className="flex min-w-0 items-center gap-3">

                                <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                                  checked
                                    ? 'bg-blue-100 text-blue-600'
                                    : 'bg-slate-100 text-slate-500'
                                }`}>
                                  <Monitor size={19} />
                                </div>

                                <div className="min-w-0">
                                  <p className="truncate text-sm font-semibold text-slate-800">
                                    {pc.pc_name || `PC ${id}`}
                                  </p>

                                  <p className="mt-1 truncate text-xs text-slate-500">
                                    {pc.ip_address || 'No IP address'}
                                    {pc.location ? ` · ${pc.location}` : ''}
                                  </p>
                                </div>

                              </div>

                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => togglePC(id)}
                                className="h-4 w-4 shrink-0 accent-blue-600"
                              />

                            </label>
                          )
                        })
                      )}

                    </div>
                  </div>

                </section>

              </div>

              {/* SEND BUTTON */}

              <section className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">

                <div>
                  <h2 className="font-bold text-slate-900">
                    Ready to distribute?
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    {selectedFile
                      ? `${selectedFile.name} · ${selectedPCs.length} target PC(s)`
                      : 'Select a file and at least one target PC.'}
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={
                    sending ||
                    loadingPCs ||
                    !selectedFile ||
                    selectedPCs.length === 0
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  {sending
                    ? <RefreshCw size={17} className="animate-spin" />
                    : <Send size={17} />
                  }

                  {sending ? 'Distributing...' : 'Send Files'}
                </button>

              </section>

            </form>

            {/* TRANSFER HISTORY */}

            <TransferHistory
              transfers={transfers}
              refreshing={refreshingTransfers}
              deletingId={deletingId}
              onRefresh={loadTransfers}
              onDelete={handleDelete}
            />

          </>
        )}

        {/* ==================================================
            RECEIVED FILES
        ================================================== */}

        {activeTab === 'received' && (
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

            {/* RECEIVED HEADER */}

            <div className="border-b border-slate-200 bg-gradient-to-r from-emerald-50 via-white to-blue-50 p-5 sm:p-6">

              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">

                <div>
                  <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
                    <Wifi size={13} />
                    MeshCentral Remote Access
                  </div>

                  <h2 className="text-xl font-bold tracking-tight text-slate-900">
                    Receive Files from Sub PCs
                  </h2>

                  <p className="mt-1 max-w-2xl text-sm text-slate-600">
                    Browse and receive files stored in the selected laboratory computer.
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-200 bg-white px-4 py-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Main PC Destination
                  </p>

                  <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-slate-800">
                    <FolderOpen size={16} className="text-emerald-600" />
                    {MAIN_RECEIVED_FOLDER}
                  </p>
                </div>

              </div>
            </div>

            <div className="space-y-5 p-5 sm:p-6">

              {/* SELECT SUB PC */}

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_auto]">

                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">
                    Select Source Sub PC
                  </label>

                  <select
                    value={remotePCId}
                    onChange={handleRemotePCChange}
                    disabled={loadingPCs || receivingFiles}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-emerald-400 focus:bg-white focus:ring-2 focus:ring-emerald-100"
                  >
                    <option value="">
                      Choose a registered computer...
                    </option>

                    {pcs.map((pc) => (
                      <option key={pc.id} value={String(pc.id)}>
                        {(pc.pc_name || `PC ${pc.id}`) +
                          (pc.ip_address ? ` — ${pc.ip_address}` : '')}
                      </option>
                    ))}

                  </select>

                  <p className="mt-2 text-xs text-slate-500">
                    Remote folder: C:\CPCM\CPCM-Received
                  </p>
                </div>

                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() => loadRemoteFiles()}
                    disabled={!remotePCId || remoteLoading || receivingFiles}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 lg:w-auto"
                  >
                    <RefreshCw
                      size={16}
                      className={remoteLoading ? 'animate-spin' : ''}
                    />
                    Refresh Folder
                  </button>
                </div>

              </div>

              {/* REMOTE FILE HEADER */}

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">

                <div>
                  <h3 className="font-bold text-slate-900">
                    Remote Files
                  </h3>

                  <p className="mt-1 text-xs text-slate-500">
                    {remotePCId
                      ? `${remoteFiles.length} item(s) found`
                      : 'Select a Sub PC to browse its folder.'}
                  </p>
                </div>

                <div className="relative w-full sm:max-w-xs">
                  <Search
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />

                  <input
                    type="search"
                    value={remoteSearch}
                    onChange={(event) => setRemoteSearch(event.target.value)}
                    placeholder="Search remote files..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-emerald-400 focus:bg-white focus:ring-2 focus:ring-emerald-100"
                  />
                </div>

              </div>

              {/* REMOTE FILE LIST */}

              <div className="overflow-hidden rounded-xl border border-slate-200">

                <div className="grid grid-cols-[minmax(0,1fr)_100px_90px] gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <span>File Name</span>
                  <span>Type</span>
                  <span className="text-right">Size</span>
                </div>

                {remoteLoading ? (
                  <div className="p-12 text-center">
                    <RefreshCw size={24} className="mx-auto mb-3 animate-spin text-emerald-600" />

                    <p className="text-sm font-medium text-slate-700">
                      Reading remote folder...
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      Connecting to the selected Sub PC.
                    </p>
                  </div>
                ) : !remotePCId ? (
                  <div className="p-12 text-center">
                    <Monitor size={30} className="mx-auto mb-3 text-slate-300" />

                    <p className="text-sm font-semibold text-slate-700">
                      No Sub PC selected
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      Choose a computer above to view its received files.
                    </p>
                  </div>
                ) : visibleRemoteFiles.length === 0 ? (
                  <div className="p-12 text-center">
                    <FolderOpen size={30} className="mx-auto mb-3 text-slate-300" />

                    <p className="text-sm font-semibold text-slate-700">
                      No files found
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      The folder may be empty, or no files match your search.
                    </p>
                  </div>
                ) : (
                  visibleRemoteFiles.map((file, index) => {
                    const fileName =
                      file.name || file.file_name || 'Unnamed file'

                    const filePath =
                      file.path ||
                      file.fullPath ||
                      file.file_path ||
                      fileName

                    const Icon = getFileIcon(fileName)

                    const checked =
                      selectedRemoteFiles.includes(filePath)

                    const isDirectory = Boolean(
                      file.isDirectory ||
                      file.is_directory ||
                      file.type === 'directory'
                    )

                    return (
                      <label
                        key={`${filePath}-${index}`}
                        className={`grid cursor-pointer grid-cols-[minmax(0,1fr)_100px_90px] items-center gap-3 border-b border-slate-100 px-4 py-3 transition last:border-b-0 ${
                          checked
                            ? 'bg-emerald-50/70'
                            : 'hover:bg-slate-50'
                        }`}
                      >

                        <span className="flex min-w-0 items-center gap-3">

                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={isDirectory || receivingFiles}
                            onChange={() => toggleRemoteFile(filePath)}
                            className="h-4 w-4 shrink-0 accent-emerald-600"
                          />

                          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                            checked
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}>
                            {isDirectory
                              ? <FolderOpen size={19} />
                              : <Icon size={19} />
                            }
                          </span>

                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold text-slate-800">
                              {fileName}
                            </span>

                            <span className="mt-0.5 block truncate text-xs text-slate-400">
                              {file.relativePath || filePath}
                            </span>
                          </span>

                        </span>

                        <span className="text-xs text-slate-500">
                          {isDirectory
                            ? 'Folder'
                            : (getFileExtension(fileName).toUpperCase() || 'File')}
                        </span>

                        <span className="text-right text-xs font-medium tabular-nums text-slate-600">
                          {isDirectory
                            ? '—'
                            : formatBytes(Number(file.size || 0))}
                        </span>

                      </label>
                    )
                  })
                )}

              </div>

              {/* RECEIVE ACTION */}

              <div className="flex flex-col gap-4 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">

                <div className="flex items-start gap-3">

                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-700 shadow-sm">
                    <ArrowDownToLine size={20} />
                  </div>

                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {selectedRemoteFiles.length} file(s) selected
                    </p>

                    <p className="mt-1 text-xs text-slate-600">
                      Files will be copied into the Main PC Received Files folder.
                    </p>
                  </div>

                </div>

                <button
                  type="button"
                  onClick={handleReceiveFiles}
                  disabled={
                    !remotePCId ||
                    selectedRemoteFiles.length === 0 ||
                    receivingFiles ||
                    remoteLoading
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  {receivingFiles
                    ? <RefreshCw size={17} className="animate-spin" />
                    : <FileDown size={17} />
                  }

                  {receivingFiles
                    ? 'Receiving Files...'
                    : 'Receive Selected Files'}
                </button>

              </div>

              {/* BACKEND NOTICE */}

              <div className="flex items-start gap-2 rounded-xl border border-blue-100 bg-blue-50 p-3 text-xs leading-relaxed text-blue-800">
                <AlertCircle size={16} className="mt-0.5 shrink-0" />

                <p>
                  Remote file browsing and receiving require the MeshCentral
                  backend endpoints. The backend must validate each remote
                  file path and save the received files into the Main PC folder.
                </p>
              </div>

            </div>
          </section>
        )}

        <p className="pb-3 text-center text-xs text-slate-400">
          CPCM · Centralized PC Management System
        </p>

      </div>
    </div>
  )
}

// ==================================================
// SECTION HEADING
// ==================================================

function SectionHeading({ number, title, description }) {
  return (
    <div className="flex items-start gap-3">

      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-sm font-bold text-blue-700">
        {number}
      </span>

      <div>
        <h2 className="font-bold text-slate-900">
          {title}
        </h2>

        <p className="mt-1 text-sm leading-relaxed text-slate-500">
          {description}
        </p>
      </div>

    </div>
  )
}

// ==================================================
// SUMMARY CARD
// ==================================================

function SummaryCard({ icon: Icon, label, value, color }) {
  const styles = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    red: 'bg-red-50 text-red-600',
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">

      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">
          {label}
        </p>

        <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${styles[color]}`}>
          <Icon size={20} />
        </div>
      </div>

      <p className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
        {value}
      </p>

    </div>
  )
}

// ==================================================
// TRANSFER HISTORY
// ==================================================

function TransferHistory({
  transfers,
  refreshing,
  deletingId,
  onRefresh,
  onDelete,
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

      <div className="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">

        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Transfer History
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Monitor file distribution records and transfer status.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw
            size={15}
            className={refreshing ? 'animate-spin' : ''}
          />
          Refresh
        </button>

      </div>

      <div className="overflow-x-auto">

        <table className="w-full min-w-[800px] text-left text-sm">

          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-5 py-4 font-semibold">File</th>
              <th className="px-5 py-4 font-semibold">Target PC</th>
              <th className="px-5 py-4 font-semibold">Date</th>
              <th className="px-5 py-4 font-semibold">Status</th>
              <th className="px-5 py-4 text-right font-semibold">Action</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">

            {transfers.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-12 text-center">

                  <FolderOpen
                    size={28}
                    className="mx-auto text-slate-300"
                  />

                  <p className="mt-3 text-sm font-semibold text-slate-600">
                    No transfer records
                  </p>

                  <p className="mt-1 text-xs text-slate-400">
                    Your file distribution history will appear here.
                  </p>

                </td>
              </tr>
            ) : (
              transfers.map((item, index) => {
                const fileName =
                  item.original_filename ||
                  item.file_name ||
                  item.filename ||
                  'Unknown file'

                const Icon = getFileIcon(fileName)

                const imageUrl = getFileUrl(item)

                const isDeleting =
                  deletingId === String(item.id)

                return (
                  <tr
                    key={item.id ?? `${item.pc_id}-${index}`}
                    className="transition hover:bg-slate-50"
                  >

                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">

                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                          <Icon size={20} />
                        </div>

                        <span className="max-w-56 truncate font-semibold text-slate-800">
                          {fileName}
                        </span>

                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-800">
                        {item.pc_name || item.target_pc_name || '—'}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        {item.ip_address || '—'}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-slate-500">
                      {item.created_at
                        ? new Date(item.created_at).toLocaleString()
                        : '—'}
                    </td>

                    <td className="px-5 py-4">
                      <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ring-inset ${getStatusStyle(item.status)}`}>
                        {String(item.status || 'pending').replace(/_/g, ' ')}
                      </span>

                      {item.error_message && (
                        <p className="mt-1 max-w-48 text-xs text-red-600">
                          {item.error_message}
                        </p>
                      )}
                    </td>

                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => onDelete(item)}
                        disabled={deletingId !== null}
                        title="Delete transfer record"
                        className="inline-flex items-center justify-center rounded-lg border border-red-200 p-2 text-red-600 transition hover:bg-red-50 disabled:opacity-40"
                      >
                        {isDeleting
                          ? <RefreshCw size={16} className="animate-spin" />
                          : <Trash2 size={16} />
                        }
                      </button>
                    </td>

                  </tr>
                )
              })
            )}

          </tbody>
        </table>

      </div>
    </section>
  )
}

export default FileDistribution