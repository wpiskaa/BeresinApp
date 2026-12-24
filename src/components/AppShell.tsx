import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { resolveMediaUrl } from '../lib/api'
import { isAdminAccount, useAuth } from '../lib/auth-context'
import { AiAssistantDrawer } from './AiAssistantDrawer'
import { BrandLogo } from './BrandLogo'
import { useFeedback } from './FeedbackProvider'
import { LiveNotificationBell } from './LiveNotificationBell'
import { PageTransition, RouteProgressBar } from './PageTransition'
import { QuickChatPopover } from './QuickChatPopover'
import {
  BagIcon,
  BriefcaseIcon,
  HomeIcon,
  ListIcon,
  MoonIcon,
  PinIcon,
  SettingsIcon,
  SunIcon,
  UserIcon,
} from './Icons'

const THEME_STORAGE_KEY = 'beresin_theme_v3'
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

const BUYER_DESKTOP_LINKS = [
  { to: '/', label: 'Katalog' },
  { to: '/permintaan', label: 'Permintaan' },
  { to: '/pesanan', label: 'Pesanan' },
]

const PROVIDER_DESKTOP_LINKS = [
  { to: '/penyedia', label: 'Workspace Penyedia' },
  { to: '/pesanan', label: 'Pesanan Masuk' },
  { to: '/', label: 'Katalog' },
]

const ADMIN_DESKTOP_LINKS = [
  { to: '/admin', label: 'Panel Admin' },
  { to: '/pesanan', label: 'Pesanan' },
  { to: '/ketentuan', label: 'S&K & Status' },
]

