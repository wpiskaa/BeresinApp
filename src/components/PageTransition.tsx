import { useEffect, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'

export function RouteProgressBar() {
  const location = useLocation()
  const [barKey, setBarKey] = useState(0)

  useEffect(() => {
    setBarKey((k) => k + 1)
  }, [location.pathname])

  if (barKey === 0) return null

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2.5px] overflow-hidden"
    >
      <div
        key={barKey}
        className="animate-beresin-route-bar h-full w-full bg-gradient-to-r from-brand via-mint to-brand"
      />
    </div>
  )
}

export function PageTransition({ children }: { children: ReactNode }) {
  const location = useLocation()
  return (
    <div key={location.pathname} className="animate-beresin-page">
      {children}
    </div>
  )
}
