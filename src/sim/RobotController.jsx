import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import Robot from '../robot/Robot.jsx'
import { bodyOrigin, createVehicleState, haltVehicle, stepVehicle } from './vehicleModel.js'
import { vehicleConfig } from './vehicleConfig.js'
import { COURSE } from './obstacleCourse.js'
import { courseAutopilot } from './autopilot.js'
import { attachKeyboard, readKeyboard } from './keyboardInput.js'
import { closeRemote, rc, readRemote, updateRemote } from '../rc/rcLink.js'
import { driveManually, livePose, simControls, simTelemetry, useStore } from './simStore.js'
import { KMH, speedOf } from './speedModes.js'
import { manualSpeed, transmitterInput, usesTransmitter } from '../transmitter/transmitter.js'
import { readSticks } from '../transmitter/panelSticks.js'
import RobotLights from '../transmitter/RobotLights.jsx'
import { inspect } from '../inspect/inspectStore.js'
import { sampleGround, setActiveTerrain } from './surface.js'
import { TERRAINS } from './terrainTypes.js'
import ToolMount from '../tools/ToolMount.jsx'
import { field, fieldAutopilot, fieldStatus, prepareField, releaseField, sense, share } from '../fields/fieldRun.js'
import { fieldLayout, isField } from '../fields/fieldSetup.js'
import { safeInput } from '../fields/safetyStop.js'
import { addTrackMark, clearTrackMarks, TRACK_SPACING } from './trackMarks.js'

const TELEMETRY_INTERVAL = 0.1 // s
const RAD2DEG = 180 / Math.PI

/** Copies the simulated state onto the robot's scene graph. */
function applyToRobot(robot, s, dimensions) {
  if (!robot?.root) return
  const [ox, oz] = bodyOrigin(s.x, s.z, s.yaw, s.body, dimensions)
  robot.root.position.set(ox, s.body.y, oz)
  robot.root.rotation.set(s.body.roll, s.yaw, s.body.pitch, 'YZX')
  robot.poseWheels(s.wheels)
  livePose.x = s.x
  livePose.y = s.body.y
  livePose.z = s.z
  livePose.yaw = s.yaw
}

const STOP = { throttle: 0, steer: 0 }
const startOf = (terrain) => (isField(terrain) ? fieldLayout(terrain).start : COURSE.start)

/** Emergency stop first, then the autopilot of the test path or the field, or the driver: keyboard before transmitter panel before phone. */
function driverInput(state, { mode, robot }, cfg) {
  if (rc.get().estop) return STOP
  if (mode === 'course') return field ? fieldAutopilot(state, cfg) : courseAutopilot(state)
  if (!field) return handInput(robot)
  releaseField()
  sense(state)
  const { input, stoppedBy } = safeInput(handInput(robot), state, cfg)
  const message = stoppedBy ? `Stopped in front of ${stoppedBy}` : ''
  if (fieldStatus.get().message !== message) fieldStatus.set({ message })
  return input
}

function handInput(robot) {
  const keys = readKeyboard()
  if (!usesTransmitter(robot)) return keys.throttle || keys.steer ? keys : readRemote()
  return transmitterInput([keys, readSticks()].find((i) => i.throttle || i.steer) ?? readRemote())
}

function publishTelemetry(s, mode, cfg) {
  const finished = mode === 'course' && (field ? fieldStatus.get().finished : s.x >= COURSE.finishX)
  simTelemetry.set({
    status: finished && s.status === 'stopped' ? 'finished' : s.status,
    blockedBy: s.blockedBy,
    terrain: s.terrainId,
    speed: s.speed,
    wheelSpeed: s.wheelSpeed,
    slip: s.slip,
    sink: s.wheels.reduce((a, w) => a + w.sink, 0) / 4,
    pitchDeg: s.body.pitch * RAD2DEG,
    rollDeg: s.body.roll * RAD2DEG,
    distance: s.distance,
    progress: field ? share() : Math.min(1, Math.max(0, (s.x - COURSE.start.x) / (COURSE.finishX - COURSE.start.x))),
    finished,
    tracked: !!cfg.robot.tracked,
    suspensionBump: cfg.suspensionBump,
    suspensionDroop: cfg.suspensionDroop,
    wheels: s.wheels.map((w, i) => ({
      id: w.id,
      offset: w.offset,
      grounded: w.grounded,
      rockId: s.contacts[i].rockId,
      slip: w.slip,
      sink: w.sink,
    })),
  })
}

