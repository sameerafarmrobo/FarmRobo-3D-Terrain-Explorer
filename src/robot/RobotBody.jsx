import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import { ROBOT, WHEEL_MOUNTS } from './robotConfig.js'

const { chassis, colors } = ROBOT
const CHASSIS_Y = chassis.clearance + chassis.height / 2
const CHASSIS_TOP = chassis.clearance + chassis.height

function Chassis() {
  return (
    <group name="chassis">
      {/* Main hull */}
      <RoundedBox
        args={[chassis.length, chassis.height, chassis.width]}
        radius={0.07}
        smoothness={4}
        position={[0, CHASSIS_Y, 0]}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial color={colors.body} roughness={0.38} metalness={0.05} clearcoat={0.6} clearcoatRoughness={0.3} />
      </RoundedBox>

      {/* Skid plate */}
      <mesh position={[0, chassis.clearance + 0.01, 0]} castShadow>
        <boxGeometry args={[chassis.length * 0.86, 0.04, chassis.width * 0.82]} />
        <meshStandardMaterial color={colors.dark} metalness={0.5} roughness={0.55} />
      </mesh>

      {/* FarmRobo green side stripes */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0.02, CHASSIS_Y - 0.03, s * (chassis.width / 2 + 0.002)]}>
          <boxGeometry args={[chassis.length * 0.84, 0.07, 0.006]} />
          <meshStandardMaterial color={colors.accent} roughness={0.35} emissive={colors.accent} emissiveIntensity={0.08} />
        </mesh>
      ))}

      {/* Upper electronics bay */}
      <RoundedBox
        args={[chassis.length * 0.72, 0.14, chassis.width * 0.84]}
        radius={0.04}
        smoothness={3}
        position={[-0.08, CHASSIS_TOP + 0.06, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color={colors.dark} roughness={0.5} metalness={0.3} />
      </RoundedBox>

      {/* Cooling vents on the bay */}
      {[-0.32, -0.22, -0.12].map((x) => (
        <mesh key={x} position={[x, CHASSIS_TOP + 0.135, 0]}>
          <boxGeometry args={[0.05, 0.01, chassis.width * 0.6]} />
          <meshStandardMaterial color="#111417" roughness={0.8} />
        </mesh>
      ))}
    </group>
  )
}

function SolarPanel() {
  const panelY = CHASSIS_TOP + 0.3
  const panelL = 1.3
  const panelW = 0.96
  const cols = 6
  const rows = 4
  return (
    <group name="solarPanel" position={[-0.06, 0, 0]}>
      {/* Support posts */}
      {[
        [0.45, 0.3],
        [0.45, -0.3],
        [-0.45, 0.3],
        [-0.45, -0.3],
      ].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, CHASSIS_TOP + 0.17, z]} castShadow>
          <cylinderGeometry args={[0.018, 0.018, 0.2, 10]} />
          <meshStandardMaterial color={colors.metal} metalness={0.9} roughness={0.3} />
        </mesh>
      ))}

      {/* Aluminium frame */}
      <mesh position={[0, panelY, 0]} castShadow receiveShadow>
        <boxGeometry args={[panelL, 0.035, panelW]} />
        <meshStandardMaterial color={colors.metal} metalness={0.85} roughness={0.35} />
      </mesh>
      {/* Photovoltaic glass */}
      <mesh position={[0, panelY + 0.019, 0]} receiveShadow>
        <boxGeometry args={[panelL - 0.04, 0.004, panelW - 0.04]} />
        <meshPhysicalMaterial
          color={colors.solar}
          metalness={0.4}
          roughness={0.18}
          clearcoat={1}
          clearcoatRoughness={0.05}
          envMapIntensity={1.4}
        />
      </mesh>
      {/* Cell grid lines */}
      {Array.from({ length: cols - 1 }, (_, i) => (
        <mesh key={`c${i}`} position={[-panelL / 2 + 0.02 + ((i + 1) * (panelL - 0.04)) / cols, panelY + 0.022, 0]}>
          <boxGeometry args={[0.006, 0.002, panelW - 0.04]} />
          <meshStandardMaterial color="#8fa3c0" metalness={0.8} roughness={0.3} />
        </mesh>
      ))}
      {Array.from({ length: rows - 1 }, (_, i) => (
        <mesh key={`r${i}`} position={[0, panelY + 0.022, -panelW / 2 + 0.02 + ((i + 1) * (panelW - 0.04)) / rows]}>
          <boxGeometry args={[panelL - 0.04, 0.002, 0.006]} />
          <meshStandardMaterial color="#8fa3c0" metalness={0.8} roughness={0.3} />
        </mesh>
      ))}
    </group>
  )
}

