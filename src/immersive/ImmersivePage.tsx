import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, Environment, useGLTF } from '@react-three/drei'
import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { Color, Euler, MathUtils, Vector3 } from 'three'
import type {
  AmbientLight,
  DirectionalLight,
  Group,
  PerspectiveCamera,
  SpotLight,
} from 'three'
import { CameraModel } from './CameraModel'
import type { SurfaceSettings } from './CameraModel'
import type { LensSplit } from './splitLensBarrel'
import { ProgressRail } from './ProgressRail'
import { SectionCopy } from './SectionCopy'
import { useActiveSection } from './useActiveSection'
import './immersive.css'

/* ==========================================================================
 * ██  CONFIG BLOCK  ████████████████████████████████████████████████████████
 *
 * Everything tunable lives between here and END CONFIG.
 *
 *   1. Model transform   — fix the generator's axis/scale guesses here
 *   2. Materials         — applied on load via a traverse
 *   3. Lighting          — base intensities; SCENES multiplies them
 *   4. Sunrise reveal    — the once-on-mount arc from behind and below
 *   5. Motion + framing  — damping, fov, which half the model sits in
 *   6. SCENES            — one entry per <section>, in scroll order
 * ========================================================================== */

type Vec3 = readonly [number, number, number]

/* --- 1. MODEL TRANSFORM ---------------------------------------------------
 * Measured from the .glb: Y-up, sitting on y=0, spanning x ±0.4896,
 * y 0→0.6051, z ±0.2874, lens pointing down +Z — which is already the side a
 * default three.js camera looks from. So the rotation offset is identity and
 * only the scale and the recentring need doing. If the model ever arrives
 * Z-up or facing away, MODEL_ROTATION_OFFSET is the single lever. */

/** Path under /public. The generator named the file `camera-3d.glb`. */
const MODEL_URL = '/camera-3d.glb'

/** Radians, XYZ, applied before the scale. */
const MODEL_ROTATION_OFFSET: Vec3 = [0, 0, 0]

/** Puts the body at ~1.47 world units wide. Every cameraPos below is framed
 *  against this number — change it and the whole page reframes together. */
const MODEL_SCALE = 1.5

/** Model-space shift that lands the bounding-box centre on the origin, so the
 *  camera orbits the body rather than its feet. */
const MODEL_ORIGIN_OFFSET: Vec3 = [0, -0.3025, 0]

/* --- 1b. LENS BARREL ------------------------------------------------------
 * The .glb is a single fused mesh with no lens sub-object, so the barrel is
 * carved out at load by a cylinder test (see splitLensBarrel.ts). Measured
 * from the geometry: below z=0.12 the mesh reaches 0.51 from the axis, at or
 * past it nothing exceeds 0.222. All figures are model units, pre-scale. */
const LENS_SPLIT: LensSplit = {
  axis: [0.0521, 0.2822],
  cutZ: 0.12,
  cutRadius: 0.23,
}

/** Where the lens sits once scaled, used as the aim point for the close-up.
 *  Derived so it tracks MODEL_SCALE and the axis rather than drifting. */
const LENS_CENTRE: Vec3 = [
  LENS_SPLIT.axis[0] * MODEL_SCALE,
  (LENS_SPLIT.axis[1] + MODEL_ORIGIN_OFFSET[1]) * MODEL_SCALE,
  0.25 * MODEL_SCALE,
]

/* --- 2. MATERIALS ---------------------------------------------------------
 * The bake ships a packed roughness/metalness map with a correct metal mask
 * (61% of texels), but its roughness is far too low on both surface classes —
 * 0.46 on the metal, 0.23 on the leatherette — which is exactly why the
 * untouched model reads as glossy plastic. The mask is trusted (metalness 1,
 * so the plates behave as real aluminium rather than half-metal), and the two
 * classes are re-roughened independently in the shader.
 *
 * The `BAKED_*` pair are measured means of that texture's channels; the
 * `MATERIAL_*` pair are the targets. Raise METAL toward 0.6 for a more blasted
 * finish, drop it toward 0.25 for polished chrome. */
