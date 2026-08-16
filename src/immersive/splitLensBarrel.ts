import { BufferAttribute, BufferGeometry } from 'three'
import type { Mesh } from 'three'

export type LensSplit = {
  /** Lens axis in model space, on the XY plane. The barrel runs along +Z. */
  readonly axis: readonly [number, number]
  /** Everything at or past this Z is barrel, nothing else reaches it. */
  readonly cutZ: number
  /** Radial cutoff from the axis, to reject body trim that pokes forward. */
  readonly cutRadius: number
}

export type SplitResult = {
  body: BufferGeometry
  lens: BufferGeometry
  /** Triangle counts, so a caller can tell a real split from an empty one. */
  lensTriangles: number
  bodyTriangles: number
}

/**
 * The .glb arrives as one fused mesh — a single node, primitive and material,
 * with no lens sub-object — so the barrel has to be carved out at load time.
 *
 * Measuring the geometry shows a clean break: below z=0.12 the mesh reaches
 * 0.51 from the lens axis (the body's front face), and at or past it nothing
 * exceeds 0.222 (the barrel). A cylinder test on that boundary separates the
 * two exactly, and because the barrel is a surface of revolution about the same
 * axis, spinning it leaves no visible seam.
 *
 * Triangles are assigned whole — a face only counts as barrel if all three of
 * its vertices are — so the two halves share every vertex buffer and only their
 * index differs. Nothing is duplicated and nothing is re-uploaded.
 */
export function splitLensBarrel(mesh: Mesh, split: LensSplit): SplitResult | null {
  const source = mesh.geometry
  const index = source.getIndex()
  const position = source.getAttribute('position')
  if (!index || !position) return null

  const [axisX, axisY] = split.axis
  const radiusSq = split.cutRadius * split.cutRadius

  const isBarrel = new Uint8Array(position.count)
  for (let i = 0; i < position.count; i++) {
    if (position.getZ(i) < split.cutZ) continue
    const dx = position.getX(i) - axisX
    const dy = position.getY(i) - axisY
    if (dx * dx + dy * dy > radiusSq) continue
    isBarrel[i] = 1
  }

  const indices = index.array
  const triangles = index.count / 3

  let lensTriangles = 0
  for (let t = 0; t < triangles; t++) {
    const o = t * 3
    if (isBarrel[indices[o]] && isBarrel[indices[o + 1]] && isBarrel[indices[o + 2]]) {
      lensTriangles++
    }
  }

  const bodyTriangles = triangles - lensTriangles
  const lensIndex = new Uint32Array(lensTriangles * 3)
  const bodyIndex = new Uint32Array(bodyTriangles * 3)

  let l = 0
  let b = 0
  for (let t = 0; t < triangles; t++) {
    const o = t * 3
    const a = indices[o]
    const c = indices[o + 1]
    const d = indices[o + 2]
    if (isBarrel[a] && isBarrel[c] && isBarrel[d]) {
      lensIndex[l++] = a
      lensIndex[l++] = c
      lensIndex[l++] = d
    } else {
      bodyIndex[b++] = a
      bodyIndex[b++] = c
      bodyIndex[b++] = d
    }
  }

  return {
    body: buildGeometry(source, bodyIndex),
    lens: buildGeometry(source, lensIndex),
    lensTriangles,
    bodyTriangles,
  }
}

/** Shares the source's attributes by reference — only the index is new. */
function buildGeometry(source: BufferGeometry, index: Uint32Array) {
  const geometry = new BufferGeometry()
  for (const name of ['position', 'normal', 'uv'] as const) {
    const attribute = source.getAttribute(name)
    if (attribute) geometry.setAttribute(name, attribute)
  }
  geometry.setIndex(new BufferAttribute(index, 1))
  /* Computed from the full position buffer either way, so both halves get the
   * whole model's sphere. Conservative for culling, never wrong. */
  geometry.computeBoundingSphere()
  return geometry
}
