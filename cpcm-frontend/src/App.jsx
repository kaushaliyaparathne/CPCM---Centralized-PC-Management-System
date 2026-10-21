
import { useCallback, useEffect, useState } from 'react'

import Topbar from './components/Topbar'
import Footer from './components/Footer'
import Sidebar from './components/Sidebar'

import Dashboard from './pages/Dashboard'
import PCManagement from './pages/PCManagement'
import StatusMonitoring from './pages/StatusMonitoring'
import RemoteShutdown from './pages/RemoteShutdown'
import SoftwareInstallation from './pages/SoftwareInstallation'
import FileSharing from './pages/FileSharing'

const API_URL = 'http://localhost:5000/api/pcs'

const pageTitles = {
  dashboard: 'Dashboard',
  management: 'PC Management',
  monitoring: 'Status Monitoring',
  shutdown: 'Remote Shutdown',
  software: 'Software Installation',
  files: 'File Sharing',
}

const mobileMenuItems = [
  { id: 'dashboard', icon: '▦', label: 'Dashboard' },
  { id: 'management', icon: '▣', label: 'PCs' },
  { id: 'monitoring', icon: '◉', label: 'Status' },
  { id: 'shutdown', icon: '⏻', label: 'Shutdown' },
  { id: 'software', icon: '⇩', label: 'Software' },
  { id: 'files', icon: '▤', label: 'Files' },
]

function App() {
  const [pcs, setPcs] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [activePage, setActivePage] = useState('dashboard')

  // Load PC records from the backend
  const loadPCs = useCallback(async () => {
    setRefreshing(true)

    try {
      setError('')

      const response = await fetch(API_URL)

      if (!response.ok) {
        throw new Error(`Failed to load PCs (${response.status})`)
      }

      const data = await response.json()

      if (!Array.isArray(data)) {
        throw new Error('Backend response is not a PC list.')
      }

      setPcs(data)
    } catch (err) {
      setError(
        err.message === 'Failed to fetch'
          ? 'Cannot connect to backend. Please check the server.'
          : err.message || 'Failed to load PC details.'
      )
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  // Load PCs when the application starts
  useEffect(() => {
    loadPCs()
  }, [loadPCs])

  // Calculate PC statistics
  const onlineCount = pcs.filter(
    (pc) => String(pc.status || '').toLowerCase() === 'online'
  ).length

  const offlineCount = pcs.filter(
    (pc) => String(pc.status || '').toLowerCase() === 'offline'
  ).length

  const unknownCount = pcs.length - onlineCount - offlineCount

  const locationCount = new Set(
    pcs
      .map((pc) => String(pc.location || '').trim())
      .filter(Boolean)
  ).size

  // Navigate between pages
  const handleNavigate = (page) => {
    setActivePage(page)
    setError('')
  }

  // Render the selected page
  const renderPage = () => {
    switch (activePage) {
      case 'management':
        return (
          <PCManagement
            pcs={pcs}
            loading={loading}
            onRefresh={loadPCs}
            onError={setError}
          />
        )

      case 'monitoring':
        return (
          <StatusMonitoring
            pcs={pcs}
            onlineCount={onlineCount}
            offlineCount={offlineCount}
            unknownCount={unknownCount}
          />
        )

      case 'shutdown':
        return <RemoteShutdown pcs={pcs} />

      case 'software':
        return <SoftwareInstallation pcs={pcs} />

      case 'files':
        return <FileSharing pcs={pcs} />

      case 'dashboard':
      default:
        return (
          <Dashboard
            pcs={pcs}
            onlineCount={onlineCount}
            offlineCount={offlineCount}
            locationCount={locationCount}
            onViewPCs={() => handleNavigate('management')}
          />
        )
    }
  }

  return (
    <div className="min-h-screen bg-cpcm-background">
      {/* Fixed Sidebar - Desktop */}
      <div className="fixed inset-y-0 left-0 z-40 hidden w-64 lg:block">
        <Sidebar
          activePage={activePage}
          onNavigate={handleNavigate}
        />
      </div>

      {/* Main Content */}
      <main className="flex min-h-screen min-w-0 flex-col pb-20 lg:ml-64 lg:pb-0">
        {/* Topbar */}
        <Topbar
  title={pageTitles[activePage] || 'Dashboard'}
  onRefresh={loadPCs}
  refreshing={refreshing}
  adminName="Administrator"
/>

        {/* Page Content */}
        <div className="w-full flex-1 p-4 sm:p-6 lg:p-8">
          {/* Loading */}
          {loading && (
            <div
              className="mb-5 flex items-center gap-3 rounded-xl border border-cpcm-border bg-white p-4 text-sm text-cpcm-muted"
              role="status"
            >
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-cpcm-blue border-t-transparent" />
              Loading PC details...
            </div>
          )}

          {/* Error */}
          {error && (
            <div
              className="mb-5 flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between"
              role="alert"
            >
              <p>{error}</p>

              <button
                type="button"
                onClick={loadPCs}
                disabled={refreshing}
                className="shrink-0 self-start rounded-lg bg-red-600 px-4 py-2 font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60 sm:self-auto"
              >
                {refreshing ? 'Retrying...' : 'Try again'}
              </button>
            </div>
          )}

          {/* Selected Page */}
          {renderPage()}
        </div>

        {/* Footer */}
        <Footer />
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        className="fixed inset-x-0 bottom-0 z-50 flex gap-1 overflow-x-auto border-t border-white/10 bg-cpcm-navy p-2 lg:hidden"
        aria-label="Mobile navigation"
      >
        {mobileMenuItems.map((item) => {
          const isActive = activePage === item.id

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-lg px-1 py-2 text-center text-[10px] font-medium transition ${
                isActive
                  ? 'bg-cpcm-blue text-white'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="text-lg" aria-hidden="true">
                {item.icon}
              </span>

              <span className="w-full truncate">
                {item.label}
              </span>
            </button>
          )
        })}
      </nav>
    </div>
  )
}

export default App
