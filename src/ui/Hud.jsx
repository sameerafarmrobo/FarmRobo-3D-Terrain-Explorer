import './Hud.css'
import TelemetryPanel from './TelemetryPanel.jsx'
import SimControls from './SimControls.jsx'
import ToolLibrary from '../tools/ToolLibrary.jsx'
import TransmitterPanel from '../transmitter/TransmitterPanel.jsx'
import FieldPanel from '../fields/FieldPanel.jsx'
import { isField } from '../fields/fieldSetup.js'
import { simControls, useStore } from '../sim/simStore.js'
import { useShortcuts } from '../transmitter/shortcuts.js'

/** Overlay on top of the 3D view: branding, live telemetry and simulation controls. */
export default function Hud({ onResetView }) {
  useShortcuts()
  const { terrain } = useStore(simControls)
  return (
    <div className="hud">
      <header className="hud-panel hud-title">
        <div className="hud-logo" aria-hidden="true">
          <span />
        </div>
        <div>
          <h1>
            FarmRobo <span>3D Terrain Explorer</span>
          </h1>
          <p>Stage 3 · Multiple terrain simulation</p>
        </div>
      </header>

      <div className="hud-left">
        <ToolLibrary />
        <TransmitterPanel />
      </div>
      {isField(terrain) ? <FieldPanel /> : <TelemetryPanel />}
      <SimControls onResetView={onResetView} />
    </div>
  )
}
