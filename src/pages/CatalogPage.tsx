import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AddressFormModal } from '../components/AddressFormModal'
import { PromoBannerCarousel } from '../components/CampusArt'
import { useFeedback } from '../components/FeedbackProvider'
import { InteractiveMapPicker, reverseGeocodeCoords } from '../components/InteractiveMapPicker'
import { MotionReveal } from '../components/MotionReveal'
import { CloseIcon, PinIcon, SearchIcon, ShieldCheckIcon, SlidersIcon, StarIcon } from '../components/Icons'
import { formatUnitLabel } from '../components/StatusTag'
import { CatalogSkeleton, EmptyState, ErrorState } from '../components/UiStates'
import {
  formatRegionLine,
  formatShortLocation,
  loadSavedAddresses,
  subscribeSavedAddresses,
  upsertSavedAddress,
  type SavedAddress,
} from '../lib/addresses'
import { apiRequest, ApiError, formatRupiah, resolveMediaUrl } from '../lib/api'
import { useModalFocus } from '../lib/useModalFocus'
import { useAuth } from '../lib/auth-context'

interface Category {
  id: string
  nama: string
  slug?: string
  keahlian_aktif_count?: number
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
  jarak_km?: number | null
}

interface AnnouncementItem {
  id: string
  judul?: string
  isi?: string
}

type LocationStatus = 'idle' | 'loading' | 'success' | 'denied' | 'unavailable' | 'manual'

const LOCATION_STATUS_TEXT: Record<LocationStatus, string> = {
  idle: 'Lokasi otomatis akan dideteksi; kamu juga bisa memilih lokasi manual.',
  loading: 'Mendeteksi lokasi perangkat...',
  success: 'Lokasi berhasil terdeteksi.',
  denied: 'Lokasi tidak diizinkan. Pilih alamat manual sebagai fallback.',
  unavailable: 'Lokasi tidak tersedia. Pilih lokasi manual sebagai fallback.',
  manual: 'Menggunakan lokasi manual.',
}

function locationStorageKey(kind: 'mode' | 'manual', userId?: string | null): string {
  return `beresin_loc_${kind}_${userId || 'guest'}`
}

