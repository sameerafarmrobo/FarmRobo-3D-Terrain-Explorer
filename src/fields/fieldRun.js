import { createStore, simControls } from '../sim/simStore.js'
import { sprayer } from '../tools/htpSprayer.js'
import { planCurves, sideways, slope } from './avoid.js'
import { createFieldMap, markWork, workHalfWidth } from './fieldMap.js'
import { depthInside, fieldLayout, fieldSetup, seederWidth, topOf } from './fieldSetup.js'
import { isSprayer, machine, sprayArms, sprayHeight } from './machines.js'
import { lanes, planPasses } from './planner.js'
import { EDGE, findRoute } from './route.js'
import { isObstacle, scan } from './sensor.js'
import { spraying } from './sprayTarget.js'

// The work on the current field: its map, the obstacles found so far, and the autonomous driver. The driver
// covers the polygon pass by pass and knows only the obstacles the sensor has seen.

/** For the panel. */
export const fieldStatus = createStore({ message: '', finished: false, pass: 0, passes: 0, found: [], trampled: 0 })

/** The current field, null until the simulation has started. Mutable. */
export let field = null

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const clamp = (v, lo = -1, hi = 1) => Math.min(hi, Math.max(lo, v))
const STOP = { throttle: 0, steer: 0 }

const say = (patch) => {
  const now = fieldStatus.get()
  if (Object.keys(patch).some((k) => patch[k] !== now[k])) fieldStatus.set(patch)
}

let armsFor = null // layout the spray arms were set for

/** A fresh field: nothing worked, nothing detected. */
export function prepareField() {
  const { terrain, robot } = simControls.get()
  const { tool, tankLitres } = fieldSetup.get()
  const layout = fieldLayout(terrain)
  field = { layout, tool, robot, map: createFieldMap(layout, tool, isObstacle), known: new Map(), scanned: -1, drive: null, toolDown: false }
  if (tool) {
    const cropHeight = layout.crop ? topOf(layout.crop) : 0
    const v = machine(robot, tool, { cropHeight, litres: tankLitres })
    if (tool === 'seeder') v.width = seederWidth()
    const half = workHalfWidth(tool, v.width, layout)
    // The arms are set for the field once; what the user changes stays until another field, crop or tool is chosen
    if (isSprayer(tool) && armsFor !== layout.key) {
      armsFor = layout.key
      sprayer.set({ arms: sprayArms(cropHeight) === 'vertical' ? 90 : 0, height: sprayHeight(tool, cropHeight) })
    }
    Object.assign(field, { vehicle: v, halfWidth: half, lanes: lanes(layout, tool, v.width, v.overlap) })
  }
  fieldStatus.set({ message: '', finished: false, pass: 0, passes: 0, found: [], trampled: 0 })
}

/** Called with the position of the tool while it works. */
export const workGround = (from, to) => field?.tool && markWork(field.map, field.tool, from, to, field.halfWidth, fieldSetup.get().seederUnits, isSprayer(field.tool) ? spraying : undefined)

export const share = () => (field?.map.total ? field.map.done / field.map.total : 0)

/** Obstacle sensor, also while driving by hand. Returns true if something new was found. */
export function sense(state) {
  if (!field || state.time - field.scanned < 0.1) return false
  field.scanned = state.time
  const found = scan(field.layout, state, field.known)
  if (!found.length) return false
  fieldStatus.set({ found: [...field.known.keys()] })
  return true
}

/** Somebody else drives: the autonomous driver plans anew when it gets the robot back. */
export function releaseField() {
  if (!field?.drive) return
  field.drive = null
  field.toolDown = false
  say({ message: '', finished: false })
}

// ---- Autonomous driver ----------------------------------------------------------------

const heading = (dir) => (dir > 0 ? 0 : Math.PI)
const known = () => [...field.known.values()]

function plan(state, round) {
  const { map, lanes: list, halfWidth, layout } = field
  // Later rounds take only what is worth another pass, and look between the first lanes too
  let passes = planPasses(map, list, halfWidth, round ? 0.25 : 0.04, state)
  if (round && !passes.length && !layout.crop && field.tool !== 'seeder') {
    passes = planPasses(map, list.slice(1).map((z, i) => (z + list[i]) / 2), halfWidth, 0.25, state)
  }
  field.drive = { passes, index: -1, round, phase: 'next', skipped: false }
  return passes.length > 0
}

