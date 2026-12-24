import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useFeedback } from '../components/FeedbackProvider'
import { AlertIcon, BellIcon, PinIcon, SettingsIcon, ShieldCheckIcon, StarIcon, UserIcon } from '../components/Icons'
import { PasswordInput } from '../components/PasswordInput'
import { orderStatusTone, StatusTag } from '../components/StatusTag'
import { EmptyState, ErrorState, LoadingState } from '../components/UiStates'
import { apiRequest, ApiError, formatDateWib, formatRupiah, resolveMediaUrl } from '../lib/api'
import { isAdminAccount, useAuth } from '../lib/auth-context'
import {
  validateEmail,
  validateImageFile,
  validateMinLength,
  validatePassword,
  validatePasswordMatch,
  validateRealFullName,
  validateUsername,
  validateWhatsapp,
} from '../lib/validation'
import { getSavedUsername, setSavedUsername } from './OnboardingBiodataPage'

type ProfileTab = 'profil' | 'keamanan' | 'perangkat' | 'notifikasi' | 'favorit' | 'sanksi'

interface DeviceItem {
  id: string | number
  nama_perangkat: string
  terakhir_dipakai?: string | null
  dibuat_pada?: string | null
  kedaluwarsa_pada?: string | null
  perangkat_ini?: boolean
}

interface NotificationItem {
  id: string
  judul?: string
  isi?: string
  pesan?: string
  dibaca_pada?: string | null
  created_at?: string
  dibuat_pada?: string
}

interface FavoriteItem {
  id: string
  jasa_id?: string
  judul?: string
  harga?: number
  satuan?: string
  jasa?: { id: string; judul: string; harga?: number; satuan?: string } | null
}

interface SanctionItem {
  id: string
  tingkat: string
  alasan?: string
  sampai?: string | null
  selesai?: string | null
  created_at?: string
  dibuat_pada?: string
}

interface VerificationInfo {
  status?: string
  catatan_admin?: string | null
}

interface AppealItem {
  id: string
  sanksi_id?: string
  alasan?: string
  status?: string
  catatan_admin?: string | null
  catatan?: string | null
  created_at?: string
  diajukan_pada?: string
  diputus_pada?: string
}

interface NotificationPref {
  kanal: 'in_app' | 'email' | 'whatsapp'
  tipe: string
  aktif: boolean
}

const TYPO_GRACE_MS = 3 * 60 * 1000
const COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000

function profileEditWindowKey(userId: string): string {
  return `beresin_profile_edit_anchor_${userId}`
}

function readEditAnchor(userId?: string | null): number | null {
  if (!userId) return null
  try {
    const raw = localStorage.getItem(profileEditWindowKey(userId))
    if (!raw) return null
    const ts = Number(raw)
    return Number.isFinite(ts) && ts > 0 ? ts : null
  } catch {
    return null
  }
}

function splitLegacyBio(rawBio: string): { extractedHandle: string; cleanBio: string } {
  const match = rawBio.match(/^@([a-zA-Z0-9._-]+)\s*·\s*([\s\S]*)$/)
  if (match) {
    return { extractedHandle: match[1], cleanBio: match[2].trim() }
  }
  return { extractedHandle: '', cleanBio: rawBio }
}

