import { useEffect, useRef, useState } from 'react'
import { reverseGeocodeDetailed, type DetailedGeoResult } from '../lib/addresses'
import { CloseIcon, PinIcon, SearchIcon } from './Icons'

interface LeafletMap {
  setView: (center: [number, number], zoom: number) => LeafletMap
  flyTo: (center: [number, number], zoom?: number, options?: { duration?: number }) => LeafletMap
  getCenter: () => { lat: number; lng: number }
  on: (event: string, handler: (e: { latlng?: { lat: number; lng: number } }) => void) => void
  remove: () => void
  invalidateSize: () => void
}

interface LeafletStatic {
  map: (el: HTMLElement, opts?: Record<string, unknown>) => LeafletMap
  control: {
    zoom: (opts?: Record<string, unknown>) => { addTo: (map: LeafletMap) => void }
  }
  tileLayer: (url: string, opts?: Record<string, unknown>) => { addTo: (map: LeafletMap) => void }
}

declare global {
  interface Window {
    L?: LeafletStatic
  }
}

let leafletPromise: Promise<LeafletStatic> | null = null

function loadLeaflet(): Promise<LeafletStatic> {
  if (typeof window !== 'undefined' && window.L) {
    return Promise.resolve(window.L)
  }
  if (leafletPromise) return leafletPromise

  leafletPromise = new Promise<LeafletStatic>((resolve, reject) => {
    if (!document.getElementById('beresin-leaflet-css')) {
      const link = document.createElement('link')
      link.id = 'beresin-leaflet-css'
      link.rel = 'stylesheet'
      link.href = '/assets/leaflet/leaflet.css'
      document.head.appendChild(link)
    }

    const script = document.createElement('script')
    script.id = 'beresin-leaflet-script'
    script.src = '/assets/leaflet/leaflet.js'
    script.async = true
    script.onload = () => {
      if (window.L) resolve(window.L)
      else reject(new Error('Leaflet lokal tidak tersedia'))
    }
    script.onerror = () => {
      leafletPromise = null
      reject(new Error('Leaflet lokal gagal dimuat'))
    }
    document.head.appendChild(script)
  })

  return leafletPromise
}

export interface PlaceSuggestion {
  id: string
  title: string
  subtitle: string
  fullLabel: string
  lat: number
  lng: number
  detailed?: Partial<DetailedGeoResult>
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] }
  properties?: {
    osm_id?: number
    name?: string
    street?: string
    housenumber?: string
    district?: string
    locality?: string
    city?: string
    county?: string
    state?: string
    postcode?: string
    countrycode?: string
  }
}

interface NominatimHit {
  place_id?: number
  name?: string
  display_name: string
  lat: string
  lon: string
}

export async function reverseGeocodeCoords(lat: number, lng: number): Promise<string | null> {
  const res = await reverseGeocodeDetailed(lat, lng)
  return res?.fullLabel || null
}

