const ACCESS_TOKEN_KEY = 'beresin_access_token'
const REFRESH_TOKEN_KEY = 'beresin_refresh_token'

const IS_LOCAL_DEV =
  import.meta.env.DEV &&
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')

export const API_BASE = IS_LOCAL_DEV
  ? '/api/v1'
  : (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') ||
    'https://api.serverrafli.my.id/api/v1'

const MEDIA_ORIGIN = (() => {
  const configured = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim()
  if (configured && /^https?:\/\//i.test(configured)) {
    try {
      return new URL(configured).origin
    } catch {
      // Fallback below
    }
  }
  return 'https://api.serverrafli.my.id'
})()

export function resolveMediaUrl(url?: string | null): string | null {
  if (!url) return null
  const trimmed = url.trim()
  if (!trimmed) return null
  if (trimmed.startsWith('blob:') || trimmed.startsWith('data:')) return trimmed
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//i.test(trimmed)) {
    return trimmed.replace(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i, MEDIA_ORIGIN)
  }
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  const path = trimmed.startsWith('/') ? trimmed : `/${trimmed}`
  return `${MEDIA_ORIGIN}${path}`
}

export interface ApiMeta {
  current_page?: number
  per_page?: number
  total?: number
  last_page?: number
}

export interface ApiEnvelope<T = unknown> {
  success: boolean
  message: string
  data: T
  meta?: ApiMeta
  errors?: Record<string, string[]>
}

export class ApiError extends Error {
  status: number
  errors?: Record<string, string[]>

  constructor(message: string, status: number, errors?: Record<string, string[]>) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors
  }
}

function getSharedCookieDomain(): string | null {
  if (typeof window === 'undefined') return null
  const host = window.location.hostname.toLowerCase()
  if (host === 'beresinser.my.id' || host.endsWith('.beresinser.my.id')) {
    return '.beresinser.my.id'
  }
  return null
}

export function readSharedCookie(name: string): string | null {
  if (typeof document === 'undefined') return null
  const prefix = `${encodeURIComponent(name)}=`
  const parts = document.cookie.split(';')
  for (const part of parts) {
    const trimmed = part.trim()
    if (trimmed.startsWith(prefix)) {
      try {
        return decodeURIComponent(trimmed.slice(prefix.length))
      } catch {
        return trimmed.slice(prefix.length)
      }
    }
  }
  return null
}

