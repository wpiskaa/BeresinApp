import { lazy, Suspense, useEffect, useRef, type ReactElement } from 'react'
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { ErrorBoundary } from './components/ErrorBoundary'
import { FeedbackProvider } from './components/FeedbackProvider'
import { OpeningSplash } from './components/OpeningSplash'
import { LoadingState } from './components/UiStates'
import { apiRequest, extractTokensFromPayload, setTokens } from './lib/api'
import { AuthProvider, isAdminAccount, isBuyerAccount, isProviderAccount, useAuth } from './lib/auth-context'
import { AuthPage } from './pages/AuthPage'
import { CatalogPage } from './pages/CatalogPage'
import { GoogleRegisterPage } from './pages/GoogleRegisterPage'
import { needsBiodataOnboarding, OnboardingBiodataPage } from './pages/OnboardingBiodataPage'

const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })))
const AddressesPage = lazy(() => import('./pages/AddressesPage').then((m) => ({ default: m.AddressesPage })))
const CheckoutPage = lazy(() => import('./pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage })))
const OrdersPage = lazy(() => import('./pages/OrdersPage').then((m) => ({ default: m.OrdersPage })))
const PaymentPage = lazy(() => import('./pages/PaymentPage').then((m) => ({ default: m.PaymentPage })))
const ProfilePage = lazy(() => import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })))
const ProviderPage = lazy(() => import('./pages/ProviderPage').then((m) => ({ default: m.ProviderPage })))
const ProviderPublicPage = lazy(() =>
  import('./pages/ProviderPublicPage').then((m) => ({ default: m.ProviderPublicPage })),
)
const RequestsPage = lazy(() => import('./pages/RequestsPage').then((m) => ({ default: m.RequestsPage })))
const ServiceDetailPage = lazy(() =>
  import('./pages/ServiceDetailPage').then((m) => ({ default: m.ServiceDetailPage })),
)
const TermsStatusPage = lazy(() =>
  import('./pages/TermsStatusPage').then((m) => ({ default: m.TermsStatusPage })),
)
const PublicTermsPage = lazy(() =>
  import('./pages/PublicTermsPage').then((m) => ({ default: m.PublicTermsPage })),
)

const AUTH_URL =
  (import.meta.env.VITE_AUTH_URL as string | undefined)?.replace(/\/+$/, '') || 'https://login.beresinser.my.id'
const MAIN_URL =
  (import.meta.env.VITE_MAIN_URL as string | undefined)?.replace(/\/+$/, '') || 'https://beresinser.my.id'
const AUTH_HOST = new URL(AUTH_URL).hostname
const MAIN_HOST = new URL(MAIN_URL).hostname
const TERMS_HOST = (import.meta.env.VITE_TERMS_HOST as string | undefined)?.trim().toLowerCase() || 'terms.beresinser.my.id'

function extractOAuthTokens(search: string, hash: string, pathname: string) {
  const queryParams = new URLSearchParams(search)
  const hashRaw = hash.startsWith('#') ? hash.slice(1) : hash
  const hashParams = new URLSearchParams(hashRaw.includes('=') ? hashRaw : '')

  // Only reset-password tokens are non-session tokens. OAuth session tokens on
  // /profil may legitimately coexist with an email query parameter.
  const isPasswordReset = pathname === '/reset-password'
  if (isPasswordReset) return { accessToken: null, refreshToken: null }

  const tokenKeys = ['access_token', 'token', 'auth_token', 'jwt', 'sanctum_token', 'api_token', 'bearer_token']
  let accessToken: string | null = null
  for (const key of tokenKeys) {
    const found = queryParams.get(key) || hashParams.get(key)
    if (found) {
      accessToken = found
      break
    }
  }

  const refreshToken = queryParams.get('refresh_token') || hashParams.get('refresh_token') || null
  return { accessToken, refreshToken }
}

// Capture OAuth tokens synchronously BEFORE React Router renders so wildcard routes never strip query/hash
if (typeof window !== 'undefined') {
  const early = extractOAuthTokens(window.location.search, window.location.hash, window.location.pathname)
  if (early.accessToken) {
    setTokens(early.accessToken, early.refreshToken)
  }
}

const DEFAULT_TITLE = 'Beresin | Marketplace Jasa Mahasiswa Kampus'

function titleForPath(pathname: string): string {
  if (pathname === '/') return DEFAULT_TITLE
  if (pathname.startsWith('/jasa/')) return 'Detail Jasa | Beresin'
  if (pathname.startsWith('/pesan/')) return 'Formulir Pemesanan | Beresin'
  if (pathname.startsWith('/pembayaran/')) return 'Pembayaran | Beresin'
  if (pathname.startsWith('/pesanan')) return 'Pesanan Saya | Beresin'
  if (pathname === '/permintaan') return 'Permintaan Keahlian | Beresin'
  if (pathname === '/ketentuan') return 'Syarat & Ketentuan | Beresin'
  if (pathname === '/penyedia') return 'Etalase Penyedia | Beresin'
  if (pathname.startsWith('/penyedia/')) return 'Profil Penyedia | Beresin'
  if (pathname === '/profil') return 'Profil Saya | Beresin'
  if (pathname === '/alamat') return 'Alamat Saya | Beresin'
  if (pathname === '/admin') return 'Admin | Beresin'
  if (pathname === '/auth') return 'Masuk atau Daftar | Beresin'
  if (pathname === '/lengkapi-profil') return 'Lengkapi Profil | Beresin'
  if (pathname === '/register/google') return 'Daftar dengan Google | Beresin'
  if (pathname === '/reset-password') return 'Reset Kata Sandi | Beresin'
  return 'Beresin'
}

