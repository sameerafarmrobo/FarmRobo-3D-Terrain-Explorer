import { TOOL_SPECS } from '../data/toolSpecs.js'

/** Chooses what the viewer shows: the robot, or one tool on its own. */
export default function ToolBar({ robot, toolId, onSelect }) {
  const items = [{ id: null, name: `${robot.name} Robot` }, ...TOOL_SPECS.filter((t) => robot.tools.includes(t.id))]
  return (
    <div className="rx-tools">
      <h2 id="rx-tools-title">View</h2>
      <div className="rx-group" role="group" aria-labelledby="rx-tools-title">
        {items.map(({ id, name }) => (
          <button key={name} type="button" aria-pressed={toolId === id} onClick={() => onSelect(id)}>
            {name}
          </button>
        ))}
      </div>
    </div>
  )
}
