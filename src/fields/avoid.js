import { depthInside } from './fieldSetup.js'

// Driving round an obstacle on a pass: the robot swings aside in a smooth curve, passes with a safe distance to
// robot and tool, and returns to its line with the tool still working.
//
// Path of a pass: s metres along it from `x0`, y metres to the left of the lane (seen in driving direction).

const SAFE = 0.25 // m between obstacle and machine, PLACEHOLDER
const LENGTHS = [2, 2.4, 2.8, 3.2, 3.6]
const MAX_CURVE = 1.3 // 1/m

const bump = (s, { at, length, side }) => {
  const u = (s - at) / length
  return Math.abs(u) >= 1 ? 0 : side * Math.cos((u * Math.PI) / 2) ** 2
}
/** Sideways position; of several curves the widest counts. */
export function sideways(s, curves) {
  let y = 0
  for (const c of curves) {
    const v = bump(s, c)
    if (Math.abs(v) > Math.abs(y)) y = v
  }
  return y
}
export const slope = (s, curves) => (sideways(s + 0.05, curves) - sideways(s - 0.05, curves)) / 0.1

/** Smallest distance between the machine and the obstacles while it follows the curves. */
function closest(curves, outlines, points, from, to) {
  let best = Infinity
  for (let s = from; s <= to; s += 0.15) {
    const y = sideways(s, curves)
    const a = Math.atan(slope(s, curves))
    const [c, n] = [Math.cos(a), Math.sin(a)]
    for (const p of points) {
      const lx = (p.s - s) * c + (p.y - y) * n
      const ly = (p.y - y) * c - (p.s - s) * n
      for (const o of outlines) {
        const dx = Math.max(o.rear - lx, 0, lx - o.front)
        const dy = Math.max(Math.abs(ly) - o.half, 0)
        best = Math.min(best, Math.hypot(dx, dy) - p.r)
      }
    }
  }
  return best
}

/**
 * Curves for a pass, or `stop`: how far along it the robot can go because there is no way round.
 * room: how far it may leave its lane (between crop rows: hardly at all).
 */
export function planCurves({ layout, pass, x0, length, obstacles, vehicle, room }) {
  const { z, dir } = pass
  const points = obstacles.map((o) => ({ s: (o.x - x0) * dir, y: (z - o.z) * dir, r: o.r }))
    .filter((p) => Math.abs(p.y) < p.r + vehicle.half + SAFE && p.s > -1 - p.r && p.s < length + 2)
    .sort((a, b) => a.s - b.s)
  const curves = []
  for (const p of points) {
    const need = p.r + vehicle.half + SAFE
    const sides = [p.y + need, p.y - need].sort((a, b) => Math.abs(a) - Math.abs(b))
    let found = null
    for (const side of sides) {
      for (const extra of [0, 0.15, 0.3]) {
        for (const reach of LENGTHS) {
          const curve = { at: p.s, length: reach, side: side + Math.sign(side) * extra }
          if (found || Math.abs(curve.side) > room || (Math.abs(curve.side) * Math.PI ** 2) / (2 * reach ** 2) > MAX_CURVE) continue
          const x = x0 + p.s * dir
          if (depthInside(layout.boundary, x, z - curve.side * dir) < vehicle.half + 0.1) continue
          const all = [...curves, curve]
          if (closest(all, vehicle.outlines, points.filter((q) => q.s <= p.s + 1), p.s - reach - 2, p.s + reach + 2) < SAFE * 0.55) continue
          found = curve
        }
      }
    }
    if (!found) return { curves, stop: p.s - p.r - Math.max(...vehicle.outlines.map((o) => o.front)) - 0.4 }
    curves.push(found)
  }
  return { curves, stop: Infinity }
}
