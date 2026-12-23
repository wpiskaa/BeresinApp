import { useEffect, useRef, useState } from 'react'
import {
  formatAddressSummary,
  loadSavedAddresses,
  subscribeSavedAddresses,
  upsertSavedAddress,
  type SavedAddress,
} from '../lib/addresses'
import { useAuth } from '../lib/auth-context'
import { AddressFormModal } from './AddressFormModal'
import { PinIcon } from './Icons'
import { InteractiveMapPicker, reverseGeocodeCoords } from './InteractiveMapPicker'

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
        : 'Indonesia'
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
  placeholder = 'Cari nama tempat, kampus, atau jalan...',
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
  const { user } = useAuth()
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>(() => loadSavedAddresses(user?.id))
  const [addOpen, setAddOpen] = useState(false)
  const [orderFor, setOrderFor] = useState<'self' | 'other'>('self')
  const [gpsError, setGpsError] = useState<string | null>(null)
  const [gpsLoading, setGpsLoading] = useState(false)
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null)
  const autoTriedRef = useRef(false)
  const userEditedRef = useRef(false)
  const orderForRef = useRef<'self' | 'other'>('self')

  useEffect(() => {
    setSavedAddresses(loadSavedAddresses(user?.id))
    return subscribeSavedAddresses(() => {
      setSavedAddresses(loadSavedAddresses(user?.id))
    })
  }, [user?.id])

  function detectGps(silent = false) {
    if (!('geolocation' in navigator)) {
      if (!silent) setGpsError('Peramban tidak mendukung deteksi GPS. Ketik alamat di kolom pencarian.')
      return
    }
    setGpsError(null)
    setGpsLoading(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLoading(false)
        if (silent && (userEditedRef.current || orderForRef.current === 'other')) return
        const lat = Number(pos.coords.latitude.toFixed(6))
        const lng = Number(pos.coords.longitude.toFixed(6))
        setCoords({ lat, lng })
        void reverseGeocodeCoords(lat, lng).then((resolved) => {
          const finalAddr = resolved || `${lat}, ${lng}`
          if (!userEditedRef.current || !silent) {
            onChange(finalAddr)
          }
        })
      },
      () => {
        setGpsLoading(false)
        if (!silent) {
          setGpsError('Izin GPS belum aktif. Cari nama tempat di kolom pencarian atau geser peta.')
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
    setGpsError(null)
    if (next === 'self') {
      userEditedRef.current = false
      onRecipientNameChange?.('')
      detectGps(false)
    } else {
      userEditedRef.current = true
      onChange('')
    }
  }

  function applySavedAddress(addr: SavedAddress) {
    userEditedRef.current = true
    setCoords({ lat: addr.lat, lng: addr.lng })
    onChange(formatAddressSummary(addr))
    if (orderFor === 'other' && onRecipientNameChange) {
      onRecipientNameChange(`${addr.nama_penerima} (${addr.no_telepon})`)
    }
  }

  return (
    <div className="space-y-3 rounded-2xl border border-line bg-canvas/70 p-3.5 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-semibold text-ink">
          {orderFor === 'other' ? 'Lokasi tujuan teman' : label}
        </label>

        {supportRecipientMode && (
          <div
            className="inline-flex rounded-full border border-line-strong bg-surface p-0.5 text-[11px] font-semibold"
            role="radiogroup"
            aria-label="Penerima layanan"
          >
            <button
              type="button"
              role="radio"
              aria-checked={orderFor === 'self'}
              onClick={() => handleSwitchOrderFor('self')}
              className={`min-h-8 rounded-full px-3 transition-colors ${
                orderFor === 'self' ? 'bg-brand text-white' : 'text-ink-2 hover:text-ink'
              }`}
            >
              Untuk saya
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={orderFor === 'other'}
              onClick={() => handleSwitchOrderFor('other')}
              className={`min-h-8 rounded-full px-3 transition-colors ${
                orderFor === 'other' ? 'bg-brand text-white' : 'text-ink-2 hover:text-ink'
              }`}
            >
              Untuk teman
            </button>
          </div>
        )}
      </div>

      {/* Quick Pick from Alamat Saya + Tambah Alamat Baru */}
      <div className="flex flex-wrap items-center gap-1.5">
        {savedAddresses.slice(0, 4).map((addr) => (
          <button
            key={addr.id}
            type="button"
            onClick={() => applySavedAddress(addr)}
            className="inline-flex min-h-8 max-w-[200px] items-center gap-1 rounded-full border border-line-strong bg-surface px-3 text-[11px] font-semibold text-ink hover:border-brand hover:text-brand transition-colors"
          >
            <PinIcon size={11} className="shrink-0 text-brand" />
            <span className="truncate">
              {addr.label}: {addr.jalan}
            </span>
          </button>
        ))}
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex min-h-8 items-center rounded-full border border-dashed border-brand/50 bg-brand-soft/40 px-3 text-[11px] font-bold text-brand hover:border-brand hover:bg-brand-soft transition-colors"
        >
          + Tambah Alamat Baru
        </button>
      </div>

      {supportRecipientMode && orderFor === 'other' && onRecipientNameChange && (
        <input
          id={`${id}-recipient`}
          type="text"
          required
          value={recipientName}
          onChange={(e) => onRecipientNameChange(e.target.value)}
          placeholder="Nama penerima (mis. Rina - Gedung B / Budi - Kost Melati)"
          aria-label="Nama teman atau penerima layanan"
          className="min-h-10 w-full rounded-xl border border-line-strong bg-surface px-3.5 text-xs text-ink placeholder:text-ink-muted"
        />
      )}

      <InteractiveMapPicker
        inputId={id}
        lat={coords?.lat ?? -7.8014}
        lng={coords?.lng ?? 110.3647}
        selectedLabel={value}
        heightClass="h-56"
        gpsLoading={gpsLoading}
        gpsError={gpsError}
        showManualEdit
        placeholder={
          orderFor === 'other'
            ? 'Cari alamat atau tempat tujuan teman...'
            : placeholder
        }
        onRequestGps={orderFor === 'self' ? () => detectGps(false) : undefined}
        onManualLabelChange={(text) => {
          userEditedRef.current = true
          onChange(text)
        }}
        onPick={({ lat: nextLat, lng: nextLng, placeName }) => {
          userEditedRef.current = true
          setCoords({ lat: nextLat, lng: nextLng })
          if (placeName) {
            onChange(placeName)
          } else if (!value.trim()) {
            onChange(`${nextLat}, ${nextLng}`)
          }
        }}
      />

      <p className="text-[11px] leading-relaxed text-ink-2">
        Alamat bebas diisi manual tanpa peta berbayar. Titik pertemuan pasti juga dapat dibagikan dan disepakati ulang lewat Chat Pesanan di dalam aplikasi (dilindungi escrow).
      </p>

      <AddressFormModal
        open={addOpen}
        defaultName={user?.nama || ''}
        defaultPhone={user?.no_whatsapp || ''}
        defaultLat={coords?.lat ?? null}
        defaultLng={coords?.lng ?? null}
        onClose={() => setAddOpen(false)}
        onSave={(data) => {
          const next = upsertSavedAddress(data, user?.id)
          setSavedAddresses(next)
          const saved = next[0]
          if (saved) applySavedAddress(saved)
          setAddOpen(false)
        }}
      />
    </div>
  )
}
