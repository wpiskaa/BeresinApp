import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeftIcon, ChevronRightIcon } from './Icons'

interface PromoSlide {
  id: string
  kicker: string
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
    kicker: 'Proteksi Escrow Beresin',
    title: 'Bayar aman pakai QRIS & VA, dana cair setelah beres',
    subtitle: 'Cocok untuk desain, cetak jilid, dokumentasi, tutor belajar, hingga servis laptop di sekitarmu.',
    ctaLabel: 'Lihat aturan escrow',
    ctaTo: '/ketentuan',
    bgClass: 'from-[#064E3B] via-[#047857] to-[#065F46]',
    motif: 'escrow',
  },
  {
    id: 'maps',
    kicker: 'Lokasi Fleksibel di Kampus',
    title: 'Pesan untuk dirimu atau teman di titik mana saja',
    subtitle: 'Deteksi titik GPS otomatis atau pilih alamat kampus dan kos secara manual untuk koordinasi pertemuan.',
    ctaLabel: 'Buat permintaan keahlian',
    ctaTo: '/permintaan',
    bgClass: 'from-[#1C1917] via-[#262320] to-[#064E3B]',
    motif: 'maps',
  },
  {
    id: 'provider',
    kicker: 'Etalase Penyedia Terverifikasi',
    title: 'Punya keahlian? Terima pesanan dari mahasiswa sekitar',
    subtitle: 'Verifikasi KTM sekali, atur jadwal dan kuota sendiri, aktifkan mode libur kapan saja saat ujian.',
    ctaLabel: 'Buka workspace penyedia',
    ctaTo: '/penyedia',
    bgClass: 'from-[#064E3B] via-[#065F46] to-[#1C1917]',
    motif: 'provider',
  },
]

function SlideVisualScene({ motif }: { motif: PromoSlide['motif'] }) {
  if (motif === 'escrow') {
    return (
      <svg
        viewBox="0 0 280 184"
        width="280"
        height="184"
        fill="none"
        aria-hidden="true"
        className="animate-beresin-scene w-full max-w-[260px] h-auto drop-shadow-md"
      >
        {/* Back Escrow Card */}
        <rect x="26" y="18" width="228" height="148" rx="18" fill="#064E3B" fillOpacity="0.65" stroke="#6EE7B7" strokeOpacity="0.35" strokeWidth="1.5" />
        {/* Main Shield Card */}
        <rect x="42" y="34" width="196" height="116" rx="14" fill="#FFFFFF" fillOpacity="0.1" stroke="#FFFFFF" strokeOpacity="0.24" strokeWidth="1.2" />
        {/* Shield emblem */}
        <path
          d="M104 56 L132 45 L160 56 V84 C160 103 147.5 117 132 123 C116.5 117 104 103 104 84 Z"
          fill="#047857"
          stroke="#6EE7B7"
          strokeWidth="2.5"
        />
        {/* Animated checkmark path draw */}
        <path
          d="M120 84 L129 93 L146 74"
          stroke="#FFFFFF"
          strokeWidth="4.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="animate-beresin-draw"
        />
        {/* Escrow step bars */}
        <rect x="64" y="132" width="44" height="6" rx="3" fill="#6EE7B7" />
        <rect x="116" y="132" width="44" height="6" rx="3" fill="#6EE7B7" fillOpacity="0.7" />
        <rect x="168" y="132" width="48" height="6" rx="3" fill="#FFFFFF" fillOpacity="0.35" />
        {/* Corner receipt tags */}
        <rect x="180" y="48" width="44" height="16" rx="8" fill="#6EE7B7" />
        <rect x="190" y="54" width="24" height="4" rx="2" fill="#064E3B" />
      </svg>
    )
  }

  if (motif === 'maps') {
    return (
      <svg
        viewBox="0 0 280 184"
        width="280"
        height="184"
        fill="none"
        aria-hidden="true"
        className="animate-beresin-scene w-full max-w-[260px] h-auto drop-shadow-md"
      >
        {/* Stylized Campus Map Canvas */}
        <rect x="20" y="18" width="240" height="148" rx="18" fill="#FFFFFF" fillOpacity="0.08" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="1.5" />
        {/* Subtle campus roads */}
        <path d="M20 74 H260 M20 124 H260 M92 18 V166 M186 18 V166" stroke="#FFFFFF" strokeOpacity="0.14" strokeWidth="1.5" />
        {/* Campus block zones */}
        <rect x="36" y="34" width="42" height="26" rx="6" fill="#6EE7B7" fillOpacity="0.16" />
        <rect x="198" y="88" width="46" height="24" rx="6" fill="#6EE7B7" fillOpacity="0.16" />
        {/* Animated route path */}
        <path
          d="M62 134 C96 134 104 94 140 94 C172 94 178 62 206 62"
          stroke="#6EE7B7"
          strokeWidth="3.5"
          strokeLinecap="round"
          className="animate-beresin-draw"
        />
        {/* Start point */}
        <circle cx="62" cy="134" r="7" fill="#FFFFFF" stroke="#047857" strokeWidth="3" />
        {/* Animated dropping destination pin */}
        <g className="animate-beresin-pin-drop">
          <ellipse cx="206" cy="70" rx="12" ry="4.5" fill="#064E3B" fillOpacity="0.55" />
          <path
            d="M206 28 C195.5 28 187 36.5 187 47 C187 59.5 206 70 206 70 C206 70 225 59.5 225 47 C225 36.5 216.5 28 206 28 Z"
            fill="#6EE7B7"
            stroke="#064E3B"
            strokeWidth="2"
          />
          <circle cx="206" cy="46.5" r="6.5" fill="#064E3B" />
        </g>
      </svg>
    )
  }

  return (
    <svg
      viewBox="0 0 280 184"
      width="280"
      height="184"
      fill="none"
      aria-hidden="true"
      className="animate-beresin-scene w-full max-w-[260px] h-auto drop-shadow-md"
    >
      {/* Back Showcase Card */}
      <rect x="44" y="16" width="212" height="122" rx="16" fill="#FFFFFF" fillOpacity="0.09" stroke="#FFFFFF" strokeOpacity="0.2" strokeWidth="1.4" />
      {/* Front KTM Verification Card */}
      <rect x="24" y="42" width="214" height="124" rx="16" fill="#064E3B" fillOpacity="0.92" stroke="#6EE7B7" strokeOpacity="0.5" strokeWidth="1.6" />
      {/* KTM Avatar Circle */}
      <circle cx="64" cy="84" r="20" fill="#6EE7B7" fillOpacity="0.22" stroke="#6EE7B7" strokeWidth="2" />
      <circle cx="64" cy="79" r="6.5" fill="#FFFFFF" />
      <path d="M52 96 C54 89 74 89 76 96" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
      {/* KTM Text Bars */}
      <rect x="96" y="70" width="84" height="8" rx="4" fill="#FFFFFF" />
      <rect x="96" y="86" width="58" height="6" rx="3" fill="#FFFFFF" fillOpacity="0.55" />
      <rect x="96" y="100" width="114" height="6" rx="3" fill="#6EE7B7" fillOpacity="0.45" />
      {/* Bottom Schedule Pills */}
      <rect x="44" y="128" width="54" height="18" rx="9" fill="#FFFFFF" fillOpacity="0.14" />
      <rect x="106" y="128" width="64" height="18" rx="9" fill="#FFFFFF" fillOpacity="0.14" />
      {/* Verified Check Seal */}
      <circle cx="212" cy="136" r="16" fill="#6EE7B7" />
      <path
        d="M204.5 136 L209.8 141.3 L220.5 130.5"
        stroke="#064E3B"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="animate-beresin-draw"
      />
    </svg>
  )
}

