import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { apiRequest, formatDateWib } from '../lib/api'
import { useAuth } from '../lib/auth-context'
import { useFeedback } from './FeedbackProvider'
import { BellIcon, CloseIcon } from './Icons'

type NotifFilter = 'semua' | 'pesanan' | 'pengumuman' | 'peringatan'

interface RawNotification {
  id: string
  judul?: string
  isi?: string
  pesan?: string
  tipe?: string
  kategori?: string
  data?: Record<string, unknown> | null
  pesanan_id?: string | null
  dibaca_pada?: string | null
  created_at?: string
}

interface AnnouncementRecord {
  id: string
  judul?: string
  isi?: string
  created_at?: string
}

interface UnifiedNotif {
  id: string
  rawId: string
  source: 'notif' | 'announcement'
  category: 'pesanan' | 'pengumuman' | 'peringatan'
  badge: string
  title: string
  body: string
  read: boolean
  createdAt?: string
  targetPath: string
}

function classifyNotification(n: RawNotification): {
  category: 'pesanan' | 'pengumuman' | 'peringatan'
  badge: string
  targetPath: string
} {
  const hay = `${n.tipe || ''} ${n.kategori || ''} ${n.judul || ''} ${n.isi || n.pesan || ''}`.toLowerCase()
  const orderId =
    n.pesanan_id ||
    (n.data && typeof n.data.pesanan_id === 'string' ? n.data.pesanan_id : null) ||
    (n.data && typeof n.data.order_id === 'string' ? n.data.order_id : null)

  if (/(sanksi|peringatan|tolak|ditolak|sengketa|batal|pelanggaran|blokir|suspensi)/.test(hay)) {
    return {
      category: 'peringatan',
      badge: 'Peringatan',
      targetPath: orderId ? `/pesanan/${orderId}` : /sanksi|pelanggaran/.test(hay) ? '/profil' : '/pesanan',
    }
  }
  if (/(pengumuman|info|pemeliharaan|maintenance|sistem|s&k|ketentuan)/.test(hay)) {
    return {
      category: 'pengumuman',
      badge: 'Pengumuman',
      targetPath: '/ketentuan',
    }
  }
  if (/(verifikasi|ktm|saldo|pencairan|payout|rekening|penawaran)/.test(hay)) {
    return {
      category: 'pesanan',
      badge: 'Penyedia',
      targetPath: '/penyedia',
    }
  }
  return {
    category: 'pesanan',
    badge: /bayar|escrow|pembayaran|refund/.test(hay) ? 'Pembayaran' : 'Pesanan',
    targetPath: orderId ? `/pesanan/${orderId}` : '/pesanan',
  }
}

