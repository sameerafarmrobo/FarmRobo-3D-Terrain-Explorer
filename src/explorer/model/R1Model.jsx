import { memo, useMemo } from 'react'
import * as THREE from 'three'
import { HITCH, R1, STRUT, WHEELS } from './parts.js'
import {
  coilSpring,
  frontTrim,
  loft,
  logoTexture,
  taperedBox,
  treadLugs,
  tyreCarcass,
} from './geometry.js'

const C = R1.colors
const SIDES = [-1, 1]
const ALONG_Z = [Math.PI / 2, 0, 0]
const ALONG_X = [0, 0, Math.PI / 2]

// ---- Shared geometry (built once) ------------------------------------------

const station = (x, bottom, shoulder, shoulderZ, top, topZ) => ({
  x,
  half: [[bottom, 0.285], [Math.max(bottom + 0.03, shoulder - 0.1), 0.292], [shoulder, shoulderZ], [top, topZ]],
})
const HOOD = loft([
  station(0.01, 0.59, 0.757, 0.262, 0.8, 0.2),
  station(0.33, 0.59, 0.757, 0.262, 0.8, 0.2),
  station(0.42, 0.535, 0.757, 0.262, 0.8, 0.2),
  station(0.48, 0.395, 0.745, 0.262, 0.785, 0.2),
  station(0.61, 0.395, 0.7, 0.25, 0.72, 0.19),
  station(0.665, 0.41, 0.665, 0.235, 0.675, 0.18),
])
const HOOD_LID = loft([
  { x: 0.03, half: [[0.78, 0.2], [0.835, 0.165]] },
  { x: 0.2, half: [[0.78, 0.2], [0.855, 0.165]] },
  { x: 0.47, half: [[0.765, 0.2], [0.86, 0.155]] },
  { x: 0.655, half: [[0.67, 0.18], [0.7, 0.165]] },
])
/** Slanted grey panel at the front of the hood lid. */
const HOOD_PANEL = loft([
  { x: 0.478, half: [[0.85, 0.145], [0.859, 0.145]] },
  { x: 0.648, half: [[0.7, 0.155], [0.712, 0.155]] },
])
/** Orange brow above the front panel, wrapping down beside the headlights. */
const BROW = frontTrim(
  [
    [-0.225, 0.52], [-0.255, 0.545], [-0.255, 0.64], [-0.2, 0.7], [0.2, 0.7], [0.255, 0.64], [0.255, 0.545], [0.225, 0.52],
    [0.225, 0.605], [0.185, 0.655], [-0.185, 0.655], [-0.225, 0.605],
  ],
  0.045,
)
const MAST = taperedBox({ y: 0.6, x: [-0.1, 0.085], z: 0.115 }, { y: 1.11, x: [-0.085, -0.005], z: 0.1 })

/** Steel sheet in the XY plane, centred on z, with round holes [x, y, r] and openings (outlines). */
function cutSheet(outline, thickness, round, openings = []) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)))
  for (const [x, y, r] of round) shape.holes.push(new THREE.Path().absarc(x, y, r, 0, Math.PI * 2, true))
  for (const o of openings) shape.holes.push(new THREE.Path(o.map(([x, y]) => new THREE.Vector2(x, y))))
  const g = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 16 })
  return g.translate(0, 0, -thickness / 2)
}
// Rear hitch, from the lower tool pin (see HITCH)
const HITCH_MAST = cutSheet(
  [[-0.022, -0.05], [0.09, -0.05], [0.09, 0.375], [0.05, 0.43], [0.008, 0.43], [-0.004, 0.405], [-0.004, 0.215], [-0.022, 0.2]],
  0.008,
  [...HITCH.holes.map(([x, y]) => [x, y, 0.0075]), [0, 0, 0.0115], [0, HITCH.spacing, 0.0115]],
  [[[0.014, 0.05], [0.07, 0.05], [0.07, 0.14], [0.014, 0.14]]],
)
const HITCH_POST = cutSheet(
  [[0.084, -0.005], [0.1, 0], [0.14, 0.09], [0.165, 0.116], [0.165, 0.28], [0.084, 0.28]],
  0.006,
  [],
  [[[0.115, 0.21], [0.137, 0.21], [0.137, 0.25], [0.115, 0.25]], [[0.115, 0.14], [0.137, 0.14], [0.137, 0.185], [0.115, 0.185]]],
)
const TYRE = tyreCarcass(R1.wheelRadius, R1.wheelWidth)
const LUGS = treadLugs(R1.wheelRadius, R1.wheelWidth, 12)
const SPRING = coilSpring(0.03, 0.2, 7, 0.006)

