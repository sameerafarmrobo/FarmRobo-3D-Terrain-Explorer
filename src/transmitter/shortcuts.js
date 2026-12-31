import { useEffect } from 'react'
import { emergencyStop } from '../rc/rcLink.js'
import { isTyping } from '../sim/keyboardInput.js'
import { simControls } from '../sim/simStore.js'
import { operate, setSpeedMode, usesTransmitter } from './transmitter.js'

const SPEED_KEYS = { Digit1: 'slow', Digit2: 'medium', Digit3: 'high' }
const PRESS = {
  KeyQ: () => operate('A'),
  KeyT: () => operate('C'),
  KeyL: () => operate('D'),
  KeyX: () => emergencyStop(),
}
const HOLD = { KeyR: 'left', KeyF: 'right' } // switch H, back to the middle on release

/** Keys for the speed mode and, on the R5, the transmitter. Driving keys are in keyboardInput.js. */
export function useShortcuts() {
  useEffect(() => {
    let held = null
    const letGo = () => {
      if (held) operate('H', 'middle')
      held = null
    }
    const down = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || isTyping(e) || document.querySelector('dialog[open]')) return
      if (SPEED_KEYS[e.code]) return setSpeedMode(SPEED_KEYS[e.code])
      if (!usesTransmitter(simControls.get().robot)) return
      PRESS[e.code]?.()
      if (HOLD[e.code]) {
        held = e.code
        operate('H', HOLD[e.code])
      }
    }
    const up = (e) => e.code === held && letGo()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', letGo)
    return () => {
      letGo()
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', letGo)
    }
  }, [])
}
