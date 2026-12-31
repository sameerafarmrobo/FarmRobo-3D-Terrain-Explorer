import { createStore, driveManually, simControls } from '../sim/simStore.js'
import { isField } from '../fields/fieldSetup.js'
import { speedOf, SPEED_MODES } from '../sim/speedModes.js'

// The Skydroid T12 transmitter of the R5 (Agri version) with the part of the FarmRobo app that belongs to it.
// Source: R5 manual, section 3.3. Nothing here that the manual does not describe, except where marked ASSUMED.
// The panel, the keyboard and the phone all work on this one state.

export const usesTransmitter = (robot) => robot === 'r5'

const POSITIONS = {
  E: ['up', 'down'],
  F: ['up', 'down'],
  G: ['left', 'middle', 'right'], // cruise, medium, high
  H: ['left', 'middle', 'right'], // actuator up, stop, down
  app: ['manual', 'cruise'],
}

const START = {
  armed: false, // button A
  tool: false, // button C
  lights: false, // button D
  E: 'up',
  F: 'up',
  G: 'middle',
  H: 'middle',
  app: 'manual', // mode chosen in the FarmRobo app
  cruiseSpeed: 50, // % of the maximum speed, set in the app
  /** ready | left (the throttle stick ended it) | rearmed (now G has to go from the middle to the left) */
  cruise: 'ready',
  locked: false, // emergency stop
}

export const transmitter = createStore(START)

export function arm() {
  const { locked, cruise } = transmitter.get()
  if (locked) return
  driveManually()
  transmitter.set({ armed: true, cruise: cruise === 'left' ? 'rearmed' : cruise })
}

/** ASSUMED: the tool stops as well, and only runs while the robot is armed. */
export const disarm = () => transmitter.set({ armed: false, tool: false })

/** Emergency stop on or off. After it the robot must be armed again. */
export const lockTransmitter = (locked) => transmitter.set({ locked, armed: false, tool: false })

/** Moves one control. Values from a phone arrive here unchecked. */
export function operate(control, value) {
  const t = transmitter.get()
  if (control === 'A') return t.armed ? disarm() : arm()
  if (control === 'C') return t.armed && transmitter.set({ tool: !t.tool })
  if (control === 'D') return transmitter.set({ lights: !t.lights })
  if (control === 'cruiseSpeed') {
    const speed = Number(value)
    if (Number.isFinite(speed)) transmitter.set({ cruiseSpeed: Math.min(100, Math.max(0, Math.round(speed))) })
    return
  }
  if (!Object.hasOwn(POSITIONS, control) || !POSITIONS[control].includes(value) || (t[control] === value && control !== 'G')) return
  const patch = { [control]: value }
  if (control === 'G') {
    // From the right the switch passes the middle, so any move to the left counts as "middle to left"
    if (value === 'left' && t.G !== 'left' && t.cruise === 'rearmed') patch.cruise = 'ready'
    simControls.set({ speedMode: value === 'right' ? 'high' : 'medium' })
  }
  transmitter.set(patch)
  if (isCruising()) driveManually()
}

/** Speed mode from the control bar. Slow is a simulator setting: switch G has no position for it. */
export function setSpeedMode(speedMode) {
  if (usesTransmitter(simControls.get().robot)) operate('G', speedMode === 'high' ? 'right' : 'middle')
  simControls.set({ speedMode })
}

const canMove = ({ armed, locked, E, F }) => armed && !locked && E === 'up' && F === 'up'

export function isCruising(t = transmitter.get()) {
  return canMove(t) && t.G === 'left' && t.app === 'cruise' && t.cruise === 'ready'
}

/** Sticks { throttle, steer } -> what the robot does with them. */
export function transmitterInput(input) {
  const t = transmitter.get()
  if (!canMove(t)) return { throttle: 0, steer: 0 }
  if (!isCruising(t)) return input
  if (!input.throttle) return { throttle: t.cruiseSpeed / 100, steer: input.steer }
  transmitter.set({ cruise: 'left' })
  return input
}

/** Speed (km/h) of full throttle in manual driving. Cruise speed is a share of its own limit. */
export function manualSpeed({ robot, speedMode }) {
  return speedOf(robot, usesTransmitter(robot) && isCruising() ? 'cruise' : speedMode)
}

/** One line on what the robot will do, or why it does not move. */
export function transmitterMessage(t, { robot, speedMode, mode, running, terrain }) {
  if (t.locked) return 'Emergency stop is on'
  if (mode === 'course' && running) return `${isField(terrain) ? 'Autonomous work' : 'Test path'} is driving. A takes over.`
  if (!t.armed) return 'Disarmed. Press A to arm.'
  if (!running) return 'Paused. Press Start.'
  const down = ['E', 'F'].filter((s) => t[s] === 'down')
  if (down.length) return `${down.join(' and ')} must be fully up, or the robot will not move`
  if (isCruising(t)) return `Cruising at ${((t.cruiseSpeed / 100) * speedOf(robot, 'cruise')).toFixed(1)} km/h`
  if (t.G === 'left' && t.app === 'manual') return 'No cruise: the app is in Manual mode'
  if (t.G === 'left') return 'Cruise ended. To resume: A off, A on, then G from middle to left'
  return `Armed. ${SPEED_MODES[speedMode]}, up to ${speedOf(robot, speedMode)} km/h`
}

// The test path drives by itself, and a robot put back at the start must not set off again: both disarm.
let { robot, resetCount } = simControls.get()
simControls.subscribe(() => {
  const c = simControls.get()
  if (c.robot !== robot) transmitter.set({ ...START, locked: transmitter.get().locked })
  else if (transmitter.get().armed && (c.mode === 'course' || c.resetCount !== resetCount)) disarm()
  ;({ robot, resetCount } = c)
})
