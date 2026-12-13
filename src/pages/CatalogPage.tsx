import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CampusHeroArt, CampusPosterStrip } from '../components/CampusArt'
import { PinIcon, SearchIcon, ShieldCheckIcon, SlidersIcon } from '../components/Icons'
import { StatusTag } from '../components/StatusTag'
import { EmptyState, ErrorState, LoadingState } from '../components/UiStates'
import { apiRequest, ApiError, formatRupiah } from '../lib/api'

interface Category {
  id: string
  nama: string
  slug?: string
  jasa_aktif_count?: number
}

interface MeetingPoint {
  id: string
  nama: string
  alamat?: string
}

interface ServiceItem {
  id: string
  judul: string
  deskripsi?: string
  harga: number
  satuan?: string
  durasi_menit?: number
  harga_termasuk_biaya?: boolean
  foto_utama?: string | null
  fotos?: Array<{ url?: string }>
  kategori?: { id?: string; nama?: string } | null
  penyedia?: {
    id?: string
    user_id?: string
    nama_tampilan?: string
    nama?: string
    status_verifikasi?: string
    rating_rata?: number
    jumlah_ulasan?: number
    skor_keandalan?: number
  } | null
  jarak_meter?: number | null
}

interface ServiceStatusInfo {
  gateway?: { vendor?: string; sehat?: boolean }
}

interface AnnouncementItem {
  id: string
  judul?: string
  isi?: string
}

