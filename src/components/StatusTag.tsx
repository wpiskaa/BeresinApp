export type TagTone = 'ok' | 'wait' | 'err' | 'neutral' | 'ink'

const TONE_STYLES: Record<TagTone, string> = {
  ok: 'bg-brand-soft text-brand',
  wait: 'bg-wait-bg text-wait-text',
  err: 'bg-err-bg text-err-text',
  neutral: 'bg-subtle text-ink',
  ink: 'bg-ink text-white',
}

export function StatusTag({
  label,
  tone = 'neutral',
  showLiveDot = false,
}: {
  label: string
  tone?: TagTone
  showLiveDot?: boolean
}) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold leading-4 ${TONE_STYLES[tone]}`}>
      {showLiveDot && <span className="h-2 w-2 rounded-full bg-mint" aria-hidden="true" />}
      {label}
    </span>
  )
}

export function orderStatusTone(status?: string): TagTone {
  switch ((status || '').toUpperCase()) {
    case 'SELESAI':
    case 'DITUTUP':
    case 'BERHASIL':
    case 'TERVERIFIKASI':
    case 'DISETUJUI':
    case 'TERBIT':
      return 'ok'
    case 'MENUNGGU_KONFIRMASI':
    case 'MENUNGGU_BAYAR':
    case 'MENUNGGU':
    case 'DITAHAN':
      return 'wait'
    case 'DIBATALKAN':
    case 'SENGKETA':
    case 'DIBEKUKAN':
    case 'GAGAL':
    case 'KEDALUWARSA':
    case 'DITOLAK':
      return 'err'
    default:
      return 'neutral'
  }
}
