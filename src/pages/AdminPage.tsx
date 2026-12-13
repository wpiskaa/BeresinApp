import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { orderStatusTone, StatusTag } from '../components/StatusTag'
import { EmptyState, ErrorState, LoadingState } from '../components/UiStates'
import { apiRequest, ApiError, formatDateWib, formatRupiah } from '../lib/api'
import { useAuth } from '../lib/auth-context'

type AdminTab = 'verifikasi' | 'gateway' | 'sengketa' | 'ai'

interface AdminRecord {
  id: string
  [key: string]: unknown
}

export function AdminPage() {
  const { user } = useAuth()
  const [tab, setTab] = useState<AdminTab>('verifikasi')
  const [dashboard, setDashboard] = useState<Record<string, unknown> | null>(null)
  const [verifications, setVerifications] = useState<AdminRecord[]>([])
  const [transactions, setTransactions] = useState<AdminRecord[]>([])
  const [disputes, setDisputes] = useState<AdminRecord[]>([])
  const [aiArticles, setAiArticles] = useState<AdminRecord[]>([])
  const [aiEscalations, setAiEscalations] = useState<AdminRecord[]>([])
  const [aiMetrics, setAiMetrics] = useState<Record<string, unknown> | null>(null)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionMsg, setActionMsg] = useState<string | null>(null)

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

      const [vRes, tRes, dRes, aRes, eRes, mRes] = await Promise.allSettled([
        apiRequest<AdminRecord[]>('/admin/verifications'),
        apiRequest<AdminRecord[]>('/admin/transactions'),
        apiRequest<AdminRecord[]>('/admin/disputes'),
        apiRequest<AdminRecord[]>('/admin/ai/articles'),
        apiRequest<AdminRecord[]>('/admin/ai/escalations'),
        apiRequest<Record<string, unknown>>('/admin/ai/metrics'),
      ])
      if (vRes.status === 'fulfilled' && Array.isArray(vRes.value.data)) setVerifications(vRes.value.data)
      if (tRes.status === 'fulfilled' && Array.isArray(tRes.value.data)) setTransactions(tRes.value.data)
      if (dRes.status === 'fulfilled' && Array.isArray(dRes.value.data)) setDisputes(dRes.value.data)
      if (aRes.status === 'fulfilled' && Array.isArray(aRes.value.data)) setAiArticles(aRes.value.data)
      if (eRes.status === 'fulfilled' && Array.isArray(eRes.value.data)) setAiEscalations(eRes.value.data)
      if (mRes.status === 'fulfilled' && mRes.value.data) setAiMetrics(mRes.value.data)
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

  async function decideVerification(id: string, decision: 'approve' | 'reject') {
    setActionMsg(null)
    try {
      await apiRequest(`/admin/verifications/${id}/${decision}`, {
        method: 'POST',
        body: { catatan: decision === 'approve' ? 'Identitas KTM sesuai.' : 'Foto KTM belum terbaca jelas.' },
      })
      setActionMsg(`Pengajuan verifikasi #${id} berhasil diperbarui.`)
      await loadAdmin()
    } catch (err) {
      setActionMsg(err instanceof ApiError ? err.message : 'Gagal memproses verifikasi.')
    }
  }

  async function runReconciliation() {
    setActionMsg(null)
    try {
      const res = await apiRequest('/admin/reconciliation/run', { method: 'POST' })
      setActionMsg(res.message || 'Rekonsiliasi harian dijalankan.')
      await loadAdmin()
    } catch (err) {
      setActionMsg(err instanceof ApiError ? err.message : 'Gagal menjalankan rekonsiliasi.')
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-ink">Panel operasional Admin</h1>
          <p className="text-sm text-ink-2">
            Antrean verifikasi KTM, pemantauan payment gateway dan rekonsiliasi, mediasi sengketa, serta konsol AI CS. Optimal pada layar lebar minimal 1366 px.
          </p>
        </div>
        {user && !error && (
          <button
            type="button"
            onClick={() => void runReconciliation()}
            className="min-h-11 rounded-lg border border-line-strong bg-surface px-4 text-xs font-semibold text-ink hover:bg-subtle"
          >
            Jalankan rekonsiliasi harian
          </button>
        )}
      </div>

      {!user ? (
        <EmptyState
          title="Masuk dengan akun Admin"
          description="Seluruh endpoint /admin/* dilindungi otorisasi berbasis peran di backend."
          action={
            <Link
              to="/auth"
              className="inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark"
            >
              Masuk ke akun Admin
            </Link>
          }
        />
      ) : loading ? (
        <LoadingState label="Memuat data operasional dari GET /admin/dashboard..." />
      ) : error ? (
        <ErrorState title="Akses Admin terbatas" message={error} onRetry={() => void loadAdmin()} />
      ) : (
        <div className="space-y-6">
          {/* Live Dashboard Metrics Strip (strictly from GET /admin/dashboard, zero invented numbers) */}
          {dashboard && Object.keys(dashboard).length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {Object.entries(dashboard)
                .slice(0, 6)
                .map(([key, val]) => (
                  <div key={key} className="rounded-lg border border-line bg-surface p-4 space-y-1">
                    <p className="text-xs text-ink-2 capitalize">{key.replaceAll('_', ' ')}</p>
                    <p className="font-mono text-lg font-bold text-ink">
                      {typeof val === 'number' && key.includes('nilai')
                        ? formatRupiah(val)
                        : typeof val === 'object'
                          ? '-'
                          : String(val ?? '-')}
                    </p>
                  </div>
                ))}
            </div>
          )}

          {/* Decision-focused Admin Tabs */}
          <div className="flex flex-wrap gap-2 border-b border-line pb-3" role="tablist">
            {(
              [
                ['verifikasi', `Verifikasi KTM (${verifications.length})`],
                ['gateway', `Transaksi Gateway (${transactions.length})`],
                ['sengketa', `Sengketa & Refund (${disputes.length})`],
                ['ai', `Konsol AI CS (${aiEscalations.length} eskalasi)`],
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

          {actionMsg && (
            <div role="status" className="rounded-lg bg-brand-soft px-4 py-3 text-sm font-medium text-brand">
              {actionMsg}
            </div>
          )}

          {tab === 'verifikasi' && (
            verifications.length === 0 ? (
              <EmptyState
                title="Antrean verifikasi KTM kosong"
                description="Semua pengajuan verifikasi penyedia sudah ditinjau."
              />
            ) : (
              <div className="divide-y divide-line rounded-lg border border-line bg-surface">
                {verifications.map((v) => (
                  <div key={v.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
                    <div className="space-y-1">
                      <p className="text-sm font-bold text-ink">
                        Pengajuan #{v.id} · {String((v.user as Record<string, unknown> | undefined)?.nama || 'Penyedia')}
                      </p>
                      <StatusTag label={String(v.status || 'MENUNGGU')} tone={orderStatusTone(String(v.status))} />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => void decideVerification(v.id, 'approve')}
                        className="min-h-10 rounded-lg bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-dark"
                      >
                        Setujui
                      </button>
                      <button
                        type="button"
                        onClick={() => void decideVerification(v.id, 'reject')}
                        className="min-h-10 rounded-lg border border-[#FECDD3] px-4 text-xs font-semibold text-err-text hover:bg-err-bg"
                      >
                        Tolak
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )
          )}

          {tab === 'gateway' && (
            transactions.length === 0 ? (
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
            )
          )}

          {tab === 'sengketa' && (
            disputes.length === 0 ? (
              <EmptyState
                title="Tidak ada sengketa terbuka"
                description="Pengajuan sengketa yang membekukan escrow dari pembeli maupun penyedia akan muncul di antrean ini."
              />
            ) : (
              <div className="divide-y divide-line rounded-lg border border-line bg-surface">
                {disputes.map((d) => (
                  <div key={d.id} className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-bold text-ink">Sengketa #{d.id}</p>
                      <StatusTag label={String(d.status || 'TERBUKA')} tone={orderStatusTone(String(d.status))} />
                    </div>
                    <p className="text-sm text-ink-2">{String(d.alasan || d.kronologi || '-')}</p>
                  </div>
                ))}
              </div>
            )
          )}

          {tab === 'ai' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="rounded-lg border border-line bg-surface p-5 space-y-3">
                <h2 className="text-base font-bold text-ink">Tiket eskalasi AI ke Admin ({aiEscalations.length})</h2>
                {aiMetrics && (
                  <p className="text-xs text-ink-2">
                    Metrik AI dimuat langsung dari <code className="font-mono">GET /admin/ai/metrics</code>.
                  </p>
                )}
                {aiEscalations.length === 0 ? (
                  <p className="text-sm text-ink-2">Belum ada tiket eskalasi dari Asisten AI.</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {aiEscalations.map((es) => (
                      <li key={es.id} className="py-3 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-ink">
                            #{es.id} · {String(es.kategori_masalah || 'Umum')}
                          </span>
                          <StatusTag label={String(es.status || 'BARU')} tone={orderStatusTone(String(es.status))} />
                        </div>
                        <p className="text-xs text-ink-2">{String(es.ringkasan || '-')}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="rounded-lg border border-line bg-surface p-5 space-y-3">
                <h2 className="text-base font-bold text-ink">Artikel Knowledge Base ({aiArticles.length})</h2>
                <p className="text-xs text-ink-2">
                  Hanya artikel berstatus TERBIT yang dipakai oleh Asisten AI sebagai rujukan RAG.
                </p>
                {aiArticles.length === 0 ? (
                  <p className="text-sm text-ink-2">Belum ada artikel knowledge base terdaftar.</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {aiArticles.map((art) => (
                      <li key={art.id} className="flex items-center justify-between py-2.5 text-sm">
                        <span className="font-medium text-ink">{String(art.judul || art.id)}</span>
                        <StatusTag label={String(art.status || 'DRAF')} tone={orderStatusTone(String(art.status))} />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
