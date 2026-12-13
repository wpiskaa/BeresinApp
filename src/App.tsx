import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { AuthProvider } from './lib/auth-context'
import { AdminPage } from './pages/AdminPage'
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

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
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
            <Route path="/ketentuan" element={<TermsStatusPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/reset-password" element={<AuthPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppShell>
      </BrowserRouter>
    </AuthProvider>
  )
}
