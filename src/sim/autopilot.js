import { COURSE } from './obstacleCourse.js'

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))

/**
 * Drives the course: full throttle along the course line (z = start.z, +X),
 * steering back onto the line if the robot drifts, stopping at the finish.
 */
export function courseAutopilot(state, course = COURSE) {
  if (state.x >= course.finishX) return { throttle: 0, steer: 0, finished: true }
  // Positive yaw turns toward −Z, so drifting to +Z asks for positive yaw.
  const desiredYaw = course.start.yaw + Math.atan(0.6 * (state.z - course.start.z))
  const steer = Math.max(-1, Math.min(1, wrap(desiredYaw - state.yaw) * 2.5))
  return { throttle: 1, steer, finished: false }
}
