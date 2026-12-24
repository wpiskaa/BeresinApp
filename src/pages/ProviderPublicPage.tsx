import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronLeftIcon, ShieldCheckIcon } from '../components/Icons'
import { MotionReveal } from '../components/MotionReveal'
import { formatUnitLabel, StatusTag } from '../components/StatusTag'
import { EmptyState, ErrorState, LoadingState } from '../components/UiStates'
import { apiRequest, ApiError, formatDateWib, formatRupiah, resolveMediaUrl } from '../lib/api'
import { useAuth } from '../lib/auth-context'

interface PublicProviderProfile {
  id: string
  nama?: string
  nama_tampilan?: string
  bio?: string | null
  foto_url?: string | null
  status_verifikasi?: string
  rating_rata?: number
  jumlah_ulasan?: number
  jumlah_selesai?: number
  skor_keandalan?: number
  jasas?: Array<{ id: string; judul: string; harga: number; satuan?: string; foto_utama?: string | null }>
  jasa?: Array<{ id: string; judul: string; harga: number; satuan?: string; foto_utama?: string | null }>
  portofolios?: Array<{ id: string; judul: string; deskripsi?: string; foto_url?: string }>
  portofolio?: Array<{ id: string; judul: string; deskripsi?: string; foto_url?: string }>
  ulasans?: Array<{ id: string; rating: number; komentar?: string; created_at?: string; dibuat_pada?: string; penulis?: { nama?: string } }>
  ulasan?: Array<{ id: string; rating: number; komentar?: string; created_at?: string; dibuat_pada?: string; penulis?: { nama?: string } }>
}

