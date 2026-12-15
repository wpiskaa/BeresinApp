import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiRequest, ApiError } from '../lib/api'
import { useAuth } from '../lib/auth-context'
import { ChatIcon, ChevronLeftIcon, CloseIcon, SendIcon } from './Icons'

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
  { label: 'Cara pesan', prompt: 'Bagaimana cara memesan jasa di Beresin?' },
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
  const [escalating, setEscalating] = useState(false)
  const [escalationCategory, setEscalationCategory] = useState('kendala_pesanan')
  const [escalationNote, setEscalationNote] = useState('')
  const [showEscalateForm, setShowEscalateForm] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [ticketInfo, setTicketInfo] = useState<string | null>(null)
  const [docked, setDocked] = useState<boolean>(() => {
    try {
      return localStorage.getItem('beresin_ai_docked') === '1'
    } catch {
      return false
    }
  })
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const swipeStartXRef = useRef<number | null>(null)
  const swipedRef = useRef(false)

  function setDockedState(next: boolean) {
    setDocked(next)
    try {
      localStorage.setItem('beresin_ai_docked', next ? '1' : '0')
    } catch {
      // Ignore storage error
    }
  }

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
    if (docked) {
      return (
        <button
          type="button"
          onClick={() => setDockedState(false)}
          aria-label="Tampilkan kembali Asisten AI Beresin"
          title="Tampilkan Asisten AI"
          className="fixed bottom-24 right-0 lg:bottom-8 z-40 inline-flex items-center gap-0.5 rounded-l-full border border-r-0 border-brand/35 bg-surface/95 py-2.5 pl-2 pr-1.5 text-brand shadow-lg backdrop-blur-md hover:bg-brand hover:text-white transition-all active:scale-95"
        >
          <ChevronLeftIcon size={13} />
          <ChatIcon size={15} />
        </button>
      )
    }

    return (
      <button
        type="button"
        onPointerDown={(e) => {
          swipeStartXRef.current = e.clientX
          swipedRef.current = false
        }}
        onPointerMove={(e) => {
          if (swipeStartXRef.current === null) return
          if (e.clientX - swipeStartXRef.current >= 36) {
            swipedRef.current = true
            swipeStartXRef.current = null
            setDockedState(true)
          }
        }}
        onPointerUp={() => {
          swipeStartXRef.current = null
        }}
        onPointerCancel={() => {
          swipeStartXRef.current = null
        }}
        onClick={() => {
          if (swipedRef.current) {
            swipedRef.current = false
            return
          }
          onToggle()
        }}
        aria-label="Buka Asisten AI Beresin (geser ke kanan untuk sembunyikan)"
        title="Klik untuk buka · Geser kanan untuk sembunyikan ke tepi"
        className="beresin-glossy-btn fixed bottom-20 right-3.5 sm:right-4 lg:bottom-6 lg:right-6 z-40 inline-flex h-13 sm:h-14 items-center gap-2.5 rounded-full px-3.5 sm:px-5 text-sm font-bold text-white shadow-xl touch-pan-y"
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
    if (!trimmed || sending) return
    setErrorMsg(null)
    setTicketInfo(null)

    const userMsg: AiChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    }
    setMessages((prev) => [...prev, userMsg])
    setInput('')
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
    if (!conversationId) {
      setErrorMsg('Kirim minimal satu pertanyaan dulu agar transkrip dapat dilampirkan ke tiket Admin, atau gunakan formulir kontak di halaman S&K & Status.')
      return
    }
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
                setDockedState(true)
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
                to="https://login.beresinser.my.id"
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
