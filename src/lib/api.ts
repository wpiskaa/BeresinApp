const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api'

const ACCESS_KEY = 'beresin_access_token'
const REFRESH_KEY = 'beresin_refresh_token'

export interface ApiEnvelope<T = unknown> {
  success: boolean
  message: string
  data: T
  meta?: {
    current_page?: number
    per_page?: number
    total?: number
    last_page?: number
  }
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
    return localStorage.getItem(ACCESS_KEY)
  } catch {
    return null
  }
}

export function setTokens(accessToken: string | null, refreshToken?: string | null) {
  try {
    if (accessToken) localStorage.setItem(ACCESS_KEY, accessToken)
    else localStorage.removeItem(ACCESS_KEY)

    if (refreshToken !== undefined) {
      if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken)
      else localStorage.removeItem(REFRESH_KEY)
    }
  } catch {
    // Ignore storage restriction errors in private contexts
  }
}

export function clearTokens() {
  setTokens(null, null)
}

export async function apiRequest<T = unknown>(
  path: string,
  options: {
    method?: string
    body?: Record<string, unknown> | FormData
    query?: Record<string, string | number | boolean | undefined | null>
    signal?: AbortSignal
  } = {},
): Promise<ApiEnvelope<T>> {
  const { method = 'GET', body, query, signal } = options
  const url = new URL(`${API_BASE}${path}`, window.location.origin)

  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== '') {
        url.searchParams.set(k, String(v))
      }
    }
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
  }
  const token = getAccessToken()
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  let fetchBody: BodyInit | undefined
  if (body instanceof FormData) {
    fetchBody = body
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    fetchBody = JSON.stringify(body)
  }

  let res: Response
  try {
    res = await fetch(url.toString(), { method, headers, body: fetchBody, signal })
  } catch {
    throw new ApiError('Tidak dapat terhubung ke server API. Periksa koneksi internet lalu coba lagi.', 0)
  }

  const text = await res.text()
  let parsed: Partial<ApiEnvelope<T>> = {}
  try {
    parsed = text ? (JSON.parse(text) as Partial<ApiEnvelope<T>>) : {}
  } catch {
    parsed = { success: false, message: 'Respons server tidak valid.' }
  }

  if (!res.ok) {
    const firstFieldError = parsed.errors
      ? Object.values(parsed.errors).flat()[0]
      : undefined
    throw new ApiError(
      firstFieldError || parsed.message || `Permintaan gagal (kode ${res.status}).`,
      res.status,
      parsed.errors,
    )
  }

  return {
    success: parsed.success ?? true,
    message: parsed.message ?? '',
    data: parsed.data as T,
    meta: parsed.meta,
    errors: parsed.errors,
  }
}

export function formatRupiah(nominal?: number | string | null): string {
  if (nominal === undefined || nominal === null || nominal === '') return 'Rp0'
  const num = typeof nominal === 'string' ? Number(nominal) : nominal
  if (Number.isNaN(num)) return 'Rp0'
  return `Rp${Math.round(num).toLocaleString('id-ID')}`
}

export function formatDateWib(value?: string | null): string {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  const pad = (n: number) => String(n).padStart(2, '0')
  const wib = new Date(date.getTime() + 7 * 60 * 60 * 1000)
  const dd = pad(wib.getUTCDate())
  const mm = pad(wib.getUTCMonth() + 1)
  const yyyy = wib.getUTCFullYear()
  const hh = pad(wib.getUTCHours())
  const min = pad(wib.getUTCMinutes())
  return `${dd}-${mm}-${yyyy} ${hh}:${min} WIB`
}

export function getApiUrl(path: string): string {
  return `${API_BASE}${path}`
}