async function searchPlacesIndonesia(
  query: string,
  biasLat: number,
  biasLng: number,
  signal: AbortSignal,
): Promise<PlaceSuggestion[]> {
  const q = query.trim()
  if (q.length < 2) return []

  try {
    const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&lat=${biasLat}&lon=${biasLng}&limit=8`
    const res = await fetch(photonUrl, { signal, headers: { Accept: 'application/json' } })
    if (res.ok) {
      const json = (await res.json()) as { features?: PhotonFeature[] }
      const features = Array.isArray(json.features) ? json.features : []
      const idFeatures = features.filter(
        (f) => !f.properties?.countrycode || f.properties.countrycode.toUpperCase() === 'ID',
      )
      const picked = (idFeatures.length > 0 ? idFeatures : features).slice(0, 6)
      const mapped: PlaceSuggestion[] = picked
        .map((f, idx): PlaceSuggestion | null => {
          const coords = f.geometry?.coordinates
          const p = f.properties || {}
          if (!coords || coords.length < 2) return null
          const lng = Number(coords[0].toFixed(6))
          const lat = Number(coords[1].toFixed(6))
          const title = p.name || p.street || p.locality || p.district || p.city || q
          const streetLine = [
            p.name,
            p.street && p.street !== p.name ? `${p.street}${p.housenumber ? ` No. ${p.housenumber}` : ''}` : null,
          ]
            .filter(Boolean)
            .join(', ')
          const subParts = [
            p.street && p.street !== title ? `${p.street}${p.housenumber ? ` ${p.housenumber}` : ''}` : null,
            p.locality && p.locality !== title ? p.locality : null,
            p.district && p.district !== title ? p.district : null,
            p.city || p.county || null,
            p.state || null,
            p.postcode || null,
          ].filter(Boolean)
          const subtitle = Array.from(new Set(subParts)).join(', ')
          const fullLabel = subtitle ? `${title}, ${subtitle}` : title
          return {
            id: `ph-${p.osm_id ?? idx}-${lat}-${lng}`,
            title,
            subtitle: subtitle || 'Indonesia',
            fullLabel,
            lat,
            lng,
            detailed: {
              jalan: streetLine || title,
              kecamatan: p.district || p.locality || '',
              kota: p.city || p.county || '',
              provinsi: p.state || '',
              kode_pos: p.postcode || '',
              fullLabel,
            },
          }
        })
        .filter((x): x is PlaceSuggestion => x !== null)

      if (mapped.length > 0) return mapped
    }
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') return []
  }

  try {
    const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=id&limit=6&q=${encodeURIComponent(q)}`
    const res = await fetch(nomUrl, { signal, headers: { Accept: 'application/json' } })
    if (res.ok) {
      const rows = (await res.json()) as NominatimHit[]
      if (Array.isArray(rows)) {
        return rows.map((row, idx) => {
          const parts = row.display_name.split(',').map((s) => s.trim())
          const title = row.name || parts[0] || q
          const subtitle = parts.slice(1, 4).join(', ') || 'Indonesia'
          return {
            id: `nm-${row.place_id ?? idx}`,
            title,
            subtitle,
            fullLabel: parts.slice(0, 4).join(', '),
            lat: Number(Number(row.lat).toFixed(6)),
            lng: Number(Number(row.lon).toFixed(6)),
          }
        })
      }
    }
  } catch {
    // Ignore abort/network errors
  }

  return []
}

export interface MapPickResult {
  lat: number
  lng: number
  placeName?: string
  detailed?: DetailedGeoResult | null
  source?: 'user' | 'auto'
}

