import type { ReactNode } from 'react'
import { BeresinMark } from './BrandLogo'
import { AlertIcon, RefreshIcon } from './Icons'

type EmptyVariant = 'inbox' | 'search' | 'briefcase' | 'order'

function EmptySpotIllustration({ variant = 'inbox' }: { variant?: EmptyVariant }) {
  if (variant === 'search') {
    return (
      <svg width="64" height="64" viewBox="0 0 64 64" fill="none" aria-hidden="true" className="shrink-0">
        <rect x="4" y="4" width="56" height="56" rx="16" fill="var(--color-brand-soft)" />
        <circle cx="29" cy="29" r="12" stroke="var(--color-brand)" strokeWidth="3" />
        <path
          d="M38 38 L47 47"
          stroke="var(--color-brand)"
          strokeWidth="3.5"
          strokeLinecap="round"
          className="animate-beresin-draw"
        />
        <circle cx="29" cy="29" r="4" fill="#6EE7B7" />
      </svg>
    )
  }

  if (variant === 'briefcase') {
    return (
      <svg width="64" height="64" viewBox="0 0 64 64" fill="none" aria-hidden="true" className="shrink-0">
        <rect x="4" y="4" width="56" height="56" rx="16" fill="var(--color-brand-soft)" />
        <rect x="16" y="24" width="32" height="22" rx="5" stroke="var(--color-brand)" strokeWidth="2.8" />
        <path d="M25 24 V20 C25 18.3 26.3 17 28 17 H36 C37.7 17 39 18.3 39 20 V24" stroke="var(--color-brand)" strokeWidth="2.6" />
        <path d="M16 33 H48" stroke="#6EE7B7" strokeWidth="2.5" className="animate-beresin-draw" />
      </svg>
    )
  }

  if (variant === 'order') {
    return (
      <svg width="64" height="64" viewBox="0 0 64 64" fill="none" aria-hidden="true" className="shrink-0">
        <rect x="4" y="4" width="56" height="56" rx="16" fill="var(--color-brand-soft)" />
        <rect x="20" y="15" width="24" height="34" rx="5" stroke="var(--color-brand)" strokeWidth="2.8" />
        <path d="M26 26 H38 M26 33 H35" stroke="var(--color-brand)" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="42" cy="43" r="7" fill="#6EE7B7" />
        <path
          d="M39 43 L41.2 45.2 L45.5 40.8"
          stroke="#064E3B"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="animate-beresin-draw"
        />
      </svg>
    )
  }

  return (
    <svg width="64" height="64" viewBox="0 0 64 64" fill="none" aria-hidden="true" className="shrink-0">
      <rect x="4" y="4" width="56" height="56" rx="16" fill="var(--color-brand-soft)" />
      <rect x="16" y="18" width="32" height="28" rx="6" stroke="var(--color-brand)" strokeWidth="2.8" />
      <path
        d="M16 34 H25 L28 38 H36 L39 34 H48"
        stroke="var(--color-brand)"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="animate-beresin-draw"
      />
      <circle cx="45" cy="22" r="4" fill="#6EE7B7" />
    </svg>
  )
}

export function EmptyState({
  title,
  description,
  action,
  variant = 'inbox',
}: {
  title: string
  description: string
  action?: ReactNode
  variant?: EmptyVariant
}) {
  return (
    <div className="animate-beresin-fade-up rounded-2xl border border-line bg-surface px-6 py-10 text-center sm:text-left">
      <div className="mx-auto sm:mx-0 flex flex-col sm:flex-row items-center sm:items-start gap-4 max-w-xl">
        <EmptySpotIllustration variant={variant} />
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
    <div role="status" aria-live="polite" className="animate-beresin-fade-up rounded-2xl border border-line bg-surface p-6 space-y-4">
      <div className="flex items-center gap-3">
        <BeresinMark size={26} />
        <p className="text-sm font-semibold text-ink">{label}</p>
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
          className="beresin-tap inline-flex min-h-10 items-center gap-2 rounded-xl border border-line-strong bg-surface px-4 text-xs font-semibold text-ink hover:border-brand hover:text-brand"
        >
          <RefreshIcon size={15} />
          Coba muat ulang
        </button>
      )}
    </div>
  )
}
