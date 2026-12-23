import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { loadSavedAddresses, formatShortLocation } from '../lib/addresses'
import { apiRequest, ApiError, formatDateWib } from '../lib/api'
import { useAuth } from '../lib/auth-context'
import { useFeedback } from './FeedbackProvider'
import { AlertIcon, ChatIcon, ChevronLeftIcon, CloseIcon, PinIcon, SendIcon, ShieldCheckIcon } from './Icons'
import { formatStatusLabel, orderStatusTone, StatusTag } from './StatusTag'

interface ChatOrderSummary {
  id: string
  kode?: string
  status?: string
  jasa?: { judul?: string } | null
  pembeli?: { id?: string; nama?: string } | null
  penyedia?: { id?: string; nama?: string; nama_tampilan?: string } | null
  updated_at?: string
  created_at?: string
  dibuat_pada?: string
}

interface OrderChatMessage {
  id: string
  pengirim_id?: string
  pengirim?: { id?: string; nama?: string } | null
  isi?: string
  pesan?: string
  created_at?: string
  dibuat_pada?: string
}

const SENSITIVE_PATTERNS: Array<{ re: RegExp; reason: string }> = [
  {
    re: /(\+?62|0)8[1-9][0-9\s-]{6,12}/i,
    reason: 'Pesan terdeteksi memuat nomor telepon / WhatsApp.',
  },
  {
    re: /\b\d{10,20}\b/,
    reason: 'Pesan terdeteksi memuat deretan angka mirip nomor rekening.',
  },
  {
    re: /(transfer\s*langsung|tf\s*langsung|bayar\s*di\s*luar|wa\s*aja|whatsapp\s*aja|dana\s*langsung|gopay\s*langsung)/i,
    reason: 'Pesan terdeteksi mengarah ke transaksi di luar sistem escrow Beresin.',
  },
]

function detectChatRisk(text: string): string | null {
  for (const rule of SENSITIVE_PATTERNS) {
    if (rule.re.test(text)) return rule.reason
  }
  return null
}