export function InteractiveMapPicker({
  lat,
  lng,
  selectedLabel = '',
  placeholder = 'Cari nama tempat, jalan, gedung, atau kampus...',
  onPick,
  onManualLabelChange,
  onRequestGps,
  onConfirm,
  confirmLabel = 'Konfirmasi',
  gpsLoading = false,
  gpsError = null,
  heightClass = 'h-64',
  inputId,
  showManualEdit = false,
}: {
  lat: number
  lng: number
  selectedLabel?: string
  placeholder?: string
  onPick: (coords: MapPickResult) => void
  onManualLabelChange?: (text: string) => void
  onRequestGps?: () => void
  onConfirm?: () => void
  confirmLabel?: string
  gpsLoading?: boolean
  gpsError?: string | null
  heightClass?: string
  inputId?: string
  showManualEdit?: boolean
}) {
  const mapElRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<LeafletMap | null>(null)
  const onPickRef = useRef(onPick)
  onPickRef.current = onPick
  const searchBoxRef = useRef<HTMLDivElement>(null)
  const programmaticMoveRef = useRef(false)
  const mapInteractionRef = useRef<'user' | 'auto'>('auto')
  const reverseTimerRef = useRef<number | null>(null)

  const [ready, setReady] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [resolving, setResolving] = useState(false)

  // Dedicated search input state (never overwritten by parent props)
  const [searchQuery, setSearchQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [hits, setHits] = useState<PlaceSuggestion[]>([])
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [noResult, setNoResult] = useState(false)

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [])

  useEffect(() => {
    const q = searchQuery.trim()
    if (q.length < 2) {
      setHits([])
      setNoResult(false)
      setSearching(false)
      return
    }

    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      setSearching(true)
      setNoResult(false)
      void searchPlacesIndonesia(q, lat, lng, controller.signal)
        .then((results) => {
          if (controller.signal.aborted) return
          setHits(results)
          setNoResult(results.length === 0)
          setDropdownOpen(true)
        })
        .finally(() => {
          if (!controller.signal.aborted) setSearching(false)
        })
    }, 240)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [searchQuery, lat, lng])

  function scheduleReverseGeocode(nextLat: number, nextLng: number, source: 'user' | 'auto' = 'user') {
    if (reverseTimerRef.current !== null) {
      window.clearTimeout(reverseTimerRef.current)
    }
    setResolving(true)
    reverseTimerRef.current = window.setTimeout(() => {
      void reverseGeocodeDetailed(nextLat, nextLng)
        .then((detailed) => {
          onPickRef.current({
            lat: nextLat,
            lng: nextLng,
            placeName: detailed?.fullLabel || `${nextLat.toFixed(5)}, ${nextLng.toFixed(5)}`,
            detailed,
            source,
          })
        })
        .finally(() => setResolving(false))
    }, 320)
  }

  useEffect(() => {
    let mounted = true
    void loadLeaflet()
      .then((L) => {
        if (!mounted || !mapElRef.current) return
        if (mapRef.current) {
          mapRef.current.remove()
          mapRef.current = null
        }

        const map = L.map(mapElRef.current, {
          center: [lat, lng],
          zoom: 17,
          zoomControl: false,
        })

        L.control.zoom({ position: 'bottomleft' }).addTo(map)

        // Google Maps roadmap tiles (crisp latest street & POI names)
        L.tileLayer('https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
          maxZoom: 20,
          attribution: 'Peta &copy; Google',
        }).addTo(map)

        map.on('movestart', () => {
          if (!programmaticMoveRef.current) {
            mapInteractionRef.current = 'user'
            setDragging(true)
          }
        })

        map.on('moveend', () => {
          const source = mapInteractionRef.current
          mapInteractionRef.current = 'auto'
          setDragging(false)
          if (programmaticMoveRef.current) {
            programmaticMoveRef.current = false
            return
          }
          const center = map.getCenter()
          const nextLat = Number(center.lat.toFixed(6))
          const nextLng = Number(center.lng.toFixed(6))
          scheduleReverseGeocode(nextLat, nextLng, source)
        })

        map.on('click', (e) => {
          if (!e.latlng) return
          const nextLat = Number(e.latlng.lat.toFixed(6))
          const nextLng = Number(e.latlng.lng.toFixed(6))
          mapInteractionRef.current = 'user'
          programmaticMoveRef.current = true
          map.flyTo([nextLat, nextLng], 17, { duration: 0.35 })
          scheduleReverseGeocode(nextLat, nextLng, 'user')
        })

        mapRef.current = map
        setReady(true)
        window.setTimeout(() => map.invalidateSize(), 150)
      })
      .catch(() => {
        if (mounted) setLoadError('Peta tidak dapat dimuat. Kamu tetap bisa mengisi alamat secara manual.')
      })

    return () => {
      mounted = false
      if (reverseTimerRef.current !== null) window.clearTimeout(reverseTimerRef.current)
      if (mapRef.current) {
        mapRef.current.remove()
        mapRef.current = null
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!mapRef.current) return
    const cur = mapRef.current.getCenter()
    if (Math.abs(cur.lat - lat) > 0.0001 || Math.abs(cur.lng - lng) > 0.0001) {
      programmaticMoveRef.current = true
      mapRef.current.flyTo([lat, lng], 17, { duration: 0.45 })
    }
  }, [lat, lng])

  function selectSuggestion(hit: PlaceSuggestion) {
    setSearchQuery('')
    setHits([])
    setNoResult(false)
    setDropdownOpen(false)
    mapInteractionRef.current = 'user'
    programmaticMoveRef.current = true
    mapRef.current?.flyTo([hit.lat, hit.lng], 17, { duration: 0.45 })
    onPick({
      lat: hit.lat,
      lng: hit.lng,
      placeName: hit.fullLabel,
      detailed: hit.detailed
        ? {
            provinsi: hit.detailed.provinsi || '',
            kota: hit.detailed.kota || '',
            kecamatan: hit.detailed.kecamatan || '',
            kode_pos: hit.detailed.kode_pos || '',
            jalan: hit.detailed.jalan || hit.title,
            fullLabel: hit.fullLabel,
          }
        : undefined,
      source: 'user',
    })
    // Enrich postal code & district via reverse geocode in background
    void reverseGeocodeDetailed(hit.lat, hit.lng).then((detailed) => {
      if (detailed) {
        onPickRef.current({
          lat: hit.lat,
          lng: hit.lng,
          placeName: hit.fullLabel,
          detailed: {
            ...detailed,
            jalan: hit.detailed?.jalan || hit.title || detailed.jalan,
            fullLabel: hit.fullLabel,
          },
          source: 'user',
        })
      }
    })
  }

  return (
    <div className="space-y-3">
      {/* Search Bar with Live Autocomplete */}
      <div ref={searchBoxRef} className="relative z-[1000]">
        <div className="relative flex items-center">
          <SearchIcon size={16} className="pointer-events-none absolute left-3.5 text-ink-muted" />
          <input
            id={inputId}
            type="text"
            value={searchQuery}
            onFocus={() => {
              if (hits.length > 0 || noResult) setDropdownOpen(true)
            }}
            onChange={(e) => {
              setSearchQuery(e.target.value)
              if (e.target.value.trim().length >= 2) setDropdownOpen(true)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                if (hits.length > 0) selectSuggestion(hits[0])
              } else if (e.key === 'Escape') {
                setDropdownOpen(false)
              }
            }}
            placeholder={placeholder}
            aria-label="Cari alamat atau nama tempat di peta"
            autoComplete="off"
            className="min-h-11 w-full rounded-xl border border-line-strong bg-canvas pl-10 pr-9 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Hapus pencarian"
              onClick={() => {
                setSearchQuery('')
                setHits([])
                setNoResult(false)
                setDropdownOpen(false)
              }}
              className="absolute right-2.5 inline-flex h-6 w-6 items-center justify-center rounded-full text-ink-muted hover:bg-subtle hover:text-ink"
            >
              <CloseIcon size={13} />
            </button>
          )}
        </div>

        {dropdownOpen && (searching || hits.length > 0 || noResult) && (
          <div className="absolute inset-x-0 top-full mt-1.5 max-h-60 overflow-y-auto rounded-xl border border-line bg-surface shadow-2xl z-[1100]">
            {searching ? (
              <p className="px-4 py-3 text-xs text-ink-2">Mencari lokasi...</p>
            ) : hits.length > 0 ? (
              <ul className="divide-y divide-line text-xs" role="listbox" aria-label="Saran lokasi">
                {hits.map((hit) => (
                  <li key={hit.id}>
                    <button
                      type="button"
                      onClick={() => selectSuggestion(hit)}
                      className="flex w-full items-start gap-2.5 px-3.5 py-3 text-left hover:bg-brand-soft/60 transition-colors"
                    >
                      <PinIcon size={15} className="mt-0.5 shrink-0 text-brand" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-ink">{hit.title}</span>
                        <span className="block truncate text-[11px] text-ink-2">{hit.subtitle}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="px-4 py-3 space-y-1.5 text-xs text-ink-2">
                <p>Tempat tidak ditemukan. Coba kata kunci lebih spesifik atau geser peta langsung.</p>
                {onManualLabelChange && searchQuery.trim().length >= 2 && (
                  <button
                    type="button"
                    onClick={() => {
                      onManualLabelChange(searchQuery.trim())
                      setSearchQuery('')
                      setDropdownOpen(false)
                    }}
                    className="font-semibold text-brand hover:underline"
                  >
                    Pakai "{searchQuery.trim()}" secara manual
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {gpsError && (
        <p className="rounded-lg bg-err-bg px-3 py-2 text-xs text-err-text">{gpsError}</p>
      )}

      {/* Shopee-Style Map Card: Dedicated Header Strip Above Map Canvas (Zero Pin Overlap) */}
      {loadError ? (
        <div className="rounded-xl border border-line bg-canvas p-4 text-xs text-ink-2">{loadError}</div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-xs">
          {/* Dedicated Top Strip: Alamat yang Dipilih (never collides with center pin) */}
          <div className="flex items-start justify-between gap-2 border-b border-line bg-surface px-3.5 py-2.5">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted">
                Alamat yang Dipilih
              </p>
              <p className="mt-0.5 text-xs font-semibold leading-snug text-ink line-clamp-2">
                {resolving
                  ? 'Membaca alamat titik lokasi...'
                  : selectedLabel.trim() || `${lat.toFixed(5)}, ${lng.toFixed(5)}`}
              </p>
            </div>
            <span className="shrink-0 font-mono text-[10px] text-ink-muted pt-0.5">
              {lat.toFixed(4)}, {lng.toFixed(4)}
            </span>
          </div>

          <div className="relative bg-subtle">
            <div ref={mapElRef} className={`${heightClass} w-full z-0`} />

            {/* Fixed Center Pin with Speech Bubble ("Alamatmu di sini") */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 z-[500] -translate-x-1/2 -translate-y-full"
            >
              <div
                className={`flex flex-col items-center transition-transform duration-150 ${
                  dragging ? '-translate-y-2' : 'translate-y-0'
                }`}
              >
                <div className="mb-1 whitespace-nowrap rounded-full bg-[#047857] px-2.5 py-1 text-[11px] font-bold text-white shadow-md">
                  {dragging ? 'Lepaskan titik di sini' : 'Alamatmu di sini'}
                </div>
                <div className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-[#047857] shadow-md">
                  <div className="h-1.5 w-1.5 rounded-full bg-[#6EE7B7]" />
                </div>
                <div className="h-2.5 w-0.5 rounded-b-full bg-[#047857]" />
              </div>
              <div
                className={`mx-auto h-1.5 rounded-full bg-black/30 blur-[1px] transition-all duration-150 ${
                  dragging ? 'w-2.5 opacity-40' : 'w-3.5 opacity-70'
                }`}
              />
            </div>

            {/* Floating Circular GPS Crosshair Button (Bottom-Right inside Map) */}
            {onRequestGps && (
              <button
                type="button"
                disabled={gpsLoading}
                onClick={onRequestGps}
                title="Gunakan lokasi saya saat ini (GPS)"
                aria-label="Gunakan lokasi saya saat ini (GPS)"
                className="absolute bottom-3 right-3 z-[500] inline-flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface text-ink shadow-lg hover:border-brand hover:text-brand transition-colors disabled:opacity-60"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={gpsLoading ? 'animate-spin text-brand' : ''}
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
                </svg>
              </button>
            )}

            {!ready && (
              <div className="absolute inset-0 z-[600] flex items-center justify-center bg-canvas/85 text-xs font-medium text-ink-2">
                Memuat peta...
              </div>
            )}
          </div>
        </div>
      )}

      {/* Optional Manual Edit Input */}
      {showManualEdit && onManualLabelChange && (
        <input
          id={`${inputId || 'loc'}-detail`}
          type="text"
          value={selectedLabel}
          onChange={(e) => onManualLabelChange(e.target.value)}
          placeholder="Edit nama tempat / patokan (opsional)..."
          className="min-h-10 w-full rounded-xl border border-line-strong bg-canvas px-3.5 text-xs text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
        />
      )}

      {onConfirm && (
        <button
          type="button"
          disabled={resolving}
          onClick={onConfirm}
          className="beresin-glossy-btn min-h-11 w-full rounded-xl text-sm font-bold text-white disabled:opacity-60"
        >
          {confirmLabel}
        </button>
      )}
    </div>
  )
}
