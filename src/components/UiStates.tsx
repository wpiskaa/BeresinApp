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
    <div className="animate-beresin-fade-up rounded-2xl border border-line bg-surface px-6 py-10 text-center sm:text-left">
      <div className="mx-auto sm:mx-0 flex flex-col sm:flex-row items-center sm:items-start gap-4 max-w-xl">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-brand/20 bg-brand-soft text-brand shadow-xs">
          <InboxIcon size={24} />
        </div>
        <div className="space-y-2">
          <h2 className="text-base font-bold text-ink">{title}</h2>
          <p className="text-sm leading-relaxed text-ink-2">{description}</p>
          {action && <div className="pt-1.5 flex flex-wrap justify-center sm:justify-start gap-2">{action}</div>}
        </div>
      </div>
    </div>
  )
}

export function LoadingState({ label = 'Memuat data dari server...' }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="rounded-2xl border border-line bg-surface p-6 space-y-4">
      <div className="flex items-center gap-2.5">
        <span className="h-2.5 w-2.5 rounded-full bg-brand animate-pulse" aria-hidden="true" />
        <p className="text-sm font-medium text-ink-2">{label}</p>
      </div>
      <div className="space-y-2.5" aria-hidden="true">
        <div className="h-3.5 w-2/3 rounded-full beresin-shimmer" />
        <div className="h-3.5 w-5/6 rounded-full beresin-shimmer" />
        <div className="h-3.5 w-1/2 rounded-full beresin-shimmer" />
      </div>
    </div>
  )
}

export function CatalogSkeleton({ count = 10 }: { count?: number }) {
  return (
    <div
      role="status"
      aria-label="Memuat daftar keahlian..."
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 sm:gap-4"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          aria-hidden="true"
          className="overflow-hidden rounded-2xl border border-line bg-surface"
        >
          <div className="aspect-[4/3] w-full beresin-shimmer" />
          <div className="p-3 space-y-2.5">
            <div className="h-3.5 w-11/12 rounded-full beresin-shimmer" />
            <div className="h-3.5 w-2/3 rounded-full beresin-shimmer" />
            <div className="h-4 w-1/2 rounded-full beresin-shimmer" />
            <div className="flex items-center justify-between pt-2 border-t border-line/60">
              <div className="h-2.5 w-1/2 rounded-full beresin-shimmer" />
              <div className="h-2.5 w-10 rounded-full beresin-shimmer" />
            </div>
          </div>
        </div>
      ))}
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
    <div role="alert" className="animate-beresin-fade-up rounded-2xl border border-err-text/25 bg-surface p-6 space-y-3">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-err-bg text-err-text">
          <AlertIcon size={18} />
        </div>
        <div className="space-y-1">
          <h2 className="text-base font-bold text-err-text">{title}</h2>
          <p className="text-sm leading-relaxed text-ink-2">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-line-strong bg-surface px-4 text-xs font-semibold text-ink hover:border-brand hover:text-brand transition-colors"
        >
          <RefreshIcon size={15} />
          Coba muat ulang
        </button>
      )}
    </div>
  )
}
