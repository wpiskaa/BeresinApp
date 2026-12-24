import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { BrandLogo } from '../components/BrandLogo'
import { CloseIcon, GoogleIcon, ShieldCheckIcon } from '../components/Icons'
import { PasswordInput } from '../components/PasswordInput'
import {
  apiRequest,
  ApiError,
  extractTokensFromPayload,
  getAccessToken,
  getApiUrl,
  getRefreshToken,
  setTokens,
} from '../lib/api'
import { isAdminAccount, useAuth } from '../lib/auth-context'
import { useModalFocus } from '../lib/useModalFocus'
import { needsBiodataOnboarding } from './OnboardingBiodataPage'
import {
  validateEmail,
  validatePassword,
  validatePasswordMatch,
  validateRealFullName,
  validateWhatsapp,
} from '../lib/validation'

type AuthTab = 'login' | 'register' | 'otp' | 'forgot' | 'reset_token'

function renderInlineBold(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((part, idx) =>
    part.startsWith('**') && part.endsWith('**') ? (
      <strong key={idx} className="font-semibold text-ink">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <span key={idx}>{part.replace(/\*/g, '')}</span>
    ),
  )
}

function splitTableCells(row: string): string[] {
  return row
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim())
}

function isTableSeparator(line: string): boolean {
  return /^\|?(\s*:?-+:?\s*\|)+\s*:?-+:?\s*\|?$/.test(line.trim())
}

