import type { Scene } from './ImmersivePage'

type FeatureIconProps = {
  name: NonNullable<Scene['icon']>
}

/**
 * One hairline glyph per feature, drawn to fill a 32-unit grid at stroke width
 * 1.25 so it carries at the same optical weight as the heading beneath it.
 * Colour is inherited, so each icon crosses with the rest of the accent.
 */
export function FeatureIcon({ name }: FeatureIconProps) {
  return (
    <svg
      className="imm-icon"
      viewBox="0 0 32 32"
      width="38"
      height="38"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {name === 'dial' && (
        <>
          <circle cx="16" cy="16" r="11.25" />
          <circle cx="16" cy="16" r="6" opacity="0.5" />
          <path d="M16 10V2.5" />
          <path d="M16 29.5V27M27 16h2.5M2.5 16H5M24.3 7.7l1.8-1.8M5.9 26.1l1.8-1.8M24.3 24.3l1.8 1.8M5.9 5.9l1.8 1.8" />
        </>
      )}

      {name === 'aperture' && (
        <>
          <circle cx="16" cy="16" r="13" />
          <path d="M16 3l6.5 11.25M29 16H16M22.5 27.25L16 16M9.5 27.25L16 16M3 16h13M9.5 4.75L16 16" />
        </>
      )}

      {name === 'screen' && (
        <>
          <rect x="1.5" y="6" width="29" height="20" rx="2" />
          <rect x="4.75" y="9.25" width="17.5" height="13.5" rx="1" opacity="0.5" />
          <circle cx="26.5" cy="12.25" r="1.5" />
          <circle cx="26.5" cy="18.5" r="1.5" />
        </>
      )}

      {name === 'weight' && (
        <>
          <path d="M2 28.5h28" />
          <path d="M5.5 12h21l-2.75 16.5H8.25z" />
          <path d="M12 12V9a4 4 0 0 1 8 0v3" opacity="0.5" />
        </>
      )}
    </svg>
  )
}
