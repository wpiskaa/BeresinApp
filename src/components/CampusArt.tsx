import { Link } from 'react-router-dom'
import { PinIcon, ShieldCheckIcon } from './Icons'

export function CampusHeroArt() {
  return (
    <div
      className="relative hidden lg:flex items-center justify-center rounded-xl border border-line bg-gradient-to-br from-[#ECFDF5] via-[#FAFAF9] to-[#F5F5F4] p-5 overflow-hidden"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 360 250"
        className="w-full max-w-[340px] h-auto"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Soft background geometric grid */}
        <circle cx="290" cy="48" r="64" fill="#6EE7B7" fillOpacity="0.22" />
        <circle cx="52" cy="210" r="50" fill="#047857" fillOpacity="0.08" />

        {/* Campus Map Card Base */}
        <rect x="20" y="34" width="230" height="170" rx="14" fill="#FFFFFF" stroke="#E7E5E4" strokeWidth="1.5" />
        {/* Stylized Map Roads */}
        <path d="M20 112 H250" stroke="#F5F5F4" strokeWidth="12" />
        <path d="M126 34 V204" stroke="#F5F5F4" strokeWidth="10" />
        <path d="M56 178 C98 150 156 142 214 92" stroke="#047857" strokeWidth="2.5" strokeDasharray="5 5" />

        {/* Map Location Pin (floating) */}
        <g className="animate-beresin-float">
          <path
            d="M126 116 C126 116 144 98 144 84 A18 18 0 1 0 108 84 C108 98 126 116 126 116 Z"
            fill="#047857"
          />
          <circle cx="126" cy="84" r="6.5" fill="#6EE7B7" />
        </g>

        {/* Map Label Pill */}
        <rect x="36" y="156" width="198" height="32" rx="8" fill="#FAFAF9" stroke="#E7E5E4" />
        <circle cx="52" cy="172" r="4" fill="#6EE7B7" />
        <text x="64" y="176" fill="#1C1917" fontSize="10.5" fontWeight="700" fontFamily="Plus Jakarta Sans,sans-serif">
          Titik Temu Google Maps Aktif
        </text>

        {/* Floating Escrow Verified Card (Top Right) */}
        <g className="animate-beresin-float-slow">
          <rect x="196" y="18" width="146" height="68" rx="12" fill="#1C1917" />
          <rect x="210" y="32" width="24" height="24" rx="6" fill="#047857" />
          <path d="M217 44 L220.5 47.5 L228 40" stroke="#6EE7B7" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <text x="242" y="42" fill="#FFFFFF" fontSize="10" fontWeight="700" fontFamily="Plus Jakarta Sans,sans-serif">
            Escrow Terlindungi
          </text>
          <text x="242" y="56" fill="#D6D3D1" fontSize="9" fontWeight="500" fontFamily="Plus Jakarta Sans,sans-serif">
            QRIS · VA · E-Wallet
          </text>
          <rect x="210" y="66" width="118" height="6" rx="3" fill="#292524" />
          <rect x="210" y="66" width="84" height="6" rx="3" fill="#6EE7B7" />
        </g>

        {/* Floating Verified Student Provider Card (Bottom Right) */}
        <g className="animate-beresin-float">
          <rect x="184" y="148" width="158" height="78" rx="12" fill="#FFFFFF" stroke="#D6D3D1" strokeWidth="1.2" />
          <circle cx="208" cy="176" r="14" fill="#ECFDF5" />
          <text x="208" y="180" textAnchor="middle" fill="#047857" fontSize="10" fontWeight="800" fontFamily="Plus Jakarta Sans,sans-serif">
            B.
          </text>
          <text x="230" y="173" fill="#1C1917" fontSize="10.5" fontWeight="700" fontFamily="Plus Jakarta Sans,sans-serif">
            KTM Terverifikasi
          </text>
          <text x="230" y="187" fill="#57534E" fontSize="9" fontWeight="500" fontFamily="Plus Jakarta Sans,sans-serif">
            Desain · Cetak · Tutor · IT
          </text>
          <rect x="196" y="200" width="64" height="16" rx="5" fill="#ECFDF5" />
          <text x="228" y="211" textAnchor="middle" fill="#047857" fontSize="8.5" fontWeight="700" fontFamily="Plus Jakarta Sans,sans-serif">
            Siap dipesan
          </text>
          <circle cx="326" cy="208" r="4" fill="#6EE7B7" />
        </g>
      </svg>
    </div>
  )
}

