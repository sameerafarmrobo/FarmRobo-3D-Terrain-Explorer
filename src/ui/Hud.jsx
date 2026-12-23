import './Hud.css'
import TelemetryPanel from './TelemetryPanel.jsx'
import SimControls from './SimControls.jsx'
import ComponentExplorer from '../inspect/ComponentExplorer.jsx'

/** Overlay on top of the 3D view: branding, live telemetry and simulation controls. */
export default function Hud({ onResetView }) {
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

      <ComponentExplorer />
      <TelemetryPanel />
      <SimControls onResetView={onResetView} />
    </div>
  )
}