function RouteTitle() {
  const location = useLocation()

  useEffect(() => {
    document.title = titleForPath(location.pathname)
  }, [location.pathname])

  return null
}

function DomainRouteGuard() {
  const location = useLocation()

  useEffect(() => {
    const host = window.location.hostname
    if (host !== AUTH_HOST && host !== MAIN_HOST) return
    if (AUTH_HOST === MAIN_HOST) return

    const { accessToken } = extractOAuthTokens(window.location.search, window.location.hash, window.location.pathname)
    if (accessToken) return

    const isAuthHost = host === AUTH_HOST
    const isAuthPath = [
      '/auth',
      '/auth/callback',
      '/auth/google/callback',
      '/reset-password',
      '/lengkapi-profil',
    ].includes(window.location.pathname)

    if (isAuthHost && window.location.pathname === '/') {
      window.location.replace(`${AUTH_URL}/auth`)
      return
    }

    if (isAuthHost && !isAuthPath) {
      window.location.replace(`${MAIN_URL}${window.location.pathname}${window.location.search}${window.location.hash}`)
      return
    }

    // The OAuth callback is intentionally served on the main domain. Do not
    // bounce it back to the auth subdomain, or token handoff loops forever.
    if (!isAuthHost && isAuthPath && window.location.pathname !== '/auth/callback') {
      window.location.replace(`${AUTH_URL}${window.location.pathname}${window.location.search}${window.location.hash}`)
    }
  }, [location.pathname, location.search, location.hash])

  return null
}

function OAuthCallbackCatcher() {
  const location = useLocation()
  const navigate = useNavigate()
  const { refreshUser } = useAuth()
  const exchangeStarted = useRef<string | null>(null)

  useEffect(() => {
    const isGoogleCallback =
      location.pathname === '/auth/callback' || location.pathname === '/auth/google/callback'
    const code = isGoogleCallback
      ? new URLSearchParams(location.search).get('code')?.trim() || null
      : null
    const { accessToken, refreshToken } = extractOAuthTokens(location.search, location.hash, location.pathname)

    if (code) {
      // The exchange code is single-use. StrictMode can run this effect twice in
      // development, so only the first run may consume it.
      if (exchangeStarted.current === code) return
      exchangeStarted.current = code
      window.history.replaceState({}, document.title, location.pathname)
    } else {
      if (!accessToken) return

      // Preserve the legacy callback handoff for older auth servers.
      if (window.location.hostname === AUTH_HOST && AUTH_HOST !== MAIN_HOST) {
        setTokens(accessToken, refreshToken)
        const handoff = new URLSearchParams({ token: accessToken })
        if (refreshToken) handoff.set('refresh_token', refreshToken)
        window.location.replace(`${MAIN_URL}/auth/callback?${handoff.toString()}`)
        return
      }

      setTokens(accessToken, refreshToken)
      window.history.replaceState({}, document.title, location.pathname)
    }

    void (async () => {
      if (code) {
        try {
          const res = await apiRequest<Record<string, unknown>>('/auth/google/exchange', {
            method: 'POST',
            body: { code },
            skipAuthRefresh: true,
          })
          const tokens = extractTokensFromPayload(res.data)
          if (!tokens.accessToken) throw new Error('Token sesi Google tidak diterima.')
          setTokens(tokens.accessToken, tokens.refreshToken)
        } catch (err) {
          const detail =
            err instanceof Error && err.message.trim()
              ? `&detail=${encodeURIComponent(err.message.trim().slice(0, 180))}`
              : ''
          navigate(`/auth?error=google_exchange${detail}`, { replace: true })
          return
        }
      }

      // The callback token can arrive just before the auth provider's first /me request.
      // Retry before routing; never treat a transient null user as a successful login.
      let signedIn = await refreshUser()
      if (!signedIn) {
        await new Promise((resolve) => window.setTimeout(resolve, 350))
        signedIn = await refreshUser()
      }
      if (!signedIn) {
        navigate(code ? '/auth?error=google_exchange' : '/auth?error=session_sync', { replace: true })
        return
      }
      const target = isAdminAccount(signedIn)
        ? '/admin'
        : needsBiodataOnboarding(signedIn)
          ? '/lengkapi-profil'
          : '/profil'
      if (window.location.hostname === AUTH_HOST && AUTH_HOST !== MAIN_HOST) {
        window.location.replace(`${MAIN_URL}${target}`)
        return
      }
      navigate(target, { replace: true })
    })()
  }, [location.pathname, location.search, location.hash, navigate, refreshUser])

  return null
}

