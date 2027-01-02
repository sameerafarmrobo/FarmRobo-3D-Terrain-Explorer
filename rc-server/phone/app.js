// Phone side of the remote control. It only sends stick positions and requests;
// the simulator decides and reports back what is shown here.

const SEND_INTERVAL = 50 // ms
const RETRY = 1000
const STALE = 1500 // ms without news from the simulator
const STUCK = 3000 // ms without anything getting out, e.g. after a change from Wi-Fi to mobile data

const $ = (id) => document.getElementById(id)
const root = document.querySelector('.rc')
const sticks = { lx: 0, ly: 0, rx: 0, ry: 0 }
let robot = null // last state from the simulator
let robotAt = 0
let ws = null
let joined = false
let sentAt = 0 // last time the connection took a message
let over = false // session ended: only a new QR code helps

const REASONS = {
  invalid: 'This code is no longer valid. Create a new one with the RC button.',
  expired: 'The code has expired. Create a new one with the RC button.',
  connectionLost: 'The connection was lost for too long. Scan a new code.',
  phoneLeft: 'Disconnected. The robot has stopped.',
  desktopLeft: 'The simulator ended the session.',
  timeLimit: 'The session time is over. Scan a new code.',
  replaced: 'A new code was created on the simulator.',
}

// ---- Connection
const fromCode = location.hash.slice(1)
if (fromCode) {
  sessionStorage.removeItem('key')
  history.replaceState(null, '', location.pathname) // the code works once
}

const send = (data) => ws?.readyState === WebSocket.OPEN && ws.send(JSON.stringify(data))

