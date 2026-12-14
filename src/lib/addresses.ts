// Persistent structured "Alamat Saya" address book (localStorage per user, zero pre-seeded personal data)

export type AddressTag = 'Kos' | 'Kampus' | 'Rumah' | 'Kantor' | 'Lainnya'

export interface SavedAddress {
  id: string
  nama_penerima: string
  no_telepon: string
  provinsi: string
  kota: string
  kecamatan: string
  kode_pos: string
  jalan: string
  detail_lainnya: string
  label: AddressTag
  lat: number
  lng: number
  is_utama: boolean
  updated_at: string
}

export interface DetailedGeoResult {
  provinsi: string
  kota: string
  kecamatan: string
  kode_pos: string
  jalan: string
  fullLabel: string
}

const ADDRESSES_EVENT = 'beresin:addresses-changed'

function storageKey(userId?: string | null): string {
  return `beresin_saved_addresses_v1_${userId || 'guest'}`
}

export function formatRegionLine(addr: Pick<SavedAddress, 'kecamatan' | 'kota' | 'provinsi' | 'kode_pos'>): string {
  return [addr.kecamatan, addr.kota, addr.provinsi, addr.kode_pos]
    .map((s) => s.trim())
    .filter(Boolean)
    .join(', ')
    .toUpperCase()
}

export function formatAddressSummary(addr: Pick<SavedAddress, 'jalan' | 'detail_lainnya' | 'kecamatan' | 'kota' | 'provinsi' | 'kode_pos'>): string {
  const street = [addr.jalan.trim(), addr.detail_lainnya.trim()].filter(Boolean).join(' · ')
  const region = [addr.kecamatan, addr.kota, addr.provinsi, addr.kode_pos]
    .map((s) => s.trim())
    .filter(Boolean)
    .join(', ')
  return [street, region].filter(Boolean).join(', ')
}

export function formatShortLocation(addr: Pick<SavedAddress, 'jalan' | 'kecamatan' | 'kota'>): string {
  return [addr.jalan, addr.kecamatan, addr.kota]
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 3)
    .join(', ')
}

export function loadSavedAddresses(userId?: string | null): SavedAddress[] {
  try {
    const raw = localStorage.getItem(storageKey(userId))
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed as SavedAddress[]
  } catch {
    return []
  }
}

export function persistSavedAddresses(list: SavedAddress[], userId?: string | null): SavedAddress[] {
  // Ensure at most one primary address, and if list is non-empty at least one is primary
  let normalized = list.map((item) => ({ ...item }))
  if (normalized.length > 0 && !normalized.some((a) => a.is_utama)) {
    normalized[0].is_utama = true
  }
  // Sort primary address first, then most recently updated
  normalized = normalized.sort((a, b) => {
    if (a.is_utama !== b.is_utama) return a.is_utama ? -1 : 1
    return b.updated_at.localeCompare(a.updated_at)
  })
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(normalized))
    window.dispatchEvent(new CustomEvent(ADDRESSES_EVENT))
  } catch {
    // Ignore storage quota errors
  }
  return normalized
}

export function upsertSavedAddress(
  input: Omit<SavedAddress, 'id' | 'updated_at'> & { id?: string },
  userId?: string | null,
): SavedAddress[] {
  const current = loadSavedAddresses(userId)
  const id = input.id || `addr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
  const nextItem: SavedAddress = {
    ...input,
    id,
    updated_at: new Date().toISOString(),
  }

  const base = current.filter((a) => a.id !== id).map((a) => (nextItem.is_utama ? { ...a, is_utama: false } : a))
  return persistSavedAddresses([nextItem, ...base], userId)
}

export function deleteSavedAddress(id: string, userId?: string | null): SavedAddress[] {
  const current = loadSavedAddresses(userId).filter((a) => a.id !== id)
  return persistSavedAddresses(current, userId)
}

export function setPrimaryAddress(id: string, userId?: string | null): SavedAddress[] {
  const current = loadSavedAddresses(userId).map((a) => ({
    ...a,
    is_utama: a.id === id,
  }))
  return persistSavedAddresses(current, userId)
}

export function subscribeSavedAddresses(listener: () => void): () => void {
  window.addEventListener(ADDRESSES_EVENT, listener)
  window.addEventListener('storage', listener)
  return () => {
    window.removeEventListener(ADDRESSES_EVENT, listener)
    window.removeEventListener('storage', listener)
  }
}

export async function reverseGeocodeDetailed(lat: number, lng: number): Promise<DetailedGeoResult | null> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1&accept-language=id`,
      { headers: { Accept: 'application/json' } },
    )
    if (!res.ok) return null
    const json = (await res.json()) as {
      display_name?: string
      name?: string
      address?: Record<string, string>
    }
    const addr = json.address || {}
    const jalanParts = [
      json.name || addr.amenity || addr.building || addr.house_name || '',
      addr.road || addr.pedestrian || addr.footway || '',
      addr.house_number ? `No. ${addr.house_number}` : '',
      addr.neighbourhood || addr.hamlet || '',
    ].filter(Boolean)
    const jalan = Array.from(new Set(jalanParts)).join(', ')
    const kecamatan = addr.suburb || addr.village || addr.city_district || addr.municipality || ''
    const kota = addr.city || addr.town || addr.county || addr.regency || ''
    const provinsi = addr.state || addr.region || ''
    const kode_pos = addr.postcode || ''

    const fullParts = [jalan, kecamatan, kota, provinsi, kode_pos].filter(Boolean)
    const fullLabel =
      fullParts.length > 0
        ? fullParts.join(', ')
        : json.display_name
          ? json.display_name.split(',').slice(0, 4).join(', ').trim()
          : `${lat.toFixed(5)}, ${lng.toFixed(5)}`

    return {
      provinsi,
      kota,
      kecamatan,
      kode_pos,
      jalan: jalan || fullLabel.split(',')[0] || '',
      fullLabel,
    }
  } catch {
    return null
  }
}
