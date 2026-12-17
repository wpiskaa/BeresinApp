import { CheckIcon } from './Icons'

const ORDER_STEPS = [
  { key: 'MENUNGGU_KONFIRMASI', label: 'Konfirmasi' },
  { key: 'MENUNGGU_BAYAR', label: 'Bayar Escrow' },
  { key: 'DIPROSES', label: 'Dijadwalkan' },
  { key: 'DIKERJAKAN', label: 'Dikerjakan' },
  { key: 'SELESAI', label: 'Selesai' },
  { key: 'DITUTUP', label: 'Ditutup' },
] as const

export function OrderLifecycleStepper({ status }: { status?: string }) {
  const upper = (status || '').toUpperCase()
  const isTerminalIssue = upper === 'DIBATALKAN' || upper === 'SENGKETA' || upper === 'DIBEKUKAN'
  const activeIdx = ORDER_STEPS.findIndex((s) => s.key === upper)

  if (isTerminalIssue) {
    return (
      <div className="rounded-lg border border-[#FECDD3] bg-err-bg/60 px-4 py-3 text-xs font-semibold text-err-text">
        Status transaksi saat ini: {upper.replaceAll('_', ' ')}
      </div>
    )
  }

  return (
    <ol aria-label="Tahapan pesanan" className="grid grid-cols-3 gap-2 sm:grid-cols-6">
      {ORDER_STEPS.map((step, idx) => {
        const done = activeIdx > idx || upper === 'DITUTUP'
        const current = activeIdx === idx && upper !== 'DITUTUP'
        return (
          <li
            key={step.key}
            className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs ${
              done
                ? 'border-brand/30 bg-brand-soft text-brand font-semibold'
                : current
                  ? 'border-brand bg-brand text-white font-semibold'
                  : 'border-line bg-canvas text-ink-muted'
            }`}
          >
            <span
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                done
                  ? 'bg-brand text-white'
                  : current
                    ? 'bg-white text-[#047857]'
                    : 'bg-line text-ink-2'
              }`}
              aria-hidden="true"
            >
              {done ? <CheckIcon size={12} /> : idx + 1}
            </span>
            <span className="truncate">{step.label}</span>
          </li>
        )
      })}
    </ol>
  )
}

export function BookingStepper({ currentStep }: { currentStep: 1 | 2 | 3 | 4 }) {
  const steps = ['Pilih Keahlian', 'Detail & Jadwal', 'Bayar Escrow', 'Selesai']
  return (
    <ol aria-label="Langkah pemesanan" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {steps.map((label, idx) => {
        const num = idx + 1
        const done = num < currentStep
        const active = num === currentStep
        return (
          <li
            key={label}
            className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${
              done
                ? 'border-brand/30 bg-brand-soft text-brand'
                : active
                  ? 'border-brand bg-brand text-white'
                  : 'border-line bg-surface text-ink-muted'
            }`}
          >
            <span
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                done ? 'bg-brand text-white' : active ? 'bg-white text-brand' : 'bg-subtle text-ink-2'
              }`}
              aria-hidden="true"
            >
              {done ? <CheckIcon size={12} /> : num}
            </span>
            <span className="truncate">{label}</span>
          </li>
        )
      })}
    </ol>
  )
}
