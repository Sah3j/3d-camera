import { Reveal } from '../components/Reveal'
import { CONTAINER, FOOTER_LINKS } from '../content'

export function Footer() {
  return (
    <footer id="preorder" className="pb-16 md:pb-20">
      <div className={CONTAINER}>
        <Reveal>
          <div className="flex flex-col items-start gap-8 border-t border-ink/15 pt-16 md:flex-row md:items-end md:justify-between md:pt-20">
            <p className="max-w-[28rem] font-display text-[clamp(1.75rem,3vw,2.5rem)] leading-[1.05] tracking-[-0.02em] text-ink">
              Six hundred bodies in the first run. Reserve one.
            </p>

            <button
              type="button"
              className="shrink-0 bg-ink px-8 py-3.5 text-[0.6875rem] uppercase tracking-[0.18em] text-canvas transition-colors duration-200 hover:bg-bronze"
            >
              Pre-order &mdash; $2,400
            </button>
          </div>

          <div className="mt-20 flex flex-col gap-6 border-t border-ink/15 pt-8 sm:flex-row sm:items-center sm:justify-between md:mt-24">
            <span className="font-display text-base uppercase tracking-[0.2em] text-ink">
              Obscura &middot; 2026
            </span>

            <ul className="flex flex-wrap gap-x-8 gap-y-3">
              {FOOTER_LINKS.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="text-[0.6875rem] uppercase tracking-[0.14em] text-ink-muted transition-colors duration-200 hover:text-ink"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </div>
    </footer>
  )
}
