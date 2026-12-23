import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BrandLogo } from '../components/BrandLogo'
import { useFeedback } from '../components/FeedbackProvider'
import { CheckIcon, ShieldCheckIcon } from '../components/Icons'
import { apiRequest, ApiError, readSharedCookie, writeSharedCookie } from '../lib/api'
import { isAdminAccount, useAuth, type AuthUser } from '../lib/auth-context'
import {
  validateMinLength,
  validateRealFullName,
  validateUsername,
  validateWhatsapp,
} from '../lib/validation'

function usernameKey(userId: string): string {
  return `beresin_username_${userId}`
}

export function getSavedUsername(userId?: string | null): string {
  if (!userId) return ''
  const key = usernameKey(userId)
  try {
    const local = localStorage.getItem(key)
    if (local) return local
    const shared = readSharedCookie(key)
    if (shared) {
      localStorage.setItem(key, shared)
      return shared
    }
    return ''
  } catch {
    return readSharedCookie(key) || ''
  }
}

export function setSavedUsername(userId: string, handle: string): void {
  const clean = handle.trim().replace(/^@+/, '')
  const key = usernameKey(userId)
  try {
    localStorage.setItem(key, clean)
  } catch {
    // Ignore storage error
  }
  if (clean) {
    writeSharedCookie(key, clean, 60 * 60 * 24 * 365)
  }
}

export function needsBiodataOnboarding(user?: AuthUser | null): boolean {
  if (!user) return false
  if (isAdminAccount(user)) return false
  return !user.no_whatsapp?.trim() || !user.bio?.trim()
}

export function OnboardingBiodataPage() {
  const { user, loading, refreshUser, logout } = useAuth()
  const { toast } = useFeedback()
  const navigate = useNavigate()

  const [namaAsli, setNamaAsli] = useState('')
  const [username, setUsername] = useState('')
  const [noWhatsapp, setNoWhatsapp] = useState('')
  const [bio, setBio] = useState('')
  const [busy, setBusy] = useState(false)
  const submitLock = useRef(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (loading) return
    if (!user) {
      navigate('/auth', { replace: true })
      return
    }
    if (isAdminAccount(user)) {
      navigate('/admin', { replace: true })
      return
    }
    if (!needsBiodataOnboarding(user)) {
      navigate('/', { replace: true })
      return
    }

    setNamaAsli(user.nama || '')
    setNoWhatsapp(user.no_whatsapp || '')
    const rawBio = user.bio || ''
    const legacyMatch = rawBio.match(/^@([a-zA-Z0-9._-]+)\s*·\s*([\s\S]*)$/)
    setBio(legacyMatch ? legacyMatch[2].trim() : rawBio)
    const suggested =
      getSavedUsername(user.id) ||
      legacyMatch?.[1] ||
      (user.email ? user.email.split('@')[0].replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 20) : '')
    setUsername(suggested)
  }, [user, loading, navigate])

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
    const body: Record<string, unknown> = {
      nama: namaAsli.trim(),
      bio: formattedBio.slice(0, 500),
    }
    if (nextWhatsapp !== (user.no_whatsapp || '').replace(/[\s-]/g, '').trim()) {
      body.no_whatsapp = nextWhatsapp
    }

    submitLock.current = true
    setBusy(true)
    setError(null)
    try {
      await apiRequest('/profile', {
        method: 'PATCH',
        body,
      })
      setSavedUsername(user.id, cleanHandle)
      await refreshUser()
      toast('Biodata berhasil disimpan. Selamat datang di Beresin!', 'success')
      const mainUrl = (import.meta.env.VITE_MAIN_URL as string | undefined)?.replace(/\/+$/, '') || 'https://beresinser.my.id'
      const authUrl = (import.meta.env.VITE_AUTH_URL as string | undefined)?.replace(/\/+$/, '') || 'https://login.beresinser.my.id'
      if (window.location.hostname === new URL(authUrl).hostname) {
        window.location.replace(`${mainUrl}/`)
        return
      }
      navigate('/', { replace: true })
    } catch (errRes) {
      setError(errRes instanceof ApiError ? errRes.message : 'Gagal menyimpan biodata akun.')
    } finally {
      submitLock.current = false
      setBusy(false)
    }
  }

  return (
    <div className="min-h-dvh flex flex-col bg-canvas text-ink">
      {/* Standalone Top Header (Outside Main Lobby) */}
      <header className="border-b border-line bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-3xl items-center justify-between px-4 sm:px-6">
          <BrandLogo size={28} wordmarkClassName="text-lg" />
          <button
            type="button"
            onClick={() => {
              void logout().then(() => navigate('/auth', { replace: true }))
            }}
            className="min-h-9 rounded-full border border-line-strong bg-surface px-3.5 text-xs font-semibold text-ink-2 hover:bg-subtle hover:text-ink"
          >
            Ganti akun
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-xl space-y-6">
          {/* 2-Step Registration Progress */}
          <ol className="flex items-center justify-center gap-3 text-xs font-semibold">
            <li className="inline-flex items-center gap-1.5 text-brand">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand text-white">
                <CheckIcon size={13} />
              </span>
              <span>Akun Terdaftar</span>
            </li>
            <span className="h-px w-8 bg-brand/40" aria-hidden="true" />
            <li className="inline-flex items-center gap-1.5 text-ink">
              <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-brand bg-brand-soft text-[11px] font-bold text-brand">
                2
              </span>
              <span>Lengkapi Biodata Asli</span>
            </li>
          </ol>

          <section className="rounded-2xl border border-line bg-surface p-5 sm:p-8 shadow-sm space-y-6">
            <div className="flex items-start gap-3.5 border-b border-line pb-5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand">
                <ShieldCheckIcon size={22} />
              </span>
              <div className="space-y-1">
                <h1 className="text-xl font-bold tracking-tight text-ink">Lengkapi Biodata Akunmu</h1>
                <p className="text-xs sm:text-sm leading-relaxed text-ink-2">
                  Satu langkah terakhir sebelum masuk ke beranda Beresin. Gunakan nama lengkap asli agar akunmu terpercaya dan terhindar dari penyalahgunaan.
                </p>
              </div>
            </div>

            {error && (
              <div role="alert" className="rounded-xl bg-err-bg px-4 py-3 text-xs font-medium text-err-text">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="onb-nama" className="mb-1 block text-xs sm:text-sm font-semibold text-ink">
                  Nama lengkap asli sesuai KTM atau KTP
                </label>
                <p className="mb-1.5 text-[11px] text-ink-2">
                  Wajib nama asli tanpa angka atau simbol acak untuk keamanan transaksi.
                </p>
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

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="onb-username" className="mb-1 block text-xs sm:text-sm font-semibold text-ink">
                    Username tampilan bebas
                  </label>
                  <div className="relative flex items-center">
                    <span className="pointer-events-none absolute left-3.5 text-sm font-semibold text-ink-muted">
                      @
                    </span>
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
                  <label htmlFor="onb-wa" className="mb-1 block text-xs sm:text-sm font-semibold text-ink">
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
                <label htmlFor="onb-bio" className="mb-1 block text-xs sm:text-sm font-semibold text-ink">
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
                {busy ? 'Menyimpan biodata...' : 'Simpan Biodata & Masuk ke Beranda'}
              </button>
            </form>
          </section>
        </div>
      </main>
    </div>
  )
}
