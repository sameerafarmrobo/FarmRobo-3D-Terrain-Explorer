function SpecTable({ specs }) {
  return (
    <dl className="rx-specs">
      {specs.map(({ label, value, source }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>
            {value}
            {source === 'demo' && <span className="rx-demo-tag">demo</span>}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** Right-hand sheet: robot title block, then the selected component. */
export default function DetailPanel({ robot, component, onClose }) {
  return (
    <aside className="rx-sheet" aria-label="Specifications">
      <section>
        <header className="rx-title-block">
          <div>
            <h2>{robot.name}</h2>
            <p>{robot.tagline}</p>
          </div>
          <svg viewBox="0 0 64 40" role="img" aria-label="FarmRobo">
            <path className="a" d="M6 30 32 6 58 30" />
            <path className="b" d="M18 34 32 21 46 34" />
          </svg>
        </header>
        <SpecTable specs={robot.specs} />
      </section>

      <section className="rx-component" aria-live="polite">
        {component ? (
          <>
            <header>
              <h2>{component.name}</h2>
              <button type="button" onClick={onClose} aria-label="Close component details">
                ×
              </button>
            </header>
            <dl className="rx-specs">
              <div>
                <dt>Type</dt>
                <dd>{component.type}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>
                  {component.status}
                  {robot.isDemo && <span className="rx-demo-tag">demo</span>}
                </dd>
              </div>
            </dl>
            <p>{component.description}</p>
            <h3>Specifications</h3>
            <SpecTable specs={component.specs} />
          </>
        ) : (
          <p className="rx-hint">Hover a component to find it on the robot. Click it to see its details here.</p>
        )}
      </section>

      {robot.isDemo && (
        <p className="rx-source-note">
          Values tagged <span className="rx-demo-tag">demo</span> are placeholders. The rest are published R1V2 figures.
          The 3D model is drawn from photos, and internal part positions are illustrative.
        </p>
      )}
    </aside>
  )
}
