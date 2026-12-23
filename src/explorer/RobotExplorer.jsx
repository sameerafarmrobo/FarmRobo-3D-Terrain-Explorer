import { useCallback, useEffect, useRef, useState } from 'react'
import './explorer.css'
import { useRobotData } from './data/useRobotData.js'
import ExplorerScene from './scene/ExplorerScene.jsx'
import { DEFAULT_VIEW, getView } from './scene/views.js'
import ComponentList from './ui/ComponentList.jsx'
import DetailPanel from './ui/DetailPanel.jsx'
import Overlay from './ui/Overlay.jsx'
import ViewBar from './ui/ViewBar.jsx'

/** Interactive technical overview of a FarmRobo robot. */
export default function RobotExplorer({ robotId = 'r1v2' }) {
  const { robot, error } = useRobotData(robotId)
  const [hoveredId, setHoveredId] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const [view, setView] = useState(DEFAULT_VIEW) // null once the user rotates freely
  const [markers, setMarkers] = useState(true)
  const [dimensions, setDimensions] = useState(true)
  const [scrolls, setScrolls] = useState(0)
  const viewRef = useRef(null)
  const overlayRef = useRef(null)

  const select = useCallback((id) => setSelectedId((current) => (current === id ? null : id)), [])
  const freeRotate = useCallback(() => setView(null), [])

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && setSelectedId(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (error) return <main className="rx rx-message">Robot details could not be loaded. Reload the page to try again.</main>
  if (!robot) return <main className="rx rx-message">Loading robot…</main>

  const activeId = hoveredId ?? selectedId
  const selected = robot.components.find((c) => c.id === selectedId)

  return (
    <main className="rx">
      <header className="rx-header">
        <h1>
          FarmRobo <span>{robot.name} technical overview</span>
        </h1>
        <span className="rx-view-title">{view ? getView(view).title : 'Free view'}</span>
        {robot.isDemo && <span className="rx-demo-banner">Demo data, not live</span>}
        <a href="#/">Terrain simulator</a>
      </header>

      <div className="rx-body">
        <ComponentList
          components={robot.components}
          activeId={activeId}
          selectedId={selectedId}
          onHover={setHoveredId}
          onSelect={select}
          onScroll={() => setScrolls((n) => n + 1)}
        />
        <div className="rx-stage">
          <ExplorerScene
            activeId={activeId}
            view={view}
            viewRef={viewRef}
            overlayRef={overlayRef}
            redrawKey={`${activeId}|${hoveredId}|${markers}|${dimensions}|${scrolls}`}
            onHoverPart={setHoveredId}
            onSelectPart={select}
            onUserRotate={freeRotate}
          />
        </div>
        <DetailPanel robot={robot} component={selected} onClose={() => setSelectedId(null)} />
        <Overlay
          ref={overlayRef}
          components={robot.components}
          activeId={activeId}
          tooltipId={hoveredId}
          showMarkers={markers}
          showDimensions={dimensions}
          onHover={setHoveredId}
          onSelect={select}
        />
      </div>

      <ViewBar
        view={view}
        onView={(id) => {
          setView(id)
          viewRef.current?.goTo(id)
        }}
        onZoom={(f) => viewRef.current?.zoom(f)}
        markers={markers}
        onMarkers={() => setMarkers((m) => !m)}
        dimensions={dimensions}
        onDimensions={() => setDimensions((d) => !d)}
      />
    </main>
  )
}
