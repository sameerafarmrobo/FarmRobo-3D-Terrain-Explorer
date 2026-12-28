import { Suspense, useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { SIM_ROBOT } from '../robot/simRobot.js'
import { simControls, useStore } from '../sim/simStore.js'
import { sampleGround, sampleSurface } from '../sim/surface.js'
import { clearFieldWork, laySoil, ROW_STEP, soilRow } from './fieldWork.js'
import { regrowGrass } from './grassField.js'
import { pieces, once, TOOL_COLORS as C } from './buildGeometry.js'
import Parts from './Parts.jsx'
import { toolMotion } from './toolMotion.js'
import { soilColor, workGrass } from './toolWork.js'
import { TOOLS } from './toolRegistry.js'
import { tools } from './toolStore.js'

const LIFT_LIMITS = [-0.12, 0.34] // m the linkage can lower / raise a tool
const REVERSE_LIFT = 0.14
const ROCK_CLEARANCE = 0.12
const LINK_X = 0.2 // headstock distance behind the hitch plate (all linkage tools)
const LINKS = [
  { hitchY: 0.455, toolY: 0.37, z: -0.115 },
  { hitchY: 0.455, toolY: 0.37, z: 0.115 },
  { hitchY: 0.59, toolY: 0.6, z: 0 },
]

const linkParts = once(() =>
  pieces()
    .box([LINK_X, 0.034, 0.02], [-LINK_X / 2, 0, 0], C.black)
    .cyl(0.024, 0.032, [0, 0, 0], 'z', C.dark)
    .cyl(0.024, 0.032, [-LINK_X, 0, 0], 'z', C.dark)
    .cyl(0.009, 0.06, [0, 0, 0], 'z', C.steel, { finish: 'metal' })
    .cyl(0.009, 0.06, [-LINK_X, 0, 0], 'z', C.steel, { finish: 'metal' })
    .build(),
)

const hit = { rockId: null }

/** Lift (m) that keeps the tool on the soil, or carries it over a rock in its way. */
function groundLift(mount, { halfWidth, front, back }) {
  let soil = 0
  let n = 0
  let rock = -Infinity
  for (let x = front; x >= back - 1e-6; x -= (front - back) / 4) {
    for (const f of [-1, -0.5, 0, 0.5, 1]) {
      const p = mount.localToWorld(new THREE.Vector3(x, 0, f * halfWidth))
      soil += sampleGround(p.x, p.z) - p.y
      n++
      const top = sampleSurface(p.x, p.z, hit) - p.y
      if (hit.rockId) rock = Math.max(rock, top)
    }
  }
  soil /= n
  const overRock = rock > soil + 0.02
  return { lift: overRock ? rock + ROCK_CLEARANCE : soil, overRock }
}

/**
 * Rear mounting position of the robot. Rendered inside the robot, it holds the active tool:
 * origin on the ground below the rear face of the hitch plate, -X pointing backwards.
 * Linkage tools follow the ground and are raised over rocks and in reverse.
 */
function MountedTool({ tool }) {
  const { Model, Carrier, work, follow } = tool
  const mount = useRef()
  const lifted = useRef()
  const links = useRef([])
  const memory = useRef({ last: null, lift: null, sinceRow: 0, row: null, reversing: false })

  useFrame((_, delta) => {
    const state = memory.current
    const m = mount.current
    const dt = Math.min(delta, 0.1)
    const origin = m.localToWorld(new THREE.Vector3())
    const ahead = m.localToWorld(new THREE.Vector3(1, 0, 0)).sub(origin).setY(0).normalize()
    const last = state.last ?? origin
    const moved = origin.clone().sub(last)
    const jumped = moved.length() > 0.5 // robot was reset
    const step = jumped ? 0 : moved.dot(ahead)
    const travel = jumped ? 0 : Math.hypot(moved.x, moved.z)
    state.last = origin
    const speed = dt > 0 ? step / dt : 0
    const moving = dt > 0 && travel / dt > 0.02

    let overRock = false
    if (follow) {
      const target = groundLift(m, follow)
      overRock = target.overRock
      if (speed < -0.02) state.reversing = true
      else if (speed > 0.02) state.reversing = false
      const goal = THREE.MathUtils.clamp(target.lift + (state.reversing ? REVERSE_LIFT : 0), ...LIFT_LIMITS)
      state.lift = state.lift === null || jumped ? goal : goal + (state.lift - goal) * Math.exp(-dt * (goal > state.lift ? 14 : 7))
      lifted.current.position.y = state.lift
      LINKS.forEach(({ hitchY, toolY }, i) => {
        const rise = hitchY - (toolY + state.lift)
        links.current[i].rotation.z = Math.atan2(rise, LINK_X)
        links.current[i].scale.x = Math.hypot(rise, LINK_X) / LINK_X
      })
    }

    const lowered = (!overRock || work?.offGround) && !state.reversing
    const smooth = (from, to, rate) => to + (from - to) * Math.exp(-dt * rate)
    toolMotion.dt = dt
    toolMotion.step = step
    toolMotion.power = smooth(toolMotion.power, moving ? 1 : 0, 5)
    toolMotion.engaged = lowered ? smooth(toolMotion.engaged, 1, 10) : 0
    if (!work) return

    if (jumped || !lowered) state.row = null
    if (step <= 0 || !moving || !lowered) return
    const terrain = simControls.get().terrain
    const c = {
      at: (x, y, z) => lifted.current.localToWorld(new THREE.Vector3(x, y, z)),
      dirX: ahead.x, dirZ: ahead.z, speed, dt, terrain,
    }
    work.everyFrame?.(c)
    state.sinceRow += travel
    if (state.sinceRow < ROW_STEP) return
    state.sinceRow = 0
    const p = c.at(work.workX, 0, 0)
    const row = soilRow(p.x, p.z, c.dirX, c.dirZ, work.halfWidth, soilColor(terrain, work.soil.kind), toolMotion.engaged, work.soil.profile)
    if (state.row) laySoil(state.row, row)
    state.row = row
    if (work.grass !== undefined) workGrass(c, work)
    work.everyRow?.(c)
  }, -2.5) // after the robot is posed (-3), before the tools' moving parts (0)

  return (
    <group ref={mount} name="toolMount" position={[SIM_ROBOT.rearHitch.x, 0, 0]}>
      {follow &&
        LINKS.map(({ hitchY, z }, i) => (
          <group key={i} ref={(g) => { links.current[i] = g }} position={[0, hitchY, z]}>
            <Parts of={linkParts()} />
          </group>
        ))}
      <group ref={lifted}>
        <Suspense fallback={null}>
          <Model />
        </Suspense>
      </group>
      {Carrier && (
        <group position={[-SIM_ROBOT.rearHitch.x, 0, 0]}>
          <Carrier />
        </group>
      )}
    </group>
  )
}

export default function ToolMount() {
  const { activeId } = useStore(tools)
  const { resetCount } = useStore(simControls)

  // Reset or another terrain: a fresh field.
  useEffect(() => {
    clearFieldWork()
    regrowGrass()
  }, [resetCount])

  useEffect(() => {
    toolMotion.power = 0
    toolMotion.engaged = 0
  }, [activeId])

  return activeId ? <MountedTool key={activeId} tool={TOOLS[activeId]} /> : null
}
