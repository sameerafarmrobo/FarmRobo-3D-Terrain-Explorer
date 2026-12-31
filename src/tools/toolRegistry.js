import Rotavator from './models/Rotavator.jsx'
import Seeder from './models/Seeder.jsx'
import Sprayer from './models/Sprayer.jsx'
import WaterTank from './models/WaterTank.jsx'
import SprayerControls from './SprayerControls.jsx'
import CultivatorControls from './CultivatorControls.jsx'
import TrailerControls from './TrailerControls.jsx'
import Cultivator from './models/Cultivator.jsx'
import Trailer from './models/Trailer.jsx'
import StubbleMower from './models/StubbleMower.jsx'
import R5Mower from './models/R5Mower.jsx'
import R5Sprayer, { R5WaterTank } from './models/R5Sprayer.jsx'
import MowerProgress from './MowerProgress.jsx'
import { stepR5Mower } from './r5MowerUnit.js'
import { stepCultivator } from './cultivatorUnit.js'
import { stepMower } from './mowerUnit.js'
import { stepRotavator } from './rotavatorUnit.js'
import { stepSeeder } from './seederUnit.js'
import { TOOL_WORK } from './toolWork.js'

/**
 * The tools of the robots: at the rear hitch of the R1V2, on the front mount of the R5. To add one: write its model, describe its
 * effect on the field in toolWork.js, and list it here. The robot model is not involved.
 *
 *   Model   drawn in the tool frame: origin on the ground below the rear face of the hitch
 *           plate, -X backwards, +Y up, +Z the robot's right
 *   work    optional field effects (toolWork.js)
 *   follow  optional: this footprint (m) of the tool is kept on the ground.
 *           Without it the model stays fixed to the hitch (sprayer) or attaches itself (trailer).
 *   mechanism  needed with `follow`: moves the tool's own lift. Called every frame with
 *           { lift, step, engaged }
 *   Carrier  optional: what this tool needs on the robot's own rear deck, drawn in the robot frame
 *   Controls  optional: settings shown in the tool library while the tool is fitted
 *   fieldControls  true: also shown on a field. The field panel has its own progress for the others
 *   viewBack  optional: how far (m) behind the robot the follow camera looks, default 0.35 (negative: ahead)
 *   stubble   optional: true plants standing stubble along the test path
 */
export const TOOLS = {
  rotavator: { label: 'Rotavator', action: 'Tilling the soil', Model: Rotavator, work: TOOL_WORK.rotavator, follow: { halfWidth: 0.48, front: -0.38, back: -0.82 }, mechanism: stepRotavator, viewBack: 0.45 },
  seeder: { label: 'Seeder', action: 'Planting seed in rows', Model: Seeder, work: TOOL_WORK.seeder, follow: { halfWidth: 0.5, front: -0.28, back: -1 }, mechanism: stepSeeder, viewBack: 0.5 },
  sprayer: { label: 'HTP Sprayer', action: 'Spraying from both arms', Model: Sprayer, Carrier: WaterTank, Controls: SprayerControls, fieldControls: true, work: TOOL_WORK.sprayer },
  cultivator: { label: 'Cultivator', action: 'Loosening soil and cutting weeds', Model: Cultivator, Controls: CultivatorControls, work: TOOL_WORK.cultivator, follow: { halfWidth: 0.32, front: -0.42, back: -0.68 }, mechanism: stepCultivator, viewBack: 0.45 },
  trailer: { label: 'Trailer', action: 'Pulling the trailer', Model: Trailer, Controls: TrailerControls, viewBack: 1.1 },
  mower: { label: 'Stubble Mower', action: 'Cutting stubble', Model: StubbleMower, work: TOOL_WORK.mower, follow: { halfWidth: 0.39, front: -0.42, back: -0.87 }, mechanism: stepMower, viewBack: 0.5, stubble: true },
  r5Mower: { label: 'Stubble Mower', action: 'Cutting stubble', Model: R5Mower, Controls: MowerProgress, work: TOOL_WORK.r5Mower, follow: { halfWidth: 0.42, front: 0.5, back: 0.4 }, mechanism: stepR5Mower, viewBack: -0.35, stubble: true },
  r5Sprayer: { label: 'HTP Sprayer', action: 'Spraying from both arms', Model: R5Sprayer, Carrier: R5WaterTank, Controls: SprayerControls, fieldControls: true, work: TOOL_WORK.r5Sprayer, viewBack: -0.3 },
}

export const viewBackOf = (id) => (id ? (TOOLS[id].viewBack ?? 0.35) : 0)
/** Tools of each robot. A tool is only offered where it is known to fit. */
export const ROBOT_TOOLS = {
  r1v2: ['rotavator', 'seeder', 'sprayer', 'cultivator', 'trailer', 'mower'],
  r5: ['r5Mower', 'r5Sprayer'],
}
