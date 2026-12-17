import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useFeedback } from '../components/FeedbackProvider'
import { FileIcon, RefreshIcon, SendIcon, ShieldCheckIcon } from '../components/Icons'
import { GoogleMapsBadgeLink } from '../components/GoogleMapsPicker'
import { OrderLifecycleStepper } from '../components/OrderStepper'
import { formatStatusLabel, orderStatusTone, StatusTag } from '../components/StatusTag'
import { EmptyState, ErrorState, LoadingState } from '../components/UiStates'
import { apiRequest, ApiError, formatDateWib, formatRupiah } from '../lib/api'
import { useAuth } from '../lib/auth-context'

interface RescheduleItem {
  id: string
  jadwal_baru: string
  alasan?: string
  status?: string
  pengaju_id?: string
}

interface ReviewSummary {
  id: string
  rating: number
  komentar?: string
  tags?: string[]
  balasan?: string
}

interface DisputeSummary {
  id: string
  status?: string
  alasan_kategori?: string
  kronologi?: string
}

interface OrderRecord {
  id: string
  nomor?: string
  status?: string
  jadwal_mulai?: string
  total_bayar?: number
  harga_jasa?: number
  biaya_admin?: number
  catatan?: string
  alamat?: string
  kode_pertemuan?: string
  pembeli_id?: string
  penyedia_id?: string
  jasa?: { id?: string; judul?: string } | null
  pembeli?: { id?: string; nama?: string } | null
  penyedia?: { id?: string; nama?: string; nama_tampilan?: string } | null
  titik_temu?: { nama?: string; alamat?: string } | null
  perubahan_jadwals?: RescheduleItem[]
  ulasan?: ReviewSummary | null
  sengketa?: DisputeSummary | null
}

interface ChatMessage {
  id: string | number
  isi?: string
  lampiran_url?: string | null
  created_at?: string
  pengirim_id?: string
  pengirim?: { id?: string; nama?: string } | null
}

const REVIEW_TAGS = ['Tepat waktu', 'Rapi', 'Ramah', 'Sesuai deskripsi', 'Responsif'] as const

const DISPUTE_REASONS = [
  { value: 'pekerjaan_tidak_sesuai', label: 'Hasil pekerjaan tidak sesuai kesepakatan' },
  { value: 'tidak_selesai', label: 'Pekerjaan tidak diselesaikan' },
  { value: 'keterlambatan', label: 'Keterlambatan di luar kesepakatan' },
  { value: 'komunikasi_buruk', label: 'Komunikasi bermasalah atau tidak responsif' },
  { value: 'lainnya', label: 'Alasan lainnya' },
] as const

const ORDER_STATUS_FILTERS = [
  '',
  'MENUNGGU_KONFIRMASI',
  'MENUNGGU_BAYAR',
  'DIPROSES',
  'DIKERJAKAN',
  'SELESAI',
  'DITUTUP',
  'SENGKETA',
  'DIBATALKAN',
] as const

