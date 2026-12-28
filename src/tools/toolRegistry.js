import Rotavator from './models/Rotavator.jsx'
import Seeder from './models/Seeder.jsx'
import Sprayer from './models/Sprayer.jsx'
import WaterTank from './models/WaterTank.jsx'
import SprayerControls from './SprayerControls.jsx'
import Cultivator from './models/Cultivator.jsx'
import Trailer from './models/Trailer.jsx'
import StubbleMower from './models/StubbleMower.jsx'
import { TOOL_WORK } from './toolWork.js'

/**
 * The tools that can be fitted to the rear hitch. To add one: write its model, describe its
 * effect on the field in toolWork.js, and list it here. The robot model is not involved.
 *
 *   Model   drawn in the tool frame: origin on the ground below the rear face of the hitch
 *           plate, -X backwards, +Y up, +Z the robot's right
 *   work    optional field effects (toolWork.js)
 *   follow  optional: carried by the lift links, which keep this footprint (m) on the ground.
 *           Without it the model stays fixed to the hitch (sprayer) or attaches itself (trailer).
 *   Carrier  optional: what this tool needs on the robot's own rear deck, drawn in the robot frame
 *   Controls  optional: settings shown in the tool library while the tool is fitted
 *   viewBack  optional: how far (m) behind the robot the follow camera looks, default 0.35
 */
export const TOOLS = {
  rotavator: { label: 'Rotavator', action: 'Tilling the soil', Model: Rotavator, work: TOOL_WORK.rotavator, follow: { halfWidth: 0.42, front: -0.15, back: -0.8 } },
  seeder: { label: 'Seeder', action: 'Placing seed in four rows', Model: Seeder, work: TOOL_WORK.seeder, follow: { halfWidth: 0.38, front: -0.2, back: -0.82 } },
  sprayer: { label: 'HTP Sprayer', action: 'Spraying from both arms', Model: Sprayer, Carrier: WaterTank, Controls: SprayerControls, work: TOOL_WORK.sprayer },
  cultivator: { label: 'Cultivator', action: 'Loosening soil with seven tines', Model: Cultivator, work: TOOL_WORK.cultivator, follow: { halfWidth: 0.54, front: -0.15, back: -0.7 } },
  trailer: { label: 'Trailer', action: 'Pulling the trailer', Model: Trailer, viewBack: 1 },
  mower: { label: 'Stubble Mower', action: 'Cutting stubble', Model: StubbleMower, work: TOOL_WORK.mower, follow: { halfWidth: 0.42, front: -0.15, back: -0.82 } },
}

export const viewBackOf = (id) => (id ? (TOOLS[id].viewBack ?? 0.35) : 0)
export const TOOL_IDS = Object.keys(TOOLS)
