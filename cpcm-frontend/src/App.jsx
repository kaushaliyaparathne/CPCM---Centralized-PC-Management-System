
import { useCallback, useEffect, useState } from 'react'

import { AlertProvider } from './context/AlertContext'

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

// ==================================================
// BACKEND API CONFIGURATION
// ==================================================

const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '')

const PC_API_URL = `${API_URL}/api/pcs`

// ==================================================
// PAGE TITLES
// ==================================================

const pageTitles = {
  dashboard: 'Dashboard',
  management: 'PC Management',
  shutdown: 'Power Management',
  software: 'Software Deployment',
  files: 'File Distribution',
  locations: 'Table Management',
  logs: 'Activity Logs',
  settings: 'Settings',
}

// ==================================================
// MOBILE NAVIGATION
// ==================================================

const mobileMenuItems = [
  { id: 'dashboard', icon: '▦', label: 'Dashboard' },
  { id: 'management', icon: '▣', label: 'PC Management' },
  { id: 'shutdown', icon: '⏻', label: 'Power' },
  { id: 'software', icon: '⇩', label: 'Software' },
  { id: 'files', icon: '▤', label: 'Files' },
  { id: 'locations', icon: '⌖', label: 'Tables' },
  { id: 'logs', icon: '☷', label: 'Activity Logs' },
  { id: 'settings', icon: '⚙', label: 'Settings' },
]

// ==================================================
// HANDLE DIFFERENT BACKEND RESPONSE FORMATS
// ==================================================

function getPCArray(data) {
  if (Array.isArray(data)) return data

  if (Array.isArray(data?.data)) {
    return data.data
  }

  if (Array.isArray(data?.pcs)) {
    return data.pcs
  }

  throw new Error(
    data?.message || 'The backend returned an unexpected PC list.'
  )
}

// ==================================================
// MAIN APP CONTENT
// ==================================================

