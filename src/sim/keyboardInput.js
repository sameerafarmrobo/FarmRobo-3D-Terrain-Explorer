// Keyboard driving: W/S or ↑/↓ = forward/reverse, A/D or ←/→ = steer left/right.

const pressed = new Set()
const KEYS = {
  forward: ['KeyW', 'ArrowUp'],
  reverse: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
}
const DRIVE_CODES = new Set(Object.values(KEYS).flat())

export const isTyping = (e) => {
  const t = e.target
  return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)
}

/**
 * Start listening. `onDriveKey` fires when a drive key is first pressed.
 * Keys are ignored while `isEnabled()` is false. Returns a cleanup function.
 */
export function attachKeyboard(onDriveKey, isEnabled = () => true) {
  const down = (e) => {
    if (!DRIVE_CODES.has(e.code) || isTyping(e) || !isEnabled()) return
    e.preventDefault()
    if (!pressed.has(e.code)) {
      pressed.add(e.code)
      onDriveKey?.()
    }
  }
  const up = (e) => pressed.delete(e.code)
  const clear = () => pressed.clear()
  window.addEventListener('keydown', down)
  window.addEventListener('keyup', up)
  window.addEventListener('blur', clear)
  return () => {
    window.removeEventListener('keydown', down)
    window.removeEventListener('keyup', up)
    window.removeEventListener('blur', clear)
    pressed.clear()
  }
}

const any = (codes) => codes.some((c) => pressed.has(c))

/** Current driver input from the keyboard: { throttle, steer } in −1..1. */
export function readKeyboard() {
  return {
    throttle: (any(KEYS.forward) ? 1 : 0) - (any(KEYS.reverse) ? 1 : 0),
    steer: (any(KEYS.left) ? 1 : 0) - (any(KEYS.right) ? 1 : 0),
  }
}

/**
 * On-screen drive buttons (touch screens) press the same virtual keys as the keyboard,
 * so readKeyboard() sees them exactly like W/A/S/D.
 */
export function pressVirtualKey(action, down) {
  const code = KEYS[action]?.[0]
  if (!code) return
  if (down) pressed.add(code)
  else pressed.delete(code)
}
