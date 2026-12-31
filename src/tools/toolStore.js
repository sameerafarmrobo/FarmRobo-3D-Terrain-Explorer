import { COURSE } from '../sim/obstacleCourse.js'
import { createStore, livePose, resetSim, simControls, simTelemetry } from '../sim/simStore.js'
import { rc } from '../rc/rcLink.js'
import { transmitter } from '../transmitter/transmitter.js'
import { fieldSetup, isField } from '../fields/fieldSetup.js'

/** The tool fitted to the robot, or null. Only this one is rendered. */
export const tools = createStore({ activeId: null })
// The fields are laid out for the fitted tool
tools.subscribe(() => {
  if (fieldSetup.get().tool !== tools.get().activeId) fieldSetup.set({ tool: tools.get().activeId })
})

/** On a field a tool is changed only on purpose, and the work begins anew: at the start, waiting for Start. */
function changeOnField(id) {
  if (tools.get().activeId === id) return
  tools.set({ activeId: id })
  resetSim()
}
const onField = () => isField(simControls.get().terrain)

/** Sets the robot working on the test path, unless the user is already driving it or holds an armed remote control or transmitter. */
function startWork() {
  if (rc.get().armed || transmitter.get().armed) return
  const { status, speed } = simTelemetry.get()
  if (simControls.get().running && Math.abs(speed) > 0.02) return
  if (livePose.x >= COURSE.finishX || status === 'blocked') resetSim()
  simControls.set({ mode: 'course', running: true })
}

/** Hovering a tool in the library fits it and starts it working. */
export function previewTool(id) {
  if (onField()) return
  if (tools.get().activeId === id) return // so a paused tool stays paused
  tools.set({ activeId: id })
  startWork()
}

/** Clicking or tapping a tool also restarts it after a pause or at the end of the path. */
export function runTool(id) {
  if (onField()) return changeOnField(id)
  tools.set({ activeId: id })
  startWork()
}

export const removeTool = () => (onField() ? changeOnField(null) : tools.set({ activeId: null }))
