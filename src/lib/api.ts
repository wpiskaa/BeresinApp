import { handleDemoRequest, isDemoModeEnabled } from './demo-store'

const ACCESS_TOKEN_KEY = 'beresin_access_token'
const REFRESH_TOKEN_KEY = 'beresin_refresh_token'

export const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') || '/api/v1'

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

export function getAccessToken(): string | null {
  try {
    return localStorage.getItem(ACCESS_TOKEN_KEY)
  } catch {
    return null
  }
}

export function getRefreshToken(): string | null {
  try {
    return localStorage.getItem(REFRESH_TOKEN_KEY)
  } catch {
    return null
  }
}

export function setTokens(accessToken: string, refreshToken?: string | null): void {
  try {
    localStorage.setItem(ACCESS_TOKEN_KEY, accessToken)
    if (refreshToken) {
      localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken)
    }
  } catch {
    // Storage may be unavailable in restricted browsing modes
  }
}

export function clearTokens(): void {
  try {
    localStorage.removeItem(ACCESS_TOKEN_KEY)
    localStorage.removeItem(REFRESH_TOKEN_KEY)
  } catch {
    // Ignore storage errors
  }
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
  if (isDemoModeEnabled()) {
    try {
      return await handleDemoRequest<T>(path, options)
    } catch (err) {
      const status = (err as { status?: number })?.status || 422
      const msg = err instanceof Error ? err.message : 'Permintaan uji coba gagal.'
      throw new ApiError(msg, status)
    }
  }

  const { method = 'GET', body, query, headers = {}, skipAuthRefresh = false } = options
  const url = getApiUrl(path, query)

  const performFetch = async () => {
    const token = getAccessToken()
    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData
    const reqHeaders: Record<string, string> = {
      Accept: 'application/json',
      ...headers,
    }
    if (token) {
      reqHeaders.Authorization = `Bearer ${token}`
    }
    if (body !== undefined && !isFormData && !reqHeaders['Content-Type']) {
      reqHeaders['Content-Type'] = 'application/json'
    }

    return fetch(url, {
      method,
      headers: reqHeaders,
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
