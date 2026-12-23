import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ApiError,
  apiRequest,
  clearTokens,
  extractTokensFromPayload,
  getAccessToken,
  getRefreshToken,
  setTokens,
  subscribeAuthExpired,
} from './api'

export interface AuthUser {
  id: string
  nama: string
  email: string
  no_whatsapp?: string | null
  bio?: string | null
  foto_url?: string | null
  role?: string
  role_aktif?: 'user' | 'jasa' | 'admin' | string
  punya_peran_penyedia?: boolean
  role_registrasi?: 'pencari' | 'penyedia' | string
  roles?: Array<string | { name?: string; nama?: string }>
  is_admin?: boolean
  status?: string
  status_verifikasi?: string
}

export function isProviderAccount(user?: AuthUser | null): boolean {
  return user?.role_aktif === 'jasa'
}

export function isBuyerAccount(user?: AuthUser | null): boolean {
  return user?.role_aktif === 'user'
}

export function isAdminAccount(user?: AuthUser | null): boolean {
  if (!user) return false
  if (user.is_admin === true) return true
  if (typeof user.role_aktif === 'string' && user.role_aktif.toLowerCase() === 'admin') return true
  if (typeof user.role === 'string' && user.role.toLowerCase() === 'admin') return true
  if (Array.isArray(user.roles)) {
    const hasAdminRole = user.roles.some((r) => {
      if (typeof r === 'string') return r.toLowerCase() === 'admin'
      if (r && typeof r === 'object') {
        return (r.name || r.nama || '').toLowerCase() === 'admin'
      }
      return false
    })
    if (hasAdminRole) return true
  }
  return false
}

interface AuthContextValue {
  user: AuthUser | null
  loading: boolean
  sessionNotice: string | null
  clearSessionNotice: () => void
  login: (email: string, password: string) => Promise<AuthUser | null>
  logout: () => Promise<void>
  logoutAll: () => Promise<void>
  switchRole: (role: 'user' | 'jasa') => Promise<void>
  refreshUser: () => Promise<AuthUser | null>
}

const IDLE_TIMEOUT_MS = 30 * 60 * 1000
const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [sessionNotice, setSessionNotice] = useState<string | null>(null)
  const idleTimerRef = useRef<number | null>(null)

  const clearSessionNotice = useCallback(() => {
    setSessionNotice(null)
  }, [])

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    const token = getAccessToken()
    if (!token) {
      setUser(null)
      setLoading(false)
      return null
    }
    try {
      const res = await apiRequest<AuthUser>('/me')
      if (res.data && typeof res.data === 'object') {
        setUser(res.data)
        return res.data
      }
      setUser(null)
      return null
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        clearTokens()
        setUser(null)
      }
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refreshUser()
  }, [refreshUser])

  useEffect(() => {
    return subscribeAuthExpired(() => {
      setUser(null)
      setSessionNotice('Sesi masuk telah kedaluwarsa. Silakan masuk kembali untuk melanjutkan.')
    })
  }, [])

  const logout = useCallback(async () => {
    const refreshToken = getRefreshToken()
    try {
      if (getAccessToken()) {
        await apiRequest('/auth/logout', {
          method: 'POST',
          body: refreshToken ? { refresh_token: refreshToken } : {},
          skipAuthRefresh: true,
        })
      }
    } catch {
      // Clear local session even if network fails
    } finally {
      clearTokens()
      setUser(null)
    }
  }, [])

  const logoutAll = useCallback(async () => {
    try {
      await apiRequest('/auth/logout-all', { method: 'POST', skipAuthRefresh: true })
    } finally {
      clearTokens()
      setUser(null)
    }
  }, [])

  // 30-minute inactivity auto-logout for authenticated sessions
  useEffect(() => {
    if (!user) {
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current)
        idleTimerRef.current = null
      }
      return
    }

    const resetIdleTimer = () => {
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current)
      }
      idleTimerRef.current = window.setTimeout(() => {
        void logout()
        setSessionNotice('Kamu keluar otomatis karena tidak ada aktivitas selama 30 menit.')
      }, IDLE_TIMEOUT_MS)
    }

    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'scroll', 'touchstart']
    events.forEach((ev) => window.addEventListener(ev, resetIdleTimer, { passive: true }))
    resetIdleTimer()

    return () => {
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current)
        idleTimerRef.current = null
      }
      events.forEach((ev) => window.removeEventListener(ev, resetIdleTimer))
    }
  }, [user, logout])

  const login = useCallback(
    async (email: string, password: string): Promise<AuthUser | null> => {
      setSessionNotice(null)
      const res = await apiRequest<Record<string, unknown>>('/auth/login', {
        method: 'POST',
        body: { email, password, device_name: 'Beresin Web' },
        skipAuthRefresh: true,
      })
      const { accessToken, refreshToken } = extractTokensFromPayload(res.data)
      if (accessToken) {
        setTokens(accessToken, refreshToken)
      }
      return refreshUser()
    },
    [refreshUser],
  )

  const switchRole = useCallback(
    async (role: 'user' | 'jasa') => {
      await apiRequest('/auth/role', {
        method: 'POST',
        body: { role },
      })
      await refreshUser()
    },
    [refreshUser],
  )

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        sessionNotice,
        clearSessionNotice,
        login,
        logout,
        logoutAll,
        switchRole,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider')
  }
  return ctx
}
