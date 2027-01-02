import { useStore } from '../sim/simStore.js'
import { changeField } from '../fields/fieldControls.js'
import { fieldSetup } from '../fields/fieldSetup.js'
import { ARM_MAX, ARM_STEP, HEIGHT, sprayer } from './htpSprayer.js'
import { TANK_SIZES } from './r5SprayerUnit.js'

// A slider left focused would keep the W A S D keys from driving
const release = (e) => e.currentTarget.blur()

const signed = (mm) => `${mm > 0 ? '+' : ''}${mm} mm`

/** Arm angle and height of the HTP sprayer. */
export default function SprayerControls({ children }) {
  const { arms, height } = useStore(sprayer)
  const mm = Math.round(height * 1000)
  return (
    <div className="tool-settings">
      <div className="segmented" role="group" aria-label="Spray arm position">
        {[['Horizontal', 0], ['Vertical', ARM_MAX]].map(([label, value]) => (
          <button key={label} type="button" className={arms === value ? 'active' : undefined} aria-pressed={arms === value} onClick={() => sprayer.set({ arms: value })}>
            {label}
          </button>
        ))}
      </div>
      <label className="arm-angle">
        <span>Arm angle</span>
        <input type="range" onPointerUp={release} min={0} max={ARM_MAX} step={ARM_STEP} value={arms} onChange={(e) => sprayer.set({ arms: +e.target.value })} />
        <output>{arms}°</output>
      </label>
      <label>
        <span>Height</span>
        <input type="range" onPointerUp={release} min={HEIGHT.min * 1000} max={HEIGHT.max * 1000} step={10} value={mm} onChange={(e) => sprayer.set({ height: +e.target.value / 1000 })} />
        <output>{signed(mm)}</output>
      </label>
      {children}
    </div>
  )
}

/** The same for the R5, with the size of its water tank. Another size is another carrier, so the work begins anew. */
export function R5SprayerControls() {
  const { tankLitres } = useStore(fieldSetup)
  return (
    <SprayerControls>
      <div className="tank-size">
        <span>Tank (litres)</span>
        <div className="segmented" role="group" aria-label="Water tank in litres">
          {TANK_SIZES.map((litres) => (
            <button key={litres} type="button" className={tankLitres === litres ? 'active' : undefined} aria-pressed={tankLitres === litres} onClick={() => changeField({ tankLitres: litres })}>
              {litres}
            </button>
          ))}
        </div>
      </div>
    </SprayerControls>
  )
}