function CleanTermsContent({ content }: { content: string }) {
  const lines = content.split(/\r?\n/)
  const blocks: ReactNode[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i].trim()
    if (!line) {
      blocks.push(<div key={`sp-${i}`} className="h-1" />)
      i += 1
      continue
    }

    if (line.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableCells(line)
      const bodyRows: string[][] = []
      i += 2
      while (i < lines.length && lines[i].trim().includes('|') && !isTableSeparator(lines[i])) {
        bodyRows.push(splitTableCells(lines[i]))
        i += 1
      }
      blocks.push(
        <div key={`tbl-${i}`} className="my-2 overflow-x-auto rounded-xl border border-line">
          <table className="w-full border-collapse text-left text-[11px]">
            <thead className="bg-subtle text-ink">
              <tr>
                {headers.map((h, hIdx) => (
                  <th key={hIdx} className="border-b border-line px-2.5 py-2 font-bold whitespace-nowrap">
                    {renderInlineBold(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line bg-surface">
              {bodyRows.map((row, rIdx) => (
                <tr key={rIdx}>
                  {headers.map((_, cIdx) => (
                    <td key={cIdx} className="px-2.5 py-2 align-top text-ink-2">
                      {renderInlineBold(row[cIdx] || '')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      )
      continue
    }

    if (line.startsWith('### ')) {
      blocks.push(
        <h4 key={`h4-${i}`} className="pt-2 text-xs font-bold text-ink">
          {renderInlineBold(line.slice(4))}
        </h4>,
      )
    } else if (line.startsWith('## ')) {
      blocks.push(
        <h3 key={`h3-${i}`} className="pt-3 text-sm font-bold text-ink">
          {renderInlineBold(line.slice(3))}
        </h3>,
      )
    } else if (line.startsWith('# ')) {
      blocks.push(
        <h2 key={`h2-${i}`} className="text-base font-bold text-ink">
          {renderInlineBold(line.slice(2))}
        </h2>,
      )
    } else if (line.startsWith('- ') || line.startsWith('* ')) {
      blocks.push(
        <p key={`li-${i}`} className="pl-4 before:mr-2 before:content-['•']">
          {renderInlineBold(line.slice(2))}
        </p>,
      )
    } else {
      blocks.push(<p key={`p-${i}`}>{renderInlineBold(line)}</p>)
    }
    i += 1
  }

  return <div className="space-y-2 text-xs leading-relaxed text-ink-2">{blocks}</div>
}

export function AuthPage() {
  const { user, login, refreshUser } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const urlToken = searchParams.get('token') || ''
  const urlEmail = searchParams.get('email') || ''
  const rawUrlError = searchParams.get('error') || searchParams.get('message') || ''
  const urlErrorDetail = searchParams.get('detail') || ''
  const baseUrlError = ({
    google_cancel: 'Login Google dibatalkan.',
    google_exchange: 'Gagal memverifikasi akun Google. Silakan coba lagi.',
    google_callback: 'Terjadi kesalahan saat memproses login Google.',
    google: 'Terjadi kesalahan saat login Google.',
  } as Record<string, string>)[rawUrlError] || rawUrlError
  const urlError = urlErrorDetail ? `${baseUrlError} ${urlErrorDetail}` : baseUrlError
  const isResetLink = Boolean(urlToken && urlEmail)

  const [tab, setTab] = useState<AuthTab>(isResetLink ? 'reset_token' : 'login')
  const [termsVersionId, setTermsVersionId] = useState<string>('')
  const [termsVersionNumber, setTermsVersionNumber] = useState<string>('')
  const [termsMarkdown, setTermsMarkdown] = useState<string>('')
  const [termsModalOpen, setTermsModalOpen] = useState(false)

  const [email, setEmail] = useState(urlEmail)
  const [resetToken, setResetToken] = useState(isResetLink ? urlToken : '')
  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [nama, setNama] = useState('')
  const [noWhatsapp, setNoWhatsapp] = useState('')
  const [role, setRole] = useState<'pencari' | 'penyedia'>('pencari')
  const [setuju, setSetuju] = useState(false)
  const [otpKode, setOtpKode] = useState('')
  const [resetIdentifier, setResetIdentifier] = useState('')
  const [resetOtp, setResetOtp] = useState('')
  const [resetNewPass, setResetNewPass] = useState('')
  const [resetNewPassConfirm, setResetNewPassConfirm] = useState('')
  const [resetStep, setResetStep] = useState<'request' | 'verify'>('request')

  const [busy, setBusy] = useState(false)
  const submitLock = useRef(false)
  const updateBusy = (value: boolean) => {
    submitLock.current = value
    setBusy(value)
  }
  const googleLoginStarted = useRef(false)
  const termsModalRef = useRef<HTMLDivElement>(null)
  useModalFocus(termsModalOpen, termsModalRef, () => setTermsModalOpen(false))
  const [error, setError] = useState<string | null>(urlError || null)
  const [info, setInfo] = useState<string | null>(null)

  function handleGoogleLogin() {
    if (googleLoginStarted.current || busy) return

    googleLoginStarted.current = true
    setBusy(true)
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
        const res = await apiRequest<{ id?: string; nomor_versi?: string; isi_markdown?: string }>('/terms/current')
        if (res.data?.id) setTermsVersionId(res.data.id)
        if (res.data?.nomor_versi) setTermsVersionNumber(res.data.nomor_versi)
        if (res.data?.isi_markdown) setTermsMarkdown(res.data.isi_markdown)
      } catch {
        // Terms may not be seeded yet on backend
      }
    })()
  }, [])

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    if (busy || submitLock.current) return
    const emailErr = validateEmail(email)
    if (emailErr) {
      setError(emailErr)
      return
    }
    if (!password) {
      setError('Kata sandi wajib diisi.')
      return
    }
    updateBusy(true)
    setError(null)
    try {
      const signedIn = await login(email.trim(), password)
      if (isAdminAccount(signedIn)) {
        navigate('/admin')
      } else if (needsBiodataOnboarding(signedIn)) {
        navigate('/lengkapi-profil')
      } else {
        navigate('/')
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal masuk ke akun.')
    } finally {
      updateBusy(false)
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault()
    if (busy || submitLock.current) return
    const errMsg =
      validateRealFullName(nama) ||
      validateEmail(email) ||
      validateWhatsapp(noWhatsapp, true) ||
      validatePassword(password) ||
      validatePasswordMatch(password, passwordConfirm)
    if (errMsg) {
      setError(errMsg)
      return
    }
    if (!setuju) {
      setError('Silakan baca dan setujui Syarat dan Ketentuan terlebih dahulu.')
      setTermsModalOpen(true)
      return
    }
    if (!termsVersionId) {
      setError('Syarat dan Ketentuan belum dapat dimuat. Muat ulang halaman sebelum mendaftar.')
      return
    }
    updateBusy(true)
    setError(null)
    setInfo(null)
    try {
      await apiRequest('/auth/register', {
        method: 'POST',
        body: {
          nama: nama.trim(),
          email: email.trim(),
           no_whatsapp: noWhatsapp.replace(/[\s-]/g, '').trim(),
           role,
           password,

          password_confirmation: passwordConfirm,
          terms_version_id: termsVersionId,
          setuju: true,
        },
      })
      setInfo('Akun terdaftar. Masukkan kode OTP 6 digit yang dikirim ke emailmu (berlaku 5 menit).')
      setTab('otp')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Pendaftaran gagal.')
    } finally {
      updateBusy(false)
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault()
    if (busy || submitLock.current) return
    updateBusy(true)
    setError(null)
    try {
      const res = await apiRequest<Record<string, unknown>>('/auth/verify-otp', {
        method: 'POST',
        body: { email, kode: otpKode, device_name: 'Beresin Web' },
      })
      const { accessToken, refreshToken } = extractTokensFromPayload(res.data)
      if (accessToken) setTokens(accessToken, refreshToken)
      if (role === 'penyedia') {
        await apiRequest('/auth/role', { method: 'POST', body: { role: 'jasa' } })
      }
      const signedIn = await refreshUser()
      if (isAdminAccount(signedIn)) {
        navigate('/admin')
      } else if (needsBiodataOnboarding(signedIn)) {
        navigate('/lengkapi-profil')
      } else {
        navigate('/')
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Verifikasi OTP gagal.')
    } finally {
      updateBusy(false)
    }
  }

  async function handleResendOtp() {
    if (busy || submitLock.current) return
    if (!email.trim()) {
      setError('Masukkan email yang terdaftar terlebih dahulu.')
      return
    }
    updateBusy(true)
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
      updateBusy(false)
    }
  }

  async function handleSendResetOtp(e: React.FormEvent) {
    e.preventDefault()
    if (busy || submitLock.current) return
    updateBusy(true)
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
      updateBusy(false)
    }
  }

  async function handleVerifyResetOtp(e: React.FormEvent) {
    e.preventDefault()
    if (busy || submitLock.current) return
    const passwordError = validatePassword(resetNewPass) || validatePasswordMatch(resetNewPass, resetNewPassConfirm)
    if (passwordError) {
      setError(passwordError)
      return
    }
    updateBusy(true)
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
      updateBusy(false)
    }
  }

  async function handleResetByToken(e: React.FormEvent) {
    e.preventDefault()
    if (busy || submitLock.current) return
    const passwordError = validatePassword(resetNewPass) || validatePasswordMatch(resetNewPass, resetNewPassConfirm)
    if (passwordError) {
      setError(passwordError)
      return
    }
    updateBusy(true)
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
      updateBusy(false)
    }
  }

  async function handleForgot(e: React.FormEvent) {
    e.preventDefault()
    if (busy || submitLock.current) return
    updateBusy(true)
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
      updateBusy(false)
    }
  }

  if (user) {
    const mainUrl =
      (import.meta.env.VITE_MAIN_URL as string | undefined)?.replace(/\/+$/, '') || 'https://beresinser.my.id'
    const authUrl =
      (import.meta.env.VITE_AUTH_URL as string | undefined)?.replace(/\/+$/, '') || 'https://login.beresinser.my.id'
    const isAuthHost =
      typeof window !== 'undefined' && window.location.hostname === new URL(authUrl).hostname

    function goToMainApp(path: string) {
      if (isAuthHost) {
        const token = getAccessToken()
        const refresh = getRefreshToken()
        const hashParams = new URLSearchParams()
        if (token) hashParams.set('access_token', token)
        if (refresh) hashParams.set('refresh_token', refresh)
        const suffix = hashParams.toString() ? `#${hashParams.toString()}` : ''
        window.location.href = `${mainUrl}${path}${suffix}`
        return
      }
      navigate(path)
    }

    return (
      <div className="mx-auto max-w-md px-4 py-12 space-y-4">
        <div className="rounded-2xl border border-line bg-surface p-6 shadow-xs space-y-4">
          <BrandLogo size={32} />
          <div className="space-y-1">
            <h1 className="text-xl font-bold text-ink">Kamu sudah masuk sebagai {user.nama}</h1>
            <p className="text-sm text-ink-2">Email: {user.email}</p>
          </div>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => goToMainApp(isAdminAccount(user) ? '/admin' : '/')}
              className="beresin-glossy-btn inline-flex min-h-11 flex-1 items-center justify-center rounded-xl px-4 text-sm font-bold text-white"
            >
              Ke Menu Utama
            </button>
            <button
              type="button"
              onClick={() => goToMainApp('/pesanan')}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-line-strong bg-surface px-4 text-sm font-semibold text-ink hover:bg-subtle"
            >
              Lihat Pesanan
            </button>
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
          Masuk atau daftar sebagai pencari keahlian maupun penyedia keahlian mahasiswa terverifikasi KTM.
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
        <form onSubmit={handleLogin} noValidate className="rounded-lg border border-line bg-surface p-6 space-y-4">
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
            <PasswordInput
              id="login-password"
              required
              autoComplete="current-password"
              value={password}
              onChange={setPassword}
              placeholder="Masukkan kata sandi"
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
        </form>
      )}

      {tab === 'register' && (
        <form onSubmit={handleRegister} noValidate className="rounded-lg border border-line bg-surface p-6 space-y-4">
          <div>
            <label htmlFor="reg-nama" className="mb-1 block text-sm font-semibold text-ink">
              Nama lengkap asli
            </label>
            <p className="mb-1.5 text-[11px] text-ink-2">Sesuai KTM atau KTP untuk verifikasi keamanan akun.</p>
            <input
              id="reg-nama"
              type="text"
              required
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Contoh: Budi Santoso"
              className="min-h-11 w-full rounded-xl border border-line-strong bg-canvas px-3.5 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="reg-email" className="mb-1 block text-sm font-semibold text-ink">
              Email aktif
            </label>
            <p className="mb-1.5 text-[11px] text-ink-2">Gunakan Gmail atau email kampus yang aktif untuk kode OTP.</p>
            <input
              id="reg-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              className="min-h-11 w-full rounded-xl border border-line-strong bg-canvas px-3.5 text-sm text-ink focus:border-brand focus:outline-none"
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
              className="min-h-11 w-full rounded-xl border border-line-strong bg-canvas px-3.5 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </div>
          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold text-ink">Mode akun</legend>
            <p className="text-[11px] text-ink-2">Mode ini ditetapkan saat registrasi dan tidak dapat diubah.</p>
            <div className="grid grid-cols-2 gap-2">
              {(['pencari', 'penyedia'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setRole(value)}
                  className={`rounded-xl border px-3 py-2 text-sm font-semibold ${role === value ? 'border-brand bg-brand-soft text-brand' : 'border-line-strong text-ink-2'}`}
                >
                  {value === 'pencari' ? 'Pencari' : 'Penyedia'}
                </button>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor="reg-pass" className="mb-1.5 block text-sm font-semibold text-ink">
              Kata sandi
            </label>
            <PasswordInput
              id="reg-pass"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={setPassword}
              placeholder="Minimal 8 karakter kombinasi huruf dan angka"
            />
          </div>
          <div>
            <label htmlFor="reg-pass-conf" className="mb-1.5 block text-sm font-semibold text-ink">
              Konfirmasi kata sandi
            </label>
            <PasswordInput
              id="reg-pass-conf"
              required
              minLength={8}
              autoComplete="new-password"
              value={passwordConfirm}
              onChange={setPasswordConfirm}
              placeholder="Ulangi kata sandi"
            />
          </div>

          <div className="rounded-xl border border-line bg-canvas p-3.5 space-y-2">
            <div className="flex items-start gap-2.5 text-xs leading-relaxed text-ink">
              <input
                id="reg-terms"
                type="checkbox"
                checked={setuju}
                onChange={(e) => {
                  if (e.target.checked) {
                    setTermsModalOpen(true)
                  } else {
                    setSetuju(false)
                  }
                }}
                className="mt-0.5 h-4 w-4 accent-brand"
              />
              <label htmlFor="reg-terms" className="flex-1 cursor-pointer">
                Saya telah membaca dan menyetujui{' '}
                <button
                  type="button"
                  onClick={() => setTermsModalOpen(true)}
                  className="font-semibold text-brand underline underline-offset-2"
                >
                  Syarat dan Ketentuan {termsVersionNumber ? `v${termsVersionNumber}` : 'Beresin'}
                </button>{' '}
                termasuk perlindungan escrow dan larangan transaksi di luar aplikasi.
              </label>
            </div>
            {setuju ? (
              <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-brand">
                <ShieldCheckIcon size={13} />
                Syarat dan Ketentuan sudah dibaca dan disetujui.
              </p>
            ) : (
              <p className="text-[11px] text-ink-2">
                Klik kotak centang untuk membaca ringkasan Syarat dan Ketentuan sebelum menyetujui.
              </p>
            )}
          </div>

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
            <label htmlFor="otp-code" className="mb-1 block text-sm font-semibold text-ink">
              Kode OTP 6 digit
            </label>
            <p className="mb-1.5 text-[11px] text-ink-2">Kode berlaku selama 5 menit sejak dikirim.</p>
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
                <PasswordInput
                  id="fg-newpass"
                  required
                  minLength={8}
                  value={resetNewPass}
                  onChange={setResetNewPass}
                  placeholder="Minimal 8 karakter"
                />
              </div>
              <div>
                <label htmlFor="fg-newpass-conf" className="mb-1.5 block text-sm font-semibold text-ink">
                  Konfirmasi kata sandi baru
                </label>
                <PasswordInput
                  id="fg-newpass-conf"
                  required
                  minLength={8}
                  value={resetNewPassConfirm}
                  onChange={setResetNewPassConfirm}
                  placeholder="Ulangi kata sandi baru"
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
            <PasswordInput
              id="rt-pass"
              required
              minLength={8}
              value={resetNewPass}
              onChange={setResetNewPass}
              placeholder="Minimal 8 karakter"
            />
          </div>
          <div>
            <label htmlFor="rt-pass-conf" className="mb-1.5 block text-sm font-semibold text-ink">
              Konfirmasi kata sandi baru
            </label>
            <PasswordInput
              id="rt-pass-conf"
              required
              minLength={8}
              value={resetNewPassConfirm}
              onChange={setResetNewPassConfirm}
              placeholder="Ulangi kata sandi baru"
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

      {/* Mandatory Terms Review Modal before S&K Checkbox can be checked */}
      {termsModalOpen && (
        <div
          ref={termsModalRef}
          tabIndex={-1}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="terms-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setTermsModalOpen(false)
          }}
        >
          <div className="animate-beresin-pop flex w-full sm:max-w-lg max-h-[88dvh] flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl border border-line bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-soft text-brand">
                  <ShieldCheckIcon size={18} />
                </span>
                <div>
                  <h2 id="terms-modal-title" className="text-base font-bold text-ink">
                    Syarat dan Ketentuan Beresin
                  </h2>
                  <p className="text-[11px] text-ink-2">
                    Harap baca poin penting berikut sebelum menyetujui pendaftaran akun.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTermsModalOpen(false)}
                aria-label="Tutup jendela syarat dan ketentuan"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line text-ink-2 hover:bg-subtle hover:text-ink"
              >
                <CloseIcon size={15} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3 text-xs leading-relaxed text-ink-2">
              {termsMarkdown ? (
                <CleanTermsContent content={termsMarkdown} />
              ) : (
                <>
                  <div className="rounded-xl border border-line bg-canvas p-3.5 space-y-1">
                    <p className="font-bold text-ink">1. Identitas Asli & Keamanan Akun</p>
                    <p>
                      Pengguna wajib mendaftarkan nama lengkap asli sesuai KTM atau KTP yang berlaku. Akun palsu, bot, atau penyalahgunaan identitas dapat ditangguhkan oleh Admin.
                    </p>
                  </div>
                  <div className="rounded-xl border border-line bg-canvas p-3.5 space-y-1">
                    <p className="font-bold text-ink">2. Proteksi Escrow & Larangan Transaksi Luar</p>
                    <p>
                      Seluruh pembayaran dilakukan melalui sistem escrow resmi Beresin. Dana baru dilepas ke penyedia setelah pekerjaan dikonfirmasi selesai. Transaksi di luar aplikasi tidak dilindungi garansi pengembalian dana.
                    </p>
                  </div>
                  <div className="rounded-xl border border-line bg-canvas p-3.5 space-y-1">
                    <p className="font-bold text-ink">3. Layanan yang Dilarang</p>
                    <p>
                      Beresin melarang keras joki tugas, joki skripsi, joki ujian, pemalsuan dokumen, serta layanan ilegal atau melanggar etika akademik dan hukum.
                    </p>
                  </div>
                  <div className="rounded-xl border border-line bg-canvas p-3.5 space-y-1">
                    <p className="font-bold text-ink">4. Pembatalan, Sengketa & Privasi Data</p>
                    <p>
                      Perselisihan pesanan dimediasi oleh Admin berdasarkan bukti di dalam chat resmi Beresin. Data pribadi dilindungi sesuai ketentuan privasi platform.
                    </p>
                  </div>
                </>
              )}
              <p className="pt-1 text-[11px] text-ink-muted">
                Ringkasan ini mencakup akun, verifikasi identitas, pembayaran escrow, pembatalan, sengketa, layanan terlarang, sanksi, Asisten AI, dan pelindungan data pribadi. Baca versi lengkap melalui{' '}
                <a href="https://terms.beresinser.my.id" target="_blank" rel="noreferrer" className="font-semibold text-brand underline">
                  link Syarat & Ketentuan
                </a>
                .
              </p>
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 border-t border-line bg-canvas px-5 py-3.5">
              <button
                type="button"
                onClick={() => setTermsModalOpen(false)}
                className="min-h-10 rounded-xl border border-line-strong bg-surface px-4 text-xs font-semibold text-ink hover:bg-subtle"
              >
                Belum setuju
              </button>
              <button
                type="button"
                onClick={() => {
                  setSetuju(true)
                  setTermsModalOpen(false)
                  setError(null)
                }}
                className="beresin-glossy-btn min-h-10 rounded-xl px-5 text-xs font-bold text-white"
              >
                Saya Sudah Membaca & Menyetujui S&K
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