export function ProfilePage() {
  const { user, refreshUser, logout, logoutAll } = useAuth()
  const { confirm, toast } = useFeedback()
  const [tab, setTab] = useState<ProfileTab>('profil')

  const [nama, setNama] = useState('')
  const [username, setUsername] = useState('')
  const [bio, setBio] = useState('')
  const [noWhatsapp, setNoWhatsapp] = useState('')
  const [profileCurrentPassword, setProfileCurrentPassword] = useState('')
  const [isEditingProfile, setIsEditingProfile] = useState(false)
  const [editAnchorMs, setEditAnchorMs] = useState<number | null>(() => readEditAnchor(user?.id))
  const [nowMs, setNowMs] = useState<number>(() => Date.now())
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null)
  const [uploadedAvatarUrl, setUploadedAvatarUrl] = useState<string | null>(null)
  const [avatarBroken, setAvatarBroken] = useState(false)

  useEffect(() => {
    if (!avatarFile) {
      setAvatarPreviewUrl(null)
      return
    }
    const url = URL.createObjectURL(avatarFile)
    setAvatarPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [avatarFile])

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [newEmail, setNewEmail] = useState('')
  const [emailOtp, setEmailOtp] = useState('')
  const [emailStep, setEmailStep] = useState<'request' | 'verify'>('request')

  const [devices, setDevices] = useState<DeviceItem[]>([])
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [notifPrefs, setNotifPrefs] = useState<NotificationPref[]>([])
  const [favorites, setFavorites] = useState<FavoriteItem[]>([])
  const [sanctions, setSanctions] = useState<SanctionItem[]>([])
  const [appeals, setAppeals] = useState<AppealItem[]>([])
  const [verification, setVerification] = useState<VerificationInfo | null>(null)

  const [deletePassword, setDeletePassword] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  const [appealSanctionId, setAppealSanctionId] = useState('')
  const [appealReason, setAppealReason] = useState('')

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const profileBusyLock = useRef(false)
  const updateBusy = (value: boolean) => {
    if (value && profileBusyLock.current) return false
    profileBusyLock.current = value
    setBusy(value)
    return true
  }
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    setEditAnchorMs(readEditAnchor(user?.id))
  }, [user?.id])

  // Live tick while inside the 3-minute typo correction window
  useEffect(() => {
    if (!editAnchorMs) return
    const elapsed = Date.now() - editAnchorMs
    if (elapsed >= TYPO_GRACE_MS) return
    const timer = window.setInterval(() => {
      const cur = Date.now()
      setNowMs(cur)
      if (cur - editAnchorMs >= TYPO_GRACE_MS) {
        setIsEditingProfile(false)
        window.clearInterval(timer)
      }
    }, 1000)
    return () => window.clearInterval(timer)
  }, [editAnchorMs])

  const isAdmin = isAdminAccount(user)
  const elapsedSinceSave = editAnchorMs ? Math.max(0, nowMs - editAnchorMs) : null
  const inTypoGraceWindow = Boolean(
    !isAdmin && editAnchorMs && elapsedSinceSave !== null && elapsedSinceSave < TYPO_GRACE_MS,
  )
  const inSevenDayCooldown = Boolean(
    !isAdmin &&
      editAnchorMs &&
      elapsedSinceSave !== null &&
      elapsedSinceSave >= TYPO_GRACE_MS &&
      elapsedSinceSave < COOLDOWN_MS,
  )
  const canEditProfile = isAdmin || !inSevenDayCooldown
  const typoSecondsLeft = inTypoGraceWindow && elapsedSinceSave !== null
    ? Math.max(0, Math.ceil((TYPO_GRACE_MS - elapsedSinceSave) / 1000))
    : 0
  const unlockDateIso = editAnchorMs ? new Date(editAnchorMs + COOLDOWN_MS).toISOString() : null

  const loadAccountData = useCallback(async () => {
    if (!user) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const [pRes, dRes, nRes, npRes, fRes, sRes, aRes, vRes] = await Promise.allSettled([
        apiRequest<Record<string, unknown>>('/profile'),
        apiRequest<DeviceItem[]>('/devices'),
        apiRequest<NotificationItem[]>('/notifications', { query: { per_page: 30 } }),
        apiRequest<NotificationPref[]>('/notification-preferences'),
        apiRequest<FavoriteItem[]>('/favorites'),
        apiRequest<SanctionItem[]>('/sanctions/mine'),
        apiRequest<AppealItem[]>('/appeals/mine'),
        user.role_aktif === 'jasa'
          ? apiRequest<VerificationInfo>('/verification/mine')
          : Promise.resolve({ success: true, message: '', data: null as VerificationInfo | null }),
      ])

      if (pRes.status === 'fulfilled' && pRes.value.data) {
        const p = pRes.value.data
        const { extractedHandle, cleanBio } = splitLegacyBio(String(p.bio || ''))
        setNama(String(p.nama || user.nama || ''))
        setBio(cleanBio)
        setNoWhatsapp(String(p.no_whatsapp || user.no_whatsapp || ''))
        setUsername(
          getSavedUsername(user.id) ||
            extractedHandle ||
            (user.email ? user.email.split('@')[0].replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 20) : ''),
        )
      } else {
        const { extractedHandle, cleanBio } = splitLegacyBio(user.bio || '')
        setNama(user.nama || '')
        setBio(cleanBio)
        setNoWhatsapp(user.no_whatsapp || '')
        setUsername(
          getSavedUsername(user.id) ||
            extractedHandle ||
            (user.email ? user.email.split('@')[0].replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 20) : ''),
        )
      }

      if (dRes.status === 'fulfilled' && Array.isArray(dRes.value.data)) setDevices(dRes.value.data)
      if (nRes.status === 'fulfilled' && Array.isArray(nRes.value.data)) setNotifications(nRes.value.data)
      if (npRes.status === 'fulfilled' && Array.isArray(npRes.value.data)) {
        setNotifPrefs(npRes.value.data)
      }
      if (fRes.status === 'fulfilled' && Array.isArray(fRes.value.data)) setFavorites(fRes.value.data)
      if (sRes.status === 'fulfilled' && Array.isArray(sRes.value.data)) {
        setSanctions(sRes.value.data)
        if (sRes.value.data[0]?.id) setAppealSanctionId((prev) => prev || sRes.value.data[0].id)
      }
      if (aRes.status === 'fulfilled' && Array.isArray(aRes.value.data)) setAppeals(aRes.value.data)
      if (vRes.status === 'fulfilled' && vRes.value.data) setVerification(vRes.value.data)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memuat data akun.')
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    void loadAccountData()
  }, [loadAccountData])

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault()
    if (!user || !isEditingProfile) return
    if (!canEditProfile) {
      setNotice('Profil sedang dalam masa tunggu 7 hari sebelum dapat diubah kembali.')
      return
    }
    const nextWhatsapp = noWhatsapp.replace(/[\s-]/g, '').trim()
    const whatsappChanged = nextWhatsapp !== (user.no_whatsapp || '').replace(/[\s-]/g, '').trim()
    const errMsg =
      validateRealFullName(nama) ||
      validateUsername(username) ||
      validateWhatsapp(noWhatsapp, true) ||
      validateMinLength(bio, 10, 'Bio singkat') ||
      (whatsappChanged && !profileCurrentPassword ? 'Kata sandi saat ini wajib diisi saat mengubah nomor WhatsApp.' : null)
    if (errMsg) {
      setNotice(errMsg)
      toast(errMsg, 'error')
      return
    }

    if (!isAdmin && !inTypoGraceWindow) {
      const ok = await confirm({
        title: 'Simpan perubahan profil?',
        description:
          'Setelah disimpan, kamu punya waktu 3 menit jika ada typo untuk langsung memperbaiki. Setelah lewat 3 menit, data profil dikunci dan baru bisa diubah lagi 7 hari kemudian.',
        confirmLabel: 'Ya, Simpan Profil',
        cancelLabel: 'Periksa Lagi',
      })
      if (!ok) return
    }

    if (!updateBusy(true)) return
    setNotice(null)
    try {
      const cleanBio = bio.trim().replace(/^@[a-zA-Z0-9._-]+\s*·\s*/, '')
      const cleanHandle = username.trim().replace(/^@+/, '')
      const formattedBio = `@${cleanHandle} · ${cleanBio}`
      const body: Record<string, unknown> = {
        nama: nama.trim(),
        bio: formattedBio.slice(0, 500) || null,
      }
      if (whatsappChanged) {
        body.no_whatsapp = nextWhatsapp || null
        body.current_password = profileCurrentPassword
      }
      const res = await apiRequest('/profile', {
        method: 'PATCH',
        body,
      })
      setProfileCurrentPassword('')
      setSavedUsername(user.id, username)

      // Start 3-minute typo grace window + 7-day cooldown anchor if not already inside an active 3-min window
      if (!isAdmin && !inTypoGraceWindow) {
        const now = Date.now()
        try {
          localStorage.setItem(profileEditWindowKey(user.id), String(now))
        } catch {
          // Ignore storage error
        }
        setEditAnchorMs(now)
        setNowMs(now)
      }

      setIsEditingProfile(false)
      const msg = res.message || 'Profil berhasil diperbarui.'
      setNotice(msg)
      toast(msg, 'success')
      await refreshUser()
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Gagal memperbarui profil.'
      setNotice(msg)
      toast(msg, 'error')
    } finally {
      updateBusy(false)
    }
  }

  function handleSelectAvatar(file: File | null) {
    const imgErr = validateImageFile(file, 2, 'Foto profil')
    if (imgErr) {
      setNotice(imgErr)
      setAvatarFile(null)
      return
    }
    setNotice(null)
    setAvatarFile(file)
  }

  async function uploadAvatar(e: React.FormEvent) {
    e.preventDefault()
    if (!avatarFile) {
      setNotice('Pilih file foto profil terlebih dahulu (JPG, PNG, atau WebP, maks. 2 MB).')
      return
    }
    const imgErr = validateImageFile(avatarFile, 2, 'Foto profil')
    if (imgErr) {
      setNotice(imgErr)
      return
    }
    if (!updateBusy(true)) return
    setNotice(null)
    try {
      const fd = new FormData()
      fd.append('foto', avatarFile)
      const res = await apiRequest<{ foto_url?: string | null }>('/profile/avatar', { method: 'POST', body: fd })
      setAvatarFile(null)
      setAvatarBroken(false)
      if (res.data && typeof res.data === 'object' && typeof res.data.foto_url === 'string' && res.data.foto_url) {
        setUploadedAvatarUrl(res.data.foto_url)
      }
      const msg = res.message || 'Foto profil berhasil diperbarui.'
      setNotice(msg)
      toast(msg, 'success')
      await refreshUser()
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Gagal mengunggah foto profil.')
    } finally {
      updateBusy(false)
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault()
    const errMsg =
      validatePassword(newPassword) || validatePasswordMatch(newPassword, confirmPassword)
    if (errMsg) {
      setNotice(errMsg)
      return
    }
    if (!updateBusy(true)) return
    setNotice(null)
    try {
      const res = await apiRequest('/profile/password', {
        method: 'POST',
        body: {
          current_password: currentPassword,
          password: newPassword,
          password_confirmation: confirmPassword,
        },
      })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setNotice(res.message || 'Kata sandi diperbarui. Perangkat lain telah dikeluarkan.')
      await loadAccountData()
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Gagal mengubah kata sandi.')
    } finally {
      updateBusy(false)
    }
  }

  async function requestEmailChange(e: React.FormEvent) {
    e.preventDefault()
    const emailErr = validateEmail(newEmail)
    if (emailErr) {
      setNotice(emailErr)
      return
    }
    if (!updateBusy(true)) return
    setNotice(null)
    try {
      const res = await apiRequest('/profile/email', {
        method: 'POST',
        body: { email: newEmail.trim() },
      })
      setEmailStep('verify')
      setNotice(res.message || 'Kode verifikasi dikirim ke alamat email baru.')
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Gagal mengirim OTP ubah email.')
    } finally {
      updateBusy(false)
    }
  }

  async function verifyEmailChange(e: React.FormEvent) {
    e.preventDefault()
    if (!updateBusy(true)) return
    setNotice(null)
    try {
      const res = await apiRequest('/profile/email/verify', {
        method: 'POST',
        body: { email: newEmail.trim(), kode: emailOtp.trim() },
      })
      setNewEmail('')
      setEmailOtp('')
      setEmailStep('request')
      setNotice(res.message || 'Email berhasil diperbarui.')
      await refreshUser()
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Verifikasi email baru gagal.')
    } finally {
      updateBusy(false)
    }
  }

  async function revokeDevice(tokenId: string | number) {
    if (!updateBusy(true)) return
    setNotice(null)
    try {
      const res = await apiRequest(`/devices/${tokenId}`, { method: 'DELETE' })
      setNotice(res.message || 'Perangkat telah dikeluarkan.')
      await loadAccountData()
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Gagal mengeluarkan perangkat.')
    } finally {
      updateBusy(false)
    }
  }

  async function markNotificationRead(id: string) {
    try {
      await apiRequest(`/notifications/${id}/read`, { method: 'POST' })
      await loadAccountData()
    } catch {
      // Ignore transient read error
    }
  }

  async function markAllNotificationsRead() {
    if (!updateBusy(true)) return
    try {
      const res = await apiRequest('/notifications/read-all', { method: 'POST' })
      setNotice(res.message || 'Semua notifikasi ditandai sudah dibaca.')
      await loadAccountData()
    } finally {
      updateBusy(false)
    }
  }

  async function toggleNotifPref(pref: NotificationPref) {
    const nextAktif = !pref.aktif
    setNotifPrefs((prev) =>
      prev.map((item) =>
        item.kanal === pref.kanal && item.tipe === pref.tipe ? { ...item, aktif: nextAktif } : item,
      ),
    )
    try {
      const res = await apiRequest('/notification-preferences', {
        method: 'PUT',
        body: { kanal: pref.kanal, tipe: pref.tipe, aktif: nextAktif },
      })
      setNotice(res.message || 'Preferensi notifikasi diperbarui.')
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Gagal memperbarui preferensi notifikasi.')
      await loadAccountData()
    }
  }

  async function deactivateAccount(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    if (!confirmDelete || !deletePassword) {
      setNotice('Centang konfirmasi dan masukkan kata sandi saat ini untuk menonaktifkan akun.')
      return
    }
    if (!updateBusy(true)) return
    setNotice(null)
    try {
      const res = await apiRequest('/account', {
        method: 'DELETE',
        body: { password: deletePassword },
      })
      setNotice(res.message || 'Akun dinonaktifkan dan data pribadi dianonimkan.')
      setDeletePassword('')
      await logout()
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Gagal menonaktifkan akun.')
    } finally {
      updateBusy(false)
    }
  }

  async function removeFavorite(serviceId: string) {
    if (!updateBusy(true)) return
    setNotice(null)
    try {
      const res = await apiRequest(`/favorites/${serviceId}`, { method: 'DELETE' })
      setNotice(res.message || 'Keahlian dihapus dari daftar favorit.')
      await loadAccountData()
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Gagal menghapus favorit.')
    } finally {
      updateBusy(false)
    }
  }

  async function submitAppeal(e: React.FormEvent) {
    e.preventDefault()
    if (!appealSanctionId || appealReason.trim().length < 20) {
      setNotice('Pilih sanksi dan tuliskan alasan banding minimal 20 karakter.')
      return
    }
    if (!updateBusy(true)) return
    setNotice(null)
    try {
      const res = await apiRequest('/appeals', {
        method: 'POST',
        body: { sanksi_id: appealSanctionId, alasan: appealReason.trim() },
      })
      setAppealReason('')
      setNotice(res.message || 'Banding berhasil diajukan dan akan diperiksa Admin berbeda.')
      await loadAccountData()
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Gagal mengajukan banding.')
    } finally {
      updateBusy(false)
    }
  }

  const unreadCount = notifications.filter((n) => !n.dibaca_pada).length
  const activeAvatarSrc =
    avatarPreviewUrl ||
    (!avatarBroken ? resolveMediaUrl(uploadedAvatarUrl || user?.foto_url) : null)

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-10 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-ink">Akun dan preferensi</h1>
          <p className="text-sm text-ink-2">
            Kelola profil mahasiswa, kata sandi, perangkat aktif, notifikasi, keahlian favorit, serta riwayat sanksi dan banding.
          </p>
        </div>
        {user && (
          <div className="flex items-center gap-2 lg:hidden">
            <Link
              to="/alamat"
              className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-line-strong bg-surface px-3 text-xs font-semibold text-ink hover:bg-subtle"
            >
              <PinIcon size={13} className="text-brand" />
              <span>Alamat Saya</span>
            </Link>
            <Link
              to={`/penyedia/${user.id}`}
              className="inline-flex min-h-9 items-center rounded-xl border border-line-strong bg-surface px-3 text-xs font-semibold text-ink hover:bg-subtle"
            >
              Profil publik
            </Link>
          </div>
        )}
      </div>

      {!user ? (
        <EmptyState
          title="Masuk untuk mengelola akun"
          description="Pengaturan profil, keamanan perangkat, notifikasi, dan daftar favorit tersedia setelah kamu masuk."
          action={
            <Link
              to="/auth"
              className="beresin-glossy-btn inline-flex min-h-11 items-center rounded-xl px-5 text-sm font-semibold text-white"
            >
              Masuk atau daftar akun
            </Link>
          }
        />
      ) : loading ? (
        <LoadingState label="Memuat data akun..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadAccountData()} />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[248px_1fr] items-start">
          {/* Desktop Sticky Sidebar / Mobile Compact Horizontal Pill Strip */}
          <aside className="lg:sticky lg:top-20 space-y-3">
            {/* Compact Desktop Identity Card */}
            <div className="hidden lg:block rounded-2xl border border-line bg-surface p-4 space-y-3">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full border border-brand/30 bg-subtle flex items-center justify-center text-xs font-bold text-ink-2">
                  {activeAvatarSrc ? (
                    <img
                      src={activeAvatarSrc}
                      alt={user.nama}
                      onError={() => setAvatarBroken(true)}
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

              <div className="flex items-center gap-1.5 pt-1 border-t border-line">
                <Link
                  to="/alamat"
                  className="inline-flex min-h-8 flex-1 items-center justify-center gap-1 rounded-lg bg-canvas px-2 text-[11px] font-semibold text-ink hover:bg-brand-soft hover:text-brand transition-colors"
                >
                  <PinIcon size={12} />
                  <span>Alamat Saya</span>
                </Link>
                <Link
                  to={`/penyedia/${user.id}`}
                  className="inline-flex min-h-8 flex-1 items-center justify-center rounded-lg bg-canvas px-2 text-[11px] font-semibold text-ink hover:bg-brand-soft hover:text-brand transition-colors"
                >
                  Profil Publik
                </Link>
              </div>
            </div>

            {/* Responsive Navigation Menu */}
            <nav
              aria-label="Navigasi pengaturan akun"
              role="tablist"
              className="flex lg:flex-col gap-1.5 overflow-x-auto no-scrollbar rounded-2xl border border-line bg-surface p-1.5 lg:p-2"
            >
              {(
                [
                  ['profil', 'Profil & Foto', null, UserIcon],
                  ['keamanan', 'Sandi & Email', null, ShieldCheckIcon],
                  ['perangkat', 'Perangkat', devices.length, SettingsIcon],
                  ['notifikasi', 'Notifikasi', unreadCount > 0 ? unreadCount : null, BellIcon],
                  ['favorit', 'Favorit', favorites.length, StarIcon],
                  ['sanksi', 'Sanksi & Banding', sanctions.length > 0 ? sanctions.length : null, AlertIcon],
                ] as Array<[ProfileTab, string, number | null, typeof UserIcon]>
              ).map(([k, lbl, badge, Icon]) => {
                const active = tab === k
                return (
                  <button
                    key={k}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTab(k)}
                    className={`inline-flex shrink-0 lg:w-full whitespace-nowrap min-h-9 lg:min-h-10 items-center justify-between gap-2 rounded-xl px-3 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-brand text-white shadow-xs'
                        : 'text-ink-2 hover:bg-subtle hover:text-ink'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Icon size={15} className={active ? 'text-white' : 'text-brand'} />
                      <span>{lbl}</span>
                    </span>
                    {badge !== null && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                          active ? 'bg-white/20 text-white' : 'bg-subtle text-ink-2'
                        }`}
                      >
                        {badge}
                      </span>
                    )}
                  </button>
                )
              })}
            </nav>
          </aside>

          {/* Main Content Pane */}
          <div className="min-w-0 space-y-5">
          {notice && (
            <div role="status" className="rounded-xl bg-brand-soft px-4 py-3 text-xs sm:text-sm font-medium text-brand">
              {notice}
            </div>
          )}

          {tab === 'profil' && (
            <div className="space-y-5 max-w-3xl">
              {user.role_aktif === 'jasa' && (
                <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold text-ink">Status pengajuan verifikasi KTM</h2>
                      <p className="mt-1 text-xs leading-5 text-ink-2">Verifikasi diperlukan sebelum keahlian dapat dipublikasikan di katalog.</p>
                    </div>
                    <StatusTag label={['terverifikasi', 'disetujui'].includes((verification?.status || '').toLowerCase()) ? 'Terverifikasi' : ['ditolak', 'rejected'].includes((verification?.status || '').toLowerCase()) ? 'Ditolak' : verification?.status ? 'Menunggu pemeriksaan' : 'Belum diajukan'} tone={['terverifikasi', 'disetujui'].includes((verification?.status || '').toLowerCase()) ? 'ok' : ['ditolak', 'rejected'].includes((verification?.status || '').toLowerCase()) ? 'err' : 'wait'} />
                  </div>
                  {verification?.catatan_admin && <p className="mt-3 rounded-lg bg-subtle px-3 py-2 text-xs text-ink-2">Catatan Admin: {verification.catatan_admin}</p>}
                  <Link to="/penyedia?tab=verifikasi" className="mt-4 inline-flex min-h-10 items-center rounded-lg bg-brand px-3.5 text-xs font-semibold text-white hover:bg-brand-dark">{verification?.status ? 'Lihat pengajuan' : 'Ajukan verifikasi'}</Link>
                </section>
              )}
              {/* 1. Foto Profil di Atas */}
              <form onSubmit={uploadAvatar} className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-ink">Foto profil</h2>
                    <p className="text-xs text-ink-2">Format JPG, PNG, atau WebP · Maksimal 2 MB</p>
                  </div>
                  {avatarPreviewUrl && (
                    <span className="rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-semibold text-brand">
                      Pratinjau foto baru siap disimpan
                    </span>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-brand/30 bg-subtle flex items-center justify-center text-base font-bold text-ink-2">
                    {activeAvatarSrc ? (
                      <img
                        src={activeAvatarSrc}
                        alt={user.nama}
                        onError={() => setAvatarBroken(true)}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span>{user.nama?.slice(0, 2).toUpperCase() || 'BR'}</span>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-2.5">
                    <label htmlFor="prof-avatar" className="sr-only">
                      Pilih foto profil
                    </label>
                    <input
                      id="prof-avatar"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => handleSelectAvatar(e.target.files?.[0] || null)}
                      className="block w-full rounded-xl border border-line-strong bg-canvas p-2 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={busy || !avatarFile}
                      className="beresin-glossy-btn min-h-10 rounded-xl px-5 text-xs sm:text-sm font-semibold text-white disabled:opacity-50"
                    >
                      {busy ? 'Mengunggah foto...' : 'Simpan foto profil'}
                    </button>
                  </div>
                </div>
              </form>

              {/* 2. Informasi Profil di Bawahnya (Terkunci default -> klik Edit Profil, grace 3 menit, cooldown 7 hari) */}
              <form onSubmit={saveProfile} className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3.5">
                  <div>
                    <h2 className="text-base font-bold text-ink">Informasi profil</h2>
                    <p className="text-xs text-ink-2">
                      Klik Edit Profil untuk mengubah data. Perubahan dibatasi 1 kali setiap 7 hari.
                    </p>
                  </div>
                  {!isEditingProfile ? (
                    <button
                      type="button"
                      disabled={!canEditProfile}
                      onClick={() => {
                        setNotice(null)
                        setIsEditingProfile(true)
                      }}
                      className="min-h-9 rounded-xl border border-brand/40 bg-brand-soft px-4 text-xs font-bold text-brand hover:bg-brand hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {canEditProfile ? 'Edit Profil' : 'Terkunci 7 Hari'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditingProfile(false)
                        void loadAccountData()
                      }}
                      className="min-h-9 rounded-xl border border-line-strong bg-canvas px-3.5 text-xs font-semibold text-ink-2 hover:text-ink"
                    >
                      Batal
                    </button>
                  )}
                </div>

                {inTypoGraceWindow && (
                  <div className="rounded-xl border border-brand/25 bg-brand-soft/60 px-3.5 py-2.5 text-xs font-medium text-brand">
                    Masa koreksi typo aktif: tersisa{' '}
                    <strong className="font-mono">
                      {Math.floor(typoSecondsLeft / 60)}m {String(typoSecondsLeft % 60).padStart(2, '0')}d
                    </strong>
                    . Setelah lewat 3 menit, profil baru dapat diubah lagi dalam 7 hari.
                  </div>
                )}

                {inSevenDayCooldown && unlockDateIso && (
                  <div className="rounded-xl border border-wait-text/25 bg-wait-bg px-3.5 py-2.5 text-xs font-medium text-wait-text">
                    Data profil baru saja diperbarui dan saat ini dikunci untuk keamanan. Dapat diubah kembali pada{' '}
                    <strong>{formatDateWib(unlockDateIso)}</strong>.
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="prof-nama" className="mb-1 block text-xs font-semibold text-ink">
                      Nama lengkap asli
                    </label>
                    <input
                      id="prof-nama"
                      type="text"
                      required
                      disabled={!isEditingProfile}
                      value={nama}
                      onChange={(e) => setNama(e.target.value)}
                      className="min-h-11 w-full rounded-xl border border-line-strong bg-canvas px-3.5 text-sm text-ink focus:border-brand focus:outline-none disabled:opacity-75 disabled:bg-subtle/60"
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-username" className="mb-1 block text-xs font-semibold text-ink">
                      Username tampilan
                    </label>
                    <div className="relative flex items-center">
                      <span className="pointer-events-none absolute left-3.5 text-sm font-semibold text-ink-muted">
                        @
                      </span>
                      <input
                        id="prof-username"
                        type="text"
                        required
                        disabled={!isEditingProfile}
                        value={username}
                        onChange={(e) => setUsername(e.target.value.replace(/\s+/g, ''))}
                        placeholder="username.kamu"
                        className="min-h-11 w-full rounded-xl border border-line-strong bg-canvas pl-8 pr-3.5 text-sm text-ink focus:border-brand focus:outline-none disabled:opacity-75 disabled:bg-subtle/60"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label htmlFor="prof-wa" className="mb-1 block text-xs font-semibold text-ink">
                    Nomor WhatsApp aktif
                  </label>
                  <input
                    id="prof-wa"
                    type="tel"
                    required
                    disabled={!isEditingProfile}
                    value={noWhatsapp}
                    onChange={(e) => setNoWhatsapp(e.target.value)}
                    placeholder="08xxxxxxxxxx"
                    className="min-h-11 w-full rounded-xl border border-line-strong bg-canvas px-3.5 text-sm text-ink focus:border-brand focus:outline-none disabled:opacity-75 disabled:bg-subtle/60"
                  />
                </div>

                {isEditingProfile &&
                  noWhatsapp.replace(/[\s-]/g, '').trim() !== (user.no_whatsapp || '').replace(/[\s-]/g, '').trim() && (
                    <div>
                      <label htmlFor="prof-current-password" className="mb-1 block text-xs font-semibold text-ink">
                        Kata sandi saat ini
                      </label>
                      <p className="mb-1.5 text-[11px] text-ink-2">
                        Wajib diisi karena nomor WhatsApp diubah.
                      </p>
                      <input
                        id="prof-current-password"
                        type="password"
                        autoComplete="current-password"
                        required
                        value={profileCurrentPassword}
                        onChange={(e) => setProfileCurrentPassword(e.target.value)}
                        className="min-h-11 w-full rounded-xl border border-line-strong bg-canvas px-3.5 text-sm text-ink focus:border-brand focus:outline-none"
                      />
                    </div>
                  )}

                <div>
                  <label htmlFor="prof-bio" className="mb-0.5 block text-xs font-semibold text-ink">
                    Bio singkat
                  </label>
                  <p className="mb-1.5 text-[11px] text-ink-2">
                    Ditampilkan di halaman profil publik dan etalase penyedia. Minimal 10 karakter.
                  </p>
                  <textarea
                    id="prof-bio"
                    rows={3}
                    required
                    maxLength={500}
                    disabled={!isEditingProfile}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Contoh: Mahasiswa Desain Komunikasi Visual semester 6, biasa melayani desain poster dan presentasi"
                    className="w-full rounded-xl border border-line-strong bg-canvas p-3 text-sm text-ink focus:border-brand focus:outline-none disabled:opacity-75 disabled:bg-subtle/60"
                  />
                </div>

                {isEditingProfile && (
                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <button
                      type="submit"
                      disabled={busy}
                      className="beresin-glossy-btn min-h-11 rounded-xl px-6 text-sm font-semibold text-white disabled:opacity-50"
                    >
                      {busy ? 'Menyimpan...' : 'Simpan perubahan'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditingProfile(false)
                        void loadAccountData()
                      }}
                      className="min-h-11 rounded-xl border border-line-strong bg-surface px-4 text-sm font-semibold text-ink-2 hover:text-ink"
                    >
                      Batal
                    </button>
                  </div>
                )}
              </form>
            </div>
          )}

          {tab === 'keamanan' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <form onSubmit={changePassword} className="rounded-lg border border-line bg-surface p-6 space-y-4">
                <h2 className="text-base font-bold text-ink">Ubah kata sandi</h2>
                <p className="text-xs text-ink-2">
                  Setelah kata sandi diubah, seluruh sesi pada perangkat lain akan dikeluarkan otomatis.
                </p>
                <div>
                  <label htmlFor="pw-cur" className="mb-1 block text-xs font-semibold text-ink">
                    Kata sandi saat ini
                  </label>
                  <PasswordInput
                    id="pw-cur"
                    required
                    value={currentPassword}
                    onChange={setCurrentPassword}
                    placeholder="Kata sandi saat ini"
                  />
                </div>
                <div>
                  <label htmlFor="pw-new" className="mb-1 block text-xs font-semibold text-ink">
                    Kata sandi baru · Minimal 8 karakter
                  </label>
                  <PasswordInput
                    id="pw-new"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={setNewPassword}
                    placeholder="Kombinasi huruf dan angka"
                  />
                </div>
                <div>
                  <label htmlFor="pw-conf" className="mb-1 block text-xs font-semibold text-ink">
                    Konfirmasi kata sandi baru
                  </label>
                  <PasswordInput
                    id="pw-conf"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={setConfirmPassword}
                    placeholder="Ulangi kata sandi baru"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-11 rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
                >
                  Simpan kata sandi baru
                </button>
              </form>

              <div className="rounded-lg border border-line bg-surface p-6 space-y-4">
                <h2 className="text-base font-bold text-ink">Ganti alamat email</h2>
                <p className="text-xs text-ink-2">Email aktif saat ini: {user.email}</p>
                {emailStep === 'request' ? (
                  <form onSubmit={requestEmailChange} className="space-y-4">
                    <div>
                      <label htmlFor="em-new" className="mb-1 block text-xs font-semibold text-ink">
                        Alamat email baru
                      </label>
                      <input
                        id="em-new"
                        type="email"
                        required
                        value={newEmail}
                        onChange={(e) => setNewEmail(e.target.value)}
                        placeholder="emailbaru@mail.kampus.ac.id"
                        className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="min-h-11 rounded-lg border border-line-strong bg-canvas px-5 text-sm font-semibold text-ink hover:bg-subtle disabled:opacity-50"
                    >
                      Kirim kode OTP ke email baru
                    </button>
                  </form>
                ) : (
                  <form onSubmit={verifyEmailChange} className="space-y-4">
                    <div>
                      <label htmlFor="em-otp" className="mb-1 block text-xs font-semibold text-ink">
                        Kode OTP untuk {newEmail}
                      </label>
                      <input
                        id="em-otp"
                        type="text"
                        inputMode="numeric"
                        required
                        value={emailOtp}
                        onChange={(e) => setEmailOtp(e.target.value)}
                        placeholder="000000"
                        className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 font-mono text-base tracking-widest"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="min-h-11 rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
                    >
                      Verifikasi & ganti email
                    </button>
                  </form>
                )}
              </div>

              {/* Self-service Account Deactivation & Anonymization (UU PDP) */}
              <form
                onSubmit={deactivateAccount}
                className="lg:col-span-2 rounded-lg border border-[#FECDD3] bg-surface p-6 space-y-4"
              >
                <div className="space-y-1">
                  <h2 className="text-base font-bold text-err-text">Nonaktifkan akun & anonimisasi data pribadi</h2>
                  <p className="text-xs leading-relaxed text-ink-2">
                    Sesuai UU Pelindungan Data Pribadi, kamu dapat menonaktifkan akun dan menganonimkan data pribadimu. Pastikan seluruh pesanan aktif dan pencairan saldo sudah selesai sebelum melanjutkan.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-end">
                  <div>
                    <label htmlFor="del-acc-pw" className="mb-1 block text-xs font-semibold text-ink">
                      Konfirmasi kata sandi saat ini
                    </label>
                    <input
                      id="del-acc-pw"
                      type="password"
                      required
                      value={deletePassword}
                      onChange={(e) => setDeletePassword(e.target.value)}
                      placeholder="Masukkan kata sandimu"
                      className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm"
                    />
                  </div>
                  <label htmlFor="del-acc-chk" className="flex min-h-11 items-center gap-2.5 text-xs text-ink">
                    <input
                      id="del-acc-chk"
                      type="checkbox"
                      checked={confirmDelete}
                      onChange={(e) => setConfirmDelete(e.target.checked)}
                      className="h-4 w-4 accent-err-text"
                    />
                    <span>Saya paham akun akan dinonaktifkan dan data pribadi dianonimkan permanen.</span>
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={busy || !confirmDelete || !deletePassword}
                  className="min-h-11 rounded-lg bg-err-text px-5 text-sm font-semibold text-white disabled:opacity-50"
                >
                  Nonaktifkan akun saya
                </button>
              </form>
            </div>
          )}

          {tab === 'perangkat' && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-ink-2">
                  Keluar dari perangkat yang tidak kamu kenali untuk melindungi akun dan saldo escrow.
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void logoutAll()}
                  className="min-h-10 rounded-lg border border-[#FECDD3] px-4 text-xs font-semibold text-err-text hover:bg-err-bg"
                >
                  Keluar dari semua perangkat
                </button>
              </div>
              {devices.length === 0 ? (
                <EmptyState
                  title="Tidak ada daftar perangkat aktif"
                  description="Sesi perangkat yang sedang masuk akan ditampilkan di sini."
                />
              ) : (
                <div className="divide-y divide-line rounded-lg border border-line bg-surface">
                  {devices.map((dev) => (
                    <div key={String(dev.id)} className="flex flex-wrap items-center justify-between gap-4 p-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-bold text-ink">{dev.nama_perangkat || 'Perangkat Web'}</p>
                          {dev.perangkat_ini && <StatusTag label="Perangkat ini" tone="ok" showLiveDot />}
                        </div>
                        <p className="text-xs text-ink-2">
                          Terakhir aktif: {formatDateWib(dev.terakhir_dipakai || dev.dibuat_pada)}
                        </p>
                      </div>
                      {!dev.perangkat_ini && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void revokeDevice(dev.id)}
                          className="min-h-9 rounded-lg border border-[#FECDD3] px-3 text-xs font-semibold text-err-text hover:bg-err-bg"
                        >
                          Keluarkan
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {tab === 'notifikasi' && (
            <div className="space-y-6">
              <section className="rounded-lg border border-line bg-surface p-5 space-y-3">
                <div>
                  <h2 className="text-base font-bold text-ink">Preferensi kanal notifikasi</h2>
                  <p className="text-xs text-ink-2">
                    Pilih kanal pemberitahuan yang ingin kamu aktifkan untuk pembaruan pesanan, pembayaran, dan pengumuman.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {notifPrefs.map((pref) => (
                    <label
                      key={`${pref.kanal}-${pref.tipe}`}
                      className="flex min-h-12 items-center justify-between gap-3 rounded-lg border border-line bg-canvas px-3.5 text-xs"
                    >
                      <span className="font-semibold text-ink capitalize">
                        {pref.tipe.replaceAll('_', ' ')} ({pref.kanal.replace('_', ' ')})
                      </span>
                      <input
                        type="checkbox"
                        checked={pref.aktif}
                        onChange={() => void toggleNotifPref(pref)}
                        className="h-4 w-4 accent-brand"
                      />
                    </label>
                  ))}
                </div>
              </section>

              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-ink">Kotak masuk notifikasi</h2>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void markAllNotificationsRead()}
                      className="text-xs font-semibold text-brand hover:underline"
                    >
                      Tandai semua dibaca
                    </button>
                  )}
                </div>
                {notifications.length === 0 ? (
                  <EmptyState
                    title="Belum ada notifikasi"
                    description="Pembaruan pesanan, pembayaran escrow, verifikasi KTM, dan pengumuman akan muncul di sini."
                  />
                ) : (
                  <div className="divide-y divide-line rounded-lg border border-line bg-surface">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`flex flex-wrap items-start justify-between gap-3 p-4 ${
                          n.dibaca_pada ? '' : 'bg-brand-soft/40'
                        }`}
                      >
                        <div className="space-y-1">
                          <p className="text-sm font-semibold text-ink">{n.judul || 'Pemberitahuan'}</p>
                          <p className="text-xs text-ink-2">{n.isi || n.pesan || '-'}</p>
                          <p className="text-[11px] text-ink-muted">{formatDateWib(n.dibuat_pada || n.created_at)}</p>
                        </div>
                        {!n.dibaca_pada && (
                          <button
                            type="button"
                            onClick={() => void markNotificationRead(n.id)}
                            className="min-h-9 rounded-lg border border-line-strong bg-surface px-3 text-xs font-semibold text-ink hover:bg-subtle"
                          >
                            Tandai dibaca
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {tab === 'favorit' && (
            favorites.length === 0 ? (
              <EmptyState
                title="Belum ada keahlian favorit"
                description="Simpan keahlian yang ingin kamu bandingkan atau pesan lagi di lain waktu dari halaman detail keahlian."
                action={
                  <Link
                    to="/"
                    className="inline-flex min-h-11 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white"
                  >
                    Jelajahi katalog
                  </Link>
                }
              />
            ) : (
              <div className="divide-y divide-line rounded-lg border border-line bg-surface">
                {favorites.map((fav) => {
                  const svcId = fav.jasa?.id || fav.jasa_id || fav.id
                  const title = fav.jasa?.judul || fav.judul || 'Keahlian tersimpan'
                  const price = fav.jasa?.harga ?? fav.harga
                  return (
                    <div key={fav.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                      <div>
                        <Link to={`/jasa/${svcId}`} className="text-sm font-bold text-ink hover:text-brand hover:underline">
                          {title}
                        </Link>
                        {typeof price === 'number' && (
                          <p className="text-xs text-ink-2">{formatRupiah(price)}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void removeFavorite(svcId)}
                        className="min-h-9 rounded-lg border border-line-strong px-3 text-xs font-semibold text-err-text hover:bg-err-bg"
                      >
                        Hapus
                      </button>
                    </div>
                  )
                })}
              </div>
            )
          )}

          {tab === 'sanksi' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="space-y-4">
                <h2 className="text-base font-bold text-ink">Riwayat sanksi akun ({sanctions.length})</h2>
                {sanctions.length === 0 ? (
                  <EmptyState
                    title="Tidak ada catatan sanksi"
                    description="Akunmu berada dalam status baik dan patuh terhadap Syarat dan Ketentuan Beresin."
                  />
                ) : (
                  <div className="divide-y divide-line rounded-lg border border-line bg-surface">
                    {sanctions.map((s) => (
                      <div key={s.id} className="p-4 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <StatusTag label={s.tingkat.toUpperCase()} tone="err" />
                          <span className="text-xs text-ink-2">{formatDateWib(s.dibuat_pada || s.created_at)}</span>
                        </div>
                        <p className="text-sm text-ink">{s.alasan || '-'}</p>
                        { (s.selesai || s.sampai) && <p className="text-xs text-ink-2">Berlaku sampai: {formatDateWib(s.selesai || s.sampai)}</p>}
                      </div>
                    ))}
                  </div>
                )}

                {appeals.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <h3 className="text-sm font-bold text-ink">Status banding saya</h3>
                    <div className="divide-y divide-line rounded-lg border border-line bg-surface">
                      {appeals.map((ap) => (
                        <div key={ap.id} className="p-4 space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-xs text-ink-2">#{ap.id}</span>
                            <StatusTag label={ap.status || 'DIAJUKAN'} tone={orderStatusTone(ap.status)} />
                          </div>
                          <p className="text-xs text-ink">{ap.alasan}</p>
                          {(ap.catatan || ap.catatan_admin) && (
                            <p className="text-xs text-ink-2">Catatan Admin: {ap.catatan || ap.catatan_admin}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              <form onSubmit={submitAppeal} className="h-fit rounded-lg border border-line bg-surface p-6 space-y-4">
                <h2 className="text-base font-bold text-ink">Ajukan banding sanksi</h2>
                <p className="text-xs text-ink-2">
                  Banding akan diperiksa oleh Admin yang berbeda dari penjatuh sanksi awal untuk menjaga objektivitas.
                </p>
                <div>
                  <label htmlFor="ap-sanksi" className="mb-1 block text-xs font-semibold text-ink">
                    Pilih sanksi terkait
                  </label>
                  <select
                    id="ap-sanksi"
                    required
                    value={appealSanctionId}
                    onChange={(e) => setAppealSanctionId(e.target.value)}
                    className="min-h-11 w-full rounded-lg border border-line-strong bg-canvas px-3 text-sm"
                  >
                    <option value="">Pilih sanksi</option>
                    {sanctions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.tingkat.toUpperCase()} - {(s.alasan || s.id).slice(0, 40)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="ap-alasan" className="mb-1 block text-xs font-semibold text-ink">
                    Penjelasan dan klarifikasi · Minimal 20 karakter
                  </label>
                  <textarea
                    id="ap-alasan"
                    rows={4}
                    required
                    minLength={20}
                    value={appealReason}
                    onChange={(e) => setAppealReason(e.target.value)}
                    placeholder="Jelaskan kronologi dan bukti pendukung keberatanmu"
                    className="w-full rounded-lg border border-line-strong bg-canvas p-3 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy || sanctions.length === 0}
                  className="min-h-11 w-full rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
                >
                  Kirim pengajuan banding
                </button>
              </form>
            </div>
          )}
          </div>
        </div>
      )}
    </div>
  )
}