// ---- Small building blocks -------------------------------------------------

function Mat({ color, metal = 0.1, rough = 0.6, ...props }) {
  return <meshStandardMaterial color={color} metalness={metal} roughness={rough} side={THREE.DoubleSide} {...props} />
}

function Box({ size, color, metal, rough, ...props }) {
  return (
    <mesh {...props}>
      <boxGeometry args={size} />
      <Mat color={color} metal={metal} rough={rough} />
    </mesh>
  )
}

function Cyl({ r, h, r2 = r, seg = 28, color, metal, rough, ...props }) {
  return (
    <mesh {...props}>
      <cylinderGeometry args={[r, r2, h, seg]} />
      <Mat color={color} metal={metal} rough={rough} />
    </mesh>
  )
}

function Geo({ geometry, color, metal, rough, ...props }) {
  return (
    <mesh geometry={geometry} {...props}>
      <Mat color={color} metal={metal} rough={rough} />
    </mesh>
  )
}

const UP = new THREE.Vector3(0, 1, 0)

/** Straight member between two points: round if `r` is given, else rectangular [thickness, width]. */
function Beam({ from, to, r, section, ...props }) {
  const a = new THREE.Vector3(...from)
  const dir = new THREE.Vector3(...to).sub(a)
  const len = dir.length()
  const place = {
    position: a.addScaledVector(dir, 0.5).toArray(),
    quaternion: new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize()),
  }
  return r ? <Cyl r={r} h={len} seg={16} {...place} {...props} /> : <Box size={[section[0], len, section[1]]} {...place} {...props} />
}

function Logo({ size, ...props }) {
  const map = useMemo(() => logoTexture(C.logo), [])
  return (
    <mesh {...props} userData={{ noEdges: true }}>
      <planeGeometry args={[size, size]} />
      <meshBasicMaterial map={map} transparent alphaTest={0.05} polygonOffset polygonOffsetFactor={-2} />
    </mesh>
  )
}

// ---- Robot parts -----------------------------------------------------------

