import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { AlertIcon, CheckIcon, CloseIcon, ShieldCheckIcon } from './Icons'

export type ToastTone = 'success' | 'info' | 'warning' | 'error'

interface ToastItem {
  id: string
  message: string
  tone: ToastTone
}

export interface ConfirmOptions {
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
}

interface FeedbackContextValue {
  toast: (message: string, tone?: ToastTone) => void
  confirm: (options: ConfirmOptions) => Promise<boolean>
}

const FeedbackContext = createContext<FeedbackContextValue | null>(null)

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [confirmState, setConfirmState] = useState<ConfirmOptions | null>(null)
  const resolverRef = useRef<((val: boolean) => void) | null>(null)

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const toast = useCallback(
    (message: string, tone: ToastTone = 'success') => {
      const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
      setToasts((prev) => {
        const withoutDup = prev.filter((item) => item.message !== message)
        return [...withoutDup.slice(-3), { id, message, tone }]
      })
      window.setTimeout(() => {
        dismissToast(id)
      }, 3800)
    },
    [dismissToast],
  )

  const confirm = useCallback((options: ConfirmOptions): Promise<boolean> => {
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve
      setConfirmState(options)
    })
  }, [])

  const resolveConfirm = useCallback((result: boolean) => {
    const fn = resolverRef.current
    resolverRef.current = null
    setConfirmState(null)
    fn?.(result)
  }, [])

  useEffect(() => {
    if (!confirmState) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') resolveConfirm(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [confirmState, resolveConfirm])

  return (
    <FeedbackContext.Provider value={{ toast, confirm }}>
      {children}

      {/* Floating Animated Toast Stack */}
      <div
        aria-live="polite"
        aria-label="Notifikasi singkat"
        className="pointer-events-none fixed right-3 top-20 sm:right-6 z-[70] flex w-[calc(100vw-1.5rem)] max-w-sm flex-col gap-2"
      >
        {toasts.map((t) => {
          const toneClasses =
            t.tone === 'error'
              ? 'border-err-text/30 bg-surface text-err-text'
              : t.tone === 'warning'
                ? 'border-wait-text/30 bg-surface text-wait-text'
                : t.tone === 'info'
                  ? 'border-line-strong bg-surface text-ink'
                  : 'border-brand/35 bg-surface text-ink'

          const iconWrap =
            t.tone === 'error'
              ? 'bg-err-bg text-err-text'
              : t.tone === 'warning'
                ? 'bg-wait-bg text-wait-text'
                : 'bg-brand-soft text-brand'

          return (
            <div
              key={t.id}
              role={t.tone === 'error' ? 'alert' : 'status'}
              className={`pointer-events-auto animate-beresin-slide-in flex items-center gap-3 rounded-2xl border px-3.5 py-3 shadow-xl backdrop-blur-md ${toneClasses}`}
            >
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${iconWrap}`}>
                {t.tone === 'error' || t.tone === 'warning' ? (
                  <AlertIcon size={14} />
                ) : (
                  <CheckIcon size={14} />
                )}
              </span>
              <p className="flex-1 text-xs font-semibold leading-snug text-ink">{t.message}</p>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                aria-label="Tutup pemberitahuan"
                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-subtle hover:text-ink"
              >
                <CloseIcon size={12} />
              </button>
            </div>
          )
        })}
      </div>

      {/* Global Anti-Accidental-Click ConfirmDialog */}
      {confirmState && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) resolveConfirm(false)
          }}
        >
          <div className="animate-beresin-pop w-full max-w-md overflow-hidden rounded-2xl border border-line bg-surface p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3.5">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                  confirmState.danger ? 'bg-err-bg text-err-text' : 'bg-brand-soft text-brand'
                }`}
              >
                {confirmState.danger ? <AlertIcon size={20} /> : <ShieldCheckIcon size={20} />}
              </div>
              <div className="space-y-1">
                <h2 id="confirm-dialog-title" className="text-base font-bold text-ink">
                  {confirmState.title}
                </h2>
                <p className="text-xs sm:text-sm leading-relaxed text-ink-2">{confirmState.description}</p>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => resolveConfirm(false)}
                className="min-h-10 rounded-xl border border-line-strong bg-canvas px-4 text-xs sm:text-sm font-semibold text-ink hover:bg-subtle transition-colors"
              >
                {confirmState.cancelLabel || 'Batal'}
              </button>
              <button
                type="button"
                onClick={() => resolveConfirm(true)}
                className={`min-h-10 rounded-xl px-4 text-xs sm:text-sm font-bold text-white transition-transform active:scale-[0.98] ${
                  confirmState.danger
                    ? 'bg-[#BE123C] hover:bg-[#9F1239]'
                    : 'beresin-glossy-btn'
                }`}
              >
                {confirmState.confirmLabel || 'Ya, lanjutkan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </FeedbackContext.Provider>
  )
}

export function useFeedback(): FeedbackContextValue {
  const ctx = useContext(FeedbackContext)
  if (!ctx) {
    throw new Error('useFeedback harus digunakan di dalam FeedbackProvider')
  }
  return ctx
}
