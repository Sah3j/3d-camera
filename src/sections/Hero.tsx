import { Reveal } from '../components/Reveal'
import { CONTAINER } from '../content'

/**
 * Self-contained: this section owns its own height, its own vertical padding and
 * its own centring. It sets no margins and makes no assumptions about what sits
 * above or below it, so its internals can be replaced without touching siblings.
 *
 * The image is sized by the space left over rather than by a fixed `vh` figure.
 * A hard 55vh overflowed a 1440x900 window and pushed the CTA below the fold;
 * letting it flex keeps it dominant — ~57% at 900px tall, ~62% at 1024 — and
 * keeps the whole composition inside one viewport at any height. That flex only
 * resolves against a definite height, hence `h-svh` from md up; small screens
 * keep `min-h-svh` and grow with their content instead.
 */
export function Hero() {
  return (
    <section
      id="top"
      className="flex min-h-svh flex-col pt-16 pb-10 md:h-svh md:min-h-[42rem] md:pb-12"
    >
      <div
        className={`${CONTAINER} flex min-h-0 flex-1 flex-col items-center justify-center text-center`}
      >
        <Reveal>
          <h1 className="font-display text-[clamp(2.5rem,5vw,4.25rem)] leading-[0.9] tracking-[-0.025em] text-ink">
            Obscura One
          </h1>
        </Reveal>

        <Reveal
          delay={120}
          className="mt-6 flex min-h-0 w-full flex-1 items-center justify-center"
        >
          <img
            src="/hero-three-quarter.png"
            alt="The Obscura One in three-quarter view, its fixed 35mm prime lens facing the camera."
            width={1254}
            height={1254}
            fetchPriority="high"
            className="h-full max-h-[65svh] min-h-[10rem] w-auto max-w-full object-contain"
          />
        </Reveal>

        <Reveal delay={240} className="mt-6 w-full">
          <p className="mx-auto max-w-[36rem] font-display text-[clamp(1.25rem,1.8vw,1.5rem)] italic leading-snug tracking-[-0.01em] text-ink">
            Everything you need. Nothing you don&rsquo;t.
          </p>

          <p className="mx-auto mt-3 max-w-[31rem] text-sm leading-relaxed text-pretty text-ink-muted">
            A 40MP full-frame compact with a fixed 35mm prime, machined from a single billet of
            aluminium. Built for people who&rsquo;d rather shoot than configure.
          </p>

          <a
            href="#preorder"
            className="mt-7 inline-block bg-ink px-8 py-3 text-[0.6875rem] uppercase tracking-[0.18em] text-canvas transition-colors duration-200 hover:bg-bronze"
          >
            Pre-order
          </a>
        </Reveal>
      </div>
    </section>
  )
}