function Structure() {
  return (
    <>
      <Geo geometry={HOOD} color={C.body} rough={0.5} />
      <Geo geometry={HOOD_LID} color={C.dark} />
      <Geo geometry={HOOD_PANEL} color={C.panel} rough={0.5} />
      <Geo geometry={BROW} color={C.orange} position={[0.645, 0, 0]} />
      {/* Black front panel in a dark frame */}
      <Box size={[0.012, 0.225, 0.44]} color={C.dark} position={[0.666, 0.54, 0]} />
      <Box size={[0.012, 0.2, 0.415]} color={C.black} rough={0.35} position={[0.671, 0.545, 0]} />
      <Logo size={0.145} position={[0.679, 0.54, 0]} rotation={[0, Math.PI / 2, 0]} />
      {SIDES.map((s) => (
        <group key={s}>
          {/* Headlight: black housing, white light ring, dark lens */}
          <group name={s < 0 ? 'headlightLeft' : 'headlightRight'} position={[0.69, 0.592, s * 0.178]}>
            <Cyl r={0.053} h={0.036} color={C.black} rotation={ALONG_X} />
            <mesh position={[0.019, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.04, 0.006, 10, 36]} />
              <Mat color="#ffffff" emissive="#ffffff" emissiveIntensity={0.7} />
            </mesh>
            <Cyl r={0.034} h={0.006} color="#3b4048" metal={0.6} rough={0.2} position={[0.018, 0, 0]} rotation={ALONG_X} />
            <Cyl r={0.013} h={0.006} color="#e9edf0" rough={0.2} position={[0.022, 0, 0]} rotation={ALONG_X} />
          </group>
          {/* Corner reflector */}
          <Box size={[0.07, 0.17, 0.008]} color={C.reflector} position={[0.575, 0.535, s * 0.288]} />
          {/* Inner wheel arch */}
          <Box size={[0.42, 0.2, 0.012]} color={C.black} position={[0.22, 0.52, s * 0.215]} />
          {/* Hood panel joint */}
          <Box size={[0.006, 0.006, 0.15]} color={C.black} position={[0.26, 0.856, s * 0.076]} />
          {/* Frame rail */}
          <Box size={[1.24, 0.05, 0.04]} color={C.dark} position={[-0.01, 0.395, s * 0.125]} />
          {/* Deck uprights and side rail */}
          {[-0.57, -0.06].map((x) => (
            <Box key={x} size={[0.035, 0.18, 0.03]} color={C.dark} position={[x, 0.5, s * 0.2]} />
          ))}
          {[[-0.61, -0.46], [-0.22, -0.05]].map(([a, b]) => (
            <group key={a}>
              <Beam from={[a, 0.605, s * 0.27]} to={[a + 0.035, 0.7, s * 0.27]} section={[0.018, 0.018]} color={C.black} />
              <Beam from={[a + 0.03, 0.7, s * 0.27]} to={[b - 0.03, 0.7, s * 0.27]} section={[0.018, 0.018]} color={C.black} />
              <Beam from={[b, 0.605, s * 0.27]} to={[b - 0.035, 0.7, s * 0.27]} section={[0.018, 0.018]} color={C.black} />
            </group>
          ))}
          <Beam from={[-0.48, 0.655, s * 0.27]} to={[-0.2, 0.655, s * 0.27]} r={0.008} color={C.black} />
          {/* Bumper bracket */}
          <Box size={[0.11, 0.04, 0.03]} color={C.dark} position={[0.635, 0.365, s * 0.13]} />
        </group>
      ))}
      {/* Cargo deck */}
      <Box size={[0.6, 0.03, 0.56]} color={C.dark} position={[-0.31, 0.595, 0]} />
      {[-0.5, -0.4, -0.3, -0.2].map((x) => (
        <Box key={x} size={[0.012, 0.006, 0.5]} color={C.rim} position={[x, 0.612, 0]} />
      ))}
      {/* Cross members, skid plate, tube bumper */}
      {[-0.6, 0.58].map((x) => (
        <Box key={x} size={[0.05, 0.05, 0.3]} color={C.dark} position={[x, 0.395, 0]} />
      ))}
      <Box size={[0.62, 0.012, 0.24]} color={C.dark} position={[0, 0.177, 0]} />
      <Cyl name="frontBumper" r={0.042} h={0.6} color={C.black} rough={0.45} position={[0.71, 0.345, 0]} rotation={ALONG_Z} />
      <Beam from={[-0.592, 0.655, -0.27]} to={[-0.592, 0.655, 0.27]} r={0.008} color={C.black} />
      {/* Rear hitch: no tool attached */}
      <group name="rearHitch">
        <group position={[HITCH.x, HITCH.lowPin, 0]}>
          {/* Mast: two plates with the lift actuator of the tool between them */}
          {SIDES.map((s) => (
            <group key={s}>
              <Geo geometry={HITCH_MAST} color={C.dark} position={[0, 0, s * 0.062]} />
              {HITCH.holes.slice(1).map(([x, y]) => (
                <mesh key={y} position={[x, y, s * 0.067]}>
                  <torusGeometry args={[0.0105, 0.003, 8, 24]} />
                  <Mat color={C.black} />
                </mesh>
              ))}
              {/* Post from the deck down past the frame rail */}
              {[0.135, 0.195].map((z) => (
                <Geo key={z} geometry={HITCH_POST} color={C.dark} position={[0, 0, s * z]} />
              ))}
              <Box size={[0.006, 0.285, 0.066]} color={C.dark} position={[0.087, 0.1375, s * 0.165]} />
            </group>
          ))}
          <Box size={[0.006, 0.08, 0.132]} color={C.dark} position={[0.087, 0.195, 0]} />
          <Box size={[0.006, 0.075, 0.132]} color={C.dark} position={[0.087, -0.0125, 0]} />
          <Box size={[0.06, 0.006, 0.116]} color={C.dark} position={[0.042, 0.044, 0]} />
          {/* Cross members that tie the mast to the posts */}
          <Box size={[0.04, 0.05, 0.4]} color={C.dark} position={[0.112, 0.25, 0]} />
          <Box size={[0.04, 0.05, 0.4]} color={C.dark} position={[0.112, 0.145, 0]} />
          {/* Power take-off for tools with a drive shaft */}
          <Cyl r={0.034} h={0.05} color={C.black} position={[0.115, HITCH.shaftY, 0]} rotation={ALONG_X} />
          <Cyl r={0.013} h={0.09} seg={12} color={C.metal} metal={0.6} rough={0.35} position={[0.045, HITCH.shaftY, 0]} rotation={ALONG_X} />
        </group>
      </group>
      {/* Mast with rear rails and crossbar */}
      <group name="sensorMast">
        <Geo geometry={MAST} color={C.dark} />
        {SIDES.map((s) => (
          <Beam key={s} from={[-0.105, 0.61, s * 0.105]} to={[-0.095, 1.12, s * 0.09]} section={[0.02, 0.02]} color={C.black} />
        ))}
        {/* Grey front edges, crossbar and its end brackets */}
        {SIDES.map((s) => (
          <group key={s}>
            <Beam from={[0.082, 0.62, s * 0.115]} to={[-0.004, 1.11, s * 0.1]} section={[0.014, 0.018]} color={C.body} />
            <Beam from={[-0.04, 1.095, s * 0.23]} to={[-0.04, 1.105, s * 0.12]} section={[0.012, 0.02]} color={C.black} />
          </group>
        ))}
        <Box size={[0.05, 0.036, 0.62]} color={C.black} position={[-0.04, 1.13, 0]} />
        <Logo size={0.15} position={[0.037, 0.985, 0]} rotation={[0, Math.PI / 2, 0]} />
        <Logo size={0.125} position={[-0.108, 0.93, 0]} rotation={[0, -Math.PI / 2, 0]} />
      </group>
      {/* Warning beacon on the robot's right */}
      <group name="statusBeacon">
        <Cyl r={0.016} h={0.26} color={C.metal} metal={0.5} position={[-0.02, 0.74, 0.17]} />
        <Cyl r={0.036} h={0.07} color={C.black} position={[-0.02, 0.9, 0.17]} />
        <Cyl r={0.035} r2={0.038} h={0.068} color="#f03a1c" rough={0.25} position={[-0.02, 0.969, 0.17]} />
      </group>
    </>
  )
}

