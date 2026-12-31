import { SIM_ROBOT } from '../robot/simRobot.js'
import { restWheel } from './wheelContact.js'
import { sampleSurface } from './surface.js'
import { TERRAINS, DEFAULT_TERRAIN } from './terrainTypes.js'
import { valueNoise2D } from '../scene/terrain/noise.js'

// FarmRobo vehicle model: kinematic drive + per-wheel terrain contact +
// spring-damper body on independent suspension. Pure functions, no React,
// so the same code runs in the browser and in Node tests.
//
// Terrain interaction (Stage 3): motors set the wheel surface speed; the robot
// moves at wheelSpeed × (1 − slip). Each wheel has its own slip ratio and
// sinkage depending on the terrain type (see terrainTypes.js, placeholders).
//
// Coordinate frame: robot forward = local +X, left = local −Z, up = +Y.
// Heading `yaw` turns forward to (cos yaw, −sin yaw) in world XZ; positive yaw = turn left.
// Body orientation uses Euler order 'YZX': yaw, then pitch about Z (front up = +),
// then roll about X (left side up = +).

const [FL, FR, RL, RR] = [0, 1, 2, 3] // order of wheelMounts
const roller = newWheel()

// `cfg.robot` holds the dimensions of the robot (src/robot/simRobot.js); the R1V2 if it is missing.
const robotOf = (cfg) => cfg.robot ?? SIM_ROBOT

const deg = (d) => (d * Math.PI) / 180
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const approach = (v, target, maxDelta) => (v < target ? Math.min(v + maxDelta, target) : Math.max(v - maxDelta, target))
const surfaceHit = { rockId: null }

function newWheel() {
  return { x: 0, z: 0, fx: 1, fz: 0, centerY: 0, rawY: 0, contactS: 0, contactAngle: 0, rockId: null }
}

/**
 * Lower wheel centres by their sinkage (soft soil only, never on rock).
 * rawY keeps the un-sunk resting height for the climb check.
 */
function applySink(contacts, sink) {
  for (let i = 0; i < 4; i++) {
    const c = contacts[i]
    c.rawY = c.centerY
    if (!c.rockId) c.centerY -= sink[i]
  }
}

/** Rest all four wheels on the surface for a given planar pose and wheel steer angles. */
function placeWheels(x, z, yaw, steer, cfg, out) {
  const { wheelMounts, wheelWidth, trackRollers } = robotOf(cfg)
  const c = Math.cos(yaw)
  const s = Math.sin(yaw)
  for (let i = 0; i < 4; i++) {
    const [mx, r, mz] = wheelMounts[i].position
    const wx = x + mx * c + mz * s
    const wz = z - mx * s + mz * c
    const heading = yaw + steer[i]
    const w = out[i]
    w.x = wx
    w.z = wz
    w.fx = Math.cos(heading)
    w.fz = -Math.sin(heading)
    restWheel(wx, wz, w.fx, w.fz, r, wheelWidth, cfg.contactSpacing, cfg.contactSamplesAcross, w)
  }
  if (trackRollers) bridgeTracks(x, z, yaw, cfg, out)
  return out
}

/** A track is stiff between its wheels: ground that touches a roller first lifts the whole track. */
function bridgeTracks(x, z, yaw, cfg, out) {
  const { wheelMounts, wheelWidth, trackRollers } = robotOf(cfg)
  const c = Math.cos(yaw)
  const s = Math.sin(yaw)
  for (const [front, rear] of [[FL, RL], [FR, RR]]) {
    const [fx, fr, mz] = wheelMounts[front].position
    const [rx, rr] = wheelMounts[rear].position
    const low = out[rear].centerY - rr
    const high = out[front].centerY - fr
    let lift = 0
    let rockId = null
    for (const mx of trackRollers.x) {
      restWheel(x + mx * c + mz * s, z - mx * s + mz * c, c, -s, trackRollers.radius, wheelWidth, cfg.contactSpacing, cfg.contactSamplesAcross, roller)
      const over = roller.centerY - trackRollers.radius - (low + ((high - low) * (mx - rx)) / (fx - rx))
      if (over > lift) {
        lift = over
        rockId = roller.rockId
      }
    }
    if (!lift) continue
    for (const i of [front, rear]) {
      out[i].centerY += lift
      if (rockId) out[i].rockId = rockId
    }
  }
}

