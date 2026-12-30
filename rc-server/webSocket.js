import { createHash } from 'node:crypto'

// Minimal WebSocket server side (RFC 6455) for small JSON messages, so the project needs no extra package.
// Browsers never split messages this small, so split or binary messages close the connection.

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'
const MAX_MESSAGE = 4096 // bytes
const [TEXT, CLOSE, PING, PONG] = [0x1, 0x8, 0x9, 0xa]

function frame(opcode, payload) {
  const n = payload.length
  const head = n < 126 ? Buffer.from([0x80 | opcode, n]) : Buffer.from([0x80 | opcode, 126, n >> 8, n & 255])
  return Buffer.concat([head, payload])
}

/** Pages of other web sites may not open a connection. Browsers always send an Origin. */
export function sameOrigin({ headers }) {
  if (!headers.origin) return true
  try {
    return new URL(headers.origin).host === headers.host
  } catch {
    return false
  }
}

/**
 * Answers an HTTP upgrade request. Returns { send(object), close(), onMessage, onClose } or null if refused.
 * onClose is called exactly once, also when the network drops.
 */
export function acceptWebSocket(req, socket, head, allowed = sameOrigin) {
  const key = req.headers['sec-websocket-key']
  if (!key || req.headers['sec-websocket-version'] !== '13' || !allowed(req)) {
    socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
    return null
  }
  const accept = createHash('sha1').update(key + GUID).digest('base64')
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`)
  socket.setTimeout(0)
  socket.setNoDelay(true) // joystick values must not wait to be bundled

  let buffer = Buffer.alloc(0)
  let open = true
  const ws = {
    onMessage: null,
    onClose: null,
    send: (data) => open && socket.write(frame(TEXT, Buffer.from(JSON.stringify(data)))),
    close() {
      if (!open) return
      socket.end(frame(CLOSE, Buffer.from([0x03, 0xe8])))
      closed()
    },
  }
  const closed = () => {
    if (!open) return
    open = false
    ws.onClose?.()
  }

  const read = (chunk) => {
    buffer = buffer.length ? Buffer.concat([buffer, chunk]) : chunk
    while (open && buffer.length >= 2) {
      const opcode = buffer[0] & 0x0f
      let length = buffer[1] & 0x7f
      let at = 2
      if (length === 126) {
        if (buffer.length < 4) return
        length = buffer.readUInt16BE(2)
        at = 4
      }
      const whole = buffer[0] & 0x80
      const masked = buffer[1] & 0x80
      if (!whole || !masked || length > MAX_MESSAGE) return ws.close()
      if (buffer.length < at + 4 + length) return
      const mask = buffer.subarray(at, at + 4)
      const payload = Buffer.from(buffer.subarray(at + 4, at + 4 + length))
      for (let i = 0; i < length; i++) payload[i] ^= mask[i & 3]
      buffer = buffer.subarray(at + 4 + length)

      if (opcode === TEXT) {
        let data
        try {
          data = JSON.parse(payload.toString())
        } catch {
          return ws.close()
        }
        if (data && typeof data === 'object') ws.onMessage?.(data)
      } else if (opcode === PING) socket.write(frame(PONG, payload))
      else if (opcode !== PONG) return ws.close()
    }
  }
  socket.on('data', read)
  socket.on('close', closed)
  socket.on('error', () => socket.destroy())
  if (head?.length) queueMicrotask(() => read(head))
  return ws
}
