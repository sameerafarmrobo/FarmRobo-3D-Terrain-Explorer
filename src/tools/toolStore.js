import { createStore, resetSim } from '../sim/simStore.js'
import { DEFAULT_TERRAIN } from '../sim/terrainTypes.js'
import { FIELDS, fieldSetup } from '../fields/fieldSetup.js'

/** The tool fitted to the robot, or null. Only this one is rendered. */
export const tools = createStore({ activeId: FIELDS[DEFAULT_TERRAIN].tools.r1v2[0] })

// The fields are laid out for the fitted tool
function fitField() {
  const { activeId } = tools.get()
  if (fieldSetup.get().tool !== activeId) fieldSetup.set({ tool: activeId })
}
fitField()
tools.subscribe(fitField)

/** With another tool the work begins anew: at the start, waiting for Start. */
export function fitTool(id) {
  if (tools.get().activeId === id) return
  tools.set({ activeId: id })
  resetSim()
}
export const removeTool = () => fitTool(null)
