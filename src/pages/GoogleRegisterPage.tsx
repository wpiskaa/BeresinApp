import { useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { BrandLogo } from '../components/BrandLogo'
import { useFeedback } from '../components/FeedbackProvider'
import { BagIcon, BriefcaseIcon, CheckIcon, ShieldCheckIcon } from '../components/Icons'
import { apiRequest, extractTokensFromPayload, setTokens } from '../lib/api'
import { isAdminAccount, useAuth } from '../lib/auth-context'
import { needsBiodataOnboarding } from './OnboardingBiodataPage'

export function GoogleRegisterPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { refreshUser } = useAuth()
  const { toast } = useFeedback()

  const state = (searchParams.get('state') || '').trim()
  const [role, setRole] = useState<'pencari' | 'penyedia'>('pencari')
  const [setuju, setSetuju] = useState(false)
  const [busy, setBusy] = useState(false)
  const submitLock = useRef(false)
  const [error, setError] = useState<string | null>(null)

  async function handleComplete(e: React.FormEvent) {
    e.preventDefault()
    if (busy || submitLock.current) return
    if (!state || state.length !== 64) {
      setError('Tautan pendaftaran Google sudah tidak valid atau kedaluwarsa. Silakan ulangi Masuk dengan Google.')
      return
    }
    if (!setuju) {
      setError('Silakan centang persetujuan Syarat dan Ketentuan Beresin terlebih dahulu.')
      return
    }

    submitLock.current = true
    setBusy(true)
    setError(null)
    try {
      const termsRes = await apiRequest<{ id?: string }>('/terms/current')
      if (!termsRes.data?.id) {
        throw new Error('Syarat dan Ketentuan terbaru belum dapat dimuat.')
      }
      const res = await apiRequest<Record<string, unknown>>('/auth/google/register', {
        method: 'POST',
        body: { state, role, terms_version_id: termsRes.data.id, setuju: true },
        skipAuthRefresh: true,
      })
      const { accessToken, refreshToken } = extractTokensFromPayload(res.data)
      if (!accessToken) {
        setError('Registrasi berhasil, tetapi token sesi tidak diterima. Silakan coba masuk kembali.')
        return
      }
      setTokens(accessToken, refreshToken)
      if (role === 'penyedia') {
        await apiRequest('/auth/role', { method: 'POST', body: { role: 'jasa' } })
      }
      const signedIn = await refreshUser()
      toast(res.message || 'Registrasi Google berhasil!', 'success')

      if (isAdminAccount(signedIn)) {
        navigate('/admin', { replace: true })
      } else if (needsBiodataOnboarding(signedIn)) {
        navigate('/lengkapi-profil', { replace: true })
      } else {
        navigate(role === 'penyedia' ? '/penyedia' : '/', { replace: true })
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal menyelesaikan pendaftaran Google. Sesi state mungkin sudah kedaluwarsa, silakan coba login Google ulang.',
      )
    } finally {
      submitLock.current = false
      setBusy(false)
    }
  }

  return (
    <div className="min-h-dvh flex flex-col bg-canvas text-ink">
      <header className="border-b border-line bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-3xl items-center justify-between px-4 sm:px-6">
          <Link to="/" aria-label="Beranda Beresin" className="inline-flex min-h-11 items-center">
            <BrandLogo size={28} wordmarkClassName="text-lg" />
          </Link>
          <Link
            to="/auth"
            className="inline-flex min-h-9 items-center rounded-full border border-line-strong bg-surface px-3.5 text-xs font-semibold text-ink-2 hover:bg-subtle hover:text-ink"
          >
            Kembali ke Masuk
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-lg space-y-6">
          <ol className="flex items-center justify-center gap-3 text-xs font-semibold">
            <li className="inline-flex items-center gap-1.5 text-brand">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand text-white">
                <CheckIcon size={13} />
              </span>
              <span>Akun Google Terhubung</span>
            </li>
            <span className="h-px w-8 bg-brand/40" aria-hidden="true" />
            <li className="inline-flex items-center gap-1.5 text-ink">
              <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-brand bg-brand-soft text-[11px] font-bold text-brand">
                2
              </span>
              <span>Pilih Peran Awal</span>
            </li>
          </ol>

          <section className="rounded-2xl border border-line bg-surface p-5 sm:p-8 shadow-sm space-y-6">
            <div className="flex items-start gap-3.5 border-b border-line pb-5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand">
                <ShieldCheckIcon size={22} />
              </span>
              <div className="space-y-1">
                <h1 className="text-xl font-bold tracking-tight text-ink">Selesaikan Pendaftaran Google</h1>
                <p className="text-xs sm:text-sm leading-relaxed text-ink-2">
                  Pilih peran awalmu di Beresin. Satu akun tetap dapat berpindah antara Pencari dan Penyedia kapan saja lewat menu Pengaturan.
                </p>
              </div>
            </div>

            {!state ? (
              <div className="space-y-4">
                <div role="alert" className="rounded-xl bg-err-bg px-4 py-3 text-xs font-medium text-err-text">
                  Kode sesi pendaftaran Google tidak ditemukan atau sudah kedaluwarsa.
                </div>
                <Link
                  to="/auth"
                  className="beresin-glossy-btn inline-flex min-h-11 w-full items-center justify-center rounded-xl text-sm font-bold text-white"
                >
                  Ulangi Masuk dengan Google
                </Link>
              </div>
            ) : (
              <form onSubmit={handleComplete} className="space-y-5">
                {error && (
                  <div role="alert" className="rounded-xl bg-err-bg px-4 py-3 text-xs font-medium text-err-text">
                    {error}
                  </div>
                )}

                <fieldset className="space-y-2.5">
                  <legend className="text-xs font-bold uppercase tracking-wide text-ink-muted">
                    Pilih peran awal
                  </legend>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setRole('pencari')}
                      aria-pressed={role === 'pencari'}
                      className={`flex flex-col items-start gap-2 rounded-2xl border-2 p-4 text-left transition-all ${
                        role === 'pencari'
                          ? 'border-brand bg-brand-soft/50 shadow-xs'
                          : 'border-line bg-canvas hover:border-brand/40'
                      }`}
                    >
                      <span
                        className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                          role === 'pencari' ? 'bg-brand text-white' : 'bg-surface text-brand border border-line'
                        }`}
                      >
                        <BagIcon size={18} />
                      </span>
                      <div>
                        <p className="text-sm font-bold text-ink">Pencari Keahlian</p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-ink-2">
                          Cari dan pesan keahlian mahasiswa di sekitarmu dengan proteksi escrow.
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setRole('penyedia')}
                      aria-pressed={role === 'penyedia'}
                      className={`flex flex-col items-start gap-2 rounded-2xl border-2 p-4 text-left transition-all ${
                        role === 'penyedia'
                          ? 'border-brand bg-brand-soft/50 shadow-xs'
                          : 'border-line bg-canvas hover:border-brand/40'
                      }`}
                    >
                      <span
                        className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                          role === 'penyedia' ? 'bg-brand text-white' : 'bg-surface text-brand border border-line'
                        }`}
                      >
                        <BriefcaseIcon size={18} />
                      </span>
                      <div>
                        <p className="text-sm font-bold text-ink">Penyedia Keahlian</p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-ink-2">
                          Buka etalase keahlianmu, terima orderan, dan cairkan saldo dengan aman.
                        </p>
                      </div>
                    </button>
                  </div>
                </fieldset>

                <label className="flex items-start gap-2.5 rounded-xl border border-line bg-canvas p-3.5 text-xs leading-relaxed text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={setuju}
                    onChange={(e) => setSetuju(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-brand"
                  />
                  <span>
                    Saya menyetujui{' '}
                    <a href="https://terms.beresinser.my.id" target="_blank" rel="noreferrer" className="font-semibold text-brand underline">
                      Syarat dan Ketentuan Beresin
                    </a>{' '}
                    termasuk perlindungan escrow dan larangan transaksi di luar aplikasi.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={busy}
                  className="beresin-glossy-btn min-h-12 w-full rounded-xl text-sm font-bold text-white disabled:opacity-50"
                >
                  {busy ? 'Menyelesaikan pendaftaran...' : 'Lanjutkan Pendaftaran'}
                </button>
              </form>
            )}
          </section>
        </div>
      </main>
    </div>
  )
}
