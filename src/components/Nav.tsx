import { CONTAINER, NAV_LINKS } from '../content'

/**
 * Thin, pinned, fully transparent. The page canvas is one flat grey from top to
 * bottom, so nothing needs to sit behind the nav to keep it legible.
 *
 * `fixed` rather than `sticky` because a sticky header still occupies flow and
 * would push the hero down by its own height, leaving the hero's `h-svh` hanging
 * 64px past the fold. Pinned at the top of the page the two behave identically,
 * and the hero clears it with its own top padding rather than a negative margin.
 */
export function Nav() {
  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <nav aria-label="Primary" className={CONTAINER}>
        <div className="flex h-14 items-center justify-between md:h-16">
          <a
            href="#top"
            className="font-display text-lg uppercase tracking-[0.2em] text-ink md:text-xl"
          >
            Obscura
          </a>

          <div className="flex items-center gap-6 md:gap-10">
            <ul className="hidden items-center gap-8 md:flex">
              {NAV_LINKS.map((link) => (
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

            <a
              href="#preorder"
              className="bg-ink px-4 py-2 text-[0.6875rem] uppercase tracking-[0.14em] text-canvas transition-colors duration-200 hover:bg-bronze"
            >
              Reserve
            </a>
          </div>
        </div>
      </nav>
    </header>
  )
}
