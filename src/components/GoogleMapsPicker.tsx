import { useEffect, useRef, useState } from 'react'
import { PinIcon } from './Icons'
import { InteractiveMapPicker } from './InteractiveMapPicker'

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
      className={`inline-flex items-center gap-1.5 rounded-full border border-brand/25 bg-brand-soft font-semibold text-brand hover:bg-brand hover:text-white transition-colors ${
        compact ? 'min-h-8 px-3 text-[11px]' : 'min-h-10 px-4 text-xs'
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
  supportRecipientMode = false,
  recipientName = '',
  onRecipientNameChange,
  autoDetectGps = false,
  placeholder = 'Ketik nama tempat atau alamat sesuai Google Maps...',
  helperText = 'Bebas isi nama tempat yang terdaftar di Google Maps, baik di dalam kampus, kafe, stasiun, maupun alamat teman.',
}: {
  id: string
  label: string
  value: string
  onChange: (next: string) => void
  supportRecipientMode?: boolean
  recipientName?: string
  onRecipientNameChange?: (next: string) => void
  autoDetectGps?: boolean
  placeholder?: string
  helperText?: string
}) {
  const [orderFor, setOrderFor] = useState<'self' | 'other'>('self')
  const [showMap, setShowMap] = useState(true)
  const [geoStatus, setGeoStatus] = useState<string | null>(null)
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({ lat: -6.3646, lng: 106.8295 })
  const autoTriedRef = useRef(false)
  const userEditedRef = useRef(false)
  const orderForRef = useRef<'self' | 'other'>('self')

  function detectGps(silent = false) {
    if (!('geolocation' in navigator)) {
      if (!silent) setGeoStatus('Peramban tidak mendukung deteksi lokasi otomatis. Ketik alamat Google Maps secara manual.')
      return
    }
    if (!silent) setGeoStatus('Mendeteksi titik lokasi kamu saat ini...')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (silent && (userEditedRef.current || orderForRef.current === 'other')) return
        const lat = Number(pos.coords.latitude.toFixed(6))
        const lng = Number(pos.coords.longitude.toFixed(6))
        setCoords({ lat, lng })
        if (!userEditedRef.current || !silent) {
          onChange(`${lat}, ${lng}`)
        }
        setGeoStatus('Lokasi kamu saat ini aktif. Kamu tetap bisa mengganti dengan nama tempat Google Maps.')
      },
      () => {
        if (!silent) {
          setGeoStatus('Akses lokasi belum diizinkan. Silakan ketik langsung nama tempat atau alamat sesuai Google Maps.')
        }
      },
      { timeout: 7000 },
    )
  }

  useEffect(() => {
    if (autoDetectGps && orderFor === 'self' && !autoTriedRef.current) {
      autoTriedRef.current = true
      detectGps(true)
    }
  }, [autoDetectGps, orderFor])

  function handleSwitchOrderFor(next: 'self' | 'other') {
    setOrderFor(next)
    orderForRef.current = next
    if (next === 'self') {
      userEditedRef.current = false
      onRecipientNameChange?.('')
      detectGps(false)
    } else {
      userEditedRef.current = true
      setShowMap(true)
      setGeoStatus('Masukkan nama penerima lalu geser pin di peta atau ketik alamat Google Maps temanmu.')
    }
  }

  const hasQuery = Boolean(value.trim() || coords)

  return (
    <div className="space-y-3 rounded-2xl border border-line bg-canvas/70 p-4">
      {supportRecipientMode && (
        <div className="space-y-2">
          <span className="block text-xs font-semibold text-ink-2">Pesanan ini untuk siapa?</span>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Penerima layanan">
            <button
              type="button"
              role="radio"
              aria-checked={orderFor === 'self'}
              onClick={() => handleSwitchOrderFor('self')}
              className={`min-h-10 rounded-full border px-3 text-xs font-semibold transition-colors ${
                orderFor === 'self'
                  ? 'border-brand bg-brand text-white'
                  : 'border-line-strong bg-surface text-ink hover:bg-subtle'
              }`}
            >
              Untuk saya (Lokasi saya)
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={orderFor === 'other'}
              onClick={() => handleSwitchOrderFor('other')}
              className={`min-h-10 rounded-full border px-3 text-xs font-semibold transition-colors ${
                orderFor === 'other'
                  ? 'border-brand bg-brand text-white'
                  : 'border-line-strong bg-surface text-ink hover:bg-subtle'
              }`}
            >
              Untuk teman / orang lain
            </button>
          </div>
        </div>
      )}

      {supportRecipientMode && orderFor === 'other' && onRecipientNameChange && (
        <div>
          <label htmlFor={`${id}-recipient`} className="mb-1 block text-xs font-semibold text-ink">
            Nama teman / penerima layanan
          </label>
          <input
            id={`${id}-recipient`}
            type="text"
            required
            value={recipientName}
            onChange={(e) => onRecipientNameChange(e.target.value)}
            placeholder="Contoh: Rina (Gedung B) atau Budi (Kost Melati)"
            className="min-h-11 w-full rounded-xl border border-line-strong bg-surface px-3.5 text-sm text-ink placeholder:text-ink-muted"
          />
        </div>
      )}

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor={id} className="block text-sm font-semibold text-ink">
            {orderFor === 'other' ? 'Alamat tujuan teman (sesuai Google Maps)' : label}
          </label>
          {orderFor === 'self' && (
            <button
              type="button"
              onClick={() => detectGps(false)}
              className="inline-flex min-h-8 items-center gap-1 rounded-full border border-brand/30 bg-brand-soft px-3 text-[11px] font-semibold text-brand hover:bg-brand hover:text-white transition-colors"
            >
              <PinIcon size={12} />
              Gunakan lokasi saya
            </button>
          )}
        </div>

        <input
          id={id}
          type="text"
          value={value}
          onChange={(e) => {
            userEditedRef.current = true
            onChange(e.target.value)
          }}
          placeholder={
            orderFor === 'other'
              ? 'Ketik alamat atau nama tempat teman di Google Maps...'
              : placeholder
          }
          className="min-h-11 w-full rounded-xl border border-line-strong bg-surface px-3.5 text-sm text-ink placeholder:text-ink-muted"
        />

        <p className="text-xs text-ink-2">{geoStatus || helperText}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        <button
          type="button"
          onClick={() => setShowMap((v) => !v)}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line-strong bg-surface px-3.5 text-xs font-semibold text-ink hover:bg-subtle"
        >
          <PinIcon size={13} className="text-brand" />
          {showMap ? 'Sembunyikan peta pin' : 'Pilih titik di peta (geser pin)'}
        </button>
        {hasQuery && <GoogleMapsBadgeLink placeName={value} lat={coords.lat} lng={coords.lng} compact />}
      </div>

      {showMap && (
        <InteractiveMapPicker
          lat={coords.lat}
          lng={coords.lng}
          onPick={({ lat: nextLat, lng: nextLng, placeName }) => {
            userEditedRef.current = true
            setCoords({ lat: nextLat, lng: nextLng })
            if (placeName) {
              onChange(placeName)
            } else if (!value.trim()) {
              onChange(`${nextLat}, ${nextLng}`)
            }
            setGeoStatus(`Pin dipilih pada koordinat ${nextLat}, ${nextLng}.`)
          }}
        />
      )}
    </div>
  )
}
