import { useStore } from '../sim/simStore.js'
import { cultivator, CULTIVATORS } from './cultivatorUnit.js'

/** Which ground tool the cultivator carries. */
export default function CultivatorControls() {
  const { type } = useStore(cultivator)
  return (
    <div className="tool-settings">
      <div className="segmented" role="group" aria-label="Cultivator type">
        {Object.entries(CULTIVATORS).map(([id, { label }]) => (
          <button key={id} type="button" className={type === id ? 'active' : undefined} aria-pressed={type === id} onClick={() => cultivator.set({ type: id })}>
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}
