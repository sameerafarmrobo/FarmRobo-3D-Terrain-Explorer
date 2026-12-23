import { useEffect, useImperativeHandle, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { DEFAULT_BOUNDS, DEFAULT_VIEW, fitDistance, getView } from './views.js'

const DURATION = 0.9 // s
const NO_INSETS = { top: 0, right: 0, bottom: 0, left: 0 }
const MAX_DISTANCE = 14
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)
const spherical = new THREE.Spherical()
const offset = new THREE.Vector3()

// What one-button drag / one-finger touch does; the other action moves to the second button / finger.
const DRAG_MODES = {
  rotate: {
    mouseButtons: { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN },
    touches: { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN },
  },
  pan: {
    mouseButtons: { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE },
    touches: { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE },
  },
}

/**
 * Mouse orbit/zoom (and optional pan) plus animated moves to the preset views.
 * `bounds` (THREE.Box3) is the volume the presets keep in frame.
 * `insets` (px) are canvas edges covered by panels: the picture is centred and fitted in what is left.
 * Ref: { goTo(viewId), zoom(factor), focus(box3) }.
 */
export default function ViewController({
  ref,
  view,
  onUserMove,
  bounds = DEFAULT_BOUNDS,
  insets = NO_INSETS,
  minDistance = 1.1,
  enablePan = false,
  dragMode = 'rotate',
}) {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const invalidate = useThree((s) => s.invalidate)
  const center = useMemo(() => bounds.getCenter(new THREE.Vector3()), [bounds])
  const controls = useRef()
  const tween = useRef(null)
  const placed = useRef(false)
  const dragFrom = useRef(null)

  const current = () => {
    const { target } = controls.current
    spherical.setFromVector3(offset.subVectors(camera.position, target))
    return { azimuth: spherical.theta, polar: spherical.phi, distance: spherical.radius, target: target.clone() }
  }

  const animateTo = (goal) => {
    dragFrom.current = null
    const from = current()
    const turn = goal.azimuth - from.azimuth
    // Always take the shorter way round.
    const azimuth = from.azimuth + Math.atan2(Math.sin(turn), Math.cos(turn))
    tween.current = { t: 0, from, to: { ...goal, azimuth } }
    invalidate()
  }

  const free = { width: size.width - insets.left - insets.right, height: size.height - insets.top - insets.bottom }
  // Field of view of the uncovered part of the canvas.
  const freeFov = () =>
    2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (free.height / size.height)))

  const goalFor = (id) => {
    const { azimuth, polar } = getView(id)
    const distance = fitDistance(bounds, { azimuth, polar }, freeFov(), free.width / free.height)
    return { azimuth, polar, distance, target: center }
  }

  const place = ({ azimuth, polar, distance, target }) => {
    controls.current.target.copy(target)
    camera.position.setFromSphericalCoords(distance, polar, azimuth).add(target)
    controls.current.update()
  }

  useImperativeHandle(ref, () => ({
    goTo: (id) => animateTo(goalFor(id)),
    zoom: (factor) => {
      const now = tween.current?.to ?? current()
      animateTo({ ...now, distance: THREE.MathUtils.clamp(now.distance * factor, minDistance, MAX_DISTANCE) })
    },
    /** Moves in on one part, keeping the viewing direction. */
    focus: (box) => {
      const now = current()
      const fit = fitDistance(box, now, freeFov(), free.width / free.height, 1.8)
      animateTo({ ...now, target: box.getCenter(new THREE.Vector3()), distance: Math.max(fit, minDistance) })
    },
  }))

  // Shift the picture so its centre is the centre of the uncovered area.
  useEffect(() => {
    const { width, height } = size
    camera.setViewOffset(width, height, (insets.right - insets.left) / 2, (insets.bottom - insets.top) / 2, width, height)
    invalidate()
  }, [camera, size, insets, invalidate])

  // First placement, and refit when the window changes while a preset is active.
  useEffect(() => {
    if (placed.current && !view) return
    tween.current = null
    place(goalFor(view ?? DEFAULT_VIEW))
    placed.current = true
    invalidate()
    // Only on resize: view changes are animated through goTo().
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.width, size.height, insets])

  useFrame((_, dt) => {
    const move = tween.current
    if (!move) return
    move.t = Math.min(1, move.t + Math.min(dt, 0.1) / DURATION)
    const k = ease(move.t)
    const mix = (key) => THREE.MathUtils.lerp(move.from[key], move.to[key], k)
    controls.current.enableDamping = false // drop leftover mouse momentum
    place({
      azimuth: mix('azimuth'),
      polar: mix('polar'),
      distance: mix('distance'),
      target: offset.lerpVectors(move.from.target, move.to.target, k).clone(),
    })
    controls.current.enableDamping = true
    if (move.t === 1) tween.current = null
    invalidate()
  }, -2)

  return (
    <OrbitControls
      ref={controls}
      target={center}
      enablePan={enablePan}
      {...DRAG_MODES[dragMode]}
      enableDamping
      dampingFactor={0.1}
      rotateSpeed={0.8}
      minDistance={minDistance}
      maxDistance={MAX_DISTANCE}
      minPolarAngle={0}
      maxPolarAngle={Math.PI / 2 + 0.05}
      onStart={() => {
        tween.current = null
        dragFrom.current = current()
      }}
      onChange={() => {
        // Zooming keeps the preset; turning or moving the robot by hand leaves it.
        const from = dragFrom.current
        const c = controls.current
        if (!from || !c || tween.current) return
        const turned = Math.abs(c.getAzimuthalAngle() - from.azimuth) + Math.abs(c.getPolarAngle() - from.polar)
        if (turned < 0.01 && c.target.distanceTo(from.target) < 0.005) return
        dragFrom.current = null
        onUserMove()
      }}
    />
  )
}