function connect() {
  const key = sessionStorage.getItem('key')
  if (!key && !fromCode) return finish('invalid')
  showLink('connecting')
  const socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/rc`)
  ws = socket
  socket.onopen = () => send(key ? { t: 'resume', secret: key } : { t: 'join', secret: fromCode })
  socket.onmessage = (e) => {
    if (socket !== ws) return
    const m = JSON.parse(e.data)
    if (m.t === 'welcome') {
      sessionStorage.setItem('key', m.key)
      joined = true
      sentAt = performance.now()
      $('name').textContent = `FarmRobo ${m.robot.name}`
      setLayout(m.robot.id)
      $('robot-id').textContent = `Robot ID: ${m.robot.id}`
      showLink('connected')
    } else if (m.t === 'state') {
      robot = m
      robotAt = performance.now()
      render()
    } else if (m.t === 'ended') finish(m.reason)
  }
  socket.onclose = () => socket === ws && !over && reconnect()
}

function reconnect() {
  const old = ws
  ws = null
  joined = false
  robot = null
  center()
  showLink('disconnected')
  old?.close()
  setTimeout(connect, RETRY)
}

function finish(reason) {
  over = true
  joined = false
  robot = null
  sessionStorage.removeItem('key')
  center()
  showLink('disconnected')
  say(REASONS[reason] ?? 'The session has ended. Scan a new code.', true)
  ws?.close()
}

// Sent all the time, also when nothing moves: silence makes the robot stop.
function sendSticks() {
  if (!joined) return
  if (ws.bufferedAmount < 1000) {
    sentAt = performance.now()
    send({ t: 'input', ...sticks, speed: $('limit').value / 100 })
  } else if (performance.now() - sentAt > STUCK) reconnect()
}
setInterval(sendSticks, SEND_INTERVAL)

// ---- Display
let t12 = false // the R5 has its own transmitter, with sticks that work along one axis only
function setLayout(id) {
  t12 = id === 'r5'
  root.classList.toggle('has-t12', t12)
  if (!t12) return
  $('left-label').textContent = 'Forward / reverse'
  $('right-label').textContent = 'Left / right'
}

function renderTransmitter(live) {
  const t = live && robot.transmitter
  $('arm-a').disabled = $('arm').disabled
  $('arm-a').setAttribute('aria-pressed', !!live && robot.armed)
  document.querySelectorAll('[data-control]').forEach((b) => {
    const { control, value, shows } = b.dataset
    b.disabled = !t || !robot.inView || (control === 'C' && !t.armed)
    b.setAttribute('aria-pressed', !!t && (shows ? t[shows] : t[control] === value))
  })
  $('cruise').disabled = !t || t.app !== 'cruise'
  if (!t) return
  if (!$('cruise').matches(':active')) $('cruise').value = t.cruiseSpeed
  $('cruise-value').textContent = `${$('cruise').value}%`
}

const LINK = { connecting: 'Connecting…', connected: 'Connected', disconnected: 'Disconnected' }
const STATUS = {
  ready: 'Ready',
  driving: 'Driving',
  climbing: 'Climbing a rock',
  slipping: 'Wheels slipping',
  blocked: 'Blocked: drive the other way',
  stopped: 'Stopped',
  finished: 'Field complete',
}

function say(message, alert = false) {
  if ($('status').textContent !== message) $('status').textContent = message
  $('status').classList.toggle('alert', alert)
}

function showLink(state) {
  root.dataset.link = state
  $('link').textContent = LINK[state]
  if (state !== 'connected' && !over) say(state === 'connecting' ? 'Connecting to the simulator' : 'Connection lost. The robot has stopped.', state !== 'connecting')
  render()
}

function render() {
  const live = joined && robot
  const armed = !!live && robot.armed
  const estop = !!live && robot.estop
  root.classList.toggle('armed', armed)
  $('arm').disabled = !live || estop || !robot.inView
  $('arm').setAttribute('aria-pressed', armed)
  $('arm-label').textContent = armed ? 'Armed' : 'Disarmed'
  $('estop').disabled = !live
  $('estop').classList.toggle('latched', estop)
  $('estop').textContent = estop ? 'RELEASE' : 'STOP'
  $('leave').disabled = over
  $('speed').textContent = live ? `${robot.speed < -0.005 ? '−' : ''}${Math.abs(robot.speed * 3.6).toFixed(1)} km/h` : '–'
  $('terrain').textContent = live ? robot.terrain[0].toUpperCase() + robot.terrain.slice(1) : '–'
  $('battery').textContent = live ? (robot.battery == null ? 'N/A' : `${Math.round(robot.battery)}%`) : '–'
  if (t12) renderTransmitter(live)
  if (!live) return
  if (estop) say('Emergency stop is on. Tap RELEASE, then arm again.', true)
  else if (!robot.inView || performance.now() - robotAt > STALE) say('Bring the Terrain Simulation back on screen', true)
  else if (t12 && robot.message && !(armed && robot.status === 'blocked')) say(robot.message)
  else if (robot.mode === 'course' && robot.running) say(armed ? 'Autonomous work is driving. Move a stick to take over.' : 'Autonomous work is driving. Arm to take over.')
  else if (!armed) say('Switch to Armed to drive')
  else if (!robot.running) say('Paused. Move a stick to go on.')
  else say(STATUS[robot.status] ?? robot.status, robot.status === 'blocked')
}
setInterval(render, 500)

// ---- Joysticks
const releases = []
function center() {
  releases.forEach((release) => release())
}

function joystick(el, x, y) {
  const knob = el.firstElementChild
  let pointer = null
  const move = (e) => {
    const box = el.getBoundingClientRect()
    const reach = box.width * 0.36
    let dx = (e.clientX - box.left - box.width / 2) / reach
    let dy = (e.clientY - box.top - box.height / 2) / reach
    if (t12 && x === 'lx') dx = 0
    if (t12 && x === 'rx') dy = 0
    const far = Math.hypot(dx, dy)
    if (far > 1) {
      dx /= far
      dy /= far
    }
    sticks[x] = dx
    sticks[y] = -dy
    knob.style.transform = `translate(${dx * reach}px, ${dy * reach}px)`
  }
  const release = () => {
    if (pointer === null) return
    pointer = null
    sticks[x] = sticks[y] = 0
    knob.style.transform = ''
    el.classList.remove('held')
    sendSticks()
  }
  el.addEventListener('pointerdown', (e) => {
    if (pointer !== null) return
    e.preventDefault()
    pointer = e.pointerId
    el.setPointerCapture(pointer)
    el.classList.add('held')
    move(e)
  })
  el.addEventListener('pointermove', (e) => e.pointerId === pointer && move(e))
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(type, (e) => e.pointerId === pointer && release())
  releases.push(release)
}
joystick($('left'), 'lx', 'ly')
joystick($('right'), 'rx', 'ry')

// ---- Buttons
for (const id of ['arm', 'arm-a']) $(id).addEventListener('click', () => send({ t: 'arm', on: !robot?.armed }))
document.querySelectorAll('[data-control]').forEach((b) =>
  b.addEventListener('click', () => send({ t: 'tx', control: b.dataset.control, value: b.dataset.value ?? '' })),
)
$('cruise').addEventListener('input', (e) => {
  $('cruise-value').textContent = `${e.target.value}%`
  send({ t: 'tx', control: 'cruiseSpeed', value: e.target.value })
})
// Stops on touch, not on lift; release needs a full tap.
let stoppedByThisTouch = false
$('estop').addEventListener('pointerdown', () => {
  stoppedByThisTouch = !robot?.estop
  if (!stoppedByThisTouch) return
  center()
  send({ t: 'estop' })
  navigator.vibrate?.(120)
})
$('estop').addEventListener('click', (e) => {
  if (e.detail === 0 && !robot?.estop) send({ t: 'estop' }) // keyboard
  else if (!stoppedByThisTouch) send({ t: 'release' })
  stoppedByThisTouch = false
})
$('limit').addEventListener('input', () => ($('limit-value').textContent = `${$('limit').value}%`))
$('leave').addEventListener('click', () => {
  center()
  send({ t: 'bye' })
  finish('phoneLeft')
})

document.addEventListener('contextmenu', (e) => e.preventDefault())
document.addEventListener('visibilitychange', () => document.hidden && center())
window.addEventListener('blur', center)
window.addEventListener('pagehide', () => {
  center()
  ws?.close()
})
window.addEventListener('pageshow', (e) => e.persisted && location.reload())

connect()
