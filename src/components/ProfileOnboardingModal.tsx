import { useEffect, useRef, useState } from 'react'
import { apiRequest, ApiError } from '../lib/api'
import { isAdminAccount, useAuth } from '../lib/auth-context'
import {
  validateMinLength,
  validateRealFullName,
  validateUsername,
  validateWhatsapp,
} from '../lib/validation'
import { useFeedback } from './FeedbackProvider'
import { ShieldCheckIcon } from './Icons'

function usernameKey(userId: string): string {
  return `beresin_username_${userId}`
}

export function getSavedUsername(userId?: string | null): string {
  if (!userId) return ''
  try {
    return localStorage.getItem(usernameKey(userId)) || ''
  } catch {
    return ''
  }
}

export function ProfileOnboardingModal() {
  const { user, refreshUser } = useAuth()
  const { toast } = useFeedback()

  const isAdmin = isAdminAccount(user)
  const [open, setOpen] = useState(false)
  const [namaAsli, setNamaAsli] = useState('')
  const [username, setUsername] = useState('')
  const [noWhatsapp, setNoWhatsapp] = useState('')
  const [bio, setBio] = useState('')
  const [busy, setBusy] = useState(false)
  const submitLock = useRef(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!user || isAdmin) {
      setOpen(false)
      return
    }
    const needsBiodata = !user.no_whatsapp?.trim() || !user.bio?.trim()
    if (needsBiodata) {
      setNamaAsli(user.nama || '')
      setNoWhatsapp(user.no_whatsapp || '')
      setBio(user.bio || '')
      const suggested =
        getSavedUsername(user.id) ||
        (user.email ? user.email.split('@')[0].replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 20) : '')
      setUsername(suggested)
      setOpen(true)
    } else {
      setOpen(false)
    }
  }, [user, isAdmin])

  if (!open || !user) return null

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!user || busy || submitLock.current) return

    const err =
      validateRealFullName(namaAsli) ||
      validateUsername(username) ||
      validateWhatsapp(noWhatsapp, true) ||
      validateMinLength(bio, 10, 'Biodata singkat')

    if (err) {
      setError(err)
      return
    }

    const cleanHandle = username.trim().replace(/^@+/, '')
    const cleanBio = bio.trim().replace(/^@[a-zA-Z0-9._-]+\s*·\s*/, '')
    const formattedBio = `@${cleanHandle} · ${cleanBio}`
    const nextWhatsapp = noWhatsapp.replace(/[\s-]/g, '').trim()
    const whatsappChanged = nextWhatsapp !== (user.no_whatsapp || '').replace(/[\s-]/g, '').trim()
    const body: Record<string, unknown> = {
      nama: namaAsli.trim(),
      bio: formattedBio.slice(0, 500),
    }
    if (whatsappChanged) body.no_whatsapp = nextWhatsapp

    submitLock.current = true
    setBusy(true)
    setError(null)
    try {
      await apiRequest('/profile', {
        method: 'PATCH',
        body,
      })
      try {
        localStorage.setItem(usernameKey(user.id), cleanHandle)
      } catch {
        // Ignore storage error
      }
      await refreshUser()
      setOpen(false)
      toast('Biodata akun berhasil dilengkapi. Selamat datang di Beresin!', 'success')
    } catch (errRes) {
      setError(errRes instanceof ApiError ? errRes.message : 'Gagal menyimpan biodata akun.')
    } finally {
      submitLock.current = false
      setBusy(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center bg-black/65 p-0 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-biodata-title"
    >
      <div className="animate-beresin-pop flex w-full sm:max-w-lg max-h-[92dvh] flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl border border-line bg-surface shadow-2xl">
        <div className="border-b border-line bg-canvas px-5 py-4">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
              <ShieldCheckIcon size={20} />
            </span>
            <div className="space-y-0.5">
              <p className="text-[11px] font-bold uppercase tracking-wide text-brand">
                Verifikasi Biodata Pengguna
              </p>
              <h2 id="onboarding-biodata-title" className="text-base font-bold text-ink">
                Lengkapi Biodata Asli Akunmu
              </h2>
              <p className="text-xs leading-relaxed text-ink-2">
                Untuk menjaga keamanan transaksi dan mencegah akun palsu, lengkapi nama lengkap asli serta biodata singkatmu satu kali saja.
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {error && (
            <div role="alert" className="rounded-xl bg-err-bg px-4 py-3 text-xs font-medium text-err-text">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="onb-nama" className="mb-1 block text-xs font-semibold text-ink">
              Nama lengkap asli sesuai KTM atau KTP
            </label>
            <input
              id="onb-nama"
              type="text"
              required
              value={namaAsli}
              onChange={(e) => setNamaAsli(e.target.value)}
              placeholder="Contoh: Nadia Putri Rahmawati"
              className="min-h-11 w-full rounded-xl border border-line-strong bg-canvas px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label htmlFor="onb-username" className="mb-1 block text-xs font-semibold text-ink">
                Username tampilan bebas
              </label>
              <div className="relative flex items-center">
                <span className="pointer-events-none absolute left-3 text-sm font-semibold text-ink-muted">@</span>
                <input
                  id="onb-username"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value.replace(/\s+/g, ''))}
                  placeholder="nadia.design"
                  className="min-h-11 w-full rounded-xl border border-line-strong bg-canvas pl-8 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="onb-wa" className="mb-1 block text-xs font-semibold text-ink">
                Nomor WhatsApp aktif
              </label>
              <input
                id="onb-wa"
                type="tel"
                required
                value={noWhatsapp}
                onChange={(e) => setNoWhatsapp(e.target.value)}
                placeholder="08xxxxxxxxxx"
                className="min-h-11 w-full rounded-xl border border-line-strong bg-canvas px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="onb-bio" className="mb-1 block text-xs font-semibold text-ink">
              Kampus, jurusan, atau biodata singkat
            </label>
            <textarea
              id="onb-bio"
              rows={3}
              required
              maxLength={440}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Contoh: Mahasiswa Teknik Informatika semester 5, domisili sekitar kampus."
              className="w-full rounded-xl border border-line-strong bg-canvas p-3 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="beresin-glossy-btn min-h-12 w-full rounded-xl text-sm font-bold text-white disabled:opacity-50"
          >
            {busy ? 'Menyimpan biodata...' : 'Simpan Biodata & Mulai Gunakan Beresin'}
          </button>
        </form>
      </div>
    </div>
  )
}
