import { useState } from 'react'
import './tools.css'
import { simControls, useStore } from '../sim/simStore.js'
import { TOOLS } from './toolRegistry.js'
import { ROBOT_TOOLS } from '../fields/machines.js'
import { transmitter, usesTransmitter } from '../transmitter/transmitter.js'
import { fitTool, removeTool, tools } from './toolStore.js'

const LITTLE_ROOM = '(max-height: 440px), (max-width: 640px) and (max-height: 720px)'

/** All tools of the robot, on every field. A click fits one to the robot. */
export default function ToolLibrary() {
  const { activeId } = useStore(tools)
  const { robot, mode } = useStore(simControls)
  const { tool: switchedOn } = useStore(transmitter)
  const off = usesTransmitter(robot) && mode === 'manual' && !switchedOn
  const toolIds = ROBOT_TOOLS[robot]
  const [open, setOpen] = useState(() => !window.matchMedia(LITTLE_ROOM).matches)
  const { Controls } = TOOLS[activeId] ?? {}

  return (
    <section className="hud-panel tool-library" aria-label="Agricultural Tools Library">
      <button type="button" className="parts-toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span>Agricultural Tools</span>
        <span aria-hidden="true">{open ? '−' : '+'}</span>
      </button>
      {open && (
        <ul>
          {toolIds.map((id) => (
            <li key={id}>
              <button
                type="button"
                data-tool={id}
                aria-pressed={id === activeId}
                title={TOOLS[id].action}
                onClick={() => fitTool(id)}
              >
                {TOOLS[id].label}
              </button>
            </li>
          ))}
        </ul>
      )}
      {activeId && (
        <div className="tool-status">
          <span role="status">{off ? 'Tool off' : TOOLS[activeId].action}</span>
          <button type="button" className="btn btn-ghost" onClick={removeTool}>Remove</button>
        </div>
      )}
      {Controls && <Controls />}
    </section>
  )
}
