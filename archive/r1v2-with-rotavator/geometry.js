import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/** Flat-shaded triangle soup from a list of points and index triples. */
function facet(points, triangles) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(triangles.flat().flatMap((i) => points[i]), 3))
  g.computeVertexNormals()
  return g
}

/**
 * Symmetric body lofted along X.
 * stations: [{ x, half: [[y, z], ...] }], each half profile listed from bottom to top.
 */
export function loft(stations) {
  const n = stations[0].half.length * 2
  const points = []
  const triangles = []
  for (const { x, half } of stations) {
    for (const [y, z] of half) points.push([x, y, z])
    for (const [y, z] of [...half].reverse()) points.push([x, y, -z])
  }
  for (let s = 0; s < stations.length - 1; s++) {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      const [a, b, c, d] = [s * n + i, s * n + j, (s + 1) * n + j, (s + 1) * n + i]
      triangles.push([a, b, c], [a, c, d])
    }
  }
  for (const s of [0, stations.length - 1]) {
    const ring = points.slice(s * n, s * n + n).map(([, y, z]) => new THREE.Vector2(z, y))
    for (const t of THREE.ShapeUtils.triangulateShape(ring, [])) triangles.push(t.map((i) => s * n + i))
  }
  return facet(points, triangles)
}

/** Box whose top and bottom rectangles differ: { y, x: [min, max], z: halfWidth }. */
export function taperedBox(bottom, top) {
  const ring = ({ y, x: [a, b], z }) => [[a, y, -z], [b, y, -z], [b, y, z], [a, y, z]]
  const points = [...ring(bottom), ...ring(top)]
  const triangles = [[0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6]]
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    triangles.push([i, i + 4, j + 4], [i, j + 4, j])
  }
  return facet(points, triangles)
}

/** Sheet-metal plate: 2D outline in the XY plane, centred on Z. */
export function plate(outline, thickness) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)))
  const g = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false })
  g.translate(0, 0, -thickness / 2)
  return g
}

/** Orange front surround: outer outline minus grille opening, in the ZY plane facing +X. */
export function frontSurround(outer, inner, depth) {
  const shape = new THREE.Shape(outer.map(([z, y]) => new THREE.Vector2(z, y)))
  shape.holes.push(new THREE.Path(inner.map(([z, y]) => new THREE.Vector2(z, y))))
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false })
  g.rotateY(Math.PI / 2)
  return g
}

export function coilSpring(radius, height, turns, wire) {
  const pts = Array.from({ length: turns * 14 + 1 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2
    return new THREE.Vector3(Math.cos(a) * radius, (i / (turns * 14) - 0.5) * height, Math.sin(a) * radius)
  })
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 18, wire, 6)
}

export function hose(points, radius) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 28, radius, 8)
}

/** Tyre carcass with rounded shoulders; axle along Z. */
export function tyreCarcass(radius, width) {
  const w = width / 2
  const profile = [
    [radius * 0.6, -w * 0.8],
    [radius * 0.78, -w],
    [radius * 0.88, -w * 0.92],
    [radius * 0.93, -w * 0.6],
    [radius * 0.94, 0],
    [radius * 0.93, w * 0.6],
    [radius * 0.88, w * 0.92],
    [radius * 0.78, w],
    [radius * 0.6, w * 0.8],
  ].map(([r, y]) => new THREE.Vector2(r, y))
  const g = new THREE.LatheGeometry(profile, 48)
  g.rotateX(Math.PI / 2)
  return g
}

/** Agricultural chevron tread as one merged geometry. */
export function treadLugs(radius, width, count) {
  const lugs = []
  const m = new THREE.Matrix4()
  for (const side of [-1, 1]) {
    for (let i = 0; i < count; i++) {
      const g = new THREE.BoxGeometry(radius * 0.1, radius * 0.13, width * 0.58)
      g.rotateX(side * 0.62)
      g.translate(radius * 0.95, 0, side * width * 0.24)
      g.applyMatrix4(m.makeRotationZ(((i + (side > 0 ? 0.5 : 0)) / count) * Math.PI * 2))
      lugs.push(g)
    }
  }
  return mergeGeometries(lugs)
}

export function softShadowTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')
  ctx.filter = 'blur(12px)'
  ctx.fillStyle = '#2b2618'
  ctx.fillRect(24, 24, 80, 80)
  return new THREE.CanvasTexture(c)
}

/** FarmRobo wordmark drawn on a transparent canvas (no image download). */
export function logoTexture(color) {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 256
  const ctx = c.getContext('2d')
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineCap = 'round'
  ctx.lineWidth = 15
  for (const [y, half] of [[26, 52], [56, 30]]) {
    ctx.beginPath()
    ctx.moveTo(128 - half, y + half * 0.8)
    ctx.lineTo(128, y)
    ctx.lineTo(128 + half, y + half * 0.8)
    ctx.stroke()
  }
  ctx.font = '800 74px "Segoe UI", Arial, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('FARM', 128, 166, 220)
  ctx.fillText('ROBO', 128, 236, 220)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
