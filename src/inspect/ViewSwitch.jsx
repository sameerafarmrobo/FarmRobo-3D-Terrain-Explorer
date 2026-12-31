import './inspect.css'
import { selectRobot } from '../robot/selectRobot.js'
import { SIM_ROBOTS } from '../robot/simRobot.js'
import { simControls, useStore } from '../sim/simStore.js'
import { inspect, setView } from './inspectStore.js'

const VIEWS = [
  ['terrain', 'Terrain Simulation'],
  ['robot', 'Robot View'],
]

export default function ViewSwitch() {
  const { view } = useStore(inspect)
  const { robot } = useStore(simControls)
  return (
    <nav className="hud-panel view-switch" aria-label="Robot and view">
      <div className="segmented robot-switch" role="group" aria-label="Robot">
        {Object.values(SIM_ROBOTS).map(({ id, name }) => (
          <button key={id} type="button" aria-pressed={robot === id} className={robot === id ? 'active' : ''} onClick={() => selectRobot(id)}>
            {name}
          </button>
        ))}
      </div>
      <div className="segmented">
        {VIEWS.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={view === id} className={view === id ? 'active' : ''} onClick={() => setView(id)}>
            {label}
          </button>
        ))}
      </div>
      <a href={robot === 'r1v2' ? '#/robot' : `#/robot/${robot}`}>{SIM_ROBOTS[robot].name} overview</a>
    </nav>
  )
}
