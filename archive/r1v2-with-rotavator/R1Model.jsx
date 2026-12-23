import { memo, useMemo } from 'react'
import * as THREE from 'three'
import { R1, STRUT, WHEELS } from './parts.js'
import {
  coilSpring,
  frontSurround,
  hose,
  loft,
  logoTexture,
  plate,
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
  { x: 0.52, half: [[0.76, 0.2], [0.845, 0.15]] },
  { x: 0.655, half: [[0.67, 0.18], [0.695, 0.15]] },
])
const SURROUND = frontSurround(
  [[-0.235, 0.47], [-0.235, 0.63], [-0.2, 0.685], [0.2, 0.685], [0.235, 0.63], [0.235, 0.47], [0.2, 0.47], [0.2, 0.47]],
  [[-0.212, 0.475], [-0.212, 0.6], [-0.18, 0.648], [0.18, 0.648], [0.212, 0.6], [0.195, 0.475]],
  0.02,
)
const MAST = taperedBox({ y: 0.6, x: [-0.1, 0.085], z: 0.095 }, { y: 1.11, x: [-0.085, -0.005], z: 0.068 })
const LIFT_PLATE = plate([[-0.8, 0.2], [-0.64, 0.24], [-0.6, 0.56], [-0.62, 0.72], [-0.7, 0.72], [-0.8, 0.5]], 0.014)
const TOOL_PLATE = plate([[-1.13, 0.17], [-1.04, 0.17], [-1.04, 0.46], [-1.1, 0.48], [-1.13, 0.46]], 0.014)
const SHIELD = plate(
  [[-1.02, 0.325], [-1.3, 0.325], [-1.45, 0.16], [-1.44, 0.15], [-1.295, 0.313], [-1.02, 0.313]],
  0.6,
)
const TYRE = tyreCarcass(R1.wheelRadius, R1.wheelWidth)
const LUGS = treadLugs(R1.wheelRadius, R1.wheelWidth, 16)
const SPRING = coilSpring(0.03, 0.2, 7, 0.006)
const HOSES = SIDES.map((s) =>
  hose([[-0.64, 0.68, s * 0.03], [-0.72, 0.62, s * 0.08], [-0.76, 0.7, s * 0.06], [-0.84, 0.63, s * 0.015]], 0.007),
)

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
  const map = useMemo(() => logoTexture('#ff7a2e'), [])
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
      <Geo geometry={SURROUND} color={C.orange} position={[0.662, 0, 0]} />
      <Box size={[0.012, 0.18, 0.415]} color={C.black} position={[0.67, 0.55, 0]} />
      {[0.49, 0.515, 0.54].map((y) => (
        <Box key={y} size={[0.006, 0.007, 0.36]} color={C.dark} position={[0.678, y, 0]} />
      ))}
      <Logo size={0.12} position={[0.684, 0.575, 0]} rotation={[0, Math.PI / 2, 0]} />
      {SIDES.map((s) => (
        <group key={s}>
          {/* Headlight */}
          <group name={s < 0 ? 'headlightLeft' : 'headlightRight'}>
            <Cyl r={0.043} h={0.03} color={C.metal} metal={0.7} rough={0.3} position={[0.685, 0.6, s * 0.155]} rotation={ALONG_X} />
            <mesh position={[0.702, 0.6, s * 0.155]} rotation={ALONG_X}>
              <cylinderGeometry args={[0.034, 0.034, 0.006, 28]} />
              <Mat color="#fffbe9" emissive="#fff3cf" emissiveIntensity={0.5} />
            </mesh>
          </group>
          {/* Corner reflector */}
          <Box size={[0.07, 0.15, 0.008]} color={C.orange} position={[0.575, 0.535, s * 0.288]} />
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
          <Beam from={[-0.58, 0.695, s * 0.27]} to={[-0.03, 0.695, s * 0.27]} r={0.009} color={C.black} />
          <Beam from={[-0.61, 0.61, s * 0.27]} to={[-0.58, 0.695, s * 0.27]} r={0.009} color={C.black} />
          <Beam from={[-0.12, 0.61, s * 0.27]} to={[-0.03, 0.695, s * 0.27]} r={0.009} color={C.black} />
          {/* Bumper bracket */}
          <Box size={[0.08, 0.05, 0.03]} color={C.dark} position={[0.635, 0.37, s * 0.13]} />
        </group>
      ))}
      {/* Cargo deck */}
      <Box size={[0.6, 0.03, 0.56]} color={C.dark} position={[-0.31, 0.595, 0]} />
      {[-0.5, -0.4, -0.3, -0.2].map((x) => (
        <Box key={x} size={[0.012, 0.006, 0.5]} color={C.rim} position={[x, 0.612, 0]} />
      ))}
      {/* Cross members, skid plate, front bumper */}
      {[-0.6, 0.58].map((x) => (
        <Box key={x} size={[0.05, 0.05, 0.3]} color={C.dark} position={[x, 0.395, 0]} />
      ))}
      <Box size={[0.62, 0.012, 0.24]} color={C.dark} position={[0, 0.177, 0]} />
      <Box name="frontBumper" size={[0.05, 0.08, 0.6]} color={C.black} position={[0.69, 0.345, 0]} />
      {/* Mast with rear rails and crossbar */}
      <group name="sensorMast">
        <Geo geometry={MAST} color={C.dark} />
        {SIDES.map((s) => (
          <Beam key={s} from={[-0.105, 0.61, s * 0.085]} to={[-0.095, 1.12, s * 0.07]} section={[0.02, 0.02]} color={C.black} />
        ))}
        <Box size={[0.05, 0.028, 0.62]} color={C.black} position={[-0.04, 1.13, 0]} />
        <Logo size={0.125} position={[0.036, 0.965, 0]} rotation={[0, Math.PI / 2, 0]} />
        <Logo size={0.125} position={[-0.108, 0.93, 0]} rotation={[0, -Math.PI / 2, 0]} />
      </group>
      {/* Warning beacon on the robot's right */}
      <group name="statusBeacon">
        <Beam from={[-0.02, 0.6, 0.15]} to={[-0.02, 0.9, 0.15]} r={0.014} color={C.black} />
        <Cyl r={0.038} h={0.03} color={C.black} position={[-0.02, 0.905, 0.15]} />
        <Cyl r={0.03} r2={0.034} h={0.06} color="#ff5a1c" rough={0.25} position={[-0.02, 0.95, 0.15]} />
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
        <Box size={[0.095, 0.05, 0.16]} color={C.dark} position={[-0.035, 1.19, 0]} />
        <Box size={[0.006, 0.026, 0.13]} color="#0b1220" metal={0.4} rough={0.15} position={[0.0135, 1.19, 0]} />
      </group>
      {/* Obstacle sensors in the bumper */}
      <group name="obstacleSensors">
        {[-0.23, -0.08, 0.08, 0.23].map((z) => (
          <Cyl key={z} r={0.017} h={0.014} color={C.metal} metal={0.5} position={[0.718, 0.345, z]} rotation={ALONG_X} />
        ))}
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
      <Box size={[0.035, 0.045, 0.16]} color={C.black} position={[0.012, 1.085, 0]} />
      {SIDES.map((s) => (
        <Lens key={s} x={0.036} y={1.085} z={s * 0.05} dir={1} />
      ))}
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
          <Cyl r={0.068} r2={0.062} h={0.016} color={C.white} position={[-0.04, 1.176, s * 0.26]} />
          <mesh position={[-0.04, 1.184, s * 0.26]} scale={[1, 0.5, 1]} userData={{ noEdges: true }}>
            <sphereGeometry args={[0.068, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <Mat color={C.white} rough={0.4} />
          </mesh>
          <Beam from={[-0.06, 1.14, s * 0.115]} to={[-0.06, 1.3, s * 0.12]} r={0.0055} color={C.black} />
          <Beam from={[-0.06, 1.14, s * 0.15]} to={[-0.06, 1.28, s * 0.158]} r={0.0055} color={C.black} />
        </group>
      ))}
    </>
  )
}

