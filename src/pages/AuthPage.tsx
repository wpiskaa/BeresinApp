import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { BrandLogo } from '../components/BrandLogo'
import { GoogleIcon } from '../components/Icons'
import { apiRequest, ApiError, extractTokensFromPayload, getApiUrl, setTokens } from '../lib/api'
import { useAuth } from '../lib/auth-context'
import { isDemoModeEnabled, setDemoModeEnabled } from '../lib/demo-store'

type AuthTab = 'login' | 'register' | 'otp' | 'forgot' | 'reset_token'

export function AuthPage() {
  const { user, login, refreshUser } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const urlToken = searchParams.get('token') || ''
  const urlEmail = searchParams.get('email') || ''
  const urlError = searchParams.get('error') || searchParams.get('message') || ''
  const isResetLink = Boolean(urlToken && urlEmail)

  const [tab, setTab] = useState<AuthTab>(isResetLink ? 'reset_token' : 'login')
  const [termsVersionId, setTermsVersionId] = useState<string>('')
  const [termsVersionNumber, setTermsVersionNumber] = useState<string>('')

  const [email, setEmail] = useState(urlEmail)
  const [resetToken, setResetToken] = useState(isResetLink ? urlToken : '')
  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [nama, setNama] = useState('')
  const [noWhatsapp, setNoWhatsapp] = useState('')
  const [setuju, setSetuju] = useState(false)
  const [otpKode, setOtpKode] = useState('')
  const [resetIdentifier, setResetIdentifier] = useState('')
  const [resetOtp, setResetOtp] = useState('')
  const [resetNewPass, setResetNewPass] = useState('')
  const [resetNewPassConfirm, setResetNewPassConfirm] = useState('')
  const [resetStep, setResetStep] = useState<'request' | 'verify'>('request')

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(urlError || null)
  const [info, setInfo] = useState<string | null>(null)

  function handleGoogleLogin() {
    setDemoModeEnabled(false)
    const directUrl =
      (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') ||
      'https://api.serverrafli.my.id/api/v1'
    const target = directUrl.startsWith('http')
      ? `${directUrl}/auth/google/redirect`
      : getApiUrl('/auth/google/redirect')
    window.location.href = target
  }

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
      const signedIn = await login(email, password)
      if (signedIn?.is_admin || signedIn?.roles?.includes('admin')) {
        navigate('/admin')
      } else {
        navigate('/')
      }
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
      const { accessToken, refreshToken } = extractTokensFromPayload(res.data)
      if (accessToken) setTokens(accessToken, refreshToken)
      await refreshUser()
      navigate('/')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Verifikasi OTP gagal.')
    } finally {
      setBusy(false)
    }
  }

  async function handleResendOtp() {
    if (!email.trim()) {
      setError('Masukkan email yang terdaftar terlebih dahulu.')
      return
    }
    setBusy(true)
    setError(null)
    setInfo(null)
    try {
      const res = await apiRequest('/auth/resend-otp', {
        method: 'POST',
        body: { email: email.trim() },
      })
      setInfo(res.message || 'Kode OTP baru telah dikirim jika email belum terverifikasi.')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal mengirim ulang kode OTP.')
    } finally {
      setBusy(false)
    }
  }

  async function handleSendResetOtp(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setInfo(null)
    try {
      const res = await apiRequest('/auth/reset-password/otp', {
        method: 'POST',
        body: { identifier: resetIdentifier.trim() || email.trim() },
      })
      setInfo(res.message || 'Kode OTP pemulihan kata sandi telah dikirim.')
      setResetStep('verify')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal mengirim kode OTP pemulihan.')
    } finally {
      setBusy(false)
    }
  }

  async function handleVerifyResetOtp(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setInfo(null)
    try {
      const res = await apiRequest('/auth/reset-password/otp/verify', {
        method: 'POST',
        body: {
          identifier: resetIdentifier.trim() || email.trim(),
          kode: resetOtp.trim(),
          password: resetNewPass,
          password_confirmation: resetNewPassConfirm,
        },
      })
      setInfo(res.message || 'Kata sandi berhasil diperbarui. Silakan masuk kembali.')
      setResetStep('request')
      setResetOtp('')
      setResetNewPass('')
      setResetNewPassConfirm('')
      setTab('login')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memperbarui kata sandi.')
    } finally {
      setBusy(false)
    }
  }

  async function handleResetByToken(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setInfo(null)
    try {
      const res = await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: {
          email: email.trim(),
          token: resetToken.trim(),
          password: resetNewPass,
          password_confirmation: resetNewPassConfirm,
        },
      })
      setInfo(res.message || 'Kata sandi berhasil diperbarui. Silakan masuk kembali.')
      setResetToken('')
      setResetNewPass('')
      setResetNewPassConfirm('')
      setTab('login')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Tautan reset tidak valid atau sudah kedaluwarsa.')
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

  async function quickDemoLogin(demoEmail: string, demoPassword: string, dest: string) {
    setBusy(true)
    setError(null)
    try {
      await login(demoEmail, demoPassword)
      navigate(dest)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal masuk akun uji coba.')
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
              placeholder="nama@email.com"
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

          <div className="relative flex items-center py-1">
            <div className="flex-1 border-t border-line" />
            <span className="px-3 text-xs text-ink-muted">atau</span>
            <div className="flex-1 border-t border-line" />
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleGoogleLogin}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2.5 rounded-lg border border-line-strong bg-surface px-4 text-sm font-semibold text-ink hover:bg-subtle transition-colors disabled:opacity-50"
          >
            <GoogleIcon size={18} />
            <span>Masuk dengan Google</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('forgot')}
            className="w-full text-center text-xs font-semibold text-ink-2 hover:text-brand"
          >
            Lupa kata sandi?
          </button>

          {isDemoModeEnabled() && (
            <div className="space-y-2 border-t border-line pt-4">
              <p className="text-xs font-semibold text-ink-2">Masuk cepat Mode Uji Coba:</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void quickDemoLogin('piska@kampus.ac.id', 'password123', '/')}
                  className="min-h-10 rounded-lg border border-brand/40 bg-brand-soft px-3 text-xs font-semibold text-brand hover:bg-brand hover:text-white disabled:opacity-50"
                >
                  Akun Mahasiswa (Piska)
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void quickDemoLogin('admin@beresin.id', 'admin123', '/admin')}
                  className="min-h-10 rounded-lg border border-line-strong bg-canvas px-3 text-xs font-semibold text-ink hover:bg-subtle disabled:opacity-50"
                >
                  Akun Admin Operasional
                </button>
              </div>
            </div>
          )}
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
              Email aktif (bebas, Gmail atau email kampus)
            </label>
            <input
              id="reg-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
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

          <div className="relative flex items-center py-1">
            <div className="flex-1 border-t border-line" />
            <span className="px-3 text-xs text-ink-muted">atau</span>
            <div className="flex-1 border-t border-line" />
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleGoogleLogin}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2.5 rounded-lg border border-line-strong bg-surface px-4 text-sm font-semibold text-ink hover:bg-subtle transition-colors disabled:opacity-50"
          >
            <GoogleIcon size={18} />
            <span>Daftar dengan Google</span>
          </button>
        </form>
      )}

      {tab === 'otp' && (
        <form onSubmit={handleVerifyOtp} className="rounded-lg border border-line bg-surface p-6 space-y-4">
          <p className="text-xs leading-relaxed text-ink-2">
            Digunakan untuk memverifikasi alamat email setelah mendaftar akun baru. Masukkan kode 6 digit yang dikirim ke emailmu.
          </p>
          <div>
            <label htmlFor="otp-email" className="mb-1.5 block text-sm font-semibold text-ink">
              Email yang didaftarkan
            </label>
            <input
              id="otp-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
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
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleResendOtp()}
            className="min-h-10 w-full rounded-lg border border-line-strong bg-surface px-4 text-xs font-semibold text-ink hover:bg-subtle disabled:opacity-50"
          >
            Kirim ulang kode OTP
          </button>
        </form>
      )}

      {tab === 'forgot' && (
        <div className="space-y-4">
          <form onSubmit={handleForgot} className="rounded-lg border border-line bg-surface p-6 space-y-4">
            <h2 className="text-sm font-bold text-ink">Kirim tautan reset via email</h2>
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
                placeholder="nama@email.com"
                className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm text-ink"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="min-h-11 w-full rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
            >
              {busy ? 'Mengirim...' : 'Kirim tautan pemulihan'}
            </button>
            <button
              type="button"
              onClick={() => setTab('reset_token')}
              className="w-full text-center text-xs font-semibold text-ink-2 hover:text-brand"
            >
              Sudah punya token reset dari email?
            </button>
          </form>

          {resetStep === 'request' ? (
            <form onSubmit={handleSendResetOtp} className="rounded-lg border border-line bg-surface p-6 space-y-4">
              <h2 className="text-sm font-bold text-ink">Atau reset kata sandi dengan kode OTP</h2>
              <div>
                <label htmlFor="fg-id" className="mb-1.5 block text-sm font-semibold text-ink">
                  Email atau nomor WhatsApp terdaftar
                </label>
                <input
                  id="fg-id"
                  type="text"
                  required
                  value={resetIdentifier}
                  onChange={(e) => setResetIdentifier(e.target.value)}
                  placeholder="nama@mail.kampus.ac.id atau 08xxxxxxxxxx"
                  className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm text-ink"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="min-h-11 w-full rounded-lg border border-line-strong bg-surface px-4 text-sm font-semibold text-ink hover:bg-subtle disabled:opacity-50"
              >
                {busy ? 'Mengirim OTP...' : 'Kirim kode OTP pemulihan'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyResetOtp} className="rounded-lg border border-line bg-surface p-6 space-y-4">
              <h2 className="text-sm font-bold text-ink">Masukkan OTP dan kata sandi baru</h2>
              <div>
                <label htmlFor="fg-otp" className="mb-1.5 block text-sm font-semibold text-ink">
                  Kode OTP 6 digit
                </label>
                <input
                  id="fg-otp"
                  type="text"
                  inputMode="numeric"
                  required
                  value={resetOtp}
                  onChange={(e) => setResetOtp(e.target.value)}
                  placeholder="000000"
                  className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 font-mono text-base tracking-widest text-ink"
                />
              </div>
              <div>
                <label htmlFor="fg-newpass" className="mb-1.5 block text-sm font-semibold text-ink">
                  Kata sandi baru
                </label>
                <input
                  id="fg-newpass"
                  type="password"
                  required
                  minLength={8}
                  value={resetNewPass}
                  onChange={(e) => setResetNewPass(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm text-ink"
                />
              </div>
              <div>
                <label htmlFor="fg-newpass-conf" className="mb-1.5 block text-sm font-semibold text-ink">
                  Konfirmasi kata sandi baru
                </label>
                <input
                  id="fg-newpass-conf"
                  type="password"
                  required
                  minLength={8}
                  value={resetNewPassConfirm}
                  onChange={(e) => setResetNewPassConfirm(e.target.value)}
                  placeholder="Ulangi kata sandi baru"
                  className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm text-ink"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="min-h-11 w-full rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
              >
                {busy ? 'Menyimpan...' : 'Simpan kata sandi baru'}
              </button>
            </form>
          )}
        </div>
      )}

      {tab === 'reset_token' && (
        <form onSubmit={handleResetByToken} className="rounded-lg border border-line bg-surface p-6 space-y-4">
          <h2 className="text-sm font-bold text-ink">Atur ulang kata sandi melalui tautan email</h2>
          <div>
            <label htmlFor="rt-email" className="mb-1.5 block text-sm font-semibold text-ink">
              Email akun
            </label>
            <input
              id="rt-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm text-ink"
            />
          </div>
          <div>
            <label htmlFor="rt-token" className="mb-1.5 block text-sm font-semibold text-ink">
              Token pemulihan
            </label>
            <input
              id="rt-token"
              type="text"
              required
              minLength={40}
              value={resetToken}
              onChange={(e) => setResetToken(e.target.value)}
              placeholder="Tempel token dari tautan email"
              className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 font-mono text-xs text-ink"
            />
          </div>
          <div>
            <label htmlFor="rt-pass" className="mb-1.5 block text-sm font-semibold text-ink">
              Kata sandi baru
            </label>
            <input
              id="rt-pass"
              type="password"
              required
              minLength={8}
              value={resetNewPass}
              onChange={(e) => setResetNewPass(e.target.value)}
              placeholder="Minimal 8 karakter"
              className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm text-ink"
            />
          </div>
          <div>
            <label htmlFor="rt-pass-conf" className="mb-1.5 block text-sm font-semibold text-ink">
              Konfirmasi kata sandi baru
            </label>
            <input
              id="rt-pass-conf"
              type="password"
              required
              minLength={8}
              value={resetNewPassConfirm}
              onChange={(e) => setResetNewPassConfirm(e.target.value)}
              placeholder="Ulangi kata sandi baru"
              className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm text-ink"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="min-h-12 w-full rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
          >
            {busy ? 'Menyimpan...' : 'Perbarui kata sandi'}
          </button>
        </form>
      )}
    </div>
  )
}
