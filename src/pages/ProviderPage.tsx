import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FileIcon } from '../components/Icons'
import { orderStatusTone, StatusTag } from '../components/StatusTag'
import { EmptyState, ErrorState, LoadingState } from '../components/UiStates'
import { apiRequest, ApiError, formatRupiah, getApiUrl } from '../lib/api'
import { useAuth } from '../lib/auth-context'

type ProviderTab = 'jasa' | 'verifikasi' | 'saldo'

interface ProviderService {
  id: string
  judul: string
  harga: number
  satuan?: string
  status?: string
}

interface BalanceInfo {
  saldo_tersedia?: number
  saldo_tertahan?: number
}

interface BankAccount {
  id: string
  bank: string
  nomor: string
  nama_pemilik: string
  status_cocok?: boolean | string
}

interface VerificationInfo {
  status?: string
  catatan_admin?: string
}

interface Category {
  id: string
  nama: string
}

export function ProviderPage() {
  const { user, switchRole } = useAuth()
  const [tab, setTab] = useState<ProviderTab>('jasa')
  const [services, setServices] = useState<ProviderService[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [balance, setBalance] = useState<BalanceInfo | null>(null)
  const [banks, setBanks] = useState<BankAccount[]>([])
  const [verification, setVerification] = useState<VerificationInfo | null>(null)
  const [modeLibur, setModeLibur] = useState(false)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // New Service Form
  const [judul, setJudul] = useState('')
  const [kategoriId, setKategoriId] = useState('')
  const [deskripsi, setDeskripsi] = useState('')
  const [harga, setHarga] = useState('')
  const [satuan, setSatuan] = useState('per_proyek')
  const [durasiMenit, setDurasiMenit] = useState('60')
  const [pernyataan, setPernyataan] = useState(false)

  // Verification Upload
  const [ktmFile, setKtmFile] = useState<File | null>(null)
  const [selfieFile, setSelfieFile] = useState<File | null>(null)

  // Payout Form
  const [rekeningId, setRekeningId] = useState('')
  const [nominalTarik, setNominalTarik] = useState('')

  const loadProvider = useCallback(async () => {
    if (!user) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const [sRes, bRes, bkRes, vRes, cRes] = await Promise.allSettled([
        apiRequest<ProviderService[]>('/provider/services'),
        apiRequest<BalanceInfo>('/provider/balance'),
        apiRequest<BankAccount[]>('/provider/bank-accounts'),
        apiRequest<VerificationInfo>('/verification/mine'),
        apiRequest<Category[]>('/categories'),
      ])
      if (sRes.status === 'fulfilled' && Array.isArray(sRes.value.data)) setServices(sRes.value.data)
      if (bRes.status === 'fulfilled' && bRes.value.data) setBalance(bRes.value.data)
      if (bkRes.status === 'fulfilled' && Array.isArray(bkRes.value.data)) {
        setBanks(bkRes.value.data)
        if (bkRes.value.data[0]?.id) setRekeningId(bkRes.value.data[0].id)
      }
      if (vRes.status === 'fulfilled' && vRes.value.data) setVerification(vRes.value.data)
      if (cRes.status === 'fulfilled' && Array.isArray(cRes.value.data)) setCategories(cRes.value.data)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memuat data penyedia.')
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    void loadProvider()
  }, [loadProvider])

  async function toggleHoliday() {
    setBusy(true)
    setNotice(null)
    try {
      const next = !modeLibur
      await apiRequest('/provider/availability', {
        method: 'POST',
        body: { mode_libur: next },
      })
      setModeLibur(next)
      setNotice(next ? 'Mode libur diaktifkan. Jasa disembunyikan sementara dari pencarian.' : 'Etalase dibuka kembali.')
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Gagal memperbarui status ketersediaan.')
    } finally {
      setBusy(false)
    }
  }

  async function createService(e: React.FormEvent) {
    e.preventDefault()
    if (!pernyataan) {
      setNotice('Centang pernyataan wajib bahwa jasa bukan layanan terlarang sebelum menyimpan.')
      return
    }
    setBusy(true)
    setNotice(null)
    try {
      const fd = new FormData()
      fd.append('judul', judul.trim())
      fd.append('kategori_id', kategoriId)
      fd.append('deskripsi', deskripsi.trim())
      fd.append('harga', harga)
      fd.append('satuan', satuan)
      fd.append('durasi_menit', durasiMenit)
      await apiRequest('/provider/services', { method: 'POST', body: fd })
      setJudul('')
      setDeskripsi('')
      setHarga('')
      setNotice('Jasa disimpan. Jasa hanya tayang di katalog setelah akun penyedia terverifikasi KTM.')
      await loadProvider()
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Gagal menyimpan jasa.')
    } finally {
      setBusy(false)
    }
  }

  async function submitVerification(e: React.FormEvent) {
    e.preventDefault()
    if (!ktmFile || !selfieFile) {
      setNotice('Unggah foto KTM dan foto selfie bersama KTM terlebih dahulu.')
      return
    }
    setBusy(true)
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
      setBusy(false)
    }
  }

  async function submitPayout(e: React.FormEvent) {
    e.preventDefault()
    const amount = Number(nominalTarik)
    if (Number.isNaN(amount) || amount < 50000) {
      setNotice('Nominal pencairan minimal Rp50.000 sesuai ketentuan Beresin.')
      return
    }
    setBusy(true)
    setNotice(null)
    try {
      await apiRequest('/provider/payouts', {
        method: 'POST',
        body: { rekening_id: rekeningId, nominal: amount },
      })
      setNominalTarik('')
      setNotice('Pengajuan pencairan saldo masuk antrean persetujuan Admin.')
      await loadProvider()
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Gagal mengajukan pencairan dana.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-ink">Workspace penyedia jasa</h1>
          <p className="text-sm text-ink-2">
            Kelola etalase jasa, verifikasi KTM, mode libur saat ujian, dan pencairan saldo escrow.
          </p>
        </div>

        {user && (
          <div className="flex flex-wrap items-center gap-2">
            {user.role_aktif !== 'jasa' && (
              <button
                type="button"
                onClick={() => void switchRole('jasa')}
                className="min-h-11 rounded-lg bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-dark"
              >
                Aktifkan peran penyedia
              </button>
            )}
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
          description="Kamu dapat mengaktifkan peran penyedia dari akun yang sama tanpa membuat akun baru."
          action={
            <Link
              to="/auth"
              className="inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark"
            >
              Masuk atau daftar akun
            </Link>
          }
        />
      ) : loading ? (
        <LoadingState label="Memuat data penyedia..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadProvider()} />
      ) : (
        <div className="space-y-6">
          {/* Sub-navigation Tabs */}
          <div className="flex flex-wrap gap-2 border-b border-line pb-3" role="tablist">
            {(
              [
                ['jasa', 'Katalog & Tambah Jasa'],
                ['verifikasi', 'Verifikasi KTM & Selfie'],
                ['saldo', 'Saldo Escrow & Pencairan'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={tab === k}
                onClick={() => setTab(k)}
                className={`min-h-11 rounded-lg px-4 text-sm font-semibold ${
                  tab === k ? 'bg-ink text-white' : 'border border-line bg-surface text-ink-2 hover:text-ink'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {notice && (
            <div role="status" className="rounded-lg bg-brand-soft px-4 py-3 text-sm font-medium text-brand">
              {notice}
            </div>
          )}

          {tab === 'jasa' && (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_420px]">
              <section className="space-y-4">
                <h2 className="text-base font-bold text-ink">Jasa saya ({services.length})</h2>
                {services.length === 0 ? (
                  <EmptyState
                    title="Belum ada jasa terdaftar"
                    description="Tambahkan jasa melalui formulir di samping. Pastikan akunmu sudah terverifikasi KTM agar jasa tampil di katalog publik."
                  />
                ) : (
                  <div className="divide-y divide-line rounded-lg border border-line bg-surface">
                    {services.map((s) => (
                      <div key={s.id} className="flex items-center justify-between gap-3 p-4">
                        <div>
                          <p className="text-sm font-bold text-ink">{s.judul}</p>
                          <p className="text-xs text-ink-2">
                            {formatRupiah(s.harga)} / {s.satuan || 'proyek'}
                          </p>
                        </div>
                        <StatusTag label={s.status || 'DRAF'} tone={orderStatusTone(s.status)} />
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <form onSubmit={createService} className="rounded-lg border border-line bg-surface p-5 space-y-4">
                <h2 className="text-base font-bold text-ink">Tambah jasa baru</h2>
                <div>
                  <label htmlFor="ps-title" className="mb-1 block text-xs font-semibold text-ink">
                    Judul jasa
                  </label>
                  <input
                    id="ps-title"
                    type="text"
                    required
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
                    <option value="">Pilih kategori</option>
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
                      Harga (Rp)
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
                      onChange={(e) => setSatuan(e.target.value)}
                      className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm"
                    >
                      <option value="per_proyek">Per proyek</option>
                      <option value="per_jam">Per jam</option>
                      <option value="per_hari">Per hari</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label htmlFor="ps-dur" className="mb-1 block text-xs font-semibold text-ink">
                    Estimasi durasi (menit)
                  </label>
                  <input
                    id="ps-dur"
                    type="number"
                    min={15}
                    required
                    value={durasiMenit}
                    onChange={(e) => setDurasiMenit(e.target.value)}
                    className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="ps-desc" className="mb-1 block text-xs font-semibold text-ink">
                    Deskripsi layanan
                  </label>
                  <textarea
                    id="ps-desc"
                    rows={3}
                    required
                    value={deskripsi}
                    onChange={(e) => setDeskripsi(e.target.value)}
                    placeholder="Jelaskan hasil yang diterima pembeli dan alur revisi"
                    className="w-full rounded-lg border border-line-strong bg-canvas p-3 text-sm"
                  />
                </div>
                <label htmlFor="ps-decl" className="flex items-start gap-2.5 text-xs text-ink">
                  <input
                    id="ps-decl"
                    type="checkbox"
                    checked={pernyataan}
                    onChange={(e) => setPernyataan(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-brand"
                  />
                  <span>
                    Saya menyatakan layanan ini bukan layanan terlarang (bukan joki tugas/ujian), saya memiliki keahliannya, dan bersedia diverifikasi.
                  </span>
                </label>
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-11 w-full rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
                >
                  {busy ? 'Menyimpan...' : 'Simpan jasa'}
                </button>
              </form>
            </div>
          )}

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
                Foto KTM hanya dapat dilihat oleh Admin verifikator dan disamarkan pada tampilan publik sesuai UU PDP. Tanpa verifikasi, jasa tidak tayang di katalog.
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

          {tab === 'saldo' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="rounded-lg border border-line bg-surface p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-ink">Ringkasan saldo penyedia</h2>
                  <a
                    href={getApiUrl('/provider/orders/export')}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line-strong px-3 text-xs font-semibold text-ink hover:bg-subtle"
                  >
                    <FileIcon size={15} />
                    Ekspor CSV
                  </a>
                </div>
                <div className="grid grid-cols-2 gap-4 border-y border-line py-4">
                  <div>
                    <p className="text-xs text-ink-2">Saldo siap dicairkan</p>
                    <p className="text-xl font-bold text-brand">{formatRupiah(balance?.saldo_tersedia ?? 0)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-ink-2">Tertahan di escrow</p>
                    <p className="text-xl font-bold text-ink">{formatRupiah(balance?.saldo_tertahan ?? 0)}</p>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-ink-2">
                  Saldo penyedia bukan uang elektronik berizin dan tidak dapat dibelanjakan di dalam platform. Pencairan minimal Rp50.000 ke rekening atas nama sendiri setelah settlement H+1 sampai H+2 hari kerja.
                </p>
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
                    {banks.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.bank} - {b.nomor} ({b.nama_pemilik})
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
                  disabled={busy || banks.length === 0}
                  className="min-h-11 w-full rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
                >
                  {busy ? 'Mengirim pengajuan...' : 'Ajukan pencairan'}
                </button>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
