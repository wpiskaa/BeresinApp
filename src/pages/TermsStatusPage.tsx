import { useCallback, useEffect, useState } from 'react'
import { StatusTag } from '../components/StatusTag'
import { ErrorState, LoadingState } from '../components/UiStates'
import { apiRequest, ApiError, formatDateWib } from '../lib/api'
import { useAuth } from '../lib/auth-context'

interface TermsVersion {
  id: string
  nomor_versi: string
  berlaku_dari?: string
  ringkasan_perubahan?: string
  isi_markdown?: string
}

interface AcceptanceLog {
  id: string
  diterima_pada?: string
  ip?: string
  user_agent?: string
  terms_version?: { nomor_versi?: string } | null
}

interface StatusPayload {
  gateway?: { vendor?: string; sehat?: boolean }
  gangguan_aktif?: Array<{ judul?: string; keterangan?: string }>
  waktu?: string
}


export function TermsStatusPage() {
  const { user } = useAuth()
  const [terms, setTerms] = useState<TermsVersion | null>(null)
  const [logs, setLogs] = useState<AcceptanceLog[]>([])
  const [statusData, setStatusData] = useState<StatusPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [contactName, setContactName] = useState('')
  const [contactEmail, setContactEmail] = useState('')
  const [contactSubject, setContactSubject] = useState('')
  const [contactBody, setContactBody] = useState('')
  const [contactStatus, setContactStatus] = useState<string | null>(null)
  const [acceptMsg, setAcceptMsg] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  const loadAll = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [tRes, sRes, lRes] = await Promise.allSettled([
        apiRequest<TermsVersion>('/terms/current'),
        apiRequest<StatusPayload>('/status'),
        user
          ? apiRequest<AcceptanceLog[]>('/terms/acceptances/mine')
          : Promise.resolve({ data: [] as AcceptanceLog[] }),
      ])
      if (tRes.status === 'fulfilled' && tRes.value.data) setTerms(tRes.value.data)
      if (sRes.status === 'fulfilled' && sRes.value.data) setStatusData(sRes.value.data)
      if (lRes.status === 'fulfilled' && Array.isArray(lRes.value.data)) setLogs(lRes.value.data)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memuat informasi ketentuan dan status.')
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  async function handleAcceptTerms() {
    if (!terms?.id || !user) return
    setSending(true)
    setAcceptMsg(null)
    try {
      const res = await apiRequest('/terms/accept', {
        method: 'POST',
        body: { terms_version_id: terms.id, konteks: 'pembaruan' },
      })
      setAcceptMsg(res.message || 'Persetujuan Syarat dan Ketentuan berhasil dicatat.')
      await loadAll()
    } catch (err) {
      setAcceptMsg(err instanceof ApiError ? err.message : 'Gagal mencatat persetujuan S&K.')
    } finally {
      setSending(false)
    }
  }

  async function handleContact(e: React.FormEvent) {
    e.preventDefault()
    if (contactBody.trim().length < 20) {
      setContactStatus('Isi pesan minimal 20 karakter agar Admin dapat memahami kendalamu.')
      return
    }
    setSending(true)
    setContactStatus(null)
    try {
      const res = await apiRequest('/help/contact', {
        method: 'POST',
        body: {
          nama: contactName.trim() || user?.nama || 'Pengguna Beresin',
          email: contactEmail.trim() || user?.email,
          subjek: contactSubject.trim(),
          pesan: contactBody.trim(),
        },
      })
      setContactStatus(res.message || 'Pesan bantuan berhasil dikirim ke Admin.')
      setContactSubject('')
      setContactBody('')
    } catch (err) {
      setContactStatus(err instanceof ApiError ? err.message : 'Gagal mengirim pesan bantuan.')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-10 sm:py-8 space-y-8">
      <div className="border-b border-line pb-6 space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          Syarat & Ketentuan, Kebijakan Escrow, dan Status Layanan
        </h1>
        <p className="text-sm text-ink-2">
          Aturan resmi marketplace Beresin, riwayat persetujuan akun, dan pemantauan kesehatan payment gateway.
        </p>
      </div>

      {loading ? (
        <LoadingState label="Memuat S&K dan status layanan dari server..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadAll()} />
      ) : (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_360px]">
          {/* Left: Versioned S&K + Policy Summary + Acceptance Log */}
          <div className="space-y-6">
            <section className="rounded-lg border border-line bg-surface p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-ink">Naskah Syarat dan Ketentuan</h2>
                <StatusTag
                  label={terms ? `Versi ${terms.nomor_versi}` : 'Menunggu publikasi versi di backend'}
                  tone={terms ? 'ok' : 'wait'}
                />
              </div>

              <div className="space-y-5 text-sm leading-relaxed text-ink-2">
                <header className="space-y-1 border-b border-line pb-4">
                  <h3 className="text-xl font-bold text-ink">Syarat dan Ketentuan Beresin</h3>
                  <p>Versi {terms?.nomor_versi || '1.0'}</p>
                </header>
                <p>Ringkasan perubahan:</p>
                <p>Versi awal Syarat dan Ketentuan Beresin.</p>
                <section><h3 className="font-bold text-ink">1. Peran platform</h3><p>Beresin bertindak sebagai perantara yang mempertemukan pihak yang memiliki keahlian dengan pihak yang membutuhkannya. Beresin menyediakan sarana komunikasi, pemesanan, pembayaran, dan penanganan sengketa, tetapi bukan pihak yang mengerjakan jasa dan bukan pemberi kerja. Pelaksanaan serta kualitas jasa menjadi tanggung jawab Penyedia Jasa.</p></section>
                <section><h3 className="font-bold text-ink">2. Pembayaran</h3><p>Seluruh pembayaran dilakukan melalui payment gateway resmi. Pembayaran tunai atau transfer langsung ke rekening Penyedia Jasa tidak dilindungi escrow dan tidak dapat disengketakan melalui platform.</p></section>
                <section><h3 className="font-bold text-ink">3. Escrow dan pengembalian dana</h3><p>Dana ditahan sampai pesanan selesai. Pengembalian dana mengikuti matriks pembatalan dan keputusan admin atas sengketa.</p></section>
                <section><h3 className="font-bold text-ink">4. Kewajiban pengguna</h3><p>Pengguna wajib memberikan data yang benar, menjaga kerahasiaan kata sandi, tidak memalsukan identitas, dan tidak melakukan transaksi di luar platform.</p></section>
                <section><h3 className="font-bold text-ink">5. Layanan terlarang</h3><p>Jasa akademik tidak sah, konten ilegal, jasa keuangan, jual beli data pribadi, kekerasan, penipuan, dan manipulasi reputasi dilarang.</p></section>
                <section><h3 className="font-bold text-ink">6. Sanksi</h3><p>Pelanggaran dikenai tangga sanksi: peringatan, pembatasan fitur, penangguhan, hingga blokir permanen.</p></section>
                <section><h3 className="font-bold text-ink">7. Asisten AI</h3><p>Asisten Beresin adalah asisten AI, bukan admin. Jawabannya bersifat informatif dan tidak mengikat platform. Keputusan refund, sanksi, dan penutupan akun hanya dibuat admin.</p></section>
                <section><h3 className="font-bold text-ink">8. Data pribadi</h3><p>Data pribadi diproses sesuai UU PDP. Foto KTM hanya diakses admin verifikator. Transkrip percakapan AI disimpan maksimal 90 hari.</p></section>
                <a href="https://terms.beresinser.my.id" target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-dark">Baca Syarat dan Ketentuan Lengkap</a>
                {user && (
                  <div className="border-t border-line pt-4 space-y-2">
                    <button type="button" disabled={sending || !terms} onClick={() => void handleAcceptTerms()} className="min-h-11 rounded-lg bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-dark disabled:opacity-50">Saya menyetujui S&K versi {terms?.nomor_versi || '1.0'}</button>
                    {acceptMsg && <p role="status" className="text-xs font-medium text-brand">{acceptMsg}</p>}
                  </div>
                )}
              </div>
              {false && (
                <article className="hidden">
                  <header className="space-y-1 border-b border-line pb-4">
                    <h3 className="text-xl font-bold text-ink">Syarat dan Ketentuan Penggunaan KampusJasa</h3>
                    <p>Versi 1.0 | Berlaku sejak: [tanggal]</p>
                  </header>
                  <div className="space-y-5">
                    <section><h4 className="font-bold text-ink">1. Identitas dan ruang lingkup</h4><p>KampusJasa diselenggarakan oleh [nama badan/penyelenggara] dan beralamat di [domisili]. Ketentuan ini mengatur penggunaan platform, layanan, akun, dan transaksi antara Pengguna, termasuk Mahasiswa, Penyedia Jasa, dan pihak lain.</p></section>
                    <section><h4 className="font-bold text-ink">2. Definisi</h4><p>Platform adalah situs dan aplikasi KampusJasa. Pengguna adalah setiap orang yang mengakses Platform. Penyedia Jasa menawarkan layanan atau barang. Pesanan adalah permintaan yang disepakati melalui Platform.</p></section>
                    <section><h4 className="font-bold text-ink">3. Kelayakan pengguna</h4><p>Pengguna wajib cakap hukum, memberikan data benar, dan mematuhi peraturan yang berlaku. Pengguna di bawah umur hanya dapat menggunakan layanan dengan persetujuan wali jika diwajibkan hukum.</p></section>
                    <section><h4 className="font-bold text-ink">4. Akun dan keamanan</h4><p>Akun bersifat pribadi. Pengguna bertanggung jawab menjaga kata sandi, kode verifikasi, dan perangkatnya serta wajib segera melaporkan akses tidak sah.</p></section>
                    <section><h4 className="font-bold text-ink">5. Peran Penyedia Jasa</h4><p>Penyedia Jasa wajib menyampaikan informasi layanan secara akurat, memiliki kewenangan menyediakan layanan, dan memenuhi Pesanan sesuai kesepakatan.</p></section>
                    <section><h4 className="font-bold text-ink">6. Pesanan dan kontrak</h4><p>Pesanan menjadi mengikat ketika dikonfirmasi melalui Platform. Perubahan hanya berlaku jika tercatat dan disetujui para pihak.</p></section>
                    <section><h4 className="font-bold text-ink">7. Harga dan biaya</h4><p>Harga, biaya layanan, pajak, dan biaya pembayaran ditampilkan sebelum konfirmasi sepanjang tersedia. Kewajiban pajak masing-masing pihak menjadi tanggung jawab pihak tersebut.</p></section>
                    <section><h4 className="font-bold text-ink">8. Pembayaran dan escrow</h4><p>Pembayaran wajib menggunakan kanal resmi. Dana dapat ditahan sampai Pesanan selesai, masa keberatan berakhir, atau sengketa diputus. Penahanan dapat dilakukan untuk verifikasi, refund, chargeback, keamanan, atau hukum.</p></section>
                    <section><h4 className="font-bold text-ink">9. Pembatalan dan pengembalian dana</h4><p>Pembatalan diajukan melalui Platform. Besaran pengembalian dana mempertimbangkan waktu pembatalan, progres layanan, kebijakan listing, bukti, dan tabel berikut.</p><div className="mt-3 overflow-x-auto"><table className="w-full min-w-[560px] border-collapse text-left text-xs"><thead><tr className="bg-canvas"><th className="border border-line p-2">Kondisi</th><th className="border border-line p-2">Pengembalian dana</th></tr></thead><tbody><tr><td className="border border-line p-2">Sebelum pekerjaan dimulai</td><td className="border border-line p-2">100%, dikurangi biaya yang tidak dapat dikembalikan</td></tr><tr><td className="border border-line p-2">Pekerjaan telah dimulai</td><td className="border border-line p-2">Penuh atau sebagian sesuai layanan yang belum diterima</td></tr><tr><td className="border border-line p-2">Setelah selesai</td><td className="border border-line p-2">Untuk cacat material, ketidaksesuaian, atau kegagalan yang terbukti</td></tr></tbody></table></div></section>
                    <section><h4 className="font-bold text-ink">10. Kewajiban Pengguna</h4><p>Pengguna wajib memberi informasi benar, membayar tepat waktu, menghormati pihak lain, menjaga bukti, dan menggunakan Platform secara aman serta bertanggung jawab.</p></section>
                    <section><h4 className="font-bold text-ink">11. Larangan</h4><p>Dilarang melakukan penipuan, pemalsuan, manipulasi ulasan, pelanggaran hak kekayaan intelektual, penyalahgunaan data, pelecehan, diskriminasi, spam, scraping, malware, akses tanpa izin, transaksi ilegal, atau pengalihan transaksi untuk menghindari perlindungan Platform.</p></section>
                    <section><h4 className="font-bold text-ink">12. Konten dan hak kekayaan intelektual</h4><p>Pengguna mempertahankan hak atas kontennya dan memberikan lisensi terbatas kepada KampusJasa untuk menyimpan, menampilkan, dan memprosesnya guna menjalankan Platform. Pengguna menjamin konten tidak melanggar hak pihak lain.</p></section>
                    <section><h4 className="font-bold text-ink">13. Data pribadi</h4><p>Data diproses untuk akun, verifikasi, Pesanan, pembayaran, keamanan, dukungan, dan kewajiban hukum sesuai kebijakan privasi serta peraturan perlindungan data yang berlaku.</p></section>
                    <section><h4 className="font-bold text-ink">14. Moderasi dan sanksi</h4><p>KampusJasa dapat meminta bukti, menurunkan konten, membatasi fitur, menahan dana, membatalkan Pesanan, menangguhkan, atau menutup akun berdasarkan bukti, dampak, riwayat, keselamatan, dan kewajiban hukum.</p></section>
                    <section><h4 className="font-bold text-ink">15. Laporan dan sengketa</h4><p>Laporan disampaikan melalui [kontak resmi] dengan ID Pesanan, kronologi, dan bukti. Para pihak diupayakan menyelesaikan sengketa melalui musyawarah terlebih dahulu tanpa menghilangkan hak hukum masing-masing.</p></section>
                    <section><h4 className="font-bold text-ink">16. Ketersediaan dan tanggung jawab</h4><p>Platform dapat mengalami gangguan, pemeliharaan, keterlambatan pihak ketiga, atau kesalahan informasi. KampusJasa bukan pelaksana layanan dan tidak menjamin hasil Pesanan, sejauh diizinkan hukum.</p></section>
                    <section><h4 className="font-bold text-ink">17. Perubahan dan penghentian</h4><p>KampusJasa dapat mengubah Ketentuan dengan menampilkan versi dan tanggal berlaku. Pengguna dapat menutup akun setelah kewajiban selesai. Ketentuan yang telah timbul tetap berlaku.</p></section>
                    <section><h4 className="font-bold text-ink">18. Hukum yang berlaku</h4><p>Ketentuan ini tunduk pada hukum Republik Indonesia. Pemberitahuan dapat disampaikan melalui Platform atau [email kontak]. Domisili hukum para pihak berada di [kota], tanpa mengurangi kewenangan forum hukum lain yang ditentukan peraturan.</p></section>
                    <section><h4 className="font-bold text-ink">Lampiran A. Informasi penyelenggara</h4><dl className="space-y-1"><div><dt className="font-semibold text-ink">Nama badan/penyelenggara</dt><dd>[nama badan/penyelenggara]</dd></div><div><dt className="font-semibold text-ink">Alamat/domisili</dt><dd>[domisili], [kota]</dd></div><div><dt className="font-semibold text-ink">Kontak</dt><dd>[email kontak] | [nomor kontak]</dd></div><div><dt className="font-semibold text-ink">Batas refund terjadwal</dt><dd>[x] jam sebelum jadwal, sesuai kebijakan Pesanan</dd></div></dl></section>
                  </div>
                </article>
              )}
            </section>

            {user && (
              <section className="rounded-lg border border-line bg-surface p-6 space-y-3">
                <h2 className="text-base font-bold text-ink">Riwayat persetujuan S&K akun saya</h2>
                {logs.length === 0 ? (
                  <p className="text-sm text-ink-2">Belum ada catatan persetujuan S&K pada akun ini.</p>
                ) : (
                  <ul className="divide-y divide-line text-sm">
                    {logs.map((l) => (
                      <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                        <span className="font-semibold text-ink">
                          Versi {l.terms_version?.nomor_versi || '-'}
                        </span>
                        <span className="text-xs text-ink-2">{formatDateWib(l.diterima_pada)}</span>
                        <span className="font-mono text-xs text-ink-muted">{l.ip || '-'}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}
          </div>

          {/* Right: Live Service & Gateway Status + Contact Form */}
          <div className="space-y-6">
            <section id="status" className="rounded-lg border border-line bg-surface p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-ink">Status layanan</h2>
                {statusData?.gateway && (
                  <StatusTag
                    label={statusData.gateway.sehat ? 'Operasional' : 'Gangguan'}
                    tone={statusData.gateway.sehat ? 'ok' : 'err'}
                    showLiveDot={Boolean(statusData.gateway.sehat)}
                  />
                )}
              </div>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-ink-2">Payment gateway</dt>
                  <dd className="font-semibold text-ink">{statusData?.gateway?.vendor || 'Belum terhubung'}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-ink-2">Jam dukungan Admin</dt>
                  <dd className="font-semibold text-ink">07.00 - 22.00 WIB</dd>
                </div>
                {statusData?.waktu && (
                  <div className="flex justify-between">
                    <dt className="text-ink-2">Pembaruan terakhir</dt>
                    <dd className="text-xs text-ink-2">{formatDateWib(statusData.waktu)}</dd>
                  </div>
                )}
              </dl>
              {statusData?.gangguan_aktif && statusData.gangguan_aktif.length > 0 && (
                <div className="rounded-lg bg-err-bg p-3 text-xs text-err-text space-y-1">
                  <p className="font-semibold">Gangguan aktif:</p>
                  {statusData.gangguan_aktif.map((g, i) => (
                    <p key={i}>{g.judul || g.keterangan}</p>
                  ))}
                </div>
              )}
            </section>

            <form onSubmit={handleContact} className="rounded-lg border border-line bg-surface p-6 space-y-4">
              <h2 className="text-base font-bold text-ink">Formulir kontak Admin</h2>
              <p className="text-xs text-ink-2">
                Untuk kendala pembayaran, laporan pelanggaran, atau permintaan hapus data pribadi (tenggat 14 hari kerja).
              </p>
              {!user && (
                <>
                  <div>
                    <label htmlFor="help-name" className="mb-1 block text-xs font-semibold text-ink">
                      Nama lengkap
                    </label>
                    <input
                      id="help-name"
                      type="text"
                      required
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="Nama kamu"
                      className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="help-email" className="mb-1 block text-xs font-semibold text-ink">
                      Email kontak
                    </label>
                    <input
                      id="help-email"
                      type="email"
                      required
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder="nama@mail.kampus.ac.id"
                      className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm"
                    />
                  </div>
                </>
              )}
              <div>
                <label htmlFor="help-subj" className="mb-1 block text-xs font-semibold text-ink">
                  Subjek
                </label>
                <input
                  id="help-subj"
                  type="text"
                  required
                  value={contactSubject}
                  onChange={(e) => setContactSubject(e.target.value)}
                  placeholder="Ringkasan kendala"
                  className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="help-body" className="mb-1 block text-xs font-semibold text-ink">
                  Pesan
                </label>
                <textarea
                  id="help-body"
                  rows={3}
                  required
                  value={contactBody}
                  onChange={(e) => setContactBody(e.target.value)}
                  placeholder="Jelaskan kendala atau nomor pesanan terkait"
                  className="w-full rounded-lg border border-line-strong bg-canvas p-3 text-sm"
                />
              </div>
              {contactStatus && (
                <p role="status" className="text-xs font-medium text-brand">
                  {contactStatus}
                </p>
              )}
              <button
                type="submit"
                disabled={sending}
                className="min-h-11 w-full rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
              >
                {sending ? 'Mengirim...' : 'Kirim pesan ke Admin'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
