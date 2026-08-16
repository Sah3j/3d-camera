import { useGLTF } from '@react-three/drei'
import { useMemo } from 'react'
import type { RefObject } from 'react'
import { Color } from 'three'
import type { Group, Mesh, MeshStandardMaterial, Object3D } from 'three'
import { splitLensBarrel } from './splitLensBarrel'
import type { LensSplit } from './splitLensBarrel'

type Vec3 = readonly [number, number, number]

/**
 * How the bake's packed roughness/metalness map is reinterpreted.
 *
 * The reference photograph the model was generated from is a black pebbled
 * leatherette body with champagne-titanium plates, dials and lens barrel. The
 * .glb ships a usable metal mask, but three things pull it away from that:
 * its roughness is far too low on both surface classes (0.46 on the metal,
 * 0.23 on the covering, which is what reads as shiny plastic); a fifth of the
 * surface is flagged metal while its basecolor is nearly black, so the dark
 * covering drifts silver; and the metal bakes out neutral rather than warm.
 *
 * All three are corrected in the shader — the `baked` figures are measured
 * means of the texture's channels, the rest are targets.
 */
export type SurfaceSettings = {
  readonly metalness: number
  readonly envMapIntensity: number
  readonly bakedMetalRoughness: number
  readonly bakedLeatherRoughness: number
  readonly metalRoughness: number
  readonly leatherRoughness: number
  /** Linear-luminance window over which metalness fades in. */
  readonly metalLuminanceFloor: number
  readonly metalLuminanceCeil: number
  /** Multiplied into the basecolor on metal only, warming it to champagne. */
  readonly metalTint: string
  /** Scales the basecolor on everything that is *not* metal. The bake gives the
   *  covering an albedo of 0.075 linear where the reference leatherette is
   *  nearer black, so under a full studio it lifts to grey. */
  readonly leatherAlbedo: number
}

type CameraModelProps = {
  url: string
  /** Radians, applied before the scale. Fixes the generator's axis guess. */
  rotationOffset: Vec3
  scale: number
  /** Model-space shift that lands the bounding-box centre on the origin. */
  originOffset: Vec3
  surface: SurfaceSettings
  lensSplit: LensSplit
  /** Rotated on Z by the rig, turning the barrel about its own axis. */
  lensRef: RefObject<Group | null>
}

const isMesh = (object: Object3D): object is Mesh => (object as Mesh).isMesh === true

const isStandardMaterial = (material: unknown): material is MeshStandardMaterial =>
  (material as MeshStandardMaterial | undefined)?.isMeshStandardMaterial === true

/* onBeforeCompile hands over the shader *before* three expands its #includes,
 * so these are the directives to swap — not the chunk bodies, which do not
 * exist yet at that point. Each replacement restates its chunk verbatim with
 * the extra work folded in, so it stays pinned to the chunk's uniform and
 * varying names rather than to its exact formatting. */
const ROUGHNESS_INCLUDE = '#include <roughnessmap_fragment>'
const METALNESS_INCLUDE = '#include <metalnessmap_fragment>'

/**
 * The camera body, wrapped so its own transform never has to be reasoned about
 * elsewhere: the parent group can be rotated freely and it turns about its own
 * centre. The lens barrel is carved out of the same mesh at load and hung on
 * its own pivot, so it can rotate independently of the body.
 */
export function CameraModel({
  url,
  rotationOffset,
  scale,
  originOffset,
  surface,
  lensSplit,
  lensRef,
}: CameraModelProps) {
  const { scene } = useGLTF(url)

  const parts = useMemo(() => {
    let source: Mesh | null = null
    scene.traverse((object) => {
      if (!source && isMesh(object)) source = object
    })
    if (!source) return null

    const mesh = source as Mesh
    const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material
    if (isStandardMaterial(material)) applySurface(material, surface)

    return { material, split: splitLensBarrel(mesh, lensSplit) }
  }, [scene, surface, lensSplit])

  if (!parts) return null

  const { material, split } = parts

  return (
    <group rotation={[rotationOffset[0], rotationOffset[1], rotationOffset[2]]} scale={scale}>
      <group position={[originOffset[0], originOffset[1], originOffset[2]]}>
        {split ? (
          <>
            <mesh geometry={split.body} material={material} />
            {/* Pivot sits on the lens axis; the barrel is offset back onto it,
                so `lensRef` only ever needs a Z rotation. */}
            <group position={[lensSplit.axis[0], lensSplit.axis[1], 0]}>
              <group ref={lensRef}>
                <mesh
                  geometry={split.lens}
                  material={material}
                  position={[-lensSplit.axis[0], -lensSplit.axis[1], 0]}
                />
              </group>
            </group>
          </>
        ) : (
          <primitive object={scene} />
        )}
      </group>
    </group>
  )
}

/**
 * Rewrites the packed map in the shader rather than on the CPU. One texture
 * feeds both channels, so the metal mask in `.b` can pick which roughness gain
 * `.g` is scaled by; and because `map_fragment` runs first, the basecolor is in
 * scope to gate that same mask by luminance and to warm what survives it.
 *
 * Every value is baked in as a literal — none of them animate, so no uniform is
 * needed and the program stays cacheable.
 */
function applySurface(material: MeshStandardMaterial, surface: SurfaceSettings) {
  material.metalness = surface.metalness
  material.roughness = 1
  material.envMapIntensity = surface.envMapIntensity

  const metalGain = (surface.metalRoughness / surface.bakedMetalRoughness).toFixed(4)
  const leatherGain = (surface.leatherRoughness / surface.bakedLeatherRoughness).toFixed(4)

  const floor = surface.metalLuminanceFloor
  const ceil = surface.metalLuminanceCeil
  const gated = ceil > floor
  const metalExpr = gated
    ? `texelMetalness.b * smoothstep( ${floor.toFixed(4)}, ${ceil.toFixed(4)}, obscuraLuminance )`
    : 'texelMetalness.b'

  /* Color converts sRGB to the linear working space on construction, which is
   * the space diffuseColor is already in. */
  const tint = new Color(surface.metalTint)
  const tintGlsl = `vec3( ${tint.r.toFixed(4)}, ${tint.g.toFixed(4)}, ${tint.b.toFixed(4)} )`

  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        ROUGHNESS_INCLUDE,
        [
          'float roughnessFactor = roughness;',
          '#ifdef USE_ROUGHNESSMAP',
          '\tvec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );',
          `\troughnessFactor *= clamp( texelRoughness.g * mix( ${leatherGain}, ${metalGain}, texelRoughness.b ), 0.0, 1.0 );`,
          '#endif',
        ].join('\n'),
      )
      .replace(
        METALNESS_INCLUDE,
        [
          'float metalnessFactor = metalness;',
          '#ifdef USE_METALNESSMAP',
          '\tvec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );',
          '\tfloat obscuraLuminance = dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );',
          `\tfloat obscuraMetal = ${metalExpr};`,
          '\tmetalnessFactor *= obscuraMetal;',
          `\tdiffuseColor.rgb *= mix( vec3( ${surface.leatherAlbedo.toFixed(4)} ), ${tintGlsl}, obscuraMetal );`,
          '#endif',
        ].join('\n'),
      )
  }

  material.customProgramCacheKey = () =>
    `obscura-${metalGain}-${leatherGain}-${floor}-${ceil}-${surface.metalTint}-${surface.leatherAlbedo}`
  material.needsUpdate = true
}
