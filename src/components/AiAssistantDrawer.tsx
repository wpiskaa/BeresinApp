import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiRequest, ApiError } from '../lib/api'
import { useAuth } from '../lib/auth-context'
import { ChatIcon, ChevronLeftIcon, ChevronRightIcon, CloseIcon, SendIcon } from './Icons'

interface AiCitation {
  id?: string
  judul?: string
  url?: string
  slug?: string
}

interface AiChatMessage {
  id: string
  role: 'user' | 'assistant' | 'system'
  text: string
  citations?: AiCitation[]
  offerEscalation?: boolean
  feedback?: 'membantu' | 'tidak_membantu'
}

const QUICK_TOPICS = [
  { label: 'Cara pesan', prompt: 'Bagaimana cara memesan keahlian di Beresin?' },
  { label: 'Pembayaran', prompt: 'Metode pembayaran apa saja yang tersedia dan bagaimana sistem escrow bekerja?' },
  { label: 'Pesanan saya', prompt: 'Bagaimana cara melihat status pesanan saya?' },
  { label: 'Pengembalian dana', prompt: 'Bagaimana ketentuan pembatalan dan pengembalian dana?' },
]

export function AiAssistantDrawer({
  open,
  onToggle,
  onClose,
  orderId,
}: {
  open: boolean
  onToggle: () => void
  onClose: () => void
  orderId?: string
}) {
  const { user } = useAuth()
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [messages, setMessages] = useState<AiChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Halo. Saya Asisten Beresin berbasis AI. Saya membantu menjelaskan prosedur pemesanan, pembayaran escrow, verifikasi, dan ketentuan platform. Pilih topik cepat di bawah atau tulis pertanyaanmu.',
    },
  ])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const sendLock = useRef(false)
  const [escalating, setEscalating] = useState(false)
  const escalationLock = useRef(false)
  const [escalationCategory, setEscalationCategory] = useState('kendala_pesanan')
  const [escalationNote, setEscalationNote] = useState('')
  const [showEscalateForm, setShowEscalateForm] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [ticketInfo, setTicketInfo] = useState<string | null>(null)
  const [dockSide, setDockSide] = useState<'none' | 'left' | 'right'>(() => {
    try {
      const saved = localStorage.getItem('beresin_ai_dock_side')
      if (saved === 'left' || saved === 'right') return saved
    } catch {
      // Ignore storage error
    }
    return 'none'
  })
  const [bubblePos, setBubblePos] = useState<{ x: number; y: number }>(() => {
    if (typeof window === 'undefined') return { x: 20, y: 420 }
    try {
      const raw = localStorage.getItem('beresin_ai_pos')
      if (raw) {
        const parsed = JSON.parse(raw) as { x?: number; y?: number }
        if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
          return {
            x: Math.min(Math.max(12, parsed.x), Math.max(12, window.innerWidth - 76)),
            y: Math.min(Math.max(76, parsed.y), Math.max(76, window.innerHeight - 132)),
          }
        }
      }
    } catch {
      // Ignore storage error
    }
    return {
      x: Math.max(16, window.innerWidth - (window.innerWidth >= 640 ? 156 : 72)),
      y: Math.max(88, window.innerHeight - (window.innerWidth >= 1024 ? 84 : 136)),
    }
  })
  const [isDragging, setIsDragging] = useState(false)
  const [nearEdge, setNearEdge] = useState<'none' | 'left' | 'right'>('none')
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const bubbleRef = useRef<HTMLButtonElement>(null)
  const dragMetaRef = useRef<{
    pointerId: number
    startX: number
    startY: number
    originX: number
    originY: number
    moved: boolean
    width: number
    height: number
  } | null>(null)

  function updateDockSide(next: 'none' | 'left' | 'right') {
    setDockSide(next)
    try {
      localStorage.setItem('beresin_ai_dock_side', next)
    } catch {
      // Ignore storage error
    }
  }

  function saveBubblePos(pos: { x: number; y: number }) {
    try {
      localStorage.setItem('beresin_ai_pos', JSON.stringify(pos))
    } catch {
      // Ignore storage error
    }
  }

  // Keep bubble inside viewport on window resize or phone rotation
  useEffect(() => {
    const onResize = () => {
      setBubblePos((prev) => ({
        x: Math.min(Math.max(12, prev.x), Math.max(12, window.innerWidth - 76)),
        y: Math.min(Math.max(76, prev.y), Math.max(76, window.innerHeight - 132)),
      }))
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useEffect(() => {
    if (!open) return
    closeBtnRef.current?.focus()
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) {
    if (dockSide !== 'none') {
      const clampedY =
        typeof window !== 'undefined'
          ? Math.min(Math.max(80, bubblePos.y), Math.max(80, window.innerHeight - 136))
          : bubblePos.y
      const isLeft = dockSide === 'left'
      return (
        <button
          type="button"
          style={{ top: `${clampedY}px` }}
          onClick={() => {
            const w = typeof window !== 'undefined' ? window.innerWidth : 390
            const nextX = isLeft ? 16 : Math.max(16, w - (w >= 640 ? 156 : 72))
            const nextPos = { x: nextX, y: clampedY }
            setBubblePos(nextPos)
            saveBubblePos(nextPos)
            updateDockSide('none')
          }}
          aria-label="Tampilkan kembali bubble Asisten AI"
          title="Ketuk untuk memunculkan Asisten AI"
          className={`fixed ${
            isLeft ? 'left-0 rounded-r-full border-l-0 pl-1.5 pr-2' : 'right-0 rounded-l-full border-r-0 pl-2 pr-1.5'
          } z-40 inline-flex items-center gap-0.5 border border-brand/35 bg-surface/95 py-2.5 text-brand shadow-lg backdrop-blur-md hover:bg-brand hover:text-white transition-all active:scale-95`}
        >
          {isLeft ? (
            <>
              <ChatIcon size={15} />
              <ChevronRightIcon size={13} />
            </>
          ) : (
            <>
              <ChevronLeftIcon size={13} />
              <ChatIcon size={15} />
            </>
          )}
        </button>
      )
    }

    return (
      <button
        ref={bubbleRef}
        type="button"
        style={{
          left: `${bubblePos.x}px`,
          top: `${bubblePos.y}px`,
        }}
        onPointerDown={(e) => {
          const rect = bubbleRef.current?.getBoundingClientRect()
          e.currentTarget.setPointerCapture(e.pointerId)
          dragMetaRef.current = {
            pointerId: e.pointerId,
            startX: e.clientX,
            startY: e.clientY,
            originX: bubblePos.x,
            originY: bubblePos.y,
            moved: false,
            width: rect?.width || 56,
            height: rect?.height || 56,
          }
          setNearEdge('none')
        }}
        onPointerMove={(e) => {
          const meta = dragMetaRef.current
          if (!meta || meta.pointerId !== e.pointerId) return
          const dx = e.clientX - meta.startX
          const dy = e.clientY - meta.startY
          if (!meta.moved && Math.hypot(dx, dy) >= 8) {
            meta.moved = true
            setIsDragging(true)
          }
          if (!meta.moved) return

          const maxX = Math.max(0, window.innerWidth - meta.width)
          const maxY = Math.max(76, window.innerHeight - meta.height - (window.innerWidth < 1024 ? 76 : 20))
          const nextX = Math.min(Math.max(-12, meta.originX + dx), maxX + 12)
          const nextY = Math.min(Math.max(76, meta.originY + dy), maxY)
          setBubblePos({ x: nextX, y: nextY })

          if (nextX <= 4) setNearEdge('left')
          else if (nextX >= maxX - 4) setNearEdge('right')
          else setNearEdge('none')
        }}
        onPointerUp={(e) => {
          const meta = dragMetaRef.current
          if (!meta || meta.pointerId !== e.pointerId) return
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId)
          }
          const wasMoved = meta.moved
          const maxX = Math.max(0, window.innerWidth - meta.width)
          const maxY = Math.max(76, window.innerHeight - meta.height - (window.innerWidth < 1024 ? 76 : 20))
          dragMetaRef.current = null
          setIsDragging(false)
          setNearEdge('none')

          if (!wasMoved) {
            onToggle()
            return
          }

          const clampedY = Math.min(Math.max(76, bubblePos.y), maxY)

          // If pushed right up against left or right edge -> hide/dock softly into edge tab
          if (bubblePos.x <= 4) {
            const parked = { x: 12, y: clampedY }
            setBubblePos(parked)
            saveBubblePos(parked)
            updateDockSide('left')
            return
          }
          if (bubblePos.x >= maxX - 4) {
            const parked = { x: Math.max(12, maxX - 12), y: clampedY }
            setBubblePos(parked)
            saveBubblePos(parked)
            updateDockSide('right')
            return
          }

          // Otherwise magnetically snap softly to the nearest side edge (left or right only, never stuck in middle)
          const centerX = bubblePos.x + meta.width / 2
          const snappedX = centerX < window.innerWidth / 2 ? 12 : Math.max(12, maxX - 12)
          const snapped = { x: snappedX, y: clampedY }
          setBubblePos(snapped)
          saveBubblePos(snapped)
        }}
        onPointerCancel={() => {
          dragMetaRef.current = null
          setIsDragging(false)
          setNearEdge('none')
        }}
        aria-label="Buka Asisten AI Beresin (geser bebas, tempel ke tepi kiri atau kanan untuk sembunyikan)"
        title="Klik untuk buka · Seret bebas, tempel ke tepi layar untuk sembunyikan"
        className={`beresin-glossy-btn fixed z-40 inline-flex h-13 sm:h-14 items-center gap-2.5 rounded-full px-3.5 sm:px-5 text-sm font-bold text-white shadow-xl touch-none select-none ${
          isDragging
            ? 'cursor-grabbing scale-105 transition-none'
            : 'cursor-grab transition-[left,top,transform,opacity] duration-300 ease-out'
        } ${nearEdge !== 'none' ? 'opacity-75 ring-2 ring-mint' : ''}`}
      >
        <span className="relative flex h-6 w-6 items-center justify-center">
          <ChatIcon size={20} className="text-white" />
          <span
            className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-mint ring-2 ring-[#047857]"
            aria-hidden="true"
          />
        </span>
        <span className="hidden sm:inline">Asisten AI</span>
      </button>
    )
  }

  async function sendQuestion(textToSend: string) {
    const trimmed = textToSend.trim()
    if (!trimmed || sending || sendLock.current) return
    setErrorMsg(null)
    setTicketInfo(null)

    const userMsg: AiChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    }
    setMessages((prev) => [...prev, userMsg])
    setInput('')
    sendLock.current = true
    setSending(true)

    try {
      const res = await apiRequest<Record<string, unknown>>('/ai/chat', {
        method: 'POST',
        body: {
          pesan: trimmed,
          conversation_id: conversationId,
          pesanan_id: orderId || null,
          kanal: 'web',
        },
      })
      const d = (res.data || {}) as Record<string, unknown>
      const pesanObj = d.pesan && typeof d.pesan === 'object' ? (d.pesan as Record<string, unknown>) : null
      if (typeof d.conversation_id === 'string') setConversationId(d.conversation_id)
      const answerText =
        (typeof pesanObj?.jawaban === 'string' && pesanObj.jawaban) ||
        (typeof d.jawaban === 'string' && d.jawaban) ||
        (typeof d.isi === 'string' && d.isi) ||
        res.message ||
        'Jawaban diterima dari asisten.'

      const rawRefSource = pesanObj?.rujukan ?? d.rujukan ?? d.artikel_rujukan
      const rawCitations: AiCitation[] = Array.isArray(rawRefSource)
        ? (rawRefSource as AiCitation[])
        : rawRefSource && typeof rawRefSource === 'object'
          ? (Object.values(rawRefSource as Record<string, AiCitation>) as AiCitation[])
          : []

      const aiMsg: AiChatMessage = {
        id:
          (typeof pesanObj?.id === 'string' && pesanObj.id) ||
          (typeof d.message_id === 'string' && d.message_id) ||
          (typeof d.id_pesan === 'string' && d.id_pesan) ||
          `a-${Date.now()}`,
        role: 'assistant',
        text: answerText,
        citations: rawCitations,
        offerEscalation: Boolean(
          pesanObj?.ditawarkan_eskalasi || pesanObj?.guardrail_flag || d.tawarkan_eskalasi || d.guardrail_flag,
        ),
      }
      setMessages((prev) => [...prev, aiMsg])
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.status === 401
            ? 'Silakan masuk ke akun terlebih dahulu agar Asisten AI dapat memproses pertanyaanmu.'
            : err.message
          : 'Layanan Asisten AI sedang mengalami gangguan. Kamu dapat langsung menghubungi Admin.'
      setErrorMsg(msg)
    } finally {
      sendLock.current = false
      setSending(false)
    }
  }

  async function sendFeedback(messageId: string, nilai: 'membantu' | 'tidak_membantu') {
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, feedback: nilai } : m)),
    )
    try {
      await apiRequest('/ai/feedback', {
        method: 'POST',
        body: { message_id: messageId, nilai },
      })
    } catch {
      // Keep UI responsive; backend validation only rejects synthetic IDs
    }
  }

  async function submitEscalation(e: React.FormEvent) {
    e.preventDefault()
    if (escalationLock.current) return
    if (!conversationId) {
      setErrorMsg('Kirim minimal satu pertanyaan dulu agar transkrip dapat dilampirkan ke tiket Admin, atau gunakan formulir kontak di halaman S&K & Status.')
      return
    }
    escalationLock.current = true
    setEscalating(true)
    setErrorMsg(null)
    try {
      const res = await apiRequest<Record<string, unknown>>('/ai/escalate', {
        method: 'POST',
        body: {
          conversation_id: conversationId,
          kategori: escalationCategory,
          catatan: escalationNote.trim() || null,
        },
      })
      const ticketId = (res.data as Record<string, unknown> | undefined)?.id_tiket || (res.data as Record<string, unknown> | undefined)?.id || 'Tercatat'
      setTicketInfo(`Tiket eskalasi ke Admin berhasil dibuat (${String(ticketId)}). Transkrip percakapan sudah dilampirkan.`)
      setShowEscalateForm(false)
      setEscalationNote('')
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Gagal membuat tiket eskalasi ke Admin.')
    } finally {
      escalationLock.current = false
      setEscalating(false)
    }
  }

  return (
    <div
      className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-50 flex flex-col items-end gap-3"
      role="dialog"
      aria-modal="false"
      aria-labelledby="ai-drawer-title"
    >
      <div className="flex h-[540px] max-h-[74dvh] w-[calc(100vw-2rem)] sm:w-[390px] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl">
        {/* Permanent AI Disclosure Header */}
        <div className="flex items-start justify-between gap-3 bg-[#1C1917] px-4 py-3.5 text-white">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-lg bg-white/10">
              <ChatIcon size={18} className="text-mint" />
            </div>
            <div>
              <h2 id="ai-drawer-title" className="text-base font-bold leading-snug text-white">
                Asisten Beresin
              </h2>
              <p className="text-xs text-[#D6D3D1]">
                Asisten AI, bukan admin manusia
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowEscalateForm((s) => !s)}
              className="min-h-8 rounded-md bg-white px-2.5 text-[11px] font-semibold text-[#1C1917] hover:bg-[#F5F5F4]"
            >
              Hubungi Admin
            </button>
            <button
              type="button"
              onClick={() => {
                updateDockSide('right')
                onClose()
              }}
              aria-label="Sembunyikan bubble Asisten AI ke tepi layar"
              title="Sembunyikan ke tepi"
              className="flex h-8 w-8 items-center justify-center rounded-md text-[#D6D3D1] hover:bg-white/10 hover:text-white"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14" />
              </svg>
            </button>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label="Tutup panel Asisten AI"
              className="flex h-8 w-8 items-center justify-center rounded-md text-[#D6D3D1] hover:bg-white/10 hover:text-white"
            >
              <CloseIcon size={18} />
            </button>
          </div>
        </div>

        {/* Context strip */}
        <div className="border-b border-line bg-canvas px-5 py-2.5 text-xs text-ink-2">
          {orderId ? (
            <span>Konteks pesanan aktif: <strong className="font-mono text-ink">{orderId}</strong></span>
          ) : (
            <span>Nomor telepon, rekening, dan NIM disamarkan otomatis. Asisten tidak menjanjikan hasil refund.</span>
          )}
        </div>

        {/* Escalation Form when requested */}
        {showEscalateForm && (
          <form onSubmit={submitEscalation} className="border-b border-line bg-subtle px-5 py-4 space-y-3">
            <p className="text-xs font-semibold text-ink">
              Teruskan percakapan ke Admin manusia (jam operasional 07.00 - 22.00 WIB)
            </p>
            <div>
              <label htmlFor="ai-esc-cat" className="block text-xs font-medium text-ink-2 mb-1">
                Kategori kendala
              </label>
              <select
                id="ai-esc-cat"
                value={escalationCategory}
                onChange={(e) => setEscalationCategory(e.target.value)}
                className="min-h-10 w-full rounded-lg border border-line-strong bg-surface px-3 text-xs text-ink"
              >
                <option value="kendala_pesanan">Kendala pesanan</option>
                <option value="pembayaran">Pembayaran</option>
                <option value="pembatalan">Pembatalan</option>
                <option value="pengembalian_dana">Pengembalian dana</option>
                <option value="verifikasi_penyedia">Verifikasi penyedia</option>
                <option value="pemesanan">Pemesanan</option>
                <option value="syarat_ketentuan">Syarat dan Ketentuan</option>
                <option value="akun">Akun</option>
                <option value="luar_lingkup">Lainnya</option>
              </select>
            </div>
            <div>
              <label htmlFor="ai-esc-note" className="block text-xs font-medium text-ink-2 mb-1">
                Catatan tambahan untuk Admin (opsional)
              </label>
              <textarea
                id="ai-esc-note"
                rows={2}
                value={escalationNote}
                onChange={(e) => setEscalationNote(e.target.value)}
                placeholder="Ringkasan kendala atau nomor pesanan terkait"
                className="w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm text-ink"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={escalating}
                className="min-h-10 rounded-lg bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
              >
                {escalating ? 'Mengirim tiket...' : 'Buat tiket eskalasi'}
              </button>
              <Link
                to="/ketentuan"
                onClick={onClose}
                className="min-h-10 inline-flex items-center rounded-lg border border-line-strong bg-surface px-3 text-xs font-semibold text-ink hover:bg-canvas"
              >
                Formulir bantuan publik
              </Link>
            </div>
          </form>
        )}

        {/* Messages & Quick Topics */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {!user && (
            <div className="rounded-lg border border-line bg-canvas p-3 text-xs text-ink-2 space-y-2">
              <p>Endpoint AI chat memerlukan sesi masuk akun untuk konteks pesanan dan riwayat percakapan.</p>
              <Link
                to="/auth"
                onClick={onClose}
                className="inline-flex min-h-9 items-center rounded-md bg-brand px-3 font-semibold text-white hover:bg-brand-dark"
              >
                Masuk atau daftar akun
              </Link>
            </div>
          )}

          {/* 4 Quick Topic Buttons (FR-N01) */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-ink-2">Topik cepat</p>
            <div className="grid grid-cols-2 gap-2">
              {QUICK_TOPICS.map((t) => (
                <button
                  key={t.label}
                  type="button"
                  disabled={sending}
                  onClick={() => void sendQuestion(t.prompt)}
                  className="min-h-11 rounded-lg border border-line-strong bg-surface px-3 py-2 text-left text-xs font-semibold text-ink hover:border-brand hover:text-brand disabled:opacity-50"
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-line pt-4 space-y-3">
            {messages.map((m) => (
              <div
                key={m.id}
                className={
                  m.role === 'user'
                    ? 'ml-8 rounded-lg bg-[#047857] px-3.5 py-2.5 text-sm text-white'
                    : 'mr-4 rounded-lg border border-line bg-canvas px-3.5 py-3 text-sm text-ink space-y-2.5'
                }
              >
                <p className="whitespace-pre-line leading-relaxed">{m.text}</p>

                {m.citations && m.citations.length > 0 && (
                  <div className="border-t border-line pt-2 space-y-1">
                    <p className="text-xs font-semibold text-ink-2">Rujukan artikel:</p>
                    {m.citations.map((c, idx) => (
                      <Link
                        key={c.id || idx}
                        to="/ketentuan"
                        onClick={onClose}
                        className="block text-xs font-semibold text-brand underline underline-offset-2 hover:text-brand-dark"
                      >
                        {c.judul || 'Baca artikel panduan'}
                      </Link>
                    ))}
                  </div>
                )}

                {m.role === 'assistant' && m.id !== 'welcome' && (
                  <div className="flex items-center justify-between border-t border-line pt-2 text-xs text-ink-2">
                    <div className="flex items-center gap-2">
                      <span>Membantu?</span>
                      <button
                        type="button"
                        onClick={() => void sendFeedback(m.id, 'membantu')}
                        className={`rounded px-2 py-1 font-semibold ${
                          m.feedback === 'membantu' ? 'bg-brand-soft text-brand' : 'hover:bg-subtle'
                        }`}
                      >
                        Ya
                      </button>
                      <button
                        type="button"
                        onClick={() => void sendFeedback(m.id, 'tidak_membantu')}
                        className={`rounded px-2 py-1 font-semibold ${
                          m.feedback === 'tidak_membantu' ? 'bg-err-bg text-err-text' : 'hover:bg-subtle'
                        }`}
                      >
                        Tidak
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowEscalateForm(true)}
                      className="font-semibold text-brand hover:underline"
                    >
                      Eskalasi
                    </button>
                  </div>
                )}
              </div>
            ))}

            {sending && (
              <p role="status" className="text-xs text-ink-2">
                Asisten sedang menyusun jawaban...
              </p>
            )}

            {ticketInfo && (
              <div role="status" className="rounded-lg bg-brand-soft px-3.5 py-2.5 text-xs font-medium text-brand">
                {ticketInfo}
              </div>
            )}

            {errorMsg && (
              <div role="alert" className="rounded-lg bg-err-bg px-3.5 py-2.5 text-xs font-medium text-err-text">
                {errorMsg}
              </div>
            )}
          </div>
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void sendQuestion(input)
          }}
          className="border-t border-line bg-surface p-4"
        >
          <label htmlFor="ai-question-input" className="sr-only">
            Tulis pertanyaan untuk Asisten Beresin
          </label>
          <div className="flex items-center gap-2">
            <input
              id="ai-question-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Tulis pertanyaan dalam bahasa Indonesia..."
              className="min-h-11 flex-1 rounded-lg border border-line-strong bg-canvas px-3.5 text-sm text-ink placeholder:text-ink-muted"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Kirim pertanyaan"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
            >
              <SendIcon size={16} />
              <span className="hidden sm:inline">Kirim</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
