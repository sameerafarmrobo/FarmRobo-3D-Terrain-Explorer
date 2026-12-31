import { simControls, useStore } from '../sim/simStore.js'
import Rocks from '../scene/Rocks.jsx'
import TrackMarks from '../scene/TrackMarks.jsx'
import Vegetation from '../scene/Vegetation.jsx'
import FieldGround from './FieldGround.jsx'
import { RowCrops, StubbleGrowth } from './FieldPlants.jsx'
import FieldScenery from './FieldScenery.jsx'
import { fieldLayout, fieldSetup } from './fieldSetup.js'

/** One of the three agricultural fields, laid out for the chosen options. */
export default function FieldWorld({ terrain }) {
  useStore(fieldSetup)
  useStore(simControls)
  const layout = fieldLayout(terrain)
  return (
    <>
      <FieldGround layout={layout} />
      <Rocks terrain={terrain} />
      <Vegetation terrain={terrain} />
      <TrackMarks terrain={terrain} />
      <FieldScenery layout={layout} />
      {terrain === 'stubble' && <StubbleGrowth key={layout.key} layout={layout} />}
      {terrain === 'crops' && <RowCrops key={layout.key} layout={layout} />}
    </>
  )
}
