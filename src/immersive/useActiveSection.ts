import { useEffect, useState } from 'react'
import type { RefObject } from 'react'

/* Enough steps that the winning section changes hands mid-scroll rather than
 * at one hard boundary, which is what keeps the lerp targets from flickering. */
const THRESHOLDS = [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1]

/**
 * Reports which section currently owns the viewport, by keeping a running map
 * of every section's visible fraction and picking the largest.
 *
 * Deliberately not a scroll listener: the scene only ever eases toward a
 * discrete target, so all it needs is "which one", never "how far between".
 */
export function useActiveSection(
  rootRef: RefObject<HTMLElement | null>,
  sectionsRef: RefObject<(HTMLElement | null)[]>,
  count: number,
) {
  const [activeIndex, setActiveIndex] = useState(0)

  useEffect(() => {
    const root = rootRef.current
    const sections = sectionsRef.current.filter((el): el is HTMLElement => el !== null)
    if (!root || sections.length === 0) return

    if (!('IntersectionObserver' in window)) return

    const ratios = new Map<number, number>()

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const index = Number((entry.target as HTMLElement).dataset.sceneIndex)
          if (Number.isNaN(index)) continue
          ratios.set(index, entry.intersectionRatio)
        }

        let best = 0
        let bestRatio = -1
        for (const [index, ratio] of ratios) {
          if (ratio > bestRatio) {
            bestRatio = ratio
            best = index
          }
        }
        setActiveIndex(best)
      },
      { root, threshold: THRESHOLDS },
    )

    for (const section of sections) observer.observe(section)
    return () => observer.disconnect()
  }, [rootRef, sectionsRef, count])

  return activeIndex
}