/** Drops a tyre imprint under each wheel every TRACK_SPACING metres on soft ground. */
function layTracks(sim) {
  const s = sim.state
  if (!TERRAINS[s.terrainId]?.trackMarks) return
  for (let i = 0; i < 4; i++) {
    const c = s.contacts[i]
    const last = sim.lastMark[i]
    if (!last) {
      sim.lastMark[i] = { x: c.x, z: c.z }
      continue
    }
    if (Math.hypot(c.x - last.x, c.z - last.z) < TRACK_SPACING) continue
    last.x = c.x
    last.z = c.z
    if (c.rockId || !s.wheels[i].grounded) continue
    // Surface normal from neighbouring ground samples
    const e = 0.08
    const hx = sampleGround(c.x + e, c.z) - sampleGround(c.x - e, c.z)
    const hz = sampleGround(c.x, c.z + e) - sampleGround(c.x, c.z - e)
    const len = Math.hypot(hx, 2 * e, hz)
    addTrackMark(c.x, sampleGround(c.x, c.z) + 0.004, c.z, -hx / len, (2 * e) / len, -hz / len, s.yaw + s.wheels[i].steer)
  }
}

/**
 * Runs the FarmRobo simulation at a fixed rate inside the render loop and
 * drives the robot model. Input comes from the test-path autopilot, the keyboard or a phone.
 */
export default function RobotController() {
  const { robot } = useStore(simControls)
  return <Vehicle key={robot} /> // the key starts each robot afresh
}

function Vehicle() {
  const robotRef = useRef()
  const { robot, resetCount } = useStore(simControls)
  // Simulation state lives in a mutable ref container (not React state): it changes every frame.
  const simRef = useRef(null)
  const getSim = () => {
    if (!simRef.current) {
      const c = simControls.get()
      setActiveTerrain(c.terrain)
      prepareField()
      const cfg = vehicleConfig(c.robot)
      if (!cfg.robot.tracked) cfg.steeringMode = c.steeringMode
      simRef.current = {
        cfg,
        pathSpeed: Math.min(cfg.maxSpeed, speedOf(c.robot, 'autonomous') / KMH),
        state: createVehicleState(startOf(c.terrain), cfg, c.terrain),
        acc: 0,
        sinceTelemetry: 0,
        lastMark: [null, null, null, null],
      }
    }
    return simRef.current
  }

  // Reset (also triggered by a terrain change): rebuild the vehicle at the start on the current terrain.
  useEffect(() => {
    if (resetCount === 0) return
    const sim = getSim()
    const terrain = simControls.get().terrain
    setActiveTerrain(terrain)
    prepareField()
    sim.state = createVehicleState(startOf(terrain), sim.cfg, terrain)
    sim.acc = 0
    sim.lastMark = [null, null, null, null]
    clearTrackMarks()
    applyToRobot(robotRef.current, sim.state, sim.cfg.robot)
    publishTelemetry(sim.state, simControls.get().mode, sim.cfg)
  }, [resetCount])

  // Keyboard: pressing a drive key switches to manual driving and starts the simulation.
  useEffect(
    () =>
      attachKeyboard(driveManually, () => inspect.get().view === 'terrain'),
    [],
  )

  useEffect(() => closeRemote, [])

  useEffect(() => {
    const sim = getSim()
    applyToRobot(robotRef.current, sim.state, sim.cfg.robot)
    publishTelemetry(sim.state, simControls.get().mode, sim.cfg)
  }, [])

  useFrame((_, delta) => {
    const sim = getSim()
    const controls = simControls.get()
    const s = sim.state
    const dt = 1 / sim.cfg.physicsHz
    sim.cfg.maxSpeed = controls.mode === 'manual' ? manualSpeed(controls) / KMH : sim.pathSpeed
    // Autonomous field work turns on the spot between the passes
    sim.cfg.steeringMode = sim.cfg.robot.tracked || (field && controls.mode === 'course') ? 'skid' : controls.steeringMode
    if (updateRemote(delta)) haltVehicle(s)

    if (controls.running) {
      sim.acc += Math.min(delta, 0.1) // avoid a burst of steps after a stall/tab switch
      while (sim.acc >= dt) {
        stepVehicle(s, driverInput(s, controls, sim.cfg), dt, sim.cfg)
        layTracks(sim)
        sim.acc -= dt
      }
      // Test path or field complete: stop the simulation once the robot has come to rest.
      if (controls.mode === 'course' && (field ? fieldStatus.get().finished : s.x >= COURSE.finishX) && s.status === 'stopped') {
        simControls.set({ running: false })
      }
    }

    applyToRobot(robotRef.current, s, sim.cfg.robot)

    sim.sinceTelemetry += delta
    if (sim.sinceTelemetry >= TELEMETRY_INTERVAL) {
      sim.sinceTelemetry = 0
      publishTelemetry(s, controls.mode, sim.cfg)
    }
  }, -3) // before the follow camera (-2) and OrbitControls (-1)

  return (
    <Robot id={robot} ref={robotRef} {...COURSE.start}>
      <ToolMount />
      {usesTransmitter(robot) && <RobotLights />}
    </Robot>
  )
}
