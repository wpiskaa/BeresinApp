import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeftIcon, ChevronRightIcon } from './Icons'

interface PromoSlide {
  id: string
  badge: string
  title: string
  subtitle: string
  ctaLabel: string
  ctaTo: string
  bgClass: string
  motif: 'escrow' | 'maps' | 'provider'
}

const SLIDES: PromoSlide[] = [
  {
    id: 'escrow',
    badge: 'Proteksi Escrow Beresin',
    title: 'Bayar aman pakai QRIS & VA, dana cair setelah beres',
    subtitle: 'Cocok untuk desain, cetak jilid, dokumentasi, tutor belajar, hingga servis laptop di sekitarmu.',
    ctaLabel: 'Lihat aturan escrow',
    ctaTo: '/ketentuan',
    bgClass: 'from-[#064E3B] via-[#047857] to-[#059669]',
    motif: 'escrow',
  },
  {
    id: 'maps',
    badge: 'Lokasi Fleksibel Google Maps',
    title: 'Pesan untuk dirimu atau teman di titik mana saja',
    subtitle: 'Otomatis deteksi lokasimu saat ini, atau ketik alamat Google Maps temanmu di dalam maupun luar kampus.',
    ctaLabel: 'Buat permintaan keahlian',
    ctaTo: '/permintaan',
    bgClass: 'from-[#1C1917] via-[#292524] to-[#064E3B]',
    motif: 'maps',
  },
  {
    id: 'provider',
    badge: 'Buka Etalase Penyedia',
    title: 'Punya keahlian? Terima pesanan dari mahasiswa sekitar',
    subtitle: 'Verifikasi KTM sekali, atur jadwal dan kuota sendiri, aktifkan mode libur kapan saja saat ujian.',
    ctaLabel: 'Mulai jadi penyedia',
    ctaTo: '/penyedia',
    bgClass: 'from-[#065F46] via-[#047857] to-[#1C1917]',
    motif: 'provider',
  },
]

export function PromoBannerCarousel() {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    if (paused) return
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % SLIDES.length)
    }, 6500)
    return () => window.clearInterval(timer)
  }, [paused])

  const slide = SLIDES[index]

  return (
    <section
      aria-label="Promo dan sorotan Beresin"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative overflow-hidden rounded-2xl shadow-sm"
    >
      <div
        className={`relative bg-gradient-to-r ${slide.bgClass} px-5 py-6 sm:px-9 sm:py-8 text-white transition-all duration-500`}
      >
        {/* Subtle decorative floating motif */}
        <svg
          className="animate-beresin-float-slow pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 hidden sm:block sm:h-52 sm:w-52 opacity-20"
          viewBox="0 0 180 180"
          fill="none"
          aria-hidden="true"
        >
          {slide.motif === 'escrow' && (
            <>
              <circle cx="90" cy="90" r="72" stroke="#6EE7B7" strokeWidth="10" />
              <path d="M58 92 L80 114 L124 68" stroke="#6EE7B7" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
            </>
          )}
          {slide.motif === 'maps' && (
            <>
              <path d="M24 140 C58 104 96 124 150 56" stroke="#6EE7B7" strokeWidth="6" strokeDasharray="8 8" />
              <circle cx="118" cy="72" r="24" fill="#6EE7B7" />
              <circle cx="118" cy="72" r="9" fill="#064E3B" />
            </>
          )}
          {slide.motif === 'provider' && (
            <>
              <rect x="28" y="34" width="124" height="112" rx="22" stroke="#6EE7B7" strokeWidth="9" />
              <circle cx="122" cy="116" r="12" fill="#6EE7B7" />
            </>
          )}
        </svg>

        <div className="relative max-w-xl space-y-2.5 sm:space-y-3 pr-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-white">
            <span className="h-1.5 w-1.5 rounded-full bg-mint" aria-hidden="true" />
            {slide.badge}
          </span>
          <h1 className="text-lg font-extrabold leading-snug tracking-tight sm:text-2xl">
            {slide.title}
          </h1>
          <p className="text-xs leading-relaxed text-white/85 sm:text-sm">
            {slide.subtitle}
          </p>
          <div className="pt-1">
            <Link
              to={slide.ctaTo}
              className="inline-flex min-h-9 items-center rounded-full bg-white px-4 text-xs font-bold text-[#064E3B] shadow-xs hover:bg-brand-soft transition-colors"
            >
              {slide.ctaLabel}
            </Link>
          </div>
        </div>

        {/* Prev / Next arrows (desktop) */}
        <div className="hidden sm:flex items-center gap-1.5 absolute right-5 bottom-5">
          <button
            type="button"
            onClick={() => setIndex((prev) => (prev - 1 + SLIDES.length) % SLIDES.length)}
            aria-label="Banner sebelumnya"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-white hover:bg-white/30"
          >
            <ChevronLeftIcon size={16} />
          </button>
          <button
            type="button"
            onClick={() => setIndex((prev) => (prev + 1) % SLIDES.length)}
            aria-label="Banner berikutnya"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-white hover:bg-white/30"
          >
            <ChevronRightIcon size={16} />
          </button>
        </div>

        {/* Dot indicators */}
        <div className="mt-4 flex items-center gap-1.5" role="tablist" aria-label="Pilih slide promo">
          {SLIDES.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={idx === index}
              aria-label={`Slide ${idx + 1}: ${s.badge}`}
              onClick={() => setIndex(idx)}
              className={`h-1.5 rounded-full transition-all ${
                idx === index ? 'w-6 bg-mint' : 'w-1.5 bg-white/40 hover:bg-white/70'
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  )
}