const BAKED_METAL_ROUGHNESS = 0.458
const BAKED_LEATHER_ROUGHNESS = 0.234
const MATERIAL_METAL_ROUGHNESS = 0.56
const MATERIAL_LEATHER_ROUGHNESS = 0.85
const MATERIAL_METALNESS = 1
const MATERIAL_ENV_INTENSITY = 0.9

/* The mask is generous: a fifth of the surface is flagged metal while its
 * basecolor sits under 0.35 linear luminance — the darker trim and the seams
 * either side of the covering. Left fully metallic those areas reflect the
 * studio HDR and the whole body drifts silver. Fading metalness out across
 * this luminance window keeps the plates and barrel as aluminium and lets the
 * dark covering fall back to a dielectric. Set CEIL below FLOOR to disable. */
const MATERIAL_METAL_LUMINANCE_FLOOR = 0.16
const MATERIAL_METAL_LUMINANCE_CEIL = 0.36

/** The reference body is champagne titanium, not chrome, but the bake came out
 *  neutral. Multiplied into the basecolor on metal only, so it tints the
 *  plates and barrel and leaves the black covering alone. */
const MATERIAL_METAL_TINT = '#E4D8C0'

/** Deepens the covering toward the reference's black leatherette. 1 keeps the
 *  bake as-is; lower is darker. Applied to dielectrics only, so the plates and
 *  barrel keep their brightness. */
const MATERIAL_LEATHER_ALBEDO = 0.45

const SURFACE: SurfaceSettings = {
  metalness: MATERIAL_METALNESS,
  envMapIntensity: MATERIAL_ENV_INTENSITY,
  bakedMetalRoughness: BAKED_METAL_ROUGHNESS,
  bakedLeatherRoughness: BAKED_LEATHER_ROUGHNESS,
  metalRoughness: MATERIAL_METAL_ROUGHNESS,
  leatherRoughness: MATERIAL_LEATHER_ROUGHNESS,
  metalLuminanceFloor: MATERIAL_METAL_LUMINANCE_FLOOR,
  metalLuminanceCeil: MATERIAL_METAL_LUMINANCE_CEIL,
  metalTint: MATERIAL_METAL_TINT,
  leatherAlbedo: MATERIAL_LEATHER_ALBEDO,
}

/* --- 3. LIGHTING ----------------------------------------------------------
 * Soft-studio bias: the environment does most of the work and the key is only
 * there for shape, which is what keeps the model reading the same from every
 * angle in the scroll. Each scene's `lightIntensity` scales all of it at once. */

/** drei's `preset="studio"` HDR (studio_small_03_1k), vendored into /public so
 *  a screen recording never waits on raw.githack.com. Set to null to fall back
 *  to `<Environment preset="studio" />` and fetch it from the drei CDN. */
const ENV_FILES: string | null = '/hdr/studio_small_03_1k.hdr'
/** Yaw of the environment, in degrees. The studio HDR's key softbox sits where
 *  a flat, upward-facing top plate mirrors it straight back down the lens on
 *  the high-angle scene, clipping it to white. Turning the environment moves
 *  the softbox out of that mirror direction without touching any other scene's
 *  exposure. */
const ENV_ROTATION_Y = 60
const ENV_INTENSITY = 0.58

/** The key light orbits the model, so it is described in degrees rather than
 *  as a point: azimuth 0 is dead in front of the lens, elevation 0 is level. */
const KEY_LIGHT_RADIUS = 4.7
const KEY_LIGHT_AZIMUTH = 37
const KEY_LIGHT_ELEVATION = 39
const KEY_LIGHT_INTENSITY = 0.85
const KEY_LIGHT_ANGLE = 0.8
const KEY_LIGHT_PENUMBRA = 0.9
const KEY_LIGHT_COLOR = '#FFFFFF'