export function writeSharedCookie(name: string, value: string, maxAgeSeconds = 60 * 60 * 24 * 14): void {
  if (typeof document === 'undefined') return
  const domain = getSharedCookieDomain()
  if (!domain) return
  const secure = window.location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; Domain=${domain}; Path=/; Max-Age=${maxAgeSeconds}; SameSite=Lax${secure}`
}

export function getAuthEntryUrl(): string {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname
    if (host === 'localhost' || host === '127.0.0.1') return '/auth'
  }
  const configured = (import.meta.env.VITE_AUTH_URL as string | undefined)?.replace(/\/+$/, '')
  return `${configured || 'https://login.beresinser.my.id'}/auth`
}

function clearSharedCookie(name: string): void {
  if (typeof document === 'undefined') return
  const domain = getSharedCookieDomain()
  if (!domain) return
  const secure = window.location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = `${encodeURIComponent(name)}=; Domain=${domain}; Path=/; Max-Age=0; SameSite=Lax${secure}`
}

export function getAccessToken(): string | null {
  try {
    const local = localStorage.getItem(ACCESS_TOKEN_KEY)
    if (local) return local
    const shared = readSharedCookie(ACCESS_TOKEN_KEY)
    if (shared) {
      localStorage.setItem(ACCESS_TOKEN_KEY, shared)
      return shared
    }
    return null
  } catch {
    return readSharedCookie(ACCESS_TOKEN_KEY)
  }
}

export function getRefreshToken(): string | null {
  try {
    const local = localStorage.getItem(REFRESH_TOKEN_KEY)
    if (local) return local
    const shared = readSharedCookie(REFRESH_TOKEN_KEY)
    if (shared) {
      localStorage.setItem(REFRESH_TOKEN_KEY, shared)
      return shared
    }
    return null
  } catch {
    return readSharedCookie(REFRESH_TOKEN_KEY)
  }
}

export function setTokens(accessToken: string, refreshToken?: string | null): void {
  try {
    localStorage.setItem(ACCESS_TOKEN_KEY, accessToken)
    if (refreshToken) {
      localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken)
    } else {
      localStorage.removeItem(REFRESH_TOKEN_KEY)
    }
  } catch {
    // Storage may be unavailable in restricted browsing modes
  }
  writeSharedCookie(ACCESS_TOKEN_KEY, accessToken)
  if (refreshToken) {
    writeSharedCookie(REFRESH_TOKEN_KEY, refreshToken)
  } else {
    clearSharedCookie(REFRESH_TOKEN_KEY)
  }
}

export function clearTokens(): void {
  try {
    localStorage.removeItem(ACCESS_TOKEN_KEY)
    localStorage.removeItem(REFRESH_TOKEN_KEY)
  } catch {
    // Ignore storage errors
  }
  clearSharedCookie(ACCESS_TOKEN_KEY)
  clearSharedCookie(REFRESH_TOKEN_KEY)
}

type AuthExpiredListener = () => void
const authExpiredListeners = new Set<AuthExpiredListener>()

export function subscribeAuthExpired(listener: AuthExpiredListener): () => void {
  authExpiredListeners.add(listener)
  return () => {
    authExpiredListeners.delete(listener)
  }
}

function notifyAuthExpired(): void {
  authExpiredListeners.forEach((fn) => fn())
}

export function extractTokensFromPayload(payload: unknown): {
  accessToken: string | null
  refreshToken: string | null
} {
  if (!payload || typeof payload !== 'object') {
    return { accessToken: null, refreshToken: null }
  }
  const obj = payload as Record<string, unknown>
  const nested = obj.token && typeof obj.token === 'object' ? (obj.token as Record<string, unknown>) : null

  const accessToken =
    (typeof nested?.access_token === 'string' && nested.access_token) ||
    (typeof obj.access_token === 'string' && obj.access_token) ||
    (typeof obj.token === 'string' && obj.token) ||
    null

  const refreshToken =
    (typeof nested?.refresh_token === 'string' && nested.refresh_token) ||
    (typeof obj.refresh_token === 'string' && obj.refresh_token) ||
    null

  return { accessToken, refreshToken }
}

export function getApiUrl(path: string, query?: Record<string, string | number | boolean | null | undefined>): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const base = `${API_BASE}${normalizedPath}`
  if (!query) return base

  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue
    params.set(key, String(value))
  }
  const qs = params.toString()
  return qs ? `${base}?${qs}` : base
}

let inflightRefresh: Promise<boolean> | null = null

async function attemptTokenRefresh(): Promise<boolean> {
  if (inflightRefresh) return inflightRefresh

  inflightRefresh = (async () => {
    const refreshToken = getRefreshToken()
    if (!refreshToken) return false

    try {
      const response = await fetch(getApiUrl('/auth/refresh'), {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          refresh_token: refreshToken,
          device_name: 'Beresin Web',
        }),
      })
      if (!response.ok) return false

      const json = (await response.json()) as ApiEnvelope<Record<string, unknown>>
      const { accessToken, refreshToken: nextRefresh } = extractTokensFromPayload(json?.data)
      if (!accessToken) return false

      setTokens(accessToken, nextRefresh || refreshToken)
      return true
    } catch {
      return false
    } finally {
      inflightRefresh = null
    }
  })()

  return inflightRefresh
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  query?: Record<string, string | number | boolean | null | undefined>
  headers?: Record<string, string>
  skipAuthRefresh?: boolean
  signal?: AbortSignal
}

function buildErrorMessage(json: Partial<ApiEnvelope<unknown>> | null, status: number): string {
  if (json?.errors && typeof json.errors === 'object') {
    const firstField = Object.values(json.errors)[0]
    if (Array.isArray(firstField) && firstField[0]) {
      return firstField[0]
    }
  }
  if (typeof json?.message === 'string' && json.message.trim()) {
    return json.message
  }
  if (status === 401) return 'Sesi masuk berakhir. Silakan masuk kembali.'
  if (status === 403) return 'Kamu tidak memiliki izin untuk melakukan tindakan ini.'
  if (status === 404) return 'Data tidak ditemukan di server.'
  if (status === 429) return 'Terlalu banyak permintaan. Coba lagi sebentar lagi.'
  return `Permintaan gagal dengan kode status ${status}.`
}

export async function apiRequest<T = unknown>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<ApiEnvelope<T>> {
  const { method = 'GET', body, query, headers = {}, skipAuthRefresh = false, signal } = options
  const requestQuery = path === '/me' ? { ...query, __auth_nonce: Date.now() } : query
  const url = getApiUrl(path, requestQuery)

  const performFetch = async () => {
    const token = getAccessToken()
    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData
    const reqHeaders: Record<string, string> = {
      'Accept': 'application/json',
      ...headers,
    }
    if (token) {
      reqHeaders.Authorization = `Bearer ${token}`
    }
    if (body !== undefined && !isFormData && !reqHeaders['Content-Type']) {
      reqHeaders['Content-Type'] = 'application/json'
    }

    return fetch(url, {
      cache: "no-store",
      method,
      headers: reqHeaders,
      signal,
      body:
        body === undefined
          ? undefined
          : isFormData
            ? body
            : JSON.stringify(body),
    })
  }

  let response: Response
  try {
    response = await performFetch()
  } catch {
    throw new ApiError('Tidak dapat terhubung ke server. Periksa koneksi internetmu lalu coba lagi.', 0)
  }

  if (response.status === 401 && !skipAuthRefresh && !path.startsWith('/auth/')) {
    const refreshed = await attemptTokenRefresh()
    if (refreshed) {
      response = await performFetch()
    } else if (getAccessToken() || getRefreshToken()) {
      clearTokens()
      notifyAuthExpired()
    }
  }

  let json: Partial<ApiEnvelope<T>> | null = null
  const contentType = response.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    try {
      json = (await response.json()) as Partial<ApiEnvelope<T>>
    } catch {
      json = null
    }
  }

  if (!response.ok) {
    throw new ApiError(buildErrorMessage(json, response.status), response.status, json?.errors)
  }

  return {
    success: json?.success ?? true,
    message: json?.message ?? '',
    data: (json?.data as T) ?? (null as T),
    meta: json?.meta,
    errors: json?.errors,
  }
}

export function createIdempotencyKey(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`
  return `${prefix}-${random}`.replace(/[^A-Za-z0-9\-_.:]/g, '-').slice(0, 128)
}

