import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ChevronLeftIcon, ShieldCheckIcon } from '../components/Icons'
import { BookingStepper } from '../components/OrderStepper'
import { ErrorState, LoadingState } from '../components/UiStates'
import { apiRequest, ApiError, formatRupiah } from '../lib/api'
import { useAuth } from '../lib/auth-context'
import { isDemoModeEnabled } from '../lib/demo-store'

interface ServiceInfo {
  id: string
  judul: string
  harga: number
  satuan?: string
  opsis?: Array<{ id: string; nama: string; harga_tambahan: number }>
}

interface MeetingPoint {
  id: string
  nama: string
  alamat?: string
}

export function CheckoutPage() {
  const { serviceId } = useParams<{ serviceId: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()

  const [service, setService] = useState<ServiceInfo | null>(null)
  const [meetingPoints, setMeetingPoints] = useState<MeetingPoint[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const defaultTomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  const [tanggal, setTanggal] = useState(defaultTomorrow)
  const [jam, setJam] = useState('14:00')
  const [titikTemuId, setTitikTemuId] = useState('')
  const [selectedOpsis, setSelectedOpsis] = useState<string[]>([])
  const [catatan, setCatatan] = useState('')
  const [voucherCode, setVoucherCode] = useState('')
  const [alamat, setAlamat] = useState('')
  const [fotoFiles, setFotoFiles] = useState<File[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  useEffect(() => {
    if (!serviceId) return
    void (async () => {
      setLoading(true)
      setLoadError(null)
      try {
        const [svcRes, mpRes] = await Promise.all([
          apiRequest<ServiceInfo>(`/services/${serviceId}`),
          apiRequest<MeetingPoint[]>('/meeting-points'),
        ])
        setService(svcRes.data)
        const mps = Array.isArray(mpRes.data) ? mpRes.data : []
        setMeetingPoints(mps)
        if (mps[0]?.id) setTitikTemuId(mps[0].id)
      } catch (err) {
        setLoadError(err instanceof ApiError ? err.message : 'Gagal memuat data pemesanan.')
      } finally {
        setLoading(false)
      }
    })()
  }, [serviceId])

  const extraCost = (service?.opsis || [])
    .filter((o) => selectedOpsis.includes(o.id))
    .reduce((acc, o) => acc + (o.harga_tambahan || 0), 0)
  const subtotal = (service?.harga || 0) + extraCost

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!serviceId || !tanggal || !titikTemuId) {
      setSubmitError('Lengkapi tanggal, jam, dan titik temu resmi terlebih dahulu.')
      return
    }
    setSubmitting(true)
    setSubmitError(null)
    try {
      const fd = new FormData()
      fd.append('jasa_id', serviceId)
      fd.append('jadwal_mulai', `${tanggal} ${jam}:00`)
      fd.append('titik_temu_id', titikTemuId)
      selectedOpsis.forEach((oid) => fd.append('opsi_ids[]', oid))
      if (catatan.trim()) fd.append('catatan', catatan.trim())
      if (voucherCode.trim()) fd.append('voucher_code', voucherCode.trim())
      if (alamat.trim()) fd.append('alamat', alamat.trim())
      fotoFiles.slice(0, 5).forEach((f) => fd.append('foto[]', f))

      const res = await apiRequest<{ id?: string; pesanan?: { id?: string } }>('/orders', {
        method: 'POST',
        body: fd,
      })
      const orderId = res.data?.id || res.data?.pesanan?.id
      if (orderId) navigate(`/pembayaran/${orderId}`)
      else navigate('/pesanan')
    } catch (err) {
      setSubmitError(err instanceof ApiError ? err.message : 'Gagal membuat pesanan.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-10 space-y-6">
      <div className="flex items-center justify-between">
        <Link
          to={serviceId ? `/jasa/${serviceId}` : '/'}
          className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-ink-2 hover:text-ink"
        >
          <ChevronLeftIcon size={18} />
          Kembali ke detail jasa
        </Link>
        <span className="text-xs font-semibold text-ink-2">Langkah 3 dari 4</span>
      </div>

      <BookingStepper currentStep={2} />

      <h1 className="text-2xl font-bold tracking-tight text-ink">Formulir pesanan dan ringkasan biaya</h1>

      {!user && (
        <div className="rounded-lg border border-line bg-surface p-5 space-y-3">
          <p className="text-sm text-ink-2">Kamu harus masuk ke akun terlebih dahulu sebelum membuat pesanan.</p>
          <Link
            to="/auth"
            className="inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark"
          >
            Masuk atau daftar
          </Link>
        </div>
      )}

      {loading ? (
        <LoadingState label="Menyiapkan formulir pesanan..." />
      ) : loadError ? (
        <ErrorState message={loadError} />
      ) : service ? (
        <form onSubmit={handleSubmit} className="space-y-6 rounded-lg border border-line bg-surface p-5 sm:p-6">
          <div className="border-b border-line pb-4">
            <p className="text-xs font-semibold text-ink-2">Layanan dipilih</p>
            <p className="text-base font-bold text-ink">{service.judul}</p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ord-date" className="mb-1.5 block text-sm font-semibold text-ink">
                Tanggal pengerjaan
              </label>
              <input
                id="ord-date"
                type="date"
                required
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm text-ink"
              />
            </div>
            <div>
              <label htmlFor="ord-time" className="mb-1.5 block text-sm font-semibold text-ink">
                Jam mulai (WIB)
              </label>
              <input
                id="ord-time"
                type="time"
                required
                value={jam}
                onChange={(e) => setJam(e.target.value)}
                className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm text-ink"
              />
            </div>
          </div>

          <div>
            <label htmlFor="ord-mp" className="mb-1.5 block text-sm font-semibold text-ink">
              Titik temu resmi kampus (radius 3 km)
            </label>
            <select
              id="ord-mp"
              required
              value={titikTemuId}
              onChange={(e) => setTitikTemuId(e.target.value)}
              className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm text-ink"
            >
              <option value="">Pilih titik temu</option>
              {meetingPoints.map((mp) => (
                <option key={mp.id} value={mp.id}>
                  {mp.nama}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-ink-2">
              Pesanan di luar zona layanan akan ditolak otomatis oleh sistem.
            </p>
          </div>

          {service.opsis && service.opsis.length > 0 && (
            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold text-ink">Opsi tambahan</legend>
              {service.opsis.map((o) => {
                const checked = selectedOpsis.includes(o.id)
                return (
                  <label
                    key={o.id}
                    className="flex min-h-11 items-center justify-between rounded-lg border border-line px-3.5 text-sm"
                  >
                    <span className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setSelectedOpsis((prev) =>
                            e.target.checked ? [...prev, o.id] : prev.filter((x) => x !== o.id),
                          )
                        }
                        className="h-4 w-4 accent-brand"
                      />
                      <span>{o.nama}</span>
                    </span>
                    <span className="font-semibold">+{formatRupiah(o.harga_tambahan)}</span>
                  </label>
                )
              })}
            </fieldset>
          )}

          <div>
            <label htmlFor="ord-address" className="mb-1.5 block text-sm font-semibold text-ink">
              Detail lokasi tambahan di sekitar titik temu (opsional)
            </label>
            <input
              id="ord-address"
              type="text"
              value={alamat}
              onChange={(e) => setAlamat(e.target.value)}
              placeholder="Contoh: Lobi depan Perpustakaan lantai 1"
              className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm text-ink"
            />
          </div>

          <div>
            <label htmlFor="ord-notes" className="mb-1.5 block text-sm font-semibold text-ink">
              Catatan kebutuhan
            </label>
            <textarea
              id="ord-notes"
              rows={3}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Tuliskan spesifikasi, ukuran, atau detail hasil yang diharapkan"
              className="w-full rounded-lg border border-line-strong bg-canvas p-3 text-sm text-ink"
            />
          </div>

          <div>
            <label htmlFor="ord-photos" className="mb-1.5 block text-sm font-semibold text-ink">
              Foto referensi kebutuhan (opsional, maks. 5 foto, 5 MB/foto)
            </label>
            <input
              id="ord-photos"
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => setFotoFiles(Array.from(e.target.files || []).slice(0, 5))}
              className="block w-full rounded-lg border border-line-strong bg-canvas p-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="ord-voucher" className="mb-1.5 block text-sm font-semibold text-ink">
              Kode voucher (opsional)
            </label>
            <input
              id="ord-voucher"
              type="text"
              value={voucherCode}
              onChange={(e) => setVoucherCode(e.target.value)}
              placeholder={isDemoModeEnabled() ? 'Coba kode uji: KAMPUS5K' : 'Masukkan kode voucher bila ada'}
              className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm text-ink"
            />
          </div>

          {/* Cost Breakdown */}
          <div className="space-y-2 border-t border-line pt-4 text-sm">
            <div className="flex justify-between text-ink-2">
              <span>Harga jasa</span>
              <span>{formatRupiah(service.harga)}</span>
            </div>
            {extraCost > 0 && (
              <div className="flex justify-between text-ink-2">
                <span>Opsi tambahan</span>
                <span>{formatRupiah(extraCost)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-line pt-2 text-base font-bold text-ink">
              <span>Estimasi total (sebelum biaya gateway/voucher)</span>
              <span className="text-brand">{formatRupiah(subtotal)}</span>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-lg bg-brand-soft p-3 text-xs text-brand">
            <ShieldCheckIcon size={16} className="mt-0.5" />
            <span>
              Penyedia memiliki batas waktu 15 menit untuk menerima pesanan. Setelah diterima, kamu dapat menyelesaikan pembayaran melalui payment gateway dalam 60 menit.
            </span>
          </div>

          {submitError && (
            <div role="alert" className="rounded-lg bg-err-bg px-4 py-3 text-sm font-medium text-err-text">
              {submitError}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !user}
            className="min-h-12 w-full rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
          >
            {submitting ? 'Membuat pesanan...' : 'Konfirmasi pesanan'}
          </button>
        </form>
      ) : null}
    </div>
  )
}
