import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { PromoBannerCarousel } from '../components/CampusArt'
import { GoogleMapsBadgeLink } from '../components/GoogleMapsPicker'
import { InteractiveMapPicker } from '../components/InteractiveMapPicker'
import { PinIcon, SearchIcon, ShieldCheckIcon, SlidersIcon, StarIcon } from '../components/Icons'
import { formatUnitLabel } from '../components/StatusTag'
import { EmptyState, ErrorState, LoadingState } from '../components/UiStates'
import { apiRequest, ApiError, formatRupiah } from '../lib/api'

interface Category {
  id: string
  nama: string
  slug?: string
  jasa_aktif_count?: number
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
    jumlah_selesai?: number
    skor_keandalan?: number
  } | null
  jarak_meter?: number | null
}

interface AnnouncementItem {
  id: string
  judul?: string
  isi?: string
}

export function CatalogPage() {
  const [categories, setCategories] = useState<Category[]>([])
  const [services, setServices] = useState<ServiceItem[]>([])
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([])
  const [dismissedAnn, setDismissedAnn] = useState(false)

  const [q, setQ] = useState('')
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [kategori, setKategori] = useState('')
  const [sort, setSort] = useState('relevansi')
  const [hargaMax, setHargaMax] = useState('')
  const [jarakMax, setJarakMax] = useState('')
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null)
  const [locationMode, setLocationMode] = useState<'gps' | 'manual'>(() => {
    try {
      return localStorage.getItem('beresin_loc_mode') === 'manual' ? 'manual' : 'gps'
    } catch {
      return 'gps'
    }
  })
  const [manualLocation, setManualLocation] = useState<string>(() => {
    try {
      return localStorage.getItem('beresin_loc_manual') || ''
    } catch {
      return ''
    }
  })
  const [manualDraft, setManualDraft] = useState<string>(() => {
    try {
      return localStorage.getItem('beresin_loc_manual') || ''
    } catch {
      return ''
    }
  })
  const [geoLabel, setGeoLabel] = useState<string>(() => {
    try {
      const savedManual = localStorage.getItem('beresin_loc_manual')
      if (localStorage.getItem('beresin_loc_mode') === 'manual' && savedManual) {
        return savedManual
      }
    } catch {
      // Ignore storage restriction
    }
    return 'Lokasi saya (otomatis)'
  })
  const [showLocationBox, setShowLocationBox] = useState(false)
  const [tersediaHariIni, setTersediaHariIni] = useState(false)
  const [terverifikasi, setTerverifikasi] = useState(true)
  const [showExtraFilter, setShowExtraFilter] = useState(false)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [total, setTotal] = useState<number>(0)

  useEffect(() => {
    void (async () => {
      try {
        const [catRes, annRes] = await Promise.allSettled([
          apiRequest<Category[]>('/categories'),
          apiRequest<AnnouncementItem[]>('/announcements'),
        ])
        if (catRes.status === 'fulfilled' && Array.isArray(catRes.value.data)) {
          setCategories(catRes.value.data)
        }
        if (annRes.status === 'fulfilled' && Array.isArray(annRes.value.data)) {
          setAnnouncements(annRes.value.data)
        }
      } catch {
        // Non-blocking metadata
      }
    })()
  }, [])

  // Debounced keyword suggestions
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
          harga_max: hargaMax || undefined,
          jarak_max: coords && jarakMax ? jarakMax : undefined,
          lat: coords ? coords.lat : undefined,
          lng: coords ? coords.lng : undefined,
          tersedia_hari_ini: tersediaHariIni ? 1 : undefined,
          terverifikasi: terverifikasi ? 1 : undefined,
          sort,
          per_page: 24,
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
  }, [q, kategori, hargaMax, jarakMax, coords, tersediaHariIni, terverifikasi, sort])

  useEffect(() => {
    void fetchServices()
  }, [fetchServices])

  const requestLocation = useCallback((silent = false) => {
    if (!('geolocation' in navigator)) {
      if (!silent) setGeoLabel('GPS tidak didukung peramban')
      return
    }
    if (!silent) setGeoLabel('Mendeteksi lokasi saya...')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        })
        setLocationMode('gps')
        setJarakMax((prev) => prev || '3')
        setGeoLabel('Lokasi saya aktif (GPS)')
        try {
          localStorage.setItem('beresin_loc_mode', 'gps')
        } catch {
          // Ignore
        }
        if (!silent) setShowLocationBox(false)
      },
      () => {
        if (!silent) setGeoLabel('Izin GPS belum aktif · isi manual')
      },
      { timeout: 7000 },
    )
  }, [])

  // Auto-detect GPS on load when in automatic mode
  useEffect(() => {
    if (locationMode === 'gps') {
      requestLocation(true)
    }
  }, [locationMode, requestLocation])

  function handleSaveManualLocation(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = manualDraft.trim()
    if (!trimmed) return
    setLocationMode('manual')
    setManualLocation(trimmed)
    setCoords(null)
    setJarakMax('')
    setGeoLabel(trimmed)
    setShowLocationBox(false)
    try {
      localStorage.setItem('beresin_loc_mode', 'manual')
      localStorage.setItem('beresin_loc_manual', trimmed)
    } catch {
      // Ignore
    }
  }

  function handleResetFilters() {
    setQ('')
    setSuggestions([])
    setKategori('')
    setHargaMax('')
    setJarakMax('')
    setCoords(null)
    setLocationMode('gps')
    setManualLocation('')
    setManualDraft('')
    setGeoLabel('Lokasi saya (otomatis)')
    setTersediaHariIni(false)
    setTerverifikasi(true)
    setSort('relevansi')
    try {
      localStorage.removeItem('beresin_loc_mode')
      localStorage.removeItem('beresin_loc_manual')
    } catch {
      // Ignore
    }
  }

  const hasActiveFilter = Boolean(q || kategori || hargaMax || coords || tersediaHariIni || sort !== 'relevansi')

  return (
    <div className="mx-auto w-full max-w-[1440px] px-3.5 py-4 sm:px-6 lg:px-10 sm:py-6 space-y-5 sm:space-y-6">
      {/* Compact Tokopedia-style Search + Location Bar */}
      <section aria-label="Pencarian dan lokasi" className="space-y-2.5">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void fetchServices()
          }}
          className="flex items-center gap-2"
        >
          <div className="relative flex-1">
            <label htmlFor="catalog-search" className="sr-only">
              Cari jasa di Beresin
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
              placeholder="Cari desain poster, cetak skripsi, foto wisuda, tutor, servis laptop..."
              className="min-h-11 sm:min-h-12 w-full rounded-xl border border-line-strong bg-surface pl-10 pr-4 text-sm text-ink placeholder:text-ink-muted shadow-xs"
            />
          </div>
          <button
            type="submit"
            className="beresin-glossy-btn min-h-11 sm:min-h-12 rounded-xl px-4 sm:px-6 text-sm font-semibold text-white shrink-0"
          >
            Cari
          </button>
        </form>

        {/* Subtle Tokopedia-style Location Strip (Auto GPS + Manual Google Maps) */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-2">
            <button
              type="button"
              onClick={() => setShowLocationBox((v) => !v)}
              aria-expanded={showLocationBox}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-full px-2 py-1 hover:bg-subtle transition-colors text-left"
            >
              <PinIcon size={14} className="text-brand" />
              <span>
                Lokasi: <strong className="font-semibold text-ink">{geoLabel}</strong>
              </span>
              <span className="text-brand font-semibold">· {showLocationBox ? 'Tutup' : 'Ubah'}</span>
            </button>

            <Link
              to="/permintaan"
              className="inline-flex min-h-8 items-center gap-1 text-xs font-semibold text-brand hover:underline"
            >
              Belum ketemu jasanya? Buat permintaan jasa
            </Link>
          </div>

          {showLocationBox && (
            <div className="rounded-2xl border border-line bg-surface p-4 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-ink">Atur titik lokasi (otomatis atau manual Google Maps)</p>
                <button
                  type="button"
                  onClick={() => requestLocation(false)}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-brand/30 bg-brand-soft px-3.5 text-xs font-semibold text-brand hover:bg-brand hover:text-white transition-colors"
                >
                  <PinIcon size={13} />
                  Gunakan lokasi saya otomatis (GPS)
                </button>
              </div>

              <form onSubmit={handleSaveManualLocation} className="flex flex-col gap-2 sm:flex-row">
                <label htmlFor="catalog-manual-loc" className="sr-only">
                  Alamat atau nama tempat sesuai Google Maps
                </label>
                <input
                  id="catalog-manual-loc"
                  type="text"
                  value={manualDraft}
                  onChange={(e) => setManualDraft(e.target.value)}
                  placeholder="Atau ketik alamat / nama tempat sesuai Google Maps (mis. Margo City, Kost Melati)..."
                  className="min-h-10 flex-1 rounded-xl border border-line-strong bg-canvas px-3.5 text-xs text-ink placeholder:text-ink-muted"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={!manualDraft.trim()}
                    className="min-h-10 rounded-xl bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
                  >
                    Pakai lokasi ini
                  </button>
                  {(manualLocation || manualDraft.trim() || coords) && (
                    <GoogleMapsBadgeLink
                      placeName={manualDraft.trim() || manualLocation}
                      lat={coords?.lat}
                      lng={coords?.lng}
                      compact
                    />
                  )}
                </div>
              </form>

              <InteractiveMapPicker
                lat={coords?.lat ?? -6.3646}
                lng={coords?.lng ?? 106.8295}
                heightClass="h-56"
                onPick={({ lat: nextLat, lng: nextLng, placeName }) => {
                  setCoords({ lat: nextLat, lng: nextLng })
                  setLocationMode('manual')
                  const label = placeName || `${nextLat}, ${nextLng}`
                  setManualDraft(label)
                  setManualLocation(label)
                  setGeoLabel(label)
                  try {
                    localStorage.setItem('beresin_loc_mode', 'manual')
                    localStorage.setItem('beresin_loc_manual', label)
                  } catch {
                    // Ignore
                  }
                }}
              />
            </div>
          )}
        </div>

        {suggestions.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs" aria-label="Saran pencarian">
            <span className="text-ink-muted">Saran:</span>
            {suggestions.map((sg) => (
              <button
                key={sg}
                type="button"
                onClick={() => {
                  setQ(sg)
                  setSuggestions([])
                }}
                className="min-h-8 rounded-full border border-line bg-surface px-3 font-medium text-ink hover:border-brand hover:text-brand"
              >
                {sg}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Dismissible Announcement Bar (only if backend/demo has active announcement) */}
      {!dismissedAnn && announcements.length > 0 && (
        <div
          role="region"
          aria-label="Pengumuman resmi"
          className="flex items-center justify-between gap-3 rounded-xl border border-brand/25 bg-brand-soft px-4 py-2.5 text-xs text-ink"
        >
          <p className="leading-relaxed">
            <strong className="font-bold text-brand">{announcements[0].judul}:</strong>{' '}
            <span className="text-ink-2">{announcements[0].isi}</span>
          </p>
          <button
            type="button"
            onClick={() => setDismissedAnn(true)}
            className="shrink-0 font-semibold text-brand hover:underline"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Sleek Tokopedia-style Promo Carousel */}
      <PromoBannerCarousel />

      {/* Horizontal Scrollable Category Shelf (mobile-friendly like Tokopedia) */}
      {categories.length > 0 && (
        <section aria-label="Kategori pilihan" className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm sm:text-base font-bold text-ink">Kategori Pilihan</h2>
            {kategori && (
              <button
                type="button"
                onClick={() => setKategori('')}
                className="text-xs font-semibold text-brand hover:underline"
              >
                Lihat semua
              </button>
            )}
          </div>
          <div
            className="flex items-center gap-2 overflow-x-auto pb-1.5"
            role="tablist"
            aria-label="Pilih kategori jasa"
          >
            <button
              type="button"
              role="tab"
              aria-selected={kategori === ''}
              onClick={() => setKategori('')}
              className={`min-h-10 shrink-0 rounded-xl border px-4 text-xs font-semibold transition-all ${
                kategori === ''
                  ? 'border-brand bg-brand text-white shadow-xs'
                  : 'border-line bg-surface text-ink hover:border-brand/40'
              }`}
            >
              Semua
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={kategori === cat.id}
                onClick={() => setKategori(cat.id)}
                className={`min-h-10 shrink-0 rounded-xl border px-4 text-xs font-semibold transition-all ${
                  kategori === cat.id
                    ? 'border-brand bg-brand text-white shadow-xs'
                    : 'border-line bg-surface text-ink hover:border-brand/40'
                }`}
              >
                {cat.nama}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Compact Horizontal Filter & Sort Bar (Full-width, zero bulky sidebar) */}
      <section aria-label="Filter dan urutan" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm sm:text-base font-bold text-ink">Rekomendasi Jasa</h2>
            <span className="rounded-full bg-subtle px-2.5 py-0.5 text-xs font-semibold text-ink-2">
              {loading ? '...' : `${total}`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="filter-sort" className="sr-only">
              Urutkan hasil
            </label>
            <select
              id="filter-sort"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="min-h-9 rounded-lg border border-line-strong bg-surface px-3 text-xs font-semibold text-ink"
            >
              <option value="relevansi">Paling sesuai</option>
              <option value="harga_asc">Harga terendah</option>
              <option value="harga_desc">Harga tertinggi</option>
              <option value="rating_desc">Rating tertinggi</option>
              <option value="jarak">Terdekat</option>
              <option value="terlaris">Terlaris</option>
            </select>

            <button
              type="button"
              onClick={() => setShowExtraFilter((v) => !v)}
              aria-expanded={showExtraFilter}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                showExtraFilter
                  ? 'border-brand bg-brand-soft text-brand'
                  : 'border-line-strong bg-surface text-ink hover:bg-subtle'
              }`}
            >
              <SlidersIcon size={14} />
              <span>Filter</span>
            </button>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="min-h-9 rounded-lg px-2.5 text-xs font-semibold text-brand hover:underline"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Collapsible Compact Filter Strip */}
        {showExtraFilter && (
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-line bg-surface p-4 sm:grid-cols-4 sm:items-end">
            <div>
              <label htmlFor="filter-price-max" className="mb-1 block text-xs font-semibold text-ink-2">
                Harga maksimal (Rp)
              </label>
              <input
                id="filter-price-max"
                type="number"
                min={0}
                step={5000}
                value={hargaMax}
                onChange={(e) => setHargaMax(e.target.value)}
                placeholder="Contoh: 100000"
                className="min-h-10 w-full rounded-lg border border-line-strong bg-canvas px-3 text-xs text-ink"
              />
            </div>

            <div>
              <label htmlFor="filter-radius" className="mb-1 block text-xs font-semibold text-ink-2">
                Batas jarak (GPS)
              </label>
              <select
                id="filter-radius"
                value={jarakMax}
                onChange={(e) => {
                  setJarakMax(e.target.value)
                  if (e.target.value && !coords) requestLocation()
                }}
                className="min-h-10 w-full rounded-lg border border-line-strong bg-canvas px-3 text-xs text-ink"
              >
                <option value="">Semua jarak</option>
                <option value="1">Dalam 1 km</option>
                <option value="3">Dalam 3 km</option>
                <option value="10">Dalam 10 km</option>
              </select>
            </div>

            <label htmlFor="chk-verified" className="flex min-h-10 items-center gap-2 text-xs font-medium text-ink">
              <input
                id="chk-verified"
                type="checkbox"
                checked={terverifikasi}
                onChange={(e) => setTerverifikasi(e.target.checked)}
                className="h-4 w-4 accent-brand"
              />
              <span>Hanya KTM Terverifikasi</span>
            </label>

            <label htmlFor="chk-today" className="flex min-h-10 items-center gap-2 text-xs font-medium text-ink">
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
        )}
      </section>

      {/* Tokopedia-style Dense Product Card Grid (2 cols mobile, 3 cols tablet, 4 cols desktop) */}
      <section aria-label="Daftar jasa">
        {loading ? (
          <LoadingState label="Memuat daftar jasa..." />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void fetchServices()} />
        ) : services.length === 0 ? (
          <EmptyState
            title="Belum ada jasa yang cocok"
            description="Coba ubah kata kunci pencarian, atau buat permintaan jasa agar penyedia di sekitarmu dapat mengirim penawaran."
            action={
              <div className="flex flex-wrap gap-2.5">
                <Link
                  to="/permintaan"
                  className="beresin-glossy-btn inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold text-white"
                >
                  Buat permintaan jasa
                </Link>
                <Link
                  to="/penyedia"
                  className="inline-flex min-h-11 items-center rounded-xl border border-line-strong bg-surface px-4 text-sm font-semibold text-ink hover:bg-subtle"
                >
                  Buka jasa sebagai penyedia
                </Link>
              </div>
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 sm:gap-4">
            {services.map((svc) => {
              const thumbUrl = svc.foto_utama || svc.fotos?.[0]?.url
              const providerName = svc.penyedia?.nama_tampilan || svc.penyedia?.nama || 'Penyedia kampus'
              const completed = svc.penyedia?.jumlah_selesai ?? 0
              return (
                <article
                  key={svc.id}
                  className="group beresin-card flex flex-col overflow-hidden rounded-2xl border border-line bg-surface hover:border-brand/40"
                >
                  <Link
                    to={`/jasa/${svc.id}`}
                    className="relative block aspect-[4/3] w-full overflow-hidden bg-subtle"
                  >
                    {thumbUrl ? (
                      <img
                        src={thumbUrl}
                        alt={svc.judul}
                        width={400}
                        height={300}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xs text-ink-muted">
                        Tanpa foto
                      </div>
                    )}
                  </Link>

                  <div className="flex flex-1 flex-col justify-between p-3 sm:p-3.5 space-y-2.5">
                    <div className="space-y-1.5">
                      <h3 className="line-clamp-2 text-[13px] sm:text-sm font-medium leading-snug text-ink">
                        <Link to={`/jasa/${svc.id}`} className="hover:text-brand">
                          {svc.judul}
                        </Link>
                      </h3>

                      <div className="flex items-baseline gap-1">
                        <span className="text-sm sm:text-base font-extrabold text-ink">
                          {formatRupiah(svc.harga)}
                        </span>
                        <span className="text-[11px] text-ink-2">/ {formatUnitLabel(svc.satuan)}</span>
                      </div>
                    </div>

                    <div className="space-y-1.5 pt-1 text-[11px] sm:text-xs text-ink-2">
                      <div className="flex items-center gap-1 min-w-0">
                        {svc.penyedia?.status_verifikasi === 'DISETUJUI' && (
                          <ShieldCheckIcon size={13} className="text-brand shrink-0" />
                        )}
                        {svc.penyedia?.user_id || svc.penyedia?.id ? (
                          <Link
                            to={`/penyedia/${svc.penyedia.user_id || svc.penyedia.id}`}
                            className="truncate hover:text-brand hover:underline"
                          >
                            {providerName}
                          </Link>
                        ) : (
                          <span className="truncate">{providerName}</span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        {typeof svc.penyedia?.rating_rata === 'number' && (
                          <span className="inline-flex items-center gap-0.5 font-semibold text-ink">
                            <StarIcon size={12} className="text-amber-500" />
                            {svc.penyedia.rating_rata.toFixed(1)}
                          </span>
                        )}
                        {completed > 0 && (
                          <>
                            <span className="text-line-strong">|</span>
                            <span>{completed} selesai</span>
                          </>
                        )}
                        {typeof svc.jarak_meter === 'number' && (
                          <>
                            <span className="text-line-strong">|</span>
                            <span>
                              {svc.jarak_meter >= 1000
                                ? `${(svc.jarak_meter / 1000).toFixed(1)} km`
                                : `${svc.jarak_meter} m`}
                            </span>
                          </>
                        )}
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
  )
}
