import { useCallback, useEffect, useState } from 'react'
import { useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { FileIcon } from '../components/Icons'
import { formatUnitLabel, orderStatusTone, StatusTag } from '../components/StatusTag'
import { EmptyState, ErrorState, LoadingState } from '../components/UiStates'
import { apiRequest, ApiError, createIdempotencyKey, downloadApiFile, formatDateWib, formatRupiah, getAuthEntryUrl, resolveMediaUrl } from '../lib/api'
import { useAuth } from '../lib/auth-context'
import {
  validateBankNumber,
  validateImageFile,
  validateMinLength,
  validatePositiveNumber,
} from '../lib/validation'

type ProviderTab = 'jasa' | 'portofolio' | 'penawaran' | 'verifikasi' | 'saldo'

interface ProviderService {
  id: string
  judul: string
  deskripsi?: string
  kategori_id?: string
  harga: number
  satuan?: 'per_proyek' | 'per_jam' | 'per_hari' | string
  durasi_menit?: number
  harga_termasuk_biaya?: boolean
  status?: string
  fotos?: Array<{ id?: number | string; url?: string }>
  zona_ids?: string[]
  titik_temu_ids?: string[]
  area?: Array<{
    zona?: { id?: string } | null
    titik_temu?: { id?: string } | null
  }>
}

function normalizeProviderServices(value: unknown): ProviderService[] | null {
  if (Array.isArray(value)) return value as ProviderService[]
  if (!value || typeof value !== 'object') return null
  const payload = value as { data?: unknown; services?: unknown }
  if (Array.isArray(payload.data)) return payload.data as ProviderService[]
  if (Array.isArray(payload.services)) return payload.services as ProviderService[]
  return null
}

interface ServiceStats {
  dilihat: number
  jumlah_dipesan: number
  rating_rata: number
  jumlah_ulasan: number
  jumlah_selesai: number
}

interface BalanceInfo {
  saldo_tersedia?: number
  saldo_tertahan?: number
  saldo_diblokir?: number
  mutasi?: Array<{ id?: string; tipe?: string; nominal?: number; keterangan?: string; created_at?: string }>
}

interface BankAccount {
  id: string
  bank: string
  nomor?: string
  nomor_masked?: string
  nama_pemilik: string
  status_cocok?: boolean | string
  dikonfirmasi_admin?: boolean
  aktif?: boolean
}

function canReceivePayout(bank: BankAccount): boolean {
  return Boolean(
    bank.aktif !== false &&
      bank.dikonfirmasi_admin === true &&
      ['cocok', 'disetujui_manual'].includes(String(bank.status_cocok || '').toLowerCase()),
  )
}

interface PayoutItem {
  id: string
  nominal: number
  status?: string
  created_at?: string
  dibuat_pada?: string
}

interface VerificationInfo {
  status?: string
  catatan_admin?: string
}

interface Category {
  id: string
  nama: string
}

interface PortfolioItem {
  id: string
  judul: string
  deskripsi?: string
  foto_url?: string
  keahlian_id?: string | null
}

interface IncomingRequest {
  id: string
  judul: string
  deskripsi?: string
  anggaran?: number | null
  tenggat?: string
  kategori?: { nama?: string } | null
}

interface MyOfferItem {
  id: string
  harga: number
  durasi_menit?: number
  catatan?: string
  status?: string
  permintaan?: { judul?: string } | null
}

interface OpsiDraft {
  nama: string
  harga_tambahan: string
}

interface JadwalDraft {
  hari: number
  jam_mulai: string
  jam_selesai: string
  kuota: string
}

interface ZoneOption {
  id: string
  nama: string
}

interface MeetingPointOption {
  id: string
  nama: string
  zona?: { nama?: string } | null
}

function ServiceAreaFields({
  idPrefix,
  zones,
  meetingPoints,
  zonaIds,
  titikTemuIds,
  onZonaChange,
  onTitikTemuChange,
}: {
  idPrefix: string
  zones: ZoneOption[]
  meetingPoints: MeetingPointOption[]
  zonaIds: string[]
  titikTemuIds: string[]
  onZonaChange: (ids: string[]) => void
  onTitikTemuChange: (ids: string[]) => void
}) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div>
        <label htmlFor={`${idPrefix}-zones`} className="mb-1 block text-xs font-semibold text-ink">
          Zona layanan
        </label>
        <select
          id={`${idPrefix}-zones`}
          multiple
          size={Math.min(5, Math.max(2, zones.length))}
          value={zonaIds}
          onChange={(e) => onZonaChange(Array.from(e.target.selectedOptions, (option) => option.value))}
          className="min-h-24 w-full rounded-lg border border-line-strong bg-canvas px-2.5 py-2 text-xs"
        >
          {zones.map((zone) => (
            <option key={zone.id} value={zone.id}>
              {zone.nama}
            </option>
          ))}
        </select>
        <p className="mt-1 text-[11px] text-ink-2">Tahan Ctrl/Cmd untuk memilih lebih dari satu.</p>
      </div>
      <div>
        <label htmlFor={`${idPrefix}-points`} className="mb-1 block text-xs font-semibold text-ink">
          Titik temu
        </label>
        <select
          id={`${idPrefix}-points`}
          multiple
          size={Math.min(5, Math.max(2, meetingPoints.length))}
          value={titikTemuIds}
          onChange={(e) => onTitikTemuChange(Array.from(e.target.selectedOptions, (option) => option.value))}
          className="min-h-24 w-full rounded-lg border border-line-strong bg-canvas px-2.5 py-2 text-xs"
        >
          {meetingPoints.map((point) => (
            <option key={point.id} value={point.id}>
              {point.nama}{point.zona?.nama ? ` — ${point.zona.nama}` : ''}
            </option>
          ))}
        </select>
        <p className="mt-1 text-[11px] text-ink-2">Pilih minimal satu zona atau titik temu.</p>
      </div>
    </div>
  )
}

const DAY_LABELS: Record<number, string> = {
  1: 'Senin',
  2: 'Selasa',
  3: 'Rabu',
  4: 'Kamis',
  5: 'Jumat',
  6: 'Sabtu',
  7: 'Minggu',
}

