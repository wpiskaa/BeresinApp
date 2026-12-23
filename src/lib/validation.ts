// Clean production input validators aligned with backend OpenAPI constraints

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const WHATSAPP_RE = /^(\+?62|0)8[1-9][0-9]{6,11}$/
const BANK_NUMBER_RE = /^[0-9]{6,30}$/
const REAL_NAME_RE = /^[A-Za-zÀ-ÿ\s'.-]{3,100}$/
const USERNAME_RE = /^[a-zA-Z0-9._-]{3,24}$/
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])

export function validateRealFullName(name: string): string | null {
  const v = name.trim()
  if (v.length < 3) return 'Nama lengkap asli minimal 3 karakter.'
  if (!REAL_NAME_RE.test(v)) {
    return 'Gunakan nama lengkap asli sesuai KTM/KTP tanpa angka atau simbol acak.'
  }
  return null
}

export function validateUsername(username: string): string | null {
  const v = username.trim()
  if (!v) return 'Username tampilan wajib diisi.'
  if (!USERNAME_RE.test(v)) {
    return 'Username terdiri dari 3 sampai 24 karakter huruf, angka, titik, atau garis bawah tanpa spasi.'
  }
  return null
}

export function validateEmail(email: string): string | null {
  const v = email.trim()
  if (!v) return 'Email wajib diisi.'
  if (v.length > 190 || !EMAIL_RE.test(v)) return 'Format alamat email tidak valid.'
  return null
}

export function validateWhatsapp(phone: string, required = true): string | null {
  const v = phone.replace(/[\s-]/g, '').trim()
  if (!v) return required ? 'Nomor WhatsApp wajib diisi.' : null
  if (!WHATSAPP_RE.test(v)) {
    return 'Nomor WhatsApp harus diawali 08 atau +628 dan terdiri dari 9 sampai 14 digit angka.'
  }
  return null
}

export function validatePassword(password: string): string | null {
  if (password.length < 10) return 'Kata sandi minimal 10 karakter.'
  if (!/[A-Z]/.test(password)) {
    return 'Kata sandi harus mengandung minimal 1 huruf besar.'
  }
  return null
}

export function validatePasswordMatch(password: string, confirmation: string): string | null {
  if (password !== confirmation) return 'Konfirmasi kata sandi tidak cocok.'
  return null
}

export function validateMinLength(value: string, min: number, fieldLabel: string): string | null {
  const trimmed = value.trim()
  if (trimmed.length < min) {
    return `${fieldLabel} minimal ${min} karakter.`
  }
  return null
}

export function validatePositiveNumber(
  raw: string | number,
  min: number,
  max: number,
  fieldLabel: string,
): string | null {
  const n = Number(raw)
  if (Number.isNaN(n) || n < min) return `${fieldLabel} minimal ${min.toLocaleString('id-ID')}.`
  if (n > max) return `${fieldLabel} melebihi batas maksimal ${max.toLocaleString('id-ID')}.`
  return null
}

export function validateBankNumber(raw: string): string | null {
  const cleaned = raw.replace(/\D/g, '')
  if (!BANK_NUMBER_RE.test(cleaned)) {
    return 'Nomor rekening harus berupa 6 sampai 30 digit angka.'
  }
  return null
}

export function toWibIsoDateTime(dateStr: string, timeStr: string): string {
  const time = timeStr.length === 5 ? `${timeStr}:00` : timeStr
  return `${dateStr}T${time}+07:00`
}

export function validateFutureDate(dateStr: string, timeStr = '00:00', fieldLabel = 'Jadwal'): string | null {
  if (!dateStr) return `${fieldLabel} wajib diisi.`
  const time = timeStr.length === 5 ? `${timeStr}:00` : timeStr
  const target = new Date(`${dateStr}T${time}+07:00`)
  if (Number.isNaN(target.getTime())) return `Format ${fieldLabel.toLowerCase()} tidak valid.`
  if (target.getTime() < Date.now() - 60_000) {
    return `${fieldLabel} tidak boleh di waktu yang sudah lewat.`
  }
  return null
}

export function validateImageFile(file: File | null, maxMb: number, fieldLabel = 'Foto'): string | null {
  if (!file) return null
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return `${fieldLabel} harus berformat JPG, PNG, atau WebP.`
  }
  if (file.size > maxMb * 1024 * 1024) {
    return `Ukuran ${fieldLabel.toLowerCase()} maksimal ${maxMb} MB.`
  }
  return null
}