const FILL_LIGHT_INTENSITY = 0.24
const FILL_LIGHT_POSITION: Vec3 = [-3.6, 0.4, 2.4]

const RIM_LIGHT_INTENSITY = 0.55
const RIM_LIGHT_POSITION: Vec3 = [-2.6, 1.8, -3.4]
const RIM_LIGHT_COLOR = '#FFD9A8'

const AMBIENT_INTENSITY = 0.1
const TONE_MAPPING_EXPOSURE = 1.05

const SHADOW_OPACITY = 0.42
const SHADOW_BLUR = 2.6
const SHADOW_SCALE = 6
const SHADOW_FAR = 2.6
const SHADOW_RESOLUTION = 512
/** Just under the model's feet, wherever MODEL_SCALE puts them. */
const SHADOW_Y = MODEL_ORIGIN_OFFSET[1] * MODEL_SCALE - 0.02

/* --- 4. SUNRISE REVEAL ----------------------------------------------------
 * Runs once, on mount. The key starts well below the horizon and behind the
 * body, then climbs and swings round to its resting position — elevation on a
 * fast ease so the top edges catch a rim almost immediately, azimuth on a slow
 * one so the swing to the front arrives last. Everything else (fill, rim,
 * ambient, environment) is held near zero until the sun is properly up, which
 * is what keeps the first second reading as a silhouette rather than a
 * dim photograph. */
const REVEAL_DURATION = 4.2
/** Behind the body (180° = directly behind the lens) and below the floor. */
const REVEAL_START_AZIMUTH = 196
const REVEAL_START_ELEVATION = -42
/** Sunrise colour. Lerps to KEY_LIGHT_COLOR as the light climbs. */
const REVEAL_LIGHT_COLOR = '#FF8A3D'
/** Extra key intensity while the sun is low, decaying to nothing by the end.
 *  Buys the sunrise its drama without over-lighting the settled scenes. */
const REVEAL_KEY_BOOST = 1.6
/** Fraction of the reveal that passes before the ambient bed comes up at all. */
const REVEAL_BED_DELAY = 0.46
/** Floor under the bed, so frame one is near-black rather than pure black. */
const REVEAL_BED_FLOOR = 0.02
/** Pause after the light lands before the hero type fades in, in ms. */
const REVEAL_COPY_DELAY = 250

/* --- 5. MOTION + FRAMING -------------------------------------------------- */

/** Per-frame lerp factor at 60fps, delta-corrected so it holds at any rate. */
const DAMPING = 0.05
const CAMERA_FOV = 32
/** How far off-centre a half-framed model sits, as a fraction of the visible
 *  half-width at the aim point's distance. 0.46 lands it in its own half. */
const FRAME_OFFSET = 0.46
/** Radians per second of continuous Y rotation on the final CTA section. */
const CTA_SPIN_SPEED = 0.16
/** Milliseconds the 468 counts up over, once its section becomes active. */
const COUNT_UP_DURATION = 1400

/* --- 6. SCENES ------------------------------------------------------------
 * One entry per <section>, in scroll order. `cameraPos` and `lookAt` are world
 * space; `modelRotation` is radians on the model pivot; `frame` picks which
 * half of the viewport the model is pushed into (the copy takes the other).
 *
 * Only the hero is dark. Everything from the first feature on is daylight —
 * the sunrise is a hero event, not a page-long gradient. */

export type Scene = {
  readonly id: string
  readonly kind: 'hero' | 'feature' | 'cta'
  /** Short label, used for the progress rail's accessible name. */
  readonly name: string
  readonly cameraPos: Vec3
  readonly modelRotation: Vec3
  readonly lookAt: Vec3
  readonly bgColor: string
  readonly lightIntensity: number
  readonly headline: string
  readonly body: string
  readonly frame: 'left' | 'right' | 'center'
  /** Radians the barrel is turned to on its own axis. Monotonic down the page
   *  so it never rewinds — it turns once, arriving at the lens section. */
  readonly lensRotation: number
  readonly icon: 'dial' | 'aperture' | 'screen' | 'weight' | null
  /** When set, the headline's leading number counts up on entry. */
  readonly counter: { readonly to: number; readonly suffix: string } | null
  readonly textColor: string
  readonly mutedColor: string
  readonly accentColor: string
}

