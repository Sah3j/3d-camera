import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'

type RevealProps = {
  children: ReactNode
  /** Stagger, in milliseconds, applied once the element enters the viewport. */
  delay?: number
  className?: string
}

/**
 * Fades and rises its children into place the first time they scroll into view.
 * The transition itself lives in index.css; this only flips the data attribute.
 */
export function Reveal({ children, delay = 0, className }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    if (!('IntersectionObserver' in window)) {
      el.dataset.revealed = 'true'
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          entry.target.setAttribute('data-revealed', 'true')
          observer.unobserve(entry.target)
        }
      },
      // threshold 0, not a fraction: a tall block sitting mostly below the fold
      // can otherwise never cross a percentage threshold and stays invisible.
      // The negative bottom margin is what delays the trigger until it has
      // properly entered.
      { threshold: 0, rootMargin: '0px 0px -8% 0px' },
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      ref={ref}
      data-reveal=""
      className={className}
      style={delay ? ({ '--reveal-delay': `${delay}ms` } as CSSProperties) : undefined}
    >
      {children}
    </div>
  )
}
