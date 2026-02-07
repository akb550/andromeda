'use client'

import { useEffect, useState } from 'react'

// Breakpoints aligned with SAP Fiori and industry standards
const BREAKPOINTS = {
  S: 600,   // Small: <600px (phone)
  M: 1024,  // Medium: 600-1023px (tablet)
  L: 1440,  // Large: 1024-1439px (desktop)
  // XL: 1440px+ (large desktop)
} as const

// Hamburger threshold: use hamburger when width is below this OR viewport is square-ish
const HAMBURGER_WIDTH = 1024
const SQUARE_ASPECT_MIN = 0.85
const SQUARE_ASPECT_MAX = 1.15

type Size = 's' | 'm' | 'l' | 'xl'

export function useDashboardLayout() {
  const [size, setSize] = useState<Size>('xl')
  const [useHamburger, setUseHamburger] = useState(false)

  useEffect(() => {
    const updateSize = () => {
      const width = window.innerWidth
      const height = window.innerHeight
      const aspectRatio = height / width

      if (width < BREAKPOINTS.S) {
        setSize('s')
      } else if (width < BREAKPOINTS.M) {
        setSize('m')
      } else if (width < BREAKPOINTS.L) {
        setSize('l')
      } else {
        setSize('xl')
      }

      // Use hamburger when: narrow viewport OR square-ish dimensions (e.g. tablet portrait)
      const isSquareish = aspectRatio >= SQUARE_ASPECT_MIN && aspectRatio <= SQUARE_ASPECT_MAX
      setUseHamburger(width < HAMBURGER_WIDTH || isSquareish)
    }

    updateSize()
    window.addEventListener('resize', updateSize)
    return () => window.removeEventListener('resize', updateSize)
  }, [])

  return {
    size,
    isPhone: size === 's',
    useHamburger,
    isCompact: size === 's' || size === 'm',
    isTabletOrLaptop: size !== 's',
  }
}