function OAuthCallbackPage() {
  return <PageFallback />
}

function PageFallback() {
  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-6 lg:px-10">
      <LoadingState label="Menyiapkan halaman..." />
    </div>
  )
}

function NotFoundPage() {
  useEffect(() => {
    document.title = 'Halaman Tidak Ditemukan | Beresin'
  }, [])

  return (
    <div className="mx-auto flex min-h-[60vh] w-full max-w-2xl flex-col items-center justify-center px-4 py-12 text-center">
      <p className="text-sm font-bold uppercase tracking-widest text-brand">404</p>
      <h1 className="mt-3 text-2xl font-bold text-ink">Halaman tidak ditemukan</h1>
      <p className="mt-3 text-sm leading-6 text-ink-2">
        Alamat yang kamu buka tidak tersedia atau sudah dipindahkan. Periksa kembali URL atau kembali ke katalog.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex min-h-11 items-center rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark"
      >
        Kembali ke katalog
      </Link>
    </div>
  )
}

function RoleRoute({ role, children }: { role: 'user' | 'jasa' | 'admin'; children: ReactElement }) {
  const { user, loading } = useAuth()

  if (loading) return <PageFallback />
  if (!user) return <Navigate to="/auth" replace />

  const allowed = role === 'admin' ? isAdminAccount(user) : role === 'jasa' ? isProviderAccount(user) : isBuyerAccount(user)
  if (!allowed) return <Navigate to={role === 'jasa' ? '/' : '/penyedia'} replace />
  return children
}

function MainRoutesWithShell() {
  const { user, loading } = useAuth()
  const location = useLocation()

  // Keep newly registered non-admin users outside the lobby until biodata is completed
  if (!loading && user && needsBiodataOnboarding(user)) {
    const allowedOutside = ['/lengkapi-profil', '/register/google', '/auth', '/ketentuan']
    if (!allowedOutside.includes(location.pathname)) {
      return <Navigate to="/lengkapi-profil" replace />
    }
  }

  if (location.pathname === '/register/google') {
    return <GoogleRegisterPage />
  }

  if (location.pathname === '/lengkapi-profil') {
    return <OnboardingBiodataPage />
  }

  return (
    <AppShell>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/" element={<CatalogPage />} />
          <Route path="/jasa/:id" element={<ServiceDetailPage />} />
          <Route path="/pesan/:serviceId" element={<RoleRoute role="user"><CheckoutPage /></RoleRoute>} />
          <Route path="/pembayaran/:orderId" element={<RoleRoute role="user"><PaymentPage /></RoleRoute>} />
          <Route path="/pesanan" element={<OrdersPage />} />
          <Route path="/pesanan/:orderId" element={<OrdersPage />} />
          <Route path="/permintaan" element={<RoleRoute role="user"><RequestsPage /></RoleRoute>} />
          <Route path="/penyedia" element={<RoleRoute role="jasa"><ProviderPage /></RoleRoute>} />
          <Route path="/penyedia/:userId" element={<ProviderPublicPage />} />
          <Route path="/profil" element={<ProfilePage />} />
          <Route path="/alamat" element={<AddressesPage />} />
          <Route path="/ketentuan" element={<TermsStatusPage />} />
          <Route path="/legal" element={<Navigate to="/ketentuan" replace />} />
          <Route path="/admin" element={<RoleRoute role="admin"><AdminPage /></RoleRoute>} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/auth/callback" element={<OAuthCallbackPage />} />
          <Route path="/auth/google/callback" element={<AuthPage />} />
          <Route path="/reset-password" element={<AuthPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </AppShell>
  )
}

export default function App() {
  if (window.location.hostname === TERMS_HOST)
    return (
      <Suspense fallback={<PageFallback />}>
        <PublicTermsPage />
      </Suspense>
    )

  return (
    <ErrorBoundary>
      <OpeningSplash />
      <AuthProvider>
        <FeedbackProvider>
          <BrowserRouter>
            <RouteTitle />
            <DomainRouteGuard />
            <OAuthCallbackCatcher />
            {window.location.hostname === AUTH_HOST && AUTH_HOST !== MAIN_HOST ? (
              <Suspense fallback={<PageFallback />}>
                <Routes>
                  <Route path="/auth" element={<AuthPage />} />
                  <Route path="/auth/callback" element={<OAuthCallbackPage />} />
                  <Route path="/auth/google/callback" element={<AuthPage />} />
                  <Route path="/reset-password" element={<AuthPage />} />
                  <Route path="/register/google" element={<GoogleRegisterPage />} />
                  <Route path="/lengkapi-profil" element={<OnboardingBiodataPage />} />
                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </Suspense>
            ) : (
              <MainRoutesWithShell />
            )}
          </BrowserRouter>
        </FeedbackProvider>
      </AuthProvider>
    </ErrorBoundary>
  )
}
