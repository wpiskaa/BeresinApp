export type TagTone = 'ok' | 'wait' | 'err' | 'neutral' | 'ink'

const TONE_STYLES: Record<TagTone, string> = {
  ok: 'bg-brand-soft text-brand border border-brand/20',
  wait: 'bg-wait-bg text-wait-text border border-amber-300/50',
  err: 'bg-err-bg text-err-text border border-rose-300/50',
  neutral: 'bg-subtle text-ink-2 border border-line',
  ink: 'bg-[#1C1917] text-white border border-[#1C1917]',
}

const HUMAN_STATUS_LABELS: Record<string, string> = {
  MENUNGGU_KONFIRMASI: 'Menunggu konfirmasi',
  MENUNGGU_BAYAR: 'Menunggu pembayaran',
  MENUNGGU: 'Menunggu',
  DIPROSES: 'Dijadwalkan',
  DIKERJAKAN: 'Sedang dikerjakan',
  SELESAI: 'Selesai dikerjakan',
  DITUTUP: 'Transaksi selesai',
  DIBATALKAN: 'Dibatalkan',
  SENGKETA: 'Dalam mediasi',
  DIBEKUKAN: 'Dana ditahan',
  BERHASIL: 'Lunas',
  GAGAL: 'Gagal',
  KEDALUWARSA: 'Kedaluwarsa',
  DISETUJUI: 'Terverifikasi',
  TERVERIFIKASI: 'Terverifikasi',
  DITOLAK: 'Ditolak',
  BELUM: 'Belum diajukan',
  'BELUM MENGAJUKAN': 'Belum diajukan',
  DRAF: 'Draf',
  AKTIF: 'Aktif',
  TERBIT: 'Terbit',
  DIARSIPKAN: 'Diarsipkan',
  DIAJUKAN: 'Diajukan',
  DIPUTUSKAN: 'Diputuskan',
  BARU: 'Baru',
  MENUNGGU_PENGGUNA: 'Menunggu balasan',
  TERBUKA: 'Terbuka',
  PERINGATAN: 'Peringatan',
  PEMBATASAN: 'Pembatasan',
  PENANGGUHAN: 'Penangguhan',
  BLOKIR: 'Diblokir',
}

export function formatStatusLabel(raw?: string): string {
  if (!raw) return 'Menunggu'
  const upper = raw.trim().toUpperCase()
  if (HUMAN_STATUS_LABELS[upper]) return HUMAN_STATUS_LABELS[upper]
  const clean = raw.replaceAll('_', ' ').trim()
  return clean.charAt(0).toUpperCase() + clean.slice(1).toLowerCase()
}

export function formatUnitLabel(satuan?: string): string {
  switch ((satuan || '').toLowerCase()) {
    case 'per_jam':
      return 'jam'
    case 'per_hari':
      return 'hari'
    case 'per_proyek':
    default:
      return 'proyek'
  }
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
  const display = HUMAN_STATUS_LABELS[label.trim().toUpperCase()] ?? label
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold leading-4 ${TONE_STYLES[tone]}`}
    >
      {showLiveDot && <span className="h-2 w-2 rounded-full bg-mint" aria-hidden="true" />}
      {display}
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
    case 'AKTIF':
      return 'ok'
    case 'MENUNGGU_KONFIRMASI':
    case 'MENUNGGU_BAYAR':
    case 'MENUNGGU':
    case 'DITAHAN':
    case 'DIAJUKAN':
    case 'BARU':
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
