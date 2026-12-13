import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { apiRequest, clearTokens } from '../lib/api'
import { useAuth } from '../lib/auth-context'
import { isDemoModeEnabled, resetDemoDatabase, setDemoModeEnabled } from '../lib/demo-store'
import { AiAssistantDrawer } from './AiAssistantDrawer'
import { BrandLogo } from './BrandLogo'
import { BagIcon, BriefcaseIcon, ChatIcon, HomeIcon, ListIcon, MenuIcon, UserIcon, CloseIcon } from './Icons'

const DESKTOP_LINKS = [
  { to: '/', label: 'Katalog' },
  { to: '/permintaan', label: 'Permintaan' },
  { to: '/pesanan', label: 'Pesanan' },
  { to: '/penyedia', label: 'Penyedia' },
  { to: '/ketentuan', label: 'S&K & Status' },
  { to: '/admin', label: 'Admin' },
]

export function AppShell({ children }: { children: ReactNode }) {
  const { user, sessionNotice, clearSessionNotice, switchRole, logout } = useAuth()
  const [aiOpen, setAiOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [roleBusy, setRoleBusy] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const location = useLocation()

  useEffect(() => {
    if (!user) {
      setUnreadCount(0)
      return
    }
    let active = true
    const fetchUnread = async () => {
      try {
        const res = await apiRequest<{ belum_dibaca?: number }>('/notifications/unread-count')
        if (active && typeof res.data?.belum_dibaca === 'number') {
          setUnreadCount(res.data.belum_dibaca)
        }
      } catch {
        // Ignore transient badge error
      }
    }
    void fetchUnread()
    const timer = window.setInterval(() => void fetchUnread(), 30000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [user, location.pathname])

  const activeOrderMatch = location.pathname.match(/^\/pesanan\/([^/]+)/)
  const activeOrderId = activeOrderMatch ? activeOrderMatch[1] : undefined
  const isProviderMode = user?.role_aktif === 'jasa'
  const showModeBar = import.meta.env.VITE_DEMO_MODE !== 'false'
  const demoActive = isDemoModeEnabled()

  function handleSwitchDataMode() {
    clearTokens()
    setDemoModeEnabled(!demoActive)
    window.location.reload()
  }

  function handleResetDemo() {
    clearTokens()
    resetDemoDatabase()
    window.location.reload()
  }

  async function handleRoleToggle() {
    if (!user || roleBusy) return
    setRoleBusy(true)
    try {
      await switchRole(isProviderMode ? 'user' : 'jasa')
    } finally {
      setRoleBusy(false)
    }
  }

  return (
    <div className="min-h-dvh flex flex-col bg-canvas text-ink">
      {/* R-32: Skip link for keyboard navigation */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-brand focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white"
      >
        Langsung ke konten utama
      </a>

      {/* Honest Mode Switcher Utility Strip (hidden automatically when VITE_DEMO_MODE=false in production) */}
      {showModeBar && (
        <div className="border-b border-line bg-ink text-white">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs sm:px-6">
            <div className="flex items-center gap-2">
              <span
                className={`h-2 w-2 rounded-full ${demoActive ? 'bg-mint' : 'bg-[#D6D3D1]'}`}
                aria-hidden="true"
              />
              <span>
                {demoActive
                  ? 'Mode Uji Coba Aktif (data dummy interaktif untuk simulasi penuh)'
                  : 'Terhubung ke Server Live (/api/v1)'}
              </span>
            </div>
            <div className="flex items-center gap-3">
              {demoActive && (
                <button
                  type="button"
                  onClick={handleResetDemo}
                  className="text-xs font-medium text-[#D6D3D1] underline underline-offset-2 hover:text-white"
                >
                  Reset data uji
                </button>
              )}
              <button
                type="button"
                onClick={handleSwitchDataMode}
                className="rounded-md bg-white/15 px-2.5 py-1 text-xs font-semibold text-white hover:bg-white/25"
              >
                {demoActive ? 'Pindah ke Server Live' : 'Aktifkan Mode Uji Coba'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link to="/" aria-label="Beranda Beresin" className="inline-flex min-h-11 items-center">
              <BrandLogo size={32} />
            </Link>

            <nav aria-label="Navigasi utama" className="hidden lg:flex items-center gap-1">
              {DESKTOP_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-brand-soft font-semibold text-brand'
                        : 'text-ink-2 hover:bg-subtle hover:text-ink'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAiOpen(true)}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line-strong bg-surface px-3 text-xs sm:text-sm font-semibold text-ink hover:bg-subtle"
            >
              <ChatIcon size={16} className="text-brand" />
              <span>Asisten AI</span>
            </button>

            {user ? (
              <div className="hidden sm:flex items-center gap-2">
                <button
                  type="button"
                  disabled={roleBusy}
                  onClick={() => void handleRoleToggle()}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-line-strong bg-canvas px-3 text-xs font-semibold text-ink hover:bg-subtle disabled:opacity-50"
                >
                  <span className="h-2 w-2 rounded-full bg-mint" aria-hidden="true" />
                  {isProviderMode ? 'Mode Penyedia' : 'Mode Pencari'}
                </button>
                <Link
                  to="/profil"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-ink hover:bg-subtle"
                >
                  <UserIcon size={15} />
                  <span>Akun</span>
                  {unreadCount > 0 && (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1.5 text-[10px] font-bold text-white">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </Link>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="inline-flex min-h-11 items-center rounded-lg px-2.5 text-xs font-semibold text-ink-2 hover:bg-subtle hover:text-ink"
                >
                  Keluar
                </button>
              </div>
            ) : (
              <Link
                to="/auth"
                className="hidden sm:inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark"
              >
                Masuk
              </Link>
            )}

            {/* Mobile/Tablet Menu Trigger (labelled for discoverability) */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-sheet"
              className="inline-flex lg:hidden min-h-11 items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 text-xs font-semibold text-ink hover:bg-subtle"
            >
              {mobileMenuOpen ? <CloseIcon size={16} /> : <MenuIcon size={16} />}
              <span>Menu</span>
            </button>
          </div>
        </div>

        {/* Collapsible Menu Sheet for mobile/tablet secondary destinations */}
        {mobileMenuOpen && (
          <div id="mobile-nav-sheet" className="border-t border-line bg-surface px-4 py-3 lg:hidden">
            <nav aria-label="Menu tambahan" className="grid grid-cols-2 gap-2">
              {DESKTOP_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium ${
                      isActive ? 'bg-brand-soft font-semibold text-brand' : 'text-ink-2 hover:bg-subtle'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              {user ? (
                <>
                  <Link
                    to="/profil"
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex min-h-11 items-center justify-between rounded-lg border border-line px-3 text-sm font-semibold text-ink"
                  >
                    <span>Akun & Notifikasi</span>
                    {unreadCount > 0 && (
                      <span className="rounded-full bg-brand px-2 py-0.5 text-[10px] font-bold text-white">
                        {unreadCount}
                      </span>
                    )}
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      void handleRoleToggle()
                      setMobileMenuOpen(false)
                    }}
                    className="inline-flex min-h-11 items-center rounded-lg border border-line px-3 text-sm font-semibold text-ink"
                  >
                    Ganti ke {isProviderMode ? 'Pencari' : 'Penyedia'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void logout()
                      setMobileMenuOpen(false)
                    }}
                    className="col-span-2 inline-flex min-h-11 items-center justify-center rounded-lg border border-line px-3 text-sm font-semibold text-err-text"
                  >
                    Keluar ({user.nama})
                  </button>
                </>
              ) : (
                <Link
                  to="/auth"
                  onClick={() => setMobileMenuOpen(false)}
                  className="col-span-2 inline-flex min-h-11 items-center justify-center rounded-lg bg-brand px-4 text-sm font-semibold text-white"
                >
                  Masuk atau Daftar Akun
                </Link>
              )}
            </nav>
          </div>
        )}
      </header>

      {/* Main Content (bottom padding reserves space for mobile bottom nav so nothing is covered) */}
      <main id="main-content" className="flex-1 pb-24 lg:pb-12">
        {sessionNotice && (
          <div className="border-b border-line bg-wait-bg">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 text-xs font-medium text-wait-text sm:px-6">
              <span>{sessionNotice}</span>
              <button
                type="button"
                onClick={clearSessionNotice}
                className="font-semibold underline hover:text-ink"
              >
                Tutup
              </button>
            </div>
          </div>
        )}
        {children}
      </main>

      {/* Minimal Honest Footer (no 4-column template filler R-05) */}
      <footer className="hidden lg:block border-t border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-6 text-xs text-ink-2">
          <div className="flex items-center gap-3">
            <BrandLogo size={22} wordmarkClassName="text-sm" />
            <span>Marketplace jasa mahasiswa satu kampus (radius 3 km) dengan escrow payment gateway.</span>
          </div>
          <div className="flex items-center gap-5">
            <Link to="/ketentuan" className="hover:text-ink underline-offset-4 hover:underline">
              Syarat & Ketentuan
            </Link>
            <Link to="/ketentuan#status" className="hover:text-ink underline-offset-4 hover:underline">
              Status Layanan
            </Link>
            <Link to="/admin" className="hover:text-ink underline-offset-4 hover:underline">
              Panel Admin
            </Link>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation (5 primary destinations, >=44px targets, safe area) */}
      <nav
        aria-label="Navigasi bawah"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <div className="grid grid-cols-5">
          {[
            { to: '/', label: 'Katalog', icon: HomeIcon },
            { to: '/permintaan', label: 'Minta', icon: ListIcon },
            { to: '/pesanan', label: 'Pesanan', icon: BagIcon },
            { to: '/penyedia', label: 'Penyedia', icon: BriefcaseIcon },
            { to: user ? '/profil' : '/auth', label: user ? 'Akun' : 'Masuk', icon: UserIcon },
          ].map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                  isActive ? 'font-bold text-brand' : 'text-ink-2'
                }`
              }
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>

      <AiAssistantDrawer open={aiOpen} onClose={() => setAiOpen(false)} orderId={activeOrderId} />
    </div>
  )
}
