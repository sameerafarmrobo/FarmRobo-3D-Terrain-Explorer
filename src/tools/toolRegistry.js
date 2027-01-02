import Rotavator from './models/Rotavator.jsx'
import Seeder from './models/Seeder.jsx'
import Sprayer from './models/Sprayer.jsx'
import WaterTank from './models/WaterTank.jsx'
import SprayerControls, { R5SprayerControls } from './SprayerControls.jsx'
import CultivatorControls from './CultivatorControls.jsx'
import TrailerControls from './TrailerControls.jsx'
import Cultivator from './models/Cultivator.jsx'
import Trailer from './models/Trailer.jsx'
import StubbleMower from './models/StubbleMower.jsx'
import R5Mower from './models/R5Mower.jsx'
import R5Sprayer, { R5WaterTank } from './models/R5Sprayer.jsx'
import { stepR5Mower } from './r5MowerUnit.js'
import { stepCultivator } from './cultivatorUnit.js'
import { stepMower } from './mowerUnit.js'
import { stepRotavator } from './rotavatorUnit.js'
import { stepSeeder } from './seederUnit.js'
import { REAR_MOUNT } from './r5SprayerUnit.js'
import { TOOL_WORK } from './toolWork.js'

/**
 * The tools of the robots: at the rear hitch of the R1V2; on the R5 the mower is at the front mount, the sprayer at the rear. To add one: write its model, describe its
 * effect on the field in toolWork.js, list it here, and give its size in fields/machines.js. The robot model is not involved.
 *
 *   Model   drawn in the tool frame: origin on the ground below the rear face of the hitch
 *           plate, -X backwards, +Y up, +Z the robot's right
 *   work    optional field effects (toolWork.js)
 *   mountX  optional: x (robot frame, m) of its tool frame, if it is not at the usual mount of the robot
 *   covers  for a tool without them: x (m) where it marks the field as driven over
 *   follow  optional: this footprint (m) of the tool is kept on the ground.
 *           Without it the model stays fixed to the hitch (sprayer) or attaches itself (trailer).
 *   mechanism  needed with `follow`: moves the tool's own lift. Called every frame with
 *           { lift, step, engaged }
 *   Carrier  optional: what this tool needs on the robot's own rear deck, drawn in the robot frame
 *   Controls  optional: settings shown in the tool library while the tool is fitted
 *   viewBack  optional: how far (m) behind the robot the follow camera looks, default 0.35 (negative: ahead)
 */
export const TOOLS = {
  rotavator: { label: 'Rotavator', action: 'Tilling the soil', Model: Rotavator, work: TOOL_WORK.rotavator, follow: { halfWidth: 0.48, front: -0.38, back: -0.82 }, mechanism: stepRotavator, viewBack: 0.45 },
  seeder: { label: 'Seeder', action: 'Planting seed in rows', Model: Seeder, work: TOOL_WORK.seeder, follow: { halfWidth: 0.5, front: -0.28, back: -1 }, mechanism: stepSeeder, viewBack: 0.5 },
  sprayer: { label: 'HTP Sprayer', action: 'Spraying from both arms', Model: Sprayer, Carrier: WaterTank, Controls: SprayerControls, work: TOOL_WORK.sprayer },
  cultivator: { label: 'Cultivator', action: 'Loosening soil and cutting weeds', Model: Cultivator, Controls: CultivatorControls, work: TOOL_WORK.cultivator, follow: { halfWidth: 0.32, front: -0.42, back: -0.68 }, mechanism: stepCultivator, viewBack: 0.45 },
  trailer: { label: 'Trailer', action: 'Pulling the trailer', Model: Trailer, Controls: TrailerControls, covers: 0, viewBack: 1.1 },
  mower: { label: 'Stubble Mower', action: 'Cutting stubble', Model: StubbleMower, work: TOOL_WORK.mower, follow: { halfWidth: 0.39, front: -0.42, back: -0.87 }, mechanism: stepMower, viewBack: 0.5 },
  r5Mower: { label: 'Stubble Mower', action: 'Cutting stubble', Model: R5Mower, work: TOOL_WORK.r5Mower, follow: { halfWidth: 0.42, front: 0.5, back: 0.4 }, mechanism: stepR5Mower, viewBack: -0.35 },
  r5Sprayer: { label: 'HTP Sprayer', action: 'Spraying from both arms', Model: R5Sprayer, Carrier: R5WaterTank, Controls: R5SprayerControls, work: TOOL_WORK.r5Sprayer, mountX: REAR_MOUNT, viewBack: 0.3 },
}

export const viewBackOf = (id) => (id ? (TOOLS[id].viewBack ?? 0.35) : 0)
