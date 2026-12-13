interface BrandLogoProps {
  size?: number
  variant?: 'brand' | 'dark' | 'mono'
  showWordmark?: boolean
  wordmarkClassName?: string
}

export function BeresinMark({ size = 32, variant = 'brand' }: { size?: number; variant?: 'brand' | 'dark' | 'mono' }) {
  const bg = variant === 'dark' ? '#FFFFFF' : variant === 'mono' ? '#1C1917' : '#047857'
  const letter = variant === 'dark' ? '#047857' : '#FFFFFF'
  const dot = variant === 'mono' ? '#FFFFFF' : '#6EE7B7'

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="64" height="64" rx="14" fill={bg} />
      <path
        d="M16 14.5C16 13.12 17.12 12 18.5 12H33.5C40.1 12 45 16.2 45 22.1C45 25.8 43.05 28.95 39.85 30.65C43.95 32.15 46.5 35.8 46.5 40.3C46.5 46.9 41.2 51.5 34.1 51.5H18.5C17.12 51.5 16 50.38 16 49V46.5H18.2V17H16V14.5ZM26 19V28.2H32.2C35.2 28.2 37.2 26.45 37.2 23.6C37.2 20.8 35.2 19 32.2 19H26ZM26 34.4V44.5H33C36.4 44.5 38.6 42.6 38.6 39.45C38.6 36.3 36.4 34.4 33 34.4H26Z"
        fill={letter}
      />
      <circle cx="51" cy="46.5" r="4.8" fill={dot} />
    </svg>
  )
}

export function BrandLogo({
  size = 32,
  variant = 'brand',
  showWordmark = true,
  wordmarkClassName = '',
}: BrandLogoProps) {
  const textColor = variant === 'dark' ? 'text-white' : 'text-ink'
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <BeresinMark size={size} variant={variant} />
      {showWordmark && (
        <span className={`font-extrabold tracking-tight text-xl leading-none ${textColor} ${wordmarkClassName}`}>
          Beresin
        </span>
      )}
    </span>
  )
}
