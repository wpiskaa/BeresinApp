import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { setTokens } from './lib/api'
import { AuthProvider, useAuth } from './lib/auth-context'
import { AdminPage } from './pages/AdminPage'
import { AddressesPage } from './pages/AddressesPage'
import { AuthPage } from './pages/AuthPage'
import { CatalogPage } from './pages/CatalogPage'
import { CheckoutPage } from './pages/CheckoutPage'
import { OrdersPage } from './pages/OrdersPage'
import { PaymentPage } from './pages/PaymentPage'
import { ProfilePage } from './pages/ProfilePage'
import { ProviderPage } from './pages/ProviderPage'
import { ProviderPublicPage } from './pages/ProviderPublicPage'
import { RequestsPage } from './pages/RequestsPage'
import { ServiceDetailPage } from './pages/ServiceDetailPage'
import { TermsStatusPage } from './pages/TermsStatusPage'

const AUTH_URL = (import.meta.env.VITE_AUTH_URL as string | undefined)?.replace(/\/+$/, '') || 'https://login.beresinser.my.id'
const MAIN_URL = (import.meta.env.VITE_MAIN_URL as string | undefined)?.replace(/\/+$/, '') || 'https://beresinser.my.id'
const AUTH_HOST = new URL(AUTH_URL).host

function DomainRouteGuard() {
  useEffect(() => {
    const isAuthHost = window.location.host === AUTH_HOST
    const isAuthPath = ['/auth', '/auth/callback', '/auth/google/callback', '/reset-password'].includes(window.location.pathname)

    if (isAuthHost && window.location.pathname === '/') {
      window.location.replace(`${AUTH_URL}/auth`)
      return
    }

    if (isAuthHost && !isAuthPath) {
      window.location.replace(`${MAIN_URL}${window.location.pathname}${window.location.search}${window.location.hash}`)
      return
    }

    if (!isAuthHost && isAuthPath) {
      window.location.replace(`${AUTH_URL}${window.location.pathname}${window.location.search}${window.location.hash}`)
    }
  }, [])

  return null
}

function OAuthCallbackCatcher() {

  const location = useLocation()
  const navigate = useNavigate()
  const { refreshUser } = useAuth()

  useEffect(() => {
    const queryParams = new URLSearchParams(location.search)
    const hashRaw = location.hash.startsWith('#') ? location.hash.slice(1) : location.hash
    const hashParams = new URLSearchParams(hashRaw.includes('=') ? hashRaw : '')

    // Ignore password reset links which carry both token and email on /reset-password or /auth
    const isPasswordReset =
      location.pathname === '/reset-password' || (queryParams.has('token') && queryParams.has('email'))
    if (isPasswordReset) return

    const accessToken =
      queryParams.get('access_token') ||
      hashParams.get('access_token') ||
      (location.pathname.includes('callback') ? queryParams.get('token') || hashParams.get('token') : null)
    const refreshToken = queryParams.get('refresh_token') || hashParams.get('refresh_token')

    if (!accessToken) return

    setTokens(accessToken, refreshToken)
    window.history.replaceState({}, document.title, location.pathname)

    void (async () => {
      const signedIn = await refreshUser()
      const target = signedIn?.is_admin || signedIn?.roles?.includes('admin') ? '/admin' : '/profil'

      if (window.location.hostname === AUTH_HOST) {
        window.location.replace(`${MAIN_URL}${target}`)
        return
      }

      navigate(target, { replace: true })
    })()
  }, [location.pathname, location.search, location.hash, navigate, refreshUser])

  return null
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <DomainRouteGuard />
        <OAuthCallbackCatcher />
        <AppShell>
          <Routes>
            <Route path="/" element={<CatalogPage />} />
            <Route path="/jasa/:id" element={<ServiceDetailPage />} />
            <Route path="/pesan/:serviceId" element={<CheckoutPage />} />
            <Route path="/pembayaran/:orderId" element={<PaymentPage />} />
            <Route path="/pesanan" element={<OrdersPage />} />
            <Route path="/pesanan/:orderId" element={<OrdersPage />} />
            <Route path="/permintaan" element={<RequestsPage />} />
            <Route path="/penyedia" element={<ProviderPage />} />
            <Route path="/penyedia/:userId" element={<ProviderPublicPage />} />
            <Route path="/profil" element={<ProfilePage />} />
            <Route path="/alamat" element={<AddressesPage />} />
            <Route path="/ketentuan" element={<TermsStatusPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/auth/callback" element={<AuthPage />} />
            <Route path="/auth/google/callback" element={<AuthPage />} />
            <Route path="/reset-password" element={<AuthPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppShell>
      </BrowserRouter>
    </AuthProvider>
  )
}
