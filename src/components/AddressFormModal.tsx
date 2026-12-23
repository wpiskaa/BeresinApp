import { useEffect, useRef, useState } from 'react'
import {
  formatAddressSummary,
  reverseGeocodeDetailed,
  type AddressTag,
  type SavedAddress,
} from '../lib/addresses'
import { useModalFocus } from '../lib/useModalFocus'
import { validateMinLength, validateWhatsapp } from '../lib/validation'
import { CloseIcon, PinIcon } from './Icons'
import { InteractiveMapPicker } from './InteractiveMapPicker'

const TAG_OPTIONS: AddressTag[] = ['Kos', 'Kampus', 'Rumah', 'Kantor', 'Lainnya']

export function AddressFormModal({
  open,
  initial,
  defaultName = '',
  defaultPhone = '',
  defaultLat = null,
  defaultLng = null,
  onClose,
  onSave,
  onDelete,
}: {
  open: boolean
  initial?: SavedAddress | null
  defaultName?: string
  defaultPhone?: string
  defaultLat?: number | null
  defaultLng?: number | null
  onClose: () => void
  onSave: (data: Omit<SavedAddress, 'id' | 'updated_at'> & { id?: string }) => void
  onDelete?: (id: string) => void
}) {
  const [namaPenerima, setNamaPenerima] = useState('')
  const [noTelepon, setNoTelepon] = useState('')
  const [provinsi, setProvinsi] = useState('')
  const [kota, setKota] = useState('')
  const [kecamatan, setKecamatan] = useState('')
  const [kodePos, setKodePos] = useState('')
  const [jalan, setJalan] = useState('')
  const [detailLainnya, setDetailLainnya] = useState('')
  const [label, setLabel] = useState<AddressTag>('Kos')
  const [isUtama, setIsUtama] = useState(true)
  const [lat, setLat] = useState<number | null>(defaultLat)
  const [lng, setLng] = useState<number | null>(defaultLng)
  const [coordinatesSelected, setCoordinatesSelected] = useState(
    Boolean(initial) || (defaultLat !== null && defaultLng !== null),
  )
  const [mapPreviewLabel, setMapPreviewLabel] = useState('')
  const [gpsLoading, setGpsLoading] = useState(false)
  const [gpsError, setGpsError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [showMap, setShowMap] = useState(true)

  useEffect(() => {
    if (!open) return
    setFormError(null)
    setGpsError(null)
    if (initial) {
      setNamaPenerima(initial.nama_penerima)
      setNoTelepon(initial.no_telepon)
      setProvinsi(initial.provinsi)
      setKota(initial.kota)
      setKecamatan(initial.kecamatan)
      setKodePos(initial.kode_pos)
      setJalan(initial.jalan)
      setDetailLainnya(initial.detail_lainnya)
      setLabel(initial.label || 'Kos')
      setIsUtama(initial.is_utama)
      setLat(initial.lat)
      setLng(initial.lng)
      setCoordinatesSelected(true)
      setMapPreviewLabel(formatAddressSummary(initial))
    } else {
      setNamaPenerima(defaultName)
      setNoTelepon(defaultPhone)
      setProvinsi('')
      setKota('')
      setKecamatan('')
      setKodePos('')
      setJalan('')
      setDetailLainnya('')
      setLabel('Kos')
      setIsUtama(true)
      setLat(defaultLat)
      setLng(defaultLng)
      setCoordinatesSelected(defaultLat !== null && defaultLng !== null)
      setMapPreviewLabel('')
    }
  }, [open, initial, defaultName, defaultPhone, defaultLat, defaultLng])

  const dialogRef = useRef<HTMLDivElement>(null)
  useModalFocus(open, dialogRef, onClose)

  if (!open) return null

  function detectGps() {
    if (!('geolocation' in navigator)) {
      setGpsError('Peramban tidak mendukung GPS. Cari alamat langsung di kolom peta.')
      return
    }
    setGpsError(null)
    setGpsLoading(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLat = Number(pos.coords.latitude.toFixed(6))
        const nextLng = Number(pos.coords.longitude.toFixed(6))
        setLat(nextLat)
        setLng(nextLng)
        setCoordinatesSelected(true)
        void reverseGeocodeDetailed(nextLat, nextLng)
          .then((detailed) => {
            if (detailed) {
              if (detailed.provinsi) setProvinsi(detailed.provinsi)
              if (detailed.kota) setKota(detailed.kota)
              if (detailed.kecamatan) setKecamatan(detailed.kecamatan)
              if (detailed.kode_pos) setKodePos(detailed.kode_pos)
              if (detailed.jalan) setJalan(detailed.jalan)
              setMapPreviewLabel(detailed.fullLabel)
            } else {
              setMapPreviewLabel(`${nextLat}, ${nextLng}`)
            }
          })
          .finally(() => setGpsLoading(false))
      },
      () => {
        setGpsLoading(false)
        setGpsError('Izin GPS belum aktif di browser. Cari alamat di kolom peta atau geser peta manual.')
      },
      { timeout: 7000 },
    )
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const err =
      validateMinLength(namaPenerima, 2, 'Nama lengkap') ||
      validateWhatsapp(noTelepon, true) ||
      validateMinLength(provinsi, 2, 'Provinsi') ||
      validateMinLength(kota, 2, 'Kota / Kabupaten') ||
      validateMinLength(kecamatan, 2, 'Kecamatan') ||
      validateMinLength(jalan, 4, 'Nama jalan, gedung, no. rumah')

    if (err) {
      setFormError(err)
      return
    }
    if (!coordinatesSelected || lat === null || lng === null) {
      setFormError('Pilih titik lokasi melalui GPS, pencarian, atau peta sebelum menyimpan alamat.')
      return
    }
    const cleanPostal = kodePos.replace(/\D/g, '')
    if (cleanPostal && cleanPostal.length !== 5) {
      setFormError('Kode pos harus terdiri dari 5 digit angka.')
      return
    }

    setFormError(null)
    onSave({
      id: initial?.id,
      nama_penerima: namaPenerima.trim(),
      no_telepon: noTelepon.trim(),
      provinsi: provinsi.trim(),
      kota: kota.trim(),
      kecamatan: kecamatan.trim(),
      kode_pos: cleanPostal,
      jalan: jalan.trim(),
      detail_lainnya: detailLainnya.trim(),
      label,
      lat,
      lng,
      is_utama: isUtama,
    })
  }

  const liveSummary =
    mapPreviewLabel ||
    formatAddressSummary({
      jalan,
      detail_lainnya: detailLainnya,
      kecamatan,
      kota,
      provinsi,
      kode_pos: kodePos,
    })

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="addr-form-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="flex w-full sm:max-w-xl max-h-[94dvh] flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl border border-line bg-surface shadow-2xl">
        {/* Sticky Header */}
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div>
            <h2 id="addr-form-title" className="text-base font-bold text-ink">
              {initial ? 'Ubah Alamat' : 'Tambah Alamat Baru'}
            </h2>
            <p className="text-xs text-ink-2">
              Pin titik di peta untuk mengisi wilayah otomatis, atau isi detail secara manual.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup formulir alamat"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line text-ink-2 hover:bg-subtle hover:text-ink"
          >
            <CloseIcon size={17} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {formError && (
            <div role="alert" className="rounded-xl bg-err-bg px-4 py-3 text-xs font-medium text-err-text">
              {formError}
            </div>
          )}

          {/* Section 1: Kontak */}
          <fieldset className="space-y-3">
            <legend className="text-xs font-bold uppercase tracking-wide text-ink-muted">Kontak</legend>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="addr-nama" className="mb-1 block text-xs font-semibold text-ink">
                  Nama Lengkap
                </label>
                <input
                  id="addr-nama"
                  type="text"
                  required
                  value={namaPenerima}
                  onChange={(e) => setNamaPenerima(e.target.value)}
                  placeholder="Nama penerima layanan"
                  className="min-h-10 w-full rounded-xl border border-line-strong bg-canvas px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="addr-phone" className="mb-1 block text-xs font-semibold text-ink">
                  Nomor Telepon / WhatsApp
                </label>
                <input
                  id="addr-phone"
                  type="tel"
                  required
                  value={noTelepon}
                  onChange={(e) => setNoTelepon(e.target.value)}
                  placeholder="08xxxxxxxxxx atau +628xxxxxxxxxx"
                  className="min-h-10 w-full rounded-xl border border-line-strong bg-canvas px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
                />
              </div>
            </div>
          </fieldset>

          {/* Section 2: Pin Peta (Auto-fill Provinsi, Kota, Kecamatan, Kode Pos, Jalan) */}
          <div className="space-y-2.5 border-t border-line pt-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-ink-muted">
                <PinIcon size={13} className="text-brand" />
                Pin Lokasi di Peta · Isi Wilayah Otomatis
              </span>
              <button
                type="button"
                onClick={() => setShowMap((v) => !v)}
                className="text-xs font-semibold text-brand hover:underline"
              >
                {showMap ? 'Sembunyikan peta' : 'Tampilkan peta'}
              </button>
            </div>

            {showMap && (
              <InteractiveMapPicker
                inputId="addr-map-search"
                lat={lat ?? -7.8014}
                lng={lng ?? 110.3647}
                selectedLabel={liveSummary}
                heightClass="h-56"
                gpsLoading={gpsLoading}
                gpsError={gpsError}
                onRequestGps={detectGps}
                onPick={({ lat: nextLat, lng: nextLng, placeName, detailed }) => {
                  setLat(nextLat)
                  setLng(nextLng)
                  setCoordinatesSelected(true)
                  if (placeName) setMapPreviewLabel(placeName)
                  if (detailed) {
                    if (detailed.provinsi) setProvinsi(detailed.provinsi)
                    if (detailed.kota) setKota(detailed.kota)
                    if (detailed.kecamatan) setKecamatan(detailed.kecamatan)
                    if (detailed.kode_pos) setKodePos(detailed.kode_pos)
                    if (detailed.jalan) setJalan(detailed.jalan)
                  }
                }}
              />
            )}
          </div>

          {/* Section 3: Alamat Terstruktur */}
          <fieldset className="space-y-3 border-t border-line pt-4">
            <legend className="text-xs font-bold uppercase tracking-wide text-ink-muted">Alamat</legend>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="addr-prov" className="mb-1 block text-xs font-semibold text-ink">
                  Provinsi
                </label>
                <input
                  id="addr-prov"
                  type="text"
                  required
                  value={provinsi}
                  onChange={(e) => setProvinsi(e.target.value)}
                  placeholder="Contoh: DI Yogyakarta"
                  className="min-h-10 w-full rounded-xl border border-line-strong bg-canvas px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="addr-kota" className="mb-1 block text-xs font-semibold text-ink">
                  Kota / Kabupaten
                </label>
                <input
                  id="addr-kota"
                  type="text"
                  required
                  value={kota}
                  onChange={(e) => setKota(e.target.value)}
                  placeholder="Contoh: Kab. Bantul"
                  className="min-h-10 w-full rounded-xl border border-line-strong bg-canvas px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="addr-kec" className="mb-1 block text-xs font-semibold text-ink">
                  Kecamatan
                </label>
                <input
                  id="addr-kec"
                  type="text"
                  required
                  value={kecamatan}
                  onChange={(e) => setKecamatan(e.target.value)}
                  placeholder="Contoh: Kasihan"
                  className="min-h-10 w-full rounded-xl border border-line-strong bg-canvas px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="addr-pos" className="mb-1 block text-xs font-semibold text-ink">
                  Kode Pos
                </label>
                <input
                  id="addr-pos"
                  type="text"
                  inputMode="numeric"
                  maxLength={5}
                  value={kodePos}
                  onChange={(e) => setKodePos(e.target.value.replace(/\D/g, '').slice(0, 5))}
                  placeholder="5 digit angka"
                  className="min-h-10 w-full rounded-xl border border-line-strong bg-canvas px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="addr-jalan" className="mb-1 block text-xs font-semibold text-ink">
                Nama Jalan, Gedung, No. Rumah
              </label>
              <input
                id="addr-jalan"
                type="text"
                required
                value={jalan}
                onChange={(e) => setJalan(e.target.value)}
                placeholder="Nama jalan, nomor rumah, nama kos, atau gedung kampus"
                className="min-h-10 w-full rounded-xl border border-line-strong bg-canvas px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="addr-detail" className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-ink">
                <span>Detail Lainnya</span>
                <span className="rounded bg-subtle px-1.5 py-0.5 text-[10px] font-medium text-ink-muted">
                  Opsional
                </span>
              </label>
              <input
                id="addr-detail"
                type="text"
                value={detailLainnya}
                onChange={(e) => setDetailLainnya(e.target.value)}
                placeholder="Blok / Unit No., lantai, atau patokan sekitar"
                className="min-h-10 w-full rounded-xl border border-line-strong bg-canvas px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
              />
            </div>
          </fieldset>

          {/* Section 4: Label & Utama */}
          <div className="space-y-3 border-t border-line pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-ink">Tandai Sebagai:</span>
              <div className="flex flex-wrap gap-1.5">
                {TAG_OPTIONS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setLabel(tag)}
                    className={`min-h-8 rounded-full border px-3 text-xs font-semibold transition-colors ${
                      label === tag
                        ? 'border-brand bg-brand text-white'
                        : 'border-line-strong bg-canvas text-ink-2 hover:text-ink'
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex min-h-10 cursor-pointer items-center justify-between rounded-xl border border-line bg-canvas px-3.5 text-xs font-semibold text-ink">
              <span>Atur sebagai Alamat Utama</span>
              <input
                type="checkbox"
                checked={isUtama}
                onChange={(e) => setIsUtama(e.target.checked)}
                className="h-4 w-4 accent-brand"
              />
            </label>
          </div>

          <div className="flex items-center gap-2 pt-1">
            {initial && onDelete && (
              <button
                type="button"
                onClick={() => onDelete(initial.id)}
                className="min-h-11 rounded-xl border border-err-text/30 bg-err-bg px-4 text-sm font-semibold text-err-text hover:opacity-90"
              >
                Hapus
              </button>
            )}
            <button
              type="submit"
              className="beresin-glossy-btn min-h-11 flex-1 rounded-xl text-sm font-bold text-white"
            >
              Simpan Alamat
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
