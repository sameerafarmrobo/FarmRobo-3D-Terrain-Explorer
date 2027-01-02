import { useEffect, useRef, useState } from 'react'
import './fields.css'
import { livePose, simControls, simTelemetry, useStore } from '../sim/simStore.js'
import { KMH } from '../sim/speedModes.js'
import { statusText } from '../ui/statusText.js'
import { TelemetryDetails } from '../ui/TelemetryPanel.jsx'
import { TOOLS } from '../tools/toolRegistry.js'
import { CROPS, STAGES } from './crops.js'
import { changeField } from './fieldControls.js'
import { CELL, DONE, OBSTACLE, TODO } from './fieldMap.js'
import { field, fieldStatus } from './fieldRun.js'
import { fieldLayout, FIELDS, fieldSetup, maxRowSpacing, minRowSpacing, rowSpacing, SHAPES, SIZES, CROP_EXTRA, topOf } from './fieldSetup.js'
import { isSprayer, SEEDER_SPACING, sprayArms } from './machines.js'

/** What has happened to the area, by tool. */
const DID = { seeder: 'seeded', rotavator: 'tilled', cultivator: 'cultivated', mower: 'mown', r5Mower: 'mown', sprayer: 'sprayed', r5Sprayer: 'sprayed', trailer: 'driven over' }
const COLORS = { [TODO]: [201, 170, 96], [DONE]: [63, 191, 102], [OBSTACLE]: [120, 112, 100] }

// ---- Map -------------------------------------------------------------------------------

/** Squares of the field map on a canvas of their own, one pixel each. */
function paintCells(canvas, map) {
  if (canvas.width !== map.nx || canvas.height !== map.nz) Object.assign(canvas, { width: map.nx, height: map.nz })
  const ctx = canvas.getContext('2d')
  const img = ctx.createImageData(map.nx, map.nz)
  map.cells.forEach((c, i) => {
    const rgb = COLORS[c === OBSTACLE ? TODO : c] // an obstacle shows once it has been detected
    if (rgb) img.data.set([...rgb, 255], i * 4)
  })
  ctx.putImageData(img, 0, 0)
}

