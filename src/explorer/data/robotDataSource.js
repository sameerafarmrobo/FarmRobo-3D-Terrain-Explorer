import { R5_DATA } from './r5Data.js'
import { ROBOT_DEMO_DATA } from './robotDemoData.js'

/**
 * The only place the Robot Explorer gets its data from.
 * To connect the backend, replace the body with a request and map the response
 * to the shape of ROBOT_DEMO_DATA (set `isDemo: false` to drop the demo labels):
 *
 *   // loadRobot(robotId, { signal })
 *   const res = await fetch(`/api/robots/${robotId}`, { signal })
 *   if (!res.ok) throw new Error(`Robot request failed (${res.status})`)
 *   return mapRobot(await res.json())
 *
 * Component ids must match the part ids of the robot's model.
 */
export async function loadRobot(robotId, _options = {}) {
  return robotId === 'r5' ? R5_DATA : ROBOT_DEMO_DATA
}
