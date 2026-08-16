import { useEffect, useState } from 'react'

type CountUpProps = {
  to: number
  /** Restarts from zero each time this goes true, so it replays on re-entry. */
  active: boolean
  durationMs: number
}

const easeOutCubic = (x: number) => 1 - (1 - x) ** 3

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true

/**
 * Isolated into its own component so the per-frame state churn re-renders one
 * text node rather than the whole section.
 */
export function CountUp({ to, active, durationMs }: CountUpProps) {
  const [value, setValue] = useState(0)

  useEffect(() => {
    if (!active) {
      setValue(0)
      return
    }
    if (prefersReducedMotion()) {
      setValue(to)
      return
    }

    let frame = 0
    let start = 0

    const tick = (now: number) => {
      if (start === 0) start = now
      const progress = Math.min((now - start) / durationMs, 1)
      setValue(Math.round(to * easeOutCubic(progress)))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [to, active, durationMs])

  /* Tabular figures so the digits do not jitter the line while counting. */
  return <span className="imm-count">{value}</span>
}
