export interface DefaultCategory {
  id: string
  nama: string
  slug: string
  deskripsi: string
}

export const DEFAULT_CATEGORIES: DefaultCategory[] = [
  {
    id: 'desain-presentasi',
    nama: 'Desain & Presentasi',
    slug: 'desain-presentasi',
    deskripsi: 'Poster acara, feed media sosial, slide presentasi, infografis, dan layout dokumen.',
  },
  {
    id: 'cetak-jilid',
    nama: 'Cetak, Jilid & Fotokopi',
    slug: 'cetak-jilid',
    deskripsi: 'Cetak skripsi, jilid hard/soft cover, print warna, dan scan dokumen cepat.',
  },
  {
    id: 'foto-dokumentasi',
    nama: 'Foto, Video & Dokumentasi',
    slug: 'foto-dokumentasi',
    deskripsi: 'Foto wisuda, dokumentasi acara organisasi, editing video pendek, dan pas foto.',
  },
  {
    id: 'tutor-belajar',
    nama: 'Tutor & Belajar Bareng',
    slug: 'tutor-belajar',
    deskripsi: 'Bimbingan materi kuliah, persiapan kuis, pemrograman dasar, bahasa Inggris, dan statistik.',
  },
  {
    id: 'teknologi-laptop',
    nama: 'Teknologi & Servis Laptop',
    slug: 'teknologi-laptop',
    deskripsi: 'Instalasi software resmi, pembersihan laptop, troubleshooting OS, dan setup perangkat.',
  },
  {
    id: 'titip-antar',
    nama: 'Titip Beli & Antar Kampus',
    slug: 'titip-antar',
    deskripsi: 'Titip beli perlengkapan kuliah, antar dokumen antar gedung, dan kurir area sekitar kampus.',
  },
  {
    id: 'penerjemahan-proofreading',
    nama: 'Penerjemahan & Proofreading',
    slug: 'penerjemahan-proofreading',
    deskripsi: 'Cek tata bahasa abstrak, proofreading naskah, dan terjemahan artikel non-joki.',
  },
  {
    id: 'kebersihan-kos',
    nama: 'Kebersihan & Pindahan Kos',
    slug: 'kebersihan-kos',
    deskripsi: 'Bantu beres-beres kamar kos, pindahan barang ringan, dan angkut perlengkapan.',
  },
  {
    id: 'lainnya',
    nama: 'Lainnya',
    slug: 'lainnya',
    deskripsi: 'Kebutuhan keahlian mahasiswa lainnya yang aman, legal, dan tidak melanggar aturan akademik.',
  },
]
