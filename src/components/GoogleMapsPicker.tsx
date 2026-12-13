import { useState } from 'react'
import { PinIcon } from './Icons'

export function buildGoogleMapsSearchUrl(placeName?: string, lat?: number | null, lng?: number | null): string {
  const query =
    placeName && placeName.trim()
      ? placeName.trim()
      : typeof lat === 'number' && typeof lng === 'number'
        ? `${lat},${lng}`
        : 'Indonesia'
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
}

export function buildGoogleMapsEmbedUrl(placeName?: string, lat?: number | null, lng?: number | null): string {
  const query =
    placeName && placeName.trim()
      ? placeName.trim()
      : typeof lat === 'number' && typeof lng === 'number'
        ? `${lat},${lng}`
        : 'Jakarta'
  return `https://www.google.com/maps?q=${encodeURIComponent(query)}&z=15&output=embed`
}

export function GoogleMapsBadgeLink({
  placeName,
  lat,
  lng,
  compact = false,
}: {
  placeName: string
  lat?: number | null
  lng?: number | null
  compact?: boolean
}) {
  return (
    <a
      href={buildGoogleMapsSearchUrl(placeName, lat, lng)}
      target="_blank"
      rel="noreferrer"
      className={`inline-flex items-center gap-1.5 rounded-lg border border-brand/25 bg-brand-soft font-semibold text-brand hover:bg-brand hover:text-white transition-colors ${
        compact ? 'min-h-8 px-2.5 text-[11px]' : 'min-h-10 px-3 text-xs'
      }`}
    >
      <PinIcon size={compact ? 12 : 14} />
      <span>Buka di Google Maps</span>
    </a>
  )
}

export function GoogleMapsLocationInput({
  id,
  label,
  value,
  onChange,
  placeholder = 'Ketik nama tempat sesuai Google Maps (dalam atau luar kampus)...',
  helperText = 'Bebas tentukan nama tempat yang terdaftar di Google Maps, baik di dalam kampus, kafe, stasiun, maupun area sekitar.',
}: {
  id: string
  label: string
  value: string
  onChange: (next: string) => void
  placeholder?: string
  helperText?: string
}) {
  const [showMap, setShowMap] = useState(false)
  const [geoStatus, setGeoStatus] = useState<string | null>(null)
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null)

  function handleUseGps() {
    if (!('geolocation' in navigator)) {
      setGeoStatus('Peramban tidak mendukung deteksi lokasi GPS.')
      return
    }
    setGeoStatus('Mengambil titik koordinat GPS...')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6))
        const lng = Number(pos.coords.longitude.toFixed(6))
        setCoords({ lat, lng })
        if (!value.trim()) {
          onChange(`${lat}, ${lng}`)
        }
        setShowMap(true)
        setGeoStatus(`Koordinat GPS aktif (${lat}, ${lng}). Kamu tetap bisa mengubah nama tempatnya.`)
      },
      () => {
        setGeoStatus('Izin lokasi ditolak. Ketik langsung nama tempat yang terdaftar di Google Maps.')
      },
      { timeout: 8000 },
    )
  }

  const hasQuery = Boolean(value.trim() || coords)

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="block text-sm font-semibold text-ink">
          {label}
        </label>
        <button
          type="button"
          onClick={handleUseGps}
          className="inline-flex min-h-8 items-center gap-1 rounded-md border border-line-strong bg-surface px-2.5 text-[11px] font-semibold text-brand hover:bg-brand-soft"
        >
          <PinIcon size={12} />
          Pakai lokasi GPS saya
        </button>
      </div>

      <input
        id={id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm text-ink placeholder:text-ink-muted"
      />

      <p className="text-xs text-ink-2">{geoStatus || helperText}</p>

      {hasQuery && (
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => setShowMap((v) => !v)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 text-xs font-semibold text-ink hover:bg-subtle"
          >
            <PinIcon size={13} className="text-brand" />
            {showMap ? 'Sembunyikan peta' : 'Lihat pratinjau Google Maps'}
          </button>
          <GoogleMapsBadgeLink
            placeName={value}
            lat={coords?.lat}
            lng={coords?.lng}
            compact
          />
        </div>
      )}

      {showMap && hasQuery && (
        <div className="overflow-hidden rounded-xl border border-line bg-subtle">
          <iframe
            title={`Pratinjau Google Maps untuk ${value || 'lokasi terpilih'}`}
            src={buildGoogleMapsEmbedUrl(value, coords?.lat, coords?.lng)}
            className="h-56 w-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      )}
    </div>
  )
}
