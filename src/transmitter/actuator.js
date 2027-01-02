import { simControls } from '../sim/simStore.js'
import { transmitter } from './transmitter.js'

const TRAVEL_TIME = 3 // s from fully down to fully up, PLACEHOLDER

/** 0 = tool down (working), 1 = fully up. Mutable, changes every frame. */
export const actuator = { raise: 0 }

/** Switch H moves the actuator until it is back in the middle. Autonomous work is done with the tool down. */
export function stepActuator(dt) {
  const { armed, H } = transmitter.get()
  const direction = simControls.get().mode === 'course' ? -1 : !armed ? 0 : H === 'left' ? 1 : H === 'right' ? -1 : 0
  actuator.raise = Math.min(1, Math.max(0, actuator.raise + (direction * dt) / TRAVEL_TIME))
}
