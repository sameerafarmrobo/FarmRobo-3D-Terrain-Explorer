import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './explorer.css'
import { useRobotData } from './data/useRobotData.js'
import { TOOL_SPECS } from './data/toolSpecs.js'
import { robotFromHash, ROBOTS } from './robots.js'
import ExplorerScene from './scene/ExplorerScene.jsx'
import { DEFAULT_VIEW, getView } from './scene/views.js'
import { toolFrame } from './scene/toolFrame.js'
import ComponentList from './ui/ComponentList.jsx'
import DetailPanel from './ui/DetailPanel.jsx'
import Overlay from './ui/Overlay.jsx'
import ToolBar from './ui/ToolBar.jsx'
import ToolPanel from './ui/ToolPanel.jsx'
import ViewBar from './ui/ViewBar.jsx'

const NO_COMPONENTS = []

/** Interactive technical overview of a FarmRobo robot, and of each of its tools on its own. */
export default function RobotExplorer({ hash }) {
  const robotId = robotFromHash(hash)
  return <Overview key={robotId} robotId={robotId} /> // the key starts each robot with a fresh view
}

function Overview({ robotId }) {
  const config = ROBOTS[robotId]
  const { robot, error } = useRobotData(robotId)
  const [hoveredId, setHoveredId] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const [view, setView] = useState(DEFAULT_VIEW) // null once the user rotates freely
  const [markers, setMarkers] = useState(true)
  const [dimensions, setDimensions] = useState(true)
  const [scrolls, setScrolls] = useState(0)
  const [toolId, setToolId] = useState(null) // null: the robot
  const [readyTool, setReadyTool] = useState(null) // { id, box } of the loaded model
  const viewRef = useRef(null)
  const overlayRef = useRef(null)

  const select = useCallback((id) => setSelectedId((current) => (current === id ? null : id)), [])
  const tool = TOOL_SPECS.find((t) => t.id === toolId)
  const toolView = useMemo(() => (tool && readyTool?.id === tool.id ? { ...readyTool, ...toolFrame(readyTool.box, !!tool.drawn) } : null), [tool, readyTool])
  const showTool = (id) => {
    if (id === toolId) return
    setToolId(id)
    setReadyTool(null)
    setHoveredId(null)
    setSelectedId(null)
    setView(DEFAULT_VIEW)
  }
  const freeRotate = useCallback(() => setView(null), [])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      setSelectedId(null)
      setToolId(null)
    }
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
          FarmRobo <span>{tool ? tool.name : robot.name} technical overview</span>
        </h1>
        <span className="rx-view-title">{view ? getView(view).title : 'Free view'}</span>
        {robot.isDemo && !tool && <span className="rx-demo-banner">Demo data, not live</span>}
        <nav className="rx-robots" aria-label="Robot">
          {Object.values(ROBOTS).map(({ id, name }) => (
            <a key={id} href={id === 'r1v2' ? '#/robot' : `#/robot/${id}`} aria-current={id === robotId ? 'page' : undefined}>{name}</a>
          ))}
        </nav>
        <a href="#/">Terrain simulator</a>
      </header>

      <div className={`rx-body${tool ? ' is-tool' : ''}`}>
        {!tool && (
          <ComponentList
            components={robot.components}
            activeId={activeId}
            selectedId={selectedId}
            onHover={setHoveredId}
            onSelect={select}
            onScroll={() => setScrolls((n) => n + 1)}
          />
        )}
        <div className="rx-stage">
          <ExplorerScene
            robot={config}
            tool={tool}
            toolView={toolView}
            onToolReady={setReadyTool}
            activeId={activeId}
            view={view}
            viewRef={viewRef}
            overlayRef={overlayRef}
            redrawKey={`${activeId}|${hoveredId}|${markers}|${dimensions}|${scrolls}|${toolView?.id}`}
            onHoverPart={setHoveredId}
            onSelectPart={select}
            onUserRotate={freeRotate}
          />
        </div>
        {tool ? <ToolPanel key={tool.id} tool={tool} size={toolView?.size} onClose={() => showTool(null)} /> : <DetailPanel robot={robot} component={selected} onClose={() => setSelectedId(null)} />}
        <Overlay
          ref={overlayRef}
          components={tool ? NO_COMPONENTS : robot.components}
          activeId={activeId}
          tooltipId={hoveredId}
          showMarkers={markers}
          showDimensions={dimensions && (!tool || !!toolView)}
          anchors={config.anchors}
          lines={toolView?.dimensions ?? config.dimensions}
          onHover={setHoveredId}
          onSelect={select}
        />
        {tool && !toolView && <p className="rx-loading" role="status">Loading {tool.name}…</p>}
      </div>

      <footer className="rx-controls">
        <ViewBar
          view={view}
          onView={(id) => {
            setView(id)
            viewRef.current?.goTo(id)
          }}
          onZoom={(f) => viewRef.current?.zoom(f)}
          markers={markers}
          onMarkers={() => setMarkers((m) => !m)}
          markersDisabled={!!tool}
          dimensions={dimensions}
          onDimensions={() => setDimensions((d) => !d)}
        />
        <ToolBar robot={config} toolId={toolId} onSelect={showTool} />
      </footer>
    </main>
  )
}
