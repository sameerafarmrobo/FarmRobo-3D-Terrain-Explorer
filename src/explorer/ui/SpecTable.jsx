/** Rows of { label, value, source }. */
export default function SpecTable({ specs }) {
  return (
    <dl className="rx-specs">
      {specs.map(({ label, value, source }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>
            {value}
            {source === 'demo' && <span className="rx-demo-tag">demo</span>}
            {source === 'estimate' && <span className="rx-demo-tag">estimated</span>}
          </dd>
        </div>
      ))}
    </dl>
  )
}