function AppContent() {
  // ==================================================
  // AUTHENTICATION
  // ==================================================

  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [authToken, setAuthToken] = useState('')

  // ==================================================
  // PC DATA
  // ==================================================

  const [pcs, setPcs] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [refreshError, setRefreshError] = useState('')

  // ==================================================
  // NAVIGATION
  // ==================================================

  const [activePage, setActivePage] = useState('dashboard')

  // ==================================================
  // LOGIN
  // ==================================================

  const handleLogin = useCallback((user) => {
    const token = String(user?.token || '').trim()

    if (!token) {
      console.error(
        'Login failed: authentication token is missing.'
      )
      return
    }

    setAuthToken(token)
    setPcs([])
    setRefreshError('')
    setLoading(true)
    setRefreshing(false)
    setIsAuthenticated(true)
    setActivePage('dashboard')
  }, [])

  // ==================================================
  // LOGOUT
  // ==================================================

  const handleLogout = useCallback(() => {
    setIsAuthenticated(false)
    setAuthToken('')
    setPcs([])
    setRefreshError('')
    setActivePage('dashboard')
    setLoading(true)
    setRefreshing(false)
  }, [])

  // ==================================================
  // LOAD PCs FROM BACKEND
  // ==================================================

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

      // JWT EXPIRED OR INVALID

      if (response.status === 401) {
        handleLogout()
        return false
      }

      // ADMIN PERMISSION REQUIRED

      if (response.status === 403) {
        throw new Error(
          'Access denied. Admin permission is required.'
        )
      }

      // OTHER HTTP ERRORS

      if (!response.ok) {
        throw new Error(
          `Failed to load PCs. HTTP status: ${response.status}`
        )
      }

      // READ BACKEND RESPONSE

      const data = await response.json()

      if (data?.success === false) {
        throw new Error(
          data.message || 'Failed to load PC details.'
        )
      }

      const pcList = getPCArray(data)

      setPcs(pcList)
      setRefreshError('')

      return true
    } catch (error) {
      console.error('CPCM PC API request failed:', error)

      setRefreshError(
        error.message || 'Could not refresh PC data.'
      )

      return false
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [authToken, isAuthenticated, handleLogout])

  // ==================================================
  // LOAD PC DATA AFTER LOGIN
  // ==================================================

  useEffect(() => {
    if (isAuthenticated && authToken) {
      loadPCs()
    }
  }, [isAuthenticated, authToken, loadPCs])

  // ==================================================
  // DASHBOARD STATISTICS
  // ==================================================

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

  // ==================================================
  // NAVIGATION
  // ==================================================

  const handleNavigate = useCallback((page) => {
    if (Object.prototype.hasOwnProperty.call(pageTitles, page)) {
      setActivePage(page)

      window.scrollTo({
        top: 0,
        behavior: 'smooth',
      })
    }
  }, [])

  const handleViewPCs = useCallback(() => {
    handleNavigate('management')
  }, [handleNavigate])

  // ==================================================
  // RENDER SELECTED PAGE
  // ==================================================

  const renderPage = () => {
    switch (activePage) {
      case 'management':
        return (
          <PCManagement
            pcs={pcs}
            loading={loading}
            refreshing={refreshing}
            onRefresh={loadPCs}
            authToken={authToken}
            onLogout={handleLogout}
          />
        )

      case 'shutdown':
        return (
          <PowerManagement
            pcs={pcs}
            authToken={authToken}
            onLogout={handleLogout}
          />
        )

      case 'software':
        return (
          <SoftwareDeployment
            pcs={pcs}
            loading={loading}
            onRefresh={loadPCs}
            authToken={authToken}
            onLogout={handleLogout}
          />
        )

      case 'files':
        return (
          <FileDistribution
            pcs={pcs}
            authToken={authToken}
            onLogout={handleLogout}
          />
        )

      case 'locations':
        return (
          <LocationManagement
            pcs={pcs}
            loading={loading}
            onRefresh={loadPCs}
            authToken={authToken}
            onLogout={handleLogout}
          />
        )

      case 'logs':
        return (
          <ActivityLogs
            pcs={pcs}
            loading={loading}
            onRefresh={loadPCs}
            authToken={authToken}
            onLogout={handleLogout}
          />
        )

      case 'settings':
        return (
          <SettingsPage
            onRefresh={loadPCs}
            authToken={authToken}
            onLogout={handleLogout}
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

  // ==================================================
  // LOGIN SCREEN
  // ==================================================

  if (!isAuthenticated || !authToken) {
    return <Login onLogin={handleLogin} />
  }

  // ==================================================
  // MAIN APPLICATION UI
  // ==================================================

  return (
    <div className="min-h-screen bg-cpcm-background text-slate-800">

      {/* DESKTOP SIDEBAR */}

      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 lg:block">
        <Sidebar
          activePage={activePage}
          onNavigate={handleNavigate}
        />
      </aside>

      {/* MAIN CONTENT */}

      <main className="flex min-h-screen min-w-0 flex-col pb-20 lg:ml-64 lg:pb-0">

        {/* TOPBAR */}

        <Topbar
          title={pageTitles[activePage] || 'Dashboard'}
          onLogout={handleLogout}
          onRefresh={loadPCs}
        />

        {/* PAGE CONTENT */}

        <div className="w-full flex-1 p-4 sm:p-6 lg:p-8">

          {/* LOADING INDICATOR */}

          {loading && (
            <div
              className="mb-5 flex items-center gap-3 rounded-xl border border-cpcm-border bg-white p-4 text-sm text-cpcm-muted"
              role="status"
            >
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />

              Loading PC details...
            </div>
          )}

          {/* BACKEND ERROR */}

          {refreshError && (
            <div
              className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
              role="alert"
            >
              {refreshError}
            </div>
          )}

          {/* SELECTED PAGE */}

          {renderPage()}
        </div>

        {/* FOOTER */}

        <Footer />
      </main>

      {/* MOBILE BOTTOM NAVIGATION */}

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

// ==================================================
// GLOBAL ALERT PROVIDER
// ==================================================

function App() {
  return (
    <AlertProvider>
      <AppContent />
    </AlertProvider>
  )
}

export default App