function drawMap(canvas, cells, memory) {
  const { layout, map, known } = field
  const { outerBox: b, boundary } = layout
  const scale = canvas.width / (b.maxX - b.minX)
  const height = Math.round((b.maxZ - b.minZ) * scale)
  if (canvas.height !== height) canvas.height = height
  if (memory.map !== map || memory.version !== map.version) {
    paintCells(cells, map)
    Object.assign(memory, { map, version: map.version })
  }
  const ctx = canvas.getContext('2d')
  const px = (x) => (x - b.minX) * scale
  const py = (z) => (z - b.minZ) * scale
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.beginPath()
  boundary.forEach(([x, z], i) => ctx[i ? 'lineTo' : 'moveTo'](px(x), py(z)))
  ctx.closePath()
  ctx.fillStyle = 'rgba(120, 96, 64, 0.55)'
  ctx.fill()
  ctx.lineWidth = 3
  ctx.strokeStyle = '#e8e0cc'
  ctx.stroke()
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(cells, px(map.minX), py(map.minZ), map.nx * CELL * scale, map.nz * CELL * scale)
  ctx.fillStyle = 'rgba(35, 96, 40, 0.75)'
  if (layout.crop) for (const r of layout.rows) ctx.fillRect(px(layout.box.minX), py(r) - 1.5, (layout.box.maxX - layout.box.minX) * scale, 3)
  for (const o of known.values()) {
    ctx.beginPath()
    ctx.arc(px(o.x), py(o.z), Math.max(5, o.r * scale), 0, 7)
    ctx.fillStyle = '#ff8a1f'
    ctx.fill()
  }
  ctx.save()
  ctx.translate(px(livePose.x), py(livePose.z))
  ctx.rotate(-livePose.yaw)
  ctx.beginPath()
  ctx.moveTo(15, 0)
  ctx.lineTo(-10, 9)
  ctx.lineTo(-5, 0)
  ctx.lineTo(-10, -9)
  ctx.closePath()
  ctx.fillStyle = '#fff'
  ctx.strokeStyle = '#14201a'
  ctx.lineWidth = 2
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

function MiniMap() {
  const ref = useRef()
  useEffect(() => {
    const cells = document.createElement('canvas')
    const memory = {}
    const draw = () => field && ref.current && drawMap(ref.current, cells, memory)
    draw()
    const id = setInterval(draw, 200)
    return () => clearInterval(id)
  }, [])
  return <canvas ref={ref} width={520} className="field-map" role="img" aria-label="Map of the field: worked ground green, remaining ground yellow" />
}

// ---- Options ---------------------------------------------------------------------------

function Choice({ label, value, options, onChange }) {
  return (
    <label>
      <span>{label}</span>
      <select value={value} onChange={(e) => { onChange(e.target.value); e.target.blur() }}>
        {options.map(([id, text, disabled, title]) => <option key={id} value={id} disabled={disabled} title={title}>{text}</option>)}
      </select>
    </label>
  )
}

function CropOptions({ setup, robot }) {
  const least = minRowSpacing(setup, robot)
  const now = rowSpacing(setup, robot)
  const [drag, setDrag] = useState(null) // a new field is laid out when the slider is let go
  const commit = (e) => {
    if (drag !== null) changeField({ rowSpacing: drag })
    setDrag(null)
    e.currentTarget.blur()
  }
  return (
    <>
      <Choice label="Crop" value={setup.crop} options={Object.entries(CROPS).map(([id, c]) => [id, c.label])} onChange={(crop) => changeField({ crop, rowSpacing: 0 })} />
      <Choice label="Growth" value={setup.stage} options={Object.entries(STAGES)} onChange={(stage) => changeField({ stage })} />
      <label>
        <span>Row spacing</span>
        <input type="range" min={least} max={maxRowSpacing(setup, robot)} step={0.05} value={drag ?? now} onChange={(e) => setDrag(+e.target.value)} onPointerUp={commit} onKeyUp={commit} onBlur={() => setDrag(null)} />
        <output>{(drag ?? now).toFixed(2)} m</output>
      </label>
      <p>At least {least.toFixed(2)} m here: robot, tool and crop, with room on both sides.</p>
    </>
  )
}

const UNITS = [['2', '2 (middle one off)'], ['3', '3 (as in the CAD)'], ['4', '4 (needs CAD)', true]]

function Options({ terrain, setup, robot }) {
  return (
    <div className="field-options">
      <Choice label="Size" value={setup.size} options={Object.entries(SIZES).map(([id, [label, l, w]]) => [id, `${label} ${l} × ${terrain === 'crops' ? w + CROP_EXTRA : w} m`])} onChange={(size) => changeField({ size })} />
      <Choice label="Shape" value={setup.shape} options={Object.entries(SHAPES)} onChange={(shape) => changeField({ shape })} />
      {setup.tool === 'seeder' && (
        <>
          <Choice label="Seeder units" value={String(setup.seederUnits)} options={UNITS} onChange={(n) => changeField({ seederUnits: +n })} />
          <p>Row spacing {Math.round(SEEDER_SPACING * (setup.seederUnits === 2 ? 2 : 1) * 1000)} mm, fixed by the CAD frame.</p>
        </>
      )}
      {terrain === 'crops' && <CropOptions setup={setup} robot={robot} />}
    </div>
  )
}

// ---- Panel -----------------------------------------------------------------------------

/**
 * State of the field in one slim strip beside the title, so that nothing covers the farm. Its buttons open the
 * readings of the simulation, or the map with the options of the field. Everything shown is simulated.
 */
export default function FieldPanel() {
  const { terrain, robot, mode } = useStore(simControls)
  const setup = useStore(fieldSetup)
  const status = useStore(fieldStatus)
  const t = useStore(simTelemetry) // about ten times a second: brings the numbers up to date
  const [open, setOpen] = useState(null) // 'data' | 'field'
  const action = DID[setup.tool] ?? 'worked'
  const map = field?.layout.id === terrain ? field.map : null
  const area = (n) => `${(n * CELL * CELL).toFixed(1)} m²`
  const percent = map?.total ? (map.done / map.total) * 100 : 0
  const shown = percent > 99.9 && map.done < map.total ? 99.9 : percent
  const { crop } = fieldLayout(terrain)
  const hint = setup.tool ? (mode === 'course' ? 'Press Start' : 'Driving by hand') : 'Choose a tool'
  const message = t.status === 'blocked' ? statusText(t) : status.message || hint
  const tab = (id, text) => (
    <button type="button" aria-expanded={open === id} onClick={() => setOpen(open === id ? null : id)}>
      {text} <span aria-hidden="true">{open === id ? '−' : '+'}</span>
    </button>
  )

  return (
    <section className="hud-panel field-panel" aria-label="Field and simulation data">
      <div className="field-top">
        <span className="sim-badge" title="Generated by the simulator, not measured on a real robot">Simulation</span>
        <span className="field-speed">{Math.abs(t.speed * KMH).toFixed(1)} km/h</span>
        {tab('data', 'Data')}
        {tab('field', 'Field')}
      </div>
      <div className={`field-progress status-${t.status}`}>
        <span className="field-message" role="status" title={message}>{message}</span>
        <progress max="100" value={percent} aria-label={`Area ${action}`} />
        <strong>{shown.toFixed(1)}%</strong>
      </div>
      {open === 'data' && <div className="field-body"><TelemetryDetails /></div>}
      {open === 'field' && (
        <div className="field-body">
          <h2>{FIELDS[terrain].label}{setup.tool && ` · ${TOOLS[setup.tool].label}`}</h2>
          <dl>
            <div><dt>Area {action}</dt><dd>{area(map?.done ?? 0)}</dd></div>
            <div><dt>Remaining</dt><dd>{area(map ? map.total - map.done : 0)}</dd></div>
            <div><dt>Pass</dt><dd>{status.passes ? `${status.pass} of ${status.passes}` : '–'}</dd></div>
            {setup.obstacles && <div><dt>Obstacles found</dt><dd>{status.found.length}</dd></div>}
            {status.trampled > 0 && <div className="warn"><dt>Plants driven over</dt><dd>{status.trampled}</dd></div>}
          </dl>
          <MiniMap />
          <Options terrain={terrain} setup={setup} robot={robot} />
          {crop && isSprayer(setup.tool) && <p className="field-note">Arms {sprayArms(topOf(crop))} for this crop height.</p>}
          <p className="field-note">Tool: {TOOLS[setup.tool]?.label ?? 'none'}. Soil, crop sizes and clearances are placeholders, not FarmRobo specifications.</p>
        </div>
      )}
    </section>
  )
}