function Sensors() {
  return (
    <>
      {/* LiDAR pod */}
      <group name="lidar">
        <Box size={[0.1, 0.018, 0.17]} color={C.black} position={[-0.035, 1.155, 0]} />
        <Box size={[0.13, 0.075, 0.22]} color={C.dark} position={[-0.035, 1.2, 0]} />
        <Box size={[0.138, 0.012, 0.23]} color={C.black} position={[-0.035, 1.242, 0]} />
        <Box size={[0.006, 0.03, 0.17]} color="#0b1220" metal={0.4} rough={0.15} position={[0.031, 1.2, 0]} />
      </group>
    </>
  )
}

function Lens({ x, y, z, dir }) {
  return (
    <group position={[x, y, z]}>
      <Cyl r={0.017} h={0.02} color={C.metal} metal={0.6} rough={0.3} rotation={ALONG_X} />
      <Cyl r={0.012} h={0.006} color="#0d1c38" metal={0.4} rough={0.1} position={[dir * 0.011, 0, 0]} rotation={ALONG_X} />
    </group>
  )
}

function Cameras() {
  return (
    <>
      <Box size={[0.03, 0.034, 0.05]} color={C.black} position={[-0.001, 1.13, 0]} />
      <Lens x={0.02} y={1.13} z={0} dir={1} />
      <Box size={[0.03, 0.04, 0.06]} color={C.black} position={[-0.115, 1.08, 0]} />
      <Lens x={-0.136} y={1.08} z={0} dir={-1} />
    </>
  )
}