export function CampusPosterStrip() {
  return (
    <section aria-label="Sorotan layanan Beresin" className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {/* Poster 1: Escrow Protection */}
      <div className="beresin-card relative overflow-hidden rounded-xl bg-[#064E3B] p-5 text-white flex flex-col justify-between min-h-[176px]">
        <svg
          className="pointer-events-none absolute -right-6 -bottom-6 h-36 w-36 opacity-20"
          viewBox="0 0 120 120"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="60" cy="60" r="54" stroke="#6EE7B7" strokeWidth="10" />
          <path d="M38 62 L54 78 L84 44" stroke="#6EE7B7" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <div className="relative space-y-2">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-white/15 px-2.5 py-1 text-[11px] font-bold text-white">
            <span className="h-1.5 w-1.5 rounded-full bg-mint" aria-hidden="true" />
            Proteksi Escrow
          </span>
          <h2 className="text-base font-extrabold leading-snug">
            Bayar aman, dana baru cair saat hasil beres
          </h2>
          <p className="text-xs leading-relaxed text-[#D1FAE5]">
            Pembayaran lewat QRIS, VA, dan E-Wallet ditahan di escrow hingga kamu konfirmasi selesai.
          </p>
        </div>
        <div className="relative pt-4">
          <Link
            to="/ketentuan"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-white px-3.5 text-xs font-bold text-[#064E3B] hover:bg-brand-soft"
          >
            <ShieldCheckIcon size={14} />
            Pelajari aturan escrow
          </Link>
        </div>
      </div>

      {/* Poster 2: Open Google Maps Meeting Point */}
      <div className="beresin-card relative overflow-hidden rounded-xl border border-brand/25 bg-gradient-to-br from-[#ECFDF5] to-[#FFFFFF] p-5 text-ink flex flex-col justify-between min-h-[176px]">
        <svg
          className="pointer-events-none absolute -right-4 -bottom-4 h-32 w-32 opacity-25"
          viewBox="0 0 120 120"
          fill="none"
          aria-hidden="true"
        >
          <path d="M12 96 L46 72 L78 86 L108 32" stroke="#047857" strokeWidth="4" strokeDasharray="6 6" />
          <circle cx="78" cy="48" r="18" fill="#047857" />
          <circle cx="78" cy="48" r="6" fill="#6EE7B7" />
        </svg>
        <div className="relative space-y-2">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-brand-soft px-2.5 py-1 text-[11px] font-bold text-brand border border-brand/20">
            <PinIcon size={12} />
            Lokasi Fleksibel Google Maps
          </span>
          <h2 className="text-base font-extrabold leading-snug text-ink">
            Titik temu bebas dalam maupun luar kampus
          </h2>
          <p className="text-xs leading-relaxed text-ink-2">
            Tentukan titik lokasi sesuai nama tempat di Google Maps, baik di perpustakaan, kafe, maupun sekitar kos.
          </p>
        </div>
        <div className="relative pt-4">
          <Link
            to="/permintaan"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-brand px-3.5 text-xs font-bold text-white hover:bg-brand-dark"
          >
            Buat permintaan jasa
          </Link>
        </div>
      </div>

      {/* Poster 3: Open Provider Store */}
      <div className="beresin-card relative overflow-hidden rounded-xl bg-ink p-5 text-white flex flex-col justify-between min-h-[176px]">
        <svg
          className="pointer-events-none absolute -right-5 -bottom-5 h-36 w-36 opacity-20"
          viewBox="0 0 120 120"
          fill="none"
          aria-hidden="true"
        >
          <rect x="20" y="20" width="80" height="80" rx="18" stroke="#6EE7B7" strokeWidth="8" />
          <circle cx="76" cy="76" r="10" fill="#6EE7B7" />
        </svg>
        <div className="relative space-y-2">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-white/15 px-2.5 py-1 text-[11px] font-bold text-white">
            <span className="h-1.5 w-1.5 rounded-full bg-mint" aria-hidden="true" />
            Penghasilan Tambahan
          </span>
          <h2 className="text-base font-extrabold leading-snug">
            Punya keahlian? Buka jasamu di Beresin
          </h2>
          <p className="text-xs leading-relaxed text-[#D6D3D1]">
            Verifikasi KTM sekali, atur jadwal sendiri, aktifkan mode libur saat ujian, dan cairkan saldo ke rekeningmu.
          </p>
        </div>
        <div className="relative pt-4">
          <Link
            to="/penyedia"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-brand px-3.5 text-xs font-bold text-white hover:bg-[#059669]"
          >
            Buka etalase penyedia
          </Link>
        </div>
      </div>
    </section>
  )
}
