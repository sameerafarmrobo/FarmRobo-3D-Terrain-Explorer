import { useEffect, useMemo } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { softShadowTexture } from '../model/geometry.js'
import R1Model from '../model/R1Model.jsx'
import HighlightedParts from '../model/HighlightedParts.jsx'
import ViewController from './ViewController.jsx'

/** Hands the camera to the 2D overlay after every rendered frame. */
function OverlaySync({ overlayRef, redrawKey }) {
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => invalidate(), [redrawKey, invalidate])
  useFrame(({ camera, gl, scene }) => {
    camera.updateMatrixWorld()
    overlayRef.current?.draw(camera, gl.domElement, scene.getObjectByName('robot'))
  })
  return null
}

/** Soft blob under the robot. */
function GroundShadow() {
  const map = useMemo(() => softShadowTexture(), [])
  return (
    <mesh position={[-0.02, -0.002, 0]} rotation-x={-Math.PI / 2}>
      <planeGeometry args={[1.75, 0.95]} />
      <meshBasicMaterial map={map} transparent depthWrite={false} opacity={0.6} />
    </mesh>
  )
}

export default function ExplorerScene({ activeId, view, viewRef, overlayRef, redrawKey, onHoverPart, onSelectPart, onUserRotate }) {
  return (
    <Canvas frameloop="demand" dpr={[1, 1.5]} camera={{ fov: 24, near: 0.1, far: 60 }} gl={{ antialias: true, alpha: true }}>
      <hemisphereLight args={['#ffffff', '#b8b09c', 1.5]} />
      <directionalLight position={[4, 6, 5]} intensity={2.1} />
      <directionalLight position={[-5, 3, -4]} intensity={1} />
      <Environment resolution={128} frames={1} environmentIntensity={0.7}>
        <color attach="background" args={['#d9d5c8']} />
        <Lightformer intensity={2} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[8, 8, 1]} />
        <Lightformer intensity={1.2} position={[6, 2, 3]} scale={[4, 4, 1]} target={[0, 0, 0]} />
      </Environment>

      <HighlightedParts activeId={activeId}>
        <R1Model onHoverPart={onHoverPart} onSelectPart={onSelectPart} />
      </HighlightedParts>

      <gridHelper args={[6, 24, '#a89f88', '#cfc8b5']} position={[0, -0.004, 0]} />
      <GroundShadow />

      <ViewController ref={viewRef} view={view} onUserMove={onUserRotate} />
      <OverlaySync overlayRef={overlayRef} redrawKey={redrawKey} />
    </Canvas>
  )
}
