import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BrandLogo } from '../components/BrandLogo'
import { apiRequest, ApiError, setTokens } from '../lib/api'
import { useAuth } from '../lib/auth-context'

type AuthTab = 'login' | 'register' | 'otp' | 'forgot'

export function AuthPage() {
  const { user, login, refreshUser } = useAuth()
  const navigate = useNavigate()

  const [tab, setTab] = useState<AuthTab>('login')
  const [termsVersionId, setTermsVersionId] = useState<string>('')
  const [termsVersionNumber, setTermsVersionNumber] = useState<string>('')

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [nama, setNama] = useState('')
  const [noWhatsapp, setNoWhatsapp] = useState('')
  const [setuju, setSetuju] = useState(false)
  const [otpKode, setOtpKode] = useState('')

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  useEffect(() => {
    void (async () => {
      try {
        const res = await apiRequest<{ id?: string; nomor_versi?: string }>('/terms/current')
        if (res.data?.id) setTermsVersionId(res.data.id)
        if (res.data?.nomor_versi) setTermsVersionNumber(res.data.nomor_versi)
      } catch {
        // Terms may not be seeded yet on backend
      }
    })()
  }, [])

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await login(email, password)
      navigate('/')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal masuk ke akun.')
    } finally {
      setBusy(false)
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault()
    if (!setuju) {
      setError('Kamu wajib mencentang persetujuan Syarat dan Ketentuan.')
      return
    }
    setBusy(true)
    setError(null)
    setInfo(null)
    try {
      await apiRequest('/auth/register', {
        method: 'POST',
        body: {
          nama,
          email,
          no_whatsapp: noWhatsapp,
          password,
          password_confirmation: passwordConfirm,
          terms_version_id: termsVersionId || '1',
          setuju: true,
        },
      })
      setInfo('Akun terdaftar. Masukkan kode OTP 6 digit yang dikirim (berlaku 5 menit).')
      setTab('otp')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Pendaftaran gagal.')
    } finally {
      setBusy(false)
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const res = await apiRequest<Record<string, unknown>>('/auth/verify-otp', {
        method: 'POST',
        body: { email, kode: otpKode, device_name: 'Beresin Web' },
      })
      const token =
        (typeof res.data?.access_token === 'string' && res.data.access_token) ||
        (typeof res.data?.token === 'string' && res.data.token)
      if (token) setTokens(token)
      await refreshUser()
      navigate('/')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Verifikasi OTP gagal.')
    } finally {
      setBusy(false)
    }
  }

  async function handleForgot(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setInfo(null)
    try {
      const res = await apiRequest('/auth/forgot-password', {
        method: 'POST',
        body: { email },
      })
      setInfo(res.message || 'Tautan pemulihan kata sandi telah dikirim ke email.')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal mengirim permintaan pemulihan.')
    } finally {
      setBusy(false)
    }
  }

  if (user) {
    return (
      <div className="mx-auto max-w-md px-4 py-12 space-y-4">
        <div className="rounded-lg border border-line bg-surface p-6 space-y-4">
          <BrandLogo size={32} />
          <h1 className="text-xl font-bold text-ink">Kamu sudah masuk sebagai {user.nama}</h1>
          <p className="text-sm text-ink-2">Email: {user.email}</p>
          <div className="flex gap-3">
            <Link
              to="/"
              className="inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white"
            >
              Ke katalog jasa
            </Link>
            <Link
              to="/pesanan"
              className="inline-flex min-h-11 items-center rounded-lg border border-line-strong px-4 text-sm font-semibold text-ink"
            >
              Lihat pesanan
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-md px-4 py-8 sm:py-12 space-y-6">
      <div className="space-y-2">
        <BrandLogo size={34} />
        <h1 className="text-2xl font-bold tracking-tight text-ink">Akses akun mahasiswa</h1>
        <p className="text-sm text-ink-2">
          Satu akun dapat dipakai sebagai pencari jasa sekaligus penyedia jasa terverifikasi KTM.
        </p>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="grid grid-cols-3 gap-1 rounded-lg border border-line bg-subtle p-1" role="tablist">
        {(
          [
            ['login', 'Masuk'],
            ['register', 'Daftar'],
            ['otp', 'Kode OTP'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => {
              setTab(key)
              setError(null)
            }}
            className={`min-h-10 rounded-md text-xs font-semibold ${
              tab === key ? 'bg-surface text-ink shadow-xs' : 'text-ink-2 hover:text-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {info && (
        <div role="status" className="rounded-lg bg-brand-soft px-4 py-3 text-sm text-brand">
          {info}
        </div>
      )}
      {error && (
        <div role="alert" className="rounded-lg bg-err-bg px-4 py-3 text-sm font-medium text-err-text">
          {error}
        </div>
      )}

      {tab === 'login' && (
        <form onSubmit={handleLogin} className="rounded-lg border border-line bg-surface p-6 space-y-4">
          <div>
            <label htmlFor="login-email" className="mb-1.5 block text-sm font-semibold text-ink">
              Email
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@mail.kampus.ac.id"
              className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm text-ink"
            />
          </div>
          <div>
            <label htmlFor="login-password" className="mb-1.5 block text-sm font-semibold text-ink">
              Kata sandi
            </label>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan kata sandi"
              className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm text-ink"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="min-h-12 w-full rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
          >
            {busy ? 'Memproses...' : 'Masuk'}
          </button>
          <button
            type="button"
            onClick={() => setTab('forgot')}
            className="w-full text-center text-xs font-semibold text-ink-2 hover:text-brand"
          >
            Lupa kata sandi?
          </button>
        </form>
      )}

      {tab === 'register' && (
        <form onSubmit={handleRegister} className="rounded-lg border border-line bg-surface p-6 space-y-4">
          <div>
            <label htmlFor="reg-nama" className="mb-1.5 block text-sm font-semibold text-ink">
              Nama lengkap (sesuai KTM)
            </label>
            <input
              id="reg-nama"
              type="text"
              required
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Nama lengkap"
              className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm text-ink"
            />
          </div>
          <div>
            <label htmlFor="reg-email" className="mb-1.5 block text-sm font-semibold text-ink">
              Email kampus
            </label>
            <input
              id="reg-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@mail.kampus.ac.id"
              className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm text-ink"
            />
          </div>
          <div>
            <label htmlFor="reg-wa" className="mb-1.5 block text-sm font-semibold text-ink">
              Nomor WhatsApp aktif
            </label>
            <input
              id="reg-wa"
              type="tel"
              required
              value={noWhatsapp}
              onChange={(e) => setNoWhatsapp(e.target.value)}
              placeholder="08xxxxxxxxxx"
              className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm text-ink"
            />
          </div>
          <div>
            <label htmlFor="reg-pass" className="mb-1.5 block text-sm font-semibold text-ink">
              Kata sandi
            </label>
            <input
              id="reg-pass"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 8 karakter"
              className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm text-ink"
            />
          </div>
          <div>
            <label htmlFor="reg-pass-conf" className="mb-1.5 block text-sm font-semibold text-ink">
              Konfirmasi kata sandi
            </label>
            <input
              id="reg-pass-conf"
              type="password"
              required
              minLength={8}
              value={passwordConfirm}
              onChange={(e) => setPasswordConfirm(e.target.value)}
              placeholder="Ulangi kata sandi"
              className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm text-ink"
            />
          </div>

          <label htmlFor="reg-terms" className="flex items-start gap-2.5 text-xs leading-relaxed text-ink">
            <input
              id="reg-terms"
              type="checkbox"
              checked={setuju}
              onChange={(e) => setSetuju(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-brand"
            />
            <span>
              Saya menyetujui{' '}
              <Link to="/ketentuan" className="font-semibold text-brand underline">
                Syarat dan Ketentuan {termsVersionNumber ? `v${termsVersionNumber}` : 'Beresin'}
              </Link>{' '}
              termasuk larangan transaksi di luar platform.
            </span>
          </label>

          <button
            type="submit"
            disabled={busy}
            className="min-h-12 w-full rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
          >
            {busy ? 'Mendaftarkan...' : 'Daftar dan kirim kode OTP'}
          </button>
        </form>
      )}

      {tab === 'otp' && (
        <form onSubmit={handleVerifyOtp} className="rounded-lg border border-line bg-surface p-6 space-y-4">
          <div>
            <label htmlFor="otp-email" className="mb-1.5 block text-sm font-semibold text-ink">
              Email terdaftar
            </label>
            <input
              id="otp-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@mail.kampus.ac.id"
              className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm text-ink"
            />
          </div>
          <div>
            <label htmlFor="otp-code" className="mb-1.5 block text-sm font-semibold text-ink">
              Kode OTP 6 digit (berlaku 5 menit)
            </label>
            <input
              id="otp-code"
              type="text"
              inputMode="numeric"
              maxLength={6}
              required
              value={otpKode}
              onChange={(e) => setOtpKode(e.target.value)}
              placeholder="000000"
              className="min-h-12 w-full rounded-lg border border-line-strong bg-canvas px-3 font-mono text-lg tracking-widest text-ink"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="min-h-12 w-full rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
          >
            {busy ? 'Memverifikasi...' : 'Verifikasi OTP'}
          </button>
        </form>
      )}

      {tab === 'forgot' && (
        <form onSubmit={handleForgot} className="rounded-lg border border-line bg-surface p-6 space-y-4">
          <div>
            <label htmlFor="fg-email" className="mb-1.5 block text-sm font-semibold text-ink">
              Email akun
            </label>
            <input
              id="fg-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@mail.kampus.ac.id"
              className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm text-ink"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="min-h-12 w-full rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
          >
            {busy ? 'Mengirim...' : 'Kirim tautan pemulihan'}
          </button>
        </form>
      )}
    </div>
  )
}