function Navigation() {
  return (
    <>
      {SIDES.map((s) => (
        <group key={s}>
          <Cyl r={0.014} h={0.03} color={C.metal} metal={0.6} position={[-0.04, 1.155, s * 0.26]} />
          <Cyl r={0.078} r2={0.045} h={0.024} color={C.white} position={[-0.04, 1.176, s * 0.255]} />
          <mesh position={[-0.04, 1.188, s * 0.255]} scale={[1, 0.38, 1]} userData={{ noEdges: true }}>
            <sphereGeometry args={[0.08, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <Mat color={C.amber} rough={0.4} />
          </mesh>
          <Beam from={[-0.06, 1.14, s * 0.135]} to={[-0.06, 1.33, s * 0.137]} r={0.0055} color={C.black} />
        </group>
      ))}
    </>
  )
}

function PowerUnit() {
  return (
    <>
      <Box size={[0.26, 0.11, 0.49]} color={C.dark} position={[-0.23, 0.5, 0]} />
      {SIDES.map((s) => (
        <group key={s}>
          <Box size={[0.22, 0.075, 0.006]} color={C.rim} position={[-0.23, 0.5, s * 0.247]} />
          <Cyl r={0.012} h={0.012} color={C.black} position={[-0.15, 0.5, s * 0.252]} rotation={ALONG_Z} />
        </group>
      ))}
      {/* Emergency stop */}
      <Box size={[0.05, 0.05, 0.06]} color="#e8b51f" position={[-0.03, 0.64, -0.17]} />
      <Cyl r={0.022} h={0.026} color="#d3201b" position={[-0.03, 0.678, -0.17]} />
    </>
  )
}

function Battery() {
  return (
    <>
      <Box size={[0.52, 0.17, 0.2]} color="#3f4f46" position={[0, 0.275, 0]} />
      {[-0.17, 0, 0.17].map((x) => (
        <Box key={x} size={[0.02, 0.18, 0.21]} color={C.metal} metal={0.4} position={[x, 0.275, 0]} />
      ))}
      {SIDES.map((s) => (
        <Cyl key={s} r={0.012} h={0.025} color={s > 0 ? '#c5302a' : C.black} position={[0.22, 0.372, s * 0.05]} />
      ))}
    </>
  )
}

function Motors() {
  return (
    <>
      {SIDES.map((s) => (
        <group key={s}>
          <Cyl r={0.055} h={0.15} color={C.dark} metal={0.4} position={[0, 0.33, s * 0.205]} rotation={ALONG_Z} />
          {[0.15, 0.175, 0.2, 0.225, 0.25].map((z) => (
            <Cyl key={z} r={0.06} h={0.007} color={C.black} position={[0, 0.33, s * z]} rotation={ALONG_Z} />
          ))}
          <Cyl r={0.045} h={0.02} color={C.black} position={[0, 0.33, s * 0.288]} rotation={ALONG_Z} />
          <Cyl r={0.028} h={0.01} color={C.dark} position={[0, 0.33, s * 0.301]} rotation={ALONG_Z} />
          {/* Drive case to both wheels */}
          <Box size={[0.66, 0.06, 0.026]} color={C.dark} metal={0.3} position={[0, 0.21, s * 0.148]} />
        </group>
      ))}
    </>
  )
}

/** Outer group: suspension travel and steering. Inner group: rolling. Both are centred on the axle. */
function Wheels() {
  const { wheelRadius: R, wheelWidth: W, wheelZ } = R1
  return WHEELS.map(({ id, x, side }) => (
    <group key={id} name={id} position={[x, R, side * wheelZ]}>
      <group name={`${id}Spin`}>
        <mesh geometry={TYRE} userData={{ noEdges: true }}>
          <Mat color={C.tyre} rough={0.95} metal={0} />
        </mesh>
        <Geo geometry={LUGS} color={C.tyre} rough={0.95} metal={0} />
        {/* Deep black rim: barrel, recessed disc, hub and bolts */}
        <mesh rotation={ALONG_Z}>
          <cylinderGeometry args={[R * 0.6, R * 0.6, W * 0.82, 36, 1, true]} />
          <Mat color={C.rimBlack} metal={0.4} rough={0.5} />
        </mesh>
        <mesh position={[0, 0, side * W * 0.41]} userData={{ noEdges: true }}>
          <torusGeometry args={[R * 0.6, 0.007, 8, 40]} />
          <Mat color={C.dark} metal={0.4} rough={0.45} />
        </mesh>
        <Cyl r={R * 0.6} h={W * 0.3} color={C.rimBlack} metal={0.4} rough={0.5} rotation={ALONG_Z} />
        <Cyl r={R * 0.36} h={0.014} color={C.dark} position={[0, 0, side * W * 0.19]} rotation={ALONG_Z} />
        <Cyl r={R * 0.15} h={0.035} color={C.black} position={[0, 0, side * W * 0.26]} rotation={ALONG_Z} />
        {Array.from({ length: 5 }, (_, i) => {
          const a = (i / 5) * Math.PI * 2 + 0.3
          return (
            <Cyl
              key={i}
              r={0.007}
              h={0.014}
              seg={6}
              color={C.metal}
              metal={0.6}
              position={[Math.cos(a) * R * 0.26, Math.sin(a) * R * 0.26, side * W * 0.27]}
              rotation={ALONG_Z}
            />
          )
        })}
      </group>
    </group>
  ))
}

/** Per wheel: a coil-over whose origin is its fixed top mount, and an arm that moves with the axle. */
function Suspension() {
  return WHEELS.map(({ id, x, side }) => {
    const end = Math.sign(x)
    return (
      <group key={id}>
        <group name={`${id}Strut`} position={[end * 0.45, STRUT.topY, side * 0.15]}>
          <group position={[0, -STRUT.length / 2, 0]}>
            <mesh geometry={SPRING} userData={{ noEdges: true }}>
              <Mat color={C.rim} metal={0.4} rough={0.4} />
            </mesh>
            <Cyl r={0.015} h={0.26} color={C.metal} metal={0.6} rough={0.3} />
            <Cyl r={0.036} h={0.012} color={C.black} position={[0, 0.106, 0]} />
            <Cyl r={0.036} h={0.012} color={C.black} position={[0, -0.106, 0]} />
          </group>
        </group>
        <group name={`${id}Arm`}>
          <Beam from={[end * 0.45, 0.33, side * 0.15]} to={[x, 0.225, side * 0.165]} section={[0.03, 0.018]} color={C.dark} />
        </group>
      </group>
    )
  })
}

/** Ribbed black unit at the rear of the deck. Its function is assumed: to be confirmed. */
function Hydraulics() {
  return (
    <>
      <Box size={[0.13, 0.1, 0.15]} color={C.black} position={[-0.49, 0.662, 0]} />
      {[-0.05, -0.025, 0, 0.025, 0.05].map((z) => (
        <Box key={z} size={[0.138, 0.108, 0.008]} color={C.dark} position={[-0.49, 0.664, z]} />
      ))}
    </>
  )
}

/** Component id -> 3D part. Ids match the `components` in the robot data. */
const PARTS = {
  sensors: Sensors,
  camera: Cameras,
  gps: Navigation,
  power: PowerUnit,
  battery: Battery,
  motor: Motors,
  wheels: Wheels,
  suspension: Suspension,
  hydraulic: Hydraulics,
}

/**
 * FarmRobo R1V2 without a tool, split into one named group per component.
 * Used by the overview page, the terrain simulation and Robot View. The hover and
 * click callbacks are optional; without them the model is not a pointer target.
 */
function R1Model({ onHoverPart, onSelectPart }) {
  const events = (id) => onHoverPart && ({
    onPointerOver: (e) => {
      e.stopPropagation()
      if (!e.buttons) onHoverPart(id) // ignore while the user drags to rotate
    },
    onPointerOut: () => onHoverPart(null),
    onClick: (e) => {
      e.stopPropagation()
      if (id && e.delta < 5) onSelectPart(id)
    },
  })
  return (
    <>
      <group name="structure" userData={{ part: 'structure' }} {...events(null)}>
        <Structure />
      </group>
      {Object.entries(PARTS).map(([id, Part]) => (
        <group key={id} name={id} userData={{ part: id }} {...events(id)}>
          <Part />
        </group>
      ))}
    </>
  )
}

// Memoised: hover state changes must not re-render the ~200 meshes.
export default memo(R1Model)
