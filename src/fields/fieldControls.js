import { resetSim, setTerrain, simControls } from '../sim/simStore.js'
import { removeTool, tools } from '../tools/toolStore.js'
import { FIELDS, fieldSetup, isField } from './fieldSetup.js'

/** Fields a robot has a tool for. */
export const canWork = (id, robot = simControls.get().robot) => FIELDS[id].tools[robot].length > 0

/** Opens a field with a tool that belongs there: the fitted one if it does, or else the first of the list. */
export function selectField(id) {
  const { robot, terrain } = simControls.get()
  if (terrain === id || !canWork(id, robot)) return
  const list = FIELDS[id].tools[robot]
  if (!list.includes(tools.get().activeId)) tools.set({ activeId: list[0] })
  setTerrain(id)
}

/** Another shape, crop, spacing …: a new field, with the robot at its start. */
export function changeField(patch) {
  const now = fieldSetup.get()
  if (Object.keys(patch).every((k) => patch[k] === now[k])) return
  fieldSetup.set(patch)
  if (isField(simControls.get().terrain)) resetSim()
}

/** After another robot was chosen: a field it has a tool for, with that tool. */
export function fitFieldTo(robot) {
  const { terrain } = simControls.get()
  removeTool()
  if (!isField(terrain)) return {}
  const id = canWork(terrain, robot) ? terrain : 'stubble'
  tools.set({ activeId: FIELDS[id].tools[robot][0] })
  return { terrain: id }
}
