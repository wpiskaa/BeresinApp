import { useEffect, useState } from 'react'
import { BeresinMark } from './BrandLogo'

const INTRO_SESSION_KEY = 'beresin_intro_seen_v1'

function shouldPlayIntro(): boolean {
  if (typeof window === 'undefined') return false
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false
  try {
    return sessionStorage.getItem(INTRO_SESSION_KEY) !== '1'
  } catch {
    return false
  }
}

export function OpeningSplash() {
  const [visible, setVisible] = useState<boolean>(shouldPlayIntro)
  const [exiting, setExiting] = useState(false)

  useEffect(() => {
    if (!visible) return
    try {
      sessionStorage.setItem(INTRO_SESSION_KEY, '1')
    } catch {
      // Ignore restricted session storage
    }

    const exitTimer = window.setTimeout(() => setExiting(true), 880)
    const doneTimer = window.setTimeout(() => setVisible(false), 1320)

    return () => {
      window.clearTimeout(exitTimer)
      window.clearTimeout(doneTimer)
    }
  }, [visible])

  if (!visible) return null

  return (
    <div
      role="presentation"
      onClick={() => {
        setExiting(true)
        window.setTimeout(() => setVisible(false), 260)
      }}
      className={`fixed inset-0 z-[2000] flex flex-col items-center justify-center bg-canvas px-6 transition-all duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        exiting ? 'pointer-events-none -translate-y-4 opacity-0' : 'translate-y-0 opacity-100'
      }`}
    >
      <div className="flex flex-col items-center gap-4">
        <div className="animate-beresin-splash-mark rounded-2xl shadow-lg shadow-brand/15">
          <BeresinMark size={64} />
        </div>

        <div className="overflow-hidden text-center">
          <p className="animate-beresin-splash-word text-2xl font-extrabold tracking-tight text-ink">
            Beresin
          </p>
        </div>

        <div className="overflow-hidden text-center">
          <p
            className="animate-beresin-splash-word text-xs font-medium text-ink-2"
            style={{ animationDelay: '220ms' }}
          >
            Marketplace Keahlian Mahasiswa Satu Kampus
          </p>
        </div>

        <div className="mt-1 h-1 w-32 overflow-hidden rounded-full bg-line" aria-hidden="true">
          <div
            className="h-full w-full origin-left rounded-full bg-brand"
            style={{ animation: 'beresin-progress 0.78s cubic-bezier(0.22, 1, 0.36, 1) 0.1s both' }}
          />
        </div>
      </div>
    </div>
  )
}
