import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { plate, taperedBox, treadLugs, tyreCarcass } from '../explorer/model/geometry.js'

// Tools are modelled from many shaped pieces, then merged into one mesh per surface finish,
// so that even a detailed tool costs only a few draw calls.

const UP = new THREE.Vector3(0, 1, 0)
const AXIS_ROTATION = { x: [0, 0, Math.PI / 2], y: [0, 0, 0], z: [Math.PI / 2, 0, 0] }

export const TOOL_COLORS = {
  orange: '#f2521b',
  dark: '#2b2e33',
  black: '#1b1d20',
  steel: '#a9afb6',
  worn: '#7d7f80',
  rubber: '#2a2a2b',
}

const shared = { vertexColors: true, side: THREE.DoubleSide }
export const TOOL_MATERIALS = {
  paint: new THREE.MeshStandardMaterial({ ...shared, roughness: 0.5, metalness: 0.1 }),
  metal: new THREE.MeshStandardMaterial({ ...shared, roughness: 0.38, metalness: 0.6 }),
  rubber: new THREE.MeshStandardMaterial({ ...shared, roughness: 0.95, metalness: 0 }),
}

/** Collects pieces; build() returns { [finish]: geometry }. Lengths in metres. */
export function pieces() {
  const bins = {}
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const one = new THREE.Vector3(1, 1, 1)

  const add = (geometry, color, { at = [0, 0, 0], rot = [0, 0, 0], quaternion, finish = 'paint' } = {}) => {
    const source = geometry.index ? geometry.toNonIndexed() : geometry
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', source.getAttribute('position').clone())
    g.setAttribute('normal', source.getAttribute('normal').clone())
    g.applyMatrix4(m.compose(new THREE.Vector3(...at), quaternion ?? q.setFromEuler(new THREE.Euler(...rot)), one))
    const c = new THREE.Color(color)
    const count = g.getAttribute('position').count
    const colors = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) c.toArray(colors, i * 3)
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    ;(bins[finish] ??= []).push(g)
    return api
  }

  const api = {
    add,
    box: (size, at, color, o) => add(new THREE.BoxGeometry(...size), color, { at, ...o }),
    /** Cylinder along `axis` ('x', 'y' or 'z'); r may be [end, start] for a cone. */
    cyl: (r, length, at, axis, color, o = {}) => {
      const [a, b] = Array.isArray(r) ? r : [r, r]
      return add(new THREE.CylinderGeometry(a, b, length, o.seg ?? 24), color, { at, rot: AXIS_ROTATION[axis], ...o })
    },
    /** Straight member: `size` is a radius, or [thickness, width] for a rectangular section. */
    beam: (from, to, size, color, o) => {
      const a = new THREE.Vector3(...from)
      const d = new THREE.Vector3(...to).sub(a)
      const length = d.length()
      const g = Array.isArray(size)
        ? new THREE.BoxGeometry(size[0], length, size[1])
        : new THREE.CylinderGeometry(size, size, length, 12)
      const quaternion = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())
      return add(g, color, { at: a.addScaledVector(d, length / 2).toArray(), quaternion, ...o })
    },
    /** Sheet cut to an outline in the XY plane, centred on z. */
    plate: (outline, thickness, z, color, o) => add(plate(outline, thickness), color, { at: [0, 0, z], ...o }),
    /** Bent rod or hose through the points. */
    tube: (points, r, color, o = {}) => {
      const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
      return add(new THREE.TubeGeometry(curve, points.length * 7, r, o.seg ?? 8), color, o)
    },
    tapered: (bottom, top, color, o) => add(taperedBox(bottom, top), color, o),
    ring: (r, wire, at, axis, color, o) =>
      add(new THREE.TorusGeometry(r, wire, 8, 32), color, { at, rot: { x: [0, Math.PI / 2, 0], y: [Math.PI / 2, 0, 0], z: [0, 0, 0] }[axis], ...o }),
    build: () => Object.fromEntries(Object.entries(bins).map(([finish, list]) => [finish, mergeGeometries(list)])),
  }
  return api
}

/** Outline of a curved sheet: an arc of radius r and thickness t around (cx, cy), angles in degrees. */
export function arcOutline(cx, cy, r, from, to, t = 0.01, steps = 18) {
  const at = (radius, i) => {
    const a = ((from + ((to - from) * i) / steps) * Math.PI) / 180
    return [cx + Math.cos(a) * radius, cy + Math.sin(a) * radius]
  }
  const index = Array.from({ length: steps + 1 }, (_, i) => i)
  return [...index.map((i) => at(r, i)), ...index.reverse().map((i) => at(r - t, i))]
}

/** Lugged wheel with a pierced disc rim; axle along z through the origin. `side` = outer face. */
export function lugWheel(p, r, width, { side = 1, lugs = 16, rim = TOOL_COLORS.black, tyre = TOOL_COLORS.rubber } = {}) {
  p.add(tyreCarcass(r, width), tyre, { finish: 'rubber' })
  p.add(treadLugs(r, width, lugs), tyre, { finish: 'rubber' })
  const disc = new THREE.Shape().absarc(0, 0, r * 0.61, 0, Math.PI * 2)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    disc.holes.push(new THREE.Path().absellipse(Math.cos(a) * r * 0.43, Math.sin(a) * r * 0.43, r * 0.1, r * 0.075, 0, Math.PI * 2, true, a))
  }
  const face = new THREE.ExtrudeGeometry(disc, { depth: 0.008, bevelEnabled: false, curveSegments: 24 })
  p.add(face, rim, { at: [0, 0, side * width * 0.2 - 0.004] })
  p.add(new THREE.CylinderGeometry(r * 0.61, r * 0.61, width * 0.8, 32, 1, true), rim, { rot: AXIS_ROTATION.z })
  p.ring(r * 0.6, 0.005, [0, 0, side * width * 0.4], 'z', rim)
  p.cyl(r * 0.17, width * 0.55, [0, 0, side * width * 0.28], 'z', rim)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.2
    p.cyl(0.006, 0.014, [Math.cos(a) * r * 0.25, Math.sin(a) * r * 0.25, side * width * 0.27], 'z', TOOL_COLORS.steel, { seg: 6 })
  }
  return p
}

/** Defers building until first use and keeps the result, so switching tools is instant. */
export function once(make) {
  let value
  return () => (value ??= make())
}
