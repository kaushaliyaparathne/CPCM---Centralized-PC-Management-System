
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react'

import {
  AlertCircle,
  CheckCircle2,
  Info,
  AlertTriangle,
  X,
  Trash2,
} from 'lucide-react'

const AlertContext = createContext(null)

const toastStyles = {
  success: {
    icon: CheckCircle2,
    color: 'text-emerald-600 dark:text-emerald-400',
    border: 'border-emerald-200 dark:border-emerald-500/30',
  },
  error: {
    icon: AlertCircle,
    color: 'text-rose-600 dark:text-rose-400',
    border: 'border-rose-200 dark:border-rose-500/30',
  },
  warning: {
    icon: AlertTriangle,
    color: 'text-amber-600 dark:text-amber-400',
    border: 'border-amber-200 dark:border-amber-500/30',
  },
  info: {
    icon: Info,
    color: 'text-blue-600 dark:text-blue-400',
    border: 'border-blue-200 dark:border-blue-500/30',
  },
}

export function AlertProvider({ children }) {
  const [toast, setToast] = useState(null)
  const [confirmation, setConfirmation] = useState(null)

  const resolverRef = useRef(null)
  const toastTimerRef = useRef(null)

  // Display notification
  const showAlert = useCallback((message, type = 'info') => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current)
    }

    setToast({
      id: Date.now(),
      message: String(message || ''),
      type: toastStyles[type] ? type : 'info',
    })

    toastTimerRef.current = setTimeout(() => {
      setToast(null)
      toastTimerRef.current = null
    }, 4000)
  }, [])

  // Display confirmation modal
  const showConfirm = useCallback((options = {}) => {
    return new Promise((resolve) => {
      // Close any previous pending confirmation safely
      if (resolverRef.current) {
        resolverRef.current(false)
      }

      resolverRef.current = resolve

      setConfirmation({
        title: options.title || 'Are you sure?',
        message: options.message || 'Please confirm this action.',
        confirmText: options.confirmText || 'Confirm',
        cancelText: options.cancelText || 'Cancel',
        danger: options.danger ?? false,
      })
    })
  }, [])

  // Close confirmation modal
  const closeConfirm = useCallback((result) => {
    setConfirmation(null)

    if (resolverRef.current) {
      const resolve = resolverRef.current
      resolverRef.current = null
      resolve(result)
    }
  }, [])

  // Cleanup timers and pending confirmation
  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current)
      }

      if (resolverRef.current) {
        resolverRef.current(false)
        resolverRef.current = null
      }
    }
  }, [])

  const toastStyle = toast ? toastStyles[toast.type] : null
  const ToastIcon = toastStyle?.icon

  return (
    <AlertContext.Provider value={{ showAlert, showConfirm }}>
      {children}

      {/* GLOBAL TOAST NOTIFICATION */}
      {toast && (
        <div
          className="fixed right-4 top-5 z-[200] w-[calc(100%-2rem)] max-w-sm"
          role={toast.type === 'error' ? 'alert' : 'status'}
          aria-live="polite"
        >
          <div
            className={`flex items-start gap-3 rounded-xl border bg-white p-4 shadow-xl dark:bg-slate-800 ${toastStyle.border}`}
          >
            <ToastIcon
              size={22}
              className={`mt-0.5 shrink-0 ${toastStyle.color}`}
            />

            <p className="flex-1 text-sm font-medium text-slate-700 dark:text-slate-200">
              {toast.message}
            </p>

            <button
              type="button"
              onClick={() => {
                setToast(null)

                if (toastTimerRef.current) {
                  clearTimeout(toastTimerRef.current)
                  toastTimerRef.current = null
                }
              }}
              aria-label="Close notification"
              className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              <X size={17} />
            </button>
          </div>
        </div>
      )}

      {/* GLOBAL CONFIRMATION MODAL */}
      {confirmation && (
        <div
          className="fixed inset-0 z-[210] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeConfirm(false)
            }
          }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            aria-describedby="confirm-message"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-800"
          >
            <div className="flex items-start gap-4">
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
                  confirmation.danger
                    ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400'
                    : 'bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400'
                }`}
              >
                {confirmation.danger ? (
                  <Trash2 size={23} />
                ) : (
                  <AlertTriangle size={23} />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <h2
                  id="confirm-title"
                  className="text-lg font-bold text-slate-900 dark:text-white"
                >
                  {confirmation.title}
                </h2>

                <p
                  id="confirm-message"
                  className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-500 dark:text-slate-400"
                >
                  {confirmation.message}
                </p>
              </div>
            </div>

            <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => closeConfirm(false)}
                className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                {confirmation.cancelText}
              </button>

              <button
                type="button"
                onClick={() => closeConfirm(true)}
                className={`rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition ${
                  confirmation.danger
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-blue-600 hover:bg-blue-700'
                }`}
              >
                {confirmation.confirmText}
              </button>
            </div>
          </section>
        </div>
      )}
    </AlertContext.Provider>
  )
}

export function useAlert() {
  const context = useContext(AlertContext)

  if (!context) {
    throw new Error(
      'useAlert must be used inside AlertProvider.'
    )
  }

  return context
}