export function ProviderPublicPage() {
  const { userId } = useParams<{ userId: string }>()
  const { user } = useAuth()
  const [provider, setProvider] = useState<PublicProviderProfile | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [showReport, setShowReport] = useState(false)
  const [reportCat, setReportCat] = useState('layanan_terlarang')
  const [reportDesc, setReportDesc] = useState('')
  const [reportFile, setReportFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const submitLock = useRef(false)
  const [notice, setNotice] = useState<string | null>(null)

  const loadProvider = useCallback(async () => {
    if (!userId) return
    setLoading(true)
    setError(null)
    setNotFound(false)
    try {
      const res = await apiRequest<PublicProviderProfile>(`/providers/${userId}`)
      if (res.data) {
        setProvider({
          ...res.data,
          jasas: res.data.jasas || res.data.jasa || [],
          portofolios: res.data.portofolios || res.data.portofolio || [],
          ulasans: res.data.ulasans || res.data.ulasan || [],
        })
      } else {
        setProvider(null)
        setNotFound(true)
      }
    } catch (err) {
      if (
        err instanceof ApiError &&
        (err.status === 404 || /tidak ditemukan|not found/i.test(err.message))
      ) {
        setProvider(null)
        setNotFound(true)
      } else {
        setError(err instanceof ApiError ? err.message : 'Gagal memuat profil publik penyedia.')
      }
    } finally {
      setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    void loadProvider()
  }, [loadProvider])

  async function submitReport(e: React.FormEvent) {
    e.preventDefault()
    if (submitLock.current || !userId || reportDesc.trim().length < 20) {
      setNotice('Uraian laporan minimal 20 karakter.')
      return
    }
    submitLock.current = true
    setBusy(true)
    setNotice(null)
    try {
      const fd = new FormData()
      fd.append('terlapor_id', userId)
      fd.append('kategori', reportCat)
      fd.append('uraian', reportDesc.trim())
      if (reportFile) fd.append('bukti', reportFile)
      const res = await apiRequest('/reports', { method: 'POST', body: fd })
      setReportDesc('')
      setReportFile(null)
      setShowReport(false)
      setNotice(res.message || 'Laporan pelanggaran diterima dan masuk antrean Admin.')
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Gagal mengirim laporan pelanggaran.')
    } finally {
      submitLock.current = false
      setBusy(false)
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
        <LoadingState label="Memuat profil publik penyedia..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadProvider()} />
      ) : notFound || !provider ? (
        user && user.id === userId ? (
          <div className="space-y-5 max-w-3xl">
            <section className="rounded-2xl border border-line bg-surface p-6 space-y-5">
              <div className="flex flex-wrap items-center gap-4">
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full border-2 border-brand/30 bg-subtle flex items-center justify-center text-base font-bold text-ink-2">
                  {resolveMediaUrl(user.foto_url) ? (
                    <img
                      src={resolveMediaUrl(user.foto_url) || ''}
                      alt={user.nama}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span>{(user.nama || 'BR').slice(0, 2).toUpperCase()}</span>
                  )}
                </div>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-xl font-bold tracking-tight text-ink">{user.nama}</h1>
                    <StatusTag label="Pratinjau Profil Publik" tone="neutral" />
                  </div>
                  <p className="text-xs text-ink-2">{user.email}</p>
                </div>
              </div>

              {user.bio && <p className="text-sm leading-relaxed text-ink-2">{user.bio}</p>}

              <div className="rounded-xl border border-brand/25 bg-brand-soft/60 p-4 text-xs leading-relaxed text-brand space-y-1">
                <p className="font-bold">Etalase publik penyedia kamu belum aktif</p>
                <p className="text-ink-2">
                  Selesaikan verifikasi KTM dan publikasikan keahlian pertamamu di Workspace Penyedia agar halaman profil publik ini dapat dilihat mahasiswa lain.
                </p>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <Link
                  to="/penyedia"
                  className="beresin-glossy-btn inline-flex min-h-10 items-center rounded-xl px-4 text-xs sm:text-sm font-semibold text-white"
                >
                  Buka Workspace Penyedia
                </Link>
                <Link
                  to="/profil"
                  className="inline-flex min-h-10 items-center rounded-xl border border-line-strong bg-surface px-4 text-xs sm:text-sm font-semibold text-ink hover:bg-subtle"
                >
                  Kembali ke Akun & Profil
                </Link>
              </div>
            </section>
          </div>
        ) : (
          <EmptyState
            title="Profil penyedia belum tersedia"
            description="Akun penyedia ini belum mengaktifkan etalase publik atau sedang tidak aktif."
          />
        )
      ) : (
        <div className="space-y-8">
          <section className="rounded-lg border border-line bg-surface p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full border border-line bg-subtle flex items-center justify-center text-base font-bold text-ink-2">
                  {resolveMediaUrl(provider.foto_url) ? (
                    <img
                      src={resolveMediaUrl(provider.foto_url) || ''}
                      alt={provider.nama_tampilan || provider.nama || 'Penyedia'}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span>{(provider.nama_tampilan || provider.nama || 'BR').slice(0, 2).toUpperCase()}</span>
                  )}
                </div>
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-2xl font-bold tracking-tight text-ink">
                      {provider.nama_tampilan || provider.nama || 'Penyedia Kampus'}
                    </h1>
                    {(provider.status_verifikasi === 'DISETUJUI' || provider.status_verifikasi === 'terverifikasi') && (
                      <StatusTag label="Terverifikasi KTM" tone="ok" showLiveDot />
                    )}
                  </div>
                  {provider.bio && <p className="max-w-2xl text-sm text-ink-2">{provider.bio}</p>}
                  <div className="flex flex-wrap gap-4 pt-1 text-xs text-ink-2">
                    <span>Rating rata-rata: <strong className="text-ink">{provider.rating_rata ?? '-'}</strong></span>
                    <span>Pesanan selesai: <strong className="text-ink">{provider.jumlah_selesai ?? 0}</strong></span>
                    <span>Skor keandalan: <strong className="text-ink">{provider.skor_keandalan ?? '-'}</strong></span>
                  </div>
                </div>
              </div>

              {user && user.id !== provider.id && (
                <button
                  type="button"
                  onClick={() => setShowReport((v) => !v)}
                  className="min-h-10 rounded-lg border border-line-strong px-3.5 text-xs font-semibold text-ink-2 hover:text-err-text"
                >
                  Laporkan akun
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 rounded-lg bg-brand-soft px-3.5 py-2.5 text-xs text-brand">
              <ShieldCheckIcon size={15} />
              <span>Data pribadi KTM penyedia disamarkan sesuai UU PDP dan hanya digunakan untuk verifikasi internal Admin.</span>
            </div>

            {notice && (
              <div role="status" className="rounded-lg bg-brand-soft px-4 py-3 text-sm font-medium text-brand">
                {notice}
              </div>
            )}

            {showReport && user && (
              <form onSubmit={submitReport} className="rounded-lg border border-[#FECDD3] bg-canvas p-4 space-y-3">
                <h2 className="text-sm font-bold text-err-text">Laporkan pelanggaran akun</h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="pr-rep-cat" className="mb-1 block text-xs font-semibold text-ink">
                      Kategori pelanggaran
                    </label>
                    <select
                      id="pr-rep-cat"
                      value={reportCat}
                      onChange={(e) => setReportCat(e.target.value)}
                      className="min-h-10 w-full rounded-lg border border-line-strong bg-surface px-3 text-xs"
                    >
                      <option value="layanan_terlarang">Menawarkan layanan terlarang</option>
                      <option value="transaksi_luar_platform">Ajakan bayar di luar platform</option>
                      <option value="penipuan">Dugaan penipuan atau identitas palsu</option>
                      <option value="lainnya">Pelanggaran S&K lainnya</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="pr-rep-file" className="mb-1 block text-xs font-semibold text-ink">
                      Bukti pendukung (opsional, maks. 10 MB)
                    </label>
                    <input
                      id="pr-rep-file"
                      type="file"
                      onChange={(e) => setReportFile(e.target.files?.[0] || null)}
                      className="block w-full rounded-lg border border-line-strong bg-surface p-2 text-xs"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="pr-rep-desc" className="mb-1 block text-xs font-semibold text-ink">
                    Uraian kejadian (min. 20 karakter)
                  </label>
                  <textarea
                    id="pr-rep-desc"
                    rows={3}
                    required
                    minLength={20}
                    value={reportDesc}
                    onChange={(e) => setReportDesc(e.target.value)}
                    className="w-full rounded-lg border border-line-strong bg-surface p-2.5 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-10 rounded-lg bg-err-text px-4 text-xs font-semibold text-white disabled:opacity-50"
                >
                  Kirim laporan ke Admin
                </button>
              </form>
            )}
          </section>

          {/* Active Services */}
          <MotionReveal>
            <section className="space-y-3">
              <h2 className="text-base font-bold text-ink">
                Layanan aktif ({provider.jasas?.length ?? 0})
              </h2>
              {!provider.jasas || provider.jasas.length === 0 ? (
                <EmptyState
                  variant="briefcase"
                  title="Belum ada layanan aktif"
                  description="Penyedia ini sedang tidak memiliki layanan aktif yang tayang di katalog."
                />
              ) : (
                <div className="divide-y divide-line rounded-lg border border-line bg-surface">
                  {provider.jasas.map((svc) => (
                    <div key={svc.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                      <div>
                        <Link
                          to={`/jasa/${svc.id}`}
                          className="text-sm font-bold text-ink hover:text-brand hover:underline"
                        >
                          {svc.judul}
                        </Link>
                        <p className="text-xs text-ink-2">
                          {formatRupiah(svc.harga)} / {formatUnitLabel(svc.satuan)}
                        </p>
                      </div>
                      <Link
                        to={`/jasa/${svc.id}`}
                        className="beresin-tap inline-flex min-h-10 items-center rounded-lg border border-line-strong px-3.5 text-xs font-semibold text-ink hover:bg-subtle"
                      >
                        Lihat detail
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </MotionReveal>

          {/* Portfolio */}
          {provider.portofolios && provider.portofolios.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base font-bold text-ink">Portofolio karya ({provider.portofolios.length})</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {provider.portofolios.map((pf) => (
                  <article key={pf.id} className="overflow-hidden rounded-lg border border-line bg-surface">
                    {resolveMediaUrl(pf.foto_url) && (
                      <div className="aspect-[16/10] bg-subtle">
                        <img
                          src={resolveMediaUrl(pf.foto_url) || ''}
                          alt={pf.judul}
                          width={360}
                          height={225}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    )}
                    <div className="p-3.5 space-y-1">
                      <h3 className="text-sm font-bold text-ink">{pf.judul}</h3>
                      {pf.deskripsi && <p className="text-xs text-ink-2">{pf.deskripsi}</p>}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* Reviews */}
          {provider.ulasans && provider.ulasans.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base font-bold text-ink">Ulasan pembeli ({provider.ulasans.length})</h2>
              <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
                {provider.ulasans.map((u) => (
                  <li key={u.id} className="p-4 space-y-1">
                    <div className="flex items-center justify-between text-xs text-ink-2">
                      <span className="font-semibold text-ink">
                        {u.penulis?.nama || 'Pembeli'} · {u.rating}/5
                      </span>
                      <span>{formatDateWib(u.dibuat_pada || u.created_at)}</span>
                    </div>
                    {u.komentar && <p className="text-sm text-ink">{u.komentar}</p>}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  )
}
