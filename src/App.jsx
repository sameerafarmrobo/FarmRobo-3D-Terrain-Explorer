import { useCallback, useRef } from 'react'
import TerrainScene from './scene/TerrainScene.jsx'
import Hud from './ui/Hud.jsx'
import RobotView from './inspect/RobotView.jsx'
import ViewSwitch from './inspect/ViewSwitch.jsx'
import { inspect } from './inspect/inspectStore.js'
import { useStore } from './sim/simStore.js'

export default function App() {
  const controlsRef = useRef(null)
  const resetView = useCallback(() => controlsRef.current?.reset(), [])
  const inTerrain = useStore(inspect).view === 'terrain'

  return (
    <main className="app">
      {/* Stays mounted while the robot is inspected, so the simulation state is kept. */}
      <div className={`terrain-stage${inTerrain ? '' : ' is-hidden'}`}>
        <TerrainScene controlsRef={controlsRef} active={inTerrain} />
      </div>
      {inTerrain ? <Hud onResetView={resetView} /> : <RobotView />}
      <ViewSwitch />
    </main>
  )
}
