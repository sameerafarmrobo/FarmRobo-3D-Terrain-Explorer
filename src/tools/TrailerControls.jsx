import { useStore } from '../sim/simStore.js'
import { TILT_MAX, trailer, TRAILERS } from './trailerUnit.js'

// A slider left focused would keep the W A S D keys from driving
const release = (e) => e.currentTarget.blur()

/** Which trailer is hitched, its rear gate, and the tipping bed of the hydraulic one. */
export default function TrailerControls() {
  const { type, tilt, gateOpen } = useStore(trailer)
  const { tips } = TRAILERS[type]
  const open = gateOpen || tilt > 0
  return (
    <div className="tool-settings">
      <div className="segmented" role="group" aria-label="Trailer type">
        {Object.entries(TRAILERS).map(([id, { label }]) => (
          <button key={id} type="button" className={type === id ? 'active' : undefined} aria-pressed={type === id} onClick={() => trailer.set({ type: id, tilt: 0, gateOpen: false })}>
            {label}
          </button>
        ))}
      </div>
      <div className="segmented" role="group" aria-label="Rear gate">
        {[['Gate closed', false], ['Gate open', true]].map(([label, value]) => (
          <button key={label} type="button" disabled={tilt > 0 && !value} className={open === value ? 'active' : undefined} aria-pressed={open === value} onClick={() => trailer.set({ gateOpen: value })}>
            {label}
          </button>
        ))}
      </div>
      {tips && (
        <label>
          <span>Bed tilt</span>
          <input type="range" onPointerUp={release} min={0} max={TILT_MAX} step={5} value={tilt} onChange={(e) => trailer.set({ tilt: +e.target.value })} />
          <output>{tilt}°</output>
        </label>
      )}
    </div>
  )
}