export function CatalogPage() {
  const { user } = useAuth()
  const { toast } = useFeedback()
  const [categories, setCategories] = useState<Category[]>([])
  const [services, setServices] = useState<ServiceItem[]>([])
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([])
  const [dismissedAnn, setDismissedAnn] = useState(false)
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>(() => loadSavedAddresses(user?.id))
  const [locationTab, setLocationTab] = useState<'map' | 'saved'>('map')
  const [addAddressOpen, setAddAddressOpen] = useState(false)

  const [q, setQ] = useState('')
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [kategori, setKategori] = useState('')
  const [sort, setSort] = useState('relevansi')
  const [hargaMax, setHargaMax] = useState('')
  const [jarakMax, setJarakMax] = useState('')
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null)
  const [locationMode, setLocationMode] = useState<'gps' | 'manual'>(() => {
    try {
      return localStorage.getItem(locationStorageKey('mode', user?.id)) === 'manual' ? 'manual' : 'gps'
    } catch {
      return 'gps'
    }
  })
  const [manualDraft, setManualDraft] = useState<string>(() => {
    try {
      return localStorage.getItem(locationStorageKey('manual', user?.id)) || ''
    } catch {
      return ''
    }
  })
  const [geoLabel, setGeoLabel] = useState<string>(() => {
    try {
      const savedManual = localStorage.getItem(locationStorageKey('manual', user?.id))
      if (savedManual) return savedManual
    } catch {
      // Ignore storage restriction
    }
    return 'Lokasi otomatis'
  })
  const [gpsLoading, setGpsLoading] = useState(false)
  const [gpsError, setGpsError] = useState<string | null>(null)
  const [locationStatus, setLocationStatus] = useState<LocationStatus>(() => {
    try {
      const manualMode = localStorage.getItem(locationStorageKey('mode', user?.id)) === 'manual'
      const savedManual = localStorage.getItem(locationStorageKey('manual', user?.id))
      return manualMode && savedManual ? 'manual' : 'idle'
    } catch {
      return 'idle'
    }
  })
  const [showLocationBox, setShowLocationBox] = useState(false)
  const [tersediaHariIni, setTersediaHariIni] = useState(false)
  const [terverifikasi, setTerverifikasi] = useState(false)
  const [showExtraFilter, setShowExtraFilter] = useState(false)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [total, setTotal] = useState<number>(0)
  const autoGpsAttemptedRef = useRef(false)
  const servicesRequestRef = useRef(0)

  useEffect(() => {
    try {
      const mode = localStorage.getItem(locationStorageKey('mode', user?.id))
      const manual = localStorage.getItem(locationStorageKey('manual', user?.id)) || ''
      setLocationMode(mode === 'manual' ? 'manual' : 'gps')
      setManualDraft(manual)
      setGeoLabel(manual || 'Lokasi otomatis')
      setLocationStatus(mode === 'manual' && manual ? 'manual' : 'idle')
      setCoords(null)
      autoGpsAttemptedRef.current = false
    } catch {
      // Ignore storage restrictions
    }
  }, [user?.id])

  useEffect(() => {
    void (async () => {
      try {
        const [catRes, annRes] = await Promise.allSettled([
          apiRequest<Category[]>('/categories'),
          apiRequest<AnnouncementItem[]>('/announcements'),
        ])
        if (catRes.status === 'fulfilled' && Array.isArray(catRes.value.data) && catRes.value.data.length > 0) {
          setCategories(catRes.value.data)
        } else {
          setCategories([])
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
    const requestId = ++servicesRequestRef.current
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
      if (requestId !== servicesRequestRef.current) return
      const rows = Array.isArray(res.data) ? res.data : []
      setServices(rows)
      setTotal(res.meta?.total ?? rows.length)
    } catch (err) {
      if (requestId === servicesRequestRef.current) {
        setError(err instanceof ApiError ? err.message : 'Gagal memuat daftar keahlian.')
      }
    } finally {
      if (requestId === servicesRequestRef.current) setLoading(false)
    }
  }, [q, kategori, hargaMax, jarakMax, coords, tersediaHariIni, terverifikasi, sort])

  useEffect(() => {
    const timer = window.setTimeout(() => void fetchServices(), 300)
    return () => window.clearTimeout(timer)
  }, [fetchServices])

  const requestLocation = useCallback((silent = false) => {
    autoGpsAttemptedRef.current = true
    if (!('geolocation' in navigator)) {
      setGpsLoading(false)
      setLocationStatus('unavailable')
      setGpsError('Peramban tidak mendukung deteksi GPS. Silakan pilih lokasi manual.')
      return
    }
    setGpsError(null)
    setGpsLoading(true)
    setLocationStatus('loading')
    if (!silent) setGeoLabel('Mendeteksi lokasi saya...')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLat = Number(pos.coords.latitude.toFixed(5))
        const nextLng = Number(pos.coords.longitude.toFixed(5))
        setCoords({ lat: nextLat, lng: nextLng })
        setLocationMode('gps')
        const fallbackLabel = `${nextLat}, ${nextLng}`
        setGeoLabel(fallbackLabel)
        setManualDraft(fallbackLabel)
        setLocationStatus('success')
        setGpsLoading(false)
        void reverseGeocodeCoords(nextLat, nextLng).then((resolved) => {
          const finalLabel = resolved || fallbackLabel
          setGeoLabel(finalLabel)
          setManualDraft(finalLabel)
          try {
            localStorage.setItem(locationStorageKey('mode', user?.id), 'gps')
            localStorage.setItem(locationStorageKey('manual', user?.id), finalLabel)
          } catch {
            // Ignore
          }
        })
      },
      (err) => {
        setGpsLoading(false)
        const permissionDenied = err.code === 1
        setLocationStatus(permissionDenied ? 'denied' : 'unavailable')
        setGpsError(
          permissionDenied
            ? 'Lokasi tidak diizinkan. Aktifkan izin di browser atau input alamat manual.'
            : err.code === 3
              ? 'Deteksi lokasi waktu habis. Coba lagi atau pilih lokasi manual.'
              : 'Lokasi tidak tersedia. Silakan pilih lokasi manual.',
        )
      },
      { timeout: 7000 },
    )
  }, [])

  // Sync saved addresses list
  useEffect(() => {
    setSavedAddresses(loadSavedAddresses(user?.id))
    return subscribeSavedAddresses(() => {
      setSavedAddresses(loadSavedAddresses(user?.id))
    })
  }, [user?.id])

  // Auto-detect GPS once on initial mount when in automatic mode
  useEffect(() => {
    if (locationMode === 'gps' && !autoGpsAttemptedRef.current) {
      requestLocation(true)
    }
  }, [locationMode, requestLocation, user?.id])

  const locationDialogRef = useRef<HTMLDivElement>(null)
  useModalFocus(showLocationBox, locationDialogRef, () => setShowLocationBox(false))

  function handleConfirmLocation() {
    const trimmed = manualDraft.trim()
    if (trimmed) {
      const keepGpsLocation = locationMode === 'gps' && locationStatus === 'success'
      setGeoLabel(trimmed)
      setLocationMode(keepGpsLocation ? 'gps' : 'manual')
      setLocationStatus(keepGpsLocation ? 'success' : 'manual')
      setGpsError(null)
      try {
        localStorage.setItem(locationStorageKey('mode', user?.id), keepGpsLocation ? 'gps' : 'manual')
        localStorage.setItem(locationStorageKey('manual', user?.id), trimmed)
      } catch {
        // Ignore
      }
      toast('Lokasi pencarian diperbarui.', 'success')
    }
    setShowLocationBox(false)
  }

  function handleResetFilters() {
    setQ('')
    setSuggestions([])
    setKategori('')
    setHargaMax('')
    setJarakMax('')
    setCoords(null)
    setLocationMode('manual')
    setManualDraft('')
    setGeoLabel('Semua lokasi kampus')
    setLocationStatus('idle')
    setGpsError(null)
    setTersediaHariIni(false)
    setTerverifikasi(false)
    setSort('relevansi')
    try {
      localStorage.removeItem(locationStorageKey('mode', user?.id))
      localStorage.removeItem(locationStorageKey('manual', user?.id))
    } catch {
      // Ignore
    }
  }

  const hasFilterCriteria = Boolean(
    q ||
      kategori ||
      hargaMax ||
      jarakMax ||
      coords ||
      tersediaHariIni ||
      terverifikasi ||
      locationMode === 'manual',
  )
  const hasActiveFilter = hasFilterCriteria || sort !== 'relevansi'

  return (
    <div className="mx-auto w-full max-w-[1440px] px-3.5 py-4 sm:px-6 lg:px-10 sm:py-6 space-y-5 sm:space-y-6">
      {/* Compact Tokopedia-style Search + Location Bar */}
      <section aria-label="Pencarian dan lokasi" className="space-y-2.5">
        <form
          action="/"
          method="get"
          onSubmit={(e) => {
            e.preventDefault()
            void fetchServices()
          }}
          className="flex items-center gap-2"
        >
          <div className="relative flex-1">
            <label htmlFor="catalog-search" className="sr-only">
              Cari keahlian di Beresin
            </label>
            <SearchIcon
              size={18}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted"
            />
            <input
              id="catalog-search"
              name="q"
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
              className="location-button inline-flex min-h-8 max-w-full min-w-0 items-center gap-1.5 rounded-full px-2 py-1 hover:bg-subtle transition-colors text-left"
            >
              <PinIcon size={14} className="shrink-0 text-brand" />
              <span className="min-w-0 flex-1 truncate max-w-[180px] sm:max-w-[440px]">
                <strong className="block truncate font-semibold text-ink sm:hidden">{geoLabel}</strong>
                <span className="hidden sm:inline">
                  Lokasi:{' '}<strong className="font-semibold text-ink">{geoLabel}</strong>
                </span>
              </span>
              <span className="shrink-0 whitespace-nowrap text-brand font-semibold">
                {' · '}{showLocationBox ? 'Tutup' : 'Ubah'}
              </span>
            </button>

            {user && (
              <Link
                to="/permintaan"
                className="inline-flex min-h-8 items-center gap-1 text-xs font-semibold text-brand hover:underline"
              >
                Belum ketemu keahliannya? Buat permintaan keahlian
              </Link>
            )}
          </div>

          <p
            className={`text-[11px] leading-relaxed ${
              locationStatus === 'denied' || locationStatus === 'unavailable'
                ? 'text-err-text'
                : locationStatus === 'success' || locationStatus === 'manual'
                  ? 'text-brand'
                  : 'text-ink-muted'
            }`}
            role={locationStatus === 'denied' || locationStatus === 'unavailable' ? 'alert' : 'status'}
            aria-live="polite"
          >
            {LOCATION_STATUS_TEXT[locationStatus]}
          </p>

          {(locationStatus === 'denied' || locationStatus === 'unavailable') && (
            <button
              type="button"
              onClick={() => {
                setLocationTab('map')
                setShowLocationBox(true)
              }}
              className="inline-flex min-h-8 items-center rounded-lg border border-line-strong bg-surface px-3 text-xs font-semibold text-brand hover:border-brand hover:bg-brand-soft"
            >
              Input alamat manual
            </button>
          )}

          {/* Tokopedia-style Centered Location Modal */}
          {showLocationBox && (
            <div
              ref={locationDialogRef}
              tabIndex={-1}
              className="fixed inset-0 z-[60] flex max-h-[100dvh] items-end sm:items-center justify-center overflow-y-auto bg-black/55 p-0 sm:p-4 backdrop-blur-xs"
              role="dialog"
              aria-modal="true"
              aria-labelledby="location-modal-title"
              onClick={(e) => {
                if (e.target === e.currentTarget) setShowLocationBox(false)
              }}
            >
              <div className="dialog-content w-full overflow-y-auto rounded-t-3xl border border-line bg-surface shadow-2xl sm:max-w-lg sm:rounded-2xl">
                <div className="sticky top-0 z-10 border-b border-line bg-surface px-5 py-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 id="location-modal-title" className="text-base font-bold text-ink">
                        Pilih Lokasi
                      </h2>
                      <p className="text-xs text-ink-2">
                        Otomatis GPS, cari di peta, atau pilih dari Alamat Saya.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowLocationBox(false)}
                      aria-label="Tutup pilihan lokasi"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line text-ink-2 hover:bg-subtle hover:text-ink"
                    >
                      <CloseIcon size={17} />
                    </button>
                  </div>

                  {user && (
                    <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-canvas p-1 text-xs font-semibold" role="tablist">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={locationTab === 'map'}
                        onClick={() => setLocationTab('map')}
                        className={`min-h-9 rounded-lg transition-colors ${
                          locationTab === 'map'
                            ? 'bg-surface text-brand shadow-xs'
                            : 'text-ink-2 hover:text-ink'
                        }`}
                      >
                        Peta & GPS
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={locationTab === 'saved'}
                        onClick={() => setLocationTab('saved')}
                        className={`min-h-9 rounded-lg transition-colors ${
                          locationTab === 'saved'
                            ? 'bg-surface text-brand shadow-xs'
                            : 'text-ink-2 hover:text-ink'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <span>Alamat Saya</span>
                          <span className="rounded-full bg-brand-soft px-1.5 py-0.5 text-[10px] font-bold text-brand">
                            {savedAddresses.length}
                          </span>
                        </span>
                      </button>
                    </div>
                  )}
                </div>

                <div className="p-4 sm:p-5 space-y-3">
                  {locationTab === 'map' ? (
                    <>
                      <InteractiveMapPicker
                        inputId="catalog-manual-loc"
                        lat={coords?.lat ?? -7.8014}
                        lng={coords?.lng ?? 110.3647}
                        selectedLabel={manualDraft}
                        placeholder="Cari alamat, kampus, jalan, atau kafe..."
                        heightClass="h-52 sm:h-64"
                        gpsLoading={gpsLoading}
                        gpsError={gpsError}
                        showManualEdit
                        onRequestGps={() => requestLocation(false)}
                        onManualLabelChange={(text) => {
                          setManualDraft(text)
                          setLocationMode('manual')
                          setLocationStatus('manual')
                          setGpsError(null)
                        }}
                        onConfirm={handleConfirmLocation}
                        confirmLabel="Konfirmasi Lokasi"
                        onPick={(pick) => {
                          if (pick.source === 'auto') return
                          const { lat: nextLat, lng: nextLng, placeName } = pick
                          setCoords({ lat: nextLat, lng: nextLng })
                          setLocationMode('manual')
                          setLocationStatus('manual')
                          setGpsError(null)
                          const label = placeName || `${nextLat}, ${nextLng}`
                          setManualDraft(label)
                          setGeoLabel(label)
                          try {
                            localStorage.setItem(locationStorageKey('mode', user?.id), 'manual')
                            localStorage.setItem(locationStorageKey('manual', user?.id), label)
                          } catch {
                            // Ignore
                          }
                        }}
                      />

                      {user && (
                        <button
                          type="button"
                          onClick={() => setAddAddressOpen(true)}
                          className="flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-brand/50 bg-brand-soft/30 text-xs font-bold text-brand hover:border-brand hover:bg-brand-soft/60 transition-colors"
                        >
                          <span>+ Tambah sebagai Alamat Baru</span>
                        </button>
                      )}
                    </>
                  ) : (
                    <div className="space-y-3">
                      <button
                        type="button"
                        disabled={gpsLoading}
                        onClick={() => {
                          requestLocation(false)
                          setShowLocationBox(false)
                        }}
                        className="flex w-full items-center justify-between rounded-xl border border-brand/25 bg-brand-soft/50 px-3.5 py-2.5 text-left hover:bg-brand-soft transition-colors"
                      >
                        <span className="flex items-center gap-2.5">
                          <PinIcon size={16} className="text-brand shrink-0" />
                          <span>
                            <span className="block text-xs font-bold text-brand">Gunakan Lokasi Saat Ini</span>
                            <span className="block text-[11px] text-ink-2">Deteksi posisi otomatis dari perangkat</span>
                          </span>
                        </span>
                        <span className="text-xs font-semibold text-brand">Aktifkan</span>
                      </button>

                      {savedAddresses.length === 0 ? (
                        <div className="rounded-xl border border-line bg-canvas p-5 text-center space-y-2">
                          <p className="text-xs font-semibold text-ink">Belum ada alamat tersimpan</p>
                          <p className="text-[11px] text-ink-2">
                            Simpan alamat kos, kampus, atau rumah agar tinggal klik saat memilih lokasi.
                          </p>
                        </div>
                      ) : (
                        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-canvas">
                          {savedAddresses.map((addr) => (
                            <li key={addr.id}>
                              <button
                                type="button"
                                onClick={() => {
                                  const label = formatShortLocation(addr)
                                  setCoords({ lat: addr.lat, lng: addr.lng })
                                  setLocationMode('manual')
                                  setLocationStatus('manual')
                                  setGpsError(null)
                                  setManualDraft(label)
                                  setGeoLabel(label)
                                  setShowLocationBox(false)
                                  try {
                                    localStorage.setItem(locationStorageKey('mode', user?.id), 'manual')
                                    localStorage.setItem(locationStorageKey('manual', user?.id), label)
                                  } catch {
                                    // Ignore
                                  }
                                }}
                                className="w-full p-3.5 text-left hover:bg-brand-soft/40 transition-colors space-y-1"
                              >
                                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                                  <span className="font-bold text-ink">{addr.nama_penerima}</span>
                                  <span className="text-ink-muted">|</span>
                                  <span className="text-ink-2">{addr.no_telepon}</span>
                                  {addr.is_utama && (
                                    <span className="rounded border border-brand px-1.5 py-0.5 text-[10px] font-bold text-brand">
                                      Utama
                                    </span>
                                  )}
                                  <span className="rounded bg-subtle px-1.5 py-0.5 text-[10px] font-semibold text-ink-2">
                                    {addr.label}
                                  </span>
                                </div>
                                <p className="text-xs text-ink">
                                  {addr.jalan}
                                  {addr.detail_lainnya ? ` · ${addr.detail_lainnya}` : ''}
                                </p>
                                <p className="text-[11px] text-ink-2">{formatRegionLine(addr)}</p>
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setAddAddressOpen(true)}
                          className="beresin-glossy-btn min-h-10 flex-1 rounded-xl text-xs font-bold text-white"
                        >
                          + Tambah Alamat Baru
                        </button>
                        <Link
                          to="/alamat"
                          onClick={() => setShowLocationBox(false)}
                          className="inline-flex min-h-10 items-center rounded-xl border border-line-strong bg-surface px-3.5 text-xs font-semibold text-ink hover:border-brand hover:text-brand"
                        >
                          Kelola
                        </Link>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          <AddressFormModal
            open={addAddressOpen}
            defaultName={user?.nama || ''}
            defaultPhone={user?.no_whatsapp || ''}
            defaultLat={coords?.lat ?? -7.8014}
            defaultLng={coords?.lng ?? 110.3647}
            onClose={() => setAddAddressOpen(false)}
            onSave={(data) => {
              const next = upsertSavedAddress(data, user?.id)
              setSavedAddresses(next)
              const label = formatShortLocation(data)
              setCoords({ lat: data.lat, lng: data.lng })
              setLocationMode('manual')
              setLocationStatus('manual')
              setGpsError(null)
              setManualDraft(label)
              setGeoLabel(label)
              setAddAddressOpen(false)
              setShowLocationBox(false)
              toast('Alamat baru tersimpan dan langsung dipakai.', 'success')
              try {
                localStorage.setItem(locationStorageKey('mode', user?.id), 'manual')
                localStorage.setItem(locationStorageKey('manual', user?.id), label)
              } catch {
                // Ignore
              }
            }}
          />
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

      {/* Bespoke Animated Hero Banner Carousel */}
      <MotionReveal>
        <PromoBannerCarousel />
      </MotionReveal>

      {/* Horizontal Scrollable Category Shelf */}
      {categories.length > 0 && (
        <MotionReveal delayMs={60}>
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
            <div className="relative">
              <div
                className="flex w-full min-w-0 max-w-full touch-pan-x items-center gap-2 overflow-x-auto no-scrollbar overscroll-x-contain pb-1.5 pr-8"
                role="tablist"
                aria-label="Pilih kategori keahlian"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={kategori === ''}
                  onClick={() => setKategori('')}
                  className={`beresin-tap min-h-10 shrink-0 rounded-xl border px-4 text-xs font-semibold ${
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
                    aria-selected={kategori === (cat.slug || cat.id)}
                    onClick={() => setKategori(cat.slug || cat.id)}
                    className={`beresin-tap min-h-10 shrink-0 rounded-xl border px-4 text-xs font-semibold ${
                      kategori === (cat.slug || cat.id)
                        ? 'border-brand bg-brand text-white shadow-xs'
                        : 'border-line bg-surface text-ink hover:border-brand/40'
                    }`}
                  >
                    {cat.nama}
                  </button>
                ))}
              </div>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-canvas to-transparent"
              />
            </div>
          </section>
        </MotionReveal>
      )}

      {/* Compact Horizontal Filter & Sort Bar (Full-width, zero bulky sidebar) */}
      <section aria-label="Filter dan urutan" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm sm:text-base font-bold text-ink">Rekomendasi Keahlian</h2>
            <span className="rounded-full bg-subtle px-2.5 py-0.5 text-xs font-semibold text-ink-2">
              {loading ? '...' : `${total}`}
            </span>
            {terverifikasi && (
              <span className="rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-semibold text-brand">
                Filter KTM aktif
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="filter-sort" className="sr-only">
              Urutkan hasil
            </label>
            <select
              id="filter-sort"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="min-h-9 rounded-lg border border-line-strong bg-surface px-3 py-1.5 text-xs font-semibold leading-normal text-ink"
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
              aria-controls="catalog-extra-filters"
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
          <div
            id="catalog-extra-filters"
            role="region"
            aria-label="Filter tambahan"
            className="grid w-full min-w-0 grid-cols-1 gap-3 rounded-xl border border-line bg-surface p-4 sm:grid-cols-2 sm:items-end lg:grid-cols-4"
          >
            <div className="min-w-0">
              <label htmlFor="filter-price-max" className="mb-1 block text-xs font-semibold text-ink-2">
                Harga maksimal · Rp
              </label>
              <input
                id="filter-price-max"
                type="number"
                min={0}
                step={5000}
                value={hargaMax}
                onChange={(e) => setHargaMax(e.target.value)}
                placeholder="Contoh: 100000"
                className="min-h-10 w-full min-w-0 rounded-lg border border-line-strong bg-canvas px-3 text-xs text-ink"
              />
            </div>

            <div className="min-w-0">
              <label htmlFor="filter-radius" className="mb-1 block text-xs font-semibold text-ink-2">
                Batas jarak GPS
              </label>
              <select
                id="filter-radius"
                value={jarakMax}
                onChange={(e) => {
                  setJarakMax(e.target.value)
                  if (e.target.value && !coords) requestLocation()
                }}
                className="min-h-10 w-full min-w-0 rounded-lg border border-line-strong bg-canvas px-3 text-xs text-ink"
              >
                <option value="">Semua jarak</option>
                <option value="1">Dalam 1 km</option>
                <option value="3">Dalam 3 km</option>
                <option value="10">Dalam 10 km</option>
              </select>
            </div>

            <label htmlFor="chk-verified" className="flex min-h-10 min-w-0 items-center gap-2 text-xs font-medium text-ink">
              <input
                id="chk-verified"
                type="checkbox"
                checked={terverifikasi}
                onChange={(e) => setTerverifikasi(e.target.checked)}
                className="h-4 w-4 accent-brand"
              />
              <span>Hanya KTM Terverifikasi</span>
            </label>

            <label htmlFor="chk-today" className="flex min-h-10 min-w-0 items-center gap-2 text-xs font-medium text-ink">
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
      <section aria-label="Daftar keahlian">
        {loading ? (
          <CatalogSkeleton count={10} />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void fetchServices()} />
        ) : services.length === 0 ? (
          <EmptyState
            variant="search"
            title={
              hasFilterCriteria
                ? 'Tidak ada jasa yang cocok dengan filter saat ini.'
                : 'Belum ada keahlian yang tayang'
            }
            description={
              hasFilterCriteria
                ? terverifikasi
                  ? 'Coba matikan filter KTM atau ubah lokasi untuk melihat lebih banyak jasa.'
                  : 'Coba ubah lokasi atau hapus kata kunci dan filter lainnya.'
                : 'Katalog belum memiliki jasa yang dipublikasikan. Buat permintaan keahlian agar penyedia dapat mengirim penawaran.'
            }
            action={
              <div className="flex flex-wrap justify-center sm:justify-start gap-2.5">
                {terverifikasi && (
                  <button
                    type="button"
                    onClick={() => setTerverifikasi(false)}
                    className="inline-flex min-h-11 items-center rounded-xl border border-brand/40 bg-brand-soft px-4 text-sm font-semibold text-brand hover:bg-brand-soft/70"
                  >
                    Matikan filter KTM
                  </button>
                )}
                <Link
                  to="/permintaan"
                  className="beresin-glossy-btn inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold text-white"
                >
                  Buat permintaan keahlian
                </Link>
                <Link
                  to="/penyedia"
                  className="inline-flex min-h-11 items-center rounded-xl border border-line-strong bg-surface px-4 text-sm font-semibold text-ink hover:bg-subtle"
                >
                  Buka keahlian sebagai penyedia
                </Link>
              </div>
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 sm:gap-4">
            {services.map((svc, idx) => {
              const thumbUrl = resolveMediaUrl(svc.foto_utama || svc.fotos?.[0]?.url)
              const providerName = svc.penyedia?.nama_tampilan || svc.penyedia?.nama || 'Penyedia kampus'
              const completed = svc.penyedia?.jumlah_selesai ?? 0
              const distanceKm =
                svc.jarak_km ?? (typeof svc.jarak_meter === 'number' ? svc.jarak_meter / 1000 : null)
              return (
                <article
                  key={svc.id}
                  style={{ animationDelay: `${Math.min(idx, 8) * 45}ms` }}
                  className="animate-beresin-fade-up group beresin-card flex flex-col overflow-hidden rounded-2xl border border-line bg-surface hover:border-brand/40"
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
                        {['terverifikasi', 'disetujui'].includes((svc.penyedia?.status_verifikasi || '').toLowerCase()) && (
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
                        {typeof distanceKm === 'number' && (
                          <>
                            <span className="text-line-strong">|</span>
                            <span>
                              {distanceKm >= 1 ? `${distanceKm.toFixed(1)} km` : `${Math.round(distanceKm * 1000)} m`}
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
