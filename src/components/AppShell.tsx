import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { apiRequest, formatDateWib, resolveMediaUrl } from '../lib/api'
import { useAuth } from '../lib/auth-context'
import { AiAssistantDrawer } from './AiAssistantDrawer'
import { BrandLogo } from './BrandLogo'
import { useFeedback } from './FeedbackProvider'
import { QuickChatPopover } from './QuickChatPopover'
import {
  BagIcon,
  BellIcon,
  BriefcaseIcon,
  CloseIcon,
  HomeIcon,
  ListIcon,
  MenuIcon,
  MoonIcon,
  PinIcon,
  SettingsIcon,
  SunIcon,
  UserIcon,
} from './Icons'

const THEME_STORAGE_KEY = 'beresin_theme_v2'
const RAW_AUTH_URL = (import.meta.env.VITE_AUTH_URL as string | undefined)?.replace(/\/+$/, '') || 'https://login.beresinser.my.id'
const MAIN_URL = (import.meta.env.VITE_MAIN_URL as string | undefined)?.replace(/\/+$/, '') || 'https://beresinser.my.id'
const IS_LOCAL_HOST =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
const AUTH_URL = IS_LOCAL_HOST ? '/auth' : RAW_AUTH_URL
const IS_EXTERNAL_AUTH_URL = !IS_LOCAL_HOST && /^https?:\/\//i.test(AUTH_URL)
const IS_AUTH_HOST =
  IS_EXTERNAL_AUTH_URL &&
  typeof window !== 'undefined' &&
  window.location.hostname === new URL(AUTH_URL).hostname

const DESKTOP_LINKS = [
  { to: '/', label: 'Katalog' },
  { to: '/permintaan', label: 'Permintaan' },
  { to: '/pesanan', label: 'Pesanan' },
  { to: '/penyedia', label: 'Penyedia' },
]

