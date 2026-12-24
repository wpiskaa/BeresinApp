import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useFeedback } from '../components/FeedbackProvider'
import { ChevronLeftIcon, PinIcon, ShieldCheckIcon } from '../components/Icons'
import { MotionReveal } from '../components/MotionReveal'
import { formatUnitLabel, StatusTag } from '../components/StatusTag'
import { EmptyState, ErrorState, LoadingState } from '../components/UiStates'
import { apiRequest, ApiError, formatDateWib, formatRupiah, resolveMediaUrl } from '../lib/api'
import { useAuth } from '../lib/auth-context'

interface ServiceDetail {
  id: string
  judul: string
  deskripsi?: string
  harga: number
  satuan?: string
  durasi_menit?: number
  harga_termasuk_biaya?: boolean
  fotos?: Array<{ id?: string; url: string }>
  foto?: Array<{ id?: string; url: string }>
  opsis?: Array<{ id: string | number; nama: string; harga_tambahan: number }>
  opsi?: Array<{ id: string | number; nama: string; harga_tambahan: number }>
  jadwals?: Array<{ hari: string | number; jam_mulai: string; jam_selesai: string; kuota: number }>
  jadwal?: Array<{ hari: string | number; jam_mulai: string; jam_selesai: string; kuota: number }>
  titik_temus?: Array<{ id: string; nama: string }>
  kategori?: { nama?: string } | null
  penyedia?: {
    id?: string
    user_id?: string
    nama?: string
    nama_tampilan?: string
    bio?: string
    rating_rata?: number
    jumlah_selesai?: number
    skor_keandalan?: number
    status_verifikasi?: string
  } | null
}

interface ReviewItem {
  id: string
  rating: number
  komentar?: string
  balasan?: string
  created_at?: string
  dibuat_pada?: string
  penulis?: { nama?: string } | null
}

