import { randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { networkInterfaces } from 'node:os'
import { acceptWebSocket } from './webSocket.js'

// Relay between a simulator tab (the "desktop") and one phone.
//
// Local (vitePlugin.js): the desktop connects through the web server that serves the simulator. Phones use a
// separate port that offers only the controller page and opens only while a session exists.
// Online (server.js): one public server takes both, so the phone may be on any network.
//
//   token   in the QR code: works once, for QR_LIFETIME
//   key     given to the phone that used the token: lets the same phone come back after a short network drop
//
// The desktop owns the armed and emergency-stop states; this relay only checks and forwards messages.

export const DESKTOP_PATH = '/__rc'
const PHONE_PATH = '/rc'
const PHONE_PORT = 5180

export const LIMITS = {
  qrLifetime: 120_000, // ms to scan the code
  reconnect: 20_000, // ms a dropped phone may take to come back
  session: 60 * 60_000, // ms a session lasts at most
  join: 5_000, // ms a new connection has to identify itself
  sockets: 100, // connections of each kind at the same time
}

const PHONE_FILES = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/style.css': ['style.css', 'text/css; charset=utf-8'],
}
const PHONE_HEADERS = {
  'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'self'; connect-src 'self' ws: wss:; img-src data:; frame-ancestors 'none'",
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
}

const secret = () => randomBytes(24).toString('base64url')
const unit = (v) => (Number.isFinite(v) ? Math.min(1, Math.max(-1, v)) : 0)
const text = (v) => String(v ?? '').slice(0, 40)