/** Body pose that best fits the four wheel-centre heights. */
function fitBody(w, { wheelBase: L, trackWidth: T, wheelMounts }) {
  const front = (w[FL].centerY + w[FR].centerY) / 2
  const rear = (w[RL].centerY + w[RR].centerY) / 2
  const left = (w[FL].centerY + w[RL].centerY) / 2
  const right = (w[FR].centerY + w[RR].centerY) / 2
  const front0 = wheelMounts[FL].position[1] // heights of the wheel centres on level ground
  const rear0 = wheelMounts[RL].position[1]
  const pitch = Math.atan2(front - rear - (front0 - rear0), L)
  const roll = Math.atan2(left - right, T)
  const y = (front + rear) / 2 - ((front0 + rear0) / 2) * Math.cos(pitch) * Math.cos(roll)
  return { y, pitch, roll }
}

/** World Y of a wheel centre at its nominal (unloaded) suspension position. */
function nominalWheelY(body, [mx, r, mz]) {
  const { y, pitch, roll } = body
  return y + mx * Math.sin(pitch) + (r * Math.cos(roll) - mz * Math.sin(roll)) * Math.cos(pitch)
}

/**
 * World x/z of the robot model's origin for a tilted body. The model's origin is on the
 * ground, but the body tilts about axle height: otherwise pitch and roll would swing the
 * wheels sideways, away from the spots where their ground contact was computed.
 */
export function bodyOrigin(x, z, yaw, body, robot = SIM_ROBOT) {
  const [hx, , hz] = localToWorld(x, z, yaw, body, 0, robot.wheelRadius, 0)
  return [2 * x - hx, 2 * z - hz]
}

/** Transform a body-local point to world space (Euler 'YZX'); x, z = the model origin. */
function localToWorld(x, z, yaw, body, lx, ly, lz) {
  const cr = Math.cos(body.roll), sr = Math.sin(body.roll)
  const cp = Math.cos(body.pitch), sp = Math.sin(body.pitch)
  const cy = Math.cos(yaw), sy = Math.sin(yaw)
  const y1 = ly * cr - lz * sr
  const z1 = ly * sr + lz * cr
  const x2 = lx * cp - y1 * sp
  const y2 = lx * sp + y1 * cp
  return [x + x2 * cy + z1 * sy, body.y + y2, z - x2 * sy + z1 * cy]
}

/** How far (m) anything solid pokes above the allowed chassis underside. ≤ 0 = clear. */
function bellyPenetration(x, z, yaw, body, cfg) {
  let worst = -Infinity
  let rockId = null
  const robot = robotOf(cfg)
  const [ox, oz] = bodyOrigin(x, z, yaw, body, robot)
  for (const [lx, ly, lz] of robot.undersidePoints) {
    const [wx, wy, wz] = localToWorld(ox, oz, yaw, body, lx, ly, lz)
    const p = sampleSurface(wx, wz, surfaceHit) + cfg.minBellyClearance - wy
    if (p > worst) {
      worst = p
      rockId = surfaceHit.rockId
    }
  }
  return { depth: worst, rockId }
}

/** Per-wheel steer angles (rad) for the current steering mode. */
function wheelSteerAngles(state, cfg, out) {
  out[FL] = out[FR] = out[RL] = out[RR] = 0
  if (cfg.steeringMode !== 'ackermann') return out
  const d = state.steerAngle
  if (Math.abs(d) < 1e-4) return out
  const { wheelBase: L, trackWidth: T } = robotOf(cfg)
  const turnRadius = L / Math.tan(d) // at rear-axle centre, + = turning left
  out[FL] = Math.atan(L / (turnRadius - T / 2))
  out[FR] = Math.atan(L / (turnRadius + T / 2))
  return out
}

// --------------------------------------------------------------------------

