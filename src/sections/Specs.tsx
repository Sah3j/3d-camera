import { Reveal } from '../components/Reveal'
import { CONTAINER, SPECS } from '../content'

export function Specs() {
  return (
    <section id="specs" className="py-28 md:py-44">
      <div className={CONTAINER}>
        <Reveal>
          <div className="grid gap-12 md:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] md:gap-20 lg:gap-28">
            <div>
              <span aria-hidden="true" className="block h-0.5 w-10 bg-champagne" />

              <p className="mt-5 text-[0.6875rem] uppercase tracking-[0.2em] text-bronze">
                Specifications
              </p>

              <h2 className="mt-4 font-display text-[clamp(1.875rem,3.2vw,2.875rem)] leading-[1.02] tracking-[-0.02em] text-ink">
                The whole list.
              </h2>
            </div>

            <dl className="border-t border-ink/15">
              {SPECS.map((spec) => (
                <div
                  key={spec.label}
                  className="grid gap-1 border-b border-ink/15 py-5 md:grid-cols-[minmax(0,11rem)_minmax(0,1fr)] md:gap-10 md:py-6"
                >
                  <dt className="text-[0.6875rem] uppercase tracking-[0.14em] text-bronze md:pt-1">
                    {spec.label}
                  </dt>
                  <dd className="text-[0.9375rem] leading-relaxed text-ink">{spec.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