/** Sets up the next pass and the way there. */
function nextPass(state) {
  const d = field.drive
  d.index++
  if (d.index >= d.passes.length) {
    if (d.round < 2 && !d.blocked && share() < 0.995 && plan(state, d.round + 1)) return nextPass(state)
    field.drive.phase = 'done'
    return
  }
  const pass = d.passes[d.index]
  const { vehicle: v, layout } = field
  // Far enough out for the tool to leave the crop, and in row crops to turn without touching the plants
  const out = layout.crop ? cropRoom() : Math.max(1, 0.15 - v.workX)
  const [before, after] = [turningPlace(pass.z, pass.from, -pass.dir, out), turningPlace(pass.z, pass.to, pass.dir, out)]
  Object.assign(d, { x0: pass.from - pass.dir * before, out: before, work: Math.abs(pass.to - pass.from), length: Math.abs(pass.to - pass.from) + before + after })
  curvesFor(d)
  routeToPass(state)
}

/** Distance (m) from the planted area at which the machine can turn on the spot without touching a plant. */
const cropRoom = () => field.vehicle.reach + field.layout.crop.width / 2 + 0.05

/** How far from the end of a pass (x, going outwards) the machine can turn without its tool hitting an obstacle or a plant. */
function turningPlace(z, x, outwards, least) {
  const { reach } = field.vehicle
  const { boundary, work, crop } = field.layout
  const near = known()
  for (let out = least; out < least + 5; out += 0.25) {
    const at = x + outwards * out
    if (depthInside(boundary, at, z) < reach * 0.6) break
    if (crop && depthInside(work, at, z) > -cropRoom()) continue
    if (near.every((o) => Math.hypot(o.x - at, o.z - z) > o.r + reach + 0.1)) return out
  }
  return least
}

function curvesFor(d) {
  const pass = d.passes[d.index]
  const { layout, vehicle } = field
  const room = layout.crop ? (layout.crop.spacing - layout.crop.width) / 2 - vehicle.half - 0.05 : Infinity
  const { curves, stop } = planCurves({ layout, pass, x0: d.x0, length: d.length, obstacles: known(), vehicle, room })
  d.curves = curves
  d.stop = stop
}

function routeToPass(state) {
  const d = field.drive
  const pass = d.passes[d.index]
  // Already in front of the row and facing along it
  const ahead = (state.x - d.x0) * pass.dir
  if (ahead > -0.12 && ahead < 0.5 && Math.abs(state.z - pass.z) < 0.05 && Math.abs(wrap(state.yaw - heading(pass.dir))) < 0.1) {
    d.route = []
    d.phase = 'move'
    return
  }
  const goal = { x: d.x0, z: pass.z - sideways(0, d.curves) * pass.dir }
  // Room for the tool to swing round, where there is that much
  const { half, reach } = field.vehicle
  const past = field.layout.crop ? cropRoom() - 0.15 : 0
  const way = (space, edge) => findRoute(field.layout, known(), { half, space, edge, past }, state, goal)
  d.route = Math.hypot(goal.x - state.x, goal.z - state.z) < 0.12 ? [] : (way(reach + 0.05, reach) ?? way(reach + 0.05, EDGE) ?? way(half + 0.2, EDGE))
  d.phase = d.route ? 'move' : 'next' // no way there: leave the pass out
}

/** Turns on the spot, or null when facing `yaw`. */
function turnTo(state, yaw, tolerance) {
  const off = wrap(yaw - state.yaw)
  return Math.abs(off) < tolerance && Math.abs(state.speed) < 0.05 ? null : { throttle: 0, steer: clamp(off * 4) }
}

/** Throttle that comes to rest after `rest` metres. */
const approach = (rest, cfg, limit = Infinity) => clamp(Math.min(limit, Math.sqrt(2 * 0.7 * cfg.braking * Math.max(0, rest)) + 0.03) / cfg.maxSpeed, 0, 1)

function driveMove(state, cfg) {
  const d = field.drive
  field.toolDown = false
  while (d.route.length) {
    const p = d.route[0]
    const dx = p.x - state.x
    const dz = p.z - state.z
    const rest = Math.hypot(dx, dz)
    if (d.leg !== p) {
      d.leg = p
      d.lined = false
      d.legYaw = Math.atan2(-dz, dx)
    }
    const ahead = dx * Math.cos(d.legYaw) - dz * Math.sin(d.legYaw)
    if (rest < 0.06 || ahead < 0.02) {
      d.route.shift()
      continue
    }
    if (!d.lined) {
      const turn = turnTo(state, d.legYaw, 0.05)
      if (turn) return turn
      d.lined = true
    }
    const yaw = rest > 0.3 ? Math.atan2(-dz, dx) : d.legYaw
    return { throttle: approach(rest, cfg), steer: clamp(wrap(yaw - state.yaw) * 3) }
  }
  const turn = turnTo(state, heading(d.passes[d.index].dir) + Math.atan(slope(0, d.curves)), 0.03)
  if (turn) return turn
  d.phase = 'pass'
  return STOP
}

