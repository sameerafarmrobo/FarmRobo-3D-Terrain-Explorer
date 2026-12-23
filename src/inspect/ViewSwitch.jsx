import './inspect.css'
import { useStore } from '../sim/simStore.js'
import { inspect, setView } from './inspectStore.js'

const VIEWS = [
  ['terrain', 'Terrain Simulation'],
  ['robot', 'Robot View'],
]

export default function ViewSwitch() {
  const { view } = useStore(inspect)
  return (
    <nav className="hud-panel view-switch" aria-label="View">
      <div className="segmented">
        {VIEWS.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={view === id} className={view === id ? 'active' : ''} onClick={() => setView(id)}>
            {label}
          </button>
        ))}
      </div>
      <a href="#/robot">R1V2 overview</a>
    </nav>
  )
}
