import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { apiRequest, clearTokens } from '../lib/api'
import { useAuth } from '../lib/auth-context'
import { isDemoModeEnabled, resetDemoDatabase, setDemoModeEnabled } from '../lib/demo-store'
import { AiAssistantDrawer } from './AiAssistantDrawer'
import { BrandLogo } from './BrandLogo'
import {
  BagIcon,
  BriefcaseIcon,
  ChatIcon,
  CloseIcon,
  HomeIcon,
  ListIcon,
  MenuIcon,
  MoonIcon,
  SunIcon,
  UserIcon,
} from './Icons'

const THEME_STORAGE_KEY = 'beresin_theme'
const AUTH_URL = (import.meta.env.VITE_AUTH_URL as string | undefined)?.replace(/\/+$/, '') || 'https://login.beresinser.my.id'

const DESKTOP_LINKS = [
  { to: '/', label: 'Katalog' },
  { to: '/permintaan', label: 'Permintaan' },
  { to: '/pesanan', label: 'Pesanan' },
  { to: '/penyedia', label: 'Penyedia' },
  { to: '/ketentuan', label: 'S&K & Status' },
]

function getInitialTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY)
    if (saved === 'dark' || saved === 'light') return saved
  } catch {
    // Ignore storage error
  }
  return 'light'
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user, sessionNotice, clearSessionNotice, switchRole, logout } = useAuth()
  const [aiOpen, setAiOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [roleBusy, setRoleBusy] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme)
  const location = useLocation()

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme)
    } catch {
      // Ignore storage error
    }
  }, [theme])

  function toggleTheme() {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
  }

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
  const isAdminUser = Boolean(user?.is_admin || user?.roles?.includes('admin'))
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

      {/* Top Navigation Bar (Full-Width Edge-to-Edge Frosted Glass) */}
      <header className="sticky top-0 z-30 border-b border-line/70 beresin-glass">
        <div className="flex h-16 w-full items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 lg:px-10">
          <div className="flex items-center gap-4 lg:gap-6 min-w-0">
            <Link to="/" aria-label="Beranda Beresin" className="inline-flex min-h-11 items-center shrink-0">
              <BrandLogo size={30} wordmarkClassName="text-lg sm:text-xl" />
            </Link>

            <nav aria-label="Navigasi utama" className="hidden lg:flex items-center gap-1">
              {DESKTOP_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `inline-flex min-h-10 items-center whitespace-nowrap rounded-full px-3.5 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-brand-soft font-semibold text-brand'
                        : 'text-ink-2 hover:bg-subtle hover:text-ink'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              {isAdminUser && (
                <NavLink
                  to="/admin"
                  className={({ isActive }) =>
                    `inline-flex min-h-10 items-center whitespace-nowrap rounded-full px-3.5 text-sm font-semibold transition-colors ${
                      isActive
                        ? 'bg-brand-soft text-brand'
                        : 'text-brand hover:bg-brand-soft/60'
                    }`
                  }
                >
                  Panel Admin
                </NavLink>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-pressed={theme === 'dark'}
              aria-label={theme === 'dark' ? 'Ganti ke mode siang' : 'Ganti ke mode malam'}
              title={theme === 'dark' ? 'Mode Siang' : 'Mode Malam'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line-strong bg-surface/90 text-ink hover:border-brand/40 hover:bg-brand-soft/40 transition-colors"
            >
              {theme === 'dark' ? <SunIcon size={17} className="text-amber-400" /> : <MoonIcon size={16} />}
            </button>

            <button
              type="button"
              onClick={() => setAiOpen(true)}
              className="inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-full border border-line-strong bg-surface/90 px-2.5 sm:px-3.5 text-xs sm:text-sm font-semibold text-ink hover:border-brand/40 hover:bg-brand-soft/40 transition-colors"
            >
              <ChatIcon size={16} className="text-brand" />
              <span className="sm:hidden">AI</span>
              <span className="hidden sm:inline">Asisten AI</span>
            </button>

            {user ? (
              <div className="hidden sm:flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={roleBusy}
                  onClick={() => void handleRoleToggle()}
                  className="inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-full border border-line-strong bg-canvas px-3 text-xs font-semibold text-ink hover:bg-subtle disabled:opacity-50"
                >
                  <span className="h-2 w-2 rounded-full bg-mint" aria-hidden="true" />
                  {isProviderMode ? 'Mode Penyedia' : 'Mode Pencari'}
                </button>
                <Link
                  to="/profil"
                  className="inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-surface px-3 text-xs font-semibold text-ink hover:bg-subtle"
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
                  className="inline-flex min-h-10 items-center whitespace-nowrap rounded-full px-2.5 text-xs font-semibold text-ink-2 hover:bg-subtle hover:text-ink"
                >
                  Keluar
                </button>
              </div>
            ) : (
              <Link
                to={AUTH_URL}
                className="beresin-glossy-btn hidden sm:inline-flex min-h-10 items-center rounded-full px-5 text-sm font-semibold text-white"
              >
                Masuk
              </Link>
            )}

            {/* Mobile/Tablet Menu Trigger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-sheet"
              className="inline-flex lg:hidden min-h-10 items-center gap-1 rounded-full border border-line-strong bg-surface px-2.5 sm:px-3.5 text-xs font-semibold text-ink hover:bg-subtle"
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
                  to={AUTH_URL}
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

      {/* Minimal Honest Full-Width Footer + Discreet Testing Switcher */}
      <footer className="hidden lg:block border-t border-line bg-surface/90">
        <div className="flex w-full flex-wrap items-center justify-between gap-4 px-6 lg:px-10 py-5 text-xs text-ink-2">
          <div className="flex items-center gap-3">
            <BrandLogo size={22} wordmarkClassName="text-sm" />
            <span>Marketplace jasa mahasiswa dengan lokasi fleksibel Google Maps dan proteksi escrow.</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/ketentuan" className="hover:text-ink underline-offset-4 hover:underline">
              Syarat & Ketentuan
            </Link>
            <Link to="/ketentuan#status" className="hover:text-ink underline-offset-4 hover:underline">
              Status Layanan
            </Link>
            {showModeBar && (
              <div className="flex items-center gap-2 border-l border-line pl-4">
                <button
                  type="button"
                  onClick={handleSwitchDataMode}
                  className="rounded-full border border-line-strong bg-canvas px-3 py-1 text-[11px] font-semibold text-ink hover:bg-subtle"
                >
                  {demoActive ? 'Mode Uji Coba · Pindah ke Server Live' : 'Server Live · Aktifkan Uji Coba'}
                </button>
                {demoActive && (
                  <button
                    type="button"
                    onClick={handleResetDemo}
                    className="text-[11px] font-medium text-ink-muted hover:text-ink underline"
                  >
                    Reset
                  </button>
                )}
              </div>
            )}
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
            { to: user ? '/profil' : AUTH_URL, label: user ? 'Akun' : 'Masuk', icon: UserIcon },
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
