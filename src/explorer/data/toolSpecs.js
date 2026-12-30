import { COUPLER_PIN, COUPLER_URL, TRAILERS } from '../../tools/trailerUnit.js'
import { CULTIVATORS } from '../../tools/cultivatorUnit.js'
import { MODEL_URL as SPRAYER_URL } from '../../tools/htpSprayer.js'
import { MOWER_URL } from '../../tools/mowerUnit.js'
import { ROTAVATOR_URL } from '../../tools/rotavatorUnit.js'
import { SEEDER_URL } from '../../tools/seederUnit.js'

// Tools of the individual viewer: only those with a CAD file. No sizes are written here: length, width and
// height are measured in the loaded CAD model (scene/toolFrame.js).
//
//   source    the designers' STP file (for reference, not shown)
//   models    its converted files and where they sit (m)
//   extras    parts added in ToolModel.jsx that the STP file lacks; `added` names them (for reference, not shown)
//   weight    optional, e.g. '85 kg'. The STP files hold none: add only a confirmed value

export const TOOL_SPECS = [
  {
    id: 'rotavator',
    name: 'Rotavator',
    source: 'Rotavator.stp',
    models: [{ url: ROTAVATOR_URL }],
    extras: 'rotavator',
    added: 'the blade cover',
  },
  {
    id: 'cultivator-blade',
    name: 'Cultivator Blade',
    source: 'Cultivator_Blade.stp',
    models: [{ url: CULTIVATORS.blade.url }],
    extras: 'cultivator-blade',
    added: 'the lift arm bolts',
  },
  {
    id: 'cultivator-duck-foot',
    name: 'Cultivator Duck Foot',
    source: 'Cultivator_Duck_Foot.stp',
    models: [{ url: CULTIVATORS.duckFoot.url }],
    extras: 'cultivator-duck-foot',
    added: 'the lift arm bolts',
  },
  {
    id: 'seeder',
    name: 'Seeder',
    source: 'seeder.stp',
    models: [{ url: SEEDER_URL }],
    extras: 'seeder',
    added: 'the seed boxes, clear discs and blue blocks',
  },
  {
    id: 'sprayer',
    name: 'HTP Sprayer',
    source: 'HTP-Adjustable.stp',
    models: [{ url: SPRAYER_URL }],
  },
  {
    id: 'trailer-hydraulic',
    name: 'Hydraulic Trailer',
    source: 'Hydraulic_trolley.stp',
    models: [{ url: TRAILERS.hydraulic.url }, { url: COUPLER_URL, position: COUPLER_PIN.map((v) => -v) }],
  },
  {
    id: 'trailer-static',
    name: 'Static Trailer',
    source: 'Static_trolley.stp',
    models: [{ url: TRAILERS.static.url }],
  },
  {
    id: 'mower',
    name: 'Stubble Mower',
    source: 'Stubble Mower.stp',
    models: [{ url: MOWER_URL }],
    extras: 'mower',
    added: 'the lift arm bolts',
  },
]
