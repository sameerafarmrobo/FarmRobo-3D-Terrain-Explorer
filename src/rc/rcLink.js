import { loadRobot } from '../explorer/data/robotDataSource.js'
import { inspect } from '../inspect/inspectStore.js'
import { createStore, driveManually, simControls, simTelemetry } from '../sim/simStore.js'
import { arm, disarm, lockTransmitter, operate, transmitter, transmitterMessage, usesTransmitter } from '../transmitter/transmitter.js'
import { isNeutral, ramp, sticksToDrive, sticksToTransmitter } from './sticks.js'

// Desktop end of the phone remote control. The relay is rc-server/rcHub.js, started with the web server or online.
// The armed and emergency-stop states live here, next to the robot, so they hold whatever the phone does.
// The R5 is armed on its transmitter (src/transmitter); `armed` here then means that the phone has control too.

const SIGNAL_TIMEOUT = 500 // ms without a message from the phone (it sends every 50 ms) before the robot stops
const WAKE_TIME = 90_000 // ms to keep trying: a free online server sleeps when unused and needs about a minute
const RETRY = 2000 // ms

/** Address of the online relay (rc-server/server.js), or null to use the one inside the Vite server. */
function onlineServer() {
  const address = import.meta.env.VITE_RC_SERVER?.trim()
  if (!address) return null
  try {
    return new URL(address.includes('://') ? address : `https://${address}`)
  } catch {
    console.error(`VITE_RC_SERVER is not a web address: ${address}`)
    return null
  }
}
const ONLINE = onlineServer()
export const isOnline = !!ONLINE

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
let extended = 0 // the lastMessage that was moved after a long frame
let halt = false // stop the robot at once in the next frame

const send = (data) => socket?.readyState === WebSocket.OPEN && socket.send(JSON.stringify(data))

const onTransmitter = () => usesTransmitter(simControls.get().robot)
const drive = () => (onTransmitter() ? sticksToTransmitter : sticksToDrive)(sticks)

function letGo() {
  if (rc.get().armed) {
    halt = true
    if (onTransmitter()) disarm()
  }
  sticks = NEUTRAL
  steer = 0
}

const inView = () => !document.hidden && inspect.get().view === 'terrain'

function sendState() {
  if (rc.get().phase !== 'connected') return
  const { armed, estop } = rc.get()
  const { status, speed, terrain } = simTelemetry.get()
  const c = simControls.get()
  const { mode, running } = c
  const t = onTransmitter() ? { transmitter: transmitter.get(), message: transmitterMessage(transmitter.get(), c) } : {}
  // The simulation has no battery model, so there is no charge to report.
  send({ t: 'state', armed, estop, status, speed, terrain, mode, running, inView: inView(), battery: null, ...t })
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
    const links = ONLINE
      ? [{ name: 'Internet', address: ONLINE.host, url: `${ONLINE.origin}/#${token}` }]
      : addresses.map(({ name, address }) => ({ name, address, url: `http://${address}:${port}/#${token}` }))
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
    if (armed && !estop && wasNeutral && !isNeutral(m)) driveManually()
  },
  arm({ on }) {
    const ready = !rc.get().estop && inView() && isNeutral(sticks)
    if (on && !ready) return sendState()
    if (onTransmitter()) return on ? arm() : disarm()
    rc.set({ armed: on })
    if (on) driveManually()
    sendState()
  },
  tx({ control, value }) {
    if (onTransmitter() && inView() && control !== 'A') operate(control, value) // A comes as `arm`
  },
  estop: () => emergencyStop(),
  release: () => releaseEmergencyStop(),
  ended: ({ reason }) => finish('ended', reason),
}

/** Asks for a new session and QR code; an earlier session ends. */
export async function openRemote() {
  finish('opening', null)
  const robot = await loadRobot(simControls.get().robot)
  if (rc.get().phase !== 'opening' || socket) return
  rc.set({ robot: { id: robot.id, name: robot.name } })
  connect(performance.now() + (ONLINE ? WAKE_TIME : 0))
}

function connect(retryUntil) {
  const { protocol, host } = ONLINE ?? window.location
  const ws = new WebSocket(`${protocol === 'https:' ? 'wss' : 'ws'}://${host}/__rc`)
  socket = ws
  ws.onopen = () => send({ t: 'create', robot: rc.get().robot })
  ws.onmessage = (e) => {
    if (ws !== socket) return
    const m = JSON.parse(e.data)
    receive[m.t]?.(m)
  }
  ws.onclose = () => {
    if (ws !== socket) return
    if (rc.get().phase !== 'opening') finish('ended', 'server')
    else if (performance.now() < retryUntil) setTimeout(() => ws === socket && connect(retryUntil), RETRY)
    else finish('unavailable', null)
  }
}

export function closeRemote() {
  send({ t: 'end' })
  finish('off', null)
}

export function emergencyStop() {
  letGo()
  lockTransmitter(true)
  rc.set({ estop: true, armed: false })
  sendState()
}

export function releaseEmergencyStop() {
  lockTransmitter(false)
  rc.set({ estop: false })
  sendState()
}

/** Once per frame, before the vehicle moves. Returns true when the robot must stand still at once. */
export function updateRemote(delta, now = performance.now()) {
  const { armed, estop } = rc.get()
  // After a long frame the messages are still queued: give them a moment before calling it a lost signal.
  // Only once per message, or a slow computer would never notice the loss.
  if (now - lastFrame > 200 && lastMessage !== extended) extended = lastMessage = Math.max(lastMessage, now - SIGNAL_TIMEOUT / 2)
  lastFrame = now
  if (armed && now - lastMessage > SIGNAL_TIMEOUT) {
    letGo()
    rc.set({ armed: false })
    sendState()
  }
  steer = rc.get().armed ? ramp(steer, drive().steer, delta) : 0
  // A lost phone does not stop what somebody at the desktop started: only its own driving.
  const stop = estop || (halt && simControls.get().mode === 'manual')
  halt = false
  return stop
}

/** Driver input from the phone, as readKeyboard() gives it for the keyboard. */
export function readRemote() {
  return rc.get().armed ? { throttle: drive().throttle, steer } : { throttle: 0, steer: 0 }
}

simTelemetry.subscribe(sendState)
transmitter.subscribe(() => {
  const { phase, armed } = rc.get()
  const control = transmitter.get().armed && phase === 'connected'
  if (onTransmitter() && armed !== control) {
    lastMessage = performance.now()
    rc.set({ armed: control })
  }
  sendState()
})
document.addEventListener('visibilitychange', sendState)
inspect.subscribe(sendState)
