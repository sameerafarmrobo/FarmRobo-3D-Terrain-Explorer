import { pauseSim, resetSim, setTerrain, simControls, simTelemetry, startSim, useStore } from '../sim/simStore.js'
import { STEERING_MODES } from '../sim/vehicleConfig.js'
import { SIM_ROBOTS } from '../robot/simRobot.js'
import { TERRAIN_IDS, TERRAINS } from '../sim/terrainTypes.js'
import { canWork, selectField } from '../fields/fieldControls.js'
import { FIELD_IDS, FIELDS, isField } from '../fields/fieldSetup.js'
import { pressVirtualKey } from '../sim/keyboardInput.js'
import { SPEED_MODES, speedOf } from '../sim/speedModes.js'
import { isCruising, setSpeedMode, transmitter, usesTransmitter } from '../transmitter/transmitter.js'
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
  const { running, mode, steeringMode, follow, terrain, robot, speedMode } = useStore(simControls)
  const cruising = isCruising(useStore(transmitter))
  const { tracked } = SIM_ROBOTS[robot]
  const { finished } = useStore(simTelemetry)
  const onField = isField(terrain)
  const skidOnly = tracked || (onField && mode === 'course')

  const start = () => {
    // Restart the test path automatically if it has already been completed.
    if (mode === 'course' && finished) resetSim()
    startSim()
  }

  return (
    <footer className="hud-panel hud-controls">
      <div className="ctl-row terrain-row" role="radiogroup" aria-label="Terrain or field">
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
        <span className="ctl-label field-label">Fields</span>
        {FIELD_IDS.map((id) => {
          const possible = canWork(id, robot)
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={terrain === id}
              disabled={!possible}
              title={possible ? FIELDS[id].title : `${SIM_ROBOTS[robot].name} has no tool for this field`}
              className={`terrain-btn terrain-${id} ${terrain === id ? 'active' : ''}`}
              onClick={() => selectField(id)}
            >
              <span className="swatch" aria-hidden="true" />
              {FIELDS[id].label}
            </button>
          )
        })}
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
          {onField ? 'Autonomous' : 'Test path'}
        </button>
        <button type="button" role="radio" aria-checked={mode === 'manual'} className={mode === 'manual' ? 'active' : ''} onClick={() => simControls.set({ mode: 'manual' })}>
          Manual
        </button>
      </div>

      {mode === 'manual' && (
        <div className="ctl-group segmented speed-modes" role="radiogroup" aria-label="Speed in km/h">
          {Object.entries(SPEED_MODES).map(([id, label], i) => (
            <button key={id} type="button" role="radio" aria-checked={!cruising && speedMode === id} className={!cruising && speedMode === id ? 'active' : ''} title={`${label}, at most ${speedOf(robot, id)} km/h (key ${i + 1})`} onClick={() => setSpeedMode(id)}>
              {label} <small>{speedOf(robot, id)}</small>
            </button>
          ))}
          <small>km/h</small>
        </div>
      )}

      <label className="ctl-group ctl-select">
        <span>Steering</span>
        <select aria-label="Steering" value={skidOnly ? 'skid' : steeringMode} disabled={skidOnly} title={tracked ? 'Tracks always skid-steer' : skidOnly ? 'Autonomous field work turns on the spot' : undefined} onChange={(e) => simControls.set({ steeringMode: e.target.value })}>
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
            {!usesTransmitter(robot) && <span><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> Speed</span>}
            {usesTransmitter(robot) && <span><kbd>Q</kbd> Arm · <kbd>T</kbd> Tool · <kbd>R</kbd><kbd>F</kbd> Tool up · down · <kbd>L</kbd> Lights · <kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> Speed · <kbd>X</kbd> E-stop</span>}
          </>
        ) : (
          <span>{onField ? 'Autopilot works the field' : 'Autopilot drives the test path'} · press <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> to take over</span>
        )}
        <span className="hint-camera"><kbd>Drag</kbd> Rotate · <kbd>Right drag</kbd> Pan · <kbd>Scroll</kbd> Zoom</span>
      </div>
    </footer>
  )
}