/** IPv4 addresses a phone can reach, Wi-Fi first and virtual adapters last. */
function lanAddresses() {
  const rank = (name) => (/vethernet|virtual|vmware|vbox|wsl|docker|vpn|tun|tap/i.test(name) ? 2 : /wi-?fi|wlan|wireless/i.test(name) ? 0 : 1)
  return Object.entries(networkInterfaces())
    .flatMap(([name, list]) => list.filter((a) => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')).map((a) => ({ name, address: a.address })))
    .sort((a, b) => rank(a.name) - rank(b.name))
}

export function createRcHub({ limits = LIMITS, port = PHONE_PORT, online = false } = {}) {
  const sessions = new Set()
  const phones = new Set()
  const desktops = new Set()
  let phoneServer = null // Promise of the listening server

  /** The controller page. */
  async function servePage(req, res) {
    const file = PHONE_FILES[req.url.split('?')[0]]
    if (!file || req.method !== 'GET') return res.writeHead(404, PHONE_HEADERS).end()
    try {
      const body = await readFile(new URL(`./phone/${file[0]}`, import.meta.url))
      res.writeHead(200, { ...PHONE_HEADERS, 'Content-Type': file[1] }).end(body)
    } catch {
      res.writeHead(500, PHONE_HEADERS).end()
    }
  }

  function upgradePhone(req, socket, head) {
    if (req.url !== PHONE_PATH || phones.size >= limits.sockets) return socket.destroy()
    const ws = acceptWebSocket(req, socket, head)
    if (ws) servePhone(ws)
  }

  function upgradeDesktop(req, socket, head, allowed) {
    if (desktops.size >= limits.sockets) return socket.destroy()
    const ws = acceptWebSocket(req, socket, head, allowed)
    if (ws) serveDesktop(ws)
  }

  function openPhoneServer() {
    phoneServer ??= new Promise((resolve, reject) => {
      const server = createServer(servePage)
      server.on('upgrade', upgradePhone)
      server.once('error', (e) => {
        if (e.code === 'EADDRINUSE' && port) return server.listen(0) // any free port
        phoneServer = null
        reject(e)
      })
      server.on('listening', () => resolve(server))
      server.listen(port)
    })
    return phoneServer
  }

  function closePhoneServerIfIdle() {
    if (sessions.size || !phoneServer) return
    const closing = phoneServer
    phoneServer = null
    closing.then((server) => {
      server.close()
      server.closeIdleConnections()
    }, () => {})
  }

  function end(session, reason) {
    if (!sessions.delete(session)) return
    clearTimeout(session.timer)
    clearTimeout(session.limit)
    session.desktop.send({ t: 'ended', reason })
    session.phone?.send({ t: 'ended', reason })
    session.phone?.close()
    closePhoneServerIfIdle()
  }

  function expireIn(session, ms, reason) {
    clearTimeout(session.timer)
    session.timer = setTimeout(() => end(session, reason), ms)
  }

  function serveDesktop(ws) {
    desktops.add(ws)
    let session = null
    const timer = setTimeout(() => !session && ws.close(), limits.join)
    let gone = false
    const live = () => session && sessions.has(session)
    ws.onMessage = async (m) => {
      if (m.t === 'create') {
        const previous = session
        const created = { token: secret(), key: null, desktop: ws, phone: null, robot: { id: text(m.robot?.id), name: text(m.robot?.name) } }
        session = created
        sessions.add(created)
        if (previous) end(previous, 'replaced') // after adding the new one, so the phone port stays open
        try {
          // Online the phone uses the address of this server, which the simulator already knows
          const local = online ? {} : { port: (await openPhoneServer()).address().port, addresses: lanAddresses() }
          if (gone || !sessions.has(created)) return
          expireIn(created, limits.qrLifetime, 'expired')
          created.limit = setTimeout(() => end(created, 'timeLimit'), limits.session)
          ws.send({ t: 'session', token: created.token, ...local, lifetime: limits.qrLifetime })
        } catch {
          end(created, 'server')
        }
      } else if (m.t === 'end' && live()) end(session, 'desktopLeft')
      else if (m.t === 'state' && live()) session.phone?.send(m)
    }
    ws.onClose = () => {
      gone = true
      clearTimeout(timer)
      desktops.delete(ws)
      if (live()) end(session, 'desktopLeft')
    }
  }

  function servePhone(ws) {
    phones.add(ws)
    let session = null
    const mine = () => session?.phone === ws && sessions.has(session)
    const timer = setTimeout(() => !session && ws.close(), limits.join)

    ws.onMessage = (m) => {
      if (!session) {
        const wanted = typeof m.secret === 'string' ? m.secret : ''
        session = [...sessions].find((s) => wanted && (m.t === 'join' ? s.token === wanted : m.t === 'resume' && s.key === wanted))
        if (!session) {
          ws.send({ t: 'ended', reason: 'invalid' })
          return ws.close()
        }
        session.token = null // one phone per code
        session.key ??= secret()
        clearTimeout(session.timer)
        const previous = session.phone // the same phone, after a reload
        session.phone = ws
        previous?.close()
        ws.send({ t: 'welcome', key: session.key, robot: session.robot })
        session.desktop.send({ t: 'phone', connected: true })
        return
      }
      if (!mine()) return
      if (m.t === 'input') session.desktop.send({ t: 'input', lx: unit(m.lx), ly: unit(m.ly), rx: unit(m.rx), ry: unit(m.ry), speed: unit(m.speed) })
      else if (m.t === 'tx') session.desktop.send({ t: 'tx', control: text(m.control), value: text(m.value) })
      else if (m.t === 'arm') session.desktop.send({ t: 'arm', on: m.on === true })
      else if (m.t === 'estop' || m.t === 'release') session.desktop.send({ t: m.t })
      else if (m.t === 'bye') end(session, 'phoneLeft')
    }
    ws.onClose = () => {
      clearTimeout(timer)
      phones.delete(ws)
      if (!mine()) return
      session.phone = null
      session.desktop.send({ t: 'phone', connected: false })
      expireIn(session, limits.reconnect, 'connectionLost')
    }
  }

  return {
    /** Accepts simulator tabs on an existing HTTP server. */
    attach(httpServer) {
      httpServer.on('upgrade', (req, socket, head) => {
        if (req.url !== DESKTOP_PATH) return // e.g. Vite's own connection
        upgradeDesktop(req, socket, head)
      })
    },
    /** Online: one server for the controller page, phones and simulator tabs. allowed(req) checks the tab's web site. */
    createOnlineServer(allowed) {
      const server = createServer((req, res) => (req.url === '/health' ? res.writeHead(200, PHONE_HEADERS).end('ok') : servePage(req, res)))
      server.on('upgrade', (req, socket, head) => {
        if (req.url === DESKTOP_PATH) upgradeDesktop(req, socket, head, allowed)
        else upgradePhone(req, socket, head)
      })
      return server
    },
    close: () => [...sessions].forEach((s) => end(s, 'desktopLeft')),
  }
}