const GUEST_DESKTOP_LINKS = [
  { to: '/', label: 'Katalog' },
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
  const { user, sessionNotice, clearSessionNotice, logout, switchRole } = useAuth()
  const { confirm, toast } = useFeedback()
  const [aiOpen, setAiOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [roleSwitchBusy, setRoleSwitchBusy] = useState(false)
  const roleSwitchLock = useRef(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)
  const [quickCreateOpen, setQuickCreateOpen] = useState(false)
  const [avatarFailed, setAvatarFailed] = useState(false)
  const avatarSrc = !avatarFailed ? resolveMediaUrl(user?.foto_url) : null
  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme)
  const location = useLocation()
  const navigate = useNavigate()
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
    setQuickCreateOpen(false)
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
        setQuickCreateOpen(false)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    toast(next === 'dark' ? 'Mode Malam diaktifkan.' : 'Mode Siang diaktifkan.', 'info')
  }

  const activeOrderMatch = location.pathname.match(/^\/pesanan\/([^/]+)/)
  const activeOrderId = activeOrderMatch ? activeOrderMatch[1] : undefined
  const isProviderMode = user?.role_aktif === 'jasa'
  const isAdminUser = isAdminAccount(user)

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

  async function handleSwitchRole() {
    if (!user || roleSwitchBusy || roleSwitchLock.current || !user.punya_peran_penyedia || isAdminUser) return
    const nextRole = isProviderMode ? 'user' : 'jasa'
    roleSwitchLock.current = true
    setRoleSwitchBusy(true)
    try {
      await switchRole(nextRole)
      setSettingsOpen(false)
      toast(nextRole === 'jasa' ? 'Mode penyedia aktif.' : 'Mode pencari aktif.', 'success')
      navigate(nextRole === 'jasa' ? '/penyedia' : '/')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal mengganti peran akun.', 'error')
    } finally {
      roleSwitchLock.current = false
      setRoleSwitchBusy(false)
    }
  }

  const visibleNavLinks = !user
    ? GUEST_DESKTOP_LINKS
    : isAdminUser
      ? ADMIN_DESKTOP_LINKS
      : isProviderMode
        ? PROVIDER_DESKTOP_LINKS
        : BUYER_DESKTOP_LINKS

  return (
    <div className="min-h-dvh flex flex-col bg-canvas text-ink">
      <RouteProgressBar />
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
            <div className="flex items-center gap-2 shrink-0">
              <Link to={isAdminUser ? '/admin' : isProviderMode ? '/penyedia' : '/'} aria-label="Beranda Beresin" className="inline-flex min-h-11 items-center shrink-0">
                <BrandLogo size={30} wordmarkClassName="text-lg sm:text-xl" />
              </Link>
              {user && isProviderMode && (
                <span className="inline-flex items-center gap-1 rounded-full border border-brand/30 bg-brand-soft px-2.5 py-0.5 text-[10px] font-bold text-brand">
                  <span className="h-1.5 w-1.5 rounded-full bg-brand" aria-hidden="true" />
                  Penyedia
                </span>
              )}
            </div>

            <nav aria-label="Navigasi utama" className="hidden lg:flex items-center gap-1">
              {visibleNavLinks.map((item) => {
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

          {/* Compact Right Controls: Guest sees only Theme + Masuk; Logged-in sees Chat + Notifications + Settings */}
          <div ref={headerActionsRef} className="relative flex items-center gap-2 shrink-0">
            {user ? (
              <>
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

                {/* Live Real-Time Notification Bell */}
                <LiveNotificationBell
                  open={notifOpen}
                  onToggle={() => {
                    setNotifOpen((v) => !v)
                    setSettingsOpen(false)
                    setChatOpen(false)
                  }}
                  onClose={() => setNotifOpen(false)}
                  authUrl={AUTH_URL}
                  isExternalAuth={IS_EXTERNAL_AUTH_URL}
                />

                {/* Settings Dropdown (holds Profile, Alamat Saya, Role Switch, Theme Switch, S&K & Status, Logout) */}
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
                        alt={user.nama || 'Foto profil'}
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
                      className="animate-beresin-pop absolute right-0 mt-2 w-64 overflow-hidden rounded-2xl border border-line bg-surface shadow-xl z-50"
                    >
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

                      <div className="p-2 space-y-1 text-xs">
                        <Link
                          to="/profil"
                          onClick={() => setSettingsOpen(false)}
                          className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 font-semibold text-ink hover:bg-subtle"
                        >
                          <UserIcon size={15} className="text-brand" />
                          <span>Profil & Foto</span>
                        </Link>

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
                          disabled={!user.punya_peran_penyedia || roleSwitchBusy || isAdminUser}
                          onClick={() => void handleSwitchRole()}
                          className="flex min-h-10 w-full items-center justify-between rounded-xl px-3 font-semibold text-ink hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          <span className="flex items-center gap-2.5">
                            <span className="h-2 w-2 rounded-full bg-mint" aria-hidden="true" />
                            <span>{isProviderMode ? 'Mode Penyedia' : 'Mode Pencari'}</span>
                          </span>
                          <span className="text-[11px] text-ink-2">
                            {isAdminUser
                              ? 'Admin'
                              : !user.punya_peran_penyedia
                                ? 'Tidak tersedia'
                                : roleSwitchBusy
                                  ? 'Memproses...'
                                  : 'Ganti'}
                          </span>
                        </button>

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

                        <button
                          type="button"
                          onClick={() => void handleConfirmLogout()}
                          className="flex min-h-10 w-full items-center rounded-xl px-3 font-semibold text-err-text hover:bg-err-bg"
                        >
                          Keluar
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={theme === 'dark' ? 'Ubah ke Mode Siang' : 'Ubah ke Mode Malam'}
                  title={theme === 'dark' ? 'Mode Siang' : 'Mode Malam'}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line-strong bg-surface/90 text-ink hover:border-brand/40 hover:bg-brand-soft/40 transition-colors active:scale-95"
                >
                  {theme === 'dark' ? <SunIcon size={17} className="text-amber-400" /> : <MoonIcon size={17} />}
                </button>

                {IS_EXTERNAL_AUTH_URL ? (
                  <a
                    href={AUTH_URL}
                    className="beresin-glossy-btn inline-flex min-h-10 items-center rounded-full px-5 text-sm font-semibold text-white"
                  >
                    Masuk
                  </a>
                ) : (
                  <Link
                    to={AUTH_URL}
                    className="beresin-glossy-btn inline-flex min-h-10 items-center rounded-full px-5 text-sm font-semibold text-white"
                  >
                    Masuk
                  </Link>
                )}
              </>
            )}

          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        id="main-content"
        className="flex-1 scroll-pb-20 pb-[calc(80px+env(safe-area-inset-bottom))] lg:scroll-pb-12 lg:pb-12"
      >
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
        <PageTransition>{children}</PageTransition>
      </main>

      {/* Clean Full-Width Production Footer */}
      <footer className="hidden lg:block border-t border-line bg-surface/90">
        <div className="flex w-full flex-wrap items-center justify-between gap-4 px-6 lg:px-10 lg:pr-44 py-5 text-xs text-ink-2">
          <div className="flex items-center gap-3">
            <BrandLogo size={22} wordmarkClassName="text-sm" />
            <span>Marketplace keahlian mahasiswa dengan lokasi fleksibel Google Maps dan proteksi escrow.</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <a href="https://terms.beresinser.my.id" target="_blank" rel="noreferrer" className="hover:text-ink underline-offset-4 hover:underline">
              Syarat & Ketentuan
            </a>
            <Link to="/ketentuan#status" className="hover:text-ink underline-offset-4 hover:underline">
              Status Layanan
            </Link>
          </div>
        </div>
      </footer>

      {/* Mobile Center Affordance Quick-Action Popup (Buat Pesanan / Buat Permintaan) */}
      {user && quickCreateOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/45 backdrop-blur-xs lg:hidden"
          onClick={() => setQuickCreateOpen(false)}
          aria-hidden="true"
        />
      )}

      {user && quickCreateOpen && (
        <div
          role="dialog"
          aria-label="Pilih aksi cepat"
          className="animate-beresin-pop fixed inset-x-4 bottom-24 z-40 mx-auto max-w-sm rounded-2xl border border-line bg-surface p-3 shadow-2xl lg:hidden"
        >
          <p className="px-2 pb-2 text-[11px] font-bold uppercase tracking-wide text-ink-muted">
            {isProviderMode ? 'Aksi cepat Mode Penyedia' : 'Mau mulai apa hari ini?'}
          </p>
          {isProviderMode ? (
            <div className="space-y-2">
              <Link
                to="/penyedia?tab=jasa"
                onClick={() => setQuickCreateOpen(false)}
                className="flex items-center gap-3 rounded-xl border border-line bg-canvas p-3 hover:border-brand/40 hover:bg-brand-soft/40 transition-colors active:scale-[0.99]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand text-white shadow-xs">
                  <BriefcaseIcon size={18} />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-ink">Tambah atau Kelola Keahlian</span>
                  <span className="block text-[11px] text-ink-2">
                    Atur harga, jadwal, foto, dan publikasi etalasemu
                  </span>
                </span>
              </Link>

              <Link
                to="/penyedia?tab=penawaran"
                onClick={() => setQuickCreateOpen(false)}
                className="flex items-center gap-3 rounded-xl border border-line bg-canvas p-3 hover:border-brand/40 hover:bg-brand-soft/40 transition-colors active:scale-[0.99]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand border border-brand/25">
                  <ListIcon size={18} />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-ink">Cek Permintaan Masuk</span>
                  <span className="block text-[11px] text-ink-2">
                    Kirim penawaran langsung ke mahasiswa yang butuh keahlianmu
                  </span>
                </span>
              </Link>
            </div>
          ) : (
            <div className="space-y-2">
              <Link
                to="/"
                onClick={() => {
                  setQuickCreateOpen(false)
                  window.setTimeout(() => {
                    const el = document.getElementById('catalog-search')
                    el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                    el?.focus()
                  }, 120)
                }}
                className="flex items-center gap-3 rounded-xl border border-line bg-canvas p-3 hover:border-brand/40 hover:bg-brand-soft/40 transition-colors active:scale-[0.99]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand text-white shadow-xs">
                  <BagIcon size={18} />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-ink">Buat Pesanan Keahlian</span>
                  <span className="block text-[11px] text-ink-2">
                    Pilih keahlian langsung dari katalog mahasiswa
                  </span>
                </span>
              </Link>

              <Link
                to="/permintaan"
                onClick={() => setQuickCreateOpen(false)}
                className="flex items-center gap-3 rounded-xl border border-line bg-canvas p-3 hover:border-brand/40 hover:bg-brand-soft/40 transition-colors active:scale-[0.99]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand border border-brand/25">
                  <ListIcon size={18} />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-ink">Buat Permintaan Keahlian</span>
                  <span className="block text-[11px] text-ink-2">
                    Umumkan kebutuhanmu agar penyedia kirim penawaran
                  </span>
                </span>
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Mobile Bottom Navigation: 3 clean items for Guest, 5 adaptive items for Buyer vs Provider Mode */}
      <nav
        aria-label="Navigasi bawah"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {user ? (
          <div className="grid grid-cols-5 items-end">
            {isProviderMode ? (
              <NavLink
                to="/penyedia"
                className={({ isActive }) =>
                  `flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                    isActive ? 'font-bold text-brand' : 'text-ink-2'
                  }`
                }
              >
                <BriefcaseIcon size={18} />
                <span>Etalase</span>
              </NavLink>
            ) : (
              <NavLink
                to="/"
                end
                className={({ isActive }) =>
                  `flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                    isActive ? 'font-bold text-brand' : 'text-ink-2'
                  }`
                }
              >
                <HomeIcon size={18} />
                <span>Katalog</span>
              </NavLink>
            )}

            <NavLink
              to="/pesanan"
              className={({ isActive }) =>
                `flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                  isActive ? 'font-bold text-brand' : 'text-ink-2'
                }`
              }
            >
              <BagIcon size={18} />
              <span>{isProviderMode ? 'Orderan' : 'Pesanan'}</span>
            </NavLink>

            {/* Raised Center Affordance Action Button */}
            <div className="flex flex-col items-center justify-end pb-1.5">
              <button
                type="button"
                onClick={() => setQuickCreateOpen((v) => !v)}
                aria-expanded={quickCreateOpen}
                aria-label={isProviderMode ? 'Kelola keahlian atau cek permintaan masuk' : 'Buat pesanan atau permintaan keahlian'}
                className="beresin-glossy-btn -mt-6 flex h-13 w-13 items-center justify-center rounded-full text-white ring-4 ring-surface shadow-xl transition-transform duration-200 active:scale-95"
              >
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={`transition-transform duration-200 ${quickCreateOpen ? 'rotate-45' : 'rotate-0'}`}
                  aria-hidden="true"
                >
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
              <span className="mt-0.5 text-[10px] font-bold text-brand">
                {isProviderMode ? 'Kelola' : 'Buat'}
              </span>
            </div>

            {isProviderMode ? (
              <NavLink
                to="/"
                end
                className={({ isActive }) =>
                  `flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                    isActive ? 'font-bold text-brand' : 'text-ink-2'
                  }`
                }
              >
                <HomeIcon size={18} />
                <span>Katalog</span>
              </NavLink>
            ) : (
              <NavLink
                to="/permintaan"
                className={({ isActive }) =>
                  `flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                    isActive ? 'font-bold text-brand' : 'text-ink-2'
                  }`
                }
              >
                <ListIcon size={18} />
                <span>Minta</span>
              </NavLink>
            )}

            <NavLink
              to="/profil"
              className={({ isActive }) =>
                `flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                  isActive ? 'font-bold text-brand' : 'text-ink-2'
                }`
              }
            >
              <UserIcon size={18} />
              <span>Akun</span>
            </NavLink>
          </div>
        ) : (
          <div className="grid grid-cols-3">
            {[
              { to: '/', label: 'Katalog', icon: HomeIcon, external: false },
              { to: '/ketentuan', label: 'Ketentuan', icon: ListIcon, external: false },
              { to: AUTH_URL, label: 'Masuk', icon: UserIcon, external: IS_EXTERNAL_AUTH_URL },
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
        )}
      </nav>

      {/* Bottom-Right Floating AI Assistant Chat Bubble & Popup (authenticated users only) */}
      {user && (
        <AiAssistantDrawer
          open={aiOpen}
          onToggle={() => setAiOpen((v) => !v)}
          onClose={() => setAiOpen(false)}
          orderId={activeOrderId}
        />
      )}
    </div>
  )
}
