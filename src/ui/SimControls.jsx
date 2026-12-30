import { pauseSim, resetSim, setTerrain, simControls, simTelemetry, startSim, useStore } from '../sim/simStore.js'
import { STEERING_MODES } from '../sim/vehicleConfig.js'
import { TERRAIN_IDS, TERRAINS } from '../sim/terrainTypes.js'
import { pressVirtualKey } from '../sim/keyboardInput.js'
import RemoteControl from '../rc/RemoteControl.jsx'

/** Hold-to-drive buttons for touch screens (shown in Manual mode on coarse pointers). */
function TouchDrivePad() {
  const bind = (action) => ({
    onPointerDown: (e) => {
      e.currentTarget.setPointerCapture?.(e.pointerId)
      pressVirtualKey(action, true)
      if (!simControls.get().running) simControls.set({ running: true })
    },
    onPointerUp: () => pressVirtualKey(action, false),
    onPointerCancel: () => pressVirtualKey(action, false),
    onContextMenu: (e) => e.preventDefault(),
  })
  return (
    <div className="touch-pad" aria-label="Drive buttons">
      <button type="button" aria-label="Steer left" {...bind('left')}>◀</button>
      <button type="button" aria-label="Forward" {...bind('forward')}>▲</button>
      <button type="button" aria-label="Reverse" {...bind('reverse')}>▼</button>
      <button type="button" aria-label="Steer right" {...bind('right')}>▶</button>
    </div>
  )
}

/** Terrain type, Start / Pause / Reset, drive mode, steering type, camera follow and view reset. */
export default function SimControls({ onResetView }) {
  const { running, mode, steeringMode, follow, terrain } = useStore(simControls)
  const { finished } = useStore(simTelemetry)

  const start = () => {
    // Restart the test path automatically if it has already been completed.
    if (mode === 'course' && finished) resetSim()
    startSim()
  }

  return (
    <footer className="hud-panel hud-controls">
      <div className="ctl-row terrain-row" role="radiogroup" aria-label="Terrain type">
        <span className="ctl-label">Terrain</span>
        {TERRAIN_IDS.map((id) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={terrain === id}
            title={TERRAINS[id].description}
            className={`terrain-btn terrain-${id} ${terrain === id ? 'active' : ''}`}
            onClick={() => setTerrain(id)}
          >
            <span className="swatch" aria-hidden="true" />
            {TERRAINS[id].label}
          </button>
        ))}
      </div>

      <div className="ctl-group">
        {running ? (
          <button type="button" className="btn btn-pause" onClick={pauseSim}>
            <span aria-hidden="true">❚❚</span> Pause
          </button>
        ) : (
          <button type="button" className="btn btn-start" onClick={start}>
            <span aria-hidden="true">▶</span> Start
          </button>
        )}
        <button type="button" className="btn btn-ghost" onClick={resetSim}>
          <span aria-hidden="true">⟲</span> Reset
        </button>
      </div>

      <div className="ctl-group segmented" role="radiogroup" aria-label="Drive mode">
        <button type="button" role="radio" aria-checked={mode === 'course'} className={mode === 'course' ? 'active' : ''} onClick={() => simControls.set({ mode: 'course' })}>
          Test path
        </button>
        <button type="button" role="radio" aria-checked={mode === 'manual'} className={mode === 'manual' ? 'active' : ''} onClick={() => simControls.set({ mode: 'manual' })}>
          Manual
        </button>
      </div>

      <label className="ctl-group ctl-select">
        <span>Steering</span>
        <select aria-label="Steering" value={steeringMode} onChange={(e) => simControls.set({ steeringMode: e.target.value })}>
          {Object.entries(STEERING_MODES).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>

      <label className="ctl-group ctl-toggle">
        <input type="checkbox" checked={follow} onChange={(e) => simControls.set({ follow: e.target.checked })} />
        <span>Follow camera</span>
      </label>

      <button type="button" className="btn btn-ghost" onClick={onResetView}>
        Reset view
      </button>

      <RemoteControl />

      {mode === 'manual' && <TouchDrivePad />}

      <div className="ctl-hints">
        {mode === 'manual' ? (
          <>
            <span><kbd>W</kbd><kbd>S</kbd> / <kbd>↑</kbd><kbd>↓</kbd> Forward · Reverse</span>
            <span><kbd>A</kbd><kbd>D</kbd> / <kbd>←</kbd><kbd>→</kbd> Steer</span>
          </>
        ) : (
          <span>Autopilot drives the test path · press <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> to take over</span>
        )}
        <span className="hint-camera"><kbd>Drag</kbd> Rotate · <kbd>Right drag</kbd> Pan · <kbd>Scroll</kbd> Zoom</span>
      </div>
    </footer>
  )
}
