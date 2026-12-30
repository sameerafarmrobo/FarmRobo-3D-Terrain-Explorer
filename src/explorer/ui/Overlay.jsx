import { useEffect, useImperativeHandle, useRef } from 'react'
import * as THREE from 'three'
import { DIMENSIONS as ROBOT_DIMENSIONS, PART_ANCHORS } from '../model/parts.js'

const v = new THREE.Vector3()
const MIN_DIMENSION_PX = 34
const sight = new THREE.Vector3()
const span = new THREE.Vector3()
const ray = new THREE.Raycaster()
const COVER_TOLERANCE = 0.07 // m; markers sit on or just inside the surface

/** True when another part of the robot is in front of the point. */
function isCovered(point, camera, robot) {
  v.set(...point)
  ray.far = v.distanceTo(camera.position) - COVER_TOLERANCE
  ray.set(camera.position, v.sub(camera.position).normalize())
  return ray.intersectObject(robot, true).length > 0
}

/**
 * 2D drawing layer over the 3D view: numbered markers, the leader line from the
 * component list to the robot, dimension lines and the tooltip.
 * `lines`: dimension lines, see DIMENSIONS in model/parts.js.
 * Positions change on every camera frame, so draw() writes to the DOM directly.
 */
export default function Overlay({ ref, components, activeId, tooltipId, showMarkers, showDimensions, lines = ROBOT_DIMENSIONS, onHover, onSelect }) {
  const root = useRef()
  const markers = useRef({})
  const dimensions = useRef({})
  const leader = useRef()
  const target = useRef()
  const tooltip = useRef()
  const settle = useRef(0)

  useEffect(() => () => clearTimeout(settle.current), [])

  useImperativeHandle(ref, () => ({
    draw(camera, canvas, robot) {
      if (!root.current) return
      const box = root.current.getBoundingClientRect()
      const view = canvas.getBoundingClientRect()
      const project = (point) => {
        v.set(...point).project(camera)
        return [view.left - box.left + ((v.x + 1) / 2) * view.width, view.top - box.top + ((1 - v.y) / 2) * view.height]
      }
      const nearest = (points) =>
        points.reduce((best, p) => (camera.position.distanceTo(v.set(...p)) < camera.position.distanceTo(new THREE.Vector3(...best)) - 1e-3 ? p : best))

      for (const { id } of components) {
        const el = markers.current[id]
        if (!el || !PART_ANCHORS[id]) continue
        const [x, y] = project(nearest(PART_ANCHORS[id]))
        el.style.transform = `translate(${x}px, ${y}px)`
      }

      // Ray casts are too slow for every frame, so wait until the camera rests.
      clearTimeout(settle.current)
      settle.current = setTimeout(() => {
        for (const [id, el] of Object.entries(markers.current)) {
          if (el && robot && PART_ANCHORS[id]) el.toggleAttribute('data-covered', isCovered(nearest(PART_ANCHORS[id]), camera, robot))
        }
      }, 120)

      for (const { id, from: a, to: b, nearSide, show } of lines) {
        const flip = ([px, py, pz]) => (nearSide && camera.position.z < 0 ? [px, py, -pz] : [px, py, pz])
        const from = flip(a)
        const to = flip(b)
        const g = dimensions.current[id]
        if (!g) continue
        const [x1, y1] = project(from)
        const [x2, y2] = project(to)
        const length = Math.hypot(x2 - x1, y2 - y1)
        // Hide lines seen nearly end-on, where the length would be misleading.
        span.set(...to).sub(v.set(...from)).normalize()
        camera.getWorldDirection(sight)
        const hidden =
          length < MIN_DIMENSION_PX || Math.abs(span.dot(sight)) > 0.85 || (show && !show(sight.clone().negate()))
        g.style.display = hidden ? 'none' : ''
        if (hidden) continue
        const nx = (-(y2 - y1) / length) * 6
        const ny = ((x2 - x1) / length) * 6
        g.firstChild.setAttribute(
          'd',
          `M${x1} ${y1}L${x2} ${y2}M${x1 - nx} ${y1 - ny}L${x1 + nx} ${y1 + ny}M${x2 - nx} ${y2 - ny}L${x2 + nx} ${y2 + ny}`,
        )
        g.lastChild.setAttribute('x', (x1 + x2) / 2)
        g.lastChild.setAttribute('y', (y1 + y2) / 2 + 4)
      }

      const anchors = PART_ANCHORS[activeId]
      if (!anchors) return
      const [x, y] = project(nearest(anchors))
      target.current?.setAttribute('transform', `translate(${x} ${y})`)

      const row = document.getElementById(`component-${activeId}`)?.getBoundingClientRect()
      const beside = row && row.right <= view.left + 1 // list is next to the view, not stacked above/below
      const stageLeft = view.left - box.left
      const sy = beside ? row.top - box.top + row.height / 2 : 0
      leader.current?.setAttribute('d', beside ? `M${row.right - box.left} ${sy}H${stageLeft + 26}L${x} ${y}` : '')

      if (tooltip.current) {
        // Next to the start of the leader line, on its outer side, so it never covers the part.
        const h = tooltip.current.offsetHeight
        const wanted = !beside ? 0 : y > sy ? sy - h - 10 : sy + 10
        const top = view.top - box.top
        const ty = Math.max(top + 10, Math.min(wanted, top + view.height - h - 10))
        // At the very top there is no room above the line: move right of it, over empty paper.
        const tx = beside && y > sy && wanted < top + 10 ? stageLeft + 150 : stageLeft + 34
        tooltip.current.style.transform = `translate(${tx}px, ${beside && wanted < top + 10 ? top + 10 : ty}px)`
      }
    },
  }))

  const tip = components.find((c) => c.id === tooltipId)

  return (
    <div className="rx-overlay" ref={root}>
      <svg aria-hidden="true">
        {showDimensions && !activeId &&
          lines.map(({ id, label }) => (
            <g key={id} className="rx-dim" ref={(el) => (dimensions.current[id] = el)}>
              <path />
              <text>{label}</text>
            </g>
          ))}
        {activeId && (
          <>
            <path className="rx-leader" ref={leader} />
            <g className="rx-target" ref={target}>
              <circle r="13" />
              <circle r="3" />
            </g>
          </>
        )}
      </svg>

      {showMarkers &&
        components.map(({ id, name }, i) => (
          <button
            key={id}
            type="button"
            tabIndex={-1} // the component list is the keyboard path
            aria-label={name}
            className={`rx-marker${activeId ? (id === activeId ? ' is-active' : ' is-dim') : ''}`}
            ref={(el) => (markers.current[id] = el)}
            onPointerEnter={() => onHover(id)}
            onPointerLeave={() => onHover(null)}
            onClick={() => onSelect(id)}
          >
            <span>{i + 1}</span>
          </button>
        ))}

      {tip && (
        <div className="rx-tooltip" ref={tooltip} role="status">
          <strong>{tip.name}</strong>
          {tip.specs.slice(0, 2).map((s) => (
            <span key={s.label}>
              {s.label}: {s.value}
              {s.source === 'demo' && <i className="rx-demo-tag">demo</i>}
            </span>
          ))}
          <em>Click for details</em>
        </div>
      )}
    </div>
  )
}
