import { useEffect, useRef, useState } from 'react'
import './tools.css'
import { simControls, useStore } from '../sim/simStore.js'
import { ROBOT_TOOLS, TOOLS } from './toolRegistry.js'
import { FIELDS, isField } from '../fields/fieldSetup.js'
import { transmitter, usesTransmitter } from '../transmitter/transmitter.js'
import { previewTool, removeTool, runTool, tools } from './toolStore.js'

const HOVER_DELAY = 60 // ms; ignores tools the pointer only sweeps across
const LITTLE_ROOM = '(max-height: 440px), (max-width: 640px) and (max-height: 720px)'

/** Hover, keyboard focus or tap fits a tool to the robot and shows it working. */
export default function ToolLibrary() {
  const { activeId } = useStore(tools)
  const { robot, mode, terrain } = useStore(simControls)
  const { tool: switchedOn } = useStore(transmitter)
  const off = usesTransmitter(robot) && mode === 'manual' && !switchedOn
  const onField = isField(terrain)
  const toolIds = onField ? FIELDS[terrain].tools[robot] : ROBOT_TOOLS[robot]
  const [open, setOpen] = useState(() => !window.matchMedia(LITTLE_ROOM).matches)
  const timer = useRef(0)
  const { Controls, fieldControls } = TOOLS[activeId] ?? {}
  const cancel = () => clearTimeout(timer.current)
  useEffect(() => cancel, [])
  if (!toolIds.length) return null

  return (
    <section className="hud-panel tool-library" aria-label="Agricultural Tools Library">
      <button type="button" className="parts-toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span>Agricultural Tools</span>
        <span aria-hidden="true">{open ? '−' : '+'}</span>
      </button>
      {open && (
        <ul onPointerLeave={cancel}>
          {toolIds.map((id) => (
            <li key={id}>
              <button
                type="button"
                data-tool={id}
                aria-pressed={id === activeId}
                title={TOOLS[id].action}
                onPointerEnter={(e) => {
                  if (e.pointerType !== 'mouse') return
                  cancel()
                  timer.current = setTimeout(previewTool, HOVER_DELAY, id)
                }}
                onFocus={(e) => e.target.matches(':focus-visible') && previewTool(id)}
                onClick={() => runTool(id)}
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
      {Controls && (!onField || fieldControls) && <Controls />}
    </section>
  )
}
