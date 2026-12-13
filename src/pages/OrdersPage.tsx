import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AlertIcon, ChevronLeftIcon, SendIcon } from '../components/Icons'
import { orderStatusTone, StatusTag } from '../components/StatusTag'
import { EmptyState, ErrorState, LoadingState } from '../components/UiStates'
import { apiRequest, ApiError, formatDateWib, formatRupiah } from '../lib/api'
import { useAuth } from '../lib/auth-context'

interface OrderRow {
  id: string
  kode?: string
  status: string
  status_bayar?: string
  jadwal_mulai?: string
  total?: number
  catatan?: string
  jasa?: { id?: string; judul?: string } | null
  penyedia?: { nama?: string } | null
  user?: { nama?: string } | null
  titik_temu?: { nama?: string } | null
  status_logs?: Array<{ status_baru?: string; catatan?: string; created_at?: string }>
}

interface ChatMsg {
  id: string
  isi?: string
  pengirim_id?: string
  pengirim?: { nama?: string } | null
  ditandai_pelanggaran?: boolean
  created_at?: string
}

export function OrdersPage() {
  const { orderId } = useParams<{ orderId: string }>()
  if (orderId) return <OrderDetailView orderId={orderId} />
  return <OrderListView />
}

function OrderListView() {
  const { user } = useAuth()
  const [orders, setOrders] = useState<OrderRow[]>([])
  const [statusFilter, setStatusFilter] = useState('')
  const [peran, setPeran] = useState<'user' | 'jasa'>('user')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadOrders = useCallback(async () => {
    if (!user) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const res = await apiRequest<OrderRow[]>('/orders', {
        query: { peran, status: statusFilter || undefined, per_page: 20 },
      })
      setOrders(Array.isArray(res.data) ? res.data : [])
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memuat riwayat pesanan.')
    } finally {
      setLoading(false)
    }
  }, [user, peran, statusFilter])

  useEffect(() => {
    void loadOrders()
  }, [loadOrders])

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-ink">Pesanan saya</h1>
          <p className="text-sm text-ink-2">
            Pantau status pesanan, pembayaran escrow, kode titik temu 6 karakter, dan percakapan dalam pesanan.
          </p>
        </div>

        {user && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter peran pesanan"
              value={peran}
              onChange={(e) => setPeran(e.target.value as 'user' | 'jasa')}
              className="min-h-11 rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink"
            >
              <option value="user">Sebagai Pencari Jasa</option>
              <option value="jasa">Sebagai Penyedia Jasa</option>
            </select>
            <select
              aria-label="Filter status pesanan"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="min-h-11 rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink"
            >
              <option value="">Semua status</option>
              <option value="MENUNGGU_KONFIRMASI">Menunggu Konfirmasi</option>
              <option value="MENUNGGU_BAYAR">Menunggu Bayar</option>
              <option value="DIPROSES">Diproses</option>
              <option value="DIKERJAKAN">Dikerjakan</option>
              <option value="SELESAI">Selesai</option>
              <option value="DITUTUP">Ditutup</option>
              <option value="SENGKETA">Sengketa</option>
              <option value="DIBATALKAN">Dibatalkan</option>
            </select>
          </div>
        )}
      </div>

      {!user ? (
        <EmptyState
          title="Masuk untuk melihat pesananmu"
          description="Riwayat pesanan, pembayaran escrow, dan percakapan dengan penyedia hanya dapat diakses setelah masuk akun."
          action={
            <Link
              to="/auth"
              className="inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark"
            >
              Masuk atau daftar
            </Link>
          }
        />
      ) : loading ? (
        <LoadingState label="Memuat daftar pesanan dari GET /orders..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadOrders()} />
      ) : orders.length === 0 ? (
        <EmptyState
          title="Belum ada pesanan"
          description="Pesanan yang kamu buat dari katalog jasa atau penawaran yang diterima akan muncul di sini."
          action={
            <Link
              to="/"
              className="inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark"
            >
              Cari jasa di katalog
            </Link>
          }
        />
      ) : (
        <div className="divide-y divide-line rounded-lg border border-line bg-surface">
          {orders.map((ord) => (
            <div key={ord.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusTag label={ord.status} tone={orderStatusTone(ord.status)} />
                  {ord.kode && <span className="font-mono text-xs font-bold text-ink-2">Kode: {ord.kode}</span>}
                </div>
                <h2 className="text-base font-bold text-ink">
                  <Link to={`/pesanan/${ord.id}`} className="hover:text-brand hover:underline">
                    {ord.jasa?.judul || `Pesanan #${ord.id}`}
                  </Link>
                </h2>
                <p className="text-xs text-ink-2">
                  Jadwal: {formatDateWib(ord.jadwal_mulai)}
                  {ord.titik_temu?.nama ? ` · Titik temu: ${ord.titik_temu.nama}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-base font-bold text-ink">{formatRupiah(ord.total)}</span>
                <Link
                  to={`/pesanan/${ord.id}`}
                  className="inline-flex min-h-10 items-center rounded-lg border border-line-strong bg-canvas px-3.5 text-xs font-semibold text-ink hover:bg-subtle"
                >
                  Detail
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function OrderDetailView({ orderId }: { orderId: string }) {
  const { user } = useAuth()
  const [order, setOrder] = useState<OrderRow | null>(null)
  const [messages, setMessages] = useState<ChatMsg[]>([])
  const [msgText, setMsgText] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionMsg, setActionMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // Dispute form toggle
  const [showDispute, setShowDispute] = useState(false)
  const [disputeCategory, setDisputeCategory] = useState('hasil_tidak_sesuai')
  const [disputeReason, setDisputeReason] = useState('')

  const loadAll = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [ordRes, msgRes] = await Promise.all([
        apiRequest<OrderRow>(`/orders/${orderId}`),
        apiRequest<ChatMsg[]>(`/orders/${orderId}/messages`).catch(() => ({ data: [] as ChatMsg[] })),
      ])
      setOrder(ordRes.data)
      setMessages(Array.isArray(msgRes.data) ? msgRes.data : [])
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memuat detail pesanan.')
    } finally {
      setLoading(false)
    }
  }, [orderId])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  async function sendChat(e: React.FormEvent) {
    e.preventDefault()
    if (!msgText.trim()) return
    setBusy(true)
    setActionMsg(null)
    try {
      const fd = new FormData()
      fd.append('isi', msgText.trim())
      await apiRequest(`/orders/${orderId}/messages`, { method: 'POST', body: fd })
      setMsgText('')
      await loadAll()
    } catch (err) {
      setActionMsg(err instanceof ApiError ? err.message : 'Gagal mengirim pesan.')
    } finally {
      setBusy(false)
    }
  }

  async function confirmOrder() {
    setBusy(true)
    setActionMsg(null)
    try {
      await apiRequest(`/orders/${orderId}/confirm`, { method: 'POST' })
      setActionMsg('Pesanan dikonfirmasi selesai. Dana escrow dilepas ke penyedia.')
      await loadAll()
    } catch (err) {
      setActionMsg(err instanceof ApiError ? err.message : 'Gagal mengonfirmasi selesai.')
    } finally {
      setBusy(false)
    }
  }

  async function submitDispute(e: React.FormEvent) {
    e.preventDefault()
    if (!disputeReason.trim()) return
    setBusy(true)
    setActionMsg(null)
    try {
      const fd = new FormData()
      fd.append('alasan_kategori', disputeCategory)
      fd.append('kronologi', disputeReason.trim())
      await apiRequest(`/orders/${orderId}/disputes`, { method: 'POST', body: fd })
      setShowDispute(false)
      setDisputeReason('')
      setActionMsg('Sengketa diajukan. Dana escrow dibekukan sampai keputusan Admin.')
      await loadAll()
    } catch (err) {
      setActionMsg(err instanceof ApiError ? err.message : 'Gagal mengajukan sengketa.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10 space-y-6">
      <Link
        to="/pesanan"
        className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-ink-2 hover:text-ink"
      >
        <ChevronLeftIcon size={18} />
        Kembali ke daftar pesanan
      </Link>

      {loading ? (
        <LoadingState label="Memuat detail pesanan dan percakapan..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadAll()} />
      ) : order ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[360px_1fr]">
          {/* Left: Status, 6-Char Code & Actions */}
          <div className="space-y-4">
            <section className="rounded-lg border border-line bg-surface p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs text-ink-2">Pesanan #{order.id}</p>
                  <h1 className="text-lg font-bold text-ink">{order.jasa?.judul || 'Detail pesanan'}</h1>
                </div>
                <StatusTag label={order.status} tone={orderStatusTone(order.status)} />
              </div>

              <div className="space-y-1.5 border-y border-line py-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-ink-2">Total escrow</span>
                  <span className="font-bold text-ink">{formatRupiah(order.total)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-2">Jadwal</span>
                  <span className="text-ink">{formatDateWib(order.jadwal_mulai)}</span>
                </div>
                {order.titik_temu?.nama && (
                  <div className="flex justify-between">
                    <span className="text-ink-2">Titik temu</span>
                    <span className="text-ink">{order.titik_temu.nama}</span>
                  </div>
                )}
              </div>

              {order.kode && (
                <div className="rounded-lg bg-ink p-4 text-white space-y-1">
                  <p className="text-xs text-[#D6D3D1]">Kode titik temu 6 karakter</p>
                  <p className="font-mono text-2xl font-bold tracking-[0.25em]">{order.kode}</p>
                  <p className="text-xs text-[#D6D3D1]">
                    Tunjukkan kode ini kepada penyedia di titik temu untuk memulai pekerjaan.
                  </p>
                </div>
              )}

              {actionMsg && (
                <p role="status" className="rounded-lg bg-brand-soft px-3 py-2 text-xs font-medium text-brand">
                  {actionMsg}
                </p>
              )}

              <div className="space-y-2">
                {order.status === 'MENUNGGU_BAYAR' && (
                  <Link
                    to={`/pembayaran/${order.id}`}
                    className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark"
                  >
                    Lanjutkan ke pembayaran
                  </Link>
                )}
                {order.status === 'SELESAI' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void confirmOrder()}
                    className="min-h-11 w-full rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
                  >
                    Konfirmasi pekerjaan selesai
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowDispute((v) => !v)}
                  className="min-h-11 w-full rounded-lg border border-[#FECDD3] bg-surface px-4 text-sm font-semibold text-err-text hover:bg-err-bg"
                >
                  Ajukan sengketa (batas 3x24 jam)
                </button>
              </div>
            </section>

            {showDispute && (
              <form onSubmit={submitDispute} className="rounded-lg border border-[#FECDD3] bg-surface p-5 space-y-3">
                <h2 className="text-sm font-bold text-err-text">Formulir pengajuan sengketa</h2>
                <div>
                  <label htmlFor="disp-cat" className="mb-1 block text-xs font-semibold text-ink">
                    Kategori masalah
                  </label>
                  <select
                    id="disp-cat"
                    value={disputeCategory}
                    onChange={(e) => setDisputeCategory(e.target.value)}
                    className="min-h-10 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm"
                  >
                    <option value="hasil_tidak_sesuai">Hasil pekerjaan tidak sesuai</option>
                    <option value="penyedia_tidak_hadir">Penyedia tidak hadir di titik temu</option>
                    <option value="terlambat">Keterlambatan di luar kesepakatan</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="disp-reason" className="mb-1 block text-xs font-semibold text-ink">
                    Kronologi sengketa
                  </label>
                  <textarea
                    id="disp-reason"
                    rows={3}
                    required
                    value={disputeReason}
                    onChange={(e) => setDisputeReason(e.target.value)}
                    placeholder="Jelaskan kronologi agar Admin dapat meninjau bukti dan memutuskan refund"
                    className="w-full rounded-lg border border-line-strong bg-canvas p-3 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-11 w-full rounded-lg bg-err-text px-4 text-sm font-semibold text-white disabled:opacity-50"
                >
                  Kirim sengketa dan bekukan escrow
                </button>
              </form>
            )}
          </div>

          {/* Right: In-Order Chat with Anti-Bypass Warning */}
          <section className="flex flex-col rounded-lg border border-line bg-surface">
            <div className="border-b border-line px-5 py-4 space-y-2">
              <h2 className="text-base font-bold text-ink">Percakapan pesanan</h2>
              <div className="flex items-start gap-2 rounded-lg bg-err-bg px-3 py-2 text-xs text-err-text">
                <AlertIcon size={15} className="mt-0.5" />
                <span>
                  Dilarang mengirim nomor rekening, nomor telepon, atau mengajak pembayaran di luar Beresin. Transaksi luar platform tidak dilindungi escrow.
                </span>
              </div>
            </div>

            <div className="flex-1 space-y-3 p-5 min-h-[280px]">
              {messages.length === 0 ? (
                <p className="text-sm text-ink-2">
                  Belum ada pesan dalam pesanan ini. Gunakan kolom di bawah untuk koordinasi titik temu dan progres.
                </p>
              ) : (
                messages.map((m) => {
                  const isMine = user && m.pengirim_id === user.id
                  return (
                    <div
                      key={m.id}
                      className={`max-w-lg rounded-lg px-4 py-3 text-sm ${
                        isMine ? 'ml-auto bg-brand-soft text-ink' : 'border border-line bg-canvas text-ink'
                      }`}
                    >
                      <div className="mb-1 flex items-center justify-between gap-4 text-xs text-ink-2">
                        <span className="font-semibold text-ink">{m.pengirim?.nama || (isMine ? 'Kamu' : 'Lawan transaksi')}</span>
                        <span>{formatDateWib(m.created_at)}</span>
                      </div>
                      <p className="whitespace-pre-line">{m.isi}</p>
                      {m.ditandai_pelanggaran && (
                        <p className="mt-1.5 text-xs font-semibold text-err-text">
                          Peringatan: pesan ini terdeteksi mengandung pola transaksi luar platform.
                        </p>
                      )}
                    </div>
                  )
                })
              )}
            </div>

            <form onSubmit={sendChat} className="border-t border-line p-4">
              <label htmlFor="order-chat-input" className="sr-only">
                Tulis pesan pesanan
              </label>
              <div className="flex gap-2">
                <input
                  id="order-chat-input"
                  type="text"
                  value={msgText}
                  onChange={(e) => setMsgText(e.target.value)}
                  placeholder="Tulis pesan terkait pesanan ini..."
                  className="min-h-11 flex-1 rounded-lg border border-line-strong bg-canvas px-3.5 text-sm text-ink"
                />
                <button
                  type="submit"
                  disabled={busy || !msgText.trim()}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
                >
                  <SendIcon size={16} />
                  Kirim
                </button>
              </div>
            </form>
          </section>
        </div>
      ) : null}
    </div>
  )
}
