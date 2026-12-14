import { useEffect, useRef, useState } from 'react'
import { PinIcon, SearchIcon } from './Icons'

interface LeafletMap {
  setView: (center: [number, number], zoom: number) => LeafletMap
  flyTo: (center: [number, number], zoom?: number, options?: { duration?: number }) => LeafletMap
  on: (event: string, handler: (e: { latlng: { lat: number; lng: number } }) => void) => void
  remove: () => void
  invalidateSize: () => void
}

interface LeafletMarker {
  setLatLng: (coords: [number, number]) => LeafletMarker
  getLatLng: () => { lat: number; lng: number }
  on: (event: string, handler: () => void) => void
  addTo: (map: LeafletMap) => LeafletMarker
}

interface LeafletStatic {
  map: (el: HTMLElement, opts?: Record<string, unknown>) => LeafletMap
  tileLayer: (url: string, opts?: Record<string, unknown>) => { addTo: (map: LeafletMap) => void }
  marker: (coords: [number, number], opts?: Record<string, unknown>) => LeafletMarker
  divIcon: (opts: Record<string, unknown>) => unknown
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
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'
      document.head.appendChild(link)
    }

    const script = document.createElement('script')
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
    script.async = true
    script.onload = () => {
      if (window.L) resolve(window.L)
      else reject(new Error('Leaflet tidak tersedia'))
    }
    script.onerror = () => {
      const fallback = document.createElement('script')
      fallback.src = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js'
      fallback.async = true
      fallback.onload = () => {
        if (window.L) resolve(window.L)
        else reject(new Error('Leaflet gagal dimuat'))
      }
      fallback.onerror = () => reject(new Error('Gagal memuat peta interaktif'))
      document.head.appendChild(fallback)
    }
    document.head.appendChild(script)
  })

  return leafletPromise
}

interface SearchHit {
  display_name: string
  lat: string
  lon: string
}

