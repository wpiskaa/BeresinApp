import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ChevronLeftIcon, ShieldCheckIcon } from '../components/Icons'
import { GoogleMapsLocationInput } from '../components/GoogleMapsPicker'
import { BookingStepper } from '../components/OrderStepper'
import { ErrorState, LoadingState } from '../components/UiStates'
import { apiRequest, ApiError, formatRupiah, getAuthEntryUrl } from '../lib/api'
import { useAuth } from '../lib/auth-context'
import { toWibIsoDateTime, validateFutureDate, validateImageFile } from '../lib/validation'

interface ServiceOption {
  id: string | number
  nama: string
  harga_tambahan?: number
  harga?: number
}

interface ServiceInfo {
  id: string
  judul: string
  harga: number
  satuan?: string
  opsis?: Array<{ id: string; nama: string; harga_tambahan?: number; harga?: number }>
  opsi?: ServiceOption[]
  area?: Array<{ titik_temu?: { id: string; nama: string } | null } | null>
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

  const [tanggal, setTanggal] = useState(() => new Date(Date.now() + 86400000).toISOString().slice(0, 10))
  const [jam, setJam] = useState('14:00')
  const [titikTemuId, setTitikTemuId] = useState('')
  const [selectedOpsis, setSelectedOpsis] = useState<string[]>([])
  const [catatan, setCatatan] = useState('')
  const [voucherCode, setVoucherCode] = useState('')
  const [alamat, setAlamat] = useState('')
  const [recipientName, setRecipientName] = useState('')
  const [fotoFiles, setFotoFiles] = useState<File[]>([])
  const [submitting, setSubmitting] = useState(false)
  const submitLock = useRef(false)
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
        const detail = svcRes.data
        const options = (detail.opsis || detail.opsi || []).map((option) => ({
          ...option,
          id: String(option.id),
        }))
        setService({ ...detail, opsis: options })
        const mps = Array.isArray(mpRes.data) ? mpRes.data : []
        const areaIds = detail.area
          ? new Set(
              detail.area
                .map((area) => area?.titik_temu?.id)
                .filter((id): id is string => Boolean(id)),
            )
          : null
        const availablePoints = areaIds ? mps.filter((point) => areaIds.has(point.id)) : mps
        setMeetingPoints(availablePoints)
        setTitikTemuId(availablePoints[0]?.id || '')
      } catch (err) {
        setLoadError(err instanceof ApiError ? err.message : 'Gagal memuat data pemesanan.')
      } finally {
        setLoading(false)
      }
    })()
  }, [serviceId])

  const extraCost = (service?.opsis || [])
    .filter((o) => selectedOpsis.includes(o.id))
    .reduce((acc, o) => acc + (o.harga_tambahan ?? o.harga ?? 0), 0)
  const subtotal = (service?.harga || 0) + extraCost

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (submitting || submitLock.current) return
    const dateErr = validateFutureDate(tanggal, jam, 'Jadwal pengerjaan')
    if (dateErr) {
      setSubmitError(dateErr)
      return
    }
    if (!serviceId || !titikTemuId) {
      setSubmitError('Pilih titik temu yang termasuk area layanan sebelum melanjutkan.')
      return
    }
    for (const file of fotoFiles) {
      const imgErr = validateImageFile(file, 5, 'Foto referensi')
      if (imgErr) {
        setSubmitError(imgErr)
        return
      }
    }
    submitLock.current = true
    setSubmitting(true)
    setSubmitError(null)
    try {
      const fd = new FormData()
      fd.append('jasa_id', serviceId)
      fd.append('jadwal_mulai', toWibIsoDateTime(tanggal, jam))
      fd.append('titik_temu_id', titikTemuId)
      selectedOpsis.forEach((oid) => fd.append('opsi_ids[]', oid))
      const combinedNotes = [
        recipientName.trim() ? `Penerima layanan: ${recipientName.trim()}` : '',
        catatan.trim(),
      ]
        .filter(Boolean)
        .join(' | ')
      if (combinedNotes) fd.append('catatan', combinedNotes)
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
      submitLock.current = false
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-10 sm:py-8 space-y-6">
      <div className="flex items-center justify-between">
        <Link
          to={serviceId ? `/jasa/${serviceId}` : '/'}
          className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-ink-2 hover:text-ink"
        >
          <ChevronLeftIcon size={18} />
          Kembali ke detail keahlian
        </Link>
        <span className="text-xs font-semibold text-ink-2">Langkah 2 dari 4</span>
      </div>

      <BookingStepper currentStep={2} />

      <h1 className="text-2xl font-bold tracking-tight text-ink">Formulir pesanan dan ringkasan biaya</h1>

      {!user && (
        <div className="rounded-lg border border-line bg-surface p-5 space-y-3">
          <p className="text-sm text-ink-2">Kamu harus masuk ke akun terlebih dahulu sebelum membuat pesanan.</p>
          <a
            href={getAuthEntryUrl()}
            className="inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark"
          >
            Masuk atau daftar
          </a>
        </div>
      )}

      {loading ? (
        <LoadingState label="Menyiapkan formulir pesanan..." />
      ) : loadError ? (
        <ErrorState message={loadError} />
      ) : service ? (
        <form onSubmit={handleSubmit} className="space-y-6 rounded-3xl border border-line bg-surface p-5 sm:p-7 beresin-card">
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
                Jam mulai · WIB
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
            <label htmlFor="ord-meeting-point" className="mb-1.5 block text-sm font-semibold text-ink">
              Titik temu
            </label>
            <select
              id="ord-meeting-point"
              required
              value={titikTemuId}
              onChange={(e) => setTitikTemuId(e.target.value)}
              className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm text-ink"
            >
              <option value="">Pilih titik temu</option>
              {meetingPoints.map((point) => (
                <option key={point.id} value={point.id}>
                  {point.nama}{point.alamat ? ` — ${point.alamat}` : ''}
                </option>
              ))}
            </select>
            {meetingPoints.length === 0 && (
              <p role="alert" className="mt-2 text-xs text-err-text">
                Belum ada titik temu yang termasuk area layanan ini. Hubungi penyedia atau pilih keahlian lain.
              </p>
            )}
          </div>

          <GoogleMapsLocationInput
            id="ord-address"
            label="Alamat tambahan / lokasi Google Maps (opsional)"
            value={alamat}
            onChange={setAlamat}
            supportRecipientMode
            recipientName={recipientName}
            onRecipientNameChange={setRecipientName}
            autoDetectGps
            placeholder="Ketik alamat atau nama tempat sesuai Google Maps..."
          />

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
                    <span className="font-semibold">+{formatRupiah(o.harga_tambahan ?? o.harga ?? 0)}</span>
                  </label>
                )
              })}
            </fieldset>
          )}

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
            <label htmlFor="ord-photos" className="mb-0.5 block text-sm font-semibold text-ink">
              Foto referensi kebutuhan
            </label>
            <p className="mb-1.5 text-xs text-ink-2">Opsional · Maksimal 5 foto, ukuran hingga 5 MB per foto.</p>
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
              Kode voucher · opsional
            </label>
            <input
              id="ord-voucher"
              type="text"
              value={voucherCode}
              onChange={(e) => setVoucherCode(e.target.value)}
              placeholder="Masukkan kode voucher bila ada"
              className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm text-ink"
            />
          </div>

          {/* Cost Breakdown */}
          <div className="space-y-2 border-t border-line pt-4 text-sm">
            <div className="flex justify-between text-ink-2">
              <span>Harga keahlian</span>
              <span>{formatRupiah(service.harga)}</span>
            </div>
            {extraCost > 0 && (
              <div className="flex justify-between text-ink-2">
                <span>Opsi tambahan</span>
                <span>{formatRupiah(extraCost)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-line pt-2 text-base font-bold text-ink">
              <span>Estimasi total sebelum biaya gateway</span>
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
            disabled={submitting || !user || !titikTemuId}
            className="beresin-glossy-btn min-h-12 w-full rounded-full px-5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {submitting ? 'Membuat pesanan...' : 'Konfirmasi pesanan'}
          </button>
        </form>
      ) : null}
    </div>
  )
}
