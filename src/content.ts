export type Feature = {
  readonly image: string
  readonly alt: string
  readonly heading: string
  readonly body: string
}

export const FEATURES: readonly Feature[] = [
  {
    image: '/top-plate.png',
    alt: 'Top-down view of the Obscura One, showing its twin knurled dials, shutter release and hot shoe.',
    heading: 'Controls you can feel',
    body: "Twin knurled dials fall under thumb and forefinger — shutter speed on the left, exposure compensation on the right — each with a detent you can count without looking down. A dedicated shutter release and a standard hot shoe finish the plate; there is no mode dial, and nothing to dive into.",
  },
  {
    image: '/rear-screen.png',
    alt: "Rear view of the Obscura One, showing its 3-inch fixed LCD and thumb controls.",
    heading: 'A screen that stays out of the way',
    body: "The 3.0-inch fixed LCD is bright enough for open shade and deliberately not a touchscreen, so nothing changes because your thumb brushed it. The interface shows six things and hides the rest — reviewing a frame takes one button and one glance.",
  },
  {
    image: '/hero-three-quarter.png',
    alt: 'Three-quarter front view of the Obscura One with its fixed 35mm prime lens.',
    heading: 'One lens. One decision.',
    body: "A fixed 35mm f/2 prime, with manual focus and aperture rings marked in full stops and damped to turn with two fingers. One focal length means the only question left is where to stand.",
  },
]

export type Spec = {
  readonly label: string
  readonly value: string
}

export const SPECS: readonly Spec[] = [
  { label: 'Sensor', value: '40.2MP full-frame BSI CMOS, no low-pass filter' },
  { label: 'Lens', value: 'Fixed 35mm f/2 aspherical, nine elements in seven groups' },
  { label: 'ISO', value: '64–25,600, extendable to 102,400' },
  { label: 'Shutter', value: 'Mechanical leaf, 60s to 1/4000, flash sync at every speed' },
  { label: 'Screen', value: '3.0-inch 1.84M-dot fixed LCD, non-touch' },
  { label: 'Storage', value: 'Single UHS-II SD slot' },
  { label: 'Battery', value: 'NP-240 lithium-ion, 410 frames per charge (CIPA)' },
  { label: 'Weight', value: '468g with battery and card' },
  { label: 'Body', value: 'Single-billet 6061 aluminium, bead-blasted and anodised' },
  { label: 'Connectivity', value: 'USB-C 3.2, 2.5mm remote release, Wi-Fi 6' },
]

export const NAV_LINKS = [
  { label: 'Design', href: '#design' },
  { label: 'Specs', href: '#specs' },
  { label: 'Pre-order', href: '#preorder' },
] as const

export const FOOTER_LINKS = [
  { label: 'Press kit', href: '#preorder' },
  { label: 'Stockists', href: '#preorder' },
  { label: 'Support', href: '#preorder' },
] as const

/** Shared horizontal gutter. Kept here so every section lines up on the same grid. */
export const CONTAINER = 'mx-auto w-full max-w-[82rem] px-6 md:px-10 lg:px-16'