export function InteractiveMapPicker({
  lat,
  lng,
  onPick,
  heightClass = 'h-64',
}: {
  lat: number
  lng: number
  onPick: (coords: { lat: number; lng: number; placeName?: string }) => void
  heightClass?: string
}) {
  const mapElRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<LeafletMap | null>(null)
  const markerRef = useRef<LeafletMarker | null>(null)
  const onPickRef = useRef(onPick)
  onPickRef.current = onPick

  const [ready, setReady] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [resolving, setResolving] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [hits, setHits] = useState<SearchHit[]>([])

  async function reverseGeocode(nextLat: number, nextLng: number) {
    setResolving(true)
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${nextLat}&lon=${nextLng}&zoom=18&addressdetails=1`,
        { headers: { Accept: 'application/json' } },
      )
      if (res.ok) {
        const json = (await res.json()) as { display_name?: string; name?: string }
        const label =
          json.name ||
          (json.display_name ? json.display_name.split(',').slice(0, 3).join(', ') : undefined)
        onPickRef.current({ lat: nextLat, lng: nextLng, placeName: label })
        return
      }
    } catch {
      // Fallback to raw coordinates if offline
    } finally {
      setResolving(false)
    }
    onPickRef.current({ lat: nextLat, lng: nextLng })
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
          zoom: 15,
          zoomControl: true,
        })

        // Google Maps roadmap tiles (with crisp labels matching Google Maps)
        L.tileLayer('https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
          maxZoom: 20,
          attribution: 'Peta &copy; Google',
        }).addTo(map)

        const pinIcon = L.divIcon({
          className: 'beresin-map-pin',
          html: `<div style="display:flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:9999px;background:#047857;border:3px solid #ffffff;box-shadow:0 6px 16px rgba(4,120,87,0.45);cursor:grab;"><div style="width:10px;height:10px;border-radius:9999px;background:#6EE7B7;"></div></div>`,
          iconSize: [36, 36],
          iconAnchor: [18, 18],
        })

        const marker = L.marker([lat, lng], {
          draggable: true,
          icon: pinIcon,
        }).addTo(map)

        marker.on('dragend', () => {
          const pos = marker.getLatLng()
          const nextLat = Number(pos.lat.toFixed(6))
          const nextLng = Number(pos.lng.toFixed(6))
          onPickRef.current({ lat: nextLat, lng: nextLng })
          void reverseGeocode(nextLat, nextLng)
        })

        map.on('click', (e) => {
          const nextLat = Number(e.latlng.lat.toFixed(6))
          const nextLng = Number(e.latlng.lng.toFixed(6))
          marker.setLatLng([nextLat, nextLng])
          onPickRef.current({ lat: nextLat, lng: nextLng })
          void reverseGeocode(nextLat, nextLng)
        })

        mapRef.current = map
        markerRef.current = marker
        setReady(true)
        window.setTimeout(() => map.invalidateSize(), 150)
      })
      .catch(() => {
        if (mounted) setLoadError('Peta interaktif sedang tidak dapat dimuat. Kamu tetap bisa mengetik alamat manual.')
      })

    return () => {
      mounted = false
      if (mapRef.current) {
        mapRef.current.remove()
        mapRef.current = null
      }
    }
    // Initialize map once; subsequent coordinate updates sync via effect below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!mapRef.current || !markerRef.current) return
    const cur = markerRef.current.getLatLng()
    if (Math.abs(cur.lat - lat) > 0.00005 || Math.abs(cur.lng - lng) > 0.00005) {
      markerRef.current.setLatLng([lat, lng])
      mapRef.current.flyTo([lat, lng], 16, { duration: 0.6 })
    }
  }, [lat, lng])

  async function handleSearchPlace() {
    const q = searchQuery.trim()
    if (q.length < 2) return
    setSearching(true)
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&countrycodes=id&limit=5&q=${encodeURIComponent(q)}`,
        { headers: { Accept: 'application/json' } },
      )
      if (res.ok) {
        const data = (await res.json()) as SearchHit[]
        setHits(Array.isArray(data) ? data : [])
      }
    } catch {
      setHits([])
    } finally {
      setSearching(false)
    }
  }

  function selectHit(hit: SearchHit) {
    const nextLat = Number(Number(hit.lat).toFixed(6))
    const nextLng = Number(Number(hit.lon).toFixed(6))
    const shortName = hit.display_name.split(',').slice(0, 3).join(', ')
    setHits([])
    setSearchQuery(shortName)
    onPick({ lat: nextLat, lng: nextLng, placeName: shortName })
  }

  return (
    <div className="space-y-2.5">
      {/* Search place on map (uses div + button type="button" so it safely embeds inside parent forms) */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <SearchIcon
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                void handleSearchPlace()
              }
            }}
            placeholder="Cari lokasi di peta (mis. Margo City, Stasiun, Perpustakaan)..."
            aria-label="Cari nama tempat di peta"
            className="min-h-10 w-full rounded-xl border border-line-strong bg-surface pl-9 pr-3 text-xs text-ink placeholder:text-ink-muted"
          />
        </div>
        <button
          type="button"
          disabled={searching}
          onClick={() => void handleSearchPlace()}
          className="min-h-10 rounded-xl border border-line-strong bg-surface px-3.5 text-xs font-semibold text-ink hover:bg-subtle disabled:opacity-50"
        >
          {searching ? 'Mencari...' : 'Cari di peta'}
        </button>
      </div>

      {hits.length > 0 && (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface text-xs">
          {hits.map((hit, idx) => (
            <li key={`${hit.lat}-${hit.lon}-${idx}`}>
              <button
                type="button"
                onClick={() => selectHit(hit)}
                className="flex w-full items-start gap-2 px-3 py-2.5 text-left hover:bg-brand-soft/50"
              >
                <PinIcon size={14} className="mt-0.5 text-brand shrink-0" />
                <span className="line-clamp-2 text-ink">{hit.display_name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Draggable Pin Map Canvas */}
      {loadError ? (
        <div className="rounded-xl border border-line bg-canvas p-4 text-xs text-ink-2">
          {loadError}
        </div>
      ) : (
        <div className="relative overflow-hidden rounded-2xl border border-line bg-subtle">
          <div ref={mapElRef} className={`${heightClass} w-full z-0`} />
          {!ready && (
            <div className="absolute inset-0 flex items-center justify-center bg-canvas/80 text-xs font-medium text-ink-2">
              Memuat peta interaktif...
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-2">
        <span>
          Geser pin hijau atau klik titik mana saja di peta untuk menentukan koordinat akurat.
        </span>
        <span className="font-mono font-semibold text-ink">
          {resolving ? 'Membaca alamat...' : `${lat.toFixed(5)}, ${lng.toFixed(5)}`}
        </span>
      </div>
    </div>
  )
}