/** The one accent, identical to the classic page. */
const CHAMPAGNE = '#B8A88A'
/** Same hue, darkened to 4.7:1 so it stays legible as small text on daylight. */
const BRONZE = '#6C5D41'

const INK = '#1A1A1A'
const INK_MUTED = '#5E5E5E'
const OFF_WHITE = '#F4F2ED'

/** The oversized wordmark that sits *behind* the model on the hero. */
const HERO_WORD = 'Obscura One'
const HERO_WORD_COLOR = 'rgba(244, 242, 237, 0.34)'
/** The warm crest that travels up the letterforms as the sun clears. Tied to
 *  REVEAL_LIGHT_COLOR by eye — it is the same light hitting the type. */
const HERO_WORD_CREST_COLOR = 'rgba(255, 231, 201, 0.74)'
/** Lifts the wordmark off dead centre so the body covers its lower half and
 *  the cap heights still clear the top of the camera. Negative is up. */
const HERO_WORD_OFFSET = '-0.30em'

const SCENES: readonly Scene[] = [
  {
    id: 'reveal',
    kind: 'hero',
    name: 'Reveal',
    cameraPos: [0, 0.60, 4.41],
    modelRotation: [0, 0, 0],
    lookAt: [0, 0.14, 0],
    bgColor: '#0A0A0A',
    lightIntensity: 1,
    headline: 'Obscura One',
    body: "Everything you need. Nothing you don't.",
    frame: 'center',
    lensRotation: 0,
    icon: null,
    counter: null,
    textColor: OFF_WHITE,
    mutedColor: 'rgba(244, 242, 237, 0.62)',
    accentColor: CHAMPAGNE,
  },
  {
    id: 'top-plate',
    kind: 'feature',
    name: 'Top plate',
    cameraPos: [0.98, 3.29, 2.75],
    modelRotation: [0, -0.35, 0],
    lookAt: [-0.075, 0.18, -0.06],
    bgColor: '#E5E1D9',
    lightIntensity: 1.1,
    headline: 'Controls you can count',
    body: 'Shutter speed on the left, exposure compensation on the right, both knurled and detented so you can set them without looking down. There is no mode dial, because there are no modes to leave.',
    frame: 'left',
    lensRotation: 0,
    icon: 'dial',
    counter: null,
    textColor: INK,
    mutedColor: INK_MUTED,
    accentColor: BRONZE,
  },
  {
    id: 'lens',
    kind: 'feature',
    name: 'The lens',
    cameraPos: [1.73, 0.09, 0.93],
    modelRotation: [0, 0, 0],
    lookAt: LENS_CENTRE,
    bgColor: '#E9E5DE',
    lightIntensity: 0.92,
    headline: 'One focal length',
    body: 'A fixed 35mm f/2, nine elements in seven groups, with focus and aperture rings marked in full stops and damped to turn with two fingers. Nothing zooms, so the only question left is where to stand.',
    frame: 'right',
    lensRotation: 2.6,
    icon: 'aperture',
    counter: null,
    textColor: INK,
    mutedColor: INK_MUTED,
    accentColor: BRONZE,
  },
  {
    id: 'rear-screen',
    kind: 'feature',
    name: 'Rear screen',
    cameraPos: [0.99, 1.04, 4.51],
    modelRotation: [0, 3.0, 0],
    lookAt: [0, 0.015, -0.19],
    bgColor: '#EFEDE8',
    lightIntensity: 1.05,
    headline: 'A screen that waits',
    body: 'Three inches, fixed, bright enough for open shade, and deliberately not a touchscreen. It shows six things and hides the rest, so reviewing a frame takes one button and one glance.',
    frame: 'left',
    lensRotation: 2.6,
    icon: 'screen',
    counter: null,
    textColor: INK,
    mutedColor: INK_MUTED,
    accentColor: BRONZE,
  },
  {
    id: 'in-the-hand',
    kind: 'feature',
    name: 'In the hand',
    cameraPos: [-1.56, -0.30, 4.05],
    modelRotation: [0, 5.22, 0],
    lookAt: [0, 0, 0],
    bgColor: '#F1EFEB',
    lightIntensity: 1.12,
    headline: '468 grams, all of it body',
    body: 'Machined from a single billet of 6061 aluminium, bead-blasted and anodised, with no seams to catch and nothing that flexes. It balances just behind the lens mount and stays where you put it.',
    frame: 'right',
    lensRotation: 2.6,
    icon: 'weight',
    counter: { to: 468, suffix: ' grams, all of it body' },
    textColor: INK,
    mutedColor: INK_MUTED,
    accentColor: BRONZE,
  },
  {
    id: 'reserve',
    kind: 'cta',
    name: 'Reserve',
    cameraPos: [0, -0.12, 4.29],
    modelRotation: [0, 5.73, 0],
    lookAt: [0, -0.42, 0],
    bgColor: '#F1EFEB',
    lightIntensity: 1.15,
    headline: 'Six hundred bodies in the first run.',
    body: '',
    frame: 'center',
    lensRotation: 2.6,
    icon: null,
    counter: null,
    textColor: INK,
    mutedColor: INK_MUTED,
    accentColor: BRONZE,
  },
]

