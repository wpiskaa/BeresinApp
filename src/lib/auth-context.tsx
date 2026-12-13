import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { apiRequest, clearTokens, getAccessToken, setTokens } from './api'

export interface UserProfile {
  id: string
  nama: string
  email: string
  no_whatsapp?: string
  role_aktif?: 'user' | 'jasa' | 'admin' | string
  roles?: string[]
  status?: string
  email_verified_at?: string | null
  avatar_url?: string | null
  penyedia_profil?: {
    id?: string
    nama_tampilan?: string
    status_verifikasi?: string
    rating_rata?: number
    jumlah_selesai?: number
    skor_keandalan?: number
  } | null
}

interface AuthContextValue {
  user: UserProfile | null
  loading: boolean
  refreshUser: () => Promise<void>
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  switchRole: (role: 'user' | 'jasa') => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

function extractUser(data: unknown): UserProfile | null {
  if (!data || typeof data !== 'object') return null
  const rec = data as Record<string, unknown>
  if (rec.user && typeof rec.user === 'object') return rec.user as UserProfile
  if (rec.id && rec.email) return rec as unknown as UserProfile
  return null
}

function extractTokens(data: unknown): { access?: string; refresh?: string } {
  if (!data || typeof data !== 'object') return {}
  const rec = data as Record<string, unknown>
  const access =
    (typeof rec.access_token === 'string' && rec.access_token) ||
    (typeof rec.token === 'string' && rec.token) ||
    undefined
  const refresh =
    (typeof rec.refresh_token === 'string' && rec.refresh_token) || undefined
  return { access, refresh }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState<boolean>(true)

  const refreshUser = useCallback(async () => {
    const token = getAccessToken()
    if (!token) {
      setUser(null)
      setLoading(false)
      return
    }
    try {
      const res = await apiRequest('/me')
      setUser(extractUser(res.data))
    } catch {
      clearTokens()
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refreshUser()
  }, [refreshUser])

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email, password, device_name: 'Beresin Web' },
    })
    const { access, refresh } = extractTokens(res.data)
    if (access) setTokens(access, refresh ?? null)
    const u = extractUser(res.data)
    if (u) setUser(u)
    else await refreshUser()
  }, [refreshUser])

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' })
    } catch {
      // Clear local session even if server token already expired
    } finally {
      clearTokens()
      setUser(null)
    }
  }, [])

  const switchRole = useCallback(async (role: 'user' | 'jasa') => {
    await apiRequest('/auth/role', { method: 'POST', body: { role } })
    await refreshUser()
  }, [refreshUser])

  return (
    <AuthContext.Provider value={{ user, loading, refreshUser, login, logout, switchRole }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth harus dipakai di dalam AuthProvider')
  return ctx
}
