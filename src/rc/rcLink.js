import { loadRobot } from '../explorer/data/robotDataSource.js'
import { inspect } from '../inspect/inspectStore.js'
import { createStore, simControls, simTelemetry } from '../sim/simStore.js'
import { isNeutral, ramp, sticksToDrive } from './sticks.js'

// Desktop end of the phone remote control. The relay is rc-server/rcHub.js, started with the web server.
// The armed and emergency-stop states live here, next to the robot, so they hold whatever the phone does.

const SIGNAL_TIMEOUT = 500 // ms without a message from the phone (it sends every 50 ms) before the robot stops
const NEUTRAL = { lx: 0, ly: 0, rx: 0, ry: 0, speed: 0 }

const OFF = { phase: 'off', reason: null, robot: null, links: [], expiresAt: 0, armed: false }

/**
 * phase: off | opening | waiting (code shown) | connected | lost (phone may return) | ended | unavailable
 * reason: why it ended. estop stays set until released, also without a phone.
 */
export const rc = createStore({ ...OFF, estop: false })

let socket = null
let sticks = NEUTRAL
let steer = 0
let lastMessage = 0
let lastFrame = 0
let halt = false // stop the robot at once in the next frame

const send = (data) => socket?.readyState === WebSocket.OPEN && socket.send(JSON.stringify(data))

/** The phone takes the wheel, like a press of a drive key does. */
function takeOver() {
  const c = simControls.get()
  if (c.mode !== 'manual' || !c.running) simControls.set({ mode: 'manual', running: true })
}

function letGo() {
  if (rc.get().armed) halt = true
  sticks = NEUTRAL
  steer = 0
}

const inView = () => !document.hidden && inspect.get().view === 'terrain'

function sendState() {
  if (rc.get().phase !== 'connected') return
  const { armed, estop } = rc.get()
  const { status, speed, terrain } = simTelemetry.get()
  const { mode, running } = simControls.get()
  // The simulation has no battery model, so there is no charge to report.
  send({ t: 'state', armed, estop, status, speed, terrain, mode, running, inView: inView(), battery: null })
}

function finish(phase, reason) {
  const old = socket
  socket = null
  letGo()
  rc.set({ ...OFF, phase, reason })
  old?.close()
}

const receive = {
  session({ token, port, addresses, lifetime }) {
    // The token stands after #, so it is never part of a web request.
    const links = addresses.map(({ name, address }) => ({ name, address, url: `http://${address}:${port}/#${token}` }))
    rc.set({ phase: 'waiting', links, expiresAt: Date.now() + lifetime })
  },
  phone({ connected }) {
    letGo()
    lastMessage = performance.now()
    rc.set({ phase: connected ? 'connected' : 'lost', armed: false, links: [] })
    sendState()
  },
  input(m) {
    lastMessage = performance.now()
    const wasNeutral = isNeutral(sticks)
    sticks = m
    const { armed, estop } = rc.get()
    if (armed && !estop && wasNeutral && !isNeutral(m)) takeOver()
  },
  arm({ on }) {
    const ready = !rc.get().estop && inView() && isNeutral(sticks)
    if (on && !ready) return sendState()
    rc.set({ armed: on })
    if (on) takeOver()
    sendState()
  },
  estop: () => emergencyStop(),
  release: () => releaseEmergencyStop(),
  ended: ({ reason }) => finish('ended', reason),
}

/** Asks for a new session and QR code; an earlier session ends. */
export async function openRemote() {
  finish('opening', null)
  const robot = await loadRobot('r1v2')
  if (rc.get().phase !== 'opening' || socket) return
  const ws = new WebSocket(`${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}/__rc`)
  socket = ws
  rc.set({ robot: { id: robot.id, name: robot.name } })
  ws.onopen = () => send({ t: 'create', robot: rc.get().robot })
  ws.onmessage = (e) => {
    if (ws !== socket) return
    const m = JSON.parse(e.data)
    receive[m.t]?.(m)
  }
  ws.onclose = () => {
    if (ws !== socket) return
    if (rc.get().phase === 'opening') finish('unavailable', null)
    else finish('ended', 'server')
  }
}

export function closeRemote() {
  send({ t: 'end' })
  finish('off', null)
}

export function emergencyStop() {
  letGo()
  rc.set({ estop: true, armed: false })
  sendState()
}

export function releaseEmergencyStop() {
  rc.set({ estop: false })
  sendState()
}

/** Once per frame, before the vehicle moves. Returns true when the robot must stand still at once. */
export function updateRemote(delta, now = performance.now()) {
  const { armed, estop } = rc.get()
  // After a long frame the messages are still queued: give them a moment before calling it a lost signal.
  if (now - lastFrame > 200) lastMessage = Math.max(lastMessage, now - SIGNAL_TIMEOUT / 2)
  lastFrame = now
  if (armed && now - lastMessage > SIGNAL_TIMEOUT) {
    letGo()
    rc.set({ armed: false })
    sendState()
  }
  steer = rc.get().armed ? ramp(steer, sticksToDrive(sticks).steer, delta) : 0
  // A lost phone does not stop what somebody at the desktop started: only its own driving.
  const stop = estop || (halt && simControls.get().mode === 'manual')
  halt = false
  return stop
}

/** Driver input from the phone, as readKeyboard() gives it for the keyboard. */
export function readRemote() {
  return rc.get().armed ? { throttle: sticksToDrive(sticks).throttle, steer } : { throttle: 0, steer: 0 }
}

simTelemetry.subscribe(sendState)
document.addEventListener('visibilitychange', sendState)
inspect.subscribe(sendState)