/* ██  END CONFIG  █████████████████████████████████████████████████████████ */

useGLTF.preload(MODEL_URL)

/** Indices of the four feature sections, for the progress rail. */
const FEATURE_INDICES = SCENES.reduce<number[]>(
  (acc, scene, i) => (scene.kind === 'feature' ? [...acc, i] : acc),
  [],
)

/* Scratch objects. One <Rig> exists at a time and each is only touched inside
 * a single synchronous frame callback, so sharing them keeps the loop
 * allocation-free. */
const UP = new Vector3(0, 1, 0)
const _dir = new Vector3()
const _right = new Vector3()
const _aim = new Vector3()
const _vec = new Vector3()
const _color = new Color()
const _warm = new Color(REVEAL_LIGHT_COLOR)
const _cool = new Color(KEY_LIGHT_COLOR)

const TAU = Math.PI * 2
const ENV_EULER = new Euler(0, MathUtils.degToRad(ENV_ROTATION_Y), 0)

const easeOutCubic = (x: number) => 1 - (1 - x) ** 3
const easeInOutCubic = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2)
const smoothstep = (x: number) => x * x * (3 - 2 * x)

/** Point on a sphere around the origin. Azimuth 0 faces the lens, +90 is the
 *  model's right; elevation 0 is level with the body's centre. */
function orbitPoint(target: Vector3, azimuthDeg: number, elevationDeg: number, radius: number) {
  const az = MathUtils.degToRad(azimuthDeg)
  const el = MathUtils.degToRad(elevationDeg)
  return target.set(
    radius * Math.sin(az) * Math.cos(el),
    radius * Math.sin(el),
    radius * Math.cos(az) * Math.cos(el),
  )
}

/** +1 puts the model in the right half, -1 the left, 0 dead centre. */
const frameSign = (frame: Scene['frame']) => (frame === 'right' ? 1 : frame === 'left' ? -1 : 0)

/** Lerps along the shorter arc, so a 350° target moves -10° rather than +350°. */
function dampAngle(current: number, target: number, t: number) {
  let delta = (target - current) % TAU
  if (delta > Math.PI) delta -= TAU
  if (delta < -Math.PI) delta += TAU
  return current + delta * t
}

