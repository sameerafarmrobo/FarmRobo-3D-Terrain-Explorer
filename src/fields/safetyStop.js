import { field } from './fieldRun.js'
import { depthInside } from './fieldSetup.js'
import { BODIES } from './machines.js'
import { postsOf } from './plants.js'

// Driving by hand on a field: robot and tool do not go through the fence, shrubs or the posts of the dragon
// fruit. Rocks are left to the wheels.

const EDGE = 0.2 // m past the boundary the outline may reach: the foot of the bund
const POST = 0.09

/** How far (m, summed) the outlines at this pose are inside something solid, and the first thing they meet. */
function overlap(outlines, solids, boundary, x, z, yaw) {
  const c = Math.cos(yaw)
  const s = Math.sin(yaw)
  let sum = 0
  let what = null
  for (const o of outlines) {
    for (const a of [o.front, o.rear]) {
      for (const b of [-o.half, o.half]) {
        const out = -depthInside(boundary, x + c * a + s * b, z - s * a + c * b) - EDGE
        if (out > 0) {
          sum += out
          what ??= 'the field boundary'
        }
      }
    }
    for (const q of solids) {
      const dx = q.x - x
      const dz = q.z - z
      if (Math.abs(dx) > 4 || Math.abs(dz) > 4) continue
      const along = dx * c - dz * s
      const across = dx * s + dz * c
      const gap = Math.hypot(Math.max(o.rear - along, 0, along - o.front), Math.max(Math.abs(across) - o.half, 0)) - q.r
      if (gap < 0) {
        sum -= gap
        what ??= q.name
      }
    }
  }
  return { sum, what }
}

/** Takes out of the driver's input what would run into something. Returns { input, stoppedBy }. */
export function safeInput(input, state, cfg) {
  if (!field || (!input.throttle && !input.steer && !state.speed)) return { input, stoppedBy: null }
  // A trailer swings behind the robot, so its place is not known here
  const outlines = (field.tool !== 'trailer' && field.vehicle?.outlines) || [BODIES[field.robot]]
  field.solids ??= [
    ...field.layout.obstacles.filter((o) => o.kind === 'shrub').map((o) => ({ x: o.x, z: o.z, r: o.r * 0.6, name: 'a shrub' })),
    ...postsOf(field.layout).map((p) => ({ x: p.x, z: p.z, r: POST, name: 'a post' })),
  ]
  const at = (x, z, yaw) => overlap(outlines, field.solids, field.layout.boundary, x, z, yaw)
  const now = at(state.x, state.z, state.yaw).sum + 1e-6
  const safe = { ...input }
  let stoppedBy = null
  const way = Math.sign(input.throttle || state.speed)
  if (way) {
    const rest = way * (0.04 + state.speed ** 2 / (2 * cfg.braking))
    const next = at(state.x + Math.cos(state.yaw) * rest, state.z - Math.sin(state.yaw) * rest, state.yaw)
    if (next.sum > now) {
      safe.throttle = 0
      stoppedBy = next.what
    }
  }
  if (input.steer) {
    const next = at(state.x, state.z, state.yaw + Math.sign(input.steer) * 0.06)
    if (next.sum > now) {
      safe.steer = 0
      stoppedBy ??= next.what
    }
  }
  return { input: safe, stoppedBy }
}