interface QuickNotification {
  id: string
  judul?: string
  isi?: string
  pesan?: string
  dibaca_pada?: string | null
  created_at?: string
}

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
  const { confirm, toast } = useFeedback()
  const [aiOpen, setAiOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)
  const [avatarFailed, setAvatarFailed] = useState(false)
  const avatarSrc = !avatarFailed ? resolveMediaUrl(user?.foto_url) : null
  const [roleBusy, setRoleBusy] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const [recentNotifs, setRecentNotifs] = useState<QuickNotification[]>([])
  const [loadingNotifs, setLoadingNotifs] = useState(false)
  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme)
  const location = useLocation()
  const headerActionsRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme)
    } catch {
      // Ignore storage error
    }
  }, [theme])

  useEffect(() => {
    setAvatarFailed(false)
  }, [user?.foto_url])

  useEffect(() => {
    setSettingsOpen(false)
    setNotifOpen(false)
    setChatOpen(false)
    setMobileMenuOpen(false)
  }, [location.pathname])

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (headerActionsRef.current && !headerActionsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false)
        setNotifOpen(false)
        setChatOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSettingsOpen(false)
        setNotifOpen(false)
        setChatOpen(false)
        setMobileMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  useEffect(() => {
    if (!user) {
      setUnreadCount(0)
      setRecentNotifs([])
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

  async function toggleNotifPopover() {
    const next = !notifOpen
    setNotifOpen(next)
    setSettingsOpen(false)
    setChatOpen(false)
    if (next && user) {
      setLoadingNotifs(true)
      try {
        const res = await apiRequest<QuickNotification[]>('/notifications', { query: { per_page: 8 } })
        if (Array.isArray(res.data)) setRecentNotifs(res.data)
      } catch {
        // Keep prior list
      } finally {
        setLoadingNotifs(false)
      }
    }
  }

  async function markAllRead() {
    if (!user) return
    try {
      await apiRequest('/notifications/read-all', { method: 'POST' })
      setUnreadCount(0)
      setRecentNotifs((prev) =>
        prev.map((n) => ({ ...n, dibaca_pada: n.dibaca_pada || new Date().toISOString() })),
      )
    } catch {
      // Ignore transient error
    }
  }

  function toggleTheme() {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark'
      toast(next === 'dark' ? 'Mode Malam diaktifkan.' : 'Mode Siang diaktifkan.', 'info')
      return next
    })
  }

  const activeOrderMatch = location.pathname.match(/^\/pesanan\/([^/]+)/)
  const activeOrderId = activeOrderMatch ? activeOrderMatch[1] : undefined
  const isProviderMode = user?.role_aktif === 'jasa'
  const isAdminUser = Boolean(user?.is_admin || user?.roles?.includes('admin'))

  async function handleRoleToggle() {
    if (!user || roleBusy) return
    setRoleBusy(true)
    try {
      const nextRole = isProviderMode ? 'user' : 'jasa'
      await switchRole(nextRole)
      toast(nextRole === 'jasa' ? 'Beralih ke Mode Penyedia.' : 'Beralih ke Mode Pencari.', 'success')
    } finally {
      setRoleBusy(false)
    }
  }

  async function handleConfirmLogout() {
    setSettingsOpen(false)
    const ok = await confirm({
      title: 'Keluar dari akun Beresin?',
      description: 'Kamu perlu masuk kembali untuk mengakses pesanan, chat penyedia, dan saldo.',
      confirmLabel: 'Ya, Keluar',
      cancelLabel: 'Batal',
      danger: true,
    })
    if (!ok) return
    await logout()
    toast('Berhasil keluar dari akun.', 'info')
  }

  return (
    <div className="min-h-dvh flex flex-col bg-canvas text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-brand focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white"
      >
        Langsung ke konten utama
      </a>

      {/* Clean Full-Width Frosted Navbar */}
      <header className="sticky top-0 z-30 border-b border-line/70 beresin-glass">
        <div className="flex h-16 w-full items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 lg:px-10">
          <div className="flex items-center gap-4 lg:gap-6 min-w-0">
            <Link to="/" aria-label="Beranda Beresin" className="inline-flex min-h-11 items-center shrink-0">
              <BrandLogo size={30} wordmarkClassName="text-lg sm:text-xl" />
            </Link>

            <nav aria-label="Navigasi utama" className="hidden lg:flex items-center gap-1">
              {DESKTOP_LINKS.map((item) => {
                const target = IS_AUTH_HOST ? `${MAIN_URL}${item.to}` : item.to

                return IS_AUTH_HOST ? (
                  <a
                    key={item.to}
                    href={target}
                    className="inline-flex min-h-10 items-center whitespace-nowrap rounded-full px-3.5 text-sm font-medium text-ink-2 transition-colors hover:bg-subtle hover:text-ink"
                  >
                    {item.label}
                  </a>
                ) : (
                <NavLink
                  key={item.to}
                  to={target}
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
                )
              })}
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

          {/* Compact Right Controls: Quick Chat + Notifications Bell + Settings Menu + Login */}
          <div ref={headerActionsRef} className="relative flex items-center gap-2 shrink-0">
            {/* Real-Time Quick Chat Popover */}
            <QuickChatPopover
              open={chatOpen}
              onToggle={() => {
                setChatOpen((v) => !v)
                setNotifOpen(false)
                setSettingsOpen(false)
              }}
              onClose={() => setChatOpen(false)}
            />

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => void toggleNotifPopover()}
                aria-expanded={notifOpen}
                aria-label="Notifikasi"
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-line-strong bg-surface/90 text-ink hover:border-brand/40 hover:bg-brand-soft/40 transition-colors"
              >
                <BellIcon size={18} />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold text-white">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  role="region"
                  aria-label="Daftar notifikasi terbaru"
                  className="absolute right-0 mt-2 w-[310px] sm:w-[360px] overflow-hidden rounded-2xl border border-line bg-surface shadow-xl z-50"
                >
                  <div className="flex items-center justify-between border-b border-line px-4 py-3">
                    <p className="text-sm font-bold text-ink">Notifikasi</p>
                    {user && unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => void markAllRead()}
                        className="text-xs font-semibold text-brand hover:underline"
                      >
                        Tandai semua dibaca
                      </button>
                    )}
                  </div>

                  {!user ? (
                    <div className="p-4 space-y-3 text-xs text-ink-2">
                      <p>Masuk ke akunmu untuk melihat pembaruan pesanan, pembayaran escrow, dan pesan baru.</p>
                      <Link
                        to={AUTH_URL}
                        onClick={() => setNotifOpen(false)}
                        className="inline-flex min-h-9 items-center rounded-full bg-brand px-4 font-semibold text-white"
                      >
                        Masuk sekarang
                      </Link>
                    </div>
                  ) : loadingNotifs ? (
                    <p className="p-4 text-xs text-ink-2">Memuat notifikasi...</p>
                  ) : recentNotifs.length === 0 ? (
                    <p className="p-4 text-xs text-ink-2">Belum ada notifikasi baru.</p>
                  ) : (
                    <ul className="max-h-72 divide-y divide-line overflow-y-auto">
                      {recentNotifs.map((n) => (
                        <li
                          key={n.id}
                          className={`px-4 py-3 text-xs space-y-0.5 ${n.dibaca_pada ? '' : 'bg-brand-soft/40'}`}
                        >
                          <p className="font-semibold text-ink">{n.judul || 'Pemberitahuan'}</p>
                          <p className="text-ink-2 line-clamp-2">{n.isi || n.pesan || '-'}</p>
                          <p className="text-[10px] text-ink-muted">{formatDateWib(n.created_at)}</p>
                        </li>
                      ))}
                    </ul>
                  )}

                  {user && (
                    <div className="border-t border-line bg-canvas px-4 py-2.5 text-center">
                      <Link
                        to="/profil"
                        onClick={() => setNotifOpen(false)}
                        className="text-xs font-semibold text-brand hover:underline"
                      >
                        Kelola semua notifikasi & preferensi
                      </Link>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Settings Dropdown (holds Profile, Role Switch, Theme Switch, S&K & Status, Logout) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setSettingsOpen((v) => !v)
                  setNotifOpen(false)
                  setChatOpen(false)
                }}
                aria-expanded={settingsOpen}
                aria-label="Pengaturan dan akun"
                title="Pengaturan"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line-strong bg-surface/90 text-ink hover:border-brand/40 hover:bg-brand-soft/40 transition-colors active:scale-95"
              >
                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt={user?.nama || 'Foto profil'}
                    onError={() => setAvatarFailed(true)}
                    className="h-8 w-8 rounded-full object-cover"
                  />
                ) : (
                  <SettingsIcon size={18} />
                )}
              </button>

              {settingsOpen && (
                <div
                  role="menu"
                  aria-label="Menu pengaturan"
                  className="absolute right-0 mt-2 w-64 overflow-hidden rounded-2xl border border-line bg-surface shadow-xl z-50"
                >
                  {user && (
                    <div className="flex items-center gap-3 border-b border-line bg-canvas px-4 py-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-subtle text-xs font-bold text-ink">
                        {avatarSrc ? (
                          <img
                            src={avatarSrc}
                            alt={user.nama}
                            onError={() => setAvatarFailed(true)}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span>{user.nama?.slice(0, 2).toUpperCase() || 'BR'}</span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-ink">{user.nama}</p>
                        <p className="truncate text-[11px] text-ink-2">{user.email}</p>
                      </div>
                    </div>
                  )}

                  <div className="p-2 space-y-1 text-xs">
                    {user && (
                      <>
                        <Link
                          to="/profil"
                          onClick={() => setSettingsOpen(false)}
                          className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 font-semibold text-ink hover:bg-subtle"
                        >
                          <UserIcon size={15} className="text-brand" />
                          <span>Profil & Foto</span>
                        </Link>

                        <button
                          type="button"
                          disabled={roleBusy}
                          onClick={() => void handleRoleToggle()}
                          className="flex min-h-10 w-full items-center justify-between rounded-xl px-3 font-semibold text-ink hover:bg-subtle disabled:opacity-50"
                        >
                          <span className="flex items-center gap-2.5">
                            <span className="h-2 w-2 rounded-full bg-mint" aria-hidden="true" />
                            <span>{isProviderMode ? 'Mode Penyedia' : 'Mode Pencari'}</span>
                          </span>
                          <span className="text-[11px] text-brand">Ganti</span>
                        </button>
                      </>
                    )}

                    <Link
                      to="/alamat"
                      onClick={() => setSettingsOpen(false)}
                      className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 font-semibold text-ink hover:bg-subtle"
                    >
                      <PinIcon size={15} className="text-brand" />
                      <span>Alamat Saya</span>
                    </Link>

                    <button
                      type="button"
                      onClick={toggleTheme}
                      className="flex min-h-10 w-full items-center justify-between rounded-xl px-3 font-semibold text-ink hover:bg-subtle"
                    >
                      <span className="flex items-center gap-2.5">
                        {theme === 'dark' ? (
                          <SunIcon size={15} className="text-amber-400" />
                        ) : (
                          <MoonIcon size={15} className="text-ink-2" />
                        )}
                        <span>{theme === 'dark' ? 'Mode Malam' : 'Mode Siang'}</span>
                      </span>
                      <span className="text-[11px] text-brand">Ubah</span>
                    </button>

                    <Link
                      to="/ketentuan"
                      onClick={() => setSettingsOpen(false)}
                      className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 font-semibold text-ink hover:bg-subtle"
                    >
                      <span>S&K & Status Layanan</span>
                    </Link>

                    {isAdminUser && (
                      <Link
                        to="/admin"
                        onClick={() => setSettingsOpen(false)}
                        className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 font-semibold text-brand hover:bg-brand-soft/60"
                      >
                        <span>Panel Admin</span>
                      </Link>
                    )}

                    <div className="my-1 border-t border-line" />

                    {user ? (
                      <button
                        type="button"
                        onClick={() => void handleConfirmLogout()}
                        className="flex min-h-10 w-full items-center rounded-xl px-3 font-semibold text-err-text hover:bg-err-bg"
                      >
                        Keluar
                      </button>
                    ) : (
                      <Link
                        to={AUTH_URL}
                        onClick={() => setSettingsOpen(false)}
                        className="flex min-h-10 w-full items-center justify-center rounded-xl bg-brand font-semibold text-white hover:bg-brand-dark"
                      >
                        Masuk atau Daftar
                      </Link>
                    )}
                  </div>
                </div>
              )}
            </div>

            {!user &&
              (IS_EXTERNAL_AUTH_URL ? (
<a
                   href={AUTH_URL}
                  className="beresin-glossy-btn hidden sm:inline-flex min-h-10 items-center rounded-full px-5 text-sm font-semibold text-white"
                >
                  Masuk
                </a>
              ) : (
                <Link
                  to={AUTH_URL}
                  className="beresin-glossy-btn hidden sm:inline-flex min-h-10 items-center rounded-full px-5 text-sm font-semibold text-white"
                >
                  Masuk
                </Link>
              ))}

            {/* Mobile Menu Trigger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-sheet"
              className="inline-flex lg:hidden min-h-10 items-center gap-1 rounded-full border border-line-strong bg-surface px-2.5 text-xs font-semibold text-ink hover:bg-subtle"
            >
              {mobileMenuOpen ? <CloseIcon size={16} /> : <MenuIcon size={16} />}
              <span>Menu</span>
            </button>
          </div>
        </div>

        {/* Collapsible Mobile Menu Sheet */}
        {mobileMenuOpen && (
          <div id="mobile-nav-sheet" className="border-t border-line bg-surface px-4 py-3 lg:hidden">
            <nav aria-label="Menu tambahan" className="grid grid-cols-2 gap-2">
              {DESKTOP_LINKS.map((item) => {
                const target = IS_AUTH_HOST ? `${MAIN_URL}${item.to}` : item.to

                return IS_AUTH_HOST ? (
                  <a
                    key={item.to}
                    href={target}
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-medium text-ink-2 hover:bg-subtle"
                  >
                    {item.label}
                  </a>
                ) : (
                  <NavLink
                    key={item.to}
                    to={target}
                    end={item.to === '/'}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-medium ${
                        isActive ? 'bg-brand-soft font-semibold text-brand' : 'text-ink-2 hover:bg-subtle'
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                )
              })}
              <NavLink
                to="/ketentuan"
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-medium ${
                    isActive ? 'bg-brand-soft font-semibold text-brand' : 'text-ink-2 hover:bg-subtle'
                  }`
                }
              >
                S&K & Status
              </NavLink>
              {!user &&
                (IS_EXTERNAL_AUTH_URL ? (
<a
                     href={AUTH_URL}
                     onClick={() => setMobileMenuOpen(false)}
                    className="col-span-2 inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white"
                  >
                    Masuk atau Daftar Akun
                  </a>
                ) : (
                  <Link
                    to={AUTH_URL}
                    onClick={() => setMobileMenuOpen(false)}
                    className="col-span-2 inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white"
                  >
                    Masuk atau Daftar Akun
                  </Link>
                ))}
            </nav>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main id="main-content" className="flex-1 pb-24 lg:pb-12">
        {sessionNotice && (
          <div className="border-b border-line bg-wait-bg">
            <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-2.5 text-xs font-medium text-wait-text sm:px-6 lg:px-10">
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

      {/* Clean Full-Width Production Footer */}
      <footer className="hidden lg:block border-t border-line bg-surface/90">
        <div className="flex w-full flex-wrap items-center justify-between gap-4 px-6 lg:px-10 lg:pr-44 py-5 text-xs text-ink-2">
          <div className="flex items-center gap-3">
            <BrandLogo size={22} wordmarkClassName="text-sm" />
            <span>Marketplace jasa mahasiswa dengan lokasi fleksibel Google Maps dan proteksi escrow.</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link to="/ketentuan" className="hover:text-ink underline-offset-4 hover:underline">
              Syarat & Ketentuan
            </Link>
            <Link to="/ketentuan#status" className="hover:text-ink underline-offset-4 hover:underline">
              Status Layanan
            </Link>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation */}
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
            { to: user ? '/profil' : AUTH_URL, label: user ? 'Akun' : 'Masuk', icon: UserIcon, external: !user && IS_EXTERNAL_AUTH_URL },
          ].map(({ to, label, icon: Icon, external }) =>
            external ? (
              <a
                key={to}
                href={to}
                className="flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium text-ink-2"
              >
                <Icon size={18} />
                <span>{label}</span>
              </a>
            ) : (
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
            ),
          )}
        </div>
      </nav>

      {/* Bottom-Right Floating AI Assistant Chat Bubble & Popup */}
      <AiAssistantDrawer
        open={aiOpen}
        onToggle={() => setAiOpen((v) => !v)}
        onClose={() => setAiOpen(false)}
        orderId={activeOrderId}
      />
    </div>
  )
}
