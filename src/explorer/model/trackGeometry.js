import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/**
 * Closed line around two wheels of a crawler track, both standing on the ground (y = 0).
 * rear, front: { x, r }. The line runs along the ground backwards, round the rear wheel, along the top.
 * at(s, inset) gives { x, y, angle } at distance s: the point, `inset` inside the line, and the
 * direction in which the outside of the track faces there.
 */
export function trackPath(rear, front) {
  const dx = front.x - rear.x
  const tilt = Math.atan2(front.r - rear.r, dx)
  const top = tilt + Math.acos((rear.r - front.r) / Math.hypot(dx, front.r - rear.r)) // outward direction of the top run
  const run = dx // length of the ground run and, by symmetry, of the top run
  const rearArc = rear.r * ((3 * Math.PI) / 2 - top)
  const frontArc = front.r * (top + Math.PI / 2)
  // Each: [centre x, centre y, outward direction, radius] at distance d along that part
  const mix = (k) => front.r + (rear.r - front.r) * k
  const parts = [
    { length: run, at: (d) => [front.x - d, mix(d / run), -Math.PI / 2, mix(d / run)] },
    { length: rearArc, at: (d) => [rear.x, rear.r, -Math.PI / 2 - d / rear.r, rear.r] },
    { length: run, at: (d) => [rear.x + d, mix(1 - d / run), top, mix(1 - d / run)] },
    { length: frontArc, at: (d) => [front.x, front.r, top - d / front.r, front.r] },
  ]
  const length = parts.reduce((sum, p) => sum + p.length, 0)
  const at = (s, inset = 0) => {
    let d = ((s % length) + length) % length
    let i = 0
    while (i < 3 && d > parts[i].length) d -= parts[i++].length
    const [cx, cy, angle, r] = parts[i].at(d)
    return { x: cx + Math.cos(angle) * (r - inset), y: cy + Math.sin(angle) * (r - inset), angle }
  }
  return { length, at }
}

/** Smooth rubber band between two depths inside the path, centred on Z. */
export function trackBelt(path, outer, inner, width, steps = 160) {
  const ring = (inset) => Array.from({ length: steps }, (_, i) => path.at((i / steps) * path.length, inset)).map((p) => new THREE.Vector2(p.x, p.y))
  const shape = new THREE.Shape(ring(outer))
  shape.holes.push(new THREE.Path(ring(inner)))
  return new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false }).translate(0, 0, -width / 2)
}

/** One lug, a block with sloping flanks and slightly angled ends. It stands on y = 0. */
export function lugGeometry(path, { lugs, lug, width }, side) {
  const pitch = path.length / lugs
  const g = new THREE.CylinderGeometry(pitch * 0.3, pitch * 0.42, lug * 1.1, 4, 1)
  g.rotateY(Math.PI / 4)
  g.scale(1, 1, (width * 0.54) / (pitch * 0.84 * Math.SQRT1_2))
  g.rotateY(side * 0.16)
  return g.translate(0, 0, side * width * 0.24)
}

const matrix = new THREE.Matrix4()

/** Position of lug i in the row on `side` after the track has run `run` metres (positive = driving forward). */
function lugMatrix(path, { lugs, lug }, side, i, run) {
  const p = path.at(((i + (side > 0 ? 0.5 : 0)) * path.length) / lugs + run, lug * 0.45)
  return matrix.makeRotationZ(p.angle - Math.PI / 2).setPosition(p.x, p.y, 0)
}

/** Both staggered rows as one fixed mesh. */
export function trackLugs(path, track) {
  const parts = []
  for (const side of [-1, 1]) {
    const g = lugGeometry(path, track, side)
    for (let i = 0; i < track.lugs; i++) parts.push(g.clone().applyMatrix4(lugMatrix(path, track, side, i, 0)))
  }
  return mergeGeometries(parts)
}

/** Moves the lugs of a running track. `group` holds one InstancedMesh per row, left row first. */
export function placeLugs(group, path, track, run) {
  group.children.forEach((row, k) => {
    for (let i = 0; i < track.lugs; i++) row.setMatrixAt(i, lugMatrix(path, track, k ? 1 : -1, i, run))
    row.instanceMatrix.needsUpdate = true
  })
}
