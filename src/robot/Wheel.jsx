import { forwardRef, useMemo } from 'react'
import { ROBOT } from './robotConfig.js'

const LUG_COUNT = 18
const SPOKE_COUNT = 5

/**
 * Off-road agricultural wheel: knobbly tyre, alloy rim, hub and in-wheel motor.
 * The axle runs along local Z. `side` puts the rim face on the outside.
 * The forwarded ref points at the spinning part, for animation later.
 */
const Wheel = forwardRef(function Wheel(
  { side = 'left', radius = ROBOT.wheelRadius, width = ROBOT.wheelWidth, ...props },
  spinRef,
) {
  const { tyre, rim, dark, accent, metal } = ROBOT.colors
  const outward = side === 'left' ? -1 : 1 // +Z is the robot's right side

  const lugs = useMemo(
    () =>
      Array.from({ length: LUG_COUNT }, (_, i) => {
        const a = (i / LUG_COUNT) * Math.PI * 2
        // Alternating chevron-style offset across the tread
        const zOff = (i % 2 === 0 ? 1 : -1) * width * 0.18
        return { a, zOff }
      }),
    [width],
  )

  const tyreR = radius * 0.9
  const rimR = radius * 0.62

  return (
    <group {...props}>
      {/* In-wheel motor housing (does not spin) */}
      <mesh position={[0, 0, -outward * width * 0.42]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[radius * 0.36, radius * 0.4, width * 0.5, 24]} />
        <meshStandardMaterial color={dark} metalness={0.6} roughness={0.45} />
      </mesh>

      <group ref={spinRef}>
        {/* Tyre carcass */}
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[tyreR, tyreR, width, 40, 1]} />
          <meshStandardMaterial color={tyre} roughness={0.95} metalness={0} />
        </mesh>
        {/* Rounded shoulders */}
        {[-1, 1].map((s) => (
          <mesh key={s} position={[0, 0, (s * width) / 2]} castShadow>
            <torusGeometry args={[tyreR - 0.035, 0.035, 10, 40]} />
            <meshStandardMaterial color={tyre} roughness={0.95} />
          </mesh>
        ))}

        {/* Tread lugs */}
        {lugs.map(({ a, zOff }, i) => (
          <mesh
            key={i}
            position={[Math.cos(a) * (tyreR + 0.025), Math.sin(a) * (tyreR + 0.025), zOff]}
            rotation={[0, 0, a]}
            castShadow
          >
            <boxGeometry args={[0.06, 0.07, width * 0.55]} />
            <meshStandardMaterial color={tyre} roughness={0.9} />
          </mesh>
        ))}

        {/* Rim dish */}
        <mesh position={[0, 0, outward * width * 0.08]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[rimR, rimR, width * 0.86, 32]} />
          <meshStandardMaterial color={rim} metalness={0.85} roughness={0.3} />
        </mesh>
        {/* Rim lip */}
        <mesh position={[0, 0, outward * width * 0.51]}>
          <torusGeometry args={[rimR, 0.018, 8, 36]} />
          <meshStandardMaterial color={metal} metalness={0.9} roughness={0.25} />
        </mesh>

        {/* Spokes */}
        {Array.from({ length: SPOKE_COUNT }, (_, i) => {
          const a = (i / SPOKE_COUNT) * Math.PI * 2
          return (
            <mesh
              key={i}
              position={[Math.cos(a) * rimR * 0.5, Math.sin(a) * rimR * 0.5, outward * width * 0.52]}
              rotation={[0, 0, a]}
            >
              <boxGeometry args={[rimR * 0.85, 0.05, 0.03]} />
              <meshStandardMaterial color={dark} metalness={0.7} roughness={0.35} />
            </mesh>
          )
        })}

        {/* Hub cap with green accent ring */}
        <mesh position={[0, 0, outward * width * 0.55]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[radius * 0.17, radius * 0.19, 0.05, 24]} />
          <meshStandardMaterial color={metal} metalness={0.9} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0, outward * width * 0.565]}>
          <torusGeometry args={[radius * 0.2, 0.012, 8, 24]} />
          <meshStandardMaterial color={accent} roughness={0.4} emissive={accent} emissiveIntensity={0.15} />
        </mesh>
      </group>
    </group>
  )
})

export default Wheel
