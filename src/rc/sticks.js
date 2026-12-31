// From joystick positions (−1..1, right and forward positive) to the driver input of the vehicle model.

const DEAD_ZONE = 0.08 // a thumb never rests exactly in the middle
const FINE = 0.35 // the right stick does the same as the left at this share, for precise moves
export const MIN_SPEED = 0.2 // lowest setting of the speed control
const STEER_RATE = 4 // full steering builds up in 1/4 s; speed already ramps in vehicleModel.js

const clamp = (v) => Math.min(1, Math.max(-1, v))
const live = (v) => (Math.abs(v) <= DEAD_ZONE ? 0 : (v - Math.sign(v) * DEAD_ZONE) / (1 - DEAD_ZONE))

export const isNeutral = ({ lx, ly, rx, ry }) => [lx, ly, rx, ry].every((v) => live(v) === 0)

/** { throttle, steer } in −1..1 as stepVehicle() expects: forward and left are positive. */
export function sticksToDrive({ lx, ly, rx, ry, speed }) {
  const limit = Math.min(1, Math.max(MIN_SPEED, speed))
  return {
    throttle: clamp(live(ly) + FINE * live(ry)) * limit,
    steer: 0 - clamp(live(lx) + FINE * live(rx)),
  }
}

/** The same for the transmitter of the R5: left stick forward and back, right stick left and right, nothing else. */
export const sticksToTransmitter = ({ ly, rx }) => ({ throttle: live(ly), steer: 0 - live(rx) })

export function ramp(value, target, dt) {
  const step = STEER_RATE * dt
  return value + Math.min(step, Math.max(-step, target - value))
}