export function ProviderPage() {
  const { user } = useAuth()
  const [searchParams] = useSearchParams()
  const [tab, setTab] = useState<ProviderTab>('jasa')

  useEffect(() => {
    const qTab = searchParams.get('tab')
    if (qTab && ['jasa', 'portofolio', 'penawaran', 'verifikasi', 'saldo'].includes(qTab)) {
      setTab(qTab as ProviderTab)
    }
  }, [searchParams])
  const [services, setServices] = useState<ProviderService[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [zones, setZones] = useState<ZoneOption[]>([])
  const [meetingPoints, setMeetingPoints] = useState<MeetingPointOption[]>([])
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([])
  const [incomingRequests, setIncomingRequests] = useState<IncomingRequest[]>([])
  const [myOffers, setMyOffers] = useState<MyOfferItem[]>([])
  const [balance, setBalance] = useState<BalanceInfo | null>(null)
  const [banks, setBanks] = useState<BankAccount[]>([])
  const [payouts, setPayouts] = useState<PayoutItem[]>([])
  const [verification, setVerification] = useState<VerificationInfo | null>(null)
  const [modeLibur, setModeLibur] = useState(false)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const providerBusyLock = useRef(false)
  const updateBusy = (value: boolean) => {
    if (value && providerBusyLock.current) return false
    providerBusyLock.current = value
    setBusy(value)
    return true
  }
  const [exporting, setExporting] = useState(false)
  const payoutKeyRef = useRef<{ rekeningId: string; amount: number; key: string } | null>(null)

  // New Service Form
  const [judul, setJudul] = useState('')
  const [kategoriId, setKategoriId] = useState('')
  const [deskripsi, setDeskripsi] = useState('')
  const [harga, setHarga] = useState('')
  const [satuan, setSatuan] = useState<'per_proyek' | 'per_jam' | 'per_hari'>('per_proyek')
  const [durasiMenit, setDurasiMenit] = useState('60')
  const [hargaTermasukBiaya, setHargaTermasukBiaya] = useState(false)
  const [servicePhotos, setServicePhotos] = useState<File[]>([])
  const [opsiList, setOpsiList] = useState<OpsiDraft[]>([])
  const [jadwalList, setJadwalList] = useState<JadwalDraft[]>([
    { hari: 1, jam_mulai: '09:00', jam_selesai: '17:00', kuota: '3' },
  ])
  const [zonaIds, setZonaIds] = useState<string[]>([])
  const [titikTemuIds, setTitikTemuIds] = useState<string[]>([])
  const [declBukanTerlarang, setDeclBukanTerlarang] = useState(false)
  const [declKeahlian, setDeclKeahlian] = useState(false)
  const [declDiverifikasi, setDeclDiverifikasi] = useState(false)

  // Inline Edit Service & Stats
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null)
  const [editJudul, setEditJudul] = useState('')
  const [editDeskripsi, setEditDeskripsi] = useState('')
  const [editHarga, setEditHarga] = useState('')
  const [editSatuan, setEditSatuan] = useState<'per_proyek' | 'per_jam' | 'per_hari'>('per_proyek')
  const [editDurasi, setEditDurasi] = useState('60')
  const [editTermasukBiaya, setEditTermasukBiaya] = useState(false)
  const [editZonaIds, setEditZonaIds] = useState<string[]>([])
  const [editTitikTemuIds, setEditTitikTemuIds] = useState<string[]>([])
  const [statsByService, setStatsByService] = useState<Record<string, ServiceStats>>({})

  // Portfolio Form
  const [portTitle, setPortTitle] = useState('')
  const [portDesc, setPortDesc] = useState('')
  const [portServiceId, setPortServiceId] = useState('')
  const [portPhoto, setPortPhoto] = useState<File | null>(null)

  // Incoming Request Offer Form state keyed by requestId
  const [offerDrafts, setOfferDrafts] = useState<Record<string, { harga: string; durasi: string; catatan: string }>>(
    {},
  )

  // Verification Upload
  const [ktmFile, setKtmFile] = useState<File | null>(null)
  const [selfieFile, setSelfieFile] = useState<File | null>(null)

  // Bank Account + OTP Form
  const [bankKanal, setBankKanal] = useState<'email' | 'whatsapp'>('email')
  const [bankOtpSent, setBankOtpSent] = useState(false)
  const [bankName, setBankName] = useState('')
  const [bankNumber, setBankNumber] = useState('')
  const [bankOwner, setBankOwner] = useState('')
  const [bankOtp, setBankOtp] = useState('')

  // Payout Form
  const [rekeningId, setRekeningId] = useState('')
  const [nominalTarik, setNominalTarik] = useState('')

  const loadProvider = useCallback(async () => {
    if (!user || user.role_aktif !== 'jasa') {
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const [sRes, bRes, bkRes, poRes, vRes, cRes, pfRes, ofRes, pubRes, zRes, mpRes] = await Promise.allSettled([
        apiRequest<ProviderService[]>('/provider/services'),
        apiRequest<BalanceInfo>('/provider/balance'),
        apiRequest<BankAccount[]>('/provider/bank-accounts'),
        apiRequest<PayoutItem[]>('/provider/payouts'),
        apiRequest<VerificationInfo>('/verification/mine'),
        apiRequest<Category[]>('/categories'),
        apiRequest<PortfolioItem[]>('/provider/portfolio'),
        apiRequest<MyOfferItem[]>('/provider/offers'),
        apiRequest<{ mode_libur?: boolean }>(`/providers/${user.id}`),
        apiRequest<ZoneOption[]>('/zones'),
        apiRequest<MeetingPointOption[]>('/meeting-points'),
      ])
      if (sRes.status === 'fulfilled') {
        const serviceList = normalizeProviderServices(sRes.value.data)
        if (serviceList) setServices(serviceList)
        else setError('Daftar keahlian dari server tidak dapat dibaca. Hubungi Admin.')
      }
      if (bRes.status === 'fulfilled' && bRes.value.data) setBalance(bRes.value.data)
      if (bkRes.status === 'fulfilled' && Array.isArray(bkRes.value.data)) {
        setBanks(bkRes.value.data)
        const eligibleBanks = bkRes.value.data.filter(canReceivePayout)
        setRekeningId((prev) =>
          eligibleBanks.some((bank) => bank.id === prev) ? prev : eligibleBanks[0]?.id || '',
        )
      }
      if (poRes.status === 'fulfilled' && Array.isArray(poRes.value.data)) setPayouts(poRes.value.data)
      let isKtmVerified = false
      if (vRes.status === 'fulfilled' && vRes.value.data) {
        setVerification(vRes.value.data)
        isKtmVerified = ['terverifikasi', 'disetujui'].includes((vRes.value.data.status || '').toLowerCase())
      }
      if (isKtmVerified) {
        try {
          const rqRes = await apiRequest<IncomingRequest[]>('/provider/requests')
          if (Array.isArray(rqRes.data)) setIncomingRequests(rqRes.data)
        } catch {
          setIncomingRequests([])
        }
      } else {
        setIncomingRequests([])
      }
      if (cRes.status === 'fulfilled' && Array.isArray(cRes.value.data)) {
        setCategories(cRes.value.data)
      } else {
        setCategories([])
        setError('Kategori belum dapat dimuat dari server. Hubungi Admin.')
      }
      if (pfRes.status === 'fulfilled' && Array.isArray(pfRes.value.data)) setPortfolio(pfRes.value.data)
      if (ofRes.status === 'fulfilled' && Array.isArray(ofRes.value.data)) setMyOffers(ofRes.value.data)
      if (pubRes.status === 'fulfilled' && typeof pubRes.value.data?.mode_libur === 'boolean') {
        setModeLibur(pubRes.value.data.mode_libur)
      }
      if (zRes.status === 'fulfilled' && Array.isArray(zRes.value.data)) {
        setZones(zRes.value.data)
      } else {
        setZones([])
      }
      if (mpRes.status === 'fulfilled' && Array.isArray(mpRes.value.data)) {
        setMeetingPoints(mpRes.value.data)
      } else {
        setMeetingPoints([])
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memuat data penyedia.')
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    void loadProvider()
  }, [loadProvider])

  async function exportOrders() {
    if (exporting) return
    setExporting(true)
    setNotice(null)
    try {
      await downloadApiFile('/provider/orders/export', 'transaksi-penyedia.csv')
      setNotice('CSV transaksi berhasil diunduh.')
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Gagal mengunduh CSV transaksi.')
    } finally {
      setExporting(false)
    }
  }

  async function toggleHoliday() {
    if (!updateBusy(true)) return
    setNotice(null)
    try {
      const next = !modeLibur
      await apiRequest('/provider/availability', {
        method: 'POST',
        body: { mode_libur: next },
      })
      setModeLibur(next)
      try {
        localStorage.setItem('beresin_mode_libur', next ? '1' : '0')
      } catch {
        // Ignore storage restriction
      }
      setNotice(next ? 'Mode libur diaktifkan. Keahlian disembunyikan sementara dari pencarian.' : 'Etalase dibuka kembali.')
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Gagal memperbarui status ketersediaan.')
    } finally {
      updateBusy(false)
    }
  }

  async function createService(e: React.FormEvent) {
    e.preventDefault()
    if (user?.role_aktif !== 'jasa') {
      setNotice('Mode Penyedia diperlukan untuk membuat keahlian.')
      return
    }
    if (!kategoriId || !categories.some((category) => category.id === kategoriId)) {
      setNotice('Kategori belum tersedia dari server. Muat ulang halaman atau hubungi Admin.')
      return
    }
    if (zonaIds.length === 0 && titikTemuIds.length === 0) {
      setNotice('Pilih minimal satu zona layanan atau titik temu agar pembeli dapat memesan keahlian ini.')
      return
    }
    const errMsg =
      validateMinLength(judul, 5, 'Judul keahlian') ||
      validateMinLength(deskripsi, 20, 'Deskripsi layanan') ||
      validatePositiveNumber(harga, 1000, 100000000, 'Harga keahlian') ||
      validatePositiveNumber(durasiMenit, 15, 1440, 'Estimasi durasi (menit)')
    if (errMsg) {
      setNotice(errMsg)
      return
    }
    for (const file of servicePhotos) {
      const imgErr = validateImageFile(file, 5, 'Foto keahlian')
      if (imgErr) {
        setNotice(imgErr)
        return
      }
    }
    if (!declBukanTerlarang || !declKeahlian || !declDiverifikasi) {
      setNotice('Centang seluruh 3 pernyataan wajib penyedia sebelum menyimpan keahlian.')
      return
    }
    if (!updateBusy(true)) return
    setNotice(null)
    try {
      const fd = new FormData()
      fd.append('judul', judul.trim())
      fd.append('kategori_id', kategoriId)
      fd.append('deskripsi', deskripsi.trim())
      fd.append('harga', harga)
      fd.append('satuan', satuan)
      fd.append('durasi_menit', durasiMenit)
      fd.append('harga_termasuk_biaya', hargaTermasukBiaya ? '1' : '0')
      zonaIds.forEach((id) => fd.append('zona_ids[]', id))
      titikTemuIds.forEach((id) => fd.append('titik_temu_ids[]', id))

      servicePhotos.slice(0, 5).forEach((f) => fd.append('foto[]', f))

      opsiList
        .filter((o) => o.nama.trim())
        .forEach((o, idx) => {
          fd.append(`opsi[${idx}][nama]`, o.nama.trim())
          fd.append(`opsi[${idx}][harga_tambahan]`, String(Math.max(0, Number(o.harga_tambahan) || 0)))
        })

      jadwalList.forEach((j, idx) => {
        fd.append(`jadwal[${idx}][hari]`, String(j.hari))
        fd.append(`jadwal[${idx}][jam_mulai]`, j.jam_mulai)
        fd.append(`jadwal[${idx}][jam_selesai]`, j.jam_selesai)
        fd.append(`jadwal[${idx}][kuota]`, String(Math.max(1, Number(j.kuota) || 1)))
      })

      await apiRequest('/provider/services', { method: 'POST', body: fd })
      setJudul('')
      setDeskripsi('')
      setHarga('')
      setZonaIds([])
      setTitikTemuIds([])
      setServicePhotos([])
      setOpsiList([])
      setNotice('Keahlian berhasil disimpan sebagai draf. Klik tombol Publikasikan pada daftar keahlian agar tayang di katalog.')
      await loadProvider()
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Gagal menyimpan keahlian.')
    } finally {
      updateBusy(false)
    }
  }

  async function publishService(serviceId: string) {
    if (!updateBusy(true)) return
    setNotice(null)
    try {
      const res = await apiRequest(`/provider/services/${serviceId}/publish`, {
        method: 'POST',
        body: {
          pernyataan_bukan_terlarang: true,
          pernyataan_keahlian: true,
          pernyataan_bersedia_diverifikasi: true,
        },
      })
      setNotice(res.message || 'Keahlian berhasil ditayangkan ke katalog publik.')
      await loadProvider()
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Gagal menayangkan keahlian. Pastikan akun sudah terverifikasi KTM.')
    } finally {
      updateBusy(false)
    }
  }

  async function archiveService(serviceId: string) {
    if (!updateBusy(true)) return
    setNotice(null)
    try {
      const res = await apiRequest(`/provider/services/${serviceId}`, { method: 'DELETE' })
      setNotice(res.message || 'Keahlian diarsipkan. Riwayat pesanan tetap tersimpan.')
      await loadProvider()
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Gagal mengarsipkan keahlian.')
    } finally {
      updateBusy(false)
    }
  }

  async function uploadExtraPhotos(serviceId: string, files: FileList | null) {
    if (!files || files.length === 0) return
    if (!updateBusy(true)) return
    setNotice(null)
    try {
      const fd = new FormData()
      Array.from(files)
        .slice(0, 5)
        .forEach((f) => fd.append('foto[]', f))
      const res = await apiRequest(`/provider/services/${serviceId}/photos`, { method: 'POST', body: fd })
      setNotice(res.message || 'Foto keahlian berhasil diunggah.')
      await loadProvider()
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Gagal mengunggah foto keahlian.')
    } finally {
      updateBusy(false)
    }
  }

  async function startEditService(svc: ProviderService) {
    setEditingServiceId(svc.id)
    setEditJudul(svc.judul || '')
    setEditDeskripsi(svc.deskripsi || '')
    setEditHarga(String(svc.harga || ''))
    const unit = svc.satuan === 'per_jam' || svc.satuan === 'per_hari' ? svc.satuan : 'per_proyek'
    setEditSatuan(unit)
    setEditDurasi(String(svc.durasi_menit || 60))
    setEditTermasukBiaya(Boolean(svc.harga_termasuk_biaya))
    setEditZonaIds([])
    setEditTitikTemuIds([])

    try {
      const res = await apiRequest<ProviderService>(`/provider/services/${svc.id}`)
      const detail = res.data
      setEditZonaIds(
        detail.zona_ids ??
          detail.area
            ?.map((area) => area.zona?.id)
            .filter((id): id is string => Boolean(id)) ??
          [],
      )
      setEditTitikTemuIds(
        detail.titik_temu_ids ??
          detail.area
            ?.map((area) => area.titik_temu?.id)
            .filter((id): id is string => Boolean(id)) ??
          [],
      )
    } catch (err) {
      setEditingServiceId(null)
      setNotice(err instanceof ApiError ? err.message : 'Gagal memuat detail keahlian.')
    }
  }

  async function saveEditService(e: React.FormEvent, serviceId: string) {
    e.preventDefault()
    if (editZonaIds.length === 0 && editTitikTemuIds.length === 0) {
      setNotice('Pilih minimal satu zona layanan atau titik temu sebelum menyimpan.')
      return
    }
    if (!updateBusy(true)) return
    setNotice(null)
    try {
      const fd = new FormData()
      fd.append('judul', editJudul.trim())
      if (editDeskripsi.trim().length >= 20) fd.append('deskripsi', editDeskripsi.trim())
      fd.append('harga', editHarga)
      fd.append('satuan', editSatuan)
      fd.append('durasi_menit', editDurasi)
      fd.append('harga_termasuk_biaya', editTermasukBiaya ? '1' : '0')
      editZonaIds.forEach((id) => fd.append('zona_ids[]', id))
      editTitikTemuIds.forEach((id) => fd.append('titik_temu_ids[]', id))
      const res = await apiRequest(`/provider/services/${serviceId}`, { method: 'PATCH', body: fd })
      setEditingServiceId(null)
      setNotice(res.message || 'Perubahan keahlian berhasil disimpan.')
      await loadProvider()
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Gagal memperbarui keahlian.')
    } finally {
      updateBusy(false)
    }
  }

  async function deleteServicePhoto(serviceId: string, fotoId: number | string) {
    if (!updateBusy(true)) return
    setNotice(null)
    try {
      const res = await apiRequest(`/provider/services/${serviceId}/photos/${fotoId}`, { method: 'DELETE' })
      setNotice(res.message || 'Foto keahlian berhasil dihapus.')
      await loadProvider()
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Gagal menghapus foto keahlian.')
    } finally {
      updateBusy(false)
    }
  }

  async function loadServiceStats(serviceId: string) {
    if (!updateBusy(true)) return
    setNotice(null)
    try {
      const res = await apiRequest<ServiceStats>(`/provider/services/${serviceId}/stats`)
      if (res.data && typeof res.data === 'object') {
        setStatsByService((prev) => ({ ...prev, [serviceId]: res.data }))
      }
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Gagal memuat statistik keahlian.')
    } finally {
      updateBusy(false)
    }
  }

  async function addPortfolio(e: React.FormEvent) {
    e.preventDefault()
    if (!portPhoto) {
      setNotice('Pilih foto karya portofolio terlebih dahulu (maks. 5 MB).')
      return
    }
    if (portfolio.length >= 12) {
      setNotice('Portofolio sudah mencapai batas maksimal 12 item.')
      return
    }
    if (!updateBusy(true)) return
    setNotice(null)
    try {
      const fd = new FormData()
      fd.append('judul', portTitle.trim())
      if (portDesc.trim()) fd.append('deskripsi', portDesc.trim())
      if (portServiceId) fd.append('jasa_id', portServiceId)
      fd.append('foto', portPhoto)
      const res = await apiRequest('/provider/portfolio', { method: 'POST', body: fd })
      setPortTitle('')
      setPortDesc('')
      setPortPhoto(null)
      setNotice(res.message || 'Item portofolio ditambahkan.')
      await loadProvider()
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Gagal menambahkan portofolio.')
    } finally {
      updateBusy(false)
    }
  }

  async function deletePortfolio(id: string) {
    if (!updateBusy(true)) return
    setNotice(null)
    try {
      const res = await apiRequest(`/provider/portfolio/${id}`, { method: 'DELETE' })
      setNotice(res.message || 'Item portofolio dihapus.')
      await loadProvider()
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Gagal menghapus portofolio.')
    } finally {
      updateBusy(false)
    }
  }

  async function submitOffer(requestId: string) {
    const draft = offerDrafts[requestId]
    const price = Number(draft?.harga)
    const duration = Number(draft?.durasi || '60')
    if (Number.isNaN(price) || price < 1000) {
      setNotice('Masukkan harga penawaran minimal Rp1.000.')
      return
    }
    if (!updateBusy(true)) return
    setNotice(null)
    try {
      const res = await apiRequest(`/provider/requests/${requestId}/offers`, {
        method: 'POST',
        body: {
          harga: price,
          durasi_menit: Math.max(15, duration || 60),
          catatan: draft?.catatan?.trim() || null,
        },
      })
      setNotice(res.message || 'Penawaran berhasil dikirim ke pembuat permintaan.')
      await loadProvider()
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Gagal mengirim penawaran.')
    } finally {
      updateBusy(false)
    }
  }

  async function submitVerification(e: React.FormEvent) {
    e.preventDefault()
    if (!ktmFile || !selfieFile) {
      setNotice('Unggah foto KTM dan foto selfie bersama KTM terlebih dahulu.')
      return
    }
    const imgErr =
      validateImageFile(ktmFile, 5, 'Foto KTM') || validateImageFile(selfieFile, 5, 'Foto selfie')
    if (imgErr) {
      setNotice(imgErr)
      return
    }
    if (!updateBusy(true)) return
    setNotice(null)
    try {
      const fd = new FormData()
      fd.append('foto_ktm', ktmFile)
      fd.append('foto_selfie', selfieFile)
      await apiRequest('/verification', { method: 'POST', body: fd })
      setNotice('Pengajuan verifikasi KTM terkirim. Admin akan meninjau pada hari kerja.')
      await loadProvider()
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Gagal mengirim berkas verifikasi.')
    } finally {
      updateBusy(false)
    }
  }

  async function requestBankOtp() {
    if (!updateBusy(true)) return
    setNotice(null)
    try {
      const res = await apiRequest('/provider/bank-accounts/otp', {
        method: 'POST',
        body: { kanal: bankKanal },
      })
      setBankOtpSent(true)
      setNotice(res.message || 'Kode OTP penambahan rekening telah dikirim.')
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Gagal mengirim kode OTP rekening.')
    } finally {
      updateBusy(false)
    }
  }

  async function submitBankAccount(e: React.FormEvent) {
    e.preventDefault()
    const bankErr =
      validateMinLength(bankName, 3, 'Nama bank') ||
      validateBankNumber(bankNumber) ||
      validateMinLength(bankOwner, 3, 'Nama pemilik rekening')
    if (bankErr) {
      setNotice(bankErr)
      return
    }
    if (!updateBusy(true)) return
    setNotice(null)
    try {
      const res = await apiRequest('/provider/bank-accounts', {
        method: 'POST',
        body: {
          bank: bankName.trim(),
          nomor: bankNumber.replace(/\D/g, ''),
          nama_pemilik: bankOwner.trim(),
          kanal: bankKanal,
          otp: bankOtp.trim(),
        },
      })
      setBankName('')
      setBankNumber('')
      setBankOwner('')
      setBankOtp('')
      setBankOtpSent(false)
      setNotice(res.message || 'Rekening pencairan diajukan dan menunggu konfirmasi Admin.')
      await loadProvider()
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Gagal menyimpan rekening pencairan.')
    } finally {
      updateBusy(false)
    }
  }

  async function submitPayout(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    const amount = Number(nominalTarik)
    if (Number.isNaN(amount) || amount < 50000) {
      setNotice('Nominal pencairan minimal Rp50.000 sesuai ketentuan Beresin.')
      return
    }
    const selectedBank = banks.find((bank) => bank.id === rekeningId)
    if (!selectedBank || !canReceivePayout(selectedBank)) {
      setNotice('Pilih rekening yang aktif, terkonfirmasi admin, dan namanya cocok.')
      return
    }
    const previousKey = payoutKeyRef.current
    const key =
      previousKey?.rekeningId === rekeningId && previousKey.amount === amount
        ? previousKey.key
        : createIdempotencyKey('payout')
    payoutKeyRef.current = { rekeningId, amount, key }
    if (!updateBusy(true)) return
    setNotice(null)
    try {
      const res = await apiRequest('/provider/payouts', {
        method: 'POST',
        headers: { 'Idempotency-Key': key },
        body: { rekening_id: rekeningId, nominal: amount },
      })
      setNominalTarik('')
      payoutKeyRef.current = null
      setNotice(res.message || 'Pengajuan pencairan saldo masuk antrean persetujuan Admin.')
      await loadProvider()
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Gagal mengajukan pencairan dana.')
    } finally {
      updateBusy(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-10 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-ink">Workspace penyedia keahlian</h1>
          <p className="text-sm text-ink-2">
            Kelola etalase keahlian, jadwal dan kuota, portofolio karya, penawaran permintaan masuk, verifikasi KTM, serta rekening dan pencairan saldo escrow.
          </p>
          <div className="mt-3 flex items-center gap-2 text-xs font-semibold">
            <span className="text-ink-2">Status verifikasi KTM:</span>
            <StatusTag
              label={
                ['terverifikasi', 'disetujui'].includes((verification?.status || '').toLowerCase())
                  ? 'Terverifikasi'
                  : ['ditolak', 'rejected'].includes((verification?.status || '').toLowerCase())
                    ? 'Ditolak'
                    : verification?.status
                      ? 'Menunggu pemeriksaan'
                      : 'Belum diajukan'
              }
              tone={['terverifikasi', 'disetujui'].includes((verification?.status || '').toLowerCase()) ? 'ok' : ['ditolak', 'rejected'].includes((verification?.status || '').toLowerCase()) ? 'err' : 'wait'}
            />
          </div>
        </div>

         {user && (
           <div className="flex flex-wrap items-center gap-2">
             <button

              type="button"
              disabled={busy}
              onClick={() => void toggleHoliday()}
              role="switch"
              aria-checked={modeLibur}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line-strong bg-surface px-3.5 text-xs font-semibold text-ink hover:bg-subtle"
            >
              <span
                className={`h-2 w-2 rounded-full ${modeLibur ? 'bg-wait-text' : 'bg-mint'}`}
                aria-hidden="true"
              />
              {modeLibur ? 'Mode libur aktif' : 'Etalase menerima pesanan'}
            </button>
          </div>
        )}
      </div>

      {!user ? (
        <EmptyState
          title="Masuk untuk mengakses workspace penyedia"
          description="Workspace ini hanya tersedia untuk akun yang terdaftar sebagai Penyedia."
          action={
            <a
              href={getAuthEntryUrl()}
              className="inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark"
            >
              Masuk atau daftar akun
            </a>
          }
        />
      ) : loading ? (
        <LoadingState label="Memuat data penyedia..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadProvider()} />
      ) : (
        <div className="space-y-6">
          <div className="flex gap-2 overflow-x-auto no-scrollbar border-b border-line pb-3" role="tablist">
            {(
              [
                ['jasa', 'Etalase Keahlian', String(services.length)],
                ['portofolio', 'Portofolio', `${portfolio.length}/12`],
                ['penawaran', 'Permintaan Masuk', String(incomingRequests.length)],
                ['verifikasi', 'Verifikasi KTM', null],
                ['saldo', 'Saldo & Rekening', null],
              ] as Array<[ProviderTab, string, string | null]>
            ).map(([k, lbl, badge]) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={tab === k}
                onClick={() => setTab(k)}
                className={`inline-flex shrink-0 whitespace-nowrap min-h-10 items-center gap-1.5 rounded-xl px-3.5 text-xs sm:text-sm font-semibold transition-colors ${
                  tab === k ? 'bg-brand text-white shadow-xs' : 'border border-line bg-surface text-ink-2 hover:text-ink'
                }`}
              >
                <span>{lbl}</span>
                {badge !== null && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      tab === k ? 'bg-white/20 text-white' : 'bg-subtle text-ink-2'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            ))}
          </div>

          {notice && (
            <div role="status" className="rounded-lg bg-brand-soft px-4 py-3 text-sm font-medium text-brand">
              {notice}
            </div>
          )}

          {/* TAB 1: SERVICES + FULL CREATE FORM */}
          {tab === 'jasa' && (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_460px]">
              <section className="space-y-4">
                <h2 className="text-base font-bold text-ink">Keahlian saya ({services.length})</h2>
                {services.length === 0 ? (
                  <EmptyState
                    variant="briefcase"
                    title="Belum ada keahlian terdaftar"
                    description="Tambahkan keahlian melalui formulir di samping. Setelah disimpan sebagai draf, klik Publikasikan setelah akun terverifikasi KTM."
                  />
                ) : (
                  <div className="divide-y divide-line rounded-lg border border-line bg-surface">
                    {services.map((s) => {
                      const st = (s.status || 'draf').toLowerCase()
                      const stats = statsByService[s.id]
                      const isEditing = editingServiceId === s.id
                      return (
                        <div key={s.id} className="p-4 space-y-3">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="space-y-0.5">
                              <p className="text-sm font-bold text-ink">{s.judul}</p>
                              <p className="text-xs text-ink-2">
                                {formatRupiah(s.harga)} / {formatUnitLabel(s.satuan)}
                                {s.durasi_menit ? ` · ${s.durasi_menit} menit` : ''}
                              </p>
                            </div>
                            <StatusTag label={s.status || 'DRAF'} tone={orderStatusTone(s.status)} />
                          </div>

                          {s.fotos && s.fotos.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              {s.fotos.map((f, idx) => (
                                <div
                                  key={String(f.id ?? idx)}
                                  className="relative h-14 w-20 overflow-hidden rounded-md border border-line bg-subtle"
                                >
                                  {resolveMediaUrl(f.url) && (
                                    <img
                                      src={resolveMediaUrl(f.url) || ''}
                                      alt={`Foto ${idx + 1} ${s.judul}`}
                                      className="h-full w-full object-cover"
                                    />
                                  )}
                                  {f.id !== undefined && (
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => void deleteServicePhoto(s.id, f.id!)}
                                      aria-label={`Hapus foto ${idx + 1} dari ${s.judul}`}
                                      className="absolute right-0.5 top-0.5 rounded bg-ink/80 px-1.5 py-0.5 text-[10px] font-semibold text-white hover:bg-err-text"
                                    >
                                      Hapus
                                    </button>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}

                          {stats && (
                            <div className="grid grid-cols-2 gap-2 rounded-lg border border-line bg-canvas p-3 text-xs sm:grid-cols-5">
                              <div>
                                <p className="text-ink-2">Dilihat</p>
                                <p className="font-mono font-bold text-ink">{stats.dilihat}</p>
                              </div>
                              <div>
                                <p className="text-ink-2">Dipesan</p>
                                <p className="font-mono font-bold text-ink">{stats.jumlah_dipesan}</p>
                              </div>
                              <div>
                                <p className="text-ink-2">Selesai</p>
                                <p className="font-mono font-bold text-brand">{stats.jumlah_selesai}</p>
                              </div>
                              <div>
                                <p className="text-ink-2">Rating</p>
                                <p className="font-mono font-bold text-ink">{Number(stats.rating_rata || 0).toFixed(1)}</p>
                              </div>
                              <div>
                                <p className="text-ink-2">Ulasan</p>
                                <p className="font-mono font-bold text-ink">{stats.jumlah_ulasan}</p>
                              </div>
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-2">
                            {st !== 'aktif' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void publishService(s.id)}
                                className="min-h-9 rounded-lg bg-brand px-3.5 text-xs font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
                              >
                                Publikasikan
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => (isEditing ? setEditingServiceId(null) : void startEditService(s))}
                              className="min-h-9 rounded-lg border border-line-strong bg-surface px-3 text-xs font-semibold text-ink hover:bg-subtle"
                            >
                              {isEditing ? 'Batal edit' : 'Edit keahlian'}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void loadServiceStats(s.id)}
                              className="min-h-9 rounded-lg border border-line-strong bg-surface px-3 text-xs font-semibold text-ink hover:bg-subtle"
                            >
                              Statistik
                            </button>
                            <label className="inline-flex min-h-9 items-center rounded-lg border border-line-strong bg-canvas px-3 text-xs font-semibold text-ink hover:bg-subtle cursor-pointer">
                              Tambah foto
                              <input
                                type="file"
                                accept="image/*"
                                multiple
                                className="sr-only"
                                onChange={(e) => void uploadExtraPhotos(s.id, e.target.files)}
                              />
                            </label>
                            {st !== 'diarsipkan' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void archiveService(s.id)}
                                className="min-h-9 rounded-lg border border-line-strong px-3 text-xs font-semibold text-ink-2 hover:text-err-text"
                              >
                                Arsipkan
                              </button>
                            )}
                          </div>

                          {isEditing && (
                            <form
                              onSubmit={(e) => void saveEditService(e, s.id)}
                              className="rounded-lg border border-line bg-canvas p-4 space-y-3"
                            >
                              <p className="text-xs font-bold text-ink">Perbarui informasi keahlian</p>
                              <div>
                                <label htmlFor={`ed-title-${s.id}`} className="mb-1 block text-xs font-semibold text-ink">
                                  Judul keahlian
                                </label>
                                <input
                                  id={`ed-title-${s.id}`}
                                  type="text"
                                  required
                                  minLength={5}
                                  value={editJudul}
                                  onChange={(e) => setEditJudul(e.target.value)}
                                  className="min-h-10 w-full rounded-lg border border-line-strong bg-surface px-3 text-xs"
                                />
                              </div>
                              <div className="grid grid-cols-3 gap-2">
                                <div>
                                  <label htmlFor={`ed-price-${s.id}`} className="mb-1 block text-xs font-semibold text-ink">
                                    Harga (Rp)
                                  </label>
                                  <input
                                    id={`ed-price-${s.id}`}
                                    type="number"
                                    min={1000}
                                    required
                                    value={editHarga}
                                    onChange={(e) => setEditHarga(e.target.value)}
                                    className="min-h-10 w-full rounded-lg border border-line-strong bg-surface px-2.5 text-xs"
                                  />
                                </div>
                                <div>
                                  <label htmlFor={`ed-unit-${s.id}`} className="mb-1 block text-xs font-semibold text-ink">
                                    Satuan
                                  </label>
                                  <select
                                    id={`ed-unit-${s.id}`}
                                    value={editSatuan}
                                    onChange={(e) =>
                                      setEditSatuan(e.target.value as 'per_proyek' | 'per_jam' | 'per_hari')
                                    }
                                    className="min-h-10 w-full rounded-lg border border-line-strong bg-surface px-2 text-xs"
                                  >
                                    <option value="per_proyek">Per proyek</option>
                                    <option value="per_jam">Per jam</option>
                                    <option value="per_hari">Per hari</option>
                                  </select>
                                </div>
                                <div>
                                  <label htmlFor={`ed-dur-${s.id}`} className="mb-1 block text-xs font-semibold text-ink">
                                    Durasi (menit)
                                  </label>
                                  <input
                                    id={`ed-dur-${s.id}`}
                                    type="number"
                                    min={15}
                                    max={1440}
                                    required
                                    value={editDurasi}
                                    onChange={(e) => setEditDurasi(e.target.value)}
                                    className="min-h-10 w-full rounded-lg border border-line-strong bg-surface px-2.5 text-xs"
                                  />
                                </div>
                              </div>
                              <div>
                                <label htmlFor={`ed-desc-${s.id}`} className="mb-1 block text-xs font-semibold text-ink">
                                  Deskripsi layanan (min. 20 karakter)
                                </label>
                                <textarea
                                  id={`ed-desc-${s.id}`}
                                  rows={2}
                                  value={editDeskripsi}
                                  onChange={(e) => setEditDeskripsi(e.target.value)}
                                  className="w-full rounded-lg border border-line-strong bg-surface p-2.5 text-xs"
                                />
                              </div>
                              <label htmlFor={`ed-incl-${s.id}`} className="flex items-center gap-2 text-xs text-ink">
                                <input
                                  id={`ed-incl-${s.id}`}
                                  type="checkbox"
                                  checked={editTermasukBiaya}
                                  onChange={(e) => setEditTermasukBiaya(e.target.checked)}
                                  className="h-4 w-4 accent-brand"
                                />
                                <span>Harga termasuk biaya layanan</span>
                              </label>
                              <ServiceAreaFields
                                idPrefix={`ed-${s.id}`}
                                zones={zones}
                                meetingPoints={meetingPoints}
                                zonaIds={editZonaIds}
                                titikTemuIds={editTitikTemuIds}
                                onZonaChange={setEditZonaIds}
                                onTitikTemuChange={setEditTitikTemuIds}
                              />
                              <button
                                type="submit"
                                disabled={busy}
                                className="min-h-10 rounded-lg bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
                              >
                                Simpan perubahan
                              </button>
                            </form>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </section>

              <form onSubmit={createService} className="rounded-lg border border-line bg-surface p-5 space-y-4">
                <h2 className="text-base font-bold text-ink">Tambah keahlian baru</h2>

                <div>
                  <label htmlFor="ps-title" className="mb-1 block text-xs font-semibold text-ink">
                    Judul keahlian (min. 5 karakter)
                  </label>
                  <input
                    id="ps-title"
                    type="text"
                    required
                    minLength={5}
                    value={judul}
                    onChange={(e) => setJudul(e.target.value)}
                    placeholder="Contoh: Desain poster kegiatan dan presentasi"
                    className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="ps-cat" className="mb-1 block text-xs font-semibold text-ink">
                    Kategori
                  </label>
                  <select
                    id="ps-cat"
                    required
                    value={kategoriId}
                    onChange={(e) => setKategoriId(e.target.value)}
                    className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm"
                  >
                    <option value="">
                      {categories.length === 0 ? 'Kategori server belum tersedia' : 'Pilih kategori'}
                    </option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nama}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="ps-price" className="mb-1 block text-xs font-semibold text-ink">
                      Harga dasar (Rp)
                    </label>
                    <input
                      id="ps-price"
                      type="number"
                      min={1000}
                      required
                      value={harga}
                      onChange={(e) => setHarga(e.target.value)}
                      placeholder="35000"
                      className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="ps-unit" className="mb-1 block text-xs font-semibold text-ink">
                      Satuan
                    </label>
                    <select
                      id="ps-unit"
                      value={satuan}
                      onChange={(e) => setSatuan(e.target.value as 'per_proyek' | 'per_jam' | 'per_hari')}
                      className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm"
                    >
                      <option value="per_proyek">Per proyek</option>
                      <option value="per_jam">Per jam</option>
                      <option value="per_hari">Per hari</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 items-end">
                  <div>
                    <label htmlFor="ps-dur" className="mb-1 block text-xs font-semibold text-ink">
                      Estimasi durasi (menit)
                    </label>
                    <input
                      id="ps-dur"
                      type="number"
                      min={15}
                      max={1440}
                      required
                      value={durasiMenit}
                      onChange={(e) => setDurasiMenit(e.target.value)}
                      className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm"
                    />
                  </div>
                  <label htmlFor="ps-incl" className="flex min-h-11 items-center gap-2 text-xs text-ink">
                    <input
                      id="ps-incl"
                      type="checkbox"
                      checked={hargaTermasukBiaya}
                      onChange={(e) => setHargaTermasukBiaya(e.target.checked)}
                      className="h-4 w-4 accent-brand"
                    />
                    <span>Harga termasuk biaya layanan</span>
                  </label>
                </div>

                <div>
                  <label htmlFor="ps-desc" className="mb-1 block text-xs font-semibold text-ink">
                    Deskripsi layanan (min. 20 karakter)
                  </label>
                  <textarea
                    id="ps-desc"
                    rows={3}
                    required
                    minLength={20}
                    value={deskripsi}
                    onChange={(e) => setDeskripsi(e.target.value)}
                    placeholder="Jelaskan hasil yang diterima pembeli, batas revisi, dan bahan yang dibutuhkan"
                    className="w-full rounded-lg border border-line-strong bg-canvas p-3 text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="ps-photos" className="mb-1 block text-xs font-semibold text-ink">
                    Foto keahlian (1 sampai 5 foto, maks. 5 MB/foto)
                  </label>
                  <input
                    id="ps-photos"
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => setServicePhotos(Array.from(e.target.files || []).slice(0, 5))}
                    className="block w-full rounded-lg border border-line-strong bg-canvas p-2 text-xs"
                  />
                  {servicePhotos.length > 0 && (
                    <p className="mt-1 text-[11px] text-ink-2">{servicePhotos.length} foto dipilih.</p>
                  )}
                </div>

                <ServiceAreaFields
                  idPrefix="ps"
                  zones={zones}
                  meetingPoints={meetingPoints}
                  zonaIds={zonaIds}
                  titikTemuIds={titikTemuIds}
                  onZonaChange={setZonaIds}
                  onTitikTemuChange={setTitikTemuIds}
                />

                {/* Dynamic Add-on Options */}
                <div className="space-y-2 border-t border-line pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink">Opsi biaya tambahan (opsional)</span>
                    <button
                      type="button"
                      onClick={() => setOpsiList((prev) => [...prev, { nama: '', harga_tambahan: '10000' }])}
                      className="text-xs font-semibold text-brand hover:underline"
                    >
                      + Tambah opsi
                    </button>
                  </div>
                  {opsiList.map((op, i) => (
                    <div key={i} className="grid grid-cols-[1fr_110px_auto] gap-2">
                      <input
                        type="text"
                        value={op.nama}
                        onChange={(e) =>
                          setOpsiList((prev) =>
                            prev.map((item, idx) => (idx === i ? { ...item, nama: e.target.value } : item)),
                          )
                        }
                        placeholder="Nama opsi (mis. Kilat 6 jam)"
                        aria-label={`Nama opsi ${i + 1}`}
                        className="min-h-10 rounded-lg border border-line-strong bg-canvas px-2.5 text-xs"
                      />
                      <input
                        type="number"
                        min={0}
                        value={op.harga_tambahan}
                        onChange={(e) =>
                          setOpsiList((prev) =>
                            prev.map((item, idx) =>
                              idx === i ? { ...item, harga_tambahan: e.target.value } : item,
                            ),
                          )
                        }
                        aria-label={`Biaya opsi ${i + 1}`}
                        className="min-h-10 rounded-lg border border-line-strong bg-canvas px-2.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => setOpsiList((prev) => prev.filter((_, idx) => idx !== i))}
                        className="min-h-10 rounded-lg border border-line px-2.5 text-xs text-err-text"
                      >
                        Hapus
                      </button>
                    </div>
                  ))}
                </div>

                {/* Weekly Schedule & Daily Quota */}
                <div className="space-y-2 border-t border-line pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink">Jadwal & kuota harian</span>
                    <button
                      type="button"
                      onClick={() =>
                        setJadwalList((prev) => [
                          ...prev,
                          { hari: Math.min(7, prev.length + 1), jam_mulai: '09:00', jam_selesai: '17:00', kuota: '3' },
                        ])
                      }
                      className="text-xs font-semibold text-brand hover:underline"
                    >
                      + Tambah hari
                    </button>
                  </div>
                  {jadwalList.map((j, i) => (
                    <div key={i} className="grid grid-cols-4 gap-1.5 items-center">
                      <select
                        value={j.hari}
                        onChange={(e) =>
                          setJadwalList((prev) =>
                            prev.map((item, idx) => (idx === i ? { ...item, hari: Number(e.target.value) } : item)),
                          )
                        }
                        aria-label={`Hari jadwal ${i + 1}`}
                        className="min-h-10 rounded-lg border border-line-strong bg-canvas px-2 text-xs"
                      >
                        {Object.entries(DAY_LABELS).map(([num, label]) => (
                          <option key={num} value={num}>
                            {label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="time"
                        value={j.jam_mulai}
                        onChange={(e) =>
                          setJadwalList((prev) =>
                            prev.map((item, idx) => (idx === i ? { ...item, jam_mulai: e.target.value } : item)),
                          )
                        }
                        aria-label={`Jam mulai ${i + 1}`}
                        className="min-h-10 rounded-lg border border-line-strong bg-canvas px-2 text-xs"
                      />
                      <input
                        type="time"
                        value={j.jam_selesai}
                        onChange={(e) =>
                          setJadwalList((prev) =>
                            prev.map((item, idx) => (idx === i ? { ...item, jam_selesai: e.target.value } : item)),
                          )
                        }
                        aria-label={`Jam selesai ${i + 1}`}
                        className="min-h-10 rounded-lg border border-line-strong bg-canvas px-2 text-xs"
                      />
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={j.kuota}
                          onChange={(e) =>
                            setJadwalList((prev) =>
                              prev.map((item, idx) => (idx === i ? { ...item, kuota: e.target.value } : item)),
                            )
                          }
                          aria-label={`Kuota harian ${i + 1}`}
                          title="Kuota harian"
                          className="min-h-10 w-full rounded-lg border border-line-strong bg-canvas px-2 text-xs"
                        />
                        {jadwalList.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setJadwalList((prev) => prev.filter((_, idx) => idx !== i))}
                            className="min-h-10 px-1.5 text-xs text-err-text"
                            aria-label="Hapus baris jadwal"
                          >
                            x
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* 3 Mandatory Declarations */}
                <div className="space-y-2 border-t border-line pt-3 text-xs text-ink">
                  <label htmlFor="decl-1" className="flex items-start gap-2">
                    <input
                      id="decl-1"
                      type="checkbox"
                      checked={declBukanTerlarang}
                      onChange={(e) => setDeclBukanTerlarang(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-brand"
                    />
                    <span>Layanan ini bukan layanan terlarang (bukan joki tugas, skripsi, ujian, atau konten ilegal).</span>
                  </label>
                  <label htmlFor="decl-2" className="flex items-start gap-2">
                    <input
                      id="decl-2"
                      type="checkbox"
                      checked={declKeahlian}
                      onChange={(e) => setDeclKeahlian(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-brand"
                    />
                    <span>Saya memiliki keahlian langsung untuk mengerjakan layanan yang ditawarkan.</span>
                  </label>
                  <label htmlFor="decl-3" className="flex items-start gap-2">
                    <input
                      id="decl-3"
                      type="checkbox"
                      checked={declDiverifikasi}
                      onChange={(e) => setDeclDiverifikasi(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-brand"
                    />
                    <span>Saya bersedia menjalani verifikasi KTM dan mematuhi aturan escrow Beresin.</span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-11 w-full rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
                >
                  {busy ? 'Menyimpan...' : 'Simpan draf keahlian'}
                </button>
              </form>
            </div>
          )}

          {/* TAB 2: PORTFOLIO (MAX 12) */}
          {tab === 'portofolio' && (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_380px]">
              <section className="space-y-4">
                <h2 className="text-base font-bold text-ink">Karya portofolio ({portfolio.length} / 12)</h2>
                {portfolio.length === 0 ? (
                  <EmptyState
                    title="Portofolio masih kosong"
                    description="Tambahkan maksimal 12 contoh hasil karyamu agar mahasiswa lebih yakin saat memilih keahlianmu."
                  />
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {portfolio.map((item) => (
                      <article key={item.id} className="overflow-hidden rounded-lg border border-line bg-surface">
                        <div className="aspect-[16/10] bg-subtle">
                          {resolveMediaUrl(item.foto_url) ? (
                            <img
                              src={resolveMediaUrl(item.foto_url) || ''}
                              alt={item.judul}
                              width={400}
                              height={250}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center text-xs text-ink-muted">
                              Tanpa pratinjau
                            </div>
                          )}
                        </div>
                        <div className="p-4 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-sm font-bold text-ink">{item.judul}</h3>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void deletePortfolio(item.id)}
                              className="text-xs font-semibold text-err-text hover:underline"
                            >
                              Hapus
                            </button>
                          </div>
                          {item.deskripsi && <p className="text-xs text-ink-2">{item.deskripsi}</p>}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>

              <form onSubmit={addPortfolio} className="h-fit rounded-lg border border-line bg-surface p-5 space-y-4">
                <h2 className="text-base font-bold text-ink">Tambah karya portofolio</h2>
                <div>
                  <label htmlFor="pf-title" className="mb-1 block text-xs font-semibold text-ink">
                    Judul karya
                  </label>
                  <input
                    id="pf-title"
                    type="text"
                    required
                    minLength={3}
                    value={portTitle}
                    onChange={(e) => setPortTitle(e.target.value)}
                    placeholder="Contoh: Poster Seminar Nasional 2026"
                    className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="pf-svc" className="mb-1 block text-xs font-semibold text-ink">
                    Kaitkan ke keahlian (opsional)
                  </label>
                  <select
                    id="pf-svc"
                    value={portServiceId}
                    onChange={(e) => setPortServiceId(e.target.value)}
                    className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm"
                  >
                    <option value="">Tidak dikaitkan</option>
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.judul}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="pf-desc" className="mb-1 block text-xs font-semibold text-ink">
                    Deskripsi singkat (opsional)
                  </label>
                  <textarea
                    id="pf-desc"
                    rows={2}
                    value={portDesc}
                    onChange={(e) => setPortDesc(e.target.value)}
                    className="w-full rounded-lg border border-line-strong bg-canvas p-2.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="pf-photo" className="mb-1 block text-xs font-semibold text-ink">
                    Foto karya (wajib, maks. 5 MB)
                  </label>
                  <input
                    id="pf-photo"
                    type="file"
                    accept="image/*"
                    required
                    onChange={(e) => setPortPhoto(e.target.files?.[0] || null)}
                    className="block w-full rounded-lg border border-line-strong bg-canvas p-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy || portfolio.length >= 12}
                  className="min-h-11 w-full rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
                >
                  {busy ? 'Mengunggah...' : 'Tambahkan ke portofolio'}
                </button>
              </form>
            </div>
          )}

          {/* TAB 3: INCOMING REQUESTS & OFFERS */}
          {tab === 'penawaran' && (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_360px]">
              <section className="space-y-4">
                <h2 className="text-base font-bold text-ink">Permintaan keahlian kampus ({incomingRequests.length})</h2>
                {!['terverifikasi', 'disetujui'].includes((verification?.status || '').toLowerCase()) ? (
                  <EmptyState
                    variant="briefcase"
                    title="Verifikasi KTM diperlukan"
                    description="Ajukan dan selesaikan verifikasi KTM terlebih dahulu agar kamu dapat melihat permintaan mahasiswa dan mengirim penawaran harga."
                    action={
                      <button
                        type="button"
                        onClick={() => setTab('verifikasi')}
                        className="beresin-glossy-btn inline-flex min-h-10 items-center rounded-xl px-4 text-xs sm:text-sm font-semibold text-white"
                      >
                        Lengkapi Verifikasi KTM
                      </button>
                    }
                  />
                ) : incomingRequests.length === 0 ? (
                  <EmptyState
                    variant="briefcase"
                    title="Belum ada permintaan yang cocok"
                    description="Permintaan keahlian mahasiswa sesuai kategori layanan aktifmu akan tampil di sini agar kamu bisa mengirim penawaran harga."
                  />
                ) : (
                  <div className="space-y-4">
                    {incomingRequests.map((rq) => {
                      const draft = offerDrafts[rq.id] || { harga: '', durasi: '60', catatan: '' }
                      return (
                        <article key={rq.id} className="rounded-lg border border-line bg-surface p-5 space-y-3">
                          <div className="space-y-1">
                            {rq.kategori?.nama && <StatusTag label={rq.kategori.nama} tone="neutral" />}
                            <h3 className="text-base font-bold text-ink">{rq.judul}</h3>
                            <p className="text-xs text-ink-2">
                              Perkiraan anggaran: {formatRupiah(rq.anggaran)} · Tenggat: {formatDateWib(rq.tenggat)}
                            </p>
                          </div>
                          {rq.deskripsi && <p className="text-sm text-ink-2">{rq.deskripsi}</p>}
                          <div className="grid grid-cols-1 gap-2 border-t border-line pt-3 sm:grid-cols-3">
                            <input
                              type="number"
                              min={1000}
                              value={draft.harga}
                              onChange={(e) =>
                                setOfferDrafts((prev) => ({
                                  ...prev,
                                  [rq.id]: { ...draft, harga: e.target.value },
                                }))
                              }
                              placeholder="Harga tawar (Rp)"
                              aria-label={`Harga penawaran untuk ${rq.judul}`}
                              className="min-h-10 rounded-lg border border-line-strong bg-canvas px-3 text-xs"
                            />
                            <input
                              type="number"
                              min={15}
                              value={draft.durasi}
                              onChange={(e) =>
                                setOfferDrafts((prev) => ({
                                  ...prev,
                                  [rq.id]: { ...draft, durasi: e.target.value },
                                }))
                              }
                              placeholder="Durasi (menit)"
                              aria-label={`Estimasi durasi untuk ${rq.judul}`}
                              className="min-h-10 rounded-lg border border-line-strong bg-canvas px-3 text-xs"
                            />
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void submitOffer(rq.id)}
                              className="min-h-10 rounded-lg bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
                            >
                              Kirim penawaran
                            </button>
                          </div>
                          <input
                            type="text"
                            value={draft.catatan}
                            onChange={(e) =>
                              setOfferDrafts((prev) => ({
                                ...prev,
                                [rq.id]: { ...draft, catatan: e.target.value },
                              }))
                            }
                            placeholder="Catatan penawaran (opsional)"
                            aria-label={`Catatan penawaran untuk ${rq.judul}`}
                            className="min-h-10 w-full rounded-lg border border-line-strong bg-canvas px-3 text-xs"
                          />
                        </article>
                      )
                    })}
                  </div>
                )}
              </section>

              <section className="space-y-3">
                <h2 className="text-base font-bold text-ink">Penawaran saya ({myOffers.length})</h2>
                {myOffers.length === 0 ? (
                  <p className="rounded-lg border border-line bg-surface p-4 text-sm text-ink-2">
                    Belum ada penawaran yang dikirim.
                  </p>
                ) : (
                  <div className="divide-y divide-line rounded-lg border border-line bg-surface">
                    {myOffers.map((of) => (
                      <div key={of.id} className="p-4 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-ink">{formatRupiah(of.harga)}</span>
                          <StatusTag label={of.status || 'MENUNGGU'} tone={orderStatusTone(of.status)} />
                        </div>
                        <p className="text-xs text-ink-2">
                          {of.permintaan?.judul || 'Permintaan keahlian'} · {of.durasi_menit ?? '-'} menit
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* TAB 4: VERIFICATION */}
          {tab === 'verifikasi' && (
            <form onSubmit={submitVerification} className="max-w-xl rounded-lg border border-line bg-surface p-6 space-y-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-base font-bold text-ink">Pengajuan verifikasi KTM dan selfie</h2>
                <StatusTag
                  label={verification?.status || 'BELUM MENGAJUKAN'}
                  tone={orderStatusTone(verification?.status)}
                />
              </div>
              <p className="text-sm text-ink-2">
                Foto KTM hanya dapat dilihat oleh Admin verifikator dan disamarkan pada tampilan publik sesuai UU PDP. Tanpa verifikasi, keahlian tidak tayang di katalog.
              </p>
              {verification?.catatan_admin && (
                <p className="rounded-lg bg-subtle p-3 text-xs text-ink">
                  Catatan Admin: {verification.catatan_admin}
                </p>
              )}
              <div>
                <label htmlFor="ver-ktm" className="mb-1.5 block text-sm font-semibold text-ink">
                  Foto Kartu Tanda Mahasiswa (KTM)
                </label>
                <input
                  id="ver-ktm"
                  type="file"
                  accept="image/*"
                  onChange={(e) => setKtmFile(e.target.files?.[0] || null)}
                  className="block w-full rounded-lg border border-line-strong bg-canvas p-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="ver-selfie" className="mb-1.5 block text-sm font-semibold text-ink">
                  Foto selfie memegang KTM (wajah dan nama terbaca jelas)
                </label>
                <input
                  id="ver-selfie"
                  type="file"
                  accept="image/*"
                  onChange={(e) => setSelfieFile(e.target.files?.[0] || null)}
                  className="block w-full rounded-lg border border-line-strong bg-canvas p-2.5 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="min-h-12 w-full rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
              >
                {busy ? 'Mengunggah berkas...' : 'Kirim pengajuan verifikasi'}
              </button>
            </form>
          )}

          {/* TAB 5: BALANCE, BANK + OTP, AND PAYOUT */}
          {tab === 'saldo' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <section className="rounded-lg border border-line bg-surface p-6 space-y-5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-ink">Ringkasan saldo penyedia</h2>
                    <button
                      type="button"
                      disabled={exporting}
                      onClick={() => void exportOrders()}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line-strong px-3 text-xs font-semibold text-ink hover:bg-subtle disabled:opacity-50"
                    >
                      <FileIcon size={15} />
                      {exporting ? 'Mengunduh...' : 'Ekspor CSV'}
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-3 border-y border-line py-4">
                    <div>
                      <p className="text-xs text-ink-2">Siap dicairkan</p>
                      <p className="text-lg font-bold text-brand">{formatRupiah(balance?.saldo_tersedia ?? 0)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-ink-2">Tertahan escrow</p>
                      <p className="text-lg font-bold text-ink">{formatRupiah(balance?.saldo_tertahan ?? 0)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-ink-2">Dibekukan</p>
                      <p className="text-lg font-bold text-err-text">{formatRupiah(balance?.saldo_diblokir ?? 0)}</p>
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed text-ink-2">
                    Saldo penyedia bukan uang elektronik berizin dan tidak dapat dibelanjakan di dalam platform. Pencairan minimal Rp50.000 ke rekening atas nama sendiri setelah settlement H+1 sampai H+2 hari kerja.
                  </p>

                  {payouts.length > 0 && (
                    <div className="space-y-2 border-t border-line pt-4">
                      <h3 className="text-xs font-bold text-ink">Riwayat pengajuan pencairan</h3>
                      <ul className="divide-y divide-line text-xs">
                        {payouts.slice(0, 5).map((po) => (
                          <li key={po.id} className="flex items-center justify-between py-2">
                            <span className="font-semibold text-ink">{formatRupiah(po.nominal)}</span>
                            <span className="text-ink-2">{formatDateWib(po.dibuat_pada || po.created_at)}</span>
                            <StatusTag label={po.status || 'MENUNGGU'} tone={orderStatusTone(po.status)} />
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </section>

                <form onSubmit={submitPayout} className="rounded-lg border border-line bg-surface p-6 space-y-4">
                  <h2 className="text-base font-bold text-ink">Ajukan pencairan dana</h2>
                  <div>
                    <label htmlFor="po-bank" className="mb-1 block text-xs font-semibold text-ink">
                      Rekening tujuan (nama harus cocok dengan KTM)
                    </label>
                    <select
                      id="po-bank"
                      required
                      value={rekeningId}
                      onChange={(e) => setRekeningId(e.target.value)}
                      className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm"
                    >
                      <option value="">Pilih rekening terverifikasi</option>
                      {banks.filter(canReceivePayout).map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.bank} - {b.nomor_masked || b.nomor || '-'} ({b.nama_pemilik})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="po-amt" className="mb-1 block text-xs font-semibold text-ink">
                      Nominal penarikan (min. Rp50.000)
                    </label>
                    <input
                      id="po-amt"
                      type="number"
                      min={50000}
                      step={5000}
                      required
                      value={nominalTarik}
                      onChange={(e) => setNominalTarik(e.target.value)}
                      placeholder="50000"
                      className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy || !banks.some(canReceivePayout)}
                    className="min-h-11 w-full rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
                  >
                    {busy ? 'Mengirim pengajuan...' : 'Ajukan pencairan'}
                  </button>
                </form>
              </div>

              {/* Add Bank Account with OTP */}
              <form onSubmit={submitBankAccount} className="rounded-lg border border-line bg-surface p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-ink">Tambah rekening bank pencairan (wajib OTP)</h2>
                    <p className="text-xs text-ink-2">
                      Nama pemilik rekening harus sesuai dengan identitas KTM dan akan diverifikasi Admin sebelum digunakan.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <label htmlFor="bk-kanal" className="sr-only">
                      Kanal OTP
                    </label>
                    <select
                      id="bk-kanal"
                      value={bankKanal}
                      onChange={(e) => setBankKanal(e.target.value as 'email' | 'whatsapp')}
                      className="min-h-10 rounded-lg border border-line-strong bg-canvas px-3 text-xs"
                    >
                      <option value="email">OTP via Email</option>
                      <option value="whatsapp">OTP via WhatsApp</option>
                    </select>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void requestBankOtp()}
                      className="min-h-10 rounded-lg border border-brand bg-brand-soft px-3.5 text-xs font-semibold text-brand hover:bg-brand hover:text-white disabled:opacity-50"
                    >
                      {bankOtpSent ? 'Kirim ulang OTP' : 'Kirim kode OTP'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <div>
                    <label htmlFor="bk-bank" className="mb-1 block text-xs font-semibold text-ink">
                      Nama Bank
                    </label>
                    <input
                      id="bk-bank"
                      type="text"
                      required
                      minLength={3}
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      placeholder="BCA / Mandiri / BRI"
                      className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="bk-num" className="mb-1 block text-xs font-semibold text-ink">
                      Nomor rekening
                    </label>
                    <input
                      id="bk-num"
                      type="text"
                      inputMode="numeric"
                      required
                      minLength={6}
                      maxLength={30}
                      value={bankNumber}
                      onChange={(e) => setBankNumber(e.target.value)}
                      placeholder="1234567890"
                      className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="bk-owner" className="mb-1 block text-xs font-semibold text-ink">
                      Nama pemilik rekening
                    </label>
                    <input
                      id="bk-owner"
                      type="text"
                      required
                      minLength={3}
                      value={bankOwner}
                      onChange={(e) => setBankOwner(e.target.value)}
                      placeholder="Sesuai buku tabungan & KTM"
                      className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="bk-otp" className="mb-1 block text-xs font-semibold text-ink">
                      Kode OTP
                    </label>
                    <input
                      id="bk-otp"
                      type="text"
                      inputMode="numeric"
                      required
                      value={bankOtp}
                      onChange={(e) => setBankOtp(e.target.value)}
                      placeholder="000000"
                      className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 font-mono text-sm tracking-widest"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-11 rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
                >
                  {busy ? 'Menyimpan rekening...' : 'Simpan rekening pencairan'}
                </button>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
