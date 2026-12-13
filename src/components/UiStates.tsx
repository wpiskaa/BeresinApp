import type { ReactNode } from 'react'
import { AlertIcon, InboxIcon, RefreshIcon } from './Icons'

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="rounded-lg border border-line bg-surface px-6 py-10 text-left">
      <div className="max-w-md space-y-3">
        <InboxIcon size={24} className="text-ink-2" />
        <h2 className="text-base font-semibold text-ink">{title}</h2>
        <p className="text-sm leading-relaxed text-ink-2">{description}</p>
        {action && <div className="pt-1">{action}</div>}
      </div>
    </div>
  )
}

export function LoadingState({ label = 'Memuat data dari server...' }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="rounded-lg border border-line bg-surface p-6 space-y-4">
      <p className="text-sm font-medium text-ink-2">{label}</p>
      <div className="space-y-2.5" aria-hidden="true">
        <div className="h-3.5 w-2/3 rounded bg-line" />
        <div className="h-3.5 w-5/6 rounded bg-line" />
        <div className="h-3.5 w-1/2 rounded bg-line" />
      </div>
    </div>
  )
}

export function ErrorState({
  title = 'Gagal memuat data',
  message,
  onRetry,
}: {
  title?: string
  message: string
  onRetry?: () => void
}) {
  return (
    <div role="alert" className="rounded-lg border border-[#FECDD3] bg-surface p-6 space-y-3">
      <div className="flex items-start gap-3">
        <AlertIcon size={20} className="text-err-text mt-0.5" />
        <div className="space-y-1.5">
          <h2 className="text-base font-semibold text-err-text">{title}</h2>
          <p className="text-sm leading-relaxed text-ink-2">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line-strong bg-surface px-4 text-sm font-semibold text-ink hover:bg-subtle"
        >
          <RefreshIcon size={16} />
          Coba muat ulang
        </button>
      )}
    </div>
  )
}
