/** Numbered component index. Hover or keyboard focus highlights the part, click selects it. */
export default function ComponentList({ components, activeId, selectedId, onHover, onSelect, onScroll }) {
  return (
    <nav className="rx-list" aria-label="Robot components" onScroll={onScroll}>
      <h2>Components</h2>
      <ol>
        {components.map(({ id, name }, i) => (
          <li key={id}>
            <button
              type="button"
              id={`component-${id}`}
              className={id === activeId ? 'is-active' : undefined}
              aria-pressed={id === selectedId}
              onPointerEnter={(e) => e.pointerType === 'mouse' && onHover(id)}
              onPointerLeave={() => onHover(null)}
              onFocus={(e) => e.target.matches(':focus-visible') && onHover(id)}
              onBlur={() => onHover(null)}
              onClick={() => onSelect(id)}
            >
              <span className="rx-num">{String(i + 1).padStart(2, '0')}</span>
              <span className="rx-name">{name}</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  )
}
