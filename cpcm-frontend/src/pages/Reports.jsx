
import { useCallback, useEffect, useMemo, useState } from 'react'
import * as XLSX from 'xlsx'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'

import {
  ChartNoAxesCombined,
  Monitor,
  MonitorCheck,
  MonitorX,
  Search,
  RefreshCw,
  Filter,
  Server,
  Wifi,
  WifiOff,
  CalendarDays,
  X,
  Package,
  CheckCircle2,
  XCircle,
  Clock3,
  FileSpreadsheet,
  FileText,
  Send,
  Inbox,
  File,
  HardDrive,
} from 'lucide-react'

const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '')

const RECEIVED_HISTORY_KEY = 'cpcm-received-file-history'

const today = () => new Date().toISOString().slice(0, 10)

const EMPTY_PC_SUMMARY = {
  total: 0,
  online: 0,
  offline: 0,
  other: 0,
}

const EMPTY_SOFTWARE_SUMMARY = {
  total: 0,
  success: 0,
  failed: 0,
  pending: 0,
  other: 0,
}

const formatDate = (value) => {
  if (!value) return 'N/A'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return 'N/A'

  return date.toLocaleString()
}

const formatFileSize = (bytes) => {
  const size = Number(bytes)

  if (!Number.isFinite(size) || size < 0) return 'N/A'
  if (size === 0) return '0 B'

  const units = ['B', 'KB', 'MB', 'GB', 'TB']

  const index = Math.min(
    Math.floor(Math.log(size) / Math.log(1024)),
    units.length - 1
  )

  return `${(size / (1024 ** index)).toFixed(index === 0 ? 0 : 2)} ${units[index]}`
}

const normalizeStatus = (status) =>
  String(status || 'unknown').toLowerCase().trim()

const getFileSummary = (data) => {
  const result = {
    total: data.length,
    success: 0,
    failed: 0,
    pending: 0,
    other: 0,
  }

  data.forEach((item) => {
    const status = normalizeStatus(item.status)

    if (['success', 'completed', 'received', 'sent'].includes(status)) {
      result.success += 1
    } else if (['failed', 'error'].includes(status)) {
      result.failed += 1
    } else if (['pending', 'processing', 'in_progress'].includes(status)) {
      result.pending += 1
    } else {
      result.other += 1
    }
  })

  return result
}