export function CatalogPage() {
  const [categories, setCategories] = useState<Category[]>([])
  const [meetingPoints, setMeetingPoints] = useState<MeetingPoint[]>([])
  const [services, setServices] = useState<ServiceItem[]>([])
  const [gatewayStatus, setGatewayStatus] = useState<ServiceStatusInfo | null>(null)
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([])
  const [dismissedAnn, setDismissedAnn] = useState(false)

  const [q, setQ] = useState('')
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [kategori, setKategori] = useState('')
  const [titikTemu, setTitikTemu] = useState('')
  const [sort, setSort] = useState('relevansi')
  const [hargaMax, setHargaMax] = useState('')
  const [jarakMax, setJarakMax] = useState('')
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null)
  const [geoMsg, setGeoMsg] = useState<string | null>(null)
  const [tersediaHariIni, setTersediaHariIni] = useState(false)
  const [terverifikasi, setTerverifikasi] = useState(true)
  const [showMobileFilter, setShowMobileFilter] = useState(false)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [total, setTotal] = useState<number>(0)

  useEffect(() => {
    void (async () => {
      try {
        const [catRes, mpRes, stRes, annRes] = await Promise.allSettled([
          apiRequest<Category[]>('/categories'),
          apiRequest<MeetingPoint[]>('/meeting-points'),
          apiRequest<ServiceStatusInfo>('/status'),
          apiRequest<AnnouncementItem[]>('/announcements'),
        ])
        if (catRes.status === 'fulfilled' && Array.isArray(catRes.value.data)) {
          setCategories(catRes.value.data)
        }
        if (mpRes.status === 'fulfilled' && Array.isArray(mpRes.value.data)) {
          setMeetingPoints(mpRes.value.data)
        }
        if (stRes.status === 'fulfilled' && stRes.value.data) {
          setGatewayStatus(stRes.value.data)
        }
        if (annRes.status === 'fulfilled' && Array.isArray(annRes.value.data)) {
          setAnnouncements(annRes.value.data)
        }
      } catch {
        // Non-blocking metadata
      }
    })()
  }, [])

  // Debounced keyword suggestions from GET /services/suggestions
  useEffect(() => {
    const trimmed = q.trim()
    if (trimmed.length < 2) {
      setSuggestions([])
      return
    }
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const res = await apiRequest<unknown[]>('/services/suggestions', { query: { q: trimmed } })
          if (Array.isArray(res.data)) {
            const labels = res.data
              .map((item) => (typeof item === 'string' ? item : String((item as Record<string, unknown>)?.judul || '')))
              .filter(Boolean)
              .slice(0, 5)
            setSuggestions(labels)
          }
        } catch {
          setSuggestions([])
        }
      })()
    }, 250)
    return () => window.clearTimeout(timer)
  }, [q])

  const fetchServices = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await apiRequest<ServiceItem[]>('/services', {
        query: {
          q: q.trim() || undefined,
          kategori: kategori || undefined,
          titik_temu: titikTemu || undefined,
          harga_max: hargaMax || undefined,
          jarak_max: coords && jarakMax ? jarakMax : undefined,
          lat: coords ? coords.lat : undefined,
          lng: coords ? coords.lng : undefined,
          tersedia_hari_ini: tersediaHariIni ? 1 : undefined,
          terverifikasi: terverifikasi ? 1 : undefined,
          sort,
          per_page: 20,
        },
      })
      const rows = Array.isArray(res.data) ? res.data : []
      setServices(rows)
      setTotal(res.meta?.total ?? rows.length)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memuat daftar jasa.')
    } finally {
      setLoading(false)
    }
  }, [q, kategori, titikTemu, hargaMax, jarakMax, coords, tersediaHariIni, terverifikasi, sort])

  useEffect(() => {
    void fetchServices()
  }, [fetchServices])

  function requestLocation() {
    if (!('geolocation' in navigator)) {
      setGeoMsg('Peramban tidak mendukung deteksi lokasi.')
      return
    }
    setGeoMsg('Mengambil koordinat lokasi kampus...')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        })
        setJarakMax((prev) => prev || '3')
        setGeoMsg('Lokasi aktif. Jarak dihitung dari posisimu.')
      },
      () => {
        setGeoMsg('Izin lokasi ditolak. Kamu tetap bisa memilih titik temu resmi di atas.')
      },
      { timeout: 8000 },
    )
  }

  function handleResetFilters() {
    setQ('')
    setSuggestions([])
    setKategori('')
    setTitikTemu('')
    setHargaMax('')
    setJarakMax('')
    setCoords(null)
    setGeoMsg(null)
    setTersediaHariIni(false)
    setTerverifikasi(true)
    setSort('relevansi')
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10 space-y-8">
      {/* Live Admin Announcements Banner (only rendered when backend returns active announcements) */}
      {!dismissedAnn && announcements.length > 0 && (
        <div
          role="region"
          aria-label="Pengumuman resmi"
          className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-brand/30 bg-brand-soft px-4 py-3 text-xs text-ink"
        >
          <div className="space-y-0.5">
            <p className="font-bold text-brand">{announcements[0].judul || 'Pengumuman Beresin'}</p>
            {announcements[0].isi && <p className="text-ink-2">{announcements[0].isi}</p>}
          </div>
          <button
            type="button"
            onClick={() => setDismissedAnn(true)}
            className="font-semibold text-brand hover:underline"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Lively Editorial Hero Card with Animated Campus Illustration */}
      <section className="animate-beresin-fade-up rounded-2xl border border-line bg-surface p-5 sm:p-8 space-y-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-bold uppercase tracking-wider text-brand">
                Marketplace Jasa Mahasiswa & Sekitar Kampus
              </p>
              {gatewayStatus?.gateway && (
                <StatusTag
                  label={
                    gatewayStatus.gateway.sehat
                      ? `Gateway ${gatewayStatus.gateway.vendor || 'aktif'} normal`
                      : 'Gateway sedang gangguan'
                  }
                  tone={gatewayStatus.gateway.sehat ? 'ok' : 'err'}
                  showLiveDot={Boolean(gatewayStatus.gateway.sehat)}
                />
              )}
            </div>

            <div className="space-y-2">
              <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl lg:text-[34px] lg:leading-tight">
                Cari jasa mahasiswa terpercaya, ketemuan di titik Google Maps pilihanmu
              </h1>
              <p className="text-sm leading-relaxed text-ink-2 sm:text-base">
                Desain, cetak jilid, dokumentasi, tutor belajar, hingga servis laptop oleh mahasiswa terverifikasi KTM. Bebas pilih titik temu dalam atau luar kampus dengan perlindungan escrow.
              </p>
            </div>

            {/* Search & Filter Trigger Row */}
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void fetchServices()
              }}
              className="flex flex-col gap-2.5 sm:flex-row"
            >
              <div className="relative flex-1">
                <label htmlFor="catalog-search" className="sr-only">
                  Kata kunci jasa
                </label>
                <SearchIcon
                  size={18}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted"
                />
                <input
                  id="catalog-search"
                  type="search"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Cari jasa desain, cetak jilid, dokumentasi, tutor, servis laptop..."
                  className="min-h-12 w-full rounded-lg border border-line-strong bg-canvas pl-10 pr-4 text-sm text-ink placeholder:text-ink-muted"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="min-h-12 flex-1 sm:flex-none rounded-lg bg-brand px-6 text-sm font-semibold text-white hover:bg-brand-dark"
                >
                  Cari jasa
                </button>
                <button
                  type="button"
                  onClick={() => setShowMobileFilter((v) => !v)}
                  aria-expanded={showMobileFilter}
                  className="inline-flex min-h-12 items-center gap-2 rounded-lg border border-line-strong bg-surface px-4 text-sm font-semibold text-ink hover:bg-subtle lg:hidden"
                >
                  <SlidersIcon size={16} />
                  <span>Filter</span>
                </button>
              </div>
            </form>

            {suggestions.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs" aria-label="Saran pencarian">
                <span className="font-medium text-ink-2">Saran:</span>
                {suggestions.map((sg) => (
                  <button
                    key={sg}
                    type="button"
                    onClick={() => {
                      setQ(sg)
                      setSuggestions([])
                    }}
                    className="min-h-8 rounded-md border border-line bg-canvas px-2.5 font-medium text-ink hover:border-brand hover:text-brand"
                  >
                    {sg}
                  </button>
                ))}
              </div>
            )}
          </div>

          <CampusHeroArt />
        </div>

        {/* Category Horizontal Strip */}
        {categories.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-5" role="tablist" aria-label="Kategori jasa">
            <button
              type="button"
              role="tab"
              aria-selected={kategori === ''}
              onClick={() => setKategori('')}
              className={`min-h-10 rounded-lg border px-3.5 text-xs font-semibold transition-colors ${
                kategori === ''
                  ? 'border-brand bg-brand text-white'
                  : 'border-line bg-canvas text-ink-2 hover:border-brand/40 hover:text-ink'
              }`}
            >
              Semua kategori
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={kategori === cat.id}
                onClick={() => setKategori(cat.id)}
                className={`min-h-10 rounded-lg border px-3.5 text-xs font-semibold transition-colors ${
                  kategori === cat.id
                    ? 'border-brand bg-brand text-white'
                    : 'border-line bg-canvas text-ink-2 hover:border-brand/40 hover:text-ink'
                }`}
              >
                {cat.nama}
                {typeof cat.jasa_aktif_count === 'number' ? ` (${cat.jasa_aktif_count})` : ''}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* 3 Editorial Campaign Posters */}
      <CampusPosterStrip />

      {/* Main Content: Left Filter Rail (Desktop) + Flat Hairline Service List */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[260px_1fr]">
        <aside
          aria-label="Penyaring katalog"
          className={`${showMobileFilter ? 'block' : 'hidden'} lg:block space-y-6`}
        >
          <div className="space-y-5 rounded-lg border border-line bg-surface p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-ink">Penyaring</h2>
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-xs font-semibold text-brand hover:underline"
              >
                Reset
              </button>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="filter-meeting-point" className="block text-xs font-semibold text-ink-2">
                Titik temu terdekat
              </label>
              <select
                id="filter-meeting-point"
                value={titikTemu}
                onChange={(e) => setTitikTemu(e.target.value)}
                className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm text-ink"
              >
                <option value="">Semua titik temu (radius 3 km)</option>
                {meetingPoints.map((mp) => (
                  <option key={mp.id} value={mp.id}>
                    {mp.nama}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="filter-price-max" className="block text-xs font-semibold text-ink-2">
                Batas harga maksimal (Rp)
              </label>
              <input
                id="filter-price-max"
                type="number"
                min={0}
                step={5000}
                value={hargaMax}
                onChange={(e) => setHargaMax(e.target.value)}
                placeholder="Contoh: 100000"
                className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm text-ink"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="filter-sort" className="block text-xs font-semibold text-ink-2">
                Urutkan hasil
              </label>
              <select
                id="filter-sort"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm text-ink"
              >
                <option value="relevansi">Relevansi</option>
                <option value="harga_asc">Harga terendah</option>
                <option value="harga_desc">Harga tertinggi</option>
                <option value="rating_desc">Rating tertinggi</option>
                <option value="jarak">Jarak terdekat</option>
                <option value="terlaris">Paling banyak dipesan</option>
              </select>
            </div>

            <div className="space-y-2 border-t border-line pt-4">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="filter-radius" className="text-xs font-semibold text-ink-2">
                  Radius jarak (GPS)
                </label>
                {coords && (
                  <button
                    type="button"
                    onClick={() => {
                      setCoords(null)
                      setJarakMax('')
                      setGeoMsg(null)
                    }}
                    className="text-[11px] font-semibold text-ink-2 hover:text-err-text"
                  >
                    Matikan
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={requestLocation}
                className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-line-strong bg-canvas px-3 text-xs font-semibold text-ink hover:bg-subtle"
              >
                <PinIcon size={14} className="text-brand" />
                {coords ? 'Perbarui lokasi saya' : 'Gunakan lokasi saya'}
              </button>
              {coords && (
                <select
                  id="filter-radius"
                  value={jarakMax}
                  onChange={(e) => setJarakMax(e.target.value)}
                  className="min-h-10 w-full rounded-lg border border-line-strong bg-canvas px-3 text-xs text-ink"
                >
                  <option value="1">Maksimal 1 km</option>
                  <option value="2">Maksimal 2 km</option>
                  <option value="3">Maksimal 3 km (zona kampus)</option>
                </select>
              )}
              {geoMsg && <p className="text-[11px] text-ink-2">{geoMsg}</p>}
            </div>

            <div className="space-y-3 border-t border-line pt-4">
              <label htmlFor="chk-verified" className="flex items-center gap-2.5 text-sm text-ink">
                <input
                  id="chk-verified"
                  type="checkbox"
                  checked={terverifikasi}
                  onChange={(e) => setTerverifikasi(e.target.checked)}
                  className="h-4 w-4 accent-brand"
                />
                <span>Hanya penyedia terverifikasi KTM</span>
              </label>

              <label htmlFor="chk-today" className="flex items-center gap-2.5 text-sm text-ink">
                <input
                  id="chk-today"
                  type="checkbox"
                  checked={tersediaHariIni}
                  onChange={(e) => setTersediaHariIni(e.target.checked)}
                  className="h-4 w-4 accent-brand"
                />
                <span>Tersedia hari ini</span>
              </label>
            </div>
          </div>

          {/* Direct link to Service Request when gig not in catalog */}
          <div className="rounded-lg border border-line bg-surface p-5 space-y-2.5">
            <h2 className="text-sm font-bold text-ink">Belum menemukan jasanya?</h2>
            <p className="text-xs leading-relaxed text-ink-2">
              Buat permintaan jasa agar penyedia terverifikasi di zona kampus dapat mengirim penawaran harga.
            </p>
            <Link
              to="/permintaan"
              className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-line-strong bg-canvas px-4 text-xs font-semibold text-ink hover:bg-subtle"
            >
              Buat permintaan jasa
            </Link>
          </div>
        </aside>

        {/* Results Column */}
        <section aria-label="Daftar jasa" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-ink-2">
              {loading ? 'Memeriksa katalog...' : `Menampilkan ${total} jasa aktif dari server`}
            </p>
            <div className="inline-flex items-center gap-1.5 text-xs text-ink-2">
              <ShieldCheckIcon size={15} className="text-brand" />
              <span>Semua pembayaran melalui escrow gateway</span>
            </div>
          </div>

          {loading ? (
            <LoadingState label="Memuat daftar jasa..." />
          ) : error ? (
            <ErrorState message={error} onRetry={() => void fetchServices()} />
          ) : services.length === 0 ? (
            <EmptyState
              title="Belum ada jasa yang sesuai di katalog"
              description="Database katalog saat ini masih kosong atau filter yang dipilih belum memiliki layanan aktif. Kamu dapat membuka layanan pertama di halaman Penyedia atau membuat Permintaan Jasa."
              action={
                <div className="flex flex-wrap gap-3">
                  <Link
                    to="/penyedia"
                    className="inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark"
                  >
                    Buka jasa sebagai penyedia
                  </Link>
                  <Link
                    to="/permintaan"
                    className="inline-flex min-h-11 items-center rounded-lg border border-line-strong bg-surface px-4 text-sm font-semibold text-ink hover:bg-subtle"
                  >
                    Buat permintaan jasa
                  </Link>
                </div>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {services.map((svc) => {
                const thumbUrl = svc.foto_utama || svc.fotos?.[0]?.url
                const providerName = svc.penyedia?.nama_tampilan || svc.penyedia?.nama || 'Penyedia kampus'
                const initials = providerName.slice(0, 2).toUpperCase()
                return (
                  <article
                    key={svc.id}
                    className="beresin-card flex flex-col overflow-hidden rounded-xl border border-line bg-surface hover:border-brand/40"
                  >
                    <Link to={`/jasa/${svc.id}`} className="block aspect-[16/10] w-full overflow-hidden bg-subtle">
                      {thumbUrl ? (
                        <img
                          src={thumbUrl}
                          alt={svc.judul}
                          width={480}
                          height={300}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-xs font-medium text-ink-muted">
                          Tanpa foto
                        </div>
                      )}
                    </Link>

                    <div className="flex flex-1 flex-col justify-between p-4 sm:p-5 space-y-4">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {svc.kategori?.nama && <StatusTag label={svc.kategori.nama} tone="neutral" />}
                          {svc.penyedia?.status_verifikasi === 'DISETUJUI' && (
                            <StatusTag label="KTM Terverifikasi" tone="ok" />
                          )}
                        </div>

                        <h3 className="text-base font-bold leading-snug text-ink">
                          <Link to={`/jasa/${svc.id}`} className="hover:text-brand hover:underline">
                            {svc.judul}
                          </Link>
                        </h3>

                        {svc.deskripsi && (
                          <p className="line-clamp-2 text-xs leading-relaxed text-ink-2">{svc.deskripsi}</p>
                        )}
                      </div>

                      <div className="space-y-3 border-t border-line pt-3">
                        <div className="flex items-center justify-between gap-2 text-xs text-ink-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-subtle text-[10px] font-bold text-ink"
                              aria-hidden="true"
                            >
                              {initials}
                            </span>
                            {svc.penyedia?.user_id || svc.penyedia?.id ? (
                              <Link
                                to={`/penyedia/${svc.penyedia.user_id || svc.penyedia.id}`}
                                className="truncate font-semibold text-ink hover:text-brand hover:underline"
                              >
                                {providerName}
                              </Link>
                            ) : (
                              <span className="truncate font-semibold text-ink">{providerName}</span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {typeof svc.penyedia?.rating_rata === 'number' && (
                              <span className="font-semibold text-ink">
                                {svc.penyedia.rating_rata.toFixed(1)}/5
                              </span>
                            )}
                            {typeof svc.jarak_meter === 'number' && (
                              <span className="inline-flex items-center gap-0.5 text-ink-2">
                                <PinIcon size={12} />
                                {svc.jarak_meter >= 1000
                                  ? `${(svc.jarak_meter / 1000).toFixed(1)} km`
                                  : `${svc.jarak_meter} m`}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <span className="text-base font-extrabold text-ink">{formatRupiah(svc.harga)}</span>
                            <span className="ml-1 text-xs text-ink-2">
                              / {(svc.satuan || 'proyek').replace('per_', '')}
                            </span>
                          </div>
                          <Link
                            to={`/jasa/${svc.id}`}
                            className="inline-flex min-h-9 items-center rounded-lg bg-brand-soft px-3 text-xs font-semibold text-brand hover:bg-brand hover:text-white"
                          >
                            Lihat detail
                          </Link>
                        </div>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      </div>

      {/* Concise 4-Step How Escrow Works Section */}
      <section aria-label="Cara kerja transaksi aman" className="rounded-xl border border-line bg-surface p-6 space-y-4">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-ink">Alur transaksi aman di Beresin</h2>
          <p className="text-xs text-ink-2">
            Dirancang agar pencari jasa maupun penyedia mahasiswa sama-sama terlindungi.
          </p>
        </div>
        <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          {[
            ['1. Pilih jasa atau buat permintaan', 'Bandingkan penyedia terverifikasi KTM, jadwal, dan lokasi titik temu resmi.'],
            ['2. Bayar via escrow gateway', 'Pembayaran QRIS, VA, atau E-Wallet ditahan di escrow, bukan transfer pribadi.'],
            ['3. Kerjakan & pantau di chat', 'Koordinasi aman dalam aplikasi dengan kode pertemuan 6 karakter dan bukti foto.'],
            ['4. Konfirmasi & dana dilepas', 'Konfirmasi hasil pekerjaan agar dana cair ke penyedia atau ajukan sengketa bila bermasalah.'],
          ].map(([title, desc]) => (
            <li key={title} className="rounded-lg border border-line bg-canvas p-4 space-y-1.5">
              <p className="font-bold text-ink">{title}</p>
              <p className="leading-relaxed text-ink-2">{desc}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
