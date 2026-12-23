import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useFeedback } from '../components/FeedbackProvider'
import { orderStatusTone, StatusTag } from '../components/StatusTag'
import { GoogleMapsLocationInput } from '../components/GoogleMapsPicker'
import { EmptyState, ErrorState, LoadingState } from '../components/UiStates'
import { apiRequest, ApiError, formatDateWib, formatRupiah, getAuthEntryUrl } from '../lib/api'
import { useAuth } from '../lib/auth-context'
import { toWibIsoDateTime, validateFutureDate, validateImageFile, validateMinLength } from '../lib/validation'

interface Category {
  id: string
  nama: string
}

interface OfferItem {
  id: string
  harga: number
  durasi_menit?: number
  catatan?: string
  status?: string
  penyedia?: { nama_tampilan?: string; nama?: string; rating_rata?: number; jumlah_selesai?: number } | null
}

interface ServiceRequestItem {
  id: string
  judul: string
  deskripsi?: string
  anggaran?: number | null
  tenggat?: string
  status?: string
  penawarans?: OfferItem[]
}

export function RequestsPage() {
  const { user } = useAuth()
  const { confirm, toast } = useFeedback()
  const navigate = useNavigate()
  const [requests, setRequests] = useState<ServiceRequestItem[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showCreate, setShowCreate] = useState(false)

  // Form fields (StoreServiceRequestRequest)
  const [judul, setJudul] = useState('')
  const [kategoriId, setKategoriId] = useState('')
  const [deskripsi, setDeskripsi] = useState('')
  const [anggaran, setAnggaran] = useState('')
  const [tenggat, setTenggat] = useState('')
  const [lokasiMaps, setLokasiMaps] = useState('')
  const [recipientName, setRecipientName] = useState('')
  const [fotoFiles, setFotoFiles] = useState<File[]>([])
  const [acceptSchedule, setAcceptSchedule] = useState<Record<string, string>>({})
  const [acceptingOfferId, setAcceptingOfferId] = useState<string | null>(null)
  const [closingRequestId, setClosingRequestId] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const createLock = useRef(false)
  const offerLock = useRef(false)
  const closeLock = useRef(false)
  const [formMsg, setFormMsg] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const catRes = await apiRequest<Category[]>('/categories').catch(() => ({ data: [] as Category[] }))
      setCategories(Array.isArray(catRes.data) ? catRes.data : [])
      if (user) {
        const reqRes = await apiRequest<ServiceRequestItem[]>('/requests')
        const rows = Array.isArray(reqRes.data) ? reqRes.data : []
        const rowsWithOffers = await Promise.all(
          rows.map(async (rq) => {
            try {
              const offerRes = await apiRequest<OfferItem[]>(`/requests/${rq.id}/offers`)
              return { ...rq, penawarans: Array.isArray(offerRes.data) ? offerRes.data : [] }
            } catch {
              return { ...rq, penawarans: [] }
            }
          }),
        )
        setRequests(rowsWithOffers)
      } else {
        setRequests([])
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memuat permintaan keahlian.')
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    void loadData()
  }, [loadData])

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (createLock.current) return
    const errMsg =
      validateMinLength(judul, 5, 'Judul kebutuhan') ||
      validateMinLength(deskripsi, 20, 'Deskripsi detail kebutuhan') ||
      validateFutureDate(tenggat, '23:59', 'Tenggat waktu')
    if (errMsg) {
      setFormMsg(errMsg)
      return
    }
    for (const file of fotoFiles) {
      const imgErr = validateImageFile(file, 5, 'Foto pendukung')
      if (imgErr) {
        setFormMsg(imgErr)
        return
      }
    }
    createLock.current = true
    setSubmitting(true)
    setFormMsg(null)
    try {
      const fd = new FormData()
      fd.append('judul', judul.trim())
      fd.append('kategori_id', kategoriId)
      fd.append('deskripsi', deskripsi.trim())
      fd.append('tenggat', toWibIsoDateTime(tenggat, '23:59'))
      if (anggaran) fd.append('anggaran', anggaran)
      if (lokasiMaps.trim()) fd.append('lokasi', lokasiMaps.trim())
      if (recipientName.trim()) {
        fd.set('deskripsi', `Penerima: ${recipientName.trim()} | ${deskripsi.trim()}`)
      }
      fotoFiles.slice(0, 5).forEach((f) => fd.append('foto[]', f))

      await apiRequest('/requests', { method: 'POST', body: fd })
      setJudul('')
      setDeskripsi('')
      setAnggaran('')
      setLokasiMaps('')
      setRecipientName('')
      setFotoFiles([])
      setShowCreate(false)
      setFormMsg('Permintaan keahlian berhasil dipublikasikan ke penyedia terverifikasi.')
      await loadData()
    } catch (err) {
      setFormMsg(err instanceof ApiError ? err.message : 'Gagal membuat permintaan keahlian.')
    } finally {
      createLock.current = false
      setSubmitting(false)
    }
  }

  async function acceptOffer(reqId: string, offerId: string) {
    if (acceptingOfferId || offerLock.current) return
    const rawSchedule = acceptSchedule[offerId]
    if (!rawSchedule) {
      setFormMsg('Pilih tanggal dan jam mulai pengerjaan sebelum menerima penawaran.')
      return
    }
    const scheduleError = validateFutureDate(
      rawSchedule.slice(0, 10),
      rawSchedule.includes('T') ? rawSchedule.slice(11, 16) : '00:00',
      'Jadwal mulai',
    )
    if (scheduleError) {
      setFormMsg(scheduleError)
      return
    }
    offerLock.current = true
    setAcceptingOfferId(offerId)
    setFormMsg(null)
    try {
      const normalized = toWibIsoDateTime(
        rawSchedule.slice(0, 10),
        rawSchedule.includes('T') ? rawSchedule.slice(11, 16) : '00:00',
      )
      const res = await apiRequest<{ pesanan?: { id?: string }; id?: string }>(
        `/requests/${reqId}/offers/${offerId}/accept`,
        {
          method: 'POST',
          body: { jadwal_mulai: normalized },
        },
      )
      const orderId = res.data?.pesanan?.id || res.data?.id
      if (orderId) navigate(`/pesanan/${orderId}`)
      else await loadData()
    } catch (err) {
      setFormMsg(err instanceof ApiError ? err.message : 'Gagal menerima penawaran.')
    } finally {
      offerLock.current = false
      setAcceptingOfferId(null)
    }
  }

  async function closeRequest(reqId: string) {
    if (closingRequestId || closeLock.current) return
    closeLock.current = true
    try {
      const ok = await confirm({
        title: 'Tutup permintaan keahlian ini?',
        description: 'Setelah ditutup, penyedia keahlian tidak lagi dapat mengirimkan penawaran baru untuk permintaan ini.',
        confirmLabel: 'Ya, Tutup Permintaan',
        cancelLabel: 'Batal',
        danger: true,
      })
      if (!ok) return
      setClosingRequestId(reqId)
      setFormMsg(null)
      const res = await apiRequest(`/requests/${reqId}/close`, {
        method: 'POST',
        body: { alasan: 'Permintaan ditutup oleh pembuat.' },
      })
      const msg = res.message || 'Permintaan keahlian ditutup.'
      setFormMsg(msg)
      toast(msg, 'info')
      await loadData()
    } catch (err) {
      setFormMsg(err instanceof ApiError ? err.message : 'Gagal menutup permintaan.')
    } finally {
      closeLock.current = false
      setClosingRequestId(null)
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-10 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-ink">Permintaan keahlian dan penawaran</h1>
          <p className="text-sm text-ink-2">
            Umumkan kebutuhan bila keahlian belum tersedia di katalog. Maksimal 10 penawaran dari penyedia terverifikasi per permintaan.
          </p>
        </div>
        {user && (
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="min-h-11 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark"
          >
            {showCreate ? 'Tutup formulir' : 'Buat permintaan keahlian'}
          </button>
        )}
      </div>

      {formMsg && (
        <div role="status" className="rounded-lg bg-brand-soft px-4 py-3 text-sm font-medium text-brand">
          {formMsg}
        </div>
      )}

      {showCreate && user && (
        <form onSubmit={handleCreate} className="rounded-lg border border-line bg-surface p-6 space-y-4">
          <h2 className="text-base font-bold text-ink">Buat permintaan keahlian baru</h2>
          <p className="text-xs text-ink-2">
            Isi permintaan divalidasi otomatis terhadap daftar layanan terlarang (joki tugas, skripsi, ujian, atau konten ilegal akan ditolak).
          </p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="req-judul" className="mb-1.5 block text-sm font-semibold text-ink">
                Judul kebutuhan
              </label>
              <input
                id="req-judul"
                type="text"
                required
                value={judul}
                onChange={(e) => setJudul(e.target.value)}
                placeholder="Contoh: Butuh fotografer dokumentasi wisuda area masjid kampus"
                className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm"
              />
            </div>

            <div>
              <label htmlFor="req-cat" className="mb-1.5 block text-sm font-semibold text-ink">
                Kategori
              </label>
              <select
                id="req-cat"
                required
                value={kategoriId}
                onChange={(e) => setKategoriId(e.target.value)}
                className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm"
              >
                <option value="">
                  {categories.length === 0 ? 'Kategori server belum tersedia' : 'Pilih kategori'}
                </option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nama}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <GoogleMapsLocationInput
                id="req-lokasi-maps"
                label="Lokasi pertemuan"
                value={lokasiMaps}
                onChange={setLokasiMaps}
                supportRecipientMode
                recipientName={recipientName}
                onRecipientNameChange={setRecipientName}
                autoDetectGps
              />
            </div>

            <div>
              <label htmlFor="req-budget" className="mb-1.5 block text-sm font-semibold text-ink">
                Perkiraan anggaran · Rp
              </label>
              <input
                id="req-budget"
                type="number"
                min={0}
                value={anggaran}
                onChange={(e) => setAnggaran(e.target.value)}
                placeholder="Contoh: 150000"
                className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm"
              />
            </div>

            <div>
              <label htmlFor="req-deadline" className="mb-1.5 block text-sm font-semibold text-ink">
                Tenggat waktu
              </label>
              <input
                id="req-deadline"
                type="date"
                required
                value={tenggat}
                onChange={(e) => setTenggat(e.target.value)}
                className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="req-desc" className="mb-1.5 block text-sm font-semibold text-ink">
                Deskripsi detail kebutuhan
              </label>
              <textarea
                id="req-desc"
                rows={3}
                required
                minLength={20}
                value={deskripsi}
                onChange={(e) => setDeskripsi(e.target.value)}
                placeholder="Jelaskan ruang lingkup, durasi, dan hasil yang diinginkan minimal 20 karakter"
                className="w-full rounded-lg border border-line-strong bg-canvas p-3 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="req-photos" className="mb-0.5 block text-sm font-semibold text-ink">
                Foto pendukung
              </label>
              <p className="mb-1.5 text-xs text-ink-2">Opsional · Maksimal 5 foto, ukuran hingga 5 MB per foto.</p>
              <input
                id="req-photos"
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => setFotoFiles(Array.from(e.target.files || []).slice(0, 5))}
                className="block w-full rounded-lg border border-line-strong bg-canvas p-2.5 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="min-h-11 rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
          >
            {submitting ? 'Mengirim permintaan...' : 'Publikasikan permintaan'}
          </button>
        </form>
      )}

      {!user ? (
        <EmptyState
          title="Masuk untuk membuat atau melihat permintaan keahlian"
          description="Permintaan keahlian yang kamu buat hanya ditampilkan kepada penyedia terverifikasi pada kategori dan zona kampus terkait."
          action={
            <a
              href={getAuthEntryUrl()}
              className="inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark"
            >
              Masuk atau daftar
            </a>
          }
        />
      ) : loading ? (
        <LoadingState label="Memuat permintaan keahlian..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadData()} />
      ) : requests.length === 0 ? (
        <EmptyState
          title="Belum ada permintaan keahlian aktif"
          description="Jika layanan yang kamu cari belum tersedia di katalog, buat permintaan agar penyedia di sekitar kampus dapat mengajukan penawaran."
          action={
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="min-h-11 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark"
            >
              Buat permintaan pertama
            </button>
          }
        />
      ) : (
        <div className="space-y-4">
          {requests.map((rq) => (
            <article key={rq.id} className="rounded-lg border border-line bg-surface p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <StatusTag label={rq.status || 'AKTIF'} tone={orderStatusTone(rq.status)} />
                  <h2 className="text-base font-bold text-ink">{rq.judul}</h2>
                  <p className="text-xs text-ink-2">
                    Anggaran: {formatRupiah(rq.anggaran)} · Tenggat: {formatDateWib(rq.tenggat)}
                  </p>
                </div>
                {(rq.status || '').toUpperCase() !== 'DITUTUP' && (
                  <button
                    type="button"
                    disabled={closingRequestId !== null}
                    onClick={() => void closeRequest(rq.id)}
                    className="min-h-9 rounded-lg border border-line-strong px-3 text-xs font-semibold text-ink-2 hover:bg-subtle hover:text-ink disabled:opacity-50"
                  >
                    {closingRequestId === rq.id ? 'Menutup...' : 'Tutup permintaan'}
                  </button>
                )}
              </div>
              {rq.deskripsi && <p className="text-sm text-ink-2">{rq.deskripsi}</p>}

              {rq.penawarans && rq.penawarans.length > 0 && (
                <div className="divide-y divide-line border-t border-line pt-3">
                  {rq.penawarans.map((of) => (
                    <div key={of.id} className="flex flex-wrap items-end justify-between gap-3 py-3">
                      <div className="space-y-0.5">
                        <p className="text-sm font-semibold text-ink">
                          {of.penyedia?.nama_tampilan || of.penyedia?.nama || 'Penyedia Terverifikasi'}
                        </p>
                        <p className="text-xs text-ink-2">
                          {formatRupiah(of.harga)} · Durasi {of.durasi_menit ?? '-'} menit
                        </p>
                        {of.catatan && <p className="text-xs text-ink-2">{of.catatan}</p>}
                      </div>
                      <div className="flex flex-wrap items-end gap-2">
                        <div>
                          <label htmlFor={`acc-dt-${of.id}`} className="mb-1 block text-[11px] font-semibold text-ink-2">
                            Jadwal mulai (WIB)
                          </label>
                          <input
                            id={`acc-dt-${of.id}`}
                            type="datetime-local"
                            value={acceptSchedule[of.id] || ''}
                            onChange={(e) =>
                              setAcceptSchedule((prev) => ({ ...prev, [of.id]: e.target.value }))
                            }
                            className="min-h-10 rounded-lg border border-line-strong bg-canvas px-2.5 text-xs text-ink"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={acceptingOfferId !== null}
                          onClick={() => void acceptOffer(rq.id, of.id)}
                          className="min-h-10 rounded-lg bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
                        >
                          {acceptingOfferId === of.id ? 'Memproses...' : 'Terima penawaran'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
