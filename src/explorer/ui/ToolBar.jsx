import { TOOL_SPECS } from '../data/toolSpecs.js'

const ITEMS = [{ id: null, name: 'R1V2 Robot' }, ...TOOL_SPECS]

/** Chooses what the viewer shows: the robot, or one tool on its own. */
export default function ToolBar({ toolId, onSelect }) {
  return (
    <div className="rx-tools">
      <h2 id="rx-tools-title">View</h2>
      <div className="rx-group" role="group" aria-labelledby="rx-tools-title">
        {ITEMS.map(({ id, name }) => (
          <button key={name} type="button" aria-pressed={toolId === id} onClick={() => onSelect(id)}>
            {name}
          </button>
        ))}
      </div>
    </div>
  )
}