export function createVehicleState(start, cfg, terrainId = DEFAULT_TERRAIN) {
  const terrain = TERRAINS[terrainId]
  const state = {
    terrainId,
    wheelSpeed: 0, // motor-driven wheel surface speed (m/s)
    slip: 0, // average slip ratio of the four wheels
    sink: [terrain.sinkBase, terrain.sinkBase, terrain.sinkBase, terrain.sinkBase],
    x: start.x,
    z: start.z,
    yaw: start.yaw,
    speed: 0,
    steerAngle: 0,
    yawRate: 0,
    steer: [0, 0, 0, 0],
    contacts: [newWheel(), newWheel(), newWheel(), newWheel()],
    candidate: [newWheel(), newWheel(), newWheel(), newWheel()],
    wheels: robotOf(cfg).wheelMounts.map((m) => ({ id: m.id, spin: 0, steer: 0, offset: 0, grounded: true, slip: 0, sink: 0 })),
    body: { y: 0, pitch: 0, roll: 0, vy: 0, vPitch: 0, vRoll: 0 },
    bellyDepth: -1,
    distance: 0,
    time: 0,
    status: 'ready',
    blockedBy: null,
  }
  placeWheels(state.x, state.z, state.yaw, state.steer, cfg, state.contacts)
  applySink(state.contacts, state.sink)
  state.wheels.forEach((w, i) => (w.sink = state.contacts[i].rockId ? 0 : state.sink[i]))
  Object.assign(state.body, fitBody(state.contacts, robotOf(cfg)))
  state.bellyDepth = bellyPenetration(state.x, state.z, state.yaw, state.body, cfg).depth
  updateSuspension(state, cfg)
  return state
}

/** Wheel suspension offsets relative to the current body pose, with bump stops. */
function updateSuspension(state, cfg) {
  const { body, contacts, wheels } = state
  const { wheelMounts } = robotOf(cfg)
  const up = Math.cos(body.pitch) * Math.cos(body.roll)
  // Bump stop: if any wheel would push further into the body than allowed, lift the body.
  let over = 0
  for (let i = 0; i < 4; i++) {
    const off = (contacts[i].centerY - nominalWheelY(body, wheelMounts[i].position)) / up
    over = Math.max(over, off - cfg.suspensionBump)
  }
  if (over > 0) {
    body.y += over * up
    body.vy = Math.max(body.vy, 0)
  }
  for (let i = 0; i < 4; i++) {
    const off = (contacts[i].centerY - nominalWheelY(body, wheelMounts[i].position)) / up
    wheels[i].offset = clamp(off, -cfg.suspensionDroop, cfg.suspensionBump)
    wheels[i].grounded = off > -cfg.suspensionDroop - 0.003 // false = wheel hanging in the air
  }
}

/** Stands still at once, without braking distance (emergency stop, lost remote control). */
export function haltVehicle(state) {
  state.speed = 0
  state.wheelSpeed = 0
  state.yawRate = 0
}

/**
 * Advance the simulation by dt seconds.
 * input: { throttle: −1..1 (+ forward), steer: −1..1 (+ left) }
 */
