import { VIEWS } from '../scene/views.js'

export default function ViewBar({ view, onView, onZoom, markers, onMarkers, dimensions, onDimensions }) {
  return (
    <footer className="rx-bar">
      <div className="rx-group" role="group" aria-label="View">
        {VIEWS.map(({ id, label }) => (
          <button key={id} type="button" aria-pressed={view === id} onClick={() => onView(id)}>
            {label}
          </button>
        ))}
      </div>
      <div className="rx-group" role="group" aria-label="Zoom">
        <button type="button" aria-label="Zoom out" onClick={() => onZoom(1.25)}>
          −
        </button>
        <button type="button" aria-label="Zoom in" onClick={() => onZoom(0.8)}>
          +
        </button>
      </div>
      <div className="rx-group" role="group" aria-label="Show">
        <button type="button" aria-pressed={markers} onClick={onMarkers}>
          Markers
        </button>
        <button type="button" aria-pressed={dimensions} onClick={onDimensions}>
          Dimensions
        </button>
      </div>
      <span className="rx-help">Drag to rotate · Scroll to zoom · Dashed marker: part is behind</span>
    </footer>
  )
}