export async function downloadApiFile(path: string, filename: string): Promise<void> {
  const performDownload = async () => {
    const token = getAccessToken()
    return fetch(getApiUrl(path), {
      cache: 'no-store',
      headers: {
        Accept: '*/*',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    })
  }

  let response: Response
  try {
    response = await performDownload()
  } catch {
    throw new ApiError('Tidak dapat terhubung ke server. Periksa koneksi internetmu lalu coba lagi.', 0)
  }

  if (response.status === 401 && !path.startsWith('/auth/')) {
    const refreshed = await attemptTokenRefresh()
    if (refreshed) response = await performDownload()
  }

  if (!response.ok) {
    let json: Partial<ApiEnvelope<unknown>> | null = null
    if ((response.headers.get('content-type') || '').includes('application/json')) {
      try {
        json = (await response.json()) as Partial<ApiEnvelope<unknown>>
      } catch {
        json = null
      }
    }
    throw new ApiError(buildErrorMessage(json, response.status), response.status, json?.errors)
  }

  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.style.display = 'none'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function formatRupiah(amount?: number | string | null): string {
  if (amount === undefined || amount === null || amount === '') return 'Rp0'
  const num = typeof amount === 'string' ? Number(amount) : amount
  if (Number.isNaN(num)) return 'Rp0'
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(num)
}

export function formatDateWib(iso?: string | null): string {
  if (!iso) return '-'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return (
    new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Jakarta',
    }).format(date) + ' WIB'
  )
}