function Reports({ refreshing = false, onRefresh, authToken, onLogout }) {
  const [activeReport, setActiveReport] = useState('pcs')

  const [reportData, setReportData] = useState([])
  const [softwareData, setSoftwareData] = useState([])
  const [sharingData, setSharingData] = useState([])
  const [receivingData, setReceivingData] = useState([])

  const [summary, setSummary] = useState(EMPTY_PC_SUMMARY)
  const [softwareSummary, setSoftwareSummary] = useState(
    EMPTY_SOFTWARE_SUMMARY
  )

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [tableFilter, setTableFilter] = useState('all')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')

  const [reportLoading, setReportLoading] = useState(true)
  const [exportLoading, setExportLoading] = useState(false)
  const [error, setError] = useState('')

  // ==========================================
  // AUTH HEADERS
  // ==========================================

  const getHeaders = useCallback(() => ({
    Accept: 'application/json',
    Authorization: `Bearer ${authToken}`,
  }), [authToken])

  // ==========================================
  // LOAD PC MANAGEMENT REPORT
  // ==========================================

  const loadPCReport = useCallback(async () => {
    if (!authToken) {
      setReportLoading(false)
      return
    }

    setReportLoading(true)
    setError('')

    try {
      const params = new URLSearchParams()

      if (search.trim()) params.set('search', search.trim())
      if (statusFilter !== 'all') params.set('status', statusFilter)
      if (tableFilter !== 'all') params.set('table', tableFilter)

      const query = params.toString()

      const [summaryResponse, pcsResponse] = await Promise.all([
        fetch(`${API_URL}/api/reports/summary`, {
          headers: getHeaders(),
          cache: 'no-store',
        }),

        fetch(
          `${API_URL}/api/reports/pcs${query ? `?${query}` : ''}`,
          {
            headers: getHeaders(),
            cache: 'no-store',
          }
        ),
      ])

      if (
        summaryResponse.status === 401 ||
        pcsResponse.status === 401
      ) {
        onLogout?.()
        throw new Error('Session expired. Please login again.')
      }

      if (!summaryResponse.ok || !pcsResponse.ok) {
        throw new Error('Unable to load PC Management Report.')
      }

      const summaryResult = await summaryResponse.json()
      const pcsResult = await pcsResponse.json()

      if (!summaryResult.success || !pcsResult.success) {
        throw new Error(
          pcsResult.message ||
          summaryResult.message ||
          'PC report request failed.'
        )
      }

      setSummary(summaryResult.data || EMPTY_PC_SUMMARY)

      setReportData(
        Array.isArray(pcsResult.data) ? pcsResult.data : []
      )
    } catch (err) {
      console.error('CPCM PC Report Error:', err)
      setError(err.message || 'Unable to load PC report.')
    } finally {
      setReportLoading(false)
    }
  }, [
    authToken,
    getHeaders,
    search,
    statusFilter,
    tableFilter,
    onLogout,
  ])

  // ==========================================
  // LOAD SOFTWARE DEPLOYMENT REPORT
  // ==========================================

  const loadSoftwareReport = useCallback(async () => {
    if (!authToken) {
      setReportLoading(false)
      return
    }

    setReportLoading(true)
    setError('')

    try {
      const params = new URLSearchParams()

      if (search.trim()) params.set('search', search.trim())
      if (statusFilter !== 'all') params.set('status', statusFilter)
      if (fromDate) params.set('from', fromDate)
      if (toDate) params.set('to', toDate)

      const query = params.toString()

      const response = await fetch(
        `${API_URL}/api/reports/software-deployments${query ? `?${query}` : ''}`,
        {
          headers: getHeaders(),
          cache: 'no-store',
        }
      )

      if (response.status === 401) {
        onLogout?.()
        throw new Error('Session expired. Please login again.')
      }

      if (!response.ok) {
        const result = await response.json().catch(() => ({}))

        throw new Error(
          result.message || 'Unable to load Software Deployment Report.'
        )
      }

      const result = await response.json()

      if (!result.success) {
        throw new Error(
          result.message || 'Software report request failed.'
        )
      }

      setSoftwareData(
        Array.isArray(result.data) ? result.data : []
      )

      setSoftwareSummary(result.summary || EMPTY_SOFTWARE_SUMMARY)
    } catch (err) {
      console.error('CPCM Software Report Error:', err)

      setError(err.message || 'Unable to load Software Deployment Report.')
    } finally {
      setReportLoading(false)
    }
  }, [
    authToken,
    getHeaders,
    search,
    statusFilter,
    fromDate,
    toDate,
    onLogout,
  ])

  // ==========================================
  // LOAD FILE SHARING REPORT
  // Main PC -> Lab PCs
  // ==========================================

  const loadFileSharingReport = useCallback(async () => {
    if (!authToken) {
      setReportLoading(false)
      return
    }

    setReportLoading(true)
    setError('')

    try {
      const response = await fetch(
        `${API_URL}/api/file-distribution/history`,
        {
          headers: getHeaders(),
          cache: 'no-store',
        }
      )

      if (response.status === 401) {
        onLogout?.()
        throw new Error('Session expired. Please login again.')
      }

      if (!response.ok) {
        const result = await response.json().catch(() => ({}))

        throw new Error(
          result.message || 'Unable to load File Sharing Report.'
        )
      }

      const result = await response.json()

      if (!result.success) {
        throw new Error(
          result.message || 'File Sharing Report request failed.'
        )
      }

      setSharingData(
        Array.isArray(result.transfers)
          ? result.transfers
          : []
      )
    } catch (err) {
      console.error('CPCM File Sharing Report Error:', err)

      setError(err.message || 'Unable to load File Sharing Report.')
    } finally {
      setReportLoading(false)
    }
  }, [authToken, getHeaders, onLogout])

  // ==========================================
  // LOAD FILE RECEIVING REPORT
  // Lab PCs -> Main PC
  // ==========================================

  const loadFileReceivingReport = useCallback(() => {
    setReportLoading(true)
    setError('')

    try {
      const storedHistory = localStorage.getItem(
        RECEIVED_HISTORY_KEY
      )

      const parsedHistory = storedHistory
        ? JSON.parse(storedHistory)
        : []

      setReceivingData(
        Array.isArray(parsedHistory) ? parsedHistory : []
      )
    } catch (err) {
      console.error('CPCM File Receiving History Error:', err)

      setReceivingData([])

      setError(
        'Unable to read File Receiving history from this browser.'
      )
    } finally {
      setReportLoading(false)
    }
  }, [])

  // ==========================================
  // LOAD ACTIVE REPORT
  // ==========================================

  useEffect(() => {
    if (activeReport === 'pcs') {
      loadPCReport()
    } else if (activeReport === 'software') {
      loadSoftwareReport()
    } else if (activeReport === 'sharing') {
      loadFileSharingReport()
    } else if (activeReport === 'receiving') {
      loadFileReceivingReport()
    }
  }, [
    activeReport,
    loadPCReport,
    loadSoftwareReport,
    loadFileSharingReport,
    loadFileReceivingReport,
  ])

  // ==========================================
  // TABLE OPTIONS
  // ==========================================

  const tableOptions = useMemo(() => {
    const values = reportData
      .map((pc) => pc.assigned_table)
      .filter(Boolean)

    return [...new Set(values)].sort()
  }, [reportData])

  // ==========================================
  // REPORT COLUMNS
  // ==========================================

  const pcColumns = [
    { key: 'id', label: 'Database ID' },
    { key: 'display_id', label: 'PC ID' },
    { key: 'pc_name', label: 'PC Name' },
    { key: 'ip_address', label: 'IP Address' },
    { key: 'assigned_table', label: 'Assigned Table' },
    { key: 'position_slot', label: 'Position Slot' },
    { key: 'os', label: 'Operating System' },
    { key: 'status', label: 'Status' },
    { key: 'last_seen', label: 'Last Seen' },
  ]

  const softwareColumns = [
    { key: 'target_id', label: 'Target ID' },
    { key: 'request_id', label: 'Request ID' },
    { key: 'software_name', label: 'Software Name' },
    { key: 'version', label: 'Version' },
    { key: 'pc_id', label: 'PC ID' },
    { key: 'pc_name', label: 'PC Name' },
    { key: 'status', label: 'Installation Status' },
    { key: 'message', label: 'Message' },
    { key: 'requested_by', label: 'Requested By' },
    { key: 'requested_at', label: 'Requested At' },
    { key: 'started_at', label: 'Started At' },
    { key: 'completed_at', label: 'Completed At' },
  ]

  // Message column removed from File Sharing Report.
  const sharingColumns = [
    { key: 'id', label: 'Transfer ID' },
    { key: 'original_filename', label: 'File Name' },
    { key: 'file_size', label: 'File Size (Bytes)' },
    { key: 'pc_id', label: 'Destination PC ID' },
    { key: 'pc_name', label: 'Destination PC Name' },
    { key: 'ip_address', label: 'IP Address' },
    { key: 'status', label: 'Transfer Status' },
    { key: 'created_at', label: 'Sent Date' },
    { key: 'completed_at', label: 'Completed Date' },
  ]

  const receivingColumns = [
    { key: 'file_name', label: 'File Name' },
    { key: 'file_path', label: 'File Path' },
    { key: 'size', label: 'File Size (Bytes)' },
    { key: 'pc_id', label: 'Source PC ID' },
    { key: 'pc_name', label: 'Source PC Name' },
    { key: 'status', label: 'Receiving Status' },
    { key: 'received_at', label: 'Received Date' },
  ]

  // ==========================================
  // ACTIVE REPORT DATA
  // ==========================================

  const reportConfig = {
    pcs: {
      title: 'PC Management Report',
      prefix: 'CPCM_PC_Report',
      columns: pcColumns,
      data: reportData,
      icon: Monitor,
      description: 'Computer details and current connection status.',
    },

    software: {
      title: 'Software Deployment Report',
      prefix: 'CPCM_Software_Deployment_Report',
      columns: softwareColumns,
      data: softwareData,
      icon: Package,
      description: 'Software installation requests and PC-wise deployment status.',
    },

    sharing: {
      title: 'File Sharing Report',
      prefix: 'CPCM_File_Sharing_Report',
      columns: sharingColumns,
      data: sharingData,
      icon: Send,
      description: 'Files sent from the Main PC to laboratory computers.',
    },

    receiving: {
      title: 'File Receiving Report',
      prefix: 'CPCM_File_Receiving_Report',
      columns: receivingColumns,
      data: receivingData,
      icon: Inbox,
      description: 'Files received from laboratory computers to the Main PC.',
    },
  }

  const config = reportConfig[activeReport]
  const reportTitle = config.title
  const filePrefix = config.prefix
  const currentColumns = config.columns

  // ==========================================
  // FILE REPORT FILTERING
  // ==========================================

  const currentData = useMemo(() => {
    let data = config.data || []

    if (activeReport === 'sharing' || activeReport === 'receiving') {
      const keyword = search.trim().toLowerCase()

      if (keyword) {
        data = data.filter((item) => {
          const searchableValues = [
            item.original_filename,
            item.file_name,
            item.file_path,
            item.pc_name,
            item.pc_id,
            item.ip_address,
            item.status,
          ]

          return searchableValues.some((value) =>
            String(value ?? '').toLowerCase().includes(keyword)
          )
        })
      }

      if (statusFilter !== 'all') {
        data = data.filter(
          (item) => normalizeStatus(item.status) === statusFilter
        )
      }

      if (fromDate || toDate) {
        data = data.filter((item) => {
          const dateValue = activeReport === 'sharing'
            ? item.created_at
            : item.received_at

          if (!dateValue) return false

          const date = new Date(dateValue)

          if (Number.isNaN(date.getTime())) return false

          const dateOnly = date.toISOString().slice(0, 10)

          if (fromDate && dateOnly < fromDate) return false
          if (toDate && dateOnly > toDate) return false

          return true
        })
      }
    }

    return data
  }, [
    config.data,
    activeReport,
    search,
    statusFilter,
    fromDate,
    toDate,
  ])

  // ==========================================
  // CURRENT SUMMARY
  // ==========================================

  const currentSummary = useMemo(() => {
    if (activeReport === 'pcs') return summary
    if (activeReport === 'software') return softwareSummary

    return getFileSummary(currentData)
  }, [
    activeReport,
    summary,
    softwareSummary,
    currentData,
  ])

  // ==========================================
  // SUMMARY CARDS
  // ==========================================

  const pcSummaryCards = [
    {
      label: 'Total PCs',
      value: summary.total,
      icon: Monitor,
      color: 'text-blue-600',
      background: 'bg-blue-50',
      description: 'Registered computers',
    },
    {
      label: 'Online PCs',
      value: summary.online,
      icon: MonitorCheck,
      color: 'text-emerald-600',
      background: 'bg-emerald-50',
      description: 'Currently online',
    },
    {
      label: 'Offline PCs',
      value: summary.offline,
      icon: MonitorX,
      color: 'text-rose-600',
      background: 'bg-rose-50',
      description: 'Currently offline',
    },
    {
      label: 'Other Status',
      value: summary.other,
      icon: Server,
      color: 'text-amber-600',
      background: 'bg-amber-50',
      description: 'Unknown or other',
    },
  ]

  const softwareSummaryCards = [
    {
      label: 'Total Deployments',
      value: softwareSummary.total,
      icon: Package,
      color: 'text-blue-600',
      background: 'bg-blue-50',
      description: 'Total installation targets',
    },
    {
      label: 'Successful',
      value: softwareSummary.success,
      icon: CheckCircle2,
      color: 'text-emerald-600',
      background: 'bg-emerald-50',
      description: 'Successfully installed',
    },
    {
      label: 'Failed',
      value: softwareSummary.failed,
      icon: XCircle,
      color: 'text-rose-600',
      background: 'bg-rose-50',
      description: 'Installation failed',
    },
    {
      label: 'Pending',
      value: softwareSummary.pending,
      icon: Clock3,
      color: 'text-amber-600',
      background: 'bg-amber-50',
      description: 'Waiting or in progress',
    },
  ]

  const fileSummaryCards = [
    {
      label: 'Total Records',
      value: currentSummary.total,
      icon: File,
      color: 'text-blue-600',
      background: 'bg-blue-50',
      description: 'Total file records',
    },
    {
      label: 'Successful',
      value: currentSummary.success,
      icon: CheckCircle2,
      color: 'text-emerald-600',
      background: 'bg-emerald-50',
      description: 'Completed operations',
    },
    {
      label: 'Failed',
      value: currentSummary.failed,
      icon: XCircle,
      color: 'text-rose-600',
      background: 'bg-rose-50',
      description: 'Failed operations',
    },
    {
      label: 'Pending',
      value: currentSummary.pending,
      icon: Clock3,
      color: 'text-amber-600',
      background: 'bg-amber-50',
      description: 'Pending operations',
    },
  ]

  const currentSummaryCards = activeReport === 'pcs'
    ? pcSummaryCards
    : activeReport === 'software'
      ? softwareSummaryCards
      : fileSummaryCards

  // ==========================================
  // STATUS BADGES
  // ==========================================

  const StatusBadge = ({ status }) => {
    const value = normalizeStatus(status)

    const styles = {
      online: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      offline: 'bg-rose-50 text-rose-700 border-rose-200',
      unknown: 'bg-amber-50 text-amber-700 border-amber-200',
    }

    const icons = {
      online: Wifi,
      offline: WifiOff,
      unknown: Server,
    }

    const Icon = icons[value] || Server

    return (
      <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${styles[value] || styles.unknown}`}>
        <Icon size={12} />
        {value.charAt(0).toUpperCase() + value.slice(1)}
      </span>
    )
  }

  const OperationStatusBadge = ({ status }) => {
    const value = normalizeStatus(status)

    let style = 'bg-amber-50 text-amber-700 border-amber-200'
    let Icon = Clock3

    if (
      ['success', 'completed', 'installed', 'received', 'sent'].includes(value)
    ) {
      style = 'bg-emerald-50 text-emerald-700 border-emerald-200'
      Icon = CheckCircle2
    } else if (['failed', 'error'].includes(value)) {
      style = 'bg-rose-50 text-rose-700 border-rose-200'
      Icon = XCircle
    } else if (
      ['installing', 'running', 'processing', 'in_progress'].includes(value)
    ) {
      style = 'bg-blue-50 text-blue-700 border-blue-200'
      Icon = RefreshCw
    }

    return (
      <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${style}`}>
        <Icon size={12} />
        {value.charAt(0).toUpperCase() + value.slice(1).replaceAll('_', ' ')}
      </span>
    )
  }

  // ==========================================
  // EXPORT DATA FORMATTING
  // ==========================================

  const getExportValue = (row, column) => {
    const value = row[column.key]

    if (value === null || value === undefined || value === '') {
      return ''
    }

    if (
      [
        'last_seen',
        'requested_at',
        'started_at',
        'completed_at',
        'created_at',
        'received_at',
      ].includes(column.key)
    ) {
      return formatDate(value)
    }

    if (['file_size', 'size'].includes(column.key)) {
      return formatFileSize(value)
    }

    return value
  }

  // ==========================================
  // EXPORT EXCEL
  // ==========================================

  const exportExcel = () => {
    if (!currentData.length) return

    try {
      setExportLoading(true)

      const details = currentData.map((row) => {
        const formattedRow = {}

        currentColumns.forEach((column) => {
          formattedRow[column.label] = getExportValue(row, column)
        })

        return formattedRow
      })

      const summaryRows = [
        { Metric: 'Report Name', Value: reportTitle },
        { Metric: 'Generated Date', Value: new Date().toLocaleString() },
        { Metric: 'Total Records', Value: currentData.length },

        ...Object.entries(currentSummary).map(([key, value]) => ({
          Metric: key.charAt(0).toUpperCase() + key.slice(1),
          Value: value ?? 0,
        })),

        { Metric: 'Search Filter', Value: search || 'All' },
        { Metric: 'Status Filter', Value: statusFilter },

        ...(activeReport === 'pcs'
          ? [{ Metric: 'Table Filter', Value: tableFilter }]
          : [
              { Metric: 'From Date', Value: fromDate || 'All' },
              { Metric: 'To Date', Value: toDate || 'All' },
            ]),
      ]

      const workbook = XLSX.utils.book_new()

      const summarySheet = XLSX.utils.json_to_sheet(summaryRows)
      const detailsSheet = XLSX.utils.json_to_sheet(details)

      summarySheet['!cols'] = [
        { wch: 24 },
        { wch: 32 },
      ]

      detailsSheet['!cols'] = currentColumns.map((column) => ({
        wch: Math.max(column.label.length + 4, 18),
      }))

      if (details.length) {
        detailsSheet['!autofilter'] = {
          ref: XLSX.utils.encode_range({
            s: { r: 0, c: 0 },
            e: {
              r: details.length,
              c: currentColumns.length - 1,
            },
          }),
        }
      }

      XLSX.utils.book_append_sheet(workbook, summarySheet, 'Summary')
      XLSX.utils.book_append_sheet(workbook, detailsSheet, 'Report Details')

      XLSX.writeFile(
        workbook,
        `${filePrefix}_${today()}.xlsx`
      )
    } catch (err) {
      console.error('Excel Export Error:', err)
      setError('Unable to export Excel report.')
    } finally {
      setExportLoading(false)
    }
  }

  // ==========================================
  // EXPORT PDF
  // ==========================================

  const exportPDF = () => {
    if (!currentData.length) return

    try {
      setExportLoading(true)

      const doc = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
      })

      const pageWidth = doc.internal.pageSize.getWidth()

      doc.setFillColor(15, 35, 70)
      doc.rect(0, 0, pageWidth, 38, 'F')

      doc.setTextColor(255, 255, 255)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(19)
      doc.text('CPCM', 14, 15)

      doc.setFontSize(11)
      doc.setFont('helvetica', 'normal')
      doc.text('Centralized PC Management System', 14, 23)

      doc.setFontSize(15)
      doc.setFont('helvetica', 'bold')
      doc.text(reportTitle, 14, 32)

      doc.setTextColor(60, 70, 85)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9)

      doc.text(
        `Generated: ${new Date().toLocaleString()}`,
        14,
        46
      )

      doc.text(
        `Total Records: ${currentData.length}`,
        pageWidth - 14,
        46,
        { align: 'right' }
      )

      const summaryY = 56

      doc.setFont('helvetica', 'bold')
      doc.setFontSize(11)
      doc.setTextColor(25, 45, 75)
      doc.text('Report Summary', 14, summaryY)

      const summaryEntries = Object.entries(currentSummary)
      const cardGap = 5

      const cardWidth = (
        pageWidth - 28 - cardGap * (summaryEntries.length - 1)
      ) / summaryEntries.length

      summaryEntries.forEach(([key, value], index) => {
        const x = 14 + index * (cardWidth + cardGap)
        const y = summaryY + 5

        doc.setFillColor(242, 246, 252)
        doc.roundedRect(x, y, cardWidth, 18, 2, 2, 'F')

        doc.setFont('helvetica', 'normal')
        doc.setFontSize(8)
        doc.setTextColor(90, 100, 115)

        doc.text(
          key.charAt(0).toUpperCase() + key.slice(1),
          x + 4,
          y + 6
        )

        doc.setFont('helvetica', 'bold')
        doc.setFontSize(13)
        doc.setTextColor(25, 45, 75)
        doc.text(String(value ?? 0), x + 4, y + 14)
      })

      const filterY = summaryY + 31

      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8)
      doc.setTextColor(90, 100, 115)

      const filterText = activeReport === 'pcs'
        ? `Search: ${search || 'All'} | Status: ${statusFilter} | Table: ${tableFilter}`
        : `Search: ${search || 'All'} | Status: ${statusFilter} | From: ${fromDate || 'All'} | To: ${toDate || 'All'}`

      doc.text(filterText, 14, filterY)

      const tableHead = [
        currentColumns.map((column) => column.label),
      ]

      const tableBody = currentData.map((row) =>
        currentColumns.map((column) => {
          const value = getExportValue(row, column)
          return value === '' ? 'N/A' : String(value)
        })
      )

      autoTable(doc, {
        head: tableHead,
        body: tableBody,
        startY: filterY + 7,
        theme: 'grid',

        margin: {
          left: 14,
          right: 14,
          bottom: 17,
        },

        styles: {
          font: 'helvetica',
          fontSize: 7,
          cellPadding: 2.5,
          overflow: 'linebreak',
          textColor: [55, 65, 80],
          lineColor: [225, 230, 238],
          lineWidth: 0.15,
        },

        headStyles: {
          fillColor: [37, 99, 235],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 7,
        },

        alternateRowStyles: {
          fillColor: [245, 248, 252],
        },

        didDrawPage: () => {
          const pageHeight = doc.internal.pageSize.getHeight()
          const pageNumber = doc.internal.getCurrentPageInfo().pageNumber
          const totalPages = doc.internal.getNumberOfPages()

          doc.setFontSize(8)
          doc.setTextColor(120, 130, 145)

          doc.text(
            'CPCM - Centralized PC Management System',
            14,
            pageHeight - 8
          )

          doc.text(
            `Page ${pageNumber} of ${totalPages}`,
            pageWidth - 14,
            pageHeight - 8,
            { align: 'right' }
          )
        },
      })

      doc.save(`${filePrefix}_${today()}.pdf`)
    } catch (err) {
      console.error('PDF Export Error:', err)
      setError('Unable to export PDF report.')
    } finally {
      setExportLoading(false)
    }
  }

  // ==========================================
  // REPORT REFRESH
  // ==========================================

  const handleRefresh = () => {
    if (activeReport === 'pcs') {
      loadPCReport()
      onRefresh?.()
    } else if (activeReport === 'software') {
      loadSoftwareReport()
    } else if (activeReport === 'sharing') {
      loadFileSharingReport()
    } else {
      loadFileReceivingReport()
    }
  }

  // ==========================================
  // CHANGE REPORT
  // ==========================================

  const changeReport = (report) => {
    setActiveReport(report)
    setSearch('')
    setStatusFilter('all')
    setTableFilter('all')
    setFromDate('')
    setToDate('')
    setError('')
  }

  // ==========================================
  // TABLE CELL
  // ==========================================

  const renderCell = (row, column) => {
    const value = row[column.key]

    if (column.key === 'status') {
      if (activeReport === 'pcs') {
        return <StatusBadge status={value} />
      }

      return <OperationStatusBadge status={value} />
    }

    if (
      [
        'last_seen',
        'requested_at',
        'started_at',
        'completed_at',
        'created_at',
        'received_at',
      ].includes(column.key)
    ) {
      return (
        <span className="whitespace-nowrap text-xs text-slate-500">
          {formatDate(value)}
        </span>
      )
    }

    if (['file_size', 'size'].includes(column.key)) {
      return (
        <span className="whitespace-nowrap text-xs font-medium text-slate-600">
          {formatFileSize(value)}
        </span>
      )
    }

    if (
      ['pc_id', 'display_id', 'target_id', 'id'].includes(column.key)
    ) {
      return (
        <span className="font-mono text-xs text-slate-600">
          {value ?? 'N/A'}
        </span>
      )
    }

    return (
      <span
        title={String(value ?? '')}
        className="block max-w-[240px] truncate text-xs text-slate-600"
      >
        {value ?? 'N/A'}
      </span>
    )
  }

  // ==========================================
  // MAIN UI
  // ==========================================

  const ReportIcon = config.icon

  return (
    <div className="space-y-6">

      {/* PAGE HEADER */}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white shadow-lg shadow-blue-600/20">
            <ChartNoAxesCombined size={23} />
          </div>

          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Reports & Analytics
            </h1>

            <p className="mt-0.5 text-sm text-slate-500">
              View and analyze centralized PC management data.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">

          <button
            type="button"
            onClick={handleRefresh}
            disabled={reportLoading || refreshing}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-blue-300 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={reportLoading || refreshing ? 'animate-spin' : ''}
            />
            Refresh
          </button>

          <button
            type="button"
            onClick={exportExcel}
            disabled={reportLoading || exportLoading || !currentData.length}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-700 shadow-sm transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FileSpreadsheet size={16} />
            {exportLoading ? 'Exporting...' : 'Export Excel'}
          </button>

          <button
            type="button"
            onClick={exportPDF}
            disabled={reportLoading || exportLoading || !currentData.length}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-600/20 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FileText size={16} />
            Export PDF
          </button>

        </div>
      </div>

      {/* ERROR */}

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <span>{error}</span>

          <button
            type="button"
            onClick={() => setError('')}
            aria-label="Dismiss error"
          >
            <X size={17} />
          </button>
        </div>
      )}

      {/* REPORT TABS */}

      <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">

        <button
          type="button"
          onClick={() => changeReport('pcs')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            activeReport === 'pcs'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Monitor size={17} />
          PC Management Report
        </button>

        <button
          type="button"
          onClick={() => changeReport('software')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            activeReport === 'software'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Package size={17} />
          Software Deployment Report
        </button>

        <button
          type="button"
          onClick={() => changeReport('sharing')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            activeReport === 'sharing'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Send size={17} />
          File Sharing Report
        </button>

        <button
          type="button"
          onClick={() => changeReport('receiving')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            activeReport === 'receiving'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Inbox size={17} />
          File Receiving Report
        </button>

      </div>

      {/* SUMMARY CARDS */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        {currentSummaryCards.map((card) => {
          const Icon = card.icon

          return (
            <div
              key={card.label}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="flex items-start justify-between">

                <div>
                  <p className="text-sm font-medium text-slate-500">
                    {card.label}
                  </p>

                  <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                    {card.value}
                  </p>

                  <p className="mt-1 text-xs text-slate-400">
                    {card.description}
                  </p>
                </div>

                <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${card.background} ${card.color}`}>
                  <Icon size={22} />
                </div>

              </div>
            </div>
          )
        })}

      </div>

      {/* REPORT SECTION */}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

        {/* SECTION HEADER */}

        <div className="flex flex-col gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between">

          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <ReportIcon size={19} className="text-blue-600" />
              {reportTitle}
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              {config.description}
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <CalendarDays size={15} />
            Generated: {new Date().toLocaleDateString()}
          </div>

        </div>

        {/* FILTERS */}

        <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/70 p-4">

          <div className="flex flex-col gap-3 lg:flex-row">

            <div className="relative min-w-0 flex-1">

              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={
                  activeReport === 'pcs'
                    ? 'Search PC name, IP address, OS...'
                    : activeReport === 'software'
                      ? 'Search software name, version, PC name or ID...'
                      : 'Search file name, PC name, PC ID...'
                }
                className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
              />

            </div>

            <div className="relative">

              <Filter
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="h-10 min-w-[145px] appearance-none rounded-xl border border-slate-200 bg-white pl-9 pr-8 text-sm text-slate-700 outline-none focus:border-blue-400"
              >
                <option value="all">All Status</option>

                {activeReport === 'pcs' ? (
                  <>
                    <option value="online">Online</option>
                    <option value="offline">Offline</option>
                    <option value="unknown">Unknown</option>
                  </>
                ) : (
                  <>
                    <option value="success">Success</option>
                    <option value="completed">Completed</option>
                    <option value="installed">Installed</option>
                    <option value="received">Received</option>
                    <option value="sent">Sent</option>
                    <option value="failed">Failed</option>
                    <option value="error">Error</option>
                    <option value="pending">Pending</option>
                    <option value="installing">Installing</option>
                  </>
                )}

              </select>
            </div>

            {activeReport === 'pcs' && (
              <select
                value={tableFilter}
                onChange={(event) => setTableFilter(event.target.value)}
                className="h-10 min-w-[145px] rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-400"
              >
                <option value="all">All Tables</option>

                {tableOptions.map((table) => (
                  <option key={table} value={table}>
                    {table}
                  </option>
                ))}
              </select>
            )}

          </div>

          {/* DATE FILTER */}

          {(activeReport === 'software' ||
            activeReport === 'sharing' ||
            activeReport === 'receiving') && (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">

              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                <CalendarDays size={15} />

                {activeReport === 'software'
                  ? 'Requested Date'
                  : activeReport === 'sharing'
                    ? 'Sent Date'
                    : 'Received Date'}
              </div>

              <div className="flex flex-wrap gap-2">

                <input
                  type="date"
                  value={fromDate}
                  onChange={(event) => setFromDate(event.target.value)}
                  className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-400"
                  aria-label="From date"
                />

                <input
                  type="date"
                  value={toDate}
                  min={fromDate || undefined}
                  onChange={(event) => setToDate(event.target.value)}
                  className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-400"
                  aria-label="To date"
                />

                {(fromDate || toDate) && (
                  <button
                    type="button"
                    onClick={() => {
                      setFromDate('')
                      setToDate('')
                    }}
                    className="inline-flex h-10 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    <X size={14} />
                    Clear Dates
                  </button>
                )}

              </div>
            </div>
          )}

        </div>

        {/* REPORT TABLE */}

        <div className="overflow-x-auto">

          <table className="w-full min-w-[1000px] text-left">

            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/80">

                {currentColumns.map((column) => (
                  <th
                    key={column.key}
                    className="whitespace-nowrap px-4 py-3.5 text-xs font-bold uppercase tracking-wider text-slate-500"
                  >
                    {column.label}
                  </th>
                ))}

              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">

              {reportLoading ? (
                <tr>
                  <td
                    colSpan={currentColumns.length}
                    className="px-5 py-12 text-center"
                  >
                    <div className="flex flex-col items-center gap-3 text-slate-500">
                      <RefreshCw
                        size={22}
                        className="animate-spin text-blue-600"
                      />

                      <span className="text-sm">
                        Loading {reportTitle}...
                      </span>
                    </div>
                  </td>
                </tr>
              ) : currentData.length === 0 ? (
                <tr>
                  <td
                    colSpan={currentColumns.length}
                    className="px-5 py-14 text-center"
                  >
                    <div className="flex flex-col items-center gap-2">
                      <ReportIcon size={32} className="text-slate-300" />

                      <p className="text-sm font-semibold text-slate-700">
                        No records found
                      </p>

                      <p className="text-xs text-slate-400">
                        Try changing your search or filters.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                currentData.map((row, index) => (
                  <tr
                    key={
                      row.id ??
                      row.target_id ??
                      `${activeReport}-${index}`
                    }
                    className="transition-colors hover:bg-blue-50/40"
                  >
                    {currentColumns.map((column) => (
                      <td
                        key={column.key}
                        className="px-4 py-4"
                      >
                        {renderCell(row, column)}
                      </td>
                    ))}
                  </tr>
                ))
              )}

            </tbody>
          </table>
        </div>

        {/* TABLE FOOTER */}

        <div className="flex flex-col gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">

          <p className="text-xs text-slate-500">
            Showing{' '}
            <span className="font-semibold text-slate-800">
              {currentData.length}
            </span>{' '}

            {activeReport === 'pcs'
              ? 'PC records'
              : activeReport === 'software'
                ? 'deployment records'
                : 'file records'}
          </p>

          <p className="text-xs text-slate-400">
            CPCM · Centralized PC Management System
          </p>

        </div>

      </div>

      {/* FILE RECEIVING HISTORY NOTE */}

      {activeReport === 'receiving' && (
        <div className="flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50/60 p-4">

          <HardDrive
            size={18}
            className="mt-0.5 shrink-0 text-blue-600"
          />

          <div>
            <p className="text-sm font-semibold text-slate-800">
              File Receiving History
            </p>

            <p className="mt-1 text-xs leading-5 text-slate-600">
              This report reads the receiving history saved by the File
              Distribution page in this browser. Only records saved in
              the receiving history are displayed here.
            </p>
          </div>

        </div>
      )}

    </div>
  )
}

export default Reports
