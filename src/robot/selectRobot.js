import { inspect } from '../inspect/inspectStore.js'
import { simControls } from '../sim/simStore.js'
import { fitFieldTo } from '../fields/fieldControls.js'

/** Puts another robot at the start: simulation stopped, on the same terrain, without a tool. On a field it gets a tool that belongs there. */
export function selectRobot(robot) {
  if (simControls.get().robot === robot) return
  inspect.set({ selectedId: null, hoveredId: null })
  simControls.set((s) => ({ robot, ...fitFieldTo(robot), running: false, resetCount: s.resetCount + 1 }))
}
