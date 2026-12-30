import { COURSE } from '../sim/obstacleCourse.js'
import { createStore, livePose, resetSim, simControls, simTelemetry } from '../sim/simStore.js'
import { rc } from '../rc/rcLink.js'

/** The tool fitted to the robot, or null. Only this one is rendered. */
export const tools = createStore({ activeId: null })

/** Sets the robot working on the test path, unless the user is already driving it or holds an armed remote control. */
function startWork() {
  if (rc.get().armed) return
  const { status, speed } = simTelemetry.get()
  if (simControls.get().running && Math.abs(speed) > 0.02) return
  if (livePose.x >= COURSE.finishX || status === 'blocked') resetSim()
  simControls.set({ mode: 'course', running: true })
}

/** Hovering a tool in the library fits it and starts it working. */
export function previewTool(id) {
  if (tools.get().activeId === id) return // so a paused tool stays paused
  tools.set({ activeId: id })
  startWork()
}

/** Clicking or tapping a tool also restarts it after a pause or at the end of the path. */
export function runTool(id) {
  tools.set({ activeId: id })
  startWork()
}

export const removeTool = () => tools.set({ activeId: null })
