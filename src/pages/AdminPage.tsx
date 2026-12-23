import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { orderStatusTone, StatusTag } from '../components/StatusTag'
import { EmptyState, ErrorState, LoadingState } from '../components/UiStates'
import { apiRequest, ApiError, formatDateWib, formatRupiah, getAuthEntryUrl } from '../lib/api'
import { useAuth } from '../lib/auth-context'
import { toWibIsoDateTime } from '../lib/validation'

type AdminTab = 'verifikasi' | 'gateway' | 'sengketa' | 'moderasi' | 'master' | 'ai'

interface AdminRecord {
  id: string
  [key: string]: unknown
}

function getTodayDateString(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function getFutureDateString(days: number): string {
  const date = new Date()
  date.setDate(date.getDate() + days)
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function AdminPage() {
  const { user, logout } = useAuth()
  const [tab, setTab] = useState<AdminTab>('verifikasi')
  const [dashboard, setDashboard] = useState<Record<string, unknown> | null>(null)
  const [verifications, setVerifications] = useState<AdminRecord[]>([])
  const [bankQueue, setBankQueue] = useState<AdminRecord[]>([])
  const [transactions, setTransactions] = useState<AdminRecord[]>([])
  const [payouts, setPayouts] = useState<AdminRecord[]>([])
  const [disputes, setDisputes] = useState<AdminRecord[]>([])
  const [violations, setViolations] = useState<AdminRecord[]>([])
  const [appeals, setAppeals] = useState<AdminRecord[]>([])
  const [usersList, setUsersList] = useState<AdminRecord[]>([])
  const [categories, setCategories] = useState<AdminRecord[]>([])
  const [zones, setZones] = useState<AdminRecord[]>([])
  const [vouchers, setVouchers] = useState<AdminRecord[]>([])
  const [forbiddenRules, setForbiddenRules] = useState<AdminRecord[]>([])
  const [termsList, setTermsList] = useState<AdminRecord[]>([])
  const [aiArticles, setAiArticles] = useState<AdminRecord[]>([])
  const [aiTopics, setAiTopics] = useState<AdminRecord[]>([])
  const [aiEscalations, setAiEscalations] = useState<AdminRecord[]>([])
  const [aiMetrics, setAiMetrics] = useState<Record<string, unknown> | null>(null)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionMsg, setActionMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const adminActionLock = useRef(false)

  // Inline decision states
  const [rejectVerifReason, setRejectVerifReason] = useState<Record<string, string>>({})
  const [payoutRejectNote, setPayoutRejectNote] = useState<Record<string, string>>({})
  const [disputeDraft, setDisputeDraft] = useState<
    Record<string, { keputusan: 'refund_penuh' | 'refund_sebagian' | 'lanjut_kerja'; nominal: string; catatan: string }>
  >({})

  // Manual sanction form
  const [sanctionUserId, setSanctionUserId] = useState('')
  const [sanctionLevel, setSanctionLevel] = useState<'peringatan' | 'pembatasan' | 'penangguhan' | 'blokir'>(
    'peringatan',
  )
  const [sanctionReason, setSanctionReason] = useState('')

  // Master data forms
  const [catName, setCatName] = useState('')
  const [zoneName, setZoneName] = useState('')
  const [zoneLat, setZoneLat] = useState('-6.200000')
  const [zoneLng, setZoneLng] = useState('106.816666')
  const [zoneRadius, setZoneRadius] = useState('3000')

  const [mpZoneId, setMpZoneId] = useState('')
  const [mpName, setMpName] = useState('')
  const [mpAddress, setMpAddress] = useState('')
  const [mpLat, setMpLat] = useState('-6.200000')
  const [mpLng, setMpLng] = useState('106.816666')

  const [forbCat, setForbCat] = useState('Akademik')
  const [forbKeywords, setForbKeywords] = useState('')

  const [voucherCode, setVoucherCode] = useState('')
  const [voucherType, setVoucherType] = useState<'nominal' | 'persen'>('nominal')
  const [voucherVal, setVoucherVal] = useState('5000')
  const [voucherFrom, setVoucherFrom] = useState(getTodayDateString())
  const [voucherUntil, setVoucherUntil] = useState(getTodayDateString())

  const [termsNum, setTermsNum] = useState('1.0')
  const [termsSummary, setTermsSummary] = useState('')
  const [termsBody, setTermsBody] = useState('')
  const [termsEffectiveDate, setTermsEffectiveDate] = useState(() => getFutureDateString(7))

  const [annTitle, setAnnTitle] = useState('')
  const [annBody, setAnnBody] = useState('')
  const [annSegment, setAnnSegment] = useState<'semua' | 'penyedia' | 'pemesan' | 'pesanan_aktif'>('semua')

  // AI KB & Topic forms
  const [artTitle, setArtTitle] = useState('')
  const [artCat, setArtCat] = useState('pemesanan')
  const [artBody, setArtBody] = useState('')
  const [topicName, setTopicName] = useState('')
  const [topicReason, setTopicReason] = useState('')
  const [escStatusMap, setEscStatusMap] = useState<Record<string, string>>({})

  const loadAdmin = useCallback(async () => {
    if (!user) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const dashRes = await apiRequest<Record<string, unknown>>('/admin/dashboard')
      setDashboard(dashRes.data || {})

      const results = await Promise.allSettled([
        apiRequest<AdminRecord[]>('/admin/verifications'),
        apiRequest<AdminRecord[]>('/admin/bank-accounts'),
        apiRequest<AdminRecord[]>('/admin/transactions'),
        apiRequest<AdminRecord[]>('/admin/payouts'),
        apiRequest<AdminRecord[]>('/admin/disputes'),
        apiRequest<AdminRecord[]>('/admin/violations'),
        apiRequest<AdminRecord[]>('/admin/appeals'),
        apiRequest<AdminRecord[]>('/admin/users'),
        apiRequest<AdminRecord[]>('/admin/categories'),
        apiRequest<AdminRecord[]>('/admin/zones'),
        apiRequest<AdminRecord[]>('/admin/vouchers'),
        apiRequest<AdminRecord[]>('/admin/forbidden-services'),
        apiRequest<AdminRecord[]>('/admin/terms'),
        apiRequest<AdminRecord[]>('/admin/ai/articles'),
        apiRequest<AdminRecord[]>('/admin/ai/topics'),
        apiRequest<AdminRecord[]>('/admin/ai/escalations'),
        apiRequest<Record<string, unknown>>('/admin/ai/metrics'),
      ])

      const pickArr = (idx: number): AdminRecord[] => {
        const res = results[idx]
        if (res && res.status === 'fulfilled' && Array.isArray(res.value.data)) {
          return res.value.data as AdminRecord[]
        }
        return []
      }

      setVerifications(pickArr(0))
      setBankQueue(pickArr(1))
      setTransactions(pickArr(2))
      setPayouts(pickArr(3))
      setDisputes(pickArr(4))
      setViolations(pickArr(5))
      setAppeals(pickArr(6))
      const uList = pickArr(7)
      setUsersList(uList)
      if (uList[0]?.id) setSanctionUserId((prev) => prev || uList[0].id)
      setCategories(pickArr(8))
      const zList = pickArr(9)
      setZones(zList)
      if (zList[0]?.id) setMpZoneId((prev) => prev || zList[0].id)
      setVouchers(pickArr(10))
      setForbiddenRules(pickArr(11))
      setTermsList(pickArr(12))
      setAiArticles(pickArr(13))
      setAiTopics(pickArr(14))
      setAiEscalations(pickArr(15))
      const metricsRes = results[16]
      if (metricsRes && metricsRes.status === 'fulfilled' && metricsRes.value.data) {
        setAiMetrics(metricsRes.value.data as Record<string, unknown>)
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.status === 403
            ? 'Akun yang sedang masuk tidak memiliki hak akses Admin (403 Forbidden).'
            : err.message
          : 'Gagal memuat panel Admin.',
      )
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    void loadAdmin()
  }, [loadAdmin])

  async function runAdminAction(fn: () => Promise<string>) {
    if (adminActionLock.current) return
    adminActionLock.current = true
    setBusy(true)
    setActionMsg(null)
    try {
      const msg = await fn()
      setActionMsg(msg)
      await loadAdmin()
    } catch (err) {
      setActionMsg(err instanceof ApiError ? err.message : 'Tindakan Admin gagal diproses.')
    } finally {
      adminActionLock.current = false
      setBusy(false)
    }
  }

  async function decideVerification(id: string, decision: 'approve' | 'reject') {
    if (decision === 'reject') {
      const reason = (rejectVerifReason[id] || '').trim()
      if (reason.length < 10) {
        setActionMsg('Isi alasan penolakan KTM minimal 10 karakter terlebih dahulu.')
        return
      }
      await runAdminAction(async () => {
        const res = await apiRequest(`/admin/verifications/${id}/reject`, {
          method: 'POST',
          body: { alasan: reason },
        })
        return res.message || `Verifikasi #${id} ditolak.`
      })
      return
    }
    await runAdminAction(async () => {
      const res = await apiRequest(`/admin/verifications/${id}/approve`, { method: 'POST' })
      return res.message || `Verifikasi #${id} disetujui.`
    })
  }

  async function verifyBank(id: string, setuju: boolean) {
    await runAdminAction(async () => {
      const res = await apiRequest(`/admin/bank-accounts/${id}/verify`, {
        method: 'POST',
        body: {
          setuju,
          catatan: setuju ? 'Nama pemilik sesuai dengan KTM.' : 'Nama pemilik tidak cocok dengan KTM.',
        },
      })
      return res.message || 'Status rekening diperbarui.'
    })
  }

  async function runReconciliation() {
    await runAdminAction(async () => {
      const res = await apiRequest('/admin/reconciliation/run', {
        method: 'POST',
        body: { tanggal: getTodayDateString() },
      })
      return res.message || 'Rekonsiliasi harian berhasil dijalankan.'
    })
  }

  async function decidePayout(id: string, approve: boolean) {
    if (!approve) {
      const note = (payoutRejectNote[id] || '').trim()
      if (note.length < 5) {
        setActionMsg('Isi catatan penolakan pencairan minimal 5 karakter.')
        return
      }
      await runAdminAction(async () => {
        const res = await apiRequest(`/admin/payouts/${id}/reject`, {
          method: 'POST',
          body: { catatan: note },
        })
        return res.message || `Pencairan #${id} ditolak.`
      })
      return
    }
    await runAdminAction(async () => {
      const res = await apiRequest(`/admin/payouts/${id}/approve`, { method: 'POST' })
      return res.message || `Pencairan #${id} disetujui.`
    })
  }

  async function decideDispute(id: string) {
    const draft = disputeDraft[id] || { keputusan: 'refund_penuh', nominal: '', catatan: '' }
    if (draft.catatan.trim().length < 10) {
      setActionMsg('Catatan keputusan sengketa minimal 10 karakter.')
      return
    }
    await runAdminAction(async () => {
      const body: Record<string, unknown> = {
        keputusan: draft.keputusan,
        catatan: draft.catatan.trim(),
      }
      if (draft.keputusan === 'refund_sebagian' && Number(draft.nominal) > 0) {
        body.nominal = Number(draft.nominal)
      }
      const res = await apiRequest(`/admin/disputes/${id}/decide`, { method: 'POST', body })
      return res.message || `Keputusan sengketa #${id} dicatat.`
    })
  }

  async function reviewViolation(id: string, terbukti: boolean) {
    await runAdminAction(async () => {
      const res = await apiRequest(`/admin/violations/${id}/review`, {
        method: 'POST',
        body: {
          terbukti,
          catatan: terbukti ? 'Pelanggaran terbukti berdasarkan bukti laporan.' : 'Bukti pelanggaran belum mencukupi.',
          sanksi_tingkat: terbukti ? 'peringatan' : null,
        },
      })
      return res.message || 'Laporan pelanggaran ditinjau.'
    })
  }

  async function decideAppeal(id: string, diterima: boolean) {
    await runAdminAction(async () => {
      const res = await apiRequest(`/admin/appeals/${id}/decide`, {
        method: 'POST',
        body: {
          diterima,
          catatan: diterima ? 'Banding diterima berdasarkan klarifikasi pengguna.' : 'Keputusan sanksi awal tetap berlaku.',
        },
      })
      return res.message || 'Keputusan banding dicatat.'
    })
  }

  async function issueManualSanction(e: React.FormEvent) {
    e.preventDefault()
    if (!sanctionUserId || sanctionReason.trim().length < 10) {
      setActionMsg('Pilih pengguna dan isi alasan sanksi minimal 10 karakter.')
      return
    }
    await runAdminAction(async () => {
      const res = await apiRequest(`/admin/users/${sanctionUserId}/sanctions`, {
        method: 'POST',
        body: { tingkat: sanctionLevel, alasan: sanctionReason.trim() },
      })
      setSanctionReason('')
      return res.message || 'Sanksi manual berhasil dijatuhkan.'
    })
  }

  async function createCategory(e: React.FormEvent) {
    e.preventDefault()
    await runAdminAction(async () => {
      const res = await apiRequest('/admin/categories', {
        method: 'POST',
        body: { nama: catName.trim(), aktif: true },
      })
      setCatName('')
      return res.message || 'Kategori baru dibuat.'
    })
  }

  async function createZone(e: React.FormEvent) {
    e.preventDefault()
    await runAdminAction(async () => {
      const res = await apiRequest('/admin/zones', {
        method: 'POST',
        body: {
          nama: zoneName.trim(),
          pusat_lat: Number(zoneLat),
          pusat_lng: Number(zoneLng),
          radius_m: Number(zoneRadius),
          aktif: true,
        },
      })
      setZoneName('')
      return res.message || 'Zona layanan dibuat.'
    })
  }

  async function createMeetingPoint(e: React.FormEvent) {
    e.preventDefault()
    if (!mpZoneId) return
    await runAdminAction(async () => {
      const res = await apiRequest(`/admin/zones/${mpZoneId}/meeting-points`, {
        method: 'POST',
        body: {
          nama: mpName.trim(),
          alamat: mpAddress.trim() || null,
          lat: Number(mpLat),
          lng: Number(mpLng),
          aktif: true,
        },
      })
      setMpName('')
      setMpAddress('')
      return res.message || 'Titik temu resmi ditambahkan.'
    })
  }

  async function createForbiddenRule(e: React.FormEvent) {
    e.preventDefault()
    await runAdminAction(async () => {
      const res = await apiRequest('/admin/forbidden-services', {
        method: 'POST',
        body: { kategori: forbCat.trim(), kata_kunci: forbKeywords.trim(), aktif: true },
      })
      setForbKeywords('')
      return res.message || 'Aturan layanan terlarang ditambahkan.'
    })
  }

  async function createVoucher(e: React.FormEvent) {
    e.preventDefault()
    await runAdminAction(async () => {
      const res = await apiRequest('/admin/vouchers', {
        method: 'POST',
        body: {
          kode: voucherCode.trim().toUpperCase(),
          tipe: voucherType,
          nilai: Number(voucherVal),
          berlaku_dari: `${voucherFrom} 00:00:00`,
          berlaku_sampai: `${voucherUntil} 23:59:59`,
          aktif: true,
        },
      })
      setVoucherCode('')
      return res.message || 'Voucher baru dibuat.'
    })
  }

  async function publishNewTerms(e: React.FormEvent) {
    e.preventDefault()
    await runAdminAction(async () => {
      const res = await apiRequest('/admin/terms', {
        method: 'POST',
        body: {
          nomor_versi: termsNum.trim(),
          berlaku_dari: toWibIsoDateTime(termsEffectiveDate, '23:59'),
          ringkasan_perubahan: termsSummary.trim(),
          isi_markdown: termsBody.trim(),
        },
      })
      setTermsSummary('')
      setTermsBody('')
      return res.message || 'Versi S&K baru berhasil diterbitkan.'
    })
  }

  async function broadcastAnnouncement(e: React.FormEvent) {
    e.preventDefault()
    await runAdminAction(async () => {
      const res = await apiRequest('/admin/announcements', {
        method: 'POST',
        body: {
          judul: annTitle.trim(),
          isi: annBody.trim(),
          segmen: annSegment,
        },
      })
      setAnnTitle('')
      setAnnBody('')
      return res.message || 'Pengumuman berhasil dikirim ke segmen terpilih.'
    })
  }

  async function createAiArticle(e: React.FormEvent) {
    e.preventDefault()
    await runAdminAction(async () => {
      const res = await apiRequest('/admin/ai/articles', {
        method: 'POST',
        body: { judul: artTitle.trim(), kategori: artCat.trim(), isi_markdown: artBody.trim() },
      })
      setArtTitle('')
      setArtBody('')
      return res.message || 'Artikel Knowledge Base dibuat sebagai draf.'
    })
  }

  async function publishAiArticle(id: string) {
    await runAdminAction(async () => {
      const res = await apiRequest(`/admin/ai/articles/${id}/publish`, { method: 'POST' })
      return res.message || 'Artikel Knowledge Base diterbitkan untuk Asisten AI.'
    })
  }

  async function blockAiTopic(e: React.FormEvent) {
    e.preventDefault()
    await runAdminAction(async () => {
      const res = await apiRequest('/admin/ai/topics', {
        method: 'POST',
        body: { topik: topicName.trim(), aktif: true, alasan: topicReason.trim() || null },
      })
      setTopicName('')
      setTopicReason('')
      return res.message || 'Topik blokir AI diperbarui.'
    })
  }

  async function updateEscalationStatus(id: string) {
    const nextStatus = escStatusMap[id] || 'DIPROSES'
    await runAdminAction(async () => {
      const res = await apiRequest(`/admin/ai/escalations/${id}/status`, {
        method: 'POST',
        body: { status: nextStatus, catatan: `Diperbarui ke ${nextStatus} melalui panel Admin.` },
      })
      return res.message || 'Status eskalasi diperbarui.'
    })
  }

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-10 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-ink">Panel operasional Admin</h1>
          <p className="text-sm text-ink-2">
            Verifikasi KTM & rekening, transaksi gateway & pencairan, mediasi sengketa, moderasi sanksi, master data kampus, dan konsol AI CS.
          </p>
        </div>
        {user && !error && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void runReconciliation()}
            className="min-h-11 rounded-lg border border-line-strong bg-surface px-4 text-xs font-semibold text-ink hover:bg-subtle disabled:opacity-50"
          >
            Jalankan rekonsiliasi hari ini
          </button>
        )}
      </div>

      {!user ? (
        <EmptyState
          title="Masuk dengan akun Admin"
          description="Seluruh endpoint operasional Admin dilindungi otorisasi berbasis peran di backend."
          action={
            <a
              href={getAuthEntryUrl()}
              className="inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark"
            >
              Masuk ke akun Admin
            </a>
          }
        />
      ) : loading ? (
        <LoadingState label="Memuat data operasional Admin..." />
      ) : error ? (
        <div className="space-y-4">
          <ErrorState
            title="Akses Admin terbatas"
            message={`${error} Akun aktif saat ini: ${user.email} (peran aktif: ${user.role_aktif || 'user'}).`}
            onRetry={() => void loadAdmin()}
          />
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => {
                void logout().then(() => {
                  window.location.href = getAuthEntryUrl()
                })
              }}
              className="inline-flex min-h-10 items-center rounded-xl bg-brand px-4 text-xs sm:text-sm font-semibold text-white hover:bg-brand-dark"
            >
              Keluar & masuk akun Admin
            </button>
            <Link
              to="/"
              className="inline-flex min-h-10 items-center rounded-xl border border-line-strong bg-surface px-4 text-xs sm:text-sm font-semibold text-ink hover:bg-subtle"
            >
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Live Dashboard Metrics Strip */}
          {dashboard && Object.keys(dashboard).length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {Object.entries(dashboard)
                .slice(0, 8)
                .map(([key, val]) => (
                  <div key={key} className="rounded-lg border border-line bg-surface p-4 space-y-1">
                    <p className="text-xs text-ink-2 capitalize">{key.replaceAll('_', ' ')}</p>
                    <p className="font-mono text-base font-bold text-ink">
                      {typeof val === 'number' && (key.includes('nilai') || key.includes('escrow'))
                        ? formatRupiah(val)
                        : typeof val === 'object'
                          ? '-'
                          : String(val ?? '-')}
                    </p>
                  </div>
                ))}
            </div>
          )}

          {/* Tabs */}
          <div className="flex gap-2 overflow-x-auto no-scrollbar border-b border-line pb-3" role="tablist">
            {(
              [
                ['verifikasi', 'Verifikasi', verifications.length + bankQueue.length],
                ['gateway', 'Gateway & Pencairan', payouts.length],
                ['sengketa', 'Sengketa', disputes.length],
                ['moderasi', 'Moderasi & Sanksi', violations.length + appeals.length],
                ['master', 'Master Data & S&K', null],
                ['ai', 'Konsol AI CS', aiEscalations.length],
              ] as Array<[AdminTab, string, number | null]>
            ).map(([k, lbl, count]) => (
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
                {count !== null && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      tab === k ? 'bg-white/20 text-white' : 'bg-subtle text-ink-2'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            ))}
          </div>

          {actionMsg && (
            <div role="status" className="rounded-lg bg-brand-soft px-4 py-3 text-sm font-medium text-brand">
              {actionMsg}
            </div>
          )}

          {/* TAB 1: VERIFICATIONS & BANK ACCOUNTS */}
          {tab === 'verifikasi' && (
            <div className="space-y-6">
              <section className="space-y-3">
                <h2 className="text-base font-bold text-ink">Antrean verifikasi KTM ({verifications.length})</h2>
                {verifications.length === 0 ? (
                  <EmptyState
                    title="Antrean verifikasi KTM kosong"
                    description="Semua pengajuan verifikasi penyedia sudah ditinjau."
                  />
                ) : (
                  <div className="divide-y divide-line rounded-lg border border-line bg-surface">
                    {verifications.map((v) => (
                      <div key={v.id} className="p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-bold text-ink">
                            Pengajuan #{v.id} · {String((v.user as Record<string, unknown> | undefined)?.nama || 'Penyedia')}
                          </p>
                          <StatusTag label={String(v.status || 'MENUNGGU')} tone={orderStatusTone(String(v.status))} />
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={rejectVerifReason[v.id] || ''}
                            onChange={(e) =>
                              setRejectVerifReason((prev) => ({ ...prev, [v.id]: e.target.value }))
                            }
                            placeholder="Alasan penolakan (wajib jika ditolak, min. 10 karakter)"
                            aria-label={`Alasan penolakan untuk verifikasi ${v.id}`}
                            className="min-h-10 flex-1 min-w-[220px] rounded-lg border border-line-strong bg-canvas px-3 text-xs"
                          />
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void decideVerification(v.id, 'approve')}
                            className="min-h-10 rounded-lg bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
                          >
                            Setujui KTM
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void decideVerification(v.id, 'reject')}
                            className="min-h-10 rounded-lg border border-[#FECDD3] px-4 text-xs font-semibold text-err-text hover:bg-err-bg disabled:opacity-50"
                          >
                            Tolak
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="space-y-3">
                <h2 className="text-base font-bold text-ink">Antrean konfirmasi rekening bank ({bankQueue.length})</h2>
                {bankQueue.length === 0 ? (
                  <p className="rounded-lg border border-line bg-surface p-4 text-sm text-ink-2">
                    Belum ada pengajuan rekening pencairan baru.
                  </p>
                ) : (
                  <div className="divide-y divide-line rounded-lg border border-line bg-surface">
                    {bankQueue.map((bk) => (
                      <div key={bk.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                        <div className="space-y-0.5 text-sm">
                          <p className="font-bold text-ink">
                            {String(bk.bank || '-')} - <span className="font-mono">{String(bk.nomor || '-')}</span>
                          </p>
                          <p className="text-xs text-ink-2">Atas nama: {String(bk.nama_pemilik || '-')}</p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void verifyBank(bk.id, true)}
                            className="min-h-9 rounded-lg bg-brand px-3.5 text-xs font-semibold text-white"
                          >
                            Konfirmasi
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void verifyBank(bk.id, false)}
                            className="min-h-9 rounded-lg border border-[#FECDD3] px-3.5 text-xs font-semibold text-err-text"
                          >
                            Tolak
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* TAB 2: GATEWAY & PAYOUTS */}
          {tab === 'gateway' && (
            <div className="space-y-6">
              <section className="space-y-3">
                <h2 className="text-base font-bold text-ink">Antrean persetujuan pencairan dana ({payouts.length})</h2>
                {payouts.length === 0 ? (
                  <p className="rounded-lg border border-line bg-surface p-4 text-sm text-ink-2">
                    Tidak ada pengajuan pencairan dana yang menunggu.
                  </p>
                ) : (
                  <div className="divide-y divide-line rounded-lg border border-line bg-surface">
                    {payouts.map((po) => (
                      <div key={po.id} className="p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-bold text-ink">
                            Pencairan #{po.id} · {formatRupiah(Number(po.nominal || 0))}
                          </p>
                          <StatusTag label={String(po.status || 'MENUNGGU')} tone={orderStatusTone(String(po.status))} />
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={payoutRejectNote[po.id] || ''}
                            onChange={(e) =>
                              setPayoutRejectNote((prev) => ({ ...prev, [po.id]: e.target.value }))
                            }
                            placeholder="Catatan penolakan (jika ditolak, min. 5 karakter)"
                            aria-label={`Catatan penolakan pencairan ${po.id}`}
                            className="min-h-10 flex-1 min-w-[200px] rounded-lg border border-line-strong bg-canvas px-3 text-xs"
                          />
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void decidePayout(po.id, true)}
                            className="min-h-10 rounded-lg bg-brand px-4 text-xs font-semibold text-white"
                          >
                            Setujui & proses
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void decidePayout(po.id, false)}
                            className="min-h-10 rounded-lg border border-[#FECDD3] px-4 text-xs font-semibold text-err-text"
                          >
                            Tolak
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="space-y-3">
                <h2 className="text-base font-bold text-ink">Transaksi payment gateway ({transactions.length})</h2>
                {transactions.length === 0 ? (
                  <EmptyState
                    title="Belum ada transaksi payment gateway"
                    description="Daftar transaksi, status webhook, dan selisih rekonsiliasi akan tampil di sini setelah ada pembayaran."
                  />
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-line bg-surface">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-line bg-subtle text-xs font-semibold text-ink-2">
                        <tr>
                          <th className="px-4 py-3">Referensi</th>
                          <th className="px-4 py-3">Metode</th>
                          <th className="px-4 py-3">Nominal</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3">Waktu</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {transactions.map((tx) => (
                          <tr key={tx.id}>
                            <td className="px-4 py-3 font-mono text-xs">{String(tx.referensi_gateway || tx.id)}</td>
                            <td className="px-4 py-3">{String(tx.metode || '-')}</td>
                            <td className="px-4 py-3 font-semibold">{formatRupiah(Number(tx.nominal || 0))}</td>
                            <td className="px-4 py-3">
                              <StatusTag label={String(tx.status || '-')} tone={orderStatusTone(String(tx.status))} />
                            </td>
                            <td className="px-4 py-3 text-xs text-ink-2">{formatDateWib(String(tx.created_at || ''))}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* TAB 3: DISPUTES & REFUND DECISIONS */}
          {tab === 'sengketa' && (
            disputes.length === 0 ? (
              <EmptyState
                title="Tidak ada sengketa terbuka"
                description="Pengajuan sengketa yang membekukan escrow dari pembeli maupun penyedia akan muncul di antrean ini."
              />
            ) : (
              <div className="divide-y divide-line rounded-lg border border-line bg-surface">
                {disputes.map((d) => {
                  const draft = disputeDraft[d.id] || { keputusan: 'refund_penuh', nominal: '', catatan: '' }
                  return (
                    <div key={d.id} className="p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-bold text-ink">
                          Sengketa #{d.id} · {String(d.alasan_kategori || 'Umum')}
                        </p>
                        <StatusTag label={String(d.status || 'DIAJUKAN')} tone={orderStatusTone(String(d.status))} />
                      </div>
                      <p className="text-sm text-ink-2">{String(d.kronologi || d.alasan || '-')}</p>

                      <div className="grid grid-cols-1 gap-2 border-t border-line pt-3 sm:grid-cols-4">
                        <select
                          value={draft.keputusan}
                          onChange={(e) =>
                            setDisputeDraft((prev) => ({
                              ...prev,
                              [d.id]: {
                                ...draft,
                                keputusan: e.target.value as 'refund_penuh' | 'refund_sebagian' | 'lanjut_kerja',
                              },
                            }))
                          }
                          aria-label={`Keputusan sengketa ${d.id}`}
                          className="min-h-10 rounded-lg border border-line-strong bg-canvas px-2.5 text-xs"
                        >
                          <option value="refund_penuh">Refund penuh ke pembeli</option>
                          <option value="refund_sebagian">Refund sebagian</option>
                          <option value="lanjut_kerja">Lanjut kerja / lepas ke penyedia</option>
                        </select>
                        {draft.keputusan === 'refund_sebagian' && (
                          <input
                            type="number"
                            min={1}
                            value={draft.nominal}
                            onChange={(e) =>
                              setDisputeDraft((prev) => ({
                                ...prev,
                                [d.id]: { ...draft, nominal: e.target.value },
                              }))
                            }
                            placeholder="Nominal refund (Rp)"
                            aria-label={`Nominal refund sebagian sengketa ${d.id}`}
                            className="min-h-10 rounded-lg border border-line-strong bg-canvas px-2.5 text-xs"
                          />
                        )}
                        <input
                          type="text"
                          value={draft.catatan}
                          onChange={(e) =>
                            setDisputeDraft((prev) => ({
                              ...prev,
                              [d.id]: { ...draft, catatan: e.target.value },
                            }))
                          }
                          placeholder="Pertimbangan keputusan (min. 10 karakter)"
                          aria-label={`Catatan keputusan sengketa ${d.id}`}
                          className="min-h-10 rounded-lg border border-line-strong bg-canvas px-2.5 text-xs sm:col-span-2"
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void decideDispute(d.id)}
                          className="min-h-10 rounded-lg bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
                        >
                          Tetapkan keputusan
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )
          )}

          {/* TAB 4: MODERATION, SANCTIONS & APPEALS */}
          {tab === 'moderasi' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <section className="rounded-lg border border-line bg-surface p-5 space-y-3">
                  <h2 className="text-base font-bold text-ink">Antrean pelanggaran ({violations.length})</h2>
                  {violations.length === 0 ? (
                    <p className="text-sm text-ink-2">Belum ada laporan pelanggaran baru.</p>
                  ) : (
                    <div className="divide-y divide-line">
                      {violations.map((vl) => (
                        <div key={vl.id} className="py-3 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-semibold text-ink">
                              #{vl.id} · {String(vl.kategori || 'Pelanggaran')}
                            </span>
                            <StatusTag label={String(vl.status || 'MENUNGGU')} tone={orderStatusTone(String(vl.status))} />
                          </div>
                          <p className="text-xs text-ink-2">{String(vl.uraian || '-')}</p>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void reviewViolation(vl.id, true)}
                              className="min-h-9 rounded-lg bg-err-text px-3 text-xs font-semibold text-white"
                            >
                              Terbukti & beri peringatan
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void reviewViolation(vl.id, false)}
                              className="min-h-9 rounded-lg border border-line-strong px-3 text-xs font-semibold text-ink"
                            >
                              Tutup tanpa sanksi
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <form onSubmit={issueManualSanction} className="h-fit rounded-lg border border-line bg-surface p-5 space-y-4">
                  <h2 className="text-base font-bold text-ink">Jatuhkan sanksi manual (4 tingkat)</h2>
                  <div>
                    <label htmlFor="sanc-user" className="mb-1 block text-xs font-semibold text-ink">
                      Pengguna
                    </label>
                    <select
                      id="sanc-user"
                      required
                      value={sanctionUserId}
                      onChange={(e) => setSanctionUserId(e.target.value)}
                      className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm"
                    >
                      <option value="">Pilih pengguna</option>
                      {usersList.map((u) => (
                        <option key={u.id} value={u.id}>
                          {String(u.nama || u.email || u.id)} ({String(u.status || 'aktif')})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="sanc-lvl" className="mb-1 block text-xs font-semibold text-ink">
                      Tingkat sanksi
                    </label>
                    <select
                      id="sanc-lvl"
                      value={sanctionLevel}
                      onChange={(e) =>
                        setSanctionLevel(e.target.value as 'peringatan' | 'pembatasan' | 'penangguhan' | 'blokir')
                      }
                      className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm"
                    >
                      <option value="peringatan">1. Peringatan tertulis</option>
                      <option value="pembatasan">2. Pembatasan fitur</option>
                      <option value="penangguhan">3. Penangguhan akun sementara</option>
                      <option value="blokir">4. Blokir permanen</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="sanc-reason" className="mb-1 block text-xs font-semibold text-ink">
                      Alasan sanksi (min. 10 karakter)
                    </label>
                    <textarea
                      id="sanc-reason"
                      rows={3}
                      required
                      minLength={10}
                      value={sanctionReason}
                      onChange={(e) => setSanctionReason(e.target.value)}
                      className="w-full rounded-lg border border-line-strong bg-canvas p-2.5 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy || usersList.length === 0}
                    className="min-h-11 w-full rounded-lg bg-err-text px-4 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    Jatuhkan sanksi
                  </button>
                </form>
              </div>

              <section className="rounded-lg border border-line bg-surface p-5 space-y-3">
                <h2 className="text-base font-bold text-ink">Antrean banding pengguna ({appeals.length})</h2>
                {appeals.length === 0 ? (
                  <p className="text-sm text-ink-2">Tidak ada pengajuan banding yang menunggu keputusan.</p>
                ) : (
                  <div className="divide-y divide-line">
                    {appeals.map((ap) => (
                      <div key={ap.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                        <div className="space-y-0.5">
                          <p className="text-sm font-bold text-ink">Banding #{ap.id}</p>
                          <p className="text-xs text-ink-2">{String(ap.alasan || '-')}</p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void decideAppeal(ap.id, true)}
                            className="min-h-9 rounded-lg bg-brand px-3 text-xs font-semibold text-white"
                          >
                            Terima banding
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void decideAppeal(ap.id, false)}
                            className="min-h-9 rounded-lg border border-[#FECDD3] px-3 text-xs font-semibold text-err-text"
                          >
                            Tolak banding
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* TAB 5: MASTER DATA & COMPLIANCE */}
          {tab === 'master' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <form onSubmit={createCategory} className="rounded-lg border border-line bg-surface p-5 space-y-3">
                <h2 className="text-base font-bold text-ink">Kategori keahlian ({categories.length})</h2>
                <div className="flex gap-2">
                  <label htmlFor="m-cat" className="sr-only">
                    Nama kategori baru
                  </label>
                  <input
                    id="m-cat"
                    type="text"
                    required
                    minLength={2}
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    placeholder="Contoh: Desain Grafis"
                    className="min-h-10 flex-1 rounded-lg border border-line-strong bg-canvas px-3 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="min-h-10 rounded-lg bg-brand px-4 text-xs font-semibold text-white"
                  >
                    Tambah
                  </button>
                </div>
                <ul className="divide-y divide-line text-xs">
                  {categories.map((c) => (
                    <li key={c.id} className="flex items-center justify-between py-2">
                      <span className="font-medium text-ink">{String(c.nama || c.id)}</span>
                      <button
                        type="button"
                        onClick={() =>
                          void runAdminAction(async () => {
                            const res = await apiRequest(`/admin/categories/${c.id}`, { method: 'DELETE' })
                            return res.message || 'Kategori dinonaktifkan.'
                          })
                        }
                        className="text-err-text hover:underline"
                      >
                        Nonaktifkan
                      </button>
                    </li>
                  ))}
                </ul>
              </form>

              <form onSubmit={createForbiddenRule} className="rounded-lg border border-line bg-surface p-5 space-y-3">
                <h2 className="text-base font-bold text-ink">Kata kunci layanan terlarang ({forbiddenRules.length})</h2>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    minLength={3}
                    value={forbCat}
                    onChange={(e) => setForbCat(e.target.value)}
                    placeholder="Kategori (mis. Akademik)"
                    aria-label="Kategori aturan terlarang"
                    className="min-h-10 rounded-lg border border-line-strong bg-canvas px-3 text-xs"
                  />
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={forbKeywords}
                    onChange={(e) => setForbKeywords(e.target.value)}
                    placeholder="Kata kunci (mis. joki skripsi, joki ujian)"
                    aria-label="Kata kunci terlarang"
                    className="min-h-10 rounded-lg border border-line-strong bg-canvas px-3 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-10 rounded-lg bg-brand px-4 text-xs font-semibold text-white"
                >
                  Tambah aturan blokir
                </button>
              </form>

              <form onSubmit={createZone} className="rounded-lg border border-line bg-surface p-5 space-y-3">
                <h2 className="text-base font-bold text-ink">Zona layanan kampus ({zones.length})</h2>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={zoneName}
                  onChange={(e) => setZoneName(e.target.value)}
                  placeholder="Nama zona (mis. Kampus Utama)"
                  aria-label="Nama zona"
                  className="min-h-10 w-full rounded-lg border border-line-strong bg-canvas px-3 text-xs"
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="number"
                    step="any"
                    required
                    value={zoneLat}
                    onChange={(e) => setZoneLat(e.target.value)}
                    placeholder="Latitude"
                    aria-label="Latitude zona"
                    className="min-h-10 rounded-lg border border-line-strong bg-canvas px-2.5 text-xs"
                  />
                  <input
                    type="number"
                    step="any"
                    required
                    value={zoneLng}
                    onChange={(e) => setZoneLng(e.target.value)}
                    placeholder="Longitude"
                    aria-label="Longitude zona"
                    className="min-h-10 rounded-lg border border-line-strong bg-canvas px-2.5 text-xs"
                  />
                  <input
                    type="number"
                    min={100}
                    max={50000}
                    required
                    value={zoneRadius}
                    onChange={(e) => setZoneRadius(e.target.value)}
                    placeholder="Radius (m)"
                    aria-label="Radius meter"
                    className="min-h-10 rounded-lg border border-line-strong bg-canvas px-2.5 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-10 rounded-lg bg-brand px-4 text-xs font-semibold text-white"
                >
                  Buat zona layanan
                </button>
              </form>

              <form onSubmit={createMeetingPoint} className="rounded-lg border border-line bg-surface p-5 space-y-3">
                <h2 className="text-base font-bold text-ink">Tambah titik temu resmi</h2>
                <select
                  required
                  value={mpZoneId}
                  onChange={(e) => setMpZoneId(e.target.value)}
                  aria-label="Pilih zona titik temu"
                  className="min-h-10 w-full rounded-lg border border-line-strong bg-canvas px-3 text-xs"
                >
                  <option value="">Pilih zona</option>
                  {zones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {String(z.nama || z.id)}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={mpName}
                  onChange={(e) => setMpName(e.target.value)}
                  placeholder="Nama titik temu (mis. Lobi Perpustakaan Pusat)"
                  aria-label="Nama titik temu"
                  className="min-h-10 w-full rounded-lg border border-line-strong bg-canvas px-3 text-xs"
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={mpAddress}
                    onChange={(e) => setMpAddress(e.target.value)}
                    placeholder="Alamat singkat"
                    aria-label="Alamat titik temu"
                    className="min-h-10 rounded-lg border border-line-strong bg-canvas px-2.5 text-xs"
                  />
                  <input
                    type="number"
                    step="any"
                    required
                    value={mpLat}
                    onChange={(e) => setMpLat(e.target.value)}
                    aria-label="Latitude titik temu"
                    className="min-h-10 rounded-lg border border-line-strong bg-canvas px-2.5 text-xs"
                  />
                  <input
                    type="number"
                    step="any"
                    required
                    value={mpLng}
                    onChange={(e) => setMpLng(e.target.value)}
                    aria-label="Longitude titik temu"
                    className="min-h-10 rounded-lg border border-line-strong bg-canvas px-2.5 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy || zones.length === 0}
                  className="min-h-10 rounded-lg bg-brand px-4 text-xs font-semibold text-white disabled:opacity-50"
                >
                  Tambah titik temu
                </button>
              </form>

              <form onSubmit={createVoucher} className="rounded-lg border border-line bg-surface p-5 space-y-3">
                <h2 className="text-base font-bold text-ink">Voucher promo ({vouchers.length})</h2>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    required
                    minLength={3}
                    value={voucherCode}
                    onChange={(e) => setVoucherCode(e.target.value)}
                    placeholder="KODEPROMO"
                    aria-label="Kode voucher"
                    className="min-h-10 rounded-lg border border-line-strong bg-canvas px-2.5 font-mono text-xs uppercase"
                  />
                  <select
                    value={voucherType}
                    onChange={(e) => setVoucherType(e.target.value as 'nominal' | 'persen')}
                    aria-label="Tipe voucher"
                    className="min-h-10 rounded-lg border border-line-strong bg-canvas px-2 text-xs"
                  >
                    <option value="nominal">Nominal (Rp)</option>
                    <option value="persen">Persen (%)</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    required
                    value={voucherVal}
                    onChange={(e) => setVoucherVal(e.target.value)}
                    aria-label="Nilai potongan"
                    className="min-h-10 rounded-lg border border-line-strong bg-canvas px-2.5 text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    required
                    value={voucherFrom}
                    onChange={(e) => setVoucherFrom(e.target.value)}
                    aria-label="Berlaku dari"
                    className="min-h-10 rounded-lg border border-line-strong bg-canvas px-2.5 text-xs"
                  />
                  <input
                    type="date"
                    required
                    value={voucherUntil}
                    onChange={(e) => setVoucherUntil(e.target.value)}
                    aria-label="Berlaku sampai"
                    className="min-h-10 rounded-lg border border-line-strong bg-canvas px-2.5 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-10 rounded-lg bg-brand px-4 text-xs font-semibold text-white"
                >
                  Buat voucher
                </button>
              </form>

              <form onSubmit={publishNewTerms} className="rounded-lg border border-line bg-surface p-5 space-y-3">
                <h2 className="text-base font-bold text-ink">Terbitkan versi S&K baru ({termsList.length} versi)</h2>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    value={termsNum}
                    onChange={(e) => setTermsNum(e.target.value)}
                    placeholder="Nomor versi (mis. 1.0)"
                    aria-label="Nomor versi S&K"
                    className="min-h-10 rounded-lg border border-line-strong bg-canvas px-3 text-xs"
                  />
                  <input
                    type="text"
                    required
                    minLength={10}
                    value={termsSummary}
                    onChange={(e) => setTermsSummary(e.target.value)}
                    placeholder="Ringkasan perubahan (min. 10 karakter)"
                    aria-label="Ringkasan perubahan S&K"
                    className="min-h-10 rounded-lg border border-line-strong bg-canvas px-3 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="terms-effective-date" className="mb-1 block text-xs font-semibold text-ink">
                    Tanggal efektif (WIB)
                  </label>
                  <input
                    id="terms-effective-date"
                    type="date"
                    required
                    min={getFutureDateString(7)}
                    value={termsEffectiveDate}
                    onChange={(e) => setTermsEffectiveDate(e.target.value)}
                    className="min-h-10 w-full rounded-lg border border-line-strong bg-canvas px-3 text-xs"
                  />
                  <p className="mt-1 text-[11px] text-ink-2">Minimal 7 hari setelah penerbitan.</p>
                </div>
                <textarea
                  rows={3}
                  required
                  minLength={50}
                  value={termsBody}
                  onChange={(e) => setTermsBody(e.target.value)}
                  placeholder="Isi naskah Syarat dan Ketentuan dalam format markdown (minimal 50 karakter)"
                  aria-label="Isi markdown S&K"
                  className="w-full rounded-lg border border-line-strong bg-canvas p-2.5 text-xs"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-10 rounded-lg bg-brand px-4 text-xs font-semibold text-white"
                >
                  Terbitkan S&K baru
                </button>
              </form>

              <form onSubmit={broadcastAnnouncement} className="lg:col-span-2 rounded-lg border border-line bg-surface p-5 space-y-3">
                <h2 className="text-base font-bold text-ink">Kirim pengumuman platform</h2>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    required
                    minLength={3}
                    value={annTitle}
                    onChange={(e) => setAnnTitle(e.target.value)}
                    placeholder="Judul pengumuman"
                    aria-label="Judul pengumuman"
                    className="min-h-10 rounded-lg border border-line-strong bg-canvas px-3 text-xs sm:col-span-2"
                  />
                  <select
                    value={annSegment}
                    onChange={(e) =>
                      setAnnSegment(e.target.value as 'semua' | 'penyedia' | 'pemesan' | 'pesanan_aktif')
                    }
                    aria-label="Segmen penerima pengumuman"
                    className="min-h-10 rounded-lg border border-line-strong bg-canvas px-3 text-xs"
                  >
                    <option value="semua">Semua pengguna</option>
                    <option value="penyedia">Hanya penyedia keahlian</option>
                    <option value="pemesan">Hanya pencari keahlian</option>
                    <option value="pesanan_aktif">Pengguna dengan pesanan aktif</option>
                  </select>
                </div>
                <textarea
                  rows={2}
                  required
                  minLength={10}
                  value={annBody}
                  onChange={(e) => setAnnBody(e.target.value)}
                  placeholder="Isi pengumuman (minimal 10 karakter)"
                  aria-label="Isi pengumuman"
                  className="w-full rounded-lg border border-line-strong bg-canvas p-2.5 text-xs"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-10 rounded-lg bg-brand px-4 text-xs font-semibold text-white"
                >
                  Kirim pengumuman
                </button>
              </form>
            </div>
          )}

          {/* TAB 6: AI CS CONSOLE */}
          {tab === 'ai' && (
            <div className="space-y-6">
              {aiMetrics && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {Object.entries(aiMetrics)
                    .slice(0, 4)
                    .map(([k, v]) => (
                      <div key={k} className="rounded-lg border border-line bg-surface p-4 space-y-1">
                        <p className="text-xs text-ink-2 capitalize">{k.replaceAll('_', ' ')}</p>
                        <p className="font-mono text-base font-bold text-ink">{String(v ?? '-')}</p>
                      </div>
                    ))}
                </div>
              )}

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <section className="rounded-lg border border-line bg-surface p-5 space-y-3">
                  <h2 className="text-base font-bold text-ink">Tiket eskalasi AI ke Admin ({aiEscalations.length})</h2>
                  {aiEscalations.length === 0 ? (
                    <p className="text-sm text-ink-2">Belum ada tiket eskalasi dari Asisten AI.</p>
                  ) : (
                    <ul className="divide-y divide-line">
                      {aiEscalations.map((es) => (
                        <li key={es.id} className="py-3 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-semibold text-ink">
                              #{es.id} · {String(es.kategori || es.kategori_masalah || 'Umum')}
                            </span>
                            <StatusTag label={String(es.status || 'BARU')} tone={orderStatusTone(String(es.status))} />
                          </div>
                          <p className="text-xs text-ink-2">{String(es.ringkasan || es.catatan || '-')}</p>
                          <div className="flex items-center gap-2">
                            <select
                              value={escStatusMap[es.id] || String(es.status || 'DIPROSES')}
                              onChange={(e) =>
                                setEscStatusMap((prev) => ({ ...prev, [es.id]: e.target.value }))
                              }
                              aria-label={`Status eskalasi ${es.id}`}
                              className="min-h-9 rounded-lg border border-line-strong bg-canvas px-2 text-xs"
                            >
                              <option value="BARU">BARU</option>
                              <option value="DIPROSES">DIPROSES</option>
                              <option value="MENUNGGU_PENGGUNA">MENUNGGU_PENGGUNA</option>
                              <option value="SELESAI">SELESAI</option>
                            </select>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void updateEscalationStatus(es.id)}
                              className="min-h-9 rounded-lg bg-brand px-3 text-xs font-semibold text-white"
                            >
                              Simpan status
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="rounded-lg border border-line bg-surface p-5 space-y-4">
                  <h2 className="text-base font-bold text-ink">Artikel Knowledge Base ({aiArticles.length})</h2>
                  <form onSubmit={createAiArticle} className="space-y-2.5 border-b border-line pb-4">
                    <input
                      type="text"
                      required
                      minLength={5}
                      value={artTitle}
                      onChange={(e) => setArtTitle(e.target.value)}
                      placeholder="Judul artikel panduan (min. 5 karakter)"
                      aria-label="Judul artikel KB"
                      className="min-h-10 w-full rounded-lg border border-line-strong bg-canvas px-3 text-xs"
                    />
                    <input
                      type="text"
                      required
                      value={artCat}
                      onChange={(e) => setArtCat(e.target.value)}
                      placeholder="Kategori (mis. pembayaran, pembatalan)"
                      aria-label="Kategori artikel KB"
                      className="min-h-10 w-full rounded-lg border border-line-strong bg-canvas px-3 text-xs"
                    />
                    <textarea
                      rows={2}
                      required
                      minLength={20}
                      value={artBody}
                      onChange={(e) => setArtBody(e.target.value)}
                      placeholder="Isi panduan resmi dalam markdown (min. 20 karakter)"
                      aria-label="Isi artikel KB"
                      className="w-full rounded-lg border border-line-strong bg-canvas p-2.5 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="min-h-10 rounded-lg bg-brand px-4 text-xs font-semibold text-white"
                    >
                      Simpan draf artikel
                    </button>
                  </form>

                  {aiArticles.length === 0 ? (
                    <p className="text-sm text-ink-2">Belum ada artikel knowledge base terdaftar.</p>
                  ) : (
                    <ul className="divide-y divide-line">
                      {aiArticles.map((art) => (
                        <li key={art.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                          <span className="font-medium text-ink">{String(art.judul || art.id)}</span>
                          <div className="flex items-center gap-2">
                            <StatusTag label={String(art.status || 'DRAF')} tone={orderStatusTone(String(art.status))} />
                            {String(art.status || '').toLowerCase() !== 'terbit' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void publishAiArticle(art.id)}
                                className="min-h-8 rounded-md bg-brand px-2.5 text-xs font-semibold text-white"
                              >
                                Terbitkan
                              </button>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}

                  <form onSubmit={blockAiTopic} className="space-y-2 border-t border-line pt-4">
                    <h3 className="text-xs font-bold text-ink">Topik diblokir / alihkan ke Admin ({aiTopics.length})</h3>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        required
                        minLength={2}
                        value={topicName}
                        onChange={(e) => setTopicName(e.target.value)}
                        placeholder="Topik (mis. sengketa berat)"
                        aria-label="Nama topik blokir"
                        className="min-h-10 rounded-lg border border-line-strong bg-canvas px-3 text-xs"
                      />
                      <input
                        type="text"
                        value={topicReason}
                        onChange={(e) => setTopicReason(e.target.value)}
                        placeholder="Alasan (opsional)"
                        aria-label="Alasan blokir topik"
                        className="min-h-10 rounded-lg border border-line-strong bg-canvas px-3 text-xs"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="min-h-9 rounded-lg border border-line-strong px-3.5 text-xs font-semibold text-ink hover:bg-subtle"
                    >
                      Blokir topik di AI
                    </button>
                  </form>
                </section>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
