import { CountUp } from './CountUp'
import { FeatureIcon } from './FeatureIcon'
import type { Scene } from './ImmersivePage'

/** The CTA's own strings. Everything scene-shaped lives in SCENES. */
const CTA_BUTTON_LABEL = 'Pre-order — $2,400'
const CTA_LINK_LABEL = 'Read the full specification'
/** Plain anchor, not a router <Link>: a real navigation tears the WebGL
 *  context down cleanly and lets the browser honour the #specs hash. */
const CTA_LINK_HREF = '/classic#specs'

type SectionCopyProps = {
  scene: Scene
  countDuration: number
  /** Drives the fade-and-rise. Held false on the hero until the sun is up. */
  shown: boolean
}

/**
 * The DOM half of a section. Type only — the model behind it is framed by the
 * camera, so this never positions anything but itself.
 */
export function SectionCopy({ scene, countDuration, shown }: SectionCopyProps) {
  if (scene.kind === 'hero') {
    /* The product name is the oversized plate behind the model, so all that is
     * left down here is the line that has to be read. */
    return (
      <div className="imm-gutter imm-layout imm-layout-bottom">
        <div className="imm-copy imm-column-centred" data-shown={shown}>
          <p className="imm-tagline" style={{ color: scene.textColor }}>
            {scene.body}
          </p>
          <span className="imm-scroll-cue" style={{ color: scene.mutedColor }} aria-hidden="true">
            <span className="imm-scroll-cue-line" />
            Scroll
          </span>
        </div>
      </div>
    )
  }

  if (scene.kind === 'cta') {
    return (
      <div className="imm-gutter imm-layout imm-layout-bottom">
        <div className="imm-copy imm-column-centred" data-shown={shown}>
          <h2 className="imm-cta-title" style={{ color: scene.textColor }}>
            {scene.headline}
          </h2>
          <div className="imm-actions">
            <button type="button" className="imm-button">
              {CTA_BUTTON_LABEL}
            </button>
            <a className="imm-link" href={CTA_LINK_HREF} style={{ color: scene.mutedColor }}>
              {CTA_LINK_LABEL}
            </a>
          </div>
        </div>
      </div>
    )
  }

  /* Feature: the copy takes whichever half the model was not framed into. */
  const copyOnRight = scene.frame === 'left'

  return (
    <div className="imm-gutter imm-layout">
      <div
        className="imm-copy imm-column"
        data-shown={shown}
        data-side={copyOnRight ? 'right' : 'left'}
      >
        {scene.icon && (
          <span className="imm-icon-slot" style={{ color: scene.accentColor }}>
            <FeatureIcon name={scene.icon} />
          </span>
        )}

        <h2 className="imm-feature-title" style={{ color: scene.textColor }}>
          {scene.counter ? (
            <span aria-label={scene.headline}>
              <CountUp to={scene.counter.to} active={shown} durationMs={countDuration} />
              <span aria-hidden="true">{scene.counter.suffix}</span>
            </span>
          ) : (
            scene.headline
          )}
        </h2>

        <p className="imm-body" style={{ color: scene.mutedColor }}>
          {scene.body}
        </p>
      </div>
    </div>
  )
}
