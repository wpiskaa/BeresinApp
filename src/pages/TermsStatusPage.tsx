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

function renderInlineBold(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((part, idx) =>
    part.startsWith('**') && part.endsWith('**') ? (
      <strong key={idx} className="font-semibold text-ink">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <span key={idx}>{part}</span>
    ),
  )
}

function SimpleMarkdown({ content }: { content: string }) {
  const lines = content.split(/\r?\n/)
  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-ink-2">
      {lines.map((raw, idx) => {
        const line = raw.trim()
        if (!line) return <div key={idx} className="h-1" />
        if (line.startsWith('### ')) {
          return (
            <h4 key={idx} className="pt-2 text-sm font-bold text-ink">
              {renderInlineBold(line.slice(4))}
            </h4>
          )
        }
        if (line.startsWith('## ')) {
          return (
            <h3 key={idx} className="pt-3 text-base font-bold text-ink">
              {renderInlineBold(line.slice(3))}
            </h3>
          )
        }
        if (line.startsWith('# ')) {
          return (
            <h2 key={idx} className="pt-2 text-lg font-bold text-ink">
              {renderInlineBold(line.slice(2))}
            </h2>
          )
        }
        if (line.startsWith('- ') || line.startsWith('* ')) {
          return (
            <p key={idx} className="pl-4 before:mr-2 before:content-['•']">
              {renderInlineBold(line.slice(2))}
            </p>
          )
        }
        return <p key={idx}>{renderInlineBold(line)}</p>
      })}
    </div>
  )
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

              {terms ? (
                <div className="space-y-3 text-sm text-ink-2">
                  {terms.ringkasan_perubahan && (
                    <div className="rounded-lg bg-brand-soft p-3.5 text-brand">
                      <p className="font-semibold">Ringkasan perubahan:</p>
                      <p>{terms.ringkasan_perubahan}</p>
                    </div>
                  )}
                  {terms.isi_markdown && <SimpleMarkdown content={terms.isi_markdown} />}
                  {user && (
                    <div className="border-t border-line pt-4 space-y-2">
                      <button
                        type="button"
                        disabled={sending}
                        onClick={() => void handleAcceptTerms()}
                        className="min-h-11 rounded-lg bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
                      >
                        Saya menyetujui S&K versi {terms.nomor_versi}
                      </button>
                      {acceptMsg && (
                        <p role="status" className="text-xs font-medium text-brand">
                          {acceptMsg}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-4 text-sm leading-relaxed text-ink-2">
                  <p>
                    Naskah lengkap Syarat dan Ketentuan belum diterbitkan oleh Admin. Ringkasan ini membantu menjelaskan aturan utama penggunaan Beresin dan bukan pengganti naskah yang mengikat.
                  </p>
                  <div className="space-y-3 border-t border-line pt-4">
                    <div>
                      <h3 className="font-semibold text-ink">1. Identitas dan ruang lingkup</h3>
                      <p>
                        Beresin adalah platform digital yang mempertemukan pengguna dengan penyedia keahlian mahasiswa. Beresin bukan pihak yang mengerjakan keahlian, bukan pemberi kerja, dan bukan penjamin hasil setiap transaksi. Hubungan utama mengenai ruang lingkup, harga, jadwal, dan hasil pekerjaan terjadi antara pemesan dan penyedia.
                      </p>
                    </div>
                    <div>
                      <h3 className="font-semibold text-ink">2. Akun dan verifikasi</h3>
                      <p>
                        Pengguna wajib memberikan data yang benar dan memperbaruinya bila berubah. Satu akun tidak boleh dipindahtangankan. Pengguna bertanggung jawab atas kata sandi, kode verifikasi, aktivitas akun, dan perangkat yang digunakan. Verifikasi KTM atau identitas hanya menunjukkan bahwa data telah diperiksa sesuai prosedur internal; verifikasi bukan jaminan kualitas, keamanan, atau keberhasilan transaksi.
                      </p>
                    </div>
                    <div>
                      <h3 className="font-semibold text-ink">3. Penawaran dan pelaksanaan pesanan</h3>
                      <p>
                        Penyedia wajib menjelaskan keahlian, harga, satuan, jadwal, durasi, batasan, dan hasil yang dapat diberikan secara jujur. Pemesan wajib memberikan instruksi, alamat, jadwal, dan informasi penerima secara lengkap. Perubahan pesanan harus disepakati melalui kanal resmi Beresin. Pengguna dilarang meminta atau menawarkan pekerjaan di luar ruang lingkup yang disepakati tanpa persetujuan tertulis di dalam platform.
                      </p>
                    </div>
                    <div>
                      <h3 className="font-semibold text-ink">4. Pembayaran dan dana escrow</h3>
                      <p>
                        Pembayaran wajib dilakukan melalui metode resmi yang tersedia di Beresin. Dana dapat ditahan sementara sebagai escrow dan bukan merupakan saldo bebas yang dapat digunakan pengguna. Pelepasan dana kepada penyedia dilakukan setelah pesanan dinyatakan selesai, masa keberatan berakhir, atau sengketa diputus berdasarkan bukti yang tersedia. Biaya layanan, biaya payment gateway, dan potongan lain ditampilkan sebelum pembayaran dan dapat mengurangi jumlah yang diterima penyedia.
                      </p>
                    </div>
                    <div>
                      <h3 className="font-semibold text-ink">5. Pembatalan oleh pemesan</h3>
                      <p>
                        Pemesan dapat mengajukan pembatalan melalui fitur atau kanal resmi sebelum pesanan selesai. Untuk pesanan terjadwal, pembatalan lebih dari 24 jam sebelum jadwal pada kebijakan yang berlaku dapat memperoleh pengembalian 100%; pembatalan kurang dari 24 jam dapat memperoleh pengembalian 50%. Ketentuan tersebut dapat dikecualikan jika penyedia menyetujui pembatalan penuh, penyedia tidak dapat memenuhi pesanan, terjadi pelanggaran, atau Admin menetapkan lain berdasarkan bukti. Biaya payment gateway yang tidak dapat dikembalikan dapat dikecualikan dari refund.
                      </p>
                    </div>
                    <div>
                      <h3 className="font-semibold text-ink">6. Pembatalan oleh penyedia dan kegagalan layanan</h3>
                      <p>
                        Penyedia wajib memberi tahu pemesan secepatnya jika tidak dapat memenuhi pesanan. Pembatalan tanpa alasan yang patut, keterlambatan, ketidaksesuaian hasil, atau tidak hadir dapat memengaruhi penilaian, saldo, visibilitas, dan status akun. Pemesan dapat menerima pengembalian dana penuh atau sebagian setelah pemeriksaan bukti dan komunikasi para pihak.
                      </p>
                    </div>
                    <div>
                      <h3 className="font-semibold text-ink">7. Pengajuan refund</h3>
                      <p>
                        Permintaan pengembalian dana diajukan melalui kanal resmi dengan mencantumkan ID pesanan, alasan, kronologi, dan bukti pendukung. Pengajuan diperiksa berdasarkan status pembayaran, waktu pembatalan, isi pesanan, bukti komunikasi, dan kebijakan yang ditampilkan saat transaksi. Refund hanya dikirim ke metode pembayaran atau rekening yang sah dan dapat memerlukan waktu pemrosesan payment gateway. Pengguna tidak boleh melakukan chargeback tanpa terlebih dahulu memberi kesempatan kepada Beresin untuk memeriksa keluhan, kecuali diwajibkan oleh hukum atau aturan penyedia pembayaran.
                      </p>
                    </div>
                    <div>
                      <h3 className="font-semibold text-ink">8. Sengketa</h3>
                      <p>
                        Sengketa disampaikan melalui kanal bantuan Beresin sebelum dana dilepaskan bila memungkinkan. Admin dapat meminta bukti dari kedua pihak, menahan pelepasan dana, menawarkan penyelesaian, memberikan refund penuh atau sebagian, atau menolak klaim. Keputusan administratif didasarkan pada bukti yang tersedia dan tidak menghapus hak pengguna untuk menempuh upaya hukum sesuai peraturan Indonesia.
                      </p>
                    </div>
                    <div>
                      <h3 className="font-semibold text-ink">9. Larangan penggunaan</h3>
                      <p>
                        Dilarang menggunakan Beresin untuk joki tugas, skripsi, tesis, ujian, pemalsuan dokumen, penipuan, perjudian, pinjaman ilegal, perdagangan data pribadi, pelanggaran hak kekayaan intelektual, pelecehan, diskriminasi, kegiatan melawan hukum, atau transaksi yang membahayakan keselamatan. Beresin dapat menolak, menghapus, membatasi, menangguhkan, atau menutup akun dan menahan dana sejauh diperlukan untuk pemeriksaan, refund, atau pemenuhan kewajiban hukum.
                      </p>
                    </div>
                    <div>
                      <h3 className="font-semibold text-ink">10. Data pribadi dan komunikasi</h3>
                      <p>
                        Data diproses untuk pembuatan akun, verifikasi, pemesanan, pembayaran, keamanan, dukungan, analitik, dan pemenuhan kewajiban hukum. Pemrosesan mengacu pada Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi dan kebijakan privasi Beresin. Pengguna wajib menjaga kerahasiaan data pihak lain dan tidak boleh menyalin, menyebarkan, atau menggunakan data transaksi di luar keperluan pesanan tanpa dasar yang sah.
                      </p>
                    </div>
                    <div>
                      <h3 className="font-semibold text-ink">11. Konten dan hak kekayaan intelektual</h3>
                      <p>
                        Pengguna tetap bertanggung jawab atas konten, foto, deskripsi, dan materi yang diunggah. Pengguna menjamin memiliki hak untuk menggunakannya dan memberikan izin terbatas kepada Beresin untuk menampilkan, menyimpan, dan memprosesnya guna menjalankan platform. Penggunaan merek, karya, foto, atau materi milik pihak lain tanpa izin dilarang.
                      </p>
                    </div>
                    <div>
                      <h3 className="font-semibold text-ink">12. Asisten AI dan batas tanggung jawab</h3>
                      <p>
                        Asisten AI hanya membantu menjelaskan prosedur dan menyusun informasi. Asisten tidak berwenang menyetujui refund, mengubah status pesanan, menetapkan kesalahan, atau menggantikan Admin. Beresin berupaya menjaga ketersediaan dan keamanan platform, tetapi tidak menjamin layanan selalu bebas gangguan, bebas kesalahan, atau sesuai seluruh harapan pengguna.
                      </p>
                    </div>
                    <div>
                      <h3 className="font-semibold text-ink">13. Penutupan akun dan perubahan ketentuan</h3>
                      <p>
                        Pengguna dapat meminta penonaktifan akun setelah pesanan, sengketa, dan kewajiban pembayaran selesai. Beresin dapat menangguhkan atau menutup akun berdasarkan pelanggaran, risiko keamanan, kewajiban hukum, atau penyalahgunaan platform. Syarat dan Ketentuan dapat diperbarui; versi dan tanggal berlaku ditampilkan pada platform, dan penggunaan setelah tanggal berlaku berarti persetujuan atas perubahan sepanjang diperbolehkan hukum.
                      </p>
                    </div>
                    <div>
                      <h3 className="font-semibold text-ink">14. Hukum yang berlaku</h3>
                      <p>
                        Syarat dan Ketentuan ini ditafsirkan berdasarkan hukum Republik Indonesia. Para pihak sepakat menyelesaikan perselisihan secara musyawarah terlebih dahulu melalui kanal resmi Beresin, tanpa mengurangi hak untuk menggunakan lembaga atau pengadilan yang berwenang.
                      </p>
                    </div>
                  </div>
                </div>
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