function PowerUnit() {
  return (
    <>
      <Box size={[0.26, 0.11, 0.49]} color={C.metal} metal={0.35} rough={0.45} position={[-0.23, 0.5, 0]} />
      {SIDES.map((s) => (
        <group key={s}>
          <Box size={[0.22, 0.075, 0.006]} color="#cfd3d7" metal={0.3} position={[-0.23, 0.5, s * 0.247]} />
          <Cyl r={0.012} h={0.012} color={C.orange} position={[-0.15, 0.5, s * 0.252]} rotation={ALONG_Z} />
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
          <Cyl r={0.028} h={0.01} color={C.white} position={[0, 0.33, s * 0.301]} rotation={ALONG_Z} />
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
        <Cyl r={R * 0.61} h={W * 0.7} color={C.rim} metal={0.4} rough={0.5} rotation={ALONG_Z} />
        <mesh position={[0, 0, side * W * 0.4]} userData={{ noEdges: true }}>
          <torusGeometry args={[R * 0.6, 0.007, 8, 40]} />
          <Mat color={C.metal} metal={0.5} rough={0.4} />
        </mesh>
        <Cyl r={R * 0.4} h={0.012} color={C.dark} position={[0, 0, side * W * 0.37]} rotation={ALONG_Z} />
        <Cyl r={R * 0.16} h={0.03} color={C.black} position={[0, 0, side * W * 0.42]} rotation={ALONG_Z} />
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
              position={[Math.cos(a) * R * 0.28, Math.sin(a) * R * 0.28, side * W * 0.43]}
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
              <Mat color={C.orange} metal={0.2} rough={0.4} />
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

function Hydraulics() {
  return (
    <>
      {SIDES.map((s) => (
        <Geo key={s} geometry={LIFT_PLATE} color={C.dark} position={[0, 0, s * 0.085]} />
      ))}
      <Box size={[0.05, 0.05, 0.17]} color={C.black} position={[-0.66, 0.3, 0]} />
      {/* Power pack */}
      <Cyl r={0.045} h={0.15} color={C.black} position={[-0.66, 0.77, 0]} />
      <Cyl r={0.047} h={0.02} color={C.metal} metal={0.5} position={[-0.66, 0.7, 0]} />
      <Cyl r={0.03} r2={0.043} h={0.025} color={C.black} position={[-0.66, 0.857, 0]} />
      {/* Lift cylinder */}
      <Beam from={[-0.73, 0.69, 0]} to={[-0.94, 0.55, 0]} r={0.024} color={C.black} />
      <Beam from={[-0.92, 0.563, 0]} to={[-1.07, 0.463, 0]} r={0.011} color="#dfe3e6" metal={0.7} rough={0.2} />
      <Cyl r={0.018} h={0.19} color={C.metal} metal={0.5} position={[-0.73, 0.69, 0]} rotation={ALONG_Z} />
      {HOSES.map((g, i) => (
        <mesh key={i} geometry={g} userData={{ noEdges: true }}>
          <Mat color={C.black} rough={0.5} />
        </mesh>
      ))}
    </>
  )
}

function Rotavator() {
  return (
    <>
      {/* Parallel linkage */}
      {SIDES.map((s) => (
        <group key={s}>
          <Beam from={[-0.76, 0.475, s * 0.115]} to={[-1.08, 0.435, s * 0.115]} section={[0.045, 0.028]} color={C.orange} />
          <Beam from={[-0.76, 0.27, s * 0.115]} to={[-1.08, 0.23, s * 0.115]} section={[0.045, 0.028]} color={C.orange} />
          <Geo geometry={TOOL_PLATE} color={C.dark} position={[0, 0, s * 0.095]} />
        </group>
      ))}
      <Cyl r={0.012} h={0.23} color={C.metal} metal={0.5} position={[-1.075, 0.462, 0]} rotation={ALONG_Z} />
      {/* Gearbox and tool motor */}
      <Box size={[0.12, 0.13, 0.12]} color={C.dark} position={[-1.19, 0.385, 0]} />
      <Cyl r={0.05} h={0.11} color={C.black} position={[-1.19, 0.5, 0]} />
      <Box size={[0.05, 0.2, 0.05]} color={C.dark} position={[-1.19, 0.24, 0]} />
      <Geo geometry={SHIELD} color={C.dark} />
      <Box size={[0.012, 0.012, 0.6]} color={C.orange} position={[-1.445, 0.158, 0]} />
      {/* Rotor */}
      <Cyl r={0.018} h={0.58} color={C.metal} metal={0.5} position={[-1.19, 0.145, 0]} rotation={ALONG_Z} />
      {[-0.23, -0.15, -0.07, 0.07, 0.15, 0.23].map((z, k) =>
        Array.from({ length: 4 }, (_, i) => (
          <group key={`${z}${i}`} position={[-1.19, 0.145, z]} rotation={[0, 0, (i / 4) * Math.PI * 2 + k * 0.35]}>
            <Box size={[0.022, 0.11, 0.007]} color={C.black} metal={0.4} position={[0, 0.062, 0]} />
            <Box size={[0.022, 0.007, 0.045]} color={C.metal} metal={0.5} position={[0, 0.117, Math.sign(z) * 0.02]} />
          </group>
        )),
      )}
      {SIDES.map((s) => (
        <Cyl key={s} r={0.125} h={0.007} color={C.dark} position={[-1.19, 0.145, s * 0.292]} rotation={ALONG_Z} />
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
  attachments: Rotavator,
}

/**
 * FarmRobo R1V2 with a rotavator, split into one named group per component.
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
