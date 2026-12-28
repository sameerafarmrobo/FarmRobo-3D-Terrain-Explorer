import { useEffect, useRef, useState } from 'react'
import './tools.css'
import { useStore } from '../sim/simStore.js'
import { TOOL_IDS, TOOLS } from './toolRegistry.js'
import { previewTool, removeTool, runTool, tools } from './toolStore.js'

const HOVER_DELAY = 60 // ms; ignores tools the pointer only sweeps across
const LITTLE_ROOM = '(max-height: 440px), (max-width: 640px) and (max-height: 720px)'

/** Hover, keyboard focus or tap fits a tool to the robot and shows it working. */
export default function ToolLibrary() {
  const { activeId } = useStore(tools)
  const [open, setOpen] = useState(() => !window.matchMedia(LITTLE_ROOM).matches)
  const timer = useRef(0)
  const { Controls } = TOOLS[activeId] ?? {}
  const cancel = () => clearTimeout(timer.current)
  useEffect(() => cancel, [])

  return (
    <section className="hud-panel tool-library" aria-label="Agricultural Tools Library">
      <button type="button" className="parts-toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span>Agricultural Tools</span>
        <span aria-hidden="true">{open ? '−' : '+'}</span>
      </button>
      {open && (
        <ul onPointerLeave={cancel}>
          {TOOL_IDS.map((id) => (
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
          <span role="status">{TOOLS[activeId].action}</span>
          <button type="button" className="btn btn-ghost" onClick={removeTool}>Remove</button>
        </div>
      )}
      {Controls && <Controls />}
    </section>
  )
}
