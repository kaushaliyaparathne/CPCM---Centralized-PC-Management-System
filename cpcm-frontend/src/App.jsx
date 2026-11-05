
import { useCallback, useEffect, useState } from 'react'

import Topbar from './components/Topbar'
import Footer from './components/Footer'
import Sidebar from './components/Sidebar'

import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import PCManagement from './pages/PCManagement'
import PowerManagement from './pages/PowerManagement'
import SoftwareDeployment from './pages/SoftwareDeployment'
import FileDistribution from './pages/FileDistribution'
import LocationManagement from './pages/LocationManagement'
import ActivityLogs from './pages/ActivityLogs'
import SettingsPage from './pages/SettingsPage'

// Backend API configuration
const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '')

const PC_API_URL = `${API_URL}/api/pcs`

// Page titles
const pageTitles = {
  dashboard: 'Dashboard',
  management: 'PC Management',
  shutdown: 'Power Management',
  software: 'Software Deployment',
  files: 'File Distribution',
  locations: 'Location Management',
  logs: 'Activity Logs',
  settings: 'Settings',
}

// Mobile navigation
const mobileMenuItems = [
  { id: 'dashboard', icon: '▦', label: 'Dashboard' },
  { id: 'management', icon: '▣', label: 'PC Management' },
  { id: 'shutdown', icon: '⏻', label: 'Power' },
  { id: 'software', icon: '⇩', label: 'Software' },
  { id: 'files', icon: '▤', label: 'Files' },
  { id: 'locations', icon: '⌖', label: 'Locations' },
  { id: 'logs', icon: '☷', label: 'Activity Logs' },
  { id: 'settings', icon: '⚙', label: 'Settings' },
]

// Handle different backend response formats
function getPCArray(data) {
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.pcs)) return data.pcs
  if (Array.isArray(data?.data)) return data.data

  throw new Error('The backend returned an unexpected PC list.')
}

function App() {
  // Authentication
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [authToken, setAuthToken] = useState('')

  // PC data
  const [pcs, setPcs] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [refreshError, setRefreshError] = useState('')

  // Navigation
  const [activePage, setActivePage] = useState('dashboard')

  // Login
  const handleLogin = useCallback((user) => {
    if (!user?.token) {
      console.error('Login failed: authentication token is missing.')
      return
    }

    setAuthToken(user.token)
    setPcs([])
    setRefreshError('')
    setLoading(true)
    setIsAuthenticated(true)
    setActivePage('dashboard')
  }, [])

  // Logout
  const handleLogout = useCallback(() => {
    setIsAuthenticated(false)
    setAuthToken('')
    setPcs([])
    setRefreshError('')
    setActivePage('dashboard')
    setLoading(true)
    setRefreshing(false)
  }, [])

  // Load PCs from the backend
  const loadPCs = useCallback(async () => {
    if (!authToken || !isAuthenticated) {
      return false
    }

    setRefreshing(true)
    setRefreshError('')

    try {
      const response = await fetch(PC_API_URL, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        cache: 'no-store',
      })

      // Keep the current page open if authorization fails.
      if (response.status === 401 || response.status === 403) {
        throw new Error(
          'Session authorization failed. Please check your login token.'
        )
      }

      if (!response.ok) {
        throw new Error(
          `Failed to load PCs. HTTP status: ${response.status}`
        )
      }

      const data = await response.json()
      const pcList = getPCArray(data)

      setPcs(pcList)
      setRefreshError('')
      return true
    } catch (error) {
      console.error('CPCM PC API request failed:', error)
      setRefreshError(error.message || 'Could not refresh PC data.')
      return false
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [authToken, isAuthenticated])

  // Load PC data after successful login
  useEffect(() => {
    if (isAuthenticated && authToken) {
      loadPCs()
    }
  }, [isAuthenticated, authToken, loadPCs])

  // Dashboard statistics
  const onlineCount = pcs.filter(
    (pc) => String(pc.status || '').toLowerCase() === 'online'
  ).length

  const offlineCount = pcs.filter(
    (pc) => String(pc.status || '').toLowerCase() === 'offline'
  ).length

  const locationCount = new Set(
    pcs
      .map((pc) => String(pc.location || '').trim())
      .filter(Boolean)
  ).size

  // Navigation
  const handleNavigate = useCallback((page) => {
    if (Object.prototype.hasOwnProperty.call(pageTitles, page)) {
      setActivePage(page)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }, [])

  const handleViewPCs = useCallback(() => {
    handleNavigate('management')
  }, [handleNavigate])

  // Render selected page
  const renderPage = () => {
    switch (activePage) {
      case 'management':
        return (
          <PCManagement
            pcs={pcs}
            loading={loading}
            refreshing={refreshing}
            onRefresh={loadPCs}
          />
        )

      case 'shutdown':
        return (
          <PowerManagement
            pcs={pcs}
            authToken={authToken}
          />
        )

      case 'software':
        return (
          <SoftwareDeployment
            pcs={pcs}
            loading={loading}
            onRefresh={loadPCs}
            authToken={authToken}
          />
        )

      case 'files':
        return (
          <FileDistribution
            pcs={pcs}
            authToken={authToken}
          />
        )

      case 'locations':
        return (
          <LocationManagement
            pcs={pcs}
            loading={loading}
            onRefresh={loadPCs}
          />
        )

      case 'logs':
        return (
          <ActivityLogs
            pcs={pcs}
            loading={loading}
            onRefresh={loadPCs}
          />
        )

      case 'settings':
        return (
          <SettingsPage
            onRefresh={loadPCs}
            authToken={authToken}
          />
        )

      case 'dashboard':
      default:
        return (
          <Dashboard
            pcs={pcs}
            onlineCount={onlineCount}
            offlineCount={offlineCount}
            locationCount={locationCount}
            onViewPCs={handleViewPCs}
          />
        )
    }
  }

  // Display login before authentication
  if (!isAuthenticated || !authToken) {
    return <Login onLogin={handleLogin} />
  }

  return (
    <div className="min-h-screen bg-cpcm-background text-slate-800">

      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 lg:block">
        <Sidebar
          activePage={activePage}
          onNavigate={handleNavigate}
        />
      </aside>

      {/* Main Content */}
      <main className="flex min-h-screen min-w-0 flex-col pb-20 lg:ml-64 lg:pb-0">

        {/* Topbar */}
        <Topbar
          title={pageTitles[activePage] || 'Dashboard'}
          onLogout={handleLogout}
          onRefresh={loadPCs}
        />

        {/* Page Content */}
        <div className="w-full flex-1 p-4 sm:p-6 lg:p-8">

          {loading && (
            <div
              className="mb-5 flex items-center gap-3 rounded-xl border border-cpcm-border bg-white p-4 text-sm text-cpcm-muted"
              role="status"
            >
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
              Loading PC details...
            </div>
          )}

          {refreshError && (
            <div
              className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
              role="alert"
            >
              {refreshError}
            </div>
          )}

          {renderPage()}
        </div>

        {/* Footer */}
        <Footer />
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        className="fixed inset-x-0 bottom-0 z-50 flex gap-1 overflow-x-auto border-t border-white/10 bg-[#0B1220] p-2 lg:hidden"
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
              className={`flex min-w-[68px] flex-1 flex-col items-center justify-center gap-1 rounded-lg px-2 py-2 text-center text-[10px] font-medium transition ${
                isActive
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:bg-white/10 hover:text-white'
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