type RigProps = {
  activeIndex: number
  onReady: () => void
  /** The page root. Two values are written onto it as custom properties every
   *  frame rather than through React state, because both change continuously:
   *  `--imm-bg` is the page background, and `--imm-reveal` is the sunrise's
   *  progress, which is what lets the DOM wordmark light in step with it. */
  rootRef: React.RefObject<HTMLDivElement | null>
}

/**
 * The whole scene, and the only place anything is animated. Nothing here reads
 * scroll position: it only ever eases toward SCENES[activeIndex].
 */
function Rig({ activeIndex, onReady, rootRef }: RigProps) {
  const camera = useThree((state) => state.camera as PerspectiveCamera)
  const scene = useThree((state) => state.scene)
  const gl = useThree((state) => state.gl)

  const modelRef = useRef<Group>(null)
  const lensRef = useRef<Group>(null)
  const keyRef = useRef<SpotLight>(null)
  const fillRef = useRef<DirectionalLight>(null)
  const rimRef = useRef<DirectionalLight>(null)
  const ambientRef = useRef<AmbientLight>(null)

  /* Live values, eased toward the active scene every frame. */
  const bg = useRef(new Color(SCENES[0].bgColor))
  const look = useRef(new Vector3(...SCENES[0].lookAt))
  const intensity = useRef(SCENES[0].lightIntensity)
  const framing = useRef(frameSign(SCENES[0].frame))
  const spin = useRef(0)
  const revealStart = useRef(-1)
  /* Last values pushed to the DOM, so a settled page stops repainting. */
  const bgWritten = useRef('')
  const revealWritten = useRef(-1)

  useEffect(() => {
    gl.toneMappingExposure = TONE_MAPPING_EXPOSURE
    onReady()
  }, [gl, onReady])

  useFrame((state, delta) => {
    const target = SCENES[Math.min(activeIndex, SCENES.length - 1)]

    /* Frame-rate independent form of `value += (target - value) * DAMPING`,
     * calibrated to behave exactly as written at 60fps. The clamp stops a
     * backgrounded tab from teleporting everything on its first frame back. */
    const step = Math.min(delta, 0.1)
    const t = 1 - (1 - DAMPING) ** (step * 60)

    /* -- the once-only sunrise -- */
    if (revealStart.current < 0) revealStart.current = state.clock.elapsedTime
    const p = MathUtils.clamp(
      (state.clock.elapsedTime - revealStart.current) / REVEAL_DURATION,
      0,
      1,
    )
    /* Elevation on a fast ease and azimuth on a slow one: the sun clears the
     * horizon behind the body long before it swings round to the front. */
    const riseT = easeOutCubic(p)
    const swingT = easeInOutCubic(p)
    const keyRamp = easeOutCubic(p)
    const bedRamp =
      REVEAL_BED_FLOOR +
      (1 - REVEAL_BED_FLOOR) *
        smoothstep(MathUtils.clamp((p - REVEAL_BED_DELAY) / (1 - REVEAL_BED_DELAY), 0, 1))

    /* -- camera -- */
    camera.position.lerp(_vec.set(...target.cameraPos), t)
    look.current.lerp(_vec.set(...target.lookAt), t)
    framing.current += (frameSign(target.frame) - framing.current) * t

    /* Push the aim point sideways along the camera's own right vector, so the
     * model lands in one half of the viewport wherever we orbited to. */
    _dir.copy(look.current).sub(camera.position)
    const distance = _dir.length()
    _aim.copy(look.current)
    _right.copy(_dir).normalize().cross(UP)
    if (_right.lengthSq() > 1e-6) {
      const halfWidth = Math.tan(MathUtils.degToRad(CAMERA_FOV) / 2) * distance * camera.aspect
      _aim.addScaledVector(_right.normalize(), -framing.current * halfWidth * FRAME_OFFSET)
    }
    camera.lookAt(_aim)

    /* -- model -- */
    if (modelRef.current) {
      const isCta = target.kind === 'cta'
      spin.current = isCta ? (spin.current + delta * CTA_SPIN_SPEED) % TAU : 0
      const rot = modelRef.current.rotation
      rot.x = dampAngle(rot.x, target.modelRotation[0], t)
      rot.y = dampAngle(rot.y, target.modelRotation[1] + spin.current, t)
      rot.z = dampAngle(rot.z, target.modelRotation[2], t)
    }

    /* The barrel turns on its own axis, carved out of the same mesh at load. */
    if (lensRef.current) {
      lensRef.current.rotation.z = dampAngle(lensRef.current.rotation.z, target.lensRotation, t)
    }

    /* -- background --
     * Painted onto the DOM plate under the canvas rather than into
     * scene.background, so the hero wordmark can sit between the two and be
     * genuinely occluded by the model. */
    bg.current.lerp(_color.set(target.bgColor), t)
    const root = rootRef.current
    if (root) {
      const hex = `#${bg.current.getHexString()}`
      if (hex !== bgWritten.current) {
        root.style.setProperty('--imm-bg', hex)
        bgWritten.current = hex
      }
      if (revealWritten.current < 1) {
        root.style.setProperty('--imm-reveal', p.toFixed(4))
        revealWritten.current = p
      }
    }

    /* -- lights -- */
    intensity.current += (target.lightIntensity - intensity.current) * t
    const lit = intensity.current

    if (keyRef.current) {
      orbitPoint(
        keyRef.current.position,
        MathUtils.lerp(REVEAL_START_AZIMUTH, KEY_LIGHT_AZIMUTH, swingT),
        MathUtils.lerp(REVEAL_START_ELEVATION, KEY_LIGHT_ELEVATION, riseT),
        KEY_LIGHT_RADIUS,
      )
      keyRef.current.intensity =
        KEY_LIGHT_INTENSITY * lit * keyRamp * (1 + REVEAL_KEY_BOOST * (1 - p))
      keyRef.current.color.copy(_warm).lerp(_cool, smoothstep(p))
    }
    if (fillRef.current) fillRef.current.intensity = FILL_LIGHT_INTENSITY * lit * bedRamp
    if (rimRef.current) rimRef.current.intensity = RIM_LIGHT_INTENSITY * lit * bedRamp
    if (ambientRef.current) ambientRef.current.intensity = AMBIENT_INTENSITY * lit * bedRamp
    scene.environmentIntensity = ENV_INTENSITY * lit * bedRamp
  })

  return (
    <>
      <Suspense fallback={null}>
        {ENV_FILES ? (
          <Environment files={ENV_FILES} environmentRotation={ENV_EULER} />
        ) : (
          <Environment preset="studio" environmentRotation={ENV_EULER} />
        )}
      </Suspense>

      <ambientLight ref={ambientRef} intensity={0} />
      {/* decay 0 keeps the key's brightness independent of where on its arc it
          is, so the reveal ramp is the only thing changing exposure. */}
      <spotLight
        ref={keyRef}
        angle={KEY_LIGHT_ANGLE}
        penumbra={KEY_LIGHT_PENUMBRA}
        decay={0}
        intensity={0}
      />
      <directionalLight ref={fillRef} position={FILL_LIGHT_POSITION} intensity={0} />
      <directionalLight
        ref={rimRef}
        position={RIM_LIGHT_POSITION}
        color={RIM_LIGHT_COLOR}
        intensity={0}
      />

      <group ref={modelRef}>
        <CameraModel
          url={MODEL_URL}
          rotationOffset={MODEL_ROTATION_OFFSET}
          scale={MODEL_SCALE}
          originOffset={MODEL_ORIGIN_OFFSET}
          surface={SURFACE}
          lensSplit={LENS_SPLIT}
          lensRef={lensRef}
        />
      </group>

      <ContactShadows
        position={[0, SHADOW_Y, 0]}
        opacity={SHADOW_OPACITY}
        blur={SHADOW_BLUR}
        scale={SHADOW_SCALE}
        far={SHADOW_FAR}
        resolution={SHADOW_RESOLUTION}
      />
    </>
  )
}