function FrontSensors() {
  const x = chassis.length / 2
  return (
    <group>
      {/* Bumper */}
      <RoundedBox name="frontBumper" args={[0.1, 0.14, chassis.width + 0.06]} radius={0.03} smoothness={3} position={[x + 0.02, chassis.clearance + 0.07, 0]} castShadow>
        <meshStandardMaterial color={colors.dark} roughness={0.6} metalness={0.3} />
      </RoundedBox>

      <group name="stereoCameras">
        {/* Sensor bar */}
        <RoundedBox args={[0.08, 0.09, 0.5]} radius={0.025} smoothness={3} position={[x - 0.02, CHASSIS_TOP + 0.05, 0]} castShadow>
          <meshStandardMaterial color="#15181b" roughness={0.35} metalness={0.4} />
        </RoundedBox>
        {/* Stereo camera lenses */}
        {[-0.16, 0.16].map((z) => (
          <group key={z} position={[x + 0.025, CHASSIS_TOP + 0.05, z]}>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.028, 0.028, 0.02, 20]} />
              <meshStandardMaterial color={colors.metal} metalness={0.9} roughness={0.2} />
            </mesh>
            <mesh position={[0.011, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.018, 0.018, 0.004, 20]} />
              <meshPhysicalMaterial color="#0a1530" metalness={0.2} roughness={0.05} clearcoat={1} />
            </mesh>
          </group>
        ))}
      </group>

      {/* LED headlights */}
      <group name="headlights">
        {[-0.29, 0.29].map((z) => (
          <mesh key={z} position={[x + 0.003, CHASSIS_Y + 0.04, z]}>
            <boxGeometry args={[0.012, 0.05, 0.13]} />
            <meshStandardMaterial color="#ffffff" emissive="#fff6dc" emissiveIntensity={2.2} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

function SensorMast() {
  const lidarRef = useRef()
  const beaconRef = useRef()

  useFrame((state, delta) => {
    if (lidarRef.current) lidarRef.current.rotation.y += delta * 6
    if (beaconRef.current) {
      const pulse = 0.5 + 0.5 * Math.sin(state.clock.elapsedTime * 3)
      beaconRef.current.emissiveIntensity = 0.6 + pulse * 2.4
    }
  })

  // Mast stands on the hull ahead of the solar panel, for a clear 360° LiDAR view.
  const mastX = 0.68
  const baseY = CHASSIS_TOP
  const mastH = 0.72
  const topY = baseY + mastH

  return (
    <group>
      {/* Mast */}
      <mesh name="sensorMast" position={[mastX, baseY + mastH / 2, 0]} castShadow>
        <cylinderGeometry args={[0.025, 0.035, mastH, 14]} />
        <meshStandardMaterial color={colors.dark} metalness={0.6} roughness={0.4} />
      </mesh>

      {/* LiDAR: fixed base + spinning head */}
      <group name="lidar">
        <mesh position={[mastX, topY + 0.02, 0]} castShadow>
          <cylinderGeometry args={[0.075, 0.08, 0.04, 28]} />
          <meshStandardMaterial color="#2b2f33" metalness={0.7} roughness={0.35} />
        </mesh>
        <group ref={lidarRef} position={[mastX, topY + 0.085, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.07, 0.07, 0.09, 28]} />
            <meshStandardMaterial color="#121416" metalness={0.5} roughness={0.25} />
          </mesh>
          {/* Emitter window (makes the spin visible) */}
          <mesh position={[0.066, 0, 0]}>
            <boxGeometry args={[0.012, 0.03, 0.05]} />
            <meshStandardMaterial color="#3aa0ff" emissive="#3aa0ff" emissiveIntensity={2} toneMapped={false} />
          </mesh>
        </group>
        <mesh position={[mastX, topY + 0.14, 0]}>
          <cylinderGeometry args={[0.06, 0.07, 0.02, 28]} />
          <meshStandardMaterial color={colors.body} roughness={0.4} />
        </mesh>
      </group>

      {/* GNSS antenna */}
      <group name="gnssAntenna" position={[-0.62, CHASSIS_TOP + 0.4, 0.28]}>
        <mesh position={[0, -0.04, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 0.1, 8]} />
          <meshStandardMaterial color={colors.metal} metalness={0.8} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.02, 0]} castShadow>
          <cylinderGeometry args={[0.07, 0.08, 0.035, 24]} />
          <meshStandardMaterial color={colors.body} roughness={0.35} />
        </mesh>
      </group>

      {/* Status beacon */}
      <group name="statusBeacon" position={[-0.62, CHASSIS_TOP + 0.4, -0.28]}>
        <mesh position={[0, -0.04, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 0.1, 8]} />
          <meshStandardMaterial color={colors.metal} metalness={0.8} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.03, 0]}>
          <sphereGeometry args={[0.035, 16, 12]} />
          <meshStandardMaterial ref={beaconRef} color={colors.accent} emissive="#3dff7a" emissiveIntensity={2} toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

function RearHitch() {
  const x = -chassis.length / 2
  return (
    <group>
      <RoundedBox name="rearBumper" args={[0.08, 0.14, chassis.width + 0.06]} radius={0.03} smoothness={3} position={[x - 0.02, chassis.clearance + 0.07, 0]} castShadow>
        <meshStandardMaterial color={colors.dark} roughness={0.6} metalness={0.3} />
      </RoundedBox>
      <mesh name="rearHitch" position={[x - 0.12, chassis.clearance + 0.07, 0]} castShadow>
        <boxGeometry args={[0.18, 0.06, 0.12]} />
        <meshStandardMaterial color={colors.metal} metalness={0.85} roughness={0.35} />
      </mesh>
      {/* Tail lights */}
      <group name="tailLights">
        {[-0.29, 0.29].map((z) => (
          <mesh key={z} position={[x - 0.003, CHASSIS_Y + 0.04, z]}>
            <boxGeometry args={[0.012, 0.04, 0.1]} />
            <meshStandardMaterial color="#ff3b30" emissive="#ff2a1a" emissiveIntensity={1.6} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/** Suspension arms and dampers linking the chassis to each wheel motor. */
function Suspension() {
  return (
    <group name="suspension">
      {WHEEL_MOUNTS.map(({ id, side, position: [wx, wy, wz] }) => {
        const s = side === 'left' ? -1 : 1
        const innerZ = s * (chassis.width / 2 - 0.02)
        const outerZ = wz - s * ROBOT.wheelWidth * 0.55
        const armLen = Math.abs(outerZ - innerZ)
        const armZ = (outerZ + innerZ) / 2
        return (
          <group key={id}>
            {/* Lower trailing arm */}
            <mesh position={[wx, wy + 0.02, armZ]} castShadow>
              <boxGeometry args={[0.14, 0.05, armLen]} />
              <meshStandardMaterial color={colors.dark} metalness={0.6} roughness={0.4} />
            </mesh>
            {/* Coil-over damper */}
            <mesh position={[wx - 0.1 * Math.sign(wx), wy + 0.17, armZ]} rotation={[s * 0.35, 0, 0]} castShadow>
              <cylinderGeometry args={[0.028, 0.028, 0.26, 12]} />
              <meshStandardMaterial color={colors.accent} metalness={0.4} roughness={0.35} />
            </mesh>
            <mesh position={[wx - 0.1 * Math.sign(wx), wy + 0.17, armZ]} rotation={[s * 0.35, 0, 0]}>
              <cylinderGeometry args={[0.014, 0.014, 0.32, 8]} />
              <meshStandardMaterial color={colors.metal} metalness={0.9} roughness={0.2} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

/** The FarmRobo body: everything except the wheels. Origin = ground contact plane. */
export default function RobotBody(props) {
  return (
    <group {...props}>
      <Chassis />
      <SolarPanel />
      <FrontSensors />
      <SensorMast />
      <RearHitch />
      <Suspension />
    </group>
  )
}
