
import { useEffect, useState } from 'react'
import {
  User,
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  Monitor,
  ArrowRight,
  Activity,
  Server,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '')

const backgroundImages = [
  'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1400&q=80',
  'https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=1400&q=80',
  'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1400&q=80',
]

export default function Login({ onLogin }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [currentImage, setCurrentImage] = useState(0)
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentImage(
        (previous) => (previous + 1) % backgroundImages.length
      )
    }, 5000)

    return () => clearInterval(interval)
  }, [])

  const previousImage = () => {
    setCurrentImage(
      (previous) =>
        (previous - 1 + backgroundImages.length) %
        backgroundImages.length
    )
  }

  const nextImage = () => {
    setCurrentImage(
      (previous) => (previous + 1) % backgroundImages.length
    )
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (isLoading) return

    setError('')
    setIsLoading(true)

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/auth/login`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            username: username.trim(),
            password,
          }),
        }
      )

      let data

      try {
        data = await response.json()
      } catch {
        throw new Error(
          'The server returned an invalid response. Please try again.'
        )
      }

      if (!response.ok || !data.success || !data.token) {
        setError(
          data.message || 'Invalid username or password. Please try again.'
        )
        return
      }

      if (typeof onLogin !== 'function') {
        setError(
          'Login succeeded, but the application login handler is not configured.'
        )
        return
      }

      onLogin({
        username: data.user?.username || username.trim(),
        token: data.token,
        role: data.user?.role || 'admin',
      })

      setPassword('')
    } catch (err) {
      setError(
        err.message ||
          'Cannot connect to the CPCM server. Please check that the backend is running.'
      )
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-slate-950 text-white">
      {/* Background slideshow */}
      {backgroundImages.map((image, index) => (
        <div
          key={image}
          className={`absolute inset-0 bg-cover bg-center transition-opacity duration-1000 ${
            currentImage === index ? 'opacity-100' : 'opacity-0'
          }`}
          style={{ backgroundImage: `url("${image}")` }}
        />
      ))}

      {/* Background overlays */}
      <div className="absolute inset-0 bg-slate-950/65" />
      <div className="absolute inset-0 bg-gradient-to-br from-blue-950/65 via-slate-950/35 to-fuchsia-950/45" />

      {/* Colour effects */}
      <div className="absolute -left-32 top-10 h-96 w-96 rounded-full bg-cyan-500/20 blur-[120px]" />
      <div className="absolute -right-32 bottom-0 h-96 w-96 rounded-full bg-fuchsia-500/20 blur-[120px]" />
      <div className="absolute left-1/2 top-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-500/10 blur-[100px]" />

      {/* Image controls */}
      <div className="absolute right-6 top-6 z-20 flex items-center gap-3">
        <button
          type="button"
          onClick={previousImage}
          aria-label="Previous background image"
          className="rounded-full border border-white/20 bg-black/25 p-2 backdrop-blur-lg transition hover:bg-white/20"
        >
          <ChevronLeft size={20} />
        </button>

        <div className="flex items-center gap-2">
          {backgroundImages.map((image, index) => (
            <button
              key={image}
              type="button"
              aria-label={`Show background image ${index + 1}`}
              onClick={() => setCurrentImage(index)}
              className={`h-2 rounded-full transition-all ${
                currentImage === index
                  ? 'w-7 bg-cyan-300'
                  : 'w-2 bg-white/50 hover:bg-white'
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={nextImage}
          aria-label="Next background image"
          className="rounded-full border border-white/20 bg-black/25 p-2 backdrop-blur-lg transition hover:bg-white/20"
        >
          <ChevronRight size={20} />
        </button>
      </div>

      {/* Main content */}
      <div className="relative z-10 grid min-h-screen lg:grid-cols-2">
        {/* Left branding section */}
        <section className="flex flex-col justify-between px-6 py-10 sm:px-12 lg:px-16 lg:py-14">
          <div className="flex items-center gap-4">
            <div className="relative flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl border border-cyan-300/30 bg-white/10 shadow-lg shadow-cyan-500/10 backdrop-blur-xl">
              <img
                src="/cpcm-logo.png"
                alt="CPCM Logo"
                className="h-full w-full object-contain p-1"
                onError={(event) => {
                  event.currentTarget.style.display = 'none'
                }}
              />
              <Monitor
                className="absolute -z-10 text-cyan-300"
                size={28}
              />
            </div>

            <div>
              <h1 className="text-2xl font-black tracking-[0.15em] sm:text-3xl">
                CPCM
              </h1>
              <p className="mt-1 text-xs tracking-[0.18em] text-cyan-200/80">
                CENTRALIZED PC MANAGEMENT
              </p>
            </div>
          </div>

          <div className="max-w-xl py-14 lg:py-0">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-cyan-300/30 bg-cyan-300/10 px-4 py-2 text-sm text-cyan-100 backdrop-blur-lg">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
              Centralized Laboratory Management
            </div>

            <h2 className="text-4xl font-black leading-tight tracking-tight sm:text-5xl lg:text-6xl">
              Manage Every
              <span className="mt-2 block bg-gradient-to-r from-cyan-300 via-blue-300 to-fuchsia-300 bg-clip-text text-transparent">
                PC in One Place.
              </span>
            </h2>

            <p className="mt-6 max-w-lg text-base leading-8 text-slate-200 sm:text-lg">
              Monitor laboratory computers, manage devices, coordinate software
              deployment, and organize file distribution through one centralized
              management dashboard.
            </p>

            {/* Feature cards */}
            <div className="mt-9 grid max-w-lg grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-white/15 bg-white/[0.08] p-4 backdrop-blur-xl">
                <Monitor className="mb-3 text-cyan-300" size={24} />
                <p className="text-sm font-semibold">PC Inventory</p>
                <p className="mt-1 text-xs text-slate-300">
                  Manage lab devices
                </p>
              </div>

              <div className="rounded-2xl border border-white/15 bg-white/[0.08] p-4 backdrop-blur-xl">
                <Activity className="mb-3 text-emerald-300" size={24} />
                <p className="text-sm font-semibold">Monitoring</p>
                <p className="mt-1 text-xs text-slate-300">
                  Check device status
                </p>
              </div>

              <div className="rounded-2xl border border-white/15 bg-white/[0.08] p-4 backdrop-blur-xl">
                <Server className="mb-3 text-fuchsia-300" size={24} />
                <p className="text-sm font-semibold">Deployment</p>
                <p className="mt-1 text-xs text-slate-300">
                  Manage resources
                </p>
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-300/80">
            © {new Date().getFullYear()} CPCM · Centralized PC Management System
          </p>
        </section>

        {/* Right login section */}
        <section className="flex items-center justify-center px-5 pb-12 sm:px-10 lg:px-12 lg:py-14">
          <div className="w-full max-w-md">
            <div className="rounded-3xl border border-white/60 bg-white/30 p-7 shadow-2xl shadow-black/20 backdrop-blur-2xl sm:p-9">
              {/* Login heading */}
              <div className="mb-8">
                <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl border border-blue-200 bg-gradient-to-br from-cyan-100/90 to-blue-200/80 text-blue-700">
                  <ShieldCheck size={30} />
                </div>

                <p className="mb-2 text-xs font-bold uppercase tracking-[0.25em] text-blue-700">
                  Secure Access
                </p>

                <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                  Welcome Back
                </h2>

                <p className="mt-3 text-sm leading-6 text-slate-700">
                  Sign in to access the CPCM management dashboard.
                </p>
              </div>

              {/* Login form */}
              <form onSubmit={handleSubmit} className="space-y-5">
                {/* Username */}
                <div>
                  <label
                    htmlFor="username"
                    className="mb-2 block text-sm font-semibold text-slate-800"
                  >
                    Username
                  </label>

                  <div className="relative">
                    <User
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
                      size={19}
                    />

                    <input
                      id="username"
                      name="username"
                      type="text"
                      autoComplete="username"
                      value={username}
                      onChange={(event) => setUsername(event.target.value)}
                      placeholder="Enter your username"
                      required
                      disabled={isLoading}
                      className="w-full rounded-xl border border-slate-300/80 bg-white/70 py-3.5 pl-12 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-500 focus:border-blue-500 focus:bg-white/90 focus:ring-4 focus:ring-blue-400/20 disabled:opacity-60"
                    />
                  </div>
                </div>

                {/* Password */}
                <div>
                  <label
                    htmlFor="password"
                    className="mb-2 block text-sm font-semibold text-slate-800"
                  >
                    Password
                  </label>

                  <div className="relative">
                    <Lock
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
                      size={19}
                    />

                    <input
                      id="password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder="Enter your password"
                      required
                      disabled={isLoading}
                      className="w-full rounded-xl border border-slate-300/80 bg-white/70 py-3.5 pl-12 pr-12 text-sm text-slate-900 outline-none transition placeholder:text-slate-500 focus:border-blue-500 focus:bg-white/90 focus:ring-4 focus:ring-blue-400/20 disabled:opacity-60"
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword((previous) => !previous)}
                      aria-label={
                        showPassword ? 'Hide password' : 'Show password'
                      }
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 transition hover:text-blue-700"
                    >
                      {showPassword ? (
                        <EyeOff size={19} />
                      ) : (
                        <Eye size={19} />
                      )}
                    </button>
                  </div>
                </div>

                {/* Error message */}
                {error && (
                  <div
                    role="alert"
                    aria-live="polite"
                    className="rounded-xl border border-red-300 bg-red-50/90 px-4 py-3 text-sm text-red-700"
                  >
                    {error}
                  </div>
                )}

                {/* Sign in button */}
                <button
                  type="submit"
                  disabled={isLoading}
                  className="group flex w-full items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-cyan-600 via-blue-600 to-indigo-600 px-5 py-4 text-sm font-bold text-white shadow-lg shadow-blue-900/20 transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-blue-700/25 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  <span>
                    {isLoading ? 'Signing in...' : 'Sign In to Dashboard'}
                  </span>
                  <ArrowRight
                    size={19}
                    className="transition-transform group-hover:translate-x-1"
                  />
                </button>
              </form>

              {/* Divider */}
              <div className="my-7 flex items-center gap-3">
                <div className="h-px flex-1 bg-slate-400/40" />
                <span className="text-xs font-medium text-slate-600">
                  CPCM ADMIN PORTAL
                </span>
                <div className="h-px flex-1 bg-slate-400/40" />
              </div>

              {/* Security notice */}
              <div className="flex items-start gap-3 rounded-xl border border-slate-300/60 bg-white/40 p-4">
                <ShieldCheck
                  size={19}
                  className="mt-0.5 shrink-0 text-emerald-700"
                />
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    Authorized Access Only
                  </p>
                  <p className="mt-1 text-xs leading-5 text-slate-600">
                    This portal is intended for authorized laboratory
                    administrators.
                  </p>
                </div>
              </div>
            </div>

            <p className="mt-5 text-center text-xs text-white/90">
              Secure your laboratory. Manage your devices centrally.
            </p>
          </div>
        </section>
      </div>
    </main>
  )
}
