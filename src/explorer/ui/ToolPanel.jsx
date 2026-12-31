import SpecTable from './SpecTable.jsx'

/** Right-hand sheet of a tool. `size`: measured in its model, undefined while that loads. */
export default function ToolPanel({ tool, size, onClose }) {
  const source = tool.drawn && 'estimate'
  const specs = [
    { label: 'Length', value: size?.length ?? '…', source },
    { label: 'Width', value: size?.width ?? '…', source },
    { label: 'Height', value: size?.height ?? '…', source },
    ...(tool.specs ?? []),
  ]
  if (tool.weight) specs.push({ label: 'Weight', value: tool.weight })
  return (
    <aside className="rx-sheet" aria-label={`${tool.name} dimensions`}>
      <section aria-live="polite">
        <button type="button" className="rx-back" onClick={onClose}>
          ← Back to robot
        </button>
        <header className="rx-title-block rx-tool-title">
          <h2>{tool.name}</h2>
        </header>
        <SpecTable specs={specs} />
      </section>
    </aside>
  )
}
