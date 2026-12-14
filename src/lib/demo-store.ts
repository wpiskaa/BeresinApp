import type { ApiEnvelope, ApiRequestOptions } from './api'

const DEMO_MODE_KEY = 'beresin_demo_mode'
const DEMO_DB_KEY = 'beresin_demo_db_v3'
const DEMO_USER_KEY = 'beresin_demo_active_user'

export function isDemoModeEnabled(): boolean {
  if (import.meta.env.VITE_DEMO_MODE === 'false') return false
  try {
    const saved = localStorage.getItem(DEMO_MODE_KEY)
    if (saved === 'false') return false
    if (saved === 'true') return true
    return true
  } catch {
    return true
  }
}

export function setDemoModeEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(DEMO_MODE_KEY, enabled ? 'true' : 'false')
  } catch {
    // Ignore storage restriction
  }
}

export function resetDemoDatabase(): void {
  try {
    localStorage.removeItem(DEMO_DB_KEY)
    localStorage.removeItem(DEMO_USER_KEY)
  } catch {
    // Ignore
  }
}

function makeSvgCover(bg: string, accent: string, _title: string, tag: string): string {
  const safeTag = tag.replace(/[<>&"]/g, '')
  let centerArt = ''
  if (tag.includes('Desain') || tag.includes('Portofolio')) {
    centerArt = `<rect x="170" y="92" width="300" height="200" rx="22" fill="#FFFFFF" stroke="#E7E5E4" stroke-width="2"/><rect x="198" y="122" width="122" height="96" rx="14" fill="${accent}" fill-opacity="0.16"/><circle cx="388" cy="170" r="46" fill="#6EE7B7" fill-opacity="0.85"/><circle cx="388" cy="170" r="22" fill="${accent}"/><rect x="198" y="236" width="244" height="14" rx="7" fill="#E7E5E4"/><rect x="198" y="260" width="150" height="10" rx="5" fill="#F5F5F4"/>`
  } else if (tag.includes('Cetak')) {
    centerArt = `<rect x="196" y="78" width="248" height="162" rx="18" fill="#FFFFFF" stroke="#E7E5E4" stroke-width="2"/><rect x="226" y="110" width="188" height="16" rx="8" fill="${accent}"/><rect x="226" y="142" width="146" height="12" rx="6" fill="#D6D3D1"/><rect x="226" y="168" width="168" height="12" rx="6" fill="#E7E5E4"/><rect x="168" y="226" width="304" height="72" rx="18" fill="#1C1917"/><rect x="200" y="250" width="120" height="12" rx="6" fill="#57534E"/><circle cx="436" cy="262" r="10" fill="#6EE7B7"/>`
  } else if (tag.includes('Foto')) {
    centerArt = `<rect x="164" y="102" width="312" height="196" rx="30" fill="#1C1917"/><rect x="242" y="78" width="96" height="32" rx="10" fill="#292524"/><circle cx="320" cy="200" r="62" fill="#047857"/><circle cx="320" cy="200" r="38" fill="#064E3B"/><circle cx="320" cy="200" r="18" fill="#6EE7B7"/><circle cx="430" cy="142" r="10" fill="#FFFFFF" fill-opacity="0.85"/>`
  } else if (tag.includes('Tutor')) {
    centerArt = `<rect x="172" y="88" width="296" height="212" rx="22" fill="#FFFFFF" stroke="#E7E5E4" stroke-width="2"/><path d="M210 242 L272 184 L326 208 L424 128" stroke="${accent}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" fill="none"/><circle cx="424" cy="128" r="14" fill="#6EE7B7" stroke="${accent}" stroke-width="4"/><rect x="210" y="264" width="220" height="10" rx="5" fill="#E7E5E4"/>`
  } else if (tag.includes('Teknologi')) {
    centerArt = `<rect x="176" y="86" width="288" height="184" rx="18" fill="#1C1917"/><rect x="204" y="118" width="96" height="14" rx="7" fill="#6EE7B7"/><rect x="204" y="148" width="204" height="12" rx="6" fill="#57534E"/><rect x="204" y="176" width="164" height="12" rx="6" fill="#047857"/><rect x="204" y="204" width="128" height="12" rx="6" fill="#44403C"/><rect x="136" y="280" width="368" height="18" rx="9" fill="#D6D3D1"/>`
  } else {
    centerArt = `<rect x="172" y="88" width="296" height="212" rx="22" fill="#FFFFFF" stroke="#E7E5E4" stroke-width="2"/><path d="M212 246 C268 206 332 224 416 146" stroke="${accent}" stroke-width="7" stroke-dasharray="10 10" fill="none"/><circle cx="212" cy="246" r="12" fill="#1C1917"/><path d="M416 178 C416 178 446 146 446 122 A30 30 0 1 0 386 122 C386 146 416 178 416 178 Z" fill="${accent}"/><circle cx="416" cy="122" r="11" fill="#6EE7B7"/>`
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg}"/><stop offset="100%" stop-color="#F5F5F4"/></linearGradient></defs><rect width="640" height="400" fill="url(#g)"/><circle cx="96" cy="340" r="120" fill="${accent}" fill-opacity="0.08"/><circle cx="560" cy="64" r="100" fill="#6EE7B7" fill-opacity="0.2"/>${centerArt}<rect x="28" y="28" width="168" height="32" rx="16" fill="#FFFFFF" fill-opacity="0.92"/><circle cx="46" cy="44" r="4.5" fill="#6EE7B7"/><text x="58" y="48.5" font-family="Plus Jakarta Sans,sans-serif" font-size="12" font-weight="700" fill="${accent}">${safeTag}</text></svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

function makeDemoQrSvg(refCode: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="220" viewBox="0 0 220 220"><rect width="220" height="220" fill="#FFFFFF"/><rect x="16" y="16" width="54" height="54" rx="4" fill="none" stroke="#1C1917" stroke-width="8"/><rect x="30" y="30" width="26" height="26" fill="#1C1917"/><rect x="150" y="16" width="54" height="54" rx="4" fill="none" stroke="#1C1917" stroke-width="8"/><rect x="164" y="30" width="26" height="26" fill="#1C1917"/><rect x="16" y="150" width="54" height="54" rx="4" fill="none" stroke="#1C1917" stroke-width="8"/><rect x="30" y="164" width="26" height="26" fill="#1C1917"/><rect x="92" y="24" width="14" height="14" fill="#1C1917"/><rect x="118" y="24" width="14" height="14" fill="#047857"/><rect x="92" y="52" width="38" height="14" fill="#1C1917"/><rect x="24" y="92" width="26" height="14" fill="#1C1917"/><rect x="64" y="92" width="36" height="14" fill="#047857"/><rect x="114" y="92" width="24" height="14" fill="#1C1917"/><rect x="154" y="92" width="42" height="14" fill="#1C1917"/><rect x="86" y="118" width="48" height="16" fill="#047857"/><rect x="92" y="150" width="18" height="42" fill="#1C1917"/><rect x="124" y="150" width="36" height="18" fill="#1C1917"/><rect x="174" y="150" width="22" height="44" fill="#1C1917"/><rect x="124" y="178" width="38" height="16" fill="#047857"/><text x="110" y="213" text-anchor="middle" font-family="monospace" font-size="10" fill="#57534E">${refCode}</text></svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

interface DemoUser {
  id: string
  nama: string
  email: string
  password: string
  no_whatsapp: string
  bio: string
  foto_url: string | null
  role_aktif: 'user' | 'jasa'
  is_admin: boolean
  status: string
  status_verifikasi: string
}

interface DemoDb {
  users: DemoUser[]
  categories: Array<{ id: string; nama: string; slug: string; jasa_aktif_count: number }>
  zones: Array<{ id: string; nama: string; pusat_lat: number; pusat_lng: number; radius_m: number; aktif: boolean }>
  meetingPoints: Array<{ id: string; zona_id: string; nama: string; alamat: string; lat: number; lng: number }>
  services: Array<Record<string, unknown>>
  reviews: Record<string, Array<Record<string, unknown>>>
  orders: Array<Record<string, unknown>>
  messages: Record<string, Array<Record<string, unknown>>>
  payments: Record<string, Record<string, unknown>>
  requests: Array<Record<string, unknown>>
  portfolio: Array<Record<string, unknown>>
  banks: Array<Record<string, unknown>>
  payouts: Array<Record<string, unknown>>
  balance: { saldo_tersedia: number; saldo_tertahan: number; saldo_diblokir: number; mutasi: Array<Record<string, unknown>> }
  verification: { status: string; catatan_admin?: string }
  favorites: string[]
  notifications: Array<Record<string, unknown>>
  notifPrefs: Array<{ kanal: 'in_app' | 'email' | 'whatsapp'; tipe: string; aktif: boolean }>
  devices: Array<Record<string, unknown>>
  sanctions: Array<Record<string, unknown>>
  appeals: Array<Record<string, unknown>>
  announcements: Array<{ id: string; judul: string; isi: string; segmen: string; created_at: string }>
  vouchers: Array<{ id: string; kode: string; tipe: 'nominal' | 'persen'; nilai: number; aktif: boolean }>
  forbiddenRules: Array<{ id: string; kategori: string; kata_kunci: string; aktif: boolean }>
  termsVersions: Array<{ id: string; nomor_versi: string; berlaku_dari: string; ringkasan_perubahan: string; isi_markdown: string }>
  termsAcceptances: Array<Record<string, unknown>>
  adminVerifications: Array<Record<string, unknown>>
  adminDisputes: Array<Record<string, unknown>>
  adminViolations: Array<Record<string, unknown>>
  aiArticles: Array<Record<string, unknown>>
  aiTopics: Array<Record<string, unknown>>
  aiEscalations: Array<Record<string, unknown>>
}

function createInitialDb(): DemoDb {
  const now = new Date().toISOString()
  const tomorrow = new Date(Date.now() + 86400000).toISOString()
  return {
    users: [
      {
        id: 'usr-piska',
        nama: 'Piska Wijaya',
        email: 'piska@kampus.ac.id',
        password: 'password123',
        no_whatsapp: '081234567890',
        bio: 'Mahasiswa Informatika semester 6. Menerima desain presentasi, bantuan teknis laptop, dan cetak dokumen kampus.',
        foto_url: null,
        role_aktif: 'user',
        is_admin: false,
        status: 'aktif',
        status_verifikasi: 'DISETUJUI',
      },
      {
        id: 'usr-nadira',
        nama: 'Nadira Putri',
        email: 'nadira@kampus.ac.id',
        password: 'password123',
        no_whatsapp: '081299887766',
        bio: 'Mahasiswa Desain Komunikasi Visual semester 7. Berpengalaman mengerjakan poster seminar, infografis, dan deck presentasi.',
        foto_url: null,
        role_aktif: 'jasa',
        is_admin: false,
        status: 'aktif',
        status_verifikasi: 'DISETUJUI',
      },
      {
        id: 'usr-admin',
        nama: 'Admin Operasional Beresin',
        email: 'admin@beresin.id',
        password: 'admin123',
        no_whatsapp: '081100001111',
        bio: 'Tim operasional harian Beresin (07.00 - 22.00 WIB).',
        foto_url: null,
        role_aktif: 'user',
        is_admin: true,
        status: 'aktif',
        status_verifikasi: 'DISETUJUI',
      },
    ],
    categories: [
      { id: 'cat-desain', nama: 'Desain & Presentasi', slug: 'desain-presentasi', jasa_aktif_count: 2 },
      { id: 'cat-cetak', nama: 'Cetak & Jilid', slug: 'cetak-jilid', jasa_aktif_count: 1 },
      { id: 'cat-foto', nama: 'Foto & Dokumentasi', slug: 'foto-dokumentasi', jasa_aktif_count: 1 },
      { id: 'cat-tutor', nama: 'Tutor & Belajar', slug: 'tutor-belajar', jasa_aktif_count: 2 },
      { id: 'cat-tech', nama: 'Teknologi & Laptop', slug: 'teknologi-laptop', jasa_aktif_count: 1 },
      { id: 'cat-antar', nama: 'Titip & Antar Kampus', slug: 'titip-antar', jasa_aktif_count: 1 },
    ],
    zones: [
      {
        id: 'zn-utama',
        nama: 'Kampus Utama (Radius 3 km)',
        pusat_lat: -6.2,
        pusat_lng: 106.816666,
        radius_m: 3000,
        aktif: true,
      },
    ],
    meetingPoints: [
      { id: 'mp-perpus', zona_id: 'zn-utama', nama: 'Perpustakaan Pusat Universitas Indonesia', alamat: 'Jl. Lingkar Kampus Raya, Depok', lat: -6.3646, lng: 106.8295 },
      { id: 'mp-kantin', zona_id: 'zn-utama', nama: 'Stasiun Pondok Cina', alamat: 'Jl. Margonda Raya, Beji, Depok', lat: -6.369, lng: 106.8322 },
      { id: 'mp-masjid', zona_id: 'zn-utama', nama: 'Masjid Ukhuwah Islamiyah UI', alamat: 'Kampus UI Depok, Beji', lat: -6.3658, lng: 106.8318 },
      { id: 'mp-sc', zona_id: 'zn-utama', nama: 'Margo City Depok', alamat: 'Jl. Margonda Raya No. 358, Depok', lat: -6.3728, lng: 106.8347 },
      { id: 'mp-gerbang', zona_id: 'zn-utama', nama: 'Kopi Kenangan Margonda Raya', alamat: 'Jl. Margonda Raya, Kemiri Muka, Depok', lat: -6.3761, lng: 106.8331 },
    ],
    services: [
      {
        id: 'svc-1',
        judul: 'Desain Poster Acara, Feed Instagram & Slide Presentasi',
        deskripsi:
          'Pengerjaan desain visual rapi untuk seminar, organisasi mahasiswa, maupun presentasi proyek. Termasuk 2 kali revisi minor dan file siap cetak PDF serta PNG resolusi tinggi. Tidak menerima joki tugas kuliah.',
        harga: 35000,
        satuan: 'per_proyek',
        durasi_menit: 180,
        harga_termasuk_biaya: true,
        status: 'aktif',
        kategori_id: 'cat-desain',
        kategori: { id: 'cat-desain', nama: 'Desain & Presentasi' },
        foto_utama: makeSvgCover('#ECFDF5', '#047857', 'Desain Poster & Slide', 'Desain & Presentasi'),
        fotos: [
          { id: 101, url: makeSvgCover('#ECFDF5', '#047857', 'Desain Poster & Slide', 'Desain & Presentasi') },
          { id: 102, url: makeSvgCover('#F5F5F4', '#1C1917', 'Contoh Layout Presentasi', 'Portofolio Desain') },
        ],
        opsis: [
          { id: 'opt-1', nama: 'Pengerjaan kilat (selesai 6 jam)', harga_tambahan: 15000 },
          { id: 'opt-2', nama: 'Tambah file sumber editable (Figma/Canva)', harga_tambahan: 10000 },
        ],
        jadwals: [
          { hari: 'Senin', jam_mulai: '09:00', jam_selesai: '20:00', kuota: 4 },
          { hari: 'Rabu', jam_mulai: '09:00', jam_selesai: '20:00', kuota: 4 },
          { hari: 'Jumat', jam_mulai: '13:00', jam_selesai: '21:00', kuota: 3 },
        ],
        titik_temus: [
          { id: 'mp-perpus', nama: 'Perpustakaan Pusat Universitas Indonesia' },
          { id: 'mp-sc', nama: 'Margo City Depok' },
        ],
        penyedia: {
          id: 'usr-nadira',
          user_id: 'usr-nadira',
          nama_tampilan: 'Nadira Putri (DKV)',
          bio: 'Mahasiswa DKV semester 7, fokus desain editorial dan visual acara kampus.',
          status_verifikasi: 'DISETUJUI',
          rating_rata: 4.9,
          jumlah_ulasan: 24,
          jumlah_selesai: 31,
          skor_keandalan: 98,
        },
        jarak_meter: 320,
      },
      {
        id: 'svc-2',
        judul: 'Cetak Warna, Print Dokumen & Jilid Hardcover Antar Fakultas',
        deskripsi:
          'Layanan cetak warna/hitam-putih berkualitas tinggi dan jilid softcover atau hardcover untuk laporan praktikum dan naskah akhir. Diantar langsung ke titik temu fakultasmu.',
        harga: 15000,
        satuan: 'per_proyek',
        durasi_menit: 60,
        harga_termasuk_biaya: false,
        status: 'aktif',
        kategori_id: 'cat-cetak',
        kategori: { id: 'cat-cetak', nama: 'Cetak & Jilid' },
        foto_utama: makeSvgCover('#F5F5F4', '#064E3B', 'Cetak & Jilid Antar Fakultas', 'Cetak & Jilid'),
        fotos: [{ id: 201, url: makeSvgCover('#F5F5F4', '#064E3B', 'Cetak & Jilid Antar Fakultas', 'Cetak & Jilid') }],
        opsis: [
          { id: 'opt-3', nama: 'Jilid Hardcover + Pita Pembatas', harga_tambahan: 25000 },
          { id: 'opt-4', nama: 'Kertas HVS 80 gsm premium', harga_tambahan: 8000 },
        ],
        jadwals: [
          { hari: 'Senin', jam_mulai: '08:00', jam_selesai: '19:00', kuota: 10 },
          { hari: 'Selasa', jam_mulai: '08:00', jam_selesai: '19:00', kuota: 10 },
        ],
        titik_temus: [
          { id: 'mp-kantin', nama: 'Stasiun Pondok Cina' },
          { id: 'mp-perpus', nama: 'Perpustakaan Pusat Universitas Indonesia' },
        ],
        penyedia: {
          id: 'usr-piska',
          user_id: 'usr-piska',
          nama_tampilan: 'Piska Wijaya (Informatika)',
          bio: 'Cetak cepat antar fakultas sekitar kampus utama.',
          status_verifikasi: 'DISETUJUI',
          rating_rata: 4.8,
          jumlah_ulasan: 19,
          jumlah_selesai: 27,
          skor_keandalan: 97,
        },
        jarak_meter: 450,
      },
      {
        id: 'svc-3',
        judul: 'Fotografi Dokumentasi Wisuda, Seminar & Kegiatan Himpunan',
        deskripsi:
          'Sesi foto di area kampus menggunakan kamera mirrorless full-frame. Hasil 40 foto terpilih yang sudah diedit warna diserahkan maksimal H+1 melalui tautan unduhan.',
        harga: 150000,
        satuan: 'per_jam',
        durasi_menit: 120,
        harga_termasuk_biaya: true,
        status: 'aktif',
        kategori_id: 'cat-foto',
        kategori: { id: 'cat-foto', nama: 'Foto & Dokumentasi' },
        foto_utama: makeSvgCover('#ECFDF5', '#064E3B', 'Dokumentasi Wisuda & Seminar', 'Foto & Dokumentasi'),
        fotos: [{ id: 301, url: makeSvgCover('#ECFDF5', '#064E3B', 'Dokumentasi Wisuda & Seminar', 'Foto & Dokumentasi') }],
        opsis: [{ id: 'opt-5', nama: 'Tambahan 1 jam liputan', harga_tambahan: 100000 }],
        jadwals: [{ hari: 'Sabtu', jam_mulai: '07:00', jam_selesai: '17:00', kuota: 3 }],
        titik_temus: [{ id: 'mp-masjid', nama: 'Masjid Ukhuwah Islamiyah UI' }],
        penyedia: {
          id: 'usr-nadira',
          user_id: 'usr-nadira',
          nama_tampilan: 'Raka Mahendra (Ilmu Komunikasi)',
          bio: 'Fotografer acara kampus dan potret wisuda outdoor.',
          status_verifikasi: 'DISETUJUI',
          rating_rata: 4.9,
          jumlah_ulasan: 15,
          jumlah_selesai: 18,
          skor_keandalan: 99,
        },
        jarak_meter: 680,
      },
      {
        id: 'svc-4',
        judul: 'Tutor Privat Kalkulus, Statistika & Diskusi Persiapan UTS',
        deskripsi:
          'Pendampingan belajar tatap muka di Perpustakaan Pusat atau Student Center. Membahas konsep dasar dan latihan soal mandiri. Murni bimbingan belajar, bukan pengerjaan ujian.',
        harga: 45000,
        satuan: 'per_jam',
        durasi_menit: 90,
        harga_termasuk_biaya: true,
        status: 'aktif',
        kategori_id: 'cat-tutor',
        kategori: { id: 'cat-tutor', nama: 'Tutor & Belajar' },
        foto_utama: makeSvgCover('#F5F5F4', '#047857', 'Tutor Kalkulus & Statistika', 'Tutor & Belajar'),
        fotos: [{ id: 401, url: makeSvgCover('#F5F5F4', '#047857', 'Tutor Kalkulus & Statistika', 'Tutor & Belajar') }],
        opsis: [{ id: 'opt-6', nama: 'Modul ringkasan rumus tercetak', harga_tambahan: 10000 }],
        jadwals: [{ hari: 'Kamis', jam_mulai: '15:00', jam_selesai: '20:00', kuota: 2 }],
        titik_temus: [{ id: 'mp-perpus', nama: 'Perpustakaan Pusat Universitas Indonesia' }],
        penyedia: {
          id: 'usr-nadira',
          user_id: 'usr-nadira',
          nama_tampilan: 'Salsabila Rahma (Matematika)',
          bio: 'Asisten laboratorium Matematika Dasar & Statistika.',
          status_verifikasi: 'DISETUJUI',
          rating_rata: 5.0,
          jumlah_ulasan: 14,
          jumlah_selesai: 21,
          skor_keandalan: 100,
        },
        jarak_meter: 250,
      },
      {
        id: 'svc-5',
        judul: 'Instal Ulang Windows/Linux, Bersih Kipas & Upgrade SSD Laptop',
        deskripsi:
          'Perawatan laptop lambat atau panas: pembersihan debu kipas, ganti thermal paste, instalasi sistem operasi resmi dan driver lengkap. Dikerjakan langsung di titik temu co-working.',
        harga: 75000,
        satuan: 'per_proyek',
        durasi_menit: 120,
        harga_termasuk_biaya: false,
        status: 'aktif',
        kategori_id: 'cat-tech',
        kategori: { id: 'cat-tech', nama: 'Teknologi & Laptop' },
        foto_utama: makeSvgCover('#ECFDF5', '#1C1917', 'Servis & Upgrade SSD Laptop', 'Teknologi & Laptop'),
        fotos: [{ id: 501, url: makeSvgCover('#ECFDF5', '#1C1917', 'Servis & Upgrade SSD Laptop', 'Teknologi & Laptop') }],
        opsis: [{ id: 'opt-7', nama: 'Ganti thermal paste kualitas tinggi', harga_tambahan: 25000 }],
        jadwals: [{ hari: 'Selasa', jam_mulai: '13:00', jam_selesai: '19:00', kuota: 3 }],
        titik_temus: [{ id: 'mp-sc', nama: 'Margo City Depok' }],
        penyedia: {
          id: 'usr-piska',
          user_id: 'usr-piska',
          nama_tampilan: 'Piska Wijaya (Informatika)',
          bio: 'Teknisi hardware dan sistem operasi mahasiswa Informatika.',
          status_verifikasi: 'DISETUJUI',
          rating_rata: 4.8,
          jumlah_ulasan: 11,
          jumlah_selesai: 16,
          skor_keandalan: 96,
        },
        jarak_meter: 510,
      },
      {
        id: 'svc-6',
        judul: 'Editing Video Reels, Aftermovie Kepanitiaan & Subtitle',
        deskripsi:
          'Editing video vertikal 60 detik hingga aftermovie 3 menit lengkap dengan color grading rapi, transisi halus, dan teks subtitle Indonesia/Inggris.',
        harga: 85000,
        satuan: 'per_proyek',
        durasi_menit: 240,
        harga_termasuk_biaya: true,
        status: 'aktif',
        kategori_id: 'cat-desain',
        kategori: { id: 'cat-desain', nama: 'Desain & Presentasi' },
        foto_utama: makeSvgCover('#F5F5F4', '#047857', 'Editing Reels & Aftermovie', 'Desain & Presentasi'),
        fotos: [{ id: 601, url: makeSvgCover('#F5F5F4', '#047857', 'Editing Reels & Aftermovie', 'Desain & Presentasi') }],
        opsis: [{ id: 'opt-8', nama: 'Tambahan versi rasio 16:9 YouTube', harga_tambahan: 30000 }],
        jadwals: [{ hari: 'Jumat', jam_mulai: '10:00', jam_selesai: '20:00', kuota: 2 }],
        titik_temus: [{ id: 'mp-sc', nama: 'Margo City Depok' }],
        penyedia: {
          id: 'usr-nadira',
          user_id: 'usr-nadira',
          nama_tampilan: 'Bagas Aditya (DKV)',
          bio: 'Editor video dokumenter dan konten sosial media organisasi kampus.',
          status_verifikasi: 'DISETUJUI',
          rating_rata: 4.7,
          jumlah_ulasan: 9,
          jumlah_selesai: 12,
          skor_keandalan: 95,
        },
        jarak_meter: 840,
      },
      {
        id: 'svc-7',
        judul: 'Proofreading Tata Bahasa & Format Sitasi Daftar Pustaka',
        deskripsi:
          'Pengecekan ejaan EYD V, kerapian margin, daftar isi otomatis, serta perapian format sitasi APA/IEEE untuk naskah pribadi yang sudah kamu tulis sendiri.',
        harga: 40000,
        satuan: 'per_proyek',
        durasi_menit: 150,
        harga_termasuk_biaya: true,
        status: 'aktif',
        kategori_id: 'cat-tutor',
        kategori: { id: 'cat-tutor', nama: 'Tutor & Belajar' },
        foto_utama: makeSvgCover('#ECFDF5', '#047857', 'Proofreading & Format Sitasi', 'Tutor & Belajar'),
        fotos: [{ id: 701, url: makeSvgCover('#ECFDF5', '#047857', 'Proofreading & Format Sitasi', 'Tutor & Belajar') }],
        opsis: [],
        jadwals: [{ hari: 'Rabu', jam_mulai: '10:00', jam_selesai: '18:00', kuota: 3 }],
        titik_temus: [{ id: 'mp-perpus', nama: 'Perpustakaan Pusat Universitas Indonesia' }],
        penyedia: {
          id: 'usr-nadira',
          user_id: 'usr-nadira',
          nama_tampilan: 'Aulia Azzahra (Sastra Inggris)',
          bio: 'Editor bahasa Indonesia dan Inggris untuk publikasi jurnal mahasiswa.',
          status_verifikasi: 'DISETUJUI',
          rating_rata: 4.9,
          jumlah_ulasan: 17,
          jumlah_selesai: 22,
          skor_keandalan: 99,
        },
        jarak_meter: 290,
      },
      {
        id: 'svc-8',
        judul: 'Titip Beli Alat Praktikum & Pengantaran Cepat Area Kampus',
        deskripsi:
          'Bantu belanja komponen elektronika, alat tulis, atau perlengkapan praktikum di toko sekitar radius 3 km dan antar ke titik temu fakultas dengan struk transparan.',
        harga: 12000,
        satuan: 'per_proyek',
        durasi_menit: 45,
        harga_termasuk_biaya: true,
        status: 'aktif',
        kategori_id: 'cat-antar',
        kategori: { id: 'cat-antar', nama: 'Titip & Antar Kampus' },
        foto_utama: makeSvgCover('#F5F5F4', '#064E3B', 'Antar Cepat Area Kampus', 'Titip & Antar Kampus'),
        fotos: [{ id: 801, url: makeSvgCover('#F5F5F4', '#064E3B', 'Antar Cepat Area Kampus', 'Titip & Antar Kampus') }],
        opsis: [],
        jadwals: [{ hari: 'Senin', jam_mulai: '08:00', jam_selesai: '17:00', kuota: 8 }],
        titik_temus: [{ id: 'mp-gerbang', nama: 'Kopi Kenangan Margonda Raya' }],
        penyedia: {
          id: 'usr-nadira',
          user_id: 'usr-nadira',
          nama_tampilan: 'Kevin Saputra (Manajemen)',
          bio: 'Pengantaran cepat menggunakan sepeda listrik di lingkungan kampus.',
          status_verifikasi: 'DISETUJUI',
          rating_rata: 4.8,
          jumlah_ulasan: 21,
          jumlah_selesai: 34,
          skor_keandalan: 97,
        },
        jarak_meter: 920,
      },
    ],
    reviews: {
      'svc-1': [
        {
          id: 'rev-1',
          rating: 5,
          komentar: 'Desain poster seminarnya bersih, hierarki teks gampang dibaca, dan selesai lebih cepat dari jadwal.',
          tags: ['Tepat waktu', 'Rapi', 'Responsif'],
          balasan: 'Terima kasih banyak, sukses selalu untuk acara seminarnya.',
          created_at: now,
          penulis: { nama: 'Rendi Pratama' },
        },
      ],
      'svc-4': [
        {
          id: 'rev-2',
          rating: 5,
          komentar: 'Penjelasan materi integral dan peluang mudah diikuti, sangat membantu buat persiapan UTS.',
          tags: ['Ramah', 'Sesuai deskripsi'],
          created_at: now,
          penulis: { nama: 'Mila Kusuma' },
        },
      ],
    },
    orders: [
      {
        id: 'ord-demo-1',
        nomor: 'BRS-2612-001',
        status: 'DIPROSES',
        jadwal_mulai: tomorrow,
        harga_jasa: 35000,
        biaya_admin: 2500,
        total_bayar: 37500,
        catatan: 'Poster ukuran A3 warna hijau kalem untuk seminar himpunan.',
        kode_pertemuan: 'BRS482',
        pembeli_id: 'usr-piska',
        penyedia_id: 'usr-nadira',
        jasa: { id: 'svc-1', judul: 'Desain Poster Acara, Feed Instagram & Slide Presentasi' },
        pembeli: { id: 'usr-piska', nama: 'Piska Wijaya' },
        penyedia: { id: 'usr-nadira', nama: 'Nadira Putri', nama_tampilan: 'Nadira Putri (DKV)' },
        titik_temu: { nama: 'Lobi Perpustakaan Pusat', alamat: 'Gedung Perpustakaan Lt. 1' },
        perubahan_jadwals: [],
        ulasan: null,
        sengketa: null,
      },
      {
        id: 'ord-demo-2',
        nomor: 'BRS-2612-002',
        status: 'MENUNGGU_KONFIRMASI',
        jadwal_mulai: tomorrow,
        harga_jasa: 75000,
        biaya_admin: 3500,
        total_bayar: 78500,
        catatan: 'Laptop kipasnya berisik dan butuh ganti thermal paste sebelum minggu ujian.',
        kode_pertemuan: 'BRS915',
        pembeli_id: 'usr-nadira',
        penyedia_id: 'usr-piska',
        jasa: { id: 'svc-5', judul: 'Instal Ulang Windows/Linux, Bersih Kipas & Upgrade SSD Laptop' },
        pembeli: { id: 'usr-nadira', nama: 'Nadira Putri' },
        penyedia: { id: 'usr-piska', nama: 'Piska Wijaya', nama_tampilan: 'Piska Wijaya (Informatika)' },
        titik_temu: { nama: 'Student Center Co-Working', alamat: 'Gedung SC Lt. 2' },
        perubahan_jadwals: [],
        ulasan: null,
        sengketa: null,
      },
    ],
    messages: {
      'ord-demo-1': [
        {
          id: 1,
          isi: 'Halo kak, brief materi dan logo himpunan sudah siap. Nanti kita ketemu di Lobi Perpustakaan Pusat ya.',
          pengirim_id: 'usr-piska',
          pengirim: { id: 'usr-piska', nama: 'Piska Wijaya' },
          created_at: now,
        },
        {
          id: 2,
          isi: 'Siap kak, saya sudah terima pembayaran escrow. Saya mulai sketsa layout hari ini ya.',
          pengirim_id: 'usr-nadira',
          pengirim: { id: 'usr-nadira', nama: 'Nadira Putri' },
          created_at: now,
        },
      ],
    },
    payments: {
      'ord-demo-1': {
        id: 'pay-demo-1',
        referensi_gateway: 'SBX-BRS-2612001',
        vendor: 'sandbox',
        metode: 'qris',
        nominal: 37500,
        status: 'BERHASIL',
        dibayar_pada: now,
        qr_url: makeDemoQrSvg('SBX-BRS-2612001'),
      },
    },
    requests: [
      {
        id: 'req-demo-1',
        judul: 'Butuh fotografer dokumentasi bedah buku di Student Center (2 jam)',
        deskripsi: 'Acara komunitas literasi mahasiswa hari Sabtu pagi jam 09.00 WIB, butuh dokumentasi foto peserta dan pembicara.',
        anggaran: 200000,
        tenggat: tomorrow,
        status: 'AKTIF',
        kategori: { id: 'cat-foto', nama: 'Foto & Dokumentasi' },
        penawarans: [
          {
            id: 'off-demo-1',
            harga: 185000,
            durasi_menit: 120,
            catatan: 'Termasuk 50 foto edit warna, serah terima via link pada hari yang sama.',
            status: 'MENUNGGU',
            penyedia: { nama_tampilan: 'Raka Mahendra (Ilmu Komunikasi)', rating_rata: 4.9, jumlah_selesai: 18 },
          },
        ],
      },
    ],
    portfolio: [
      {
        id: 'pf-1',
        judul: 'Poster Seminar Nasional Teknologi 2026',
        deskripsi: 'Poster cetak A3 dan aset sosial media untuk acara fakultas.',
        foto_url: makeSvgCover('#ECFDF5', '#047857', 'Poster Seminar 2026', 'Portofolio Karya'),
        jasa_id: 'svc-1',
      },
      {
        id: 'pf-2',
        judul: 'Upgrade SSD NVMe & Perawatan Thermal Laptop',
        deskripsi: 'Penurunan suhu prosesor hingga 12 derajat setelah pembersihan kipas.',
        foto_url: makeSvgCover('#F5F5F4', '#1C1917', 'Perawatan Laptop Kampus', 'Portofolio Karya'),
        jasa_id: 'svc-5',
      },
    ],
    banks: [
      {
        id: 'bk-demo-1',
        bank: 'BCA',
        nomor: '5210987654',
        nama_pemilik: 'Piska Wijaya',
        status_cocok: 'cocok',
        dikonfirmasi_admin: true,
      },
    ],
    payouts: [
      {
        id: 'po-demo-1',
        nominal: 125000,
        status: 'MENUNGGU',
        created_at: now,
      },
    ],
    balance: {
      saldo_tersedia: 185000,
      saldo_tertahan: 75000,
      saldo_diblokir: 0,
      mutasi: [],
    },
    verification: {
      status: 'DISETUJUI',
      catatan_admin: 'Identitas KTM mahasiswa aktif sesuai dan terverifikasi.',
    },
    favorites: ['svc-1', 'svc-4'],
    notifications: [
      {
        id: 'nt-1',
        judul: 'Pembayaran escrow terkonfirmasi',
        isi: 'Dana sebesar Rp37.500 untuk pesanan #BRS-2612-001 telah masuk escrow dengan aman.',
        dibaca_pada: null,
        created_at: now,
      },
      {
        id: 'nt-2',
        judul: 'Pesanan baru menunggu konfirmasi',
        isi: 'Nadira Putri memesan jasa Instal Ulang & Bersih Kipas Laptop. Konfirmasi dalam 15 menit.',
        dibaca_pada: null,
        created_at: now,
      },
    ],
    notifPrefs: [
      { kanal: 'in_app', tipe: 'pesanan', aktif: true },
      { kanal: 'email', tipe: 'pesanan', aktif: true },
      { kanal: 'whatsapp', tipe: 'pesanan', aktif: true },
      { kanal: 'email', tipe: 'pembayaran', aktif: true },
      { kanal: 'whatsapp', tipe: 'pembayaran', aktif: true },
      { kanal: 'in_app', tipe: 'pengumuman', aktif: true },
    ],
    devices: [
      {
        id: 1,
        nama_perangkat: 'Beresin Web (Perangkat Ini)',
        terakhir_dipakai: now,
        dibuat_pada: now,
        perangkat_ini: true,
      },
      {
        id: 2,
        nama_perangkat: 'Chrome Android',
        terakhir_dipakai: now,
        dibuat_pada: now,
        perangkat_ini: false,
      },
    ],
    sanctions: [],
    appeals: [],
    announcements: [
      {
        id: 'ann-1',
        judul: 'Selamat datang di uji coba Beresin Kampus',
        isi: 'Gunakan kode voucher KAMPUS5K saat checkout untuk mencoba potongan Rp5.000 pada pembayaran escrow sandbox.',
        segmen: 'semua',
        created_at: now,
      },
    ],
    vouchers: [
      { id: 'vc-1', kode: 'KAMPUS5K', tipe: 'nominal', nilai: 5000, aktif: true },
    ],
    forbiddenRules: [
      { id: 'fr-1', kategori: 'Akademik', kata_kunci: 'joki skripsi, joki tugas, joki ujian, titip absen', aktif: true },
    ],
    termsVersions: [
      {
        id: 'trm-1',
        nomor_versi: '1.0',
        berlaku_dari: now,
        ringkasan_perubahan: 'Versi awal Syarat dan Ketentuan resmi Beresin Kampus.',
        isi_markdown:
          '# Syarat dan Ketentuan Beresin\n\n**Versi 1.0**\n\n## 1. Peran platform\nBeresin adalah marketplace jasa mahasiswa satu kampus dengan perlindungan escrow payment gateway.\n\n## 2. Layanan terlarang\nJoki tugas, skripsi, ujian, presensi, konten ilegal, dan manipulasi ulasan dilarang keras dan dikenai sanksi bertingkat.\n\n## 3. Pembayaran escrow & pembatalan\nSeluruh pembayaran wajib melalui payment gateway. Pembatalan lebih dari 24 jam sebelum jadwal mengembalikan dana 100%, kurang dari 24 jam mengembalikan 50%.\n\n## 4. Transparansi Asisten AI\nAsisten Beresin berbasis AI dan bukan admin manusia. Asisten tidak menjanjikan hasil refund serta menyamarkan data pribadi secara otomatis.',
      },
    ],
    termsAcceptances: [
      { id: 'ta-1', diterima_pada: now, ip: '127.0.0.1', terms_version: { nomor_versi: '1.0' } },
    ],
    adminVerifications: [
      { id: 'ver-demo-1', status: 'MENUNGGU', user: { nama: 'Kevin Saputra' }, created_at: now },
    ],
    adminDisputes: [
      {
        id: 'dsp-demo-1',
        status: 'DIAJUKAN',
        alasan_kategori: 'keterlambatan',
        kronologi: 'Hasil cetak terlambat 3 jam dari jadwal titik temu yang disepakati di Kantin Teknik.',
      },
    ],
    adminViolations: [
      {
        id: 'vl-demo-1',
        status: 'menunggu',
        kategori: 'transaksi_luar_platform',
        uraian: 'Terdeteksi pesan yang mengajak transfer langsung di luar escrow payment gateway.',
      },
    ],
    aiArticles: [
      { id: 'kb-1', judul: 'Cara kerja escrow dan pelepasan dana 3x24 jam', kategori: 'pembayaran', status: 'terbit' },
      { id: 'kb-2', judul: 'Panduan verifikasi KTM dan foto selfie', kategori: 'verifikasi', status: 'draf' },
    ],
    aiTopics: [{ id: 'tp-1', topik: 'joki ujian', aktif: true, alasan: 'Layanan terlarang' }],
    aiEscalations: [
      {
        id: 'esc-demo-1',
        kategori_masalah: 'pembayaran',
        status: 'BARU',
        ringkasan: 'Pengguna menanyakan estimasi pencairan saldo ke rekening bank mahasiswa.',
      },
    ],
  }
}

function loadDb(): DemoDb {
  try {
    const raw = localStorage.getItem(DEMO_DB_KEY)
    if (raw) return JSON.parse(raw) as DemoDb
  } catch {
    // Fallback to initial
  }
  const initial = createInitialDb()
  saveDb(initial)
  return initial
}

function saveDb(db: DemoDb): void {
  try {
    localStorage.setItem(DEMO_DB_KEY, JSON.stringify(db))
  } catch {
    // Ignore storage quota errors
  }
}

function getActiveUser(db: DemoDb): DemoUser | null {
  try {
    const uid = localStorage.getItem(DEMO_USER_KEY)
    if (!uid) return null
    return db.users.find((u) => u.id === uid) || null
  } catch {
    return null
  }
}

function setActiveUserId(uid: string | null): void {
  try {
    if (uid) localStorage.setItem(DEMO_USER_KEY, uid)
    else localStorage.removeItem(DEMO_USER_KEY)
  } catch {
    // Ignore
  }
}

function ok<T>(data: T, message = 'OK', meta?: ApiEnvelope<T>['meta']): ApiEnvelope<T> {
  return { success: true, message, data, meta }
}

function readBodyObject(body: unknown): Record<string, unknown> {
  if (!body) return {}
  if (typeof FormData !== 'undefined' && body instanceof FormData) {
    const obj: Record<string, unknown> = {}
    body.forEach((value, key) => {
      if (key.endsWith('[]')) {
        const clean = key.slice(0, -2)
        const arr = Array.isArray(obj[clean]) ? (obj[clean] as unknown[]) : []
        arr.push(value)
        obj[clean] = arr
      } else {
        obj[key] = value
      }
    })
    return obj
  }
  if (typeof body === 'object') return body as Record<string, unknown>
  return {}
}

export async function handleDemoRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<ApiEnvelope<T>> {
  await new Promise((r) => setTimeout(r, 120))
  const db = loadDb()
  const method = (options.method || 'GET').toUpperCase()
  const cleanPath = path.startsWith('/') ? path : `/${path}`
  const query = options.query || {}
  const body = readBodyObject(options.body)
  const me = getActiveUser(db)

  // Public status, catalog, announcements, terms
  if (cleanPath === '/status' && method === 'GET') {
    return ok(
      {
        gateway: { vendor: 'sandbox', sehat: true },
        gangguan_aktif: [],
        waktu: new Date().toISOString(),
      } as unknown as T,
      'Status layanan Beresin.',
    )
  }

  if (cleanPath === '/categories' && method === 'GET') {
    return ok(db.categories as unknown as T, 'Daftar kategori aktif.')
  }

  if (cleanPath === '/meeting-points' && method === 'GET') {
    return ok(db.meetingPoints as unknown as T, 'Daftar titik temu aktif.')
  }

  if (cleanPath === '/announcements' && method === 'GET') {
    return ok(db.announcements as unknown as T, 'Pengumuman terbaru.')
  }

  if (cleanPath === '/terms/current' && method === 'GET') {
    return ok(db.termsVersions[0] as unknown as T, 'Syarat dan Ketentuan berlaku.')
  }

  if (cleanPath === '/services/suggestions' && method === 'GET') {
    const q = String(query.q || '').toLowerCase()
    const hits = db.services
      .map((s) => String(s.judul || ''))
      .filter((t) => t.toLowerCase().includes(q))
      .slice(0, 5)
    return ok(hits as unknown as T, 'Saran kata kunci.')
  }

  if (cleanPath === '/services' && method === 'GET') {
    let list = db.services.filter((s) => String(s.status || 'aktif').toLowerCase() === 'aktif')
    const q = String(query.q || '').trim().toLowerCase()
    const kat = String(query.kategori || '')
    const mp = String(query.titik_temu || '')
    const maxPrice = Number(query.harga_max || 0)
    const maxDistKm = Number(query.jarak_max || 0)
    const sort = String(query.sort || 'relevansi')

    if (q) {
      list = list.filter(
        (s) =>
          String(s.judul || '').toLowerCase().includes(q) ||
          String(s.deskripsi || '').toLowerCase().includes(q),
      )
    }
    if (kat) list = list.filter((s) => s.kategori_id === kat || (s.kategori as Record<string, unknown>)?.id === kat)
    if (mp) {
      list = list.filter((s) =>
        Array.isArray(s.titik_temus) && (s.titik_temus as Array<{ id: string }>).some((t) => t.id === mp),
      )
    }
    if (maxPrice > 0) list = list.filter((s) => Number(s.harga || 0) <= maxPrice)
    if (maxDistKm > 0) list = list.filter((s) => Number(s.jarak_meter || 0) <= maxDistKm * 1000)

    if (sort === 'harga_asc') list = [...list].sort((a, b) => Number(a.harga) - Number(b.harga))
    if (sort === 'harga_desc') list = [...list].sort((a, b) => Number(b.harga) - Number(a.harga))
    if (sort === 'jarak') list = [...list].sort((a, b) => Number(a.jarak_meter || 9999) - Number(b.jarak_meter || 9999))
    if (sort === 'rating_desc') {
      list = [...list].sort(
        (a, b) =>
          Number((b.penyedia as Record<string, unknown>)?.rating_rata || 0) -
          Number((a.penyedia as Record<string, unknown>)?.rating_rata || 0),
      )
    }
    return ok(list as unknown as T, 'Hasil pencarian jasa.', {
      current_page: 1,
      per_page: 20,
      total: list.length,
      last_page: 1,
    })
  }

  const svcReviewMatch = cleanPath.match(/^\/services\/([^/]+)\/reviews$/)
  if (svcReviewMatch && method === 'GET') {
    return ok((db.reviews[svcReviewMatch[1]] || []) as unknown as T, 'Ulasan jasa.')
  }

  const svcDetailMatch = cleanPath.match(/^\/services\/([^/]+)$/)
  if (svcDetailMatch && method === 'GET') {
    const found = db.services.find((s) => s.id === svcDetailMatch[1])
    if (!found) throw new Error('Layanan tidak ditemukan.')
    return ok(found as unknown as T, 'Detail jasa.')
  }

  const pubProviderMatch = cleanPath.match(/^\/providers\/([^/]+)$/)
  if (pubProviderMatch && method === 'GET') {
    const u = db.users.find((x) => x.id === pubProviderMatch[1]) || db.users[1]
    const providerServices = db.services.filter(
      (s) => (s.penyedia as Record<string, unknown>)?.user_id === u.id,
    )
    return ok(
      {
        id: u.id,
        nama: u.nama,
        nama_tampilan: u.nama,
        bio: u.bio,
        foto_url: u.foto_url,
        status_verifikasi: u.status_verifikasi,
        rating_rata: 4.9,
        jumlah_selesai: 27,
        skor_keandalan: 98,
        jasas: providerServices,
        portofolios: db.portfolio,
        ulasans: db.reviews['svc-1'] || [],
      } as unknown as T,
      'Profil publik penyedia.',
    )
  }

  if (cleanPath === '/help/contact' && method === 'POST') {
    return ok(null as unknown as T, 'Pesan bantuan diterima. Admin akan menindaklanjuti pada jam operasional.')
  }

  // Auth flows
  if (cleanPath === '/auth/login' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase()
    const password = String(body.password || '')
    const found = db.users.find((u) => u.email.toLowerCase() === email && u.password === password)
    if (!found) {
      throw new Error('Email atau kata sandi salah. Di Mode Uji Coba gunakan piska@kampus.ac.id / password123 atau admin@beresin.id / admin123.')
    }
    setActiveUserId(found.id)
    return ok(
      {
        user: found,
        token: {
          access_token: `demo-access-${found.id}`,
          token_type: 'Bearer',
          refresh_token: `demo-refresh-${found.id}`,
        },
      } as unknown as T,
      'Berhasil masuk.',
    )
  }

  if (cleanPath === '/auth/register' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase()
    const newUser: DemoUser = {
      id: `usr-${Date.now()}`,
      nama: String(body.nama || 'Mahasiswa Baru'),
      email,
      password: String(body.password || 'password123'),
      no_whatsapp: String(body.no_whatsapp || '081200000000'),
      bio: 'Pengguna baru Beresin Kampus.',
      foto_url: null,
      role_aktif: 'user',
      is_admin: false,
      status: 'aktif',
      status_verifikasi: 'BELUM',
    }
    db.users = [...db.users.filter((u) => u.email !== email), newUser]
    saveDb(db)
    return ok(null as unknown as T, 'Pendaftaran diterima. Gunakan kode OTP uji coba: 123456.')
  }

  if (cleanPath === '/auth/verify-otp' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase()
    const found = db.users.find((u) => u.email.toLowerCase() === email) || db.users[0]
    setActiveUserId(found.id)
    return ok(
      {
        user: found,
        token: {
          access_token: `demo-access-${found.id}`,
          token_type: 'Bearer',
          refresh_token: `demo-refresh-${found.id}`,
        },
      } as unknown as T,
      'Email berhasil diverifikasi.',
    )
  }

  if (
    cleanPath === '/auth/resend-otp' ||
    cleanPath === '/auth/forgot-password' ||
    cleanPath === '/auth/reset-password/otp' ||
    cleanPath === '/auth/reset-password/otp/verify' ||
    cleanPath === '/auth/reset-password'
  ) {
    return ok(null as unknown as T, 'Permintaan pemulihan diproses di Mode Uji Coba (OTP uji coba: 123456).')
  }

  if (cleanPath === '/auth/logout' || cleanPath === '/auth/logout-all') {
    setActiveUserId(null)
    return ok(null as unknown as T, 'Berhasil keluar.')
  }

  if (cleanPath === '/me' && method === 'GET') {
    if (!me) throw new Error('Belum masuk.')
    return ok(me as unknown as T, 'Profil pengguna.')
  }

  if (cleanPath === '/auth/role' && method === 'POST' && me) {
    me.role_aktif = body.role === 'jasa' ? 'jasa' : 'user'
    saveDb(db)
    return ok(me as unknown as T, `Berhasil beralih ke mode ${me.role_aktif === 'jasa' ? 'Penyedia' : 'Pencari'}.`)
  }

  // Terms acceptance
  if (cleanPath === '/terms/acceptances/mine' && method === 'GET') {
    return ok(db.termsAcceptances as unknown as T)
  }
  if (cleanPath === '/terms/accept' && method === 'POST') {
    db.termsAcceptances.unshift({
      id: `ta-${Date.now()}`,
      diterima_pada: new Date().toISOString(),
      ip: '127.0.0.1',
      terms_version: { nomor_versi: db.termsVersions[0]?.nomor_versi || '1.0' },
    })
    saveDb(db)
    return ok(null as unknown as T, 'Persetujuan Syarat dan Ketentuan tercatat.')
  }

  // Notifications & preferences
  if (cleanPath === '/notifications/unread-count' && method === 'GET') {
    const count = db.notifications.filter((n) => !n.dibaca_pada).length
    return ok({ belum_dibaca: count } as unknown as T)
  }
  if (cleanPath === '/notifications' && method === 'GET') {
    return ok(db.notifications as unknown as T)
  }
  if (cleanPath === '/notifications/read-all' && method === 'POST') {
    db.notifications = db.notifications.map((n) => ({ ...n, dibaca_pada: n.dibaca_pada || new Date().toISOString() }))
    saveDb(db)
    return ok(null as unknown as T, 'Semua notifikasi ditandai dibaca.')
  }
  const notifReadMatch = cleanPath.match(/^\/notifications\/([^/]+)\/read$/)
  if (notifReadMatch && method === 'POST') {
    db.notifications = db.notifications.map((n) =>
      n.id === notifReadMatch[1] ? { ...n, dibaca_pada: new Date().toISOString() } : n,
    )
    saveDb(db)
    return ok(null as unknown as T, 'Notifikasi ditandai dibaca.')
  }
  if (cleanPath === '/notification-preferences' && method === 'GET') {
    return ok(db.notifPrefs as unknown as T)
  }
  if (cleanPath === '/notification-preferences' && method === 'PUT') {
    db.notifPrefs = db.notifPrefs.map((p) =>
      p.kanal === body.kanal && p.tipe === body.tipe ? { ...p, aktif: Boolean(body.aktif) } : p,
    )
    saveDb(db)
    return ok(db.notifPrefs as unknown as T, 'Preferensi notifikasi diperbarui.')
  }

  // Profile, devices, favorites, sanctions, appeals, reports
  if (cleanPath === '/profile' && method === 'GET') return ok(me as unknown as T)
  if (cleanPath === '/profile' && method === 'PATCH' && me) {
    if (typeof body.nama === 'string' && body.nama) me.nama = body.nama
    if (typeof body.bio === 'string') me.bio = body.bio
    if (typeof body.no_whatsapp === 'string') me.no_whatsapp = body.no_whatsapp
    saveDb(db)
    return ok(me as unknown as T, 'Profil berhasil diperbarui.')
  }
  if (cleanPath === '/profile/avatar' || cleanPath === '/profile/password' || cleanPath === '/profile/email' || cleanPath === '/profile/email/verify') {
    return ok(null as unknown as T, 'Perubahan keamanan akun tersimpan di Mode Uji Coba.')
  }
  if (cleanPath === '/account' && method === 'DELETE') {
    setActiveUserId(null)
    return ok(null as unknown as T, 'Akun dinonaktifkan dan data pribadi dianonimkan (simulasi uji coba).')
  }
  if (cleanPath === '/devices' && method === 'GET') return ok(db.devices as unknown as T)
  const devDelMatch = cleanPath.match(/^\/devices\/([^/]+)$/)
  if (devDelMatch && method === 'DELETE') {
    db.devices = db.devices.filter((d) => String(d.id) !== devDelMatch[1])
    saveDb(db)
    return ok(null as unknown as T, 'Perangkat telah dikeluarkan.')
  }
  if (cleanPath === '/favorites' && method === 'GET') {
    const favItems = db.favorites
      .map((sid) => db.services.find((s) => s.id === sid))
      .filter(Boolean)
      .map((svc) => ({ id: `fav-${(svc as Record<string, unknown>).id}`, jasa: svc }))
    return ok(favItems as unknown as T)
  }
  const favMatch = cleanPath.match(/^\/favorites\/([^/]+)$/)
  if (favMatch && method === 'POST') {
    if (!db.favorites.includes(favMatch[1])) db.favorites.push(favMatch[1])
    saveDb(db)
    return ok(null as unknown as T, 'Jasa ditambahkan ke favorit.')
  }
  if (favMatch && method === 'DELETE') {
    db.favorites = db.favorites.filter((id) => id !== favMatch[1])
    saveDb(db)
    return ok(null as unknown as T, 'Jasa dihapus dari favorit.')
  }
  if (cleanPath === '/sanctions/mine') return ok(db.sanctions as unknown as T)
  if (cleanPath === '/appeals/mine') return ok(db.appeals as unknown as T)
  if (cleanPath === '/appeals' && method === 'POST') {
    db.appeals.unshift({ id: `ap-${Date.now()}`, ...body, status: 'diajukan', created_at: new Date().toISOString() })
    saveDb(db)
    return ok(null as unknown as T, 'Banding diajukan dan akan diperiksa admin berbeda.')
  }
  if (cleanPath === '/reports' && method === 'POST') {
    db.adminViolations.unshift({
      id: `vl-${Date.now()}`,
      status: 'menunggu',
      kategori: body.kategori || 'lainnya',
      uraian: body.uraian || '-',
    })
    saveDb(db)
    return ok(null as unknown as T, 'Laporan pelanggaran diterima dan masuk antrean admin.')
  }

  // Orders & Payment & Chat & Disputes & Reviews
  if (cleanPath === '/payments/methods' && method === 'GET') {
    return ok(
      {
        methods: [
          { kode: 'qris', nama: 'QRIS', keterangan: 'Scan dari aplikasi bank atau dompet digital' },
          { kode: 'va', nama: 'Virtual Account', keterangan: 'Transfer otomatis antar bank' },
          { kode: 'ewallet', nama: 'E-Wallet', keterangan: 'Pembayaran instan dompet digital' },
        ],
      } as unknown as T,
      'Metode pembayaran aktif.',
    )
  }

  if (cleanPath === '/orders' && method === 'GET') {
    const peran = String(query.peran || 'user')
    const stFilter = String(query.status || '').toUpperCase()
    let rows = db.orders
    if (me && !me.is_admin) {
      rows = rows.filter((o) =>
        peran === 'penyedia' ? o.penyedia_id === me.id : o.pembeli_id === me.id || o.penyedia_id !== me.id,
      )
    }
    if (stFilter) rows = rows.filter((o) => String(o.status || '').toUpperCase() === stFilter)
    return ok(rows as unknown as T, 'Daftar pesanan.')
  }

  if (cleanPath === '/orders' && method === 'POST' && me) {
    const svc = db.services.find((s) => s.id === body.jasa_id) || db.services[0]
    const mp = db.meetingPoints.find((m) => m.id === body.titik_temu_id) || db.meetingPoints[0]
    const basePrice = Number(svc.harga || 35000)
    const voucherCode = String(body.voucher_code || '').trim().toUpperCase()
    const matchedVoucher = db.vouchers.find((v) => v.kode === voucherCode && v.aktif)
    const discount = matchedVoucher ? (matchedVoucher.tipe === 'persen' ? Math.round((basePrice * matchedVoucher.nilai) / 100) : matchedVoucher.nilai) : 0
    const totalBayar = Math.max(1000, basePrice - discount + 2500)
    const id = `ord-${Date.now()}`
    const newOrder = {
      id,
      nomor: `BRS-${String(Date.now()).slice(-6)}`,
      status: 'MENUNGGU_BAYAR',
      jadwal_mulai: String(body.jadwal_mulai || new Date().toISOString()),
      harga_jasa: basePrice,
      biaya_admin: 2500,
      total_bayar: totalBayar,
      catatan: String(body.catatan || ''),
      alamat: String(body.alamat || ''),
      kode_pertemuan: `BRS${String(Math.floor(100 + Math.random() * 900))}`,
      pembeli_id: me.id,
      penyedia_id: (svc.penyedia as Record<string, unknown>)?.user_id || 'usr-nadira',
      jasa: { id: svc.id, judul: svc.judul },
      pembeli: { id: me.id, nama: me.nama },
      penyedia: svc.penyedia,
      titik_temu: mp,
      perubahan_jadwals: [],
      ulasan: null,
      sengketa: null,
    }
    db.orders.unshift(newOrder)
    db.notifications.unshift({
      id: `nt-${Date.now()}`,
      judul: 'Pesanan dibuat',
      isi: `Pesanan #${newOrder.nomor} siap dibayar melalui payment gateway (${discount > 0 ? `voucher ${voucherCode} diterapkan` : 'tanpa voucher'}).`,
      dibaca_pada: null,
      created_at: new Date().toISOString(),
    })
    saveDb(db)
    return ok(newOrder as unknown as T, 'Pesanan dibuat dan siap dibayar melalui escrow payment gateway.')
  }

  const ordPayMatch = cleanPath.match(/^\/orders\/([^/]+)\/payment$/)
  if (ordPayMatch && method === 'GET') {
    const pay = db.payments[ordPayMatch[1]] || null
    return ok(pay as unknown as T)
  }
  if (ordPayMatch && method === 'POST') {
    const order = db.orders.find((o) => o.id === ordPayMatch[1])
    const ref = `SBX-${String(Date.now()).slice(-7)}`
    const metode = String(body.metode || 'qris')
    const payObj = {
      id: `pay-${Date.now()}`,
      referensi_gateway: ref,
      vendor: 'sandbox',
      metode,
      nominal: Number(order?.total_bayar || 37500),
      status: 'MENUNGGU',
      nomor_va: metode === 'va' ? `8808${String(Date.now()).slice(-10)}` : undefined,
      qr_url: metode === 'qris' ? makeDemoQrSvg(ref) : undefined,
      kedaluwarsa_pada: new Date(Date.now() + 3600000).toISOString(),
      instruksi: 'Mode Sandbox Uji Coba: klik tombol "Simulasikan bayar (Sandbox)" untuk menguji webhook pembayaran berhasil.',
    }
    db.payments[ordPayMatch[1]] = payObj
    saveDb(db)
    return ok(payObj as unknown as T, 'Transaksi pembayaran dibuat. Selesaikan sebelum batas waktu.')
  }

  const sandboxPayMatch = cleanPath.match(/^\/sandbox\/payments\/([^/]+)\/pay$/)
  if (sandboxPayMatch && method === 'POST') {
    const ref = decodeURIComponent(sandboxPayMatch[1])
    for (const [ordId, pay] of Object.entries(db.payments)) {
      if (pay.referensi_gateway === ref) {
        pay.status = 'BERHASIL'
        pay.dibayar_pada = new Date().toISOString()
        const ord = db.orders.find((o) => o.id === ordId)
        if (ord) {
          ord.status = 'DIPROSES'
          db.balance.saldo_tertahan += Number(ord.harga_jasa || 0)
        }
      }
    }
    saveDb(db)
    return ok(null as unknown as T, 'Pembayaran sandbox berhasil! Dana masuk escrow dan pesanan diproses.')
  }

  const ordMsgMatch = cleanPath.match(/^\/orders\/([^/]+)\/messages$/)
  if (ordMsgMatch && method === 'GET') {
    return ok((db.messages[ordMsgMatch[1]] || []) as unknown as T)
  }
  if (ordMsgMatch && method === 'POST' && me) {
    const text = String(body.isi || '')
    const msg = {
      id: Date.now(),
      isi: text || '(Lampiran gambar terkirim)',
      pengirim_id: me.id,
      pengirim: { id: me.id, nama: me.nama },
      created_at: new Date().toISOString(),
    }
    db.messages[ordMsgMatch[1]] = [...(db.messages[ordMsgMatch[1]] || []), msg]
    saveDb(db)
    const hasDigits = /\d{9,}/.test(text) || /transfer langsung|wa aja|di luar/i.test(text)
    return ok(
      {
        pesan: msg,
        peringatan: hasDigits
          ? {
              jenis: 'transaksi_luar_platform',
              tingkat: 'sedang',
              bukti: 'Terdeteksi nomor rekening/telepon atau ajakan transaksi di luar platform.',
            }
          : null,
      } as unknown as T,
      hasDigits ? 'Pesan terkirim dengan peringatan anti-transaksi luar platform.' : 'Pesan terkirim.',
    )
  }

  const ordActionMatch = cleanPath.match(/^\/(?:provider\/)?orders\/([^/]+)\/(accept|reject|start|finish|confirm|cancel|reschedule|disputes|review|receipt|conversation\/report)$/)
  if (ordActionMatch) {
    const [, ordId, action] = ordActionMatch
    const ord = db.orders.find((o) => o.id === ordId)
    if (!ord) throw new Error('Pesanan tidak ditemukan.')
    if (action === 'receipt') {
      return ok(
        {
          nomor_pesanan: ord.nomor,
          status: ord.status,
          total_bayar: ord.total_bayar,
          escrow_gateway: 'Sandbox Escrow Beresin',
          waktu_cetak: new Date().toISOString(),
        } as unknown as T,
      )
    }
    if (action === 'accept') ord.status = 'MENUNGGU_BAYAR'
    if (action === 'reject' || action === 'cancel') ord.status = 'DIBATALKAN'
    if (action === 'start') ord.status = 'DIKERJAKAN'
    if (action === 'finish') ord.status = 'SELESAI'
    if (action === 'confirm') {
      ord.status = 'DITUTUP'
      const amt = Number(ord.harga_jasa || 0)
      db.balance.saldo_tertahan = Math.max(0, db.balance.saldo_tertahan - amt)
      db.balance.saldo_tersedia += amt
    }
    if (action === 'reschedule') {
      const list = Array.isArray(ord.perubahan_jadwals) ? (ord.perubahan_jadwals as Array<Record<string, unknown>>) : []
      list.push({
        id: `rs-${Date.now()}`,
        jadwal_baru: body.jadwal_baru,
        alasan: body.alasan,
        status: 'MENUNGGU',
        pengaju_id: me?.id,
      })
      ord.perubahan_jadwals = list
    }
    if (action === 'disputes') {
      ord.status = 'SENGKETA'
      const dsp = {
        id: `dsp-${Date.now()}`,
        status: 'DIAJUKAN',
        alasan_kategori: body.alasan_kategori,
        kronologi: body.kronologi,
      }
      ord.sengketa = dsp
      db.adminDisputes.unshift(dsp)
    }
    if (action === 'review') {
      const rev = {
        id: `rev-${Date.now()}`,
        rating: Number(body.rating || 5),
        komentar: String(body.komentar || ''),
        tags: Array.isArray(body.tags) ? body.tags : [],
        created_at: new Date().toISOString(),
        penulis: { nama: me?.nama || 'Pembeli' },
      }
      ord.ulasan = rev
      const svcId = String((ord.jasa as Record<string, unknown>)?.id || 'svc-1')
      db.reviews[svcId] = [rev, ...(db.reviews[svcId] || [])]
    }
    saveDb(db)
    return ok(ord as unknown as T, `Aksi ${action} berhasil diproses.`)
  }

  const ordShowMatch = cleanPath.match(/^\/orders\/([^/]+)$/)
  if (ordShowMatch && method === 'GET') {
    const ord = db.orders.find((o) => o.id === ordShowMatch[1])
    if (!ord) throw new Error('Pesanan tidak ditemukan.')
    return ok(ord as unknown as T)
  }

  // Requests & Offers
  if (cleanPath === '/requests' && method === 'GET') return ok(db.requests as unknown as T)
  if (cleanPath === '/requests' && method === 'POST') {
    const newReq = {
      id: `req-${Date.now()}`,
      judul: String(body.judul || 'Permintaan baru'),
      deskripsi: String(body.deskripsi || ''),
      anggaran: Number(body.anggaran || 0),
      tenggat: String(body.tenggat || new Date().toISOString()),
      status: 'AKTIF',
      kategori: db.categories.find((c) => c.id === body.kategori_id) || db.categories[0],
      penawarans: [],
    }
    db.requests.unshift(newReq)
    saveDb(db)
    return ok(newReq as unknown as T, 'Permintaan jasa berhasil dipublikasikan.')
  }
  const reqCloseMatch = cleanPath.match(/^\/requests\/([^/]+)\/close$/)
  if (reqCloseMatch && method === 'POST') {
    db.requests = db.requests.map((r) => (r.id === reqCloseMatch[1] ? { ...r, status: 'DITUTUP' } : r))
    saveDb(db)
    return ok(null as unknown as T, 'Permintaan ditutup.')
  }
  const offerAcceptMatch = cleanPath.match(/^\/requests\/([^/]+)\/offers\/([^/]+)\/accept$/)
  if (offerAcceptMatch && method === 'POST' && me) {
    const req = db.requests.find((r) => r.id === offerAcceptMatch[1])
    const offers = Array.isArray(req?.penawarans) ? (req?.penawarans as Array<Record<string, unknown>>) : []
    const offer = offers.find((o) => o.id === offerAcceptMatch[2])
    const newOrder = {
      id: `ord-${Date.now()}`,
      nomor: `BRS-${String(Date.now()).slice(-6)}`,
      status: 'MENUNGGU_BAYAR',
      jadwal_mulai: String(body.jadwal_mulai || new Date().toISOString()),
      harga_jasa: Number(offer?.harga || 150000),
      total_bayar: Number(offer?.harga || 150000) + 2500,
      pembeli_id: me.id,
      penyedia_id: 'usr-nadira',
      jasa: { judul: String(req?.judul || 'Pesanan dari Penawaran') },
      pembeli: { id: me.id, nama: me.nama },
      penyedia: offer?.penyedia || { nama_tampilan: 'Penyedia Terverifikasi' },
      titik_temu: db.meetingPoints[0],
      perubahan_jadwals: [],
    }
    db.orders.unshift(newOrder)
    if (req) req.status = 'DITUTUP'
    saveDb(db)
    return ok({ pesanan: newOrder, id: newOrder.id } as unknown as T, 'Penawaran diterima dan pesanan dibuat.')
  }

  // Provider workspace
  if (cleanPath === '/provider/services' && method === 'GET') {
    const mine = db.services.filter((s) => (s.penyedia as Record<string, unknown>)?.user_id === (me?.id || 'usr-piska'))
    return ok(mine as unknown as T)
  }
  if (cleanPath === '/provider/services' && method === 'POST' && me) {
    const cat = db.categories.find((c) => c.id === body.kategori_id) || db.categories[0]
    const id = `svc-${Date.now()}`
    const newSvc = {
      id,
      judul: String(body.judul || 'Jasa Baru'),
      deskripsi: String(body.deskripsi || ''),
      harga: Number(body.harga || 25000),
      satuan: String(body.satuan || 'per_proyek'),
      durasi_menit: Number(body.durasi_menit || 60),
      harga_termasuk_biaya: body.harga_termasuk_biaya === '1' || body.harga_termasuk_biaya === true,
      status: 'draf',
      kategori_id: cat.id,
      kategori: { id: cat.id, nama: cat.nama },
      foto_utama: makeSvgCover('#ECFDF5', '#047857', String(body.judul || 'Jasa Baru'), cat.nama),
      fotos: [{ id: Date.now(), url: makeSvgCover('#ECFDF5', '#047857', String(body.judul || 'Jasa Baru'), cat.nama) }],
      opsis: [],
      jadwals: [],
      titik_temus: [db.meetingPoints[0]],
      penyedia: {
        id: me.id,
        user_id: me.id,
        nama_tampilan: me.nama,
        bio: me.bio,
        status_verifikasi: me.status_verifikasi,
        rating_rata: 5.0,
        jumlah_ulasan: 0,
        jumlah_selesai: 0,
        skor_keandalan: 100,
      },
      jarak_meter: 350,
    }
    db.services.unshift(newSvc)
    saveDb(db)
    return ok(newSvc as unknown as T, 'Jasa dibuat sebagai draf.')
  }
  const provSvcAction = cleanPath.match(/^\/provider\/services\/([^/]+)(?:\/(publish|stats|photos))?(?:\/([^/]+))?$/)
  if (provSvcAction) {
    const [, svcId, sub, subId] = provSvcAction
    const svc = db.services.find((s) => s.id === svcId)
    if (!svc) throw new Error('Jasa tidak ditemukan.')
    if (sub === 'publish') {
      svc.status = 'aktif'
      saveDb(db)
      return ok(svc as unknown as T, 'Jasa berhasil ditayangkan di katalog publik.')
    }
    if (sub === 'stats') {
      return ok({ dilihat: 142, jumlah_dipesan: 14, rating_rata: 4.9, jumlah_ulasan: 11, jumlah_selesai: 13 } as unknown as T)
    }
    if (sub === 'photos' && method === 'DELETE' && subId) {
      svc.fotos = Array.isArray(svc.fotos) ? (svc.fotos as Array<{ id: unknown }>).filter((f) => String(f.id) !== subId) : []
      saveDb(db)
      return ok(null as unknown as T, 'Foto jasa dihapus.')
    }
    if (sub === 'photos' && method === 'POST') {
      const fotos = Array.isArray(svc.fotos) ? (svc.fotos as Array<Record<string, unknown>>) : []
      fotos.push({ id: Date.now(), url: makeSvgCover('#F5F5F4', '#047857', String(svc.judul || 'Foto Baru'), 'Foto Tambahan') })
      svc.fotos = fotos
      saveDb(db)
      return ok(svc as unknown as T, 'Foto jasa diunggah.')
    }
    if (!sub && method === 'PATCH') {
      if (body.judul) svc.judul = String(body.judul)
      if (body.deskripsi) svc.deskripsi = String(body.deskripsi)
      if (body.harga) svc.harga = Number(body.harga)
      if (body.satuan) svc.satuan = String(body.satuan)
      if (body.durasi_menit) svc.durasi_menit = Number(body.durasi_menit)
      saveDb(db)
      return ok(svc as unknown as T, 'Jasa diperbarui.')
    }
    if (!sub && method === 'DELETE') {
      svc.status = 'diarsipkan'
      saveDb(db)
      return ok(null as unknown as T, 'Jasa diarsipkan.')
    }
  }

  if (cleanPath === '/provider/availability') return ok({ mode_libur: Boolean(body.mode_libur) } as unknown as T, 'Mode libur diperbarui.')
  if (cleanPath === '/provider/balance') return ok(db.balance as unknown as T)
  if (cleanPath === '/provider/bank-accounts' && method === 'GET') return ok(db.banks as unknown as T)
  if (cleanPath === '/provider/bank-accounts/otp') return ok(null as unknown as T, 'Kode OTP rekening uji coba: 123456.')
  if (cleanPath === '/provider/bank-accounts' && method === 'POST') {
    const bk = { id: `bk-${Date.now()}`, ...body, status_cocok: 'belum', dikonfirmasi_admin: false }
    db.banks.push(bk)
    saveDb(db)
    return ok(bk as unknown as T, 'Rekening pencairan diajukan dan menunggu konfirmasi admin.')
  }
  if (cleanPath === '/provider/payouts' && method === 'GET') return ok(db.payouts as unknown as T)
  if (cleanPath === '/provider/payouts' && method === 'POST') {
    const amt = Number(body.nominal || 0)
    if (amt > db.balance.saldo_tersedia) throw new Error('Saldo tersedia tidak mencukupi.')
    db.balance.saldo_tersedia -= amt
    const po = { id: `po-${Date.now()}`, nominal: amt, status: 'MENUNGGU', created_at: new Date().toISOString() }
    db.payouts.unshift(po)
    saveDb(db)
    return ok(po as unknown as T, 'Pengajuan pencairan dikirim dan menunggu persetujuan admin.')
  }
  if (cleanPath === '/verification/mine') return ok(db.verification as unknown as T)
  if (cleanPath === '/verification' && method === 'POST') {
    db.verification = { status: 'MENUNGGU' }
    db.adminVerifications.unshift({ id: `ver-${Date.now()}`, status: 'MENUNGGU', user: { nama: me?.nama || 'Penyedia' } })
    saveDb(db)
    return ok(db.verification as unknown as T, 'Pengajuan verifikasi KTM diterima.')
  }
  if (cleanPath === '/provider/portfolio' && method === 'GET') return ok(db.portfolio as unknown as T)
  if (cleanPath === '/provider/portfolio' && method === 'POST') {
    const pf = {
      id: `pf-${Date.now()}`,
      judul: String(body.judul || 'Karya Baru'),
      deskripsi: String(body.deskripsi || ''),
      foto_url: makeSvgCover('#ECFDF5', '#064E3B', String(body.judul || 'Karya Baru'), 'Portofolio'),
    }
    db.portfolio.unshift(pf)
    saveDb(db)
    return ok(pf as unknown as T, 'Item portofolio ditambahkan.')
  }
  const pfDel = cleanPath.match(/^\/provider\/portfolio\/([^/]+)$/)
  if (pfDel && method === 'DELETE') {
    db.portfolio = db.portfolio.filter((p) => p.id !== pfDel[1])
    saveDb(db)
    return ok(null as unknown as T, 'Item portofolio dihapus.')
  }
  if (cleanPath === '/provider/requests') return ok(db.requests.filter((r) => r.status !== 'DITUTUP') as unknown as T)
  if (cleanPath === '/provider/offers') return ok([] as unknown as T)
  const sendOfferMatch = cleanPath.match(/^\/provider\/requests\/([^/]+)\/offers$/)
  if (sendOfferMatch && method === 'POST') {
    const req = db.requests.find((r) => r.id === sendOfferMatch[1])
    if (req) {
      const list = Array.isArray(req.penawarans) ? (req.penawarans as Array<Record<string, unknown>>) : []
      list.push({
        id: `off-${Date.now()}`,
        harga: Number(body.harga || 50000),
        durasi_menit: Number(body.durasi_menit || 60),
        catatan: String(body.catatan || ''),
        status: 'MENUNGGU',
        penyedia: { nama_tampilan: me?.nama || 'Penyedia Terverifikasi' },
      })
      req.penawarans = list
      saveDb(db)
    }
    return ok(null as unknown as T, 'Penawaran terkirim ke pembuat permintaan.')
  }

  // AI Assistant
  if (cleanPath === '/ai/chat' && method === 'POST') {
    const prompt = String(body.pesan || '').toLowerCase()
    let answer =
      'Untuk memesan jasa di Beresin: pilih layanan terverifikasi KTM di katalog, tentukan jadwal dan titik temu resmi kampus, lalu selesaikan pembayaran melalui escrow payment gateway. Dana hanya dilepas setelah pekerjaan selesai kamu konfirmasi.'
    if (prompt.includes('batal') || prompt.includes('refund') || prompt.includes('kembali')) {
      answer =
        'Ketentuan pembatalan Beresin: pembatalan lebih dari 24 jam sebelum jadwal mendapat pengembalian dana 100%, sedangkan kurang dari 24 jam mendapat pengembalian 50%. Keputusan refund sengketa ditetapkan langsung oleh Admin manusia, bukan Asisten AI.'
    } else if (prompt.includes('bayar') || prompt.includes('escrow') || prompt.includes('metode')) {
      answer =
        'Beresin mendukung pembayaran escrow melalui QRIS, Virtual Account, dan E-Wallet. Semua dana ditahan di escrow payment gateway dan otomatis dilepas 3x24 jam setelah selesai bila tidak ada sengketa.'
    }
    return ok(
      {
        conversation_id: String(body.conversation_id || `conv-${Date.now()}`),
        pesan: {
          id: `aimsg-${Date.now()}`,
          jawaban: answer,
          rujukan: [{ id: 'kb-1', judul: 'Cara kerja escrow dan pelepasan dana 3x24 jam' }],
          ditawarkan_eskalasi: false,
        },
      } as unknown as T,
      'Jawaban asisten.',
    )
  }
  if (cleanPath === '/ai/feedback') return ok({ id: 'fb-1' } as unknown as T, 'Umpan balik tersimpan.')
  if (cleanPath === '/ai/escalate' && method === 'POST') {
    const ticket = {
      id: `ESC-${String(Date.now()).slice(-5)}`,
      kategori_masalah: String(body.kategori || 'kendala_pesanan'),
      status: 'BARU',
      ringkasan: String(body.catatan || 'Pengguna meminta tindak lanjut Admin manusia.'),
    }
    db.aiEscalations.unshift(ticket)
    saveDb(db)
    return ok(ticket as unknown as T, 'Tiket eskalasi dibuat.')
  }

  // Admin endpoints (require admin user in demo)
  if (cleanPath.startsWith('/admin/')) {
    if (!me?.is_admin) {
      const err = new Error('Akun ini bukan Admin. Masuk dengan akun Admin uji coba (admin@beresin.id / admin123) untuk membuka panel Admin.')
      ;(err as unknown as { status: number }).status = 403
      throw err
    }
    if (cleanPath === '/admin/dashboard') {
      return ok(
        {
          pesanan_hari_ini: db.orders.length,
          nilai_transaksi_hari_ini: db.orders.reduce((acc, o) => acc + Number(o.total_bayar || 0), 0),
          pengguna_baru_hari_ini: db.users.length,
          sengketa_terbuka: db.adminDisputes.filter((d) => d.status !== 'DIPUTUSKAN').length,
          verifikasi_menunggu: db.adminVerifications.filter((v) => v.status === 'MENUNGGU').length,
          escrow_tertahan: db.balance.saldo_tertahan,
          pesanan_aktif: db.orders.filter((o) => !['DITUTUP', 'DIBATALKAN'].includes(String(o.status))).length,
          tingkat_keberhasilan_pembayaran: '99.2%',
        } as unknown as T,
      )
    }
    if (cleanPath === '/admin/verifications') return ok(db.adminVerifications as unknown as T)
    if (cleanPath === '/admin/bank-accounts') return ok(db.banks as unknown as T)
    if (cleanPath === '/admin/transactions') return ok(Object.values(db.payments) as unknown as T)
    if (cleanPath === '/admin/payouts') return ok(db.payouts as unknown as T)
    if (cleanPath === '/admin/disputes') return ok(db.adminDisputes as unknown as T)
    if (cleanPath === '/admin/violations') return ok(db.adminViolations as unknown as T)
    if (cleanPath === '/admin/appeals') return ok(db.appeals as unknown as T)
    if (cleanPath === '/admin/users') return ok(db.users as unknown as T)
    if (cleanPath === '/admin/categories' && method === 'GET') return ok(db.categories as unknown as T)
    if (cleanPath === '/admin/categories' && method === 'POST') {
      const c = { id: `cat-${Date.now()}`, nama: String(body.nama), slug: String(body.nama).toLowerCase(), jasa_aktif_count: 0 }
      db.categories.push(c)
      saveDb(db)
      return ok(c as unknown as T, 'Kategori dibuat.')
    }
    if (cleanPath === '/admin/zones' && method === 'GET') return ok(db.zones as unknown as T)
    if (cleanPath === '/admin/vouchers' && method === 'GET') return ok(db.vouchers as unknown as T)
    if (cleanPath === '/admin/vouchers' && method === 'POST') {
      const v = { id: `vc-${Date.now()}`, kode: String(body.kode), tipe: (body.tipe === 'persen' ? 'persen' : 'nominal') as 'nominal' | 'persen', nilai: Number(body.nilai), aktif: true }
      db.vouchers.unshift(v)
      saveDb(db)
      return ok(v as unknown as T, 'Voucher dibuat.')
    }
    if (cleanPath === '/admin/forbidden-services') return ok(db.forbiddenRules as unknown as T)
    if (cleanPath === '/admin/terms' && method === 'GET') return ok(db.termsVersions as unknown as T)
    if (cleanPath === '/admin/terms' && method === 'POST') {
      db.termsVersions.unshift({
        id: `trm-${Date.now()}`,
        nomor_versi: String(body.nomor_versi || '1.1'),
        berlaku_dari: String(body.berlaku_dari || new Date().toISOString()),
        ringkasan_perubahan: String(body.ringkasan_perubahan || ''),
        isi_markdown: String(body.isi_markdown || ''),
      })
      saveDb(db)
      return ok(db.termsVersions[0] as unknown as T, 'Versi S&K baru diterbitkan.')
    }
    if (cleanPath === '/admin/announcements' && method === 'POST') {
      db.announcements.unshift({
        id: `ann-${Date.now()}`,
        judul: String(body.judul || 'Pengumuman'),
        isi: String(body.isi || ''),
        segmen: String(body.segmen || 'semua'),
        created_at: new Date().toISOString(),
      })
      saveDb(db)
      return ok(db.announcements[0] as unknown as T, 'Pengumuman diterbitkan ke beranda.')
    }
    if (cleanPath === '/admin/ai/articles' && method === 'GET') return ok(db.aiArticles as unknown as T)
    if (cleanPath === '/admin/ai/articles' && method === 'POST') {
      db.aiArticles.unshift({ id: `kb-${Date.now()}`, judul: body.judul, kategori: body.kategori, status: 'draf' })
      saveDb(db)
      return ok(db.aiArticles[0] as unknown as T, 'Artikel Knowledge Base disimpan sebagai draf.')
    }
    if (cleanPath === '/admin/ai/topics') return ok(db.aiTopics as unknown as T)
    if (cleanPath === '/admin/ai/escalations') return ok(db.aiEscalations as unknown as T)
    if (cleanPath === '/admin/ai/metrics') {
      return ok({ sesi_hari_ini: 18, eskalasi_hari_ini: db.aiEscalations.length, tingkat_penyelesaian_tanpa_eskalasi: '88.9%', rata_rata_latency_ms: 420 } as unknown as T)
    }
    if (cleanPath === '/admin/reconciliation/run') {
      return ok(null as unknown as T, 'Rekonsiliasi harian sandbox selesai tanpa selisih.')
    }
    // Generic admin mutations (approve/reject/decide/publish/status)
    const verMatch = cleanPath.match(/^\/admin\/verifications\/([^/]+)\/(approve|reject)$/)
    if (verMatch) {
      db.adminVerifications = db.adminVerifications.map((v) =>
        v.id === verMatch[1] ? { ...v, status: verMatch[2] === 'approve' ? 'DISETUJUI' : 'DITOLAK' } : v,
      )
      saveDb(db)
      return ok(null as unknown as T, `Verifikasi ${verMatch[2] === 'approve' ? 'disetujui' : 'ditolak'}.`)
    }
    const poMatch = cleanPath.match(/^\/admin\/payouts\/([^/]+)\/(approve|reject)$/)
    if (poMatch) {
      db.payouts = db.payouts.map((p) =>
        p.id === poMatch[1] ? { ...p, status: poMatch[2] === 'approve' ? 'BERHASIL' : 'DITOLAK' } : p,
      )
      saveDb(db)
      return ok(null as unknown as T, `Pencairan ${poMatch[2] === 'approve' ? 'disetujui dan diproses' : 'ditolak'}.`)
    }
    const dspMatch = cleanPath.match(/^\/admin\/disputes\/([^/]+)\/decide$/)
    if (dspMatch) {
      db.adminDisputes = db.adminDisputes.map((d) => (d.id === dspMatch[1] ? { ...d, status: 'DIPUTUSKAN' } : d))
      saveDb(db)
      return ok(null as unknown as T, 'Keputusan sengketa dicatat.')
    }
    const artPub = cleanPath.match(/^\/admin\/ai\/articles\/([^/]+)\/publish$/)
    if (artPub) {
      db.aiArticles = db.aiArticles.map((a) => (a.id === artPub[1] ? { ...a, status: 'terbit' } : a))
      saveDb(db)
      return ok(null as unknown as T, 'Artikel Knowledge Base diterbitkan.')
    }
    const escUpd = cleanPath.match(/^\/admin\/ai\/escalations\/([^/]+)\/status$/)
    if (escUpd) {
      db.aiEscalations = db.aiEscalations.map((e) =>
        e.id === escUpd[1] ? { ...e, status: String(body.status || 'DIPROSES') } : e,
      )
      saveDb(db)
      return ok(null as unknown as T, 'Status eskalasi diperbarui.')
    }
    return ok(null as unknown as T, 'Tindakan Admin berhasil diproses di Mode Uji Coba.')
  }

  return ok([] as unknown as T)
}