export function stepVehicle(state, input, dt, cfg) {
  const terrain = TERRAINS[state.terrainId] ?? TERRAINS[DEFAULT_TERRAIN]
  const robot = robotOf(cfg)
  const L = robot.wheelBase
  state.time += dt
  const maxClimb = deg(cfg.maxClimbAngleDeg)
  const throttle = clamp(input.throttle, -1, 1)
  const steerIn = clamp(input.steer, -1, 1)

  // ---- 1. Speed: motors chase the commanded speed, slowed by steep climbs.
  const dir = throttle !== 0 ? Math.sign(throttle) : Math.sign(state.speed)
  let climb = 0
  for (const c of state.contacts) climb = Math.max(climb, (c.contactAngle * dir) / maxClimb)
  const slow = 1 - cfg.climbSlowdown * clamp(climb, 0, 1)
  // Rolling resistance of the terrain limits the wheel speed the motors can reach.
  const limit = slow * terrain.speedFactor
  const target = throttle >= 0 ? throttle * cfg.maxSpeed * limit : throttle * cfg.maxReverseSpeed * limit
  const ws = state.wheelSpeed
  const speeding = Math.sign(target) === Math.sign(ws) && Math.abs(target) > Math.abs(ws)
  state.wheelSpeed = approach(ws, target, (speeding || ws === 0 ? cfg.acceleration : cfg.braking) * dt)
  const accelDemand = Math.abs(state.wheelSpeed - ws) / dt

  // ---- 1b. Wheel slip per wheel: base + acceleration demand + climbing + patchy-surface noise.
  let slipSum = 0
  for (let i = 0; i < 4; i++) {
    let sl = 0
    if (Math.abs(state.wheelSpeed) > 1e-3) {
      const patchy = valueNoise2D(state.distance * 1.3 + i * 17.1, state.time * 0.25 + i * 3.7, 515)
      const climbing = Math.max(0, Math.sin(state.contacts[i].contactAngle * Math.sign(state.wheelSpeed)))
      sl = terrain.slipBase + terrain.slipAccelGain * accelDemand + terrain.slipNoise * patchy + terrain.slipClimbGain * climbing
      sl = clamp(sl, 0, 0.9)
    }
    state.wheels[i].slip = sl
    slipSum += sl
  }
  state.slip = slipSum / 4
  state.speed = state.wheelSpeed * (1 - state.slip) // ground speed

  // ---- 2. Steering
  let nx, nz, nyaw
  if (cfg.steeringMode === 'ackermann') {
    state.steerAngle = approach(state.steerAngle, steerIn * deg(cfg.maxSteerAngleDeg), deg(cfg.steerRateDegPerSec) * dt)
    state.yawRate = ((state.speed * Math.tan(state.steerAngle)) / L) * terrain.yawGrip
    // Bicycle model about the rear axle
    const rx = state.x - (L / 2) * Math.cos(state.yaw)
    const rz = state.z + (L / 2) * Math.sin(state.yaw)
    nyaw = state.yaw + state.yawRate * dt
    const mid = (state.yaw + nyaw) / 2
    const nrx = rx + Math.cos(mid) * state.speed * dt
    const nrz = rz - Math.sin(mid) * state.speed * dt
    nx = nrx + (L / 2) * Math.cos(nyaw)
    nz = nrz - (L / 2) * Math.sin(nyaw)
  } else {
    // Skid-steer: left/right wheel speed difference turns the robot (can pivot in place).
    state.steerAngle = 0
    state.yawRate = steerIn * cfg.maxYawRate * terrain.yawGrip
    nyaw = state.yaw + state.yawRate * dt
    const mid = (state.yaw + nyaw) / 2
    nx = state.x + Math.cos(mid) * state.speed * dt
    nz = state.z - Math.sin(mid) * state.speed * dt
  }
  wheelSteerAngles(state, cfg, state.steer)

  // ---- 2b. Sideways sliding on slippery ground (random wander + sliding down a side slope).
  if (terrain.lateralDrift > 0 && Math.abs(state.speed) > 1e-3) {
    const wander = valueNoise2D(state.distance * 0.7, 9.3, 616)
    const vLat = terrain.lateralDrift * (Math.abs(state.speed) * wander - Math.sin(state.body.roll) * 2)
    nx += -Math.sin(nyaw) * vLat * dt // robot-left direction
    nz += -Math.cos(nyaw) * vLat * dt
  }

  // ---- 3. Wheel-ground contact at the candidate pose (wheels sunk into soft soil)
  const cand = placeWheels(nx, nz, nyaw, state.steer, cfg, state.candidate)
  applySink(cand, state.sink)
  const moving = Math.abs(state.speed) > 1e-5 || Math.abs(state.yawRate) > 1e-5

  // ---- 4. Collision checks: never allow motion through obstacles
  let blockedBy = null
  let newBellyDepth = state.bellyDepth
  if (moving) {
    const tanMax = Math.tan(maxClimb)
    for (let i = 0; i < 4 && !blockedBy; i++) {
      const d = Math.hypot(cand[i].x - state.contacts[i].x, cand[i].z - state.contacts[i].z)
      const rise = cand[i].rawY - state.contacts[i].rawY // un-sunk heights: sinkage never blocks
      // The wheel centre may only rise as steeply as the tyre can climb.
      if (d > 1e-7 && rise > tanMax * d + (terrain.stoneRise ?? 5e-4)) {
        blockedBy = { reason: 'wheel', wheel: robot.wheelMounts[i].id, rockId: cand[i].rockId }
      }
    }
    const pose = fitBody(cand, robot)
    if (!blockedBy) {
      const maxTilt = deg(cfg.maxTiltDeg)
      const tiltNow = Math.max(Math.abs(state.body.pitch), Math.abs(state.body.roll))
      const tiltNew = Math.max(Math.abs(pose.pitch), Math.abs(pose.roll))
      if (tiltNew > maxTilt && tiltNew > tiltNow) blockedBy = { reason: 'tilt', rockId: null }
    }
    if (!blockedBy) {
      const belly = bellyPenetration(nx, nz, nyaw, pose, cfg)
      if (belly.depth > 0 && belly.depth > state.bellyDepth + 1e-4) {
        blockedBy = { reason: 'chassis', rockId: belly.rockId }
      }
      newBellyDepth = belly.depth
    }
  }

  if (blockedBy) {
    state.speed = 0
    state.wheelSpeed = 0 // motors stall against the obstacle
    state.yawRate = 0
    state.status = 'blocked'
    state.blockedBy = blockedBy
  } else {
    // ---- 5. Commit motion; spin each wheel by the distance it rolled.
    for (let i = 0; i < 4; i++) {
      const c = state.contacts[i]
      const n = cand[i]
      const rolled = (n.x - c.x) * n.fx + (n.z - c.z) * n.fz
      // Slipping wheels turn further than the distance they cover.
      state.wheels[i].spin -= rolled / robot.wheelMounts[i].position[1] / (1 - state.wheels[i].slip)
      state.wheels[i].steer = state.steer[i]
    }
    state.distance += Math.hypot(nx - state.x, nz - state.z)
    state.x = nx
    state.z = nz
    state.yaw = nyaw
    // Double-buffer: candidate becomes current; old current is reused next step.
    state.candidate = state.contacts
    state.contacts = cand
    state.bellyDepth = newBellyDepth
    state.blockedBy = null
  }

  // ---- 5b. Sinkage: soft soil gives way more when wheels slip (slip-sinkage).
  for (let i = 0; i < 4; i++) {
    const onRock = !!state.contacts[i].rockId
    const sinkTarget = onRock ? 0 : terrain.sinkBase + terrain.sinkSlipGain * state.wheels[i].slip
    state.sink[i] = approach(state.sink[i], sinkTarget, 0.12 * dt)
    state.wheels[i].sink = onRock ? 0 : state.sink[i]
  }

  // ---- 6. Body on springs: chase the pose defined by the four wheel contacts.
  const rest = fitBody(state.contacts, robot)
  const w = 2 * Math.PI * cfg.bodyFrequencyHz
  const z2 = 2 * cfg.bodyDampingRatio * w
  const b = state.body
  b.vy += (w * w * (rest.y - b.y) - z2 * b.vy) * dt
  b.vPitch += (w * w * (rest.pitch - b.pitch) - z2 * b.vPitch) * dt
  b.vRoll += (w * w * (rest.roll - b.roll) - z2 * b.vRoll) * dt
  b.y += b.vy * dt
  b.pitch += b.vPitch * dt
  b.roll += b.vRoll * dt
  updateSuspension(state, cfg)

  // ---- 7. Status
  if (!blockedBy) {
    const onRock = state.contacts.some((c, i) => c.rockId && state.wheels[i].grounded)
    if (Math.abs(state.wheelSpeed) < 0.005 && Math.abs(state.yawRate) < 0.005) state.status = 'stopped'
    else if (onRock) state.status = 'climbing'
    else state.status = state.slip > 0.3 ? 'slipping' : 'driving'
  }
  return state
}
