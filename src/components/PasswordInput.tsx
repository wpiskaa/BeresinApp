import { useEffect, useRef, useState } from 'react'

export function PasswordInput({
  id,
  value,
  onChange,
  placeholder,
  required = false,
  minLength,
  autoComplete,
  className = 'min-h-11 w-full rounded-xl border border-line-strong bg-canvas px-3.5 text-sm text-ink focus:border-brand focus:outline-none',
}: {
  id: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  required?: boolean
  minLength?: number
  autoComplete?: string
  className?: string
}) {
  const [visible, setVisible] = useState(false)
  const [touchCountdown, setTouchCountdown] = useState<number | null>(null)
  const hideTimerRef = useRef<number | null>(null)
  const tickIntervalRef = useRef<number | null>(null)

  function clearTimers() {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current)
      hideTimerRef.current = null
    }
    if (tickIntervalRef.current !== null) {
      window.clearInterval(tickIntervalRef.current)
      tickIntervalRef.current = null
    }
    setTouchCountdown(null)
  }

  useEffect(() => {
    return () => clearTimers()
  }, [])

  function hideNow() {
    clearTimers()
    setVisible(false)
  }

  function handlePointerDown(e: React.PointerEvent<HTMLButtonElement>) {
    e.preventDefault()
    if (e.pointerType === 'touch') {
      // Mobile/touch: tap to reveal for 5 seconds, or tap again to hide immediately
      if (visible) {
        hideNow()
        return
      }
      clearTimers()
      setVisible(true)
      setTouchCountdown(5)
      tickIntervalRef.current = window.setInterval(() => {
        setTouchCountdown((prev) => (prev && prev > 1 ? prev - 1 : null))
      }, 1000)
      hideTimerRef.current = window.setTimeout(() => {
        hideNow()
      }, 5000)
    } else {
      // Desktop mouse/pen: hold to reveal, release to hide
      clearTimers()
      setVisible(true)
    }
  }

  function handlePointerUpOrLeave(e: React.PointerEvent<HTMLButtonElement>) {
    if (e.pointerType !== 'touch') {
      hideNow()
    }
  }

  return (
    <div className="relative flex items-center">
      <input
        id={id}
        type={visible ? 'text' : 'password'}
        required={required}
        minLength={minLength}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`${className} pr-14`}
      />
      <button
        type="button"
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUpOrLeave}
        onPointerLeave={handlePointerUpOrLeave}
        onPointerCancel={handlePointerUpOrLeave}
        onKeyDown={(e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault()
            setVisible(true)
          }
        }}
        onKeyUp={(e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            hideNow()
          }
        }}
        onBlur={hideNow}
        aria-label={visible ? 'Sembunyikan kata sandi' : 'Tahan untuk melihat kata sandi'}
        title="Tahan untuk lihat sandi (HP: ketuk 5 detik)"
        className="absolute right-2 inline-flex h-8 min-w-8 items-center justify-center gap-1 rounded-lg px-2 text-ink-2 hover:bg-subtle hover:text-ink select-none"
      >
        {visible ? (
          <>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
              <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
              <line x1="1" y1="1" x2="23" y2="23" />
            </svg>
            {touchCountdown !== null && (
              <span className="font-mono text-[10px] font-bold text-brand">{touchCountdown}d</span>
            )}
          </>
        ) : (
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        )}
      </button>
    </div>
  )
}