export function ServiceDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const { toast } = useFeedback()
  const [service, setService] = useState<ServiceDetail | null>(null)
  const [reviews, setReviews] = useState<ReviewItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [favMessage, setFavMessage] = useState<string | null>(null)
  const [favBusy, setFavBusy] = useState(false)
  const favLock = useRef(false)
  const [activePhotoIdx, setActivePhotoIdx] = useState(0)

  const loadDetail = useCallback(async () => {
    if (!id) return
    setLoading(true)
    setError(null)
    try {
      const [svcRes, revRes] = await Promise.all([
        apiRequest<ServiceDetail>(`/services/${id}`),
        apiRequest<ReviewItem[]>(`/services/${id}/reviews`).catch(() => ({ data: [] as ReviewItem[] })),
      ])
      const detail = svcRes.data
      setService({
        ...detail,
        fotos: detail.fotos || detail.foto || [],
        opsis: detail.opsis || detail.opsi || [],
        jadwals: detail.jadwals || detail.jadwal || [],
        penyedia: detail.penyedia
          ? {
              ...detail.penyedia,
              user_id: detail.penyedia.user_id || detail.penyedia.id,
              nama_tampilan: detail.penyedia.nama_tampilan || detail.penyedia.nama,
            }
          : null,
      })
      setReviews(Array.isArray(revRes.data) ? revRes.data : [])
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memuat detail keahlian.')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    void loadDetail()
  }, [loadDetail])

  useEffect(() => {
    if (service?.judul) document.title = `${service.judul} | Beresin`
  }, [service?.judul])

  async function saveFavorite() {
    if (!id || favBusy || favLock.current) return
    favLock.current = true
    setFavBusy(true)
    setFavMessage(null)
    try {
      await apiRequest(`/favorites/${id}`, { method: 'POST' })
      setFavMessage('Disimpan ke daftar favorit.')
      toast('Keahlian disimpan ke daftar favorit.', 'success')
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Gagal menyimpan favorit.'
      setFavMessage(msg)
      toast(msg, 'error')
    } finally {
      favLock.current = false
      setFavBusy(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-10 sm:py-8 space-y-6">
      <Link
        to="/"
        className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-ink-2 hover:text-ink"
      >
        <ChevronLeftIcon size={18} />
        Kembali ke katalog
      </Link>

      {loading ? (
        <LoadingState label="Memuat detail layanan..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadDetail()} />
      ) : !service ? (
        <EmptyState
          title="Layanan tidak ditemukan"
          description="Keahlian ini mungkin sudah diarsipkan oleh penyedia atau tidak tersedia lagi."
          action={
            <Link
              to="/"
              className="inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white"
            >
              Lihat keahlian lainnya
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_320px]">
          <div className="space-y-6">
            {/* Aspect-locked Hero Photo + Multi-photo Switcher */}
            <div className="space-y-2.5">
              <div className="aspect-[16/9] w-full overflow-hidden rounded-xl border border-line bg-subtle">
                {resolveMediaUrl(service.fotos?.[activePhotoIdx]?.url || service.fotos?.[0]?.url) ? (
                  <img
                    src={resolveMediaUrl(service.fotos?.[activePhotoIdx]?.url || service.fotos?.[0]?.url) || ''}
                    alt={service.judul}
                    width={960}
                    height={540}
                    fetchPriority="high"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-sm text-ink-muted">
                    Penyedia belum mengunggah foto untuk keahlian ini
                  </div>
                )}
              </div>
              {service.fotos && service.fotos.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {service.fotos.map((f, idx) => (
                    <button
                      key={String(f.id ?? idx)}
                      type="button"
                      onClick={() => setActivePhotoIdx(idx)}
                      aria-label={`Lihat foto ${idx + 1}`}
                      className={`h-14 w-24 shrink-0 overflow-hidden rounded-lg border-2 ${
                        activePhotoIdx === idx ? 'border-brand' : 'border-line'
                      }`}
                    >
                      <img src={resolveMediaUrl(f.url) || ''} alt="" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-3 border-b border-line pb-6">
              <div className="flex flex-wrap items-center gap-2">
                {service.kategori?.nama && <StatusTag label={service.kategori.nama} tone="neutral" />}
                {['terverifikasi', 'disetujui'].includes((service.penyedia?.status_verifikasi || '').toLowerCase()) && (
                  <StatusTag label="Penyedia Terverifikasi KTM" tone="ok" />
                )}
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-ink break-words [overflow-wrap:anywhere]">
                {service.judul}
              </h1>
              <p className="whitespace-pre-line break-words [overflow-wrap:anywhere] text-sm leading-relaxed text-ink-2">
                {service.deskripsi || 'Tidak ada deskripsi tambahan.'}
              </p>
            </div>

            {/* Provider profile summary */}
            {service.penyedia && (
              <MotionReveal>
                <section className="space-y-2 border-b border-line pb-6">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-ink">Profil penyedia</h2>
                    {(service.penyedia.user_id || service.penyedia.id) && (
                      <Link
                        to={`/penyedia/${service.penyedia.user_id || service.penyedia.id}`}
                        className="text-xs font-semibold text-brand hover:underline"
                      >
                        Lihat profil & portofolio
                      </Link>
                    )}
                  </div>
                  <p className="text-base font-semibold text-ink">
                    {service.penyedia.nama_tampilan || service.penyedia.nama || 'Penyedia Terverifikasi'}
                  </p>
                  {service.penyedia.bio && <p className="text-sm text-ink-2">{service.penyedia.bio}</p>}
                  <div className="flex flex-wrap gap-4 text-xs text-ink-2">
                    <span>Rating rata-rata: {service.penyedia.rating_rata ?? '-'}</span>
                    <span>Pesanan selesai: {service.penyedia.jumlah_selesai ?? 0}</span>
                    <span>Skor keandalan: {service.penyedia.skor_keandalan ?? '-'}</span>
                  </div>
                </section>
              </MotionReveal>
            )}

            {/* Schedule & Flexible Google Maps Location */}
            <section className="grid grid-cols-1 gap-4 border-b border-line pb-6 sm:grid-cols-2">
              {service.jadwals && service.jadwals.length > 0 && (
                <div className="space-y-2">
                  <h2 className="text-sm font-bold text-ink">Jadwal & kuota harian</h2>
                  <ul className="space-y-1.5 text-xs text-ink-2">
                    {service.jadwals.map((j, i) => (
                      <li
                        key={i}
                        className="flex items-center justify-between rounded-xl border border-line bg-surface px-3 py-2"
                      >
                        <span className="font-semibold text-ink">{j.hari}</span>
                        <span>
                          {j.jam_mulai} - {j.jam_selesai} WIB
                        </span>
                        <span className="font-mono text-brand">Kuota {j.kuota}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="space-y-2">
                <h2 className="text-sm font-bold text-ink">Lokasi pertemuan</h2>
                <div className="flex items-start gap-2.5 rounded-xl border border-line bg-surface p-3.5 text-xs text-ink-2">
                  <PinIcon size={16} className="text-brand mt-0.5 shrink-0" />
                  <p className="leading-relaxed">
                    Lokasi pertemuan fleksibel menyesuaikan titik GPS kamu saat ini atau alamat peta dalam maupun luar kampus yang kamu tentukan di formulir pesanan.
                  </p>
                </div>
              </div>
            </section>

            {/* Add-on Options */}
            {service.opsis && service.opsis.length > 0 && (
              <section className="space-y-3 border-b border-line pb-6">
                <h2 className="text-sm font-bold text-ink">Opsi biaya tambahan</h2>
                <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
                  {service.opsis.map((op) => (
                    <li key={op.id} className="flex items-center justify-between px-4 py-3 text-sm">
                      <span className="text-ink">{op.nama}</span>
                      <span className="font-semibold text-ink">+{formatRupiah(op.harga_tambahan)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Verified Gateway Reviews */}
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-ink">Ulasan pembeli terbayar</h2>
                <span className="rounded-full bg-subtle px-2 py-0.5 text-[11px] font-bold text-ink-2">
                  {reviews.length}
                </span>
              </div>
              {reviews.length === 0 ? (
                <p className="text-sm text-ink-2">
                  Belum ada ulasan. Ulasan hanya dapat dikirim untuk pesanan yang selesai dan dibayar melalui payment gateway.
                </p>
              ) : (
                <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
                  {reviews.map((r) => (
                    <li key={r.id} className="p-4 space-y-1.5">
                      <div className="flex items-center justify-between text-xs text-ink-2">
                        <span className="font-semibold text-ink">
                          {r.penulis?.nama || 'Pembeli'} · {r.rating}/5
                        </span>
                        <span>{formatDateWib(r.dibuat_pada || r.created_at)}</span>
                      </div>
                      {r.komentar && <p className="text-sm text-ink">{r.komentar}</p>}
                      {r.balasan && (
                        <p className="border-l-2 border-line-strong pl-3 text-xs text-ink-2">
                          Balasan penyedia: {r.balasan}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Sticky Order Sidebar (Step 2 -> Step 3 of NFR-16 funnel) */}
          <aside className="lg:sticky lg:top-24 h-fit rounded-lg border border-line bg-surface p-5 space-y-4">
            <div>
              <p className="text-xs font-medium text-ink-2">Harga mulai dari</p>
              <div className="flex items-baseline gap-1.5 pt-1">
                <span className="text-2xl font-bold text-ink">{formatRupiah(service.harga)}</span>
                <span className="text-xs text-ink-2">/ {formatUnitLabel(service.satuan)}</span>
              </div>
              {service.durasi_menit && (
                <p className="mt-1 text-xs text-ink-2">Estimasi pengerjaan: {service.durasi_menit} menit</p>
              )}
            </div>

            <div className="flex items-start gap-2.5 rounded-lg bg-brand-soft p-3 text-xs text-brand">
              <ShieldCheckIcon size={16} className="mt-0.5" />
              <span>Dana ditahan di escrow payment gateway sampai pekerjaan selesai dan dikonfirmasi.</span>
            </div>

            <Link
              to={`/pesan/${service.id}`}
              className="inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark"
            >
              Lanjut ke formulir pesanan
            </Link>

            {user && (
              <button
                type="button"
                disabled={favBusy}
                onClick={() => void saveFavorite()}
                className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-line-strong bg-surface px-4 text-sm font-semibold text-ink hover:bg-subtle disabled:opacity-50"
              >
                {favBusy ? 'Menyimpan...' : 'Simpan ke favorit'}
              </button>
            )}
            {favMessage && <p className="text-xs text-ink-2">{favMessage}</p>}
          </aside>
        </div>
      )}
    </div>
  )
}
