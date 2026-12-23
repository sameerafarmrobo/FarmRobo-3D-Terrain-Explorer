import { useLayoutEffect, useRef } from 'react'
import { Environment, Lightformer, Sky } from '@react-three/drei'
import { FOG_COLOR, SUN_POSITION } from './sceneConfig.js'


/**
 * Sun + sky + image-based lighting. The environment map is rendered once from
 * a procedural sky and light panels, so no HDRI files are downloaded.
 */
export default function Lighting() {
  const sunRef = useRef()

  useLayoutEffect(() => {
    const sun = sunRef.current
    // Shadow camera covers the area around the robot with high detail.
    const cam = sun.shadow.camera
    cam.left = -22
    cam.right = 22
    cam.top = 22
    cam.bottom = -22
    cam.near = 1
    cam.far = 260
    cam.updateProjectionMatrix()
  }, [])

  return (
    <>
      <Sky
        distance={1500}
        sunPosition={SUN_POSITION}
        turbidity={5.5}
        rayleigh={1.1}
        mieCoefficient={0.004}
        mieDirectionalG={0.86}
      />
      <fog attach="fog" args={[FOG_COLOR, 40, 185]} />

      <directionalLight
        ref={sunRef}
        position={SUN_POSITION}
        intensity={3.2}
        color="#fff1dc"
        castShadow
        shadow-mapSize={[4096, 4096]}
        shadow-bias={-0.0002}
        shadow-normalBias={0.025}
        shadow-radius={3}
      />
      {/* Cool sky fill from above, warm bounce from the soil below */}
      <hemisphereLight args={['#bcd4ea', '#6b5238', 0.55]} />

      <Environment resolution={256} frames={1}>
        <Sky sunPosition={SUN_POSITION} turbidity={5.5} rayleigh={1.1} />
        <Lightformer form="rect" intensity={1.2} color="#fff4e2" position={[6, 8, 4]} scale={[10, 6, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={0.5} color="#cfe3ff" position={[-8, 5, -6]} scale={[12, 6, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={0.35} color="#8a6c4c" position={[0, -3, 0]} rotation-x={Math.PI / 2} scale={[30, 30, 1]} />
      </Environment>
    </>
  )
}
