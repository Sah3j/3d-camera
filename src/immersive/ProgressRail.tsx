import type { Scene } from './ImmersivePage'

type ProgressRailProps = {
  scenes: readonly Scene[]
  /** Which scene indices the rail covers — the four feature sections. */
  indices: readonly number[]
  activeIndex: number
  color: string
  accent: string
  shown: boolean
  onSelect: (index: number) => void
}

/**
 * A vertical rail of segments in the left margin that fill as you descend,
 * replacing the 01–04 labels. Doubles as a jump nav: each segment scrolls its
 * section into view.
 */
export function ProgressRail({
  scenes,
  indices,
  activeIndex,
  color,
  accent,
  shown,
  onSelect,
}: ProgressRailProps) {
  return (
    <nav className="imm-rail" data-shown={shown} aria-label="Sections" style={{ color }}>
      {indices.map((index) => {
        const filled = activeIndex >= index

        return (
          <button
            key={scenes[index].id}
            type="button"
            className="imm-rail-item"
            aria-label={scenes[index].name}
            aria-current={activeIndex === index ? 'true' : undefined}
            tabIndex={shown ? 0 : -1}
            onClick={() => onSelect(index)}
          >
            <span className="imm-rail-track">
              <span
                className="imm-rail-fill"
                style={{ backgroundColor: accent, transform: `scaleY(${filled ? 1 : 0})` }}
              />
            </span>
          </button>
        )
      })}
    </nav>
  )
}