function drivePass(state, cfg) {
  const d = field.drive
  const pass = d.passes[d.index]
  const { workX } = field.vehicle
  const s = (state.x - d.x0) * pass.dir
  const y = (pass.z - state.z) * pass.dir
  const end = Math.min(d.length, d.stop)
  const tool = s + workX
  const last = d.out + d.work
  field.toolDown = tool > d.out - 0.12 && tool < last + 0.12
  // Past the last open ground nothing is left to do on this pass
  if (s >= end - 0.03) {
    field.toolDown = false
    if (d.stop < d.length) {
      if (Math.abs(state.speed) > 0.05) return STOP
      d.phase = 'back'
      d.blocked = true
      if (!pass.second) d.passes.splice(d.index + 1, 0, { z: pass.z, dir: -pass.dir, from: pass.to, to: pass.from, second: true })
      return STOP
    }
    d.phase = 'next'
    return STOP
  }
  const look = s + 0.25 + state.speed * 0.2
  const bend = Math.abs(slope(look + 0.25, d.curves) - slope(look - 0.25, d.curves)) / 0.5
  const limit = bend > 0.02 ? Math.max(0.3, (0.6 * cfg.maxYawRate) / bend) : Infinity
  const goal = heading(pass.dir) + Math.atan(slope(look, d.curves)) + Math.atan(1.4 * (sideways(s, d.curves) - y))
  const off = wrap(goal - state.yaw)
  return { throttle: Math.abs(off) > 0.7 ? 0 : approach(end - s, cfg, limit), steer: clamp(off * 4) }
}

/** Out of a blocked pass the way it came in. */
function driveBack(state) {
  const d = field.drive
  const pass = d.passes[d.index]
  field.toolDown = false
  const s = (state.x - d.x0) * pass.dir
  if (s <= 0.05) {
    d.phase = 'next'
    return STOP
  }
  const y = (pass.z - state.z) * pass.dir
  return { throttle: -1, steer: clamp(wrap(heading(pass.dir) + Math.atan(1.4 * (y - sideways(s, d.curves))) - state.yaw) * 4) }
}

const NAMES = { rock: 'rock', shrub: 'shrub' }

function report(state) {
  const d = field.drive
  if (d.phase === 'done') return say({ message: d.blocked ? 'Finished. Ground beside the blocked rows cannot be reached.' : 'Finished', finished: true })
  const pass = d.index + 1
  const s = d.phase === 'pass' ? (state.x - d.x0) * d.passes[d.index].dir : 0
  const curve = d.phase === 'pass' && d.curves.find((c) => Math.abs(s - c.at) < c.length)
  const near = curve && known().reduce((a, b) => (Math.hypot(a.x - state.x, a.z - state.z) < Math.hypot(b.x - state.x, b.z - state.z) ? a : b))
  const message = d.phase === 'back' ? 'Row blocked by a rock: backing out'
    : curve ? `Going round a ${NAMES[near.kind]}`
      : d.phase === 'pass' ? (d.round ? 'Finishing gaps' : 'Working') : 'Turning to the next pass'
  say({ message, pass, passes: d.passes.length, finished: false })
}

/** Driver input for one physics step. */
export function fieldAutopilot(state, cfg) {
  if (!field?.tool) {
    say({ message: 'Choose a tool first' })
    return STOP
  }
  const news = sense(state)
  if (!field.drive && !plan(state, share() > 0 ? 1 : 0) && !plan(state, 0)) field.drive.phase = 'done'
  const d = field.drive
  if (news && d.phase === 'pass') curvesFor(d)
  if (news && d.phase === 'move') {
    curvesFor(d)
    routeToPass(state)
  }
  for (let n = 0; d === field.drive && d.phase === 'next' && n < 200; n++) nextPass(state)
  report(state)
  const { phase } = field.drive
  if (phase === 'move') return driveMove(state, cfg)
  if (phase === 'pass') return drivePass(state, cfg)
  if (phase === 'back') return driveBack(state)
  field.toolDown = false
  return STOP
}