export function QuickChatPopover({
  open,
  onToggle,
  onClose,
}: {
  open: boolean
  onToggle: () => void
  onClose: () => void
}) {
  const { user } = useAuth()
  const { confirm, toast } = useFeedback()
  const [orders, setOrders] = useState<ChatOrderSummary[]>([])
  const [loadingOrders, setLoadingOrders] = useState(false)
  const [selectedOrder, setSelectedOrder] = useState<ChatOrderSummary | null>(null)
  const [messages, setMessages] = useState<OrderChatMessage[]>([])
  const [loadingMsgs, setLoadingMsgs] = useState(false)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [locating, setLocating] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const sendLock = useRef(false)

  const loadOrders = useCallback(async () => {
    if (!user) return
    setLoadingOrders(true)
    try {
      const [asBuyer, asProvider] = await Promise.allSettled([
        apiRequest<ChatOrderSummary[]>('/orders', { query: { peran: 'user', per_page: 12 } }),
        apiRequest<ChatOrderSummary[]>('/orders', { query: { peran: 'penyedia', per_page: 12 } }),
      ])
      const map = new Map<string, ChatOrderSummary>()
      if (asBuyer.status === 'fulfilled' && Array.isArray(asBuyer.value.data)) {
        asBuyer.value.data.forEach((o) => map.set(o.id, o))
      }
      if (asProvider.status === 'fulfilled' && Array.isArray(asProvider.value.data)) {
        asProvider.value.data.forEach((o) => map.set(o.id, o))
      }
      const merged = Array.from(map.values()).sort((a, b) =>
        (b.dibuat_pada || b.updated_at || b.created_at || '').localeCompare(a.dibuat_pada || a.updated_at || a.created_at || ''),
      )
      setOrders(merged)
    } catch {
      // Keep prior state silently
    } finally {
      setLoadingOrders(false)
    }
  }, [user])

  const loadMessages = useCallback(async (orderId: string, silent = false) => {
    if (!silent) setLoadingMsgs(true)
    try {
      const res = await apiRequest<OrderChatMessage[]>(`/orders/${orderId}/messages`)
      if (Array.isArray(res.data)) {
        setMessages(res.data)
      }
    } catch {
      // Ignore transient poll failure
    } finally {
      if (!silent) setLoadingMsgs(false)
    }
  }, [])

  // Load order threads whenever popover opens
  useEffect(() => {
    if (open && user) {
      void loadOrders()
    }
  }, [open, user, loadOrders])

  // Real-time 3-second polling while an active thread is open
  useEffect(() => {
    if (!open || !user || !selectedOrder) return
    void loadMessages(selectedOrder.id, false)
    const timer = window.setInterval(() => {
      void loadMessages(selectedOrder.id, true)
    }, 3000)
    return () => window.clearInterval(timer)
  }, [open, user, selectedOrder, loadMessages])

  // Auto-scroll to latest message
  useEffect(() => {
    if (open && selectedOrder) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages.length, open, selectedOrder])

  const riskWarning = draft.trim() ? detectChatRisk(draft) : null

  function handleInsertLocation() {
    if (locating) return
    setSendError(null)
    const savedPrimary = loadSavedAddresses(user?.id).find((a) => a.is_utama) || loadSavedAddresses(user?.id)[0]

    if ('geolocation' in navigator) {
      setLocating(true)
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = Number(pos.coords.latitude.toFixed(6))
          const lng = Number(pos.coords.longitude.toFixed(6))
          const prefix = savedPrimary ? `${formatShortLocation(savedPrimary)} ` : ''
          setDraft(
            `Titik pertemuan: ${prefix}https://www.google.com/maps?q=${lat},${lng}`,
          )
          setLocating(false)
          toast('Titik lokasi siap dikirim di chat aman Beresin.', 'info')
        },
        () => {
          setLocating(false)
          if (savedPrimary) {
            setDraft(
              `Titik pertemuan: ${formatShortLocation(savedPrimary)} (https://www.google.com/maps?q=${savedPrimary.lat},${savedPrimary.lng})`,
            )
            toast('Menggunakan Alamat Utama tersimpan.', 'info')
          } else {
            setDraft('Titik pertemuan: [isi alamat manual / patokan lokasi pertemuan]')
            toast('GPS belum aktif. Ketik alamat pertemuan secara manual.', 'warning')
          }
        },
        { timeout: 6000 },
      )
    } else if (savedPrimary) {
      setDraft(
        `Titik pertemuan: ${formatShortLocation(savedPrimary)} (https://www.google.com/maps?q=${savedPrimary.lat},${savedPrimary.lng})`,
      )
    } else {
      setDraft('Titik pertemuan: [isi alamat manual / patokan lokasi pertemuan]')
    }
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault()
    if (!selectedOrder || sending || sendLock.current) return
    const text = draft.trim()
    if (!text) return
    if (text.length > 2000) {
      setSendError('Pesan maksimal 2.000 karakter.')
      return
    }

    const risk = detectChatRisk(text)
    if (risk) {
      const ok = await confirm({
        title: 'Peringatan Keamanan Chat',
        description: `${risk} Transaksi di luar sistem escrow Beresin tidak dilindungi garansi pengembalian dana. Tetap kirim pesan ini?`,
        confirmLabel: 'Tetap Kirim',
        cancelLabel: 'Edit Pesan',
        danger: true,
      })
      if (!ok) return
    }

    sendLock.current = true
    setSending(true)
    setSendError(null)
    try {
      await apiRequest(`/orders/${selectedOrder.id}/messages`, {
        method: 'POST',
        body: { isi: text },
      })
      setDraft('')
      await loadMessages(selectedOrder.id, true)
      toast('Pesan terkirim.', 'success')
    } catch (err) {
      setSendError(err instanceof ApiError ? err.message : 'Gagal mengirim pesan.')
    } finally {
      sendLock.current = false
      setSending(false)
    }
  }

  function getCounterpartyName(o: ChatOrderSummary): string {
    if (user && o.pembeli?.id === user.id) {
      return o.penyedia?.nama_tampilan || o.penyedia?.nama || 'Penyedia Keahlian'
    }
    if (user && o.penyedia?.id === user.id) {
      return o.pembeli?.nama || 'Pembeli'
    }
    return o.penyedia?.nama_tampilan || o.penyedia?.nama || o.pembeli?.nama || 'Lawan Bicara'
  }

  const activeCount = orders.filter(
    (o) => !['SELESAI', 'DIBATALKAN', 'KEDALUWARSA'].includes((o.status || '').toUpperCase()),
  ).length

  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-label="Chat pesanan dengan penyedia dan pembeli"
        title="Chat Pesanan"
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-line-strong bg-surface/90 text-ink hover:border-brand/40 hover:bg-brand-soft/40 transition-colors active:scale-95"
      >
        <ChatIcon size={18} />
        {user && activeCount > 0 && (
          <span className="absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold text-white">
            {activeCount > 99 ? '99+' : activeCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="region"
          aria-label="Chat cepat pesanan"
          className="animate-beresin-pop absolute right-0 mt-2 flex w-[320px] sm:w-[390px] max-h-[75dvh] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl z-50"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-line bg-canvas px-4 py-3">
            {selectedOrder ? (
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedOrder(null)
                    setMessages([])
                    setSendError(null)
                  }}
                  aria-label="Kembali ke daftar chat"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink hover:bg-subtle"
                >
                  <ChevronLeftIcon size={15} />
                </button>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-ink">{getCounterpartyName(selectedOrder)}</p>
                  <p className="truncate text-[11px] text-ink-2">
                    {selectedOrder.jasa?.judul || selectedOrder.kode || 'Pesanan aktif'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-mint animate-pulse" aria-hidden="true" />
                <p className="text-sm font-bold text-ink">Chat Pesanan</p>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup panel chat"
              className="inline-flex h-7 w-7 items-center justify-center rounded-full text-ink-muted hover:bg-subtle hover:text-ink"
            >
              <CloseIcon size={14} />
            </button>
          </div>

          {/* Permanent Security Strip */}
          <div className="flex items-center gap-2 border-b border-line bg-brand-soft/50 px-3.5 py-2 text-[11px] font-medium text-brand">
            <ShieldCheckIcon size={14} className="shrink-0" />
            <span>Chat dilindungi escrow Beresin. Hindari transfer di luar aplikasi.</span>
          </div>

          {/* Body */}
          {!user ? (
            <div className="p-5 space-y-3 text-xs text-ink-2">
              <p className="leading-relaxed">
                Masuk ke akunmu untuk membuka chat real-time dengan penyedia keahlian atau pembeli pada pesanan aktifmu.
              </p>
              <Link
                to="/auth"
                onClick={onClose}
                className="beresin-glossy-btn inline-flex min-h-9 items-center rounded-full px-4 font-semibold text-white"
              >
                Masuk sekarang
              </Link>
            </div>
          ) : !selectedOrder ? (
            <div className="flex-1 overflow-y-auto">
              {loadingOrders && orders.length === 0 ? (
                <p className="p-4 text-xs text-ink-2">Memuat daftar percakapan...</p>
              ) : orders.length === 0 ? (
                <div className="p-5 space-y-3 text-xs text-ink-2">
                  <p className="font-semibold text-ink">Belum ada percakapan pesanan</p>
                  <p className="leading-relaxed">
                    Chat langsung aktif otomatis begitu kamu memesan keahlian dari katalog atau menerima penawaran penyedia.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      to="/"
                      onClick={onClose}
                      className="inline-flex min-h-8 items-center rounded-full bg-brand px-3.5 font-semibold text-white"
                    >
                      Cari Keahlian
                    </Link>
                    <Link
                      to="/permintaan"
                      onClick={onClose}
                      className="inline-flex min-h-8 items-center rounded-full border border-line-strong bg-surface px-3.5 font-semibold text-ink hover:border-brand hover:text-brand"
                    >
                      Buat Permintaan
                    </Link>
                  </div>
                </div>
              ) : (
                <ul className="divide-y divide-line">
                  {orders.map((ord) => (
                    <li key={ord.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(ord)}
                        className="flex w-full items-start justify-between gap-2.5 px-4 py-3 text-left hover:bg-brand-soft/40 transition-colors"
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p className="truncate text-xs font-bold text-ink">{getCounterpartyName(ord)}</p>
                          <p className="truncate text-[11px] text-ink-2">
                            {ord.jasa?.judul || `Pesanan #${ord.kode || ord.id}`}
                          </p>
                          <p className="text-[10px] text-ink-muted">
                            {formatDateWib(ord.dibuat_pada || ord.updated_at || ord.created_at)}
                          </p>
                        </div>
                        <StatusTag label={formatStatusLabel(ord.status)} tone={orderStatusTone(ord.status)} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <>
              {/* Active Real-Time Thread */}
              <div className="flex-1 min-h-[220px] max-h-[320px] overflow-y-auto px-3.5 py-3 space-y-2.5 bg-canvas/50">
                {loadingMsgs && messages.length === 0 ? (
                  <p className="text-center text-xs text-ink-2 py-8">Memuat pesan...</p>
                ) : messages.length === 0 ? (
                  <p className="text-center text-xs text-ink-2 py-8">
                    Belum ada pesan. Mulailah menyapa dan konfirmasi detail pekerjaan di sini.
                  </p>
                ) : (
                  messages.map((m) => {
                    const isMine = Boolean(
                      user && (m.pengirim_id === user.id || m.pengirim?.id === user.id),
                    )
                    return (
                      <div key={m.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                        <div
                          className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed break-words ${
                            isMine
                              ? 'rounded-br-sm bg-[#047857] text-white'
                              : 'rounded-bl-sm border border-line bg-surface text-ink'
                          }`}
                        >
                          {!isMine && m.pengirim?.nama && (
                            <p className="mb-0.5 text-[10px] font-bold text-brand">{m.pengirim.nama}</p>
                          )}
                          <p className="whitespace-pre-wrap">{m.isi || m.pesan || ''}</p>
                        </div>
                        <span className="mt-0.5 text-[10px] text-ink-muted">
                          {formatDateWib(m.dibuat_pada || m.created_at)}
                        </span>
                      </div>
                    )
                  })
                )}
                <div ref={endRef} />
              </div>

              {/* Risk Warning & Input */}
              <form onSubmit={handleSend} className="border-t border-line bg-surface p-3 space-y-2">
                {riskWarning && (
                  <div className="flex items-start gap-1.5 rounded-lg bg-wait-bg px-2.5 py-1.5 text-[11px] font-medium text-wait-text">
                    <AlertIcon size={13} className="mt-0.5 shrink-0" />
                    <span>{riskWarning}</span>
                  </div>
                )}
                {sendError && (
                  <p role="alert" className="text-[11px] font-medium text-err-text">
                    {sendError}
                  </p>
                )}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={locating}
                    onClick={handleInsertLocation}
                    title="Bagikan titik lokasi pertemuan di chat (aman tanpa keluar aplikasi)"
                    aria-label="Bagikan titik lokasi pertemuan di chat"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line-strong bg-canvas text-brand hover:border-brand hover:bg-brand-soft/60 transition-colors disabled:opacity-50"
                  >
                    <PinIcon size={15} />
                  </button>
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Tulis pesan aman di dalam Beresin..."
                    aria-label="Tulis pesan untuk lawan bicara"
                    className="min-h-9 flex-1 rounded-xl border border-line-strong bg-canvas px-3 text-xs text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sending || !draft.trim()}
                    aria-label="Kirim pesan"
                    className="beresin-glossy-btn inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white disabled:opacity-50"
                  >
                    <SendIcon size={15} />
                  </button>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-ink-muted">Sinkron otomatis tiap 3 detik</span>
                  <Link
                    to={`/pesanan/${selectedOrder.id}`}
                    onClick={onClose}
                    className="font-semibold text-brand hover:underline"
                  >
                    Buka detail pesanan
                  </Link>
                </div>
              </form>
            </>
          )}

          {/* Footer link */}
          {user && !selectedOrder && (
            <div className="border-t border-line bg-canvas px-4 py-2.5 text-center">
              <Link
                to="/pesanan"
                onClick={onClose}
                className="text-xs font-semibold text-brand hover:underline"
              >
                Lihat semua pesanan & percakapan
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
