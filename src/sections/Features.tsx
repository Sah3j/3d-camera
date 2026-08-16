import { Reveal } from '../components/Reveal'
import { CONTAINER, FEATURES } from '../content'

export function Features() {
  return (
    <section id="design" className="py-28 md:py-44">
      <div className={CONTAINER}>
        <div className="space-y-32 md:space-y-56">
          {FEATURES.map((feature, i) => {
            const imageRight = i % 2 === 1

            return (
              <Reveal key={feature.heading}>
                <article className="grid items-center gap-8 md:grid-cols-2 md:gap-20 lg:gap-28">
                  <img
                    src={feature.image}
                    alt={feature.alt}
                    width={1254}
                    height={1254}
                    loading="lazy"
                    className={`mx-auto w-full max-w-[34rem] ${imageRight ? 'md:order-2' : ''}`}
                  />

                  <div className={imageRight ? 'md:order-1' : ''}>
                    <span aria-hidden="true" className="block h-0.5 w-10 bg-champagne" />

                    <p className="mt-5 text-[0.6875rem] uppercase tracking-[0.2em] text-bronze">
                      {String(i + 1).padStart(2, '0')}
                    </p>

                    <h3 className="mt-4 max-w-[22rem] font-display text-[clamp(1.875rem,3.2vw,2.875rem)] leading-[1.02] tracking-[-0.02em] text-ink">
                      {feature.heading}
                    </h3>

                    <p className="mt-5 max-w-[30rem] text-[0.9375rem] leading-relaxed text-ink-muted">
                      {feature.body}
                    </p>
                  </div>
                </article>
              </Reveal>
            )
          })}
        </div>
      </div>
    </section>
  )
}