export default function ImmersivePage() {
  const scrollRef = useRef<HTMLDivElement>(null)
  const sectionsRef = useRef<(HTMLElement | null)[]>([])
  const rootRef = useRef<HTMLDivElement>(null)
  const activeIndex = useActiveSection(scrollRef, sectionsRef, SCENES.length)

  /* `ready` flips when the model and its textures resolve out of Suspense;
   * `revealed` when the sun has finished climbing. */
  const [ready, setReady] = useState(false)
  const [revealed, setRevealed] = useState(false)
  const onReady = useCallback(() => setReady(true), [])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
  }, [])

  useEffect(() => {
    if (!ready) return
    const id = setTimeout(() => setRevealed(true), REVEAL_DURATION * 1000 + REVEAL_COPY_DELAY)
    return () => clearTimeout(id)
  }, [ready])

  const goToSection = useCallback((index: number) => {
    sectionsRef.current[index]?.scrollIntoView({ behavior: 'smooth' })
  }, [])

  const active = SCENES[Math.min(activeIndex, SCENES.length - 1)]

  return (
    <div
      className="imm-root"
      ref={rootRef}
      style={{ '--imm-bg': SCENES[0].bgColor } as CSSProperties}
    >
      {/* Layer 0 — the page's background colour, lerped in useFrame. */}
      <div className="imm-backdrop" />

      {/* Layer 1 — the wordmark. Under the canvas, so the model occludes it.
          Its own reveal is a gradient wipe driven by `--imm-reveal`, the same
          value the sunrise runs on, so the type lights as the body does. */}
      <div className="imm-hero-word" data-shown={ready && activeIndex === 0} aria-hidden="true">
        <span
          style={
            {
              '--imm-word-rest': HERO_WORD_COLOR,
              '--imm-word-crest': HERO_WORD_CREST_COLOR,
              '--imm-word-offset': HERO_WORD_OFFSET,
            } as CSSProperties
          }
        >
          {HERO_WORD}
        </span>
      </div>

      {/* Layer 2 — one canvas, mounted once, transparent and deaf to the mouse. */}
      <div className="imm-canvas">
        <Canvas
          dpr={[1, 2]}
          frameloop="always"
          gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
          camera={{
            fov: CAMERA_FOV,
            near: 0.1,
            far: 100,
            position: [...SCENES[0].cameraPos],
          }}
        >
          <Suspense fallback={null}>
            <Rig activeIndex={activeIndex} onReady={onReady} rootRef={rootRef} />
          </Suspense>
        </Canvas>
      </div>

      {/* Loading state: a flat dark plate that fades off once the model lands. */}
      <div
        className="imm-veil"
        style={{ background: SCENES[0].bgColor, opacity: ready ? 0 : 1 }}
        aria-hidden="true"
      />

      <header className="imm-header">
        <div className="imm-gutter imm-header-inner" style={{ color: active.textColor }}>
          <span className="imm-wordmark">Obscura</span>
          <a className="imm-header-link" href="/classic">
            Classic
          </a>
        </div>
      </header>

      <ProgressRail
        scenes={SCENES}
        indices={FEATURE_INDICES}
        activeIndex={activeIndex}
        color={active.textColor}
        accent={active.accentColor}
        shown={ready && active.kind === 'feature'}
        onSelect={goToSection}
      />

      <div className="imm-scroll" ref={scrollRef}>
        {SCENES.map((scene, i) => (
          <section
            key={scene.id}
            id={scene.id}
            className="imm-section"
            data-scene-index={i}
            ref={(el) => {
              sectionsRef.current[i] = el
            }}
          >
            <SectionCopy
              scene={scene}
              countDuration={COUNT_UP_DURATION}
              shown={ready && activeIndex === i && (scene.kind !== 'hero' || revealed)}
            />
          </section>
        ))}
      </div>
    </div>
  )
}