export function PromoBannerCarousel() {
  const [index, setIndex] = useState(0)
  const [hovered, setHovered] = useState(false)
  const [manualPaused, setManualPaused] = useState(false)

  const paused = hovered || manualPaused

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
      aria-label="Sorotan layanan Beresin"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="relative overflow-hidden rounded-2xl border border-brand-dark/20 shadow-sm"
    >
      <div
        className={`relative bg-gradient-to-r ${slide.bgClass} px-5 py-6 sm:px-9 sm:py-8 text-white transition-colors duration-500`}
      >
        <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-[1fr_270px]">
          <div key={`copy-${slide.id}`} className="animate-beresin-slide-content max-w-xl space-y-2.5 sm:space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-mint">
              {slide.kicker}
            </p>
            <h1 className="text-lg font-extrabold leading-snug tracking-tight sm:text-2xl text-white">
              {slide.title}
            </h1>
            <p className="text-xs leading-relaxed text-white/90 sm:text-sm">
              {slide.subtitle}
            </p>
            <div className="pt-1">
              <Link
                to={slide.ctaTo}
                className="beresin-tap inline-flex min-h-10 items-center rounded-xl bg-white px-4 text-xs font-bold text-[#064E3B] shadow-xs hover:bg-brand-soft"
              >
                {slide.ctaLabel}
              </Link>
            </div>
          </div>

          <div key={`visual-${slide.id}`} className="hidden md:flex items-center justify-end pr-2">
            <SlideVisualScene motif={slide.motif} />
          </div>
        </div>

        {/* Bottom Controls: Indicators + Play/Pause + Prev/Next */}
        <div className="mt-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5" role="tablist" aria-label="Pilih slide sorotan">
            {SLIDES.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={idx === index}
                aria-label={`Slide ${idx + 1}: ${s.kicker}`}
                onClick={() => setIndex(idx)}
                className={`h-2 rounded-full transition-all duration-300 ${
                  idx === index ? 'w-7 bg-mint' : 'w-2 bg-white/40 hover:bg-white/70'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setManualPaused((v) => !v)}
              aria-pressed={manualPaused}
              aria-label={manualPaused ? 'Lanjutkan putar otomatis banner' : 'Jeda putar otomatis banner'}
              className="beresin-tap flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
            >
              {manualPaused ? (
                <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M8 5v14l11-7z" />
                </svg>
              ) : (
                <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M6 5h4v14H6zm8 0h4v14h-4z" />
                </svg>
              )}
            </button>
            <button
              type="button"
              onClick={() => setIndex((prev) => (prev - 1 + SLIDES.length) % SLIDES.length)}
              aria-label="Banner sebelumnya"
              className="beresin-tap flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
            >
              <ChevronLeftIcon size={16} />
            </button>
            <button
              type="button"
              onClick={() => setIndex((prev) => (prev + 1) % SLIDES.length)}
              aria-label="Banner berikutnya"
              className="beresin-tap flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
            >
              <ChevronRightIcon size={16} />
            </button>
          </div>
        </div>

        {/* Synchronized Slide Progress Hairline */}
        <div className="absolute inset-x-0 bottom-0 h-[3px] bg-white/15" aria-hidden="true">
          <div
            key={`timer-${slide.id}`}
            className="animate-beresin-timer h-full w-full bg-mint/90"
            style={{ animationPlayState: paused ? 'paused' : 'running' }}
          />
        </div>
      </div>
    </section>
  )
}