export function LiveNotificationBell({
  open,
  onToggle,
  onClose,
  authUrl,
  isExternalAuth,
}: {
  open: boolean
  onToggle: () => void
  onClose: () => void
  authUrl: string
  isExternalAuth: boolean
}) {
  const { user } = useAuth()
  const { toast } = useFeedback()
  const navigate = useNavigate()

  const [filter, setFilter] = useState<NotifFilter>('semua')
  const [unreadCount, setUnreadCount] = useState(0)
  const [items, setItems] = useState<UnifiedNotif[]>([])
  const [loading, setLoading] = useState(false)

  const seenIdsRef = useRef<Set<string>>(new Set())
  const initializedRef = useRef(false)
  const dismissedAnnRef = useRef<Set<string>>(new Set())

  const syncLive = useCallback(
    async (silent = true) => {
      if (!silent) setLoading(true)
      try {
        const requests: Array<Promise<unknown>> = [
          apiRequest<AnnouncementRecord[]>('/announcements').catch(() => ({ data: [] as AnnouncementRecord[] })),
        ]
        if (user) {
          requests.push(
            apiRequest<{ belum_dibaca?: number }>('/notifications/unread-count').catch(() => ({ data: {} })),
          )
          requests.push(
            apiRequest<RawNotification[]>('/notifications', { query: { per_page: 15 } }).catch(() => ({
              data: [] as RawNotification[],
            })),
          )
        }

        const results = await Promise.all(requests)
        const annRes = results[0] as { data?: AnnouncementRecord[] }
        const countRes = (results[1] as { data?: { belum_dibaca?: number } } | undefined) || {}
        const notifRes = (results[2] as { data?: RawNotification[] } | undefined) || {}

        const unified: UnifiedNotif[] = []

        if (user && Array.isArray(notifRes.data)) {
          for (const n of notifRes.data) {
            const cls = classifyNotification(n)
            unified.push({
              id: `notif-${n.id}`,
              rawId: n.id,
              source: 'notif',
              category: cls.category,
              badge: cls.badge,
              title: n.judul || 'Pemberitahuan',
              body: n.isi || n.pesan || '-',
              read: Boolean(n.dibaca_pada),
              createdAt: n.created_at,
              targetPath: cls.targetPath,
            })
          }
        }

        if (Array.isArray(annRes.data)) {
          for (const a of annRes.data) {
            unified.push({
              id: `ann-${a.id}`,
              rawId: a.id,
              source: 'announcement',
              category: 'pengumuman',
              badge: 'Pengumuman',
              title: a.judul || 'Pengumuman Beresin',
              body: a.isi || '-',
              read: dismissedAnnRef.current.has(a.id),
              createdAt: a.created_at,
              targetPath: '/ketentuan',
            })
          }
        }

        unified.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))

        // Trigger live floating toast for brand-new incoming notifications after initial load
        if (initializedRef.current) {
          for (const item of unified) {
            if (!seenIdsRef.current.has(item.id) && !item.read) {
              const tone =
                item.category === 'peringatan'
                  ? 'warning'
                  : item.category === 'pengumuman'
                    ? 'info'
                    : 'success'
              toast(`${item.badge}: ${item.title}`, tone)
              break
            }
          }
        }
        unified.forEach((u) => seenIdsRef.current.add(u.id))
        initializedRef.current = true

        setItems(unified)

        if (user && typeof countRes.data?.belum_dibaca === 'number') {
          setUnreadCount(countRes.data.belum_dibaca)
        } else if (user) {
          setUnreadCount(unified.filter((u) => u.source === 'notif' && !u.read).length)
        } else {
          setUnreadCount(unified.filter((u) => u.source === 'announcement' && !u.read).length)
        }
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [user, toast],
  )

  // Reset seen tracking when user changes
  useEffect(() => {
    seenIdsRef.current.clear()
    initializedRef.current = false
    void syncLive(true)
    const timer = window.setInterval(() => void syncLive(true), 60000)
    return () => window.clearInterval(timer)
  }, [syncLive])

  // Refresh immediately when popover opens
  useEffect(() => {
    if (open) void syncLive(false)
  }, [open, syncLive])

  async function markAllRead() {
    items.forEach((i) => {
      if (i.source === 'announcement') dismissedAnnRef.current.add(i.rawId)
    })
    setItems((prev) => prev.map((i) => ({ ...i, read: true })))
    setUnreadCount(0)
    if (user) {
      try {
        await apiRequest('/notifications/read-all', { method: 'POST' })
        toast('Semua notifikasi ditandai sudah dibaca.', 'info')
      } catch {
        // Ignore transient failure
      }
    }
  }

  async function handleOpenItem(item: UnifiedNotif) {
    if (!item.read) {
      setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, read: true } : x)))
      setUnreadCount((c) => Math.max(0, c - 1))
      if (item.source === 'announcement') {
        dismissedAnnRef.current.add(item.rawId)
      } else if (user) {
        void apiRequest(`/notifications/${item.rawId}/read`, { method: 'POST' }).catch(() => {})
      }
    }
    onClose()
    navigate(item.targetPath)
  }

  const visibleItems = filter === 'semua' ? items : items.filter((i) => i.category === filter)

  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-label="Notifikasi live"
        title="Notifikasi"
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-line-strong bg-surface/90 text-ink hover:border-brand/40 hover:bg-brand-soft/40 transition-colors active:scale-95"
      >
        <BellIcon size={18} />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold text-white shadow-xs">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="region"
          aria-label="Pusat notifikasi live"
          className="animate-beresin-pop absolute right-0 mt-2 flex w-[320px] sm:w-[390px] max-h-[75dvh] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl z-50"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-line bg-canvas px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-mint animate-pulse" aria-hidden="true" />
              <p className="text-sm font-bold text-ink">Notifikasi</p>
              <span className="text-[10px] font-medium text-ink-muted">Live</span>
            </div>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => void markAllRead()}
                  className="text-[11px] font-semibold text-brand hover:underline"
                >
                  Tandai dibaca
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup notifikasi"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-ink-muted hover:bg-subtle hover:text-ink"
              >
                <CloseIcon size={13} />
              </button>
            </div>
          </div>

          {/* Filter Tabs */}
          <div className="flex items-center gap-1 border-b border-line bg-surface px-3 py-2 text-[11px] font-semibold">
            {(
              [
                ['semua', 'Semua'],
                ['pesanan', 'Pesanan'],
                ['pengumuman', 'Pengumuman'],
                ['peringatan', 'Peringatan'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`min-h-7 rounded-full px-2.5 transition-colors ${
                  filter === key
                    ? 'bg-brand text-white'
                    : 'text-ink-2 hover:bg-subtle hover:text-ink'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto">
            {loading && items.length === 0 ? (
              <p className="p-4 text-xs text-ink-2">Memuat notifikasi terbaru...</p>
            ) : visibleItems.length === 0 ? (
              <div className="p-5 space-y-2.5 text-xs text-ink-2">
                <p className="font-semibold text-ink">Belum ada notifikasi di kategori ini</p>
                <p className="leading-relaxed">
                  Update pesanan, pembayaran escrow, pengumuman resmi, dan peringatan akan muncul otomatis secara live di sini.
                </p>
                {!user && (
                  isExternalAuth ? (
                    <a
                      href={authUrl}
                      onClick={onClose}
                      className="beresin-glossy-btn inline-flex min-h-9 items-center rounded-full px-4 font-semibold text-white"
                    >
                      Masuk untuk notifikasi pesanan
                    </a>
                  ) : (
                    <Link
                      to={authUrl}
                      onClick={onClose}
                      className="beresin-glossy-btn inline-flex min-h-9 items-center rounded-full px-4 font-semibold text-white"
                    >
                      Masuk untuk notifikasi pesanan
                    </Link>
                  )
                )}
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {visibleItems.map((n) => {
                  const badgeTone =
                    n.category === 'peringatan'
                      ? 'bg-err-bg text-err-text'
                      : n.category === 'pengumuman'
                        ? 'bg-wait-bg text-wait-text'
                        : 'bg-brand-soft text-brand'
                  return (
                    <li key={n.id}>
                      <button
                        type="button"
                        onClick={() => void handleOpenItem(n)}
                        className={`w-full px-4 py-3 text-left text-xs space-y-1 hover:bg-subtle/60 transition-colors ${
                          n.read ? '' : 'bg-brand-soft/35'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${badgeTone}`}>
                            {n.badge}
                          </span>
                          <span className="text-[10px] text-ink-muted">
                            {n.createdAt ? formatDateWib(n.createdAt) : 'Terbaru'}
                          </span>
                        </div>
                        <p className="font-bold text-ink">{n.title}</p>
                        <p className="text-ink-2 line-clamp-2 leading-relaxed">{n.body}</p>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          {/* Footer */}
          {user && (
            <div className="border-t border-line bg-canvas px-4 py-2.5 text-center">
              <Link
                to="/profil"
                onClick={onClose}
                className="text-xs font-semibold text-brand hover:underline"
              >
                Kelola semua notifikasi & preferensi
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
