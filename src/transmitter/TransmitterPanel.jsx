import { useEffect, useRef, useState } from 'react'
import './transmitter.css'
import { emergencyStop, releaseEmergencyStop } from '../rc/rcLink.js'
import { driveManually, simControls, useStore } from '../sim/simStore.js'
import { speedOf } from '../sim/speedModes.js'
import { panelSticks } from './panelSticks.js'
import { operate, transmitter, transmitterMessage, usesTransmitter } from './transmitter.js'

const LITTLE_ROOM = '(max-height: 760px), (max-width: 640px)'
const DEAD_ZONE = 0.08

/** A stick that moves along one axis only, as the manual describes. axis: 'throttle' (up/down) or 'turn' (left/right). */
function Stick({ axis, label }) {
  const upright = axis === 'throttle'
  const knob = useRef(null)
  const set = (v) => {
    panelSticks[axis] = Math.abs(v) < DEAD_ZONE ? 0 : v
    const shift = v * 45 // % of the knob
    knob.current.style.transform = upright ? `translateY(${-shift}%)` : `translateX(${shift}%)`
  }
  const move = (e) => {
    const box = e.currentTarget.getBoundingClientRect()
    const v = upright ? box.top + box.height / 2 - e.clientY : e.clientX - box.left - box.width / 2
    set(Math.max(-1, Math.min(1, v / (box.width * 0.36))))
  }
  useEffect(() => () => { panelSticks[axis] = 0 }, [axis])
  return (
    <div className="tx-stick-area">
      <div
        className="tx-stick"
        role="application"
        aria-label={label}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          if (transmitter.get().armed) driveManually()
          move(e)
        }}
        onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && move(e)}
        onLostPointerCapture={() => set(0)}
        onContextMenu={(e) => e.preventDefault()}
      >
        <span ref={knob} />
      </div>
      <small>{label}</small>
    </div>
  )
}

function Positions({ control, options, value }) {
  return (
    <div className="tx-switch" role="radiogroup" aria-label={`Switch ${control}`}>
      <b>{control}</b>
      <div className="segmented">
        {options.map(([position, label, title]) => (
          <button key={position} type="button" role="radio" aria-checked={value === position} aria-label={title} title={title} className={value === position ? 'active' : ''} onClick={() => operate(control, position)}>
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}

function RoundButton({ id, label, on, disabled }) {
  return (
    <div className="tx-button">
      <button type="button" aria-label={`${id}: ${label}`} aria-pressed={on} disabled={disabled} onClick={() => operate(id)}>{id}</button>
      <small>{label}</small>
    </div>
  )
}

/** The R5's Skydroid T12 transmitter on screen. Shows only what the R5 manual (section 3.3) describes. */
export default function TransmitterPanel() {
  const controls = useStore(simControls)
  const t = useStore(transmitter)
  const [open, setOpen] = useState(() => !window.matchMedia(LITTLE_ROOM).matches)
  if (!usesTransmitter(controls.robot)) return null
  const { robot, speedMode } = controls
  const cruiseSpeed = ((t.cruiseSpeed / 100) * speedOf(robot, 'cruise')).toFixed(1)

  const buttons = (
    <div className="tx-buttons">
      <RoundButton id="A" label="Arm" on={t.armed} disabled={t.locked} />
      <RoundButton id="B" label="Not used" on={false} disabled />
      <RoundButton id="C" label="Tool" on={t.tool} disabled={!t.armed} />
      <RoundButton id="D" label="Lights" on={t.lights} />
    </div>
  )

  return (
    <section className="hud-panel tx" aria-label="R5 transmitter">
      <button type="button" className="parts-toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span>R5 Transmitter</span>
        <span aria-hidden="true">{open ? '−' : '+'}</span>
      </button>
      <p className={`tx-message ${t.locked || !t.armed ? 'off' : ''}`} role="status">{transmitterMessage(t, controls)}</p>
      {!open && buttons}
      {open && (
        <div className="tx-body">
          <Positions control="G" value={t.G} options={[['left', 'Cruise', 'Cruise mode'], ['middle', 'Medium', 'Medium speed'], ['right', 'High', 'High speed']]} />
          {speedMode === 'slow' && <small className="tx-note">Slow is a simulator setting, not a position of switch G</small>}
          <Positions control="H" value={t.H} options={[['left', 'Up', 'Actuator up'], ['middle', 'Stop', 'Actuator stop'], ['right', 'Down', 'Actuator down']]} />
          <div className="tx-pair">
            {['E', 'F'].map((s) => (
              <Positions key={s} control={s} value={t[s]} options={[['up', 'Up', 'Up: keep it here'], ['down', 'Down', 'Down: the robot will not move']]} />
            ))}
          </div>
          <div className="tx-pair">
            <Stick axis="throttle" label="Forward / reverse" />
            <Stick axis="turn" label="Left / right" />
          </div>
          {buttons}
          <div className="tx-app">
            <h3>FarmRobo app</h3>
            <div className="segmented" role="radiogroup" aria-label="App mode">
              {[['manual', 'Manual'], ['cruise', 'Cruise']].map(([id, label]) => (
                <button key={id} type="button" role="radio" aria-checked={t.app === id} className={t.app === id ? 'active' : ''} onClick={() => operate('app', id)}>{label}</button>
              ))}
            </div>
            {t.app === 'cruise' && (
              <label>
                <span>Cruise speed <output>{t.cruiseSpeed}% · {cruiseSpeed} km/h</output></span>
                <input type="range" min={0} max={100} step={5} value={t.cruiseSpeed} onChange={(e) => operate('cruiseSpeed', e.target.value)} onPointerUp={(e) => e.currentTarget.blur()} />
              </label>
            )}
            <button type="button" className="btn tx-estop" onClick={t.locked ? releaseEmergencyStop : emergencyStop}>{t.locked ? 'Release E-stop' : 'E-stop'}</button>
          </div>
        </div>
      )}
    </section>
  )
}