export function OrdersPage() {
  const { orderId } = useParams<{ orderId?: string }>()
  const { user } = useAuth()
  const { confirm, toast } = useFeedback()

  const [roleView, setRoleView] = useState<'user' | 'penyedia'>(
    user?.role_aktif === 'jasa' ? 'penyedia' : 'user',
  )

  useEffect(() => {
    setRoleView(user?.role_aktif === 'jasa' ? 'penyedia' : 'user')
  }, [user?.role_aktif])
  const [statusFilter, setStatusFilter] = useState<string>('')
  const [orders, setOrders] = useState<OrderRecord[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(orderId || null)
  const [activeOrder, setActiveOrder] = useState<OrderRecord | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [receipt, setReceipt] = useState<Record<string, unknown> | null>(null)

  const [loadingList, setLoadingList] = useState(true)
  const [listError, setListError] = useState<string | null>(null)
  const [actionBusy, setActionBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [warningMsg, setWarningMsg] = useState<string | null>(null)

  // Chat state
  const [chatText, setChatText] = useState('')
  const [chatFile, setChatFile] = useState<File | null>(null)
  const [showReportChat, setShowReportChat] = useState(false)
  const [reportCat, setReportCat] = useState('transaksi_luar_platform')
  const [reportDesc, setReportDesc] = useState('')

  // Provider actions state
  const [showRejectBox, setShowRejectBox] = useState(false)
  const [rejectReason, setRejectReason] = useState('')
  const [finishPhoto, setFinishPhoto] = useState<File | null>(null)

  // Cancel & Reschedule state
  const [showCancelBox, setShowCancelBox] = useState(false)
  const [cancelReason, setCancelReason] = useState('')
  const [showRescheduleBox, setShowRescheduleBox] = useState(false)
  const [rescheduleDate, setRescheduleDate] = useState('')
  const [rescheduleTime, setRescheduleTime] = useState('14:00')
  const [rescheduleReason, setRescheduleReason] = useState('')

  // Dispute & Evidence state
  const [showDisputeBox, setShowDisputeBox] = useState(false)
  const [disputeCategory, setDisputeCategory] = useState<string>('pekerjaan_tidak_sesuai')
  const [disputeChronology, setDisputeChronology] = useState('')
  const [disputeFiles, setDisputeFiles] = useState<File[]>([])
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null)
  const [evidenceNote, setEvidenceNote] = useState('')

  // Review & Reply state
  const [reviewRating, setReviewRating] = useState<number>(5)
  const [reviewTags, setReviewTags] = useState<string[]>(['Tepat waktu'])
  const [reviewComment, setReviewComment] = useState('')
  const [reviewPhoto, setReviewPhoto] = useState<File | null>(null)
  const [replyText, setReplyText] = useState('')

  useEffect(() => {
    if (orderId) setSelectedId(orderId)
  }, [orderId])

  const loadOrders = useCallback(async () => {
    if (!user) {
      setLoadingList(false)
      return
    }
    setLoadingList(true)
    setListError(null)
    try {
      const res = await apiRequest<OrderRecord[]>('/orders', {
        query: {
          peran: roleView,
          status: statusFilter || undefined,
          per_page: 30,
        },
      })
      const rows = Array.isArray(res.data) ? res.data : []
      setOrders(rows)
      setSelectedId((prev) => {
        if (orderId) return orderId
        if (prev && rows.some((r) => r.id === prev)) return prev
        return rows[0]?.id || null
      })
    } catch (err) {
      setListError(err instanceof ApiError ? err.message : 'Gagal memuat daftar pesanan.')
    } finally {
      setLoadingList(false)
    }
  }, [user, roleView, statusFilter, orderId])

  useEffect(() => {
    void loadOrders()
  }, [loadOrders])

  const loadActiveDetail = useCallback(async () => {
    if (!user || !selectedId) {
      setActiveOrder(null)
      setMessages([])
      return
    }
    try {
      const [ordRes, msgRes] = await Promise.allSettled([
        apiRequest<OrderRecord>(`/orders/${selectedId}`),
        apiRequest<ChatMessage[]>(`/orders/${selectedId}/messages`),
      ])
      if (ordRes.status === 'fulfilled' && ordRes.value.data) {
        setActiveOrder(ordRes.value.data)
      }
      if (msgRes.status === 'fulfilled' && Array.isArray(msgRes.value.data)) {
        setMessages(msgRes.value.data)
      }
    } catch {
      // Keep prior view on silent refresh error
    }
  }, [user, selectedId])

  useEffect(() => {
    setReceipt(null)
    void loadActiveDetail()
  }, [loadActiveDetail])

  // Poll order status & in-app chat every 5 seconds while viewing an active order
  useEffect(() => {
    if (!user || !selectedId) return
    const timer = window.setInterval(() => {
      void loadActiveDetail()
    }, 5000)
    return () => window.clearInterval(timer)
  }, [user, selectedId, loadActiveDetail])

  const isProviderOnOrder = Boolean(
    user &&
      activeOrder &&
      (activeOrder.penyedia_id === user.id || activeOrder.penyedia?.id === user.id || roleView === 'penyedia'),
  )
  const isBuyerOnOrder = Boolean(
    user &&
      activeOrder &&
      (activeOrder.pembeli_id === user.id || activeOrder.pembeli?.id === user.id || !isProviderOnOrder),
  )

  const orderStatus = (activeOrder?.status || '').toUpperCase()

  async function runAction(fn: () => Promise<void>) {
    setActionBusy(true)
    setNotice(null)
    setWarningMsg(null)
    try {
      await fn()
      await Promise.all([loadActiveDetail(), loadOrders()])
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Tindakan gagal diproses.')
    } finally {
      setActionBusy(false)
    }
  }

  async function handleAcceptOrder() {
    if (!activeOrder) return
    await runAction(async () => {
      const res = await apiRequest(`/provider/orders/${activeOrder.id}/accept`, { method: 'POST' })
      setNotice(res.message || 'Pesanan diterima. Menunggu pembayaran dari pembeli.')
    })
  }

  async function handleRejectOrder(e: React.FormEvent) {
    e.preventDefault()
    if (!activeOrder || rejectReason.trim().length < 10) {
      setNotice('Alasan penolakan minimal 10 karakter.')
      return
    }
    await runAction(async () => {
      const res = await apiRequest(`/provider/orders/${activeOrder.id}/reject`, {
        method: 'POST',
        body: { alasan: rejectReason.trim() },
      })
      setRejectReason('')
      setShowRejectBox(false)
      setNotice(res.message || 'Pesanan ditolak dengan alasan tercatat.')
    })
  }

  async function handleStartOrder() {
    if (!activeOrder) return
    await runAction(async () => {
      const res = await apiRequest(`/provider/orders/${activeOrder.id}/start`, { method: 'POST' })
      setNotice(res.message || 'Status pekerjaan diperbarui menjadi sedang dikerjakan.')
    })
  }

  async function handleFinishOrder(e: React.FormEvent) {
    e.preventDefault()
    if (!activeOrder || !finishPhoto) {
      setNotice('Unggah foto bukti hasil pekerjaan terlebih dahulu (maks. 5 MB).')
      return
    }
    await runAction(async () => {
      const fd = new FormData()
      fd.append('foto', finishPhoto)
      const res = await apiRequest(`/provider/orders/${activeOrder.id}/finish`, {
        method: 'POST',
        body: fd,
      })
      setFinishPhoto(null)
      setNotice(res.message || 'Pekerjaan ditandai selesai. Menunggu konfirmasi pembeli.')
    })
  }

  async function handleConfirmOrder() {
    if (!activeOrder) return
    const ok = await confirm({
      title: 'Konfirmasi pekerjaan selesai?',
      description: 'Setelah dikonfirmasi selesai, dana escrow akan dilepaskan ke saldo penyedia dan pesanan tidak dapat dibatalkan.',
      confirmLabel: 'Ya, Selesai & Lepas Dana',
      cancelLabel: 'Periksa Lagi',
    })
    if (!ok) return
    await runAction(async () => {
      const res = await apiRequest(`/orders/${activeOrder.id}/confirm`, { method: 'POST' })
      const msg = res.message || 'Pesanan dikonfirmasi selesai dan dana escrow dilepas ke penyedia.'
      setNotice(msg)
      toast(msg, 'success')
    })
  }

  async function handleCancelOrder(e: React.FormEvent) {
    e.preventDefault()
    if (!activeOrder || cancelReason.trim().length < 10) {
      setNotice('Tuliskan alasan pembatalan minimal 10 karakter.')
      return
    }
    const ok = await confirm({
      title: 'Batalkan pesanan ini?',
      description: 'Pesanan akan dibatalkan sesuai ketentuan pengembalian dana escrow Beresin.',
      confirmLabel: 'Ya, Batalkan Pesanan',
      cancelLabel: 'Kembali',
      danger: true,
    })
    if (!ok) return
    await runAction(async () => {
      const res = await apiRequest(`/orders/${activeOrder.id}/cancel`, {
        method: 'POST',
        body: { alasan: cancelReason.trim() },
      })
      setCancelReason('')
      setShowCancelBox(false)
      const msg = res.message || 'Pesanan dibatalkan sesuai ketentuan pembatalan.'
      setNotice(msg)
      toast(msg, 'info')
    })
  }

  async function handleRequestReschedule(e: React.FormEvent) {
    e.preventDefault()
    if (!activeOrder || !rescheduleDate || rescheduleReason.trim().length < 10) {
      setNotice('Pilih tanggal baru dan isi alasan minimal 10 karakter.')
      return
    }
    await runAction(async () => {
      const res = await apiRequest(`/orders/${activeOrder.id}/reschedule`, {
        method: 'POST',
        body: {
          jadwal_baru: `${rescheduleDate} ${rescheduleTime}:00`,
          alasan: rescheduleReason.trim(),
        },
      })
      setRescheduleReason('')
      setShowRescheduleBox(false)
      setNotice(res.message || 'Pengajuan perubahan jadwal dikirim ke pihak lain.')
    })
  }

  async function handleDecideReschedule(perubahanId: string, decision: 'approve' | 'reject') {
    if (!activeOrder) return
    await runAction(async () => {
      const res = await apiRequest(`/orders/${activeOrder.id}/reschedule/${perubahanId}/${decision}`, {
        method: 'POST',
      })
      setNotice(res.message || 'Keputusan perubahan jadwal dicatat.')
    })
  }

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault()
    if (!activeOrder || (!chatText.trim() && !chatFile)) return
    setActionBusy(true)
    setWarningMsg(null)
    try {
      const fd = new FormData()
      if (chatText.trim()) fd.append('isi', chatText.trim())
      if (chatFile) fd.append('lampiran', chatFile)
      const res = await apiRequest<{ peringatan?: { bukti?: string } | null }>(
        `/orders/${activeOrder.id}/messages`,
        { method: 'POST', body: fd },
      )
      setChatText('')
      setChatFile(null)
      if (res.data?.peringatan?.bukti) {
        setWarningMsg(
          `Peringatan keamanan: ${res.data.peringatan.bukti} Seluruh transaksi wajib melalui payment gateway Beresin.`,
        )
      }
      await loadActiveDetail()
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Gagal mengirim pesan.')
    } finally {
      setActionBusy(false)
    }
  }

  async function handleReportConversation(e: React.FormEvent) {
    e.preventDefault()
    if (!activeOrder || reportDesc.trim().length < 20) {
      setNotice('Uraian laporan percakapan minimal 20 karakter.')
      return
    }
    await runAction(async () => {
      const res = await apiRequest(`/orders/${activeOrder.id}/conversation/report`, {
        method: 'POST',
        body: { kategori: reportCat, uraian: reportDesc.trim() },
      })
      setReportDesc('')
      setShowReportChat(false)
      setNotice(res.message || 'Laporan percakapan dikirim ke antrean Admin.')
    })
  }

  async function handleSubmitDispute(e: React.FormEvent) {
    e.preventDefault()
    if (!activeOrder || disputeChronology.trim().length < 20) {
      setNotice('Kronologi sengketa minimal 20 karakter.')
      return
    }
    await runAction(async () => {
      const fd = new FormData()
      fd.append('alasan_kategori', disputeCategory)
      fd.append('kronologi', disputeChronology.trim())
      disputeFiles.slice(0, 10).forEach((f) => fd.append('bukti[]', f))
      const res = await apiRequest(`/orders/${activeOrder.id}/disputes`, {
        method: 'POST',
        body: fd,
      })
      setDisputeChronology('')
      setDisputeFiles([])
      setShowDisputeBox(false)
      setNotice(res.message || 'Sengketa diajukan. Dana escrow dibekukan hingga keputusan Admin.')
    })
  }

  async function handleUploadEvidence(e: React.FormEvent) {
    e.preventDefault()
    if (!activeOrder?.sengketa?.id || !evidenceFile) {
      setNotice('Pilih file bukti tambahan terlebih dahulu (maks. 10 MB).')
      return
    }
    await runAction(async () => {
      const fd = new FormData()
      fd.append('bukti', evidenceFile)
      if (evidenceNote.trim()) fd.append('keterangan', evidenceNote.trim())
      const res = await apiRequest(`/disputes/${activeOrder.sengketa!.id}/evidence`, {
        method: 'POST',
        body: fd,
      })
      setEvidenceFile(null)
      setEvidenceNote('')
      setNotice(res.message || 'Bukti tambahan sengketa berhasil diunggah.')
    })
  }

  async function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault()
    if (!activeOrder) return
    await runAction(async () => {
      const fd = new FormData()
      fd.append('rating', String(reviewRating))
      if (reviewComment.trim()) fd.append('komentar', reviewComment.trim())
      reviewTags.forEach((t) => fd.append('tags[]', t))
      if (reviewPhoto) fd.append('foto', reviewPhoto)
      const res = await apiRequest(`/orders/${activeOrder.id}/review`, {
        method: 'POST',
        body: fd,
      })
      setReviewComment('')
      setReviewPhoto(null)
      setNotice(res.message || 'Ulasan berhasil dikirim. Terima kasih.')
    })
  }

  async function handleReplyReview(e: React.FormEvent) {
    e.preventDefault()
    if (!activeOrder?.ulasan?.id || replyText.trim().length < 2) return
    await runAction(async () => {
      const res = await apiRequest(`/provider/reviews/${activeOrder.ulasan!.id}/reply`, {
        method: 'POST',
        body: { balasan: replyText.trim() },
      })
      setReplyText('')
      setNotice(res.message || 'Balasan ulasan berhasil dikirim.')
    })
  }

  async function handleLoadReceipt() {
    if (!activeOrder) return
    setActionBusy(true)
    try {
      const res = await apiRequest<Record<string, unknown>>(`/orders/${activeOrder.id}/receipt`)
      setReceipt(res.data || (res as unknown as Record<string, unknown>))
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Bukti transaksi belum tersedia untuk pesanan ini.')
    } finally {
      setActionBusy(false)
    }
  }

  const canCancel = ['MENUNGGU_KONFIRMASI', 'MENUNGGU_BAYAR', 'DIPROSES'].includes(orderStatus)
  const canReschedule = ['DIPROSES', 'DIKERJAKAN'].includes(orderStatus)
  const canOpenDispute = ['DIPROSES', 'DIKERJAKAN', 'SELESAI'].includes(orderStatus) && !activeOrder?.sengketa

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-10 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-ink">Pesanan dan percakapan</h1>
          <p className="text-sm text-ink-2">
            Pantau status pesanan, konfirmasi pengerjaan, chat aman di dalam aplikasi, ubah jadwal, ulasan, serta mediasi sengketa.
          </p>
        </div>

        {user && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-line bg-subtle p-1" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={roleView === 'user'}
                onClick={() => setRoleView('user')}
                className={`min-h-9 rounded-md px-3 text-xs font-semibold ${
                  roleView === 'user' ? 'bg-surface text-ink' : 'text-ink-2 hover:text-ink'
                }`}
              >
                Sebagai Pembeli
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={roleView === 'penyedia'}
                onClick={() => setRoleView('penyedia')}
                className={`min-h-9 rounded-md px-3 text-xs font-semibold ${
                  roleView === 'penyedia' ? 'bg-surface text-ink' : 'text-ink-2 hover:text-ink'
                }`}
              >
                Sebagai Penyedia
              </button>
            </div>

            <label htmlFor="order-status-filter" className="sr-only">
              Filter status pesanan
            </label>
            <select
              id="order-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="min-h-11 rounded-lg border border-line-strong bg-surface px-3 text-xs font-semibold text-ink"
            >
              <option value="">Semua status</option>
              {ORDER_STATUS_FILTERS.filter(Boolean).map((st) => (
                <option key={st} value={st}>
                  {formatStatusLabel(st)}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {!user ? (
        <EmptyState
          title="Masuk untuk melihat pesananmu"
          description="Riwayat pesanan, chat dengan penyedia, pembayaran escrow, dan status sengketa tersedia setelah kamu masuk."
          action={
            <Link
              to="https://login.beresinser.my.id"
              className="inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark"
            >
              Masuk atau daftar akun
            </Link>
          }
        />
      ) : loadingList ? (
        <LoadingState label="Memuat daftar pesanan dari server..." />
      ) : listError ? (
        <ErrorState message={listError} onRetry={() => void loadOrders()} />
      ) : orders.length === 0 && !activeOrder ? (
        <EmptyState
          title={roleView === 'penyedia' ? 'Belum ada pesanan masuk' : 'Belum ada pesanan'}
          description={
            roleView === 'penyedia'
              ? 'Pesanan dari mahasiswa yang memilih keahlianmu akan muncul di sini dan diperbarui otomatis.'
              : 'Cari keahlian di katalog kampus atau buat permintaan keahlian untuk memulai transaksi escrow pertama.'
          }
          action={
            <Link
              to={roleView === 'penyedia' ? '/penyedia' : '/'}
              className="inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark"
            >
              {roleView === 'penyedia' ? 'Kelola etalase keahlian' : 'Jelajahi katalog keahlian'}
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[320px_1fr]">
          {/* Left rail: Orders list */}
          <aside aria-label="Daftar pesanan" className="space-y-2.5">
            <div className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-surface shadow-xs">
              {orders.map((ord) => {
                const isSelected = ord.id === selectedId
                return (
                  <button
                    key={ord.id}
                    type="button"
                    onClick={() => setSelectedId(ord.id)}
                    className={`w-full p-4 text-left transition-colors ${
                      isSelected ? 'bg-brand-soft/80' : 'hover:bg-subtle'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-ink-2">#{ord.nomor || ord.id.slice(0, 8)}</span>
                      <StatusTag label={ord.status || 'MENUNGGU'} tone={orderStatusTone(ord.status)} />
                    </div>
                    <p className="mt-1.5 text-sm font-bold text-ink line-clamp-1">
                      {ord.jasa?.judul || 'Pesanan keahlian'}
                    </p>
                    <p className="mt-1 text-xs text-ink-2">
                      {formatRupiah(ord.total_bayar ?? ord.harga_jasa)} · {formatDateWib(ord.jadwal_mulai)}
                    </p>
                  </button>
                )
              })}
            </div>
          </aside>

          {/* Right column: Active Order Detail, Actions, Chat, Reschedule, Review, Dispute */}
          <section aria-label="Detail pesanan" className="space-y-5">
            {notice && (
              <div role="status" className="rounded-lg bg-brand-soft px-4 py-3 text-sm font-medium text-brand">
                {notice}
              </div>
            )}
            {warningMsg && (
              <div role="alert" className="rounded-lg bg-wait-bg px-4 py-3 text-sm font-medium text-wait-text">
                {warningMsg}
              </div>
            )}

            {!activeOrder ? (
              <EmptyState
                title="Pilih pesanan di sebelah kiri"
                description="Detail transaksi, tindakan penyedia atau pembeli, serta ruang percakapan akan tampil di sini."
              />
            ) : (
              <>
                {/* Order Summary Card */}
                <div className="rounded-lg border border-line bg-surface p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs text-ink-2">
                          #{activeOrder.nomor || activeOrder.id}
                        </span>
                        <StatusTag
                          label={activeOrder.status || 'MENUNGGU'}
                          tone={orderStatusTone(activeOrder.status)}
                          showLiveDot={['DIPROSES', 'DIKERJAKAN'].includes(orderStatus)}
                        />
                      </div>
                      <h2 className="text-lg font-bold text-ink">
                        {activeOrder.jasa?.judul || 'Detail pesanan keahlian'}
                      </h2>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void loadActiveDetail()}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 text-xs font-semibold text-ink hover:bg-subtle"
                      >
                        <RefreshIcon size={14} />
                        Segarkan
                      </button>
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => void handleLoadReceipt()}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 text-xs font-semibold text-ink hover:bg-subtle"
                      >
                        <FileIcon size={14} />
                        Bukti transaksi
                      </button>
                    </div>
                  </div>

                  <OrderLifecycleStepper status={activeOrder.status} />

                  <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-xs text-ink-2">Jadwal pengerjaan</dt>
                      <dd className="font-semibold text-ink">{formatDateWib(activeOrder.jadwal_mulai)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-ink-2">Total pembayaran escrow</dt>
                      <dd className="font-bold text-brand">
                        {formatRupiah(activeOrder.total_bayar ?? activeOrder.harga_jasa)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-ink-2">Titik temu (Google Maps)</dt>
                      <dd className="mt-0.5 flex flex-wrap items-center gap-2 font-medium text-ink">
                        <span>{activeOrder.alamat || activeOrder.titik_temu?.nama || '-'}</span>
                        {(activeOrder.alamat || activeOrder.titik_temu?.nama) && (
                          <GoogleMapsBadgeLink
                            placeName={activeOrder.alamat || activeOrder.titik_temu?.nama || ''}
                            compact
                          />
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-ink-2">
                        {isProviderOnOrder ? 'Pembeli' : 'Penyedia keahlian'}
                      </dt>
                      <dd className="font-medium text-ink">
                        {isProviderOnOrder
                          ? activeOrder.pembeli?.nama || 'Pembeli'
                          : activeOrder.penyedia?.nama_tampilan || activeOrder.penyedia?.nama || 'Penyedia'}
                      </dd>
                    </div>
                  </dl>

                  {activeOrder.kode_pertemuan && (
                    <div className="rounded-lg border border-line bg-subtle px-4 py-3 flex items-center justify-between">
                      <span className="text-xs font-semibold text-ink-2">Kode pertemuan 6 karakter</span>
                      <span className="font-mono text-base font-bold tracking-widest text-ink">
                        {activeOrder.kode_pertemuan}
                      </span>
                    </div>
                  )}

                  {activeOrder.catatan && (
                    <p className="rounded-lg bg-canvas p-3 text-xs text-ink-2 border border-line">
                      Catatan pesanan: {activeOrder.catatan}
                    </p>
                  )}

                  {/* Receipt Preview (Human-readable card, zero raw JSON) */}
                  {receipt && (
                    <div className="rounded-2xl border border-brand/30 bg-brand-soft/70 p-4 space-y-2.5 text-xs text-ink">
                      <div className="flex items-center justify-between">
                        <p className="font-bold text-brand">Bukti transaksi resmi</p>
                        <button
                          type="button"
                          onClick={() => setReceipt(null)}
                          className="font-semibold text-brand hover:underline"
                        >
                          Tutup
                        </button>
                      </div>
                      <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {Object.entries(receipt).map(([k, v]) => (
                          <div key={k} className="rounded-xl bg-surface/90 px-3 py-2 border border-line/70">
                            <dt className="text-[11px] text-ink-2 capitalize">{k.replaceAll('_', ' ')}</dt>
                            <dd className="font-semibold text-ink">
                              {k.includes('total') || k.includes('nominal')
                                ? formatRupiah(Number(v))
                                : k.includes('status')
                                  ? formatStatusLabel(String(v))
                                  : k.includes('waktu')
                                    ? formatDateWib(String(v))
                                    : String(v ?? '-')}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  )}

                  {/* Role-based primary lifecycle actions */}
                  <div className="flex flex-wrap gap-2.5 border-t border-line pt-4">
                    {isBuyerOnOrder && orderStatus === 'MENUNGGU_BAYAR' && (
                      <Link
                        to={`/pembayaran/${activeOrder.id}`}
                        className="inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark"
                      >
                        Bayar via payment gateway
                      </Link>
                    )}

                    {isBuyerOnOrder && orderStatus === 'SELESAI' && (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => void handleConfirmOrder()}
                        className="min-h-11 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
                      >
                        Konfirmasi selesai & lepas dana
                      </button>
                    )}

                    {isProviderOnOrder && orderStatus === 'MENUNGGU_KONFIRMASI' && (
                      <>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => void handleAcceptOrder()}
                          className="min-h-11 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
                        >
                          Terima pesanan
                        </button>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => setShowRejectBox((v) => !v)}
                          className="min-h-11 rounded-lg border border-[#FECDD3] px-4 text-sm font-semibold text-err-text hover:bg-err-bg"
                        >
                          Tolak pesanan
                        </button>
                      </>
                    )}

                    {isProviderOnOrder && orderStatus === 'DIPROSES' && (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => void handleStartOrder()}
                        className="min-h-11 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
                      >
                        Mulai kerjakan sekarang
                      </button>
                    )}

                    {canReschedule && (
                      <button
                        type="button"
                        onClick={() => setShowRescheduleBox((v) => !v)}
                        className="min-h-11 rounded-lg border border-line-strong bg-surface px-4 text-xs font-semibold text-ink hover:bg-subtle"
                      >
                        Ajukan ubah jadwal
                      </button>
                    )}

                    {canCancel && (
                      <button
                        type="button"
                        onClick={() => setShowCancelBox((v) => !v)}
                        className="min-h-11 rounded-lg border border-[#FECDD3] px-4 text-xs font-semibold text-err-text hover:bg-err-bg"
                      >
                        Batalkan pesanan
                      </button>
                    )}

                    {canOpenDispute && (
                      <button
                        type="button"
                        onClick={() => setShowDisputeBox((v) => !v)}
                        className="min-h-11 rounded-lg border border-line-strong bg-surface px-4 text-xs font-semibold text-ink hover:bg-subtle"
                      >
                        Ajukan sengketa
                      </button>
                    )}
                  </div>

                  {/* Provider Reject Order Form */}
                  {showRejectBox && isProviderOnOrder && (
                    <form onSubmit={handleRejectOrder} className="rounded-lg border border-line bg-canvas p-4 space-y-3">
                      <label htmlFor="ord-reject-reason" className="block text-xs font-semibold text-ink">
                        Alasan penolakan pesanan (min. 10 karakter)
                      </label>
                      <textarea
                        id="ord-reject-reason"
                        rows={2}
                        required
                        minLength={10}
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        placeholder="Contoh: Jadwal bentrok dengan kelas praktikum"
                        className="w-full rounded-lg border border-line-strong bg-surface p-2.5 text-sm"
                      />
                      <button
                        type="submit"
                        disabled={actionBusy}
                        className="min-h-10 rounded-lg bg-err-text px-4 text-xs font-semibold text-white disabled:opacity-50"
                      >
                        Kirim penolakan
                      </button>
                    </form>
                  )}

                  {/* Provider Finish Order + Mandatory Proof Photo */}
                  {isProviderOnOrder && orderStatus === 'DIKERJAKAN' && (
                    <form onSubmit={handleFinishOrder} className="rounded-lg border border-brand bg-brand-soft p-4 space-y-3">
                      <p className="text-xs font-bold text-brand">Tandai pekerjaan selesai</p>
                      <div>
                        <label htmlFor="ord-finish-photo" className="mb-1 block text-xs font-semibold text-ink">
                          Unggah foto bukti hasil pekerjaan (wajib, maks. 5 MB)
                        </label>
                        <input
                          id="ord-finish-photo"
                          type="file"
                          accept="image/*"
                          required
                          onChange={(e) => setFinishPhoto(e.target.files?.[0] || null)}
                          className="block w-full rounded-lg border border-line-strong bg-surface p-2 text-xs"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={actionBusy || !finishPhoto}
                        className="min-h-10 rounded-lg bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
                      >
                        {actionBusy ? 'Mengunggah bukti...' : 'Kirim bukti & tandai selesai'}
                      </button>
                    </form>
                  )}

                  {/* Cancel Order Form */}
                  {showCancelBox && canCancel && (
                    <form onSubmit={handleCancelOrder} className="rounded-lg border border-[#FECDD3] bg-canvas p-4 space-y-3">
                      <p className="text-xs text-ink-2">
                        Ketentuan pembatalan: pembatalan lebih dari 24 jam sebelum jadwal mendapat pengembalian dana 100%, kurang dari 24 jam mendapat pengembalian 50%.
                      </p>
                      <div>
                        <label htmlFor="ord-cancel-reason" className="mb-1 block text-xs font-semibold text-ink">
                          Alasan pembatalan (min. 10 karakter)
                        </label>
                        <textarea
                          id="ord-cancel-reason"
                          rows={2}
                          required
                          minLength={10}
                          value={cancelReason}
                          onChange={(e) => setCancelReason(e.target.value)}
                          className="w-full rounded-lg border border-line-strong bg-surface p-2.5 text-sm"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={actionBusy}
                        className="min-h-10 rounded-lg bg-err-text px-4 text-xs font-semibold text-white disabled:opacity-50"
                      >
                        Konfirmasi pembatalan
                      </button>
                    </form>
                  )}

                  {/* Reschedule Form */}
                  {showRescheduleBox && canReschedule && (
                    <form onSubmit={handleRequestReschedule} className="rounded-lg border border-line bg-canvas p-4 space-y-3">
                      <p className="text-xs font-bold text-ink">Ajukan perubahan jadwal</p>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="rs-date" className="mb-1 block text-xs font-semibold text-ink">
                            Tanggal baru
                          </label>
                          <input
                            id="rs-date"
                            type="date"
                            required
                            value={rescheduleDate}
                            onChange={(e) => setRescheduleDate(e.target.value)}
                            className="min-h-10 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm"
                          />
                        </div>
                        <div>
                          <label htmlFor="rs-time" className="mb-1 block text-xs font-semibold text-ink">
                            Jam baru (WIB)
                          </label>
                          <input
                            id="rs-time"
                            type="time"
                            required
                            value={rescheduleTime}
                            onChange={(e) => setRescheduleTime(e.target.value)}
                            className="min-h-10 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm"
                          />
                        </div>
                      </div>
                      <div>
                        <label htmlFor="rs-reason" className="mb-1 block text-xs font-semibold text-ink">
                          Alasan perubahan jadwal (min. 10 karakter)
                        </label>
                        <textarea
                          id="rs-reason"
                          rows={2}
                          required
                          minLength={10}
                          value={rescheduleReason}
                          onChange={(e) => setRescheduleReason(e.target.value)}
                          className="w-full rounded-lg border border-line-strong bg-surface p-2.5 text-sm"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={actionBusy}
                        className="min-h-10 rounded-lg bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
                      >
                        Kirim pengajuan jadwal baru
                      </button>
                    </form>
                  )}

                  {/* Pending Reschedule Requests */}
                  {activeOrder.perubahan_jadwals && activeOrder.perubahan_jadwals.length > 0 && (
                    <div className="space-y-2 border-t border-line pt-4">
                      <p className="text-xs font-bold text-ink">Riwayat pengajuan ubah jadwal</p>
                      {activeOrder.perubahan_jadwals.map((rs) => (
                        <div
                          key={rs.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-canvas p-3 text-xs"
                        >
                          <div className="space-y-0.5">
                            <p className="font-semibold text-ink">Usulan: {formatDateWib(rs.jadwal_baru)}</p>
                            {rs.alasan && <p className="text-ink-2">{rs.alasan}</p>}
                          </div>
                          <div className="flex items-center gap-2">
                            <StatusTag label={rs.status || 'MENUNGGU'} tone={orderStatusTone(rs.status)} />
                            {(rs.status || '').toUpperCase() === 'MENUNGGU' && rs.pengaju_id !== user.id && (
                              <>
                                <button
                                  type="button"
                                  disabled={actionBusy}
                                  onClick={() => void handleDecideReschedule(rs.id, 'approve')}
                                  className="min-h-9 rounded-md bg-brand px-3 font-semibold text-white"
                                >
                                  Setujui
                                </button>
                                <button
                                  type="button"
                                  disabled={actionBusy}
                                  onClick={() => void handleDecideReschedule(rs.id, 'reject')}
                                  className="min-h-9 rounded-md border border-[#FECDD3] px-3 font-semibold text-err-text"
                                >
                                  Tolak
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Dispute Submission Form */}
                  {showDisputeBox && canOpenDispute && (
                    <form onSubmit={handleSubmitDispute} className="rounded-lg border border-[#FECDD3] bg-canvas p-4 space-y-3">
                      <p className="text-xs font-bold text-err-text">
                        Ajukan sengketa (dana escrow dibekukan hingga keputusan Admin)
                      </p>
                      <div>
                        <label htmlFor="disp-cat" className="mb-1 block text-xs font-semibold text-ink">
                          Kategori masalah
                        </label>
                        <select
                          id="disp-cat"
                          value={disputeCategory}
                          onChange={(e) => setDisputeCategory(e.target.value)}
                          className="min-h-10 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm"
                        >
                          {DISPUTE_REASONS.map((r) => (
                            <option key={r.value} value={r.value}>
                              {r.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="disp-kron" className="mb-1 block text-xs font-semibold text-ink">
                          Kronologi lengkap (min. 20 karakter)
                        </label>
                        <textarea
                          id="disp-kron"
                          rows={3}
                          required
                          minLength={20}
                          value={disputeChronology}
                          onChange={(e) => setDisputeChronology(e.target.value)}
                          placeholder="Jelaskan kronologi kejadian dan bukti pendukung yang kamu miliki"
                          className="w-full rounded-lg border border-line-strong bg-surface p-2.5 text-sm"
                        />
                      </div>
                      <div>
                        <label htmlFor="disp-files" className="mb-1 block text-xs font-semibold text-ink">
                          Lampiran bukti (opsional, maks. 10 file, 10 MB/file)
                        </label>
                        <input
                          id="disp-files"
                          type="file"
                          multiple
                          onChange={(e) => setDisputeFiles(Array.from(e.target.files || []))}
                          className="block w-full rounded-lg border border-line-strong bg-surface p-2 text-xs"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={actionBusy}
                        className="min-h-10 rounded-lg bg-err-text px-4 text-xs font-semibold text-white disabled:opacity-50"
                      >
                        Kirim pengajuan sengketa
                      </button>
                    </form>
                  )}

                  {/* Active Dispute Evidence Upload */}
                  {activeOrder.sengketa && (
                    <form onSubmit={handleUploadEvidence} className="rounded-lg border border-[#FECDD3] bg-err-bg/40 p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-err-text">
                          Sengketa aktif #{activeOrder.sengketa.id}
                        </p>
                        <StatusTag
                          label={activeOrder.sengketa.status || 'DIAJUKAN'}
                          tone={orderStatusTone(activeOrder.sengketa.status)}
                        />
                      </div>
                      {activeOrder.sengketa.kronologi && (
                        <p className="text-xs text-ink-2">{activeOrder.sengketa.kronologi}</p>
                      )}
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div>
                          <label htmlFor="ev-file" className="mb-1 block text-xs font-semibold text-ink">
                            Unggah bukti tambahan (maks. 10 MB)
                          </label>
                          <input
                            id="ev-file"
                            type="file"
                            required
                            onChange={(e) => setEvidenceFile(e.target.files?.[0] || null)}
                            className="block w-full rounded-lg border border-line-strong bg-surface p-2 text-xs"
                          />
                        </div>
                        <div>
                          <label htmlFor="ev-note" className="mb-1 block text-xs font-semibold text-ink">
                            Keterangan bukti (opsional)
                          </label>
                          <input
                            id="ev-note"
                            type="text"
                            value={evidenceNote}
                            onChange={(e) => setEvidenceNote(e.target.value)}
                            placeholder="Contoh: Tangkapan layar hasil revisi"
                            className="min-h-10 w-full rounded-lg border border-line-strong bg-surface px-3 text-xs"
                          />
                        </div>
                      </div>
                      <button
                        type="submit"
                        disabled={actionBusy || !evidenceFile}
                        className="min-h-10 rounded-lg bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
                      >
                        Tambahkan bukti sengketa
                      </button>
                    </form>
                  )}
                </div>

                {/* Review Section (when DITUTUP) */}
                {orderStatus === 'DITUTUP' && (
                  <section className="rounded-lg border border-line bg-surface p-5 space-y-4">
                    <h3 className="text-base font-bold text-ink">Ulasan transaksi</h3>
                    {activeOrder.ulasan ? (
                      <div className="space-y-3">
                        <div className="rounded-lg bg-canvas p-4 border border-line space-y-1.5">
                          <p className="text-sm font-bold text-ink">Rating {activeOrder.ulasan.rating} / 5</p>
                          {activeOrder.ulasan.tags && activeOrder.ulasan.tags.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {activeOrder.ulasan.tags.map((t) => (
                                <StatusTag key={t} label={t} tone="ok" />
                              ))}
                            </div>
                          )}
                          {activeOrder.ulasan.komentar && (
                            <p className="text-sm text-ink-2">{activeOrder.ulasan.komentar}</p>
                          )}
                          {activeOrder.ulasan.balasan && (
                            <p className="border-l-2 border-brand pl-3 text-xs text-ink-2">
                              Balasan penyedia: {activeOrder.ulasan.balasan}
                            </p>
                          )}
                        </div>

                        {isProviderOnOrder && !activeOrder.ulasan.balasan && (
                          <form onSubmit={handleReplyReview} className="space-y-2">
                            <label htmlFor="rev-reply" className="block text-xs font-semibold text-ink">
                              Balas ulasan pembeli (1 kali balasan)
                            </label>
                            <textarea
                              id="rev-reply"
                              rows={2}
                              required
                              minLength={2}
                              value={replyText}
                              onChange={(e) => setReplyText(e.target.value)}
                              placeholder="Tulis ucapan terima kasih atau klarifikasi secara sopan"
                              className="w-full rounded-lg border border-line-strong bg-canvas p-2.5 text-sm"
                            />
                            <button
                              type="submit"
                              disabled={actionBusy}
                              className="min-h-10 rounded-lg bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
                            >
                              Kirim balasan ulasan
                            </button>
                          </form>
                        )}
                      </div>
                    ) : isBuyerOnOrder ? (
                      <form onSubmit={handleSubmitReview} className="space-y-4">
                        <div>
                          <span className="mb-1.5 block text-xs font-semibold text-ink">Pilih rating (1 sampai 5)</span>
                          <div className="flex flex-wrap gap-2">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <button
                                key={star}
                                type="button"
                                onClick={() => setReviewRating(star)}
                                className={`min-h-10 min-w-11 rounded-lg border px-3 text-sm font-bold ${
                                  reviewRating === star
                                    ? 'border-brand bg-brand text-white'
                                    : 'border-line-strong bg-canvas text-ink'
                                }`}
                              >
                                {star}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <span className="mb-1.5 block text-xs font-semibold text-ink">Label penilaian cepat</span>
                          <div className="flex flex-wrap gap-2">
                            {REVIEW_TAGS.map((tag) => {
                              const active = reviewTags.includes(tag)
                              return (
                                <button
                                  key={tag}
                                  type="button"
                                  onClick={() =>
                                    setReviewTags((prev) =>
                                      active ? prev.filter((x) => x !== tag) : [...prev, tag].slice(0, 5),
                                    )
                                  }
                                  className={`min-h-9 rounded-lg border px-3 text-xs font-semibold ${
                                    active
                                      ? 'border-brand bg-brand-soft text-brand'
                                      : 'border-line bg-canvas text-ink-2'
                                  }`}
                                >
                                  {tag}
                                </button>
                              )
                            })}
                          </div>
                        </div>

                        <div>
                          <label htmlFor="rev-comment" className="mb-1 block text-xs font-semibold text-ink">
                            Ulasan tertulis (opsional)
                          </label>
                          <textarea
                            id="rev-comment"
                            rows={3}
                            value={reviewComment}
                            onChange={(e) => setReviewComment(e.target.value)}
                            placeholder="Ceritakan pengalamanmu bekerja sama dengan penyedia"
                            className="w-full rounded-lg border border-line-strong bg-canvas p-3 text-sm"
                          />
                        </div>

                        <div>
                          <label htmlFor="rev-photo" className="mb-1 block text-xs font-semibold text-ink">
                            Foto hasil (opsional, maks. 5 MB)
                          </label>
                          <input
                            id="rev-photo"
                            type="file"
                            accept="image/*"
                            onChange={(e) => setReviewPhoto(e.target.files?.[0] || null)}
                            className="block w-full rounded-lg border border-line-strong bg-canvas p-2 text-xs"
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={actionBusy}
                          className="min-h-11 rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
                        >
                          {actionBusy ? 'Mengirim ulasan...' : 'Kirim ulasan'}
                        </button>
                      </form>
                    ) : (
                      <p className="text-sm text-ink-2">Menunggu ulasan dari pembeli.</p>
                    )}
                  </section>
                )}

                {/* In-app Chat Panel */}
                <section className="rounded-lg border border-line bg-surface p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                    <div>
                      <h3 className="text-base font-bold text-ink">Percakapan pesanan</h3>
                      <p className="text-xs text-ink-2">
                        Diperbarui otomatis setiap 5 detik. Hindari berbagi nomor rekening atau ajakan bayar di luar platform.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowReportChat((v) => !v)}
                      className="min-h-9 rounded-lg border border-line-strong px-3 text-xs font-semibold text-ink-2 hover:text-err-text"
                    >
                      Laporkan percakapan
                    </button>
                  </div>

                  {showReportChat && (
                    <form onSubmit={handleReportConversation} className="rounded-lg border border-line bg-canvas p-4 space-y-3">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label htmlFor="rep-cat" className="mb-1 block text-xs font-semibold text-ink">
                            Kategori laporan
                          </label>
                          <select
                            id="rep-cat"
                            value={reportCat}
                            onChange={(e) => setReportCat(e.target.value)}
                            className="min-h-10 w-full rounded-lg border border-line-strong bg-surface px-3 text-xs"
                          >
                            <option value="transaksi_luar_platform">Ajakan transaksi di luar platform</option>
                            <option value="pelecehan">Bahasa kasar atau pelecehan</option>
                            <option value="penipuan">Indikasi penipuan</option>
                            <option value="lainnya">Pelanggaran lainnya</option>
                          </select>
                        </div>
                        <div>
                          <label htmlFor="rep-desc" className="mb-1 block text-xs font-semibold text-ink">
                            Uraian (min. 20 karakter)
                          </label>
                          <input
                            id="rep-desc"
                            type="text"
                            required
                            minLength={20}
                            value={reportDesc}
                            onChange={(e) => setReportDesc(e.target.value)}
                            placeholder="Jelaskan kronologi pelanggaran di percakapan"
                            className="min-h-10 w-full rounded-lg border border-line-strong bg-surface px-3 text-xs"
                          />
                        </div>
                      </div>
                      <button
                        type="submit"
                        disabled={actionBusy}
                        className="min-h-9 rounded-lg bg-err-text px-4 text-xs font-semibold text-white"
                      >
                        Kirim laporan ke Admin
                      </button>
                    </form>
                  )}

                  <div className="max-h-80 overflow-y-auto space-y-3 rounded-lg bg-canvas p-4 border border-line">
                    {messages.length === 0 ? (
                      <p className="text-xs text-ink-2">
                        Belum ada pesan. Mulai percakapan untuk koordinasi lokasi titik temu dan detail pengerjaan.
                      </p>
                    ) : (
                      messages.map((m) => {
                        const mine = m.pengirim_id === user.id || m.pengirim?.id === user.id
                        return (
                          <div
                            key={String(m.id)}
                            className={`max-w-[85%] rounded-lg px-3.5 py-2.5 text-sm space-y-1.5 ${
                              mine
                                ? 'ml-auto bg-[#047857] text-white'
                                : 'mr-auto border border-line bg-surface text-ink'
                            }`}
                          >
                            <p className={`text-[11px] font-semibold ${mine ? 'text-white/80' : 'text-ink-2'}`}>
                              {m.pengirim?.nama || (mine ? 'Kamu' : 'Pihak terkait')} · {formatDateWib(m.created_at)}
                            </p>
                            {m.isi && <p className="whitespace-pre-line">{m.isi}</p>}
                            {m.lampiran_url && (
                              <a
                                href={m.lampiran_url}
                                target="_blank"
                                rel="noreferrer"
                                className={`inline-flex items-center gap-1.5 text-xs font-semibold underline ${
                                  mine ? 'text-mint' : 'text-brand'
                                }`}
                              >
                                <FileIcon size={14} />
                                Lihat lampiran
                              </a>
                            )}
                          </div>
                        )
                      })
                    )}
                  </div>

                  <form onSubmit={handleSendMessage} className="space-y-2.5">
                    <div className="flex items-start gap-2 rounded-lg bg-brand-soft px-3 py-2 text-xs text-brand">
                      <ShieldCheckIcon size={15} className="mt-0.5" />
                      <span>Percakapan disimpan sebagai bukti mediasi jika terjadi sengketa.</span>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <label htmlFor="chat-input" className="sr-only">
                        Tulis pesan
                      </label>
                      <input
                        id="chat-input"
                        type="text"
                        value={chatText}
                        onChange={(e) => setChatText(e.target.value)}
                        placeholder="Tulis pesan untuk koordinasi pesanan..."
                        className="min-h-11 flex-1 rounded-lg border border-line-strong bg-canvas px-3.5 text-sm text-ink"
                      />
                      <button
                        type="submit"
                        disabled={actionBusy || (!chatText.trim() && !chatFile)}
                        className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
                      >
                        <SendIcon size={16} />
                        Kirim
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label htmlFor="chat-file" className="text-xs font-medium text-ink-2">
                        Lampiran opsional (gambar/PDF, maks. 5 MB):
                      </label>
                      <input
                        id="chat-file"
                        type="file"
                        onChange={(e) => setChatFile(e.target.files?.[0] || null)}
                        className="text-xs text-ink-2"
                      />
                    </div>
                  </form>
                </section>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
