import { useEffect, useState } from 'react'
import './inspect.css'
import { ROBOT_COMPONENTS } from '../robot/robotComponents.js'
import { useStore } from '../sim/simStore.js'
import { clearSelection, hoverComponent, inspect, SMALL_SCREEN, toggleComponent } from './inspectStore.js'

/** Component list. Hover or keyboard focus highlights a part, click selects it. */
export default function ComponentExplorer({ onZoomTo }) {
  const { available, hoveredId, selectedId } = useStore(inspect)
  const [open, setOpen] = useState(() => !!onZoomTo || !window.matchMedia(SMALL_SCREEN).matches)
  const components = ROBOT_COMPONENTS.filter((c) => available.includes(c.id))
  const selected = components.find((c) => c.id === selectedId)

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && clearSelection()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      hoverComponent(null)
    }
  }, [])

  return (
    <section className={`hud-panel parts${open ? '' : ' is-closed'}`} aria-label="Component Explorer">
      <button type="button" className="parts-toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span>Component Explorer</span>
        <span aria-hidden="true">{open ? '−' : '+'}</span>
      </button>

      {open && (
        <ul onPointerLeave={() => hoverComponent(null)}>
          {components.map(({ id, label }) => (
            <li key={id}>
              <button
                type="button"
                data-component={id}
                aria-pressed={id === selectedId}
                className={id === hoveredId ? 'is-hovered' : undefined}
                onPointerEnter={(e) => e.pointerType === 'mouse' && hoverComponent(id)}
                onFocus={(e) => e.target.matches(':focus-visible') && hoverComponent(id)}
                onBlur={() => hoverComponent(null)}
                onClick={() => toggleComponent(id)}
              >
                {label}
              </button>
            </li>
          ))}
        </ul>
      )}

      {selected && (
        <div className="parts-selected">
          <strong>{selected.label}</strong>
          {onZoomTo && (
            <button type="button" className="btn btn-ghost" onClick={() => onZoomTo(selected.id)}>
              Zoom to part
            </button>
          )}
          <button type="button" className="btn btn-ghost" onClick={clearSelection}>
            Deselect
          </button>
        </div>
      )}
    </section>
  )
}
