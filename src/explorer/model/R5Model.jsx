import { memo, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { R5 } from './r5Parts.js'
import { loft, plate } from './geometry.js'
import { ALONG_X, ALONG_Z, SIDES } from './axes.js'
import { Beam, Box, Cyl, Geo, Logo, Mat } from './primitives.jsx'
import { lugGeometry, placeLugs, trackBelt, trackLugs, trackPath } from './trackGeometry.js'

const C = R5.colors
const { track: T, deck: D, hood: H, bay: B, mount: M } = R5

// ---- Shared geometry (built once) ------------------------------------------

const PATH = trackPath(T.rear, T.front)
const BELT = trackBelt(PATH, T.lug, T.lug + T.belt, T.width)
const LUGS = trackLugs(PATH, T)
const LUG_ROWS = SIDES.map((side) => lugGeometry(PATH, T, side))
const REAR_INSIDE = T.rear.r - T.lug - T.belt
const FRONT_INSIDE = T.front.r - T.lug - T.belt

const LID_SLOPE = Math.atan2(H.frontTop - H.rearTop, H.front - H.rear)

/** Low side decks: a flat top that falls gently outwards. */
const DECK = loft([
  { x: D.rear, half: [[D.bottom, D.z], [0.366, D.z], [0.402, H.z]] },
  { x: D.front, half: [[D.bottom, D.z], [0.362, D.z], [0.392, H.z]] },
])
/** Centre hood: level with the decks at the rear, standing proud of them at the front. */
const HOOD = loft([
  { x: H.rear, half: [[0.33, H.z + 0.004], [H.rearTop - 0.006, H.z + 0.004], [H.rearTop, H.z - 0.006]] },
  { x: H.front, half: [[0.33, H.z + 0.016], [H.frontTop - 0.012, H.z + 0.004], [H.frontTop, H.z - 0.01]] },
])
const FRONT_PLATE = plate([[-0.196, 0.292], [0.196, 0.292], [0.192, 0.4], [0.178, 0.444], [-0.178, 0.444], [-0.192, 0.4]], 0.005).rotateY(Math.PI / 2)

/** Orange plate between the wheels of a track, with an inspection hole and the tensioner slot. */
const FRAME = (() => {
  const shape = new THREE.Shape()
  shape.moveTo(-0.17, 0.05)
  shape.lineTo(0.33, 0.058)
  shape.absarc(0.33, 0.108, 0.05, -Math.PI / 2, Math.PI / 2 - 0.12, false)
  shape.lineTo(-0.17, 0.212)
  const hole = (points) => shape.holes.push(new THREE.Path(points.map(([x, y]) => new THREE.Vector2(x, y))))
  hole([[0.005, 0.128], [0.082, 0.128], [0.082, 0.168], [0.005, 0.172]])
  hole([[0.21, 0.098], [0.352, 0.1], [0.352, 0.116], [0.21, 0.118]])
  return new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false }).translate(0, 0, -0.006)
})()

/** Perforated rear plate: two fields of hexagonal holes with the name between them. */
const GRILLE = (() => {
  const w = B.z
  const shape = new THREE.Shape([[-w, B.bottom], [w, B.bottom], [w, B.top], [-w, B.top]].map(([x, y]) => new THREE.Vector2(x, y)))
  const r = 0.0082
  const step = r * 2.35
  const row = step * 0.866
  for (const [low, high] of [[0.15, 0.245], [0.295, 0.39]]) {
    const rows = Math.floor((high - low - 2 * r) / row)
    for (let j = 0; j <= rows; j++) {
      const holes = j % 2 ? 10 : 11 // both rows centred
      for (let i = 0; i < holes; i++) {
        const x = (i - (holes - 1) / 2) * step
        const y = low + r + j * row
        shape.holes.push(new THREE.Path(Array.from({ length: 6 }, (_, k) => new THREE.Vector2(x + r * Math.cos(k * 1.0472 + 0.5236), y + r * Math.sin(k * 1.0472 + 0.5236)))))
      }
    }
  }
  return new THREE.ExtrudeGeometry(shape, { depth: 0.004, bevelEnabled: false }).rotateY(-Math.PI / 2)
})()

const BRACKET = plate([[-0.125, 0.15], [-0.03, 0.15], [0.022, 0.172], [0.03, 0.2], [0.03, 0.27], [0.012, 0.29], [-0.018, 0.29], [-0.055, 0.235], [-0.125, 0.205]], 0.01)

function hose(points, r) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 28, r, 8)
}
const BAY_HOSES = [
  hose([[-0.47, 0.35, 0.115], [-0.44, 0.3, 0.135], [-0.45, 0.22, 0.13], [-0.4, 0.17, 0.12], [-0.34, 0.2, 0.09]], 0.009),
  hose([[-0.5, 0.33, 0.11], [-0.5, 0.26, 0.135], [-0.47, 0.17, 0.125], [-0.42, 0.15, 0.1]], 0.006),
  hose([[-0.47, 0.35, -0.115], [-0.43, 0.27, -0.135], [-0.42, 0.18, -0.12], [-0.35, 0.18, -0.09]], 0.009),
  hose([[-0.4, 0.36, 0.122], [-0.3, 0.385, 0.137], [-0.21, 0.37, 0.16], [-0.17, 0.36, 0.17]], 0.007),
  hose([[-0.4, 0.36, -0.122], [-0.3, 0.385, -0.137], [-0.21, 0.37, -0.16], [-0.17, 0.36, -0.17]], 0.007),
]
const MOUNT_HOSES = [
  hose([[0.39, 0.29, -0.05], [0.45, 0.3, -0.07], [0.48, 0.25, -0.06], [0.47, 0.21, -0.03]], 0.008),
  hose([[0.39, 0.28, 0.06], [0.46, 0.29, 0.09], [0.49, 0.24, 0.07], [0.47, 0.21, 0.04]], 0.008),
]
const STRAP = hose([[0, 0, 0], [0.006, -0.02, 0.008], [0.002, -0.045, 0.006], [0.004, -0.06, 0.004]], 0.006)

/** Text on a transparent plane. */
function textTexture(text, color, w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  ctx.fillStyle = color
  ctx.font = `800 ${h * 0.86}px "Segoe UI", Arial, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, w / 2, h / 2, w * 0.96)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function Label({ text, color, size, ...props }) {
  const map = useMemo(() => textTexture(text, color, 512, Math.round((512 * size[1]) / size[0])), [text, color, size])
  return (
    <mesh {...props} userData={{ noEdges: true }}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={map} transparent alphaTest={0.05} polygonOffset polygonOffsetFactor={-2} />
    </mesh>
  )
}

/** Turns a plane so it lies on top of the robot and reads for somebody standing in front of it. */
const READ_FROM_FRONT = new THREE.Euler().setFromRotationMatrix(
  new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0)),
)
const R5_LABEL = [0.05, 0.034]
const NAME_LABEL = [0.13, 0.02]

// ---- Robot parts -----------------------------------------------------------

/** Frame between the tracks. Only its outline is visible in the photos. */
function Structure() {
  return (
    <>
      <Box size={[0.72, 0.17, 0.27]} color={C.black} position={[0.0, 0.185, 0]} />
      <Box size={[0.5, 0.012, 0.24]} color={C.dark} position={[0.02, 0.1065, 0]} />
      {SIDES.map((s) => (
        <group key={s}>
          {/* Orange rail that carries the deck above the track */}
          <Box size={[0.4, 0.022, 0.05]} color={C.orange} position={[0.12, 0.291, s * 0.235]} />
          {[-0.05, 0.3].map((x) => (
            <Box key={x} size={[0.035, 0.09, 0.012]} color={C.orange} position={[x, 0.25, s * 0.15]} />
          ))}
          {/* Axle housings to the wheels */}
          <Cyl r={0.05} h={0.08} color={C.black} metal={0.3} position={[T.rear.x, T.rear.r, s * 0.15]} rotation={ALONG_Z} />
          <Cyl r={0.03} h={0.08} color={C.black} metal={0.3} position={[T.front.x, T.front.r, s * 0.15]} rotation={ALONG_Z} />
        </group>
      ))}
    </>
  )
}

function Hood() {
  const lid = { position: [H.rear, H.rearTop, 0], rotation: [0, 0, LID_SLOPE] }
  return (
    <>
      <Geo geometry={DECK} color={C.body} rough={0.7} />
      <Geo geometry={HOOD} color={C.body} rough={0.7} />
      <Geo geometry={FRONT_PLATE} color={C.dark} metal={0.3} rough={0.5} position={[H.front + 0.004, 0, 0]} />
      {/* Everything on the sloping lid; x runs along it from the rear edge */}
      <group {...lid}>
        {SIDES.map((s) => (
          <Box key={s} size={[0.4, 0.0016, 0.024]} color={C.orange} rough={0.5} position={[0.205, 0.0014, s * 0.027]} />
        ))}
        <Logo size={0.112} color={C.cream} position={[0.478, 0.0028, 0]} rotation={READ_FROM_FRONT} />
      </group>
      {SIDES.map((s) => (
        <group key={s}>
          {/* Screws along the outer edge of the deck */}
          {[-0.12, -0.03, 0.06, 0.15, 0.24, 0.33].map((x) => (
            <Cyl key={x} r={0.005} h={0.005} seg={10} color={C.black} position={[x, 0.369, s * 0.285]} />
          ))}
          {/* Hook plates for the balance springs of the front tool */}
          <Box size={[0.034, 0.036, 0.006]} color={C.black} position={[H.front + 0.02, 0.424, s * 0.125]} />
          <mesh position={[H.front + 0.036, 0.412, s * 0.125]}>
            <torusGeometry args={[0.013, 0.004, 8, 20]} />
            <Mat color={C.black} metal={0.4} />
          </mesh>
          {[0.32, 0.37].map((y) => (
            <Cyl key={y} r={0.006} h={0.006} seg={12} color={C.metal} metal={0.6} rough={0.35} position={[H.front + 0.009, y, s * 0.165]} rotation={ALONG_X} />
          ))}
        </group>
      ))}
      <Cyl r={0.006} h={0.006} seg={12} color={C.metal} metal={0.6} rough={0.35} position={[H.front + 0.009, 0.405, 0.03]} rotation={ALONG_X} />
      {/* Strap on the right side */}
      <group position={[0.35, 0.345, D.z + 0.008]}>
        <Cyl r={0.012} h={0.016} color={C.black} rotation={ALONG_Z} />
        <Geo geometry={STRAP} color={C.black} rough={0.9} />
      </group>
    </>
  )
}

/** Lugs of one track. `moving`: as instances that placeLugs() can move along. */
function Lugs({ name, z, moving }) {
  const group = useRef()
  useLayoutEffect(() => {
    if (moving) placeLugs(group.current, PATH, T, 0)
  }, [moving])
  return (
    <group ref={group} name={name} position={[0, 0, z]}>
      {moving ? (
        LUG_ROWS.map((g) => (
          <instancedMesh key={g.uuid} args={[g, undefined, T.lugs]} frustumCulled={false}>
            <Mat color={C.rubber} rough={0.95} metal={0} />
          </instancedMesh>
        ))
      ) : (
        <Geo geometry={LUGS} color={C.rubber} rough={0.95} metal={0} />
      )}
    </group>
  )
}

function Wheel({ r, side, rollers }) {
  return (
    <group position={[0, 0, side * T.z]}>
      <Cyl r={r} h={0.05} seg={40} color={C.black} metal={0.2} rough={0.7} rotation={ALONG_Z} />
      <mesh position={[0, 0, side * 0.027]} userData={{ noEdges: true }}>
        <torusGeometry args={[r * 0.93, 0.005, 8, 40]} />
        <Mat color={C.dark} metal={0.3} />
      </mesh>
      <Cyl r={r * 0.3} h={0.066} color={C.dark} metal={0.3} rotation={ALONG_Z} />
      <Cyl r={r * 0.12} h={0.082} seg={16} color={C.metal} metal={0.6} rough={0.35} rotation={ALONG_Z} />
      {rollers > 0 &&
        Array.from({ length: rollers }, (_, i) => {
          const a = (i / rollers) * Math.PI * 2
          return <Cyl key={i} r={0.0075} h={0.066} seg={10} color={C.dark} metal={0.4} position={[Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8, 0]} rotation={ALONG_Z} />
        })}
    </group>
  )
}

/** Track node names are used by the simulation. */
function Tracks({ moving }) {
  return SIDES.map((s) => {
    const id = s < 0 ? 'trackLeft' : 'trackRight'
    return (
      <group key={s} name={id}>
        <mesh geometry={BELT} position={[0, 0, s * T.z]} userData={{ noEdges: true }}>
          <Mat color={C.rubber} rough={0.95} metal={0} />
        </mesh>
        <Lugs name={`${id}Lugs`} z={s * T.z} moving={moving} />
        <group name={`${id}Rear`} position={[T.rear.x, T.rear.r, 0]}>
          <Wheel r={REAR_INSIDE} side={s} rollers={14} />
        </group>
        <group name={`${id}Front`} position={[T.front.x, T.front.r, 0]}>
          <Wheel r={FRONT_INSIDE} side={s} rollers={0} />
        </group>
        {/* Rollers on the ground run */}
        {[-0.12, -0.02, 0.08, 0.18].map((x) => (
          <Cyl key={x} r={0.028} h={0.1} seg={20} color={C.black} position={[x, T.lug + T.belt + 0.028, s * T.z]} rotation={ALONG_Z} />
        ))}
      </group>
    )
  })
}

function Frames() {
  return SIDES.map((s) => {
    const z = s * (T.z + 0.062)
    return (
      <group key={s}>
        <Geo geometry={FRAME} color={C.orange} rough={0.45} position={[0, 0, z]} />
        <Geo geometry={FRAME} color={C.orange} rough={0.45} position={[0, 0, s * (T.z - 0.062)]} />
        {/* Dark box behind the inspection hole */}
        <Box size={[0.1, 0.06, 0.07]} color={C.black} position={[0.044, 0.15, s * T.z]} />
        {/* Track tensioner: block, screw, locknut */}
        <Box size={[0.04, 0.038, 0.024]} color={C.orange} position={[0.135, 0.108, z + s * 0.014]} />
        <Cyl r={0.0065} h={0.17} seg={12} color={C.metal} metal={0.6} rough={0.4} position={[0.215, 0.108, z + s * 0.014]} rotation={ALONG_X} />
        <Cyl r={0.013} h={0.012} seg={6} color={C.dark} metal={0.5} position={[0.172, 0.108, z + s * 0.014]} rotation={ALONG_X} />
        <Box size={[0.036, 0.024, 0.018]} color={C.dark} metal={0.4} position={[0.3, 0.108, z + s * 0.01]} />
        {/* Bolts */}
        {[[0.045, 0.085], [-0.14, 0.08], [-0.14, 0.185], [0.25, 0.145]].map(([x, y]) => (
          <Cyl key={`${x}${y}`} r={0.009} h={0.01} seg={6} color={C.dark} metal={0.5} position={[x, y, z + s * 0.008]} rotation={ALONG_Z} />
        ))}
      </group>
    )
  })
}

/** Cover at the rear. The parts inside are drawn from what the photos show through its open sides. */
function Bay() {
  const mid = (B.rear + B.front) / 2
  return (
    <>
      <Box size={[B.front - B.rear, 0.004, 2 * B.z]} color={C.body} rough={0.7} position={[mid, B.top, 0]} />
      <mesh geometry={GRILLE} position={[B.rear + 0.002, 0, 0]} userData={{ noEdges: true }}>
        <Mat color={C.grille} metal={0.4} rough={0.5} />
      </mesh>
      <Label text="FARMROBO" color="#e2452a" size={NAME_LABEL} position={[B.rear - 0.0035, 0.27, 0]} rotation={[0, -Math.PI / 2, 0]} />
      {/* Orange plate with the model name */}
      <Box size={[0.066, 0.0016, 0.09]} color={C.orange} position={[-0.325, B.top + 0.003, 0]} />
      <Label text="R5" color="#f3ddcf" size={R5_LABEL} position={[-0.325, B.top + 0.0045, 0]} rotation={READ_FROM_FRONT} />
      {SIDES.map((s) => (
        <group key={s}>
          {/* Folded edges of the cover, and the lugs at half height */}
          <Box size={[B.front - B.rear, 0.022, 0.004]} color={C.body} metal={0.35} position={[mid, B.top - 0.01, s * B.z]} />
          <Box size={[0.03, B.top - B.bottom, 0.004]} color={C.grille} metal={0.4} position={[B.rear + 0.015, (B.top + B.bottom) / 2, s * B.z]} />
          <Box size={[0.005, 0.034, 0.046]} color={C.grille} metal={0.4} position={[B.rear + 0.004, 0.318, s * (B.z + 0.02)]} />
          <Cyl r={0.007} h={0.012} seg={12} color={C.black} position={[B.rear + 0.002, 0.318, s * (B.z + 0.03)]} rotation={ALONG_X} />
          <Beam from={[-0.485, B.bottom + 0.02, s * 0.118]} to={[-0.485, B.top - 0.01, s * 0.118]} section={[0.014, 0.01]} color={C.metal} metal={0.6} rough={0.4} />
          <Box size={[0.02, 0.04, 0.02]} color={C.orange} position={[-0.462, 0.345, s * 0.12]} />
          <Cyl r={0.013} h={0.03} seg={16} color={C.metal} metal={0.6} rough={0.35} position={[-0.445, 0.165, s * 0.115]} rotation={ALONG_Z} />
        </group>
      ))}
      <Box size={[0.012, 0.23, 0.215]} color="#4a332c" position={[-0.505, 0.275, 0]} />
      <Box size={[0.13, 0.15, 0.2]} color={C.black} position={[-0.405, 0.25, 0]} />
      <Box size={[0.1, 0.05, 0.18]} color={C.dark} position={[-0.38, 0.355, 0]} />
      {BAY_HOSES.map((g) => (
        <mesh key={g.uuid} geometry={g} userData={{ noEdges: true }}>
          <Mat color={C.black} rough={0.85} />
        </mesh>
      ))}
    </>
  )
}

function EmergencyStop() {
  return (
    <group position={[-0.095, 0.383, 0.25]}>
      <Cyl r={0.017} h={0.008} color={C.black} />
      <Cyl r={0.0135} h={0.034} color={C.metal} metal={0.5} rough={0.35} position={[0, 0.018, 0]} />
      <Cyl r={0.022} r2={0.019} h={0.016} color={C.red} rough={0.35} position={[0, 0.042, 0]} />
    </group>
  )
}

function Breaker() {
  return (
    <group position={[0.13, 0.389, 0.235]}>
      <Box size={[0.05, 0.026, 0.02]} color={C.white} rough={0.5} />
      <Box size={[0.022, 0.01, 0.022]} color={C.white} rough={0.5} position={[0, 0.016, 0]} />
      <Box size={[0.012, 0.014, 0.016]} color={C.blue} rough={0.4} position={[0.008, 0.022, 0]} />
    </group>
  )
}

function Socket() {
  return (
    <group position={[D.front, 0.335, 0.245]}>
      <Box size={[0.008, 0.036, 0.062]} color={C.orange} position={[0.003, 0, 0]} />
      <Box size={[0.026, 0.024, 0.036]} color={C.orange} position={[0.018, 0, 0]} />
      {SIDES.map((s) => (
        <group key={s}>
          <Cyl r={0.0065} h={0.004} seg={14} color={C.black} position={[0.0315, 0, s * 0.009]} rotation={ALONG_X} />
          <Cyl r={0.004} h={0.004} seg={10} color={C.metal} metal={0.6} position={[0.008, 0, s * 0.025]} rotation={ALONG_X} />
        </group>
      ))}
    </group>
  )
}

/** Front mount for the tool: two double orange brackets with the lift drive between them. */
function Mount() {
  return (
    <>
      <Box size={[0.05, 0.12, 0.3]} color={C.orange} position={[0.385, 0.215, 0]} />
      {SIDES.map((s) => (
        <group key={s} position={[M.x, 0, s * M.z]}>
          {SIDES.map((k) => (
            <group key={k} position={[0, 0, k * 0.02]}>
              <Geo geometry={BRACKET} color={C.orange} rough={0.45} />
              {[0.196, 0.216, 0.236].map((y) => (
                <Cyl key={y} r={0.005} h={0.0106} seg={12} color={C.black} position={[0.02, y, 0]} rotation={ALONG_Z} />
              ))}
            </group>
          ))}
          <Cyl r={0.0125} h={0.066} seg={6} color={C.black} metal={0.4} position={[-0.003, 0.262, 0]} rotation={ALONG_Z} />
          <Cyl r={0.0125} h={0.066} seg={6} color={C.black} metal={0.4} position={[-0.012, 0.175, 0]} rotation={ALONG_Z} />
        </group>
      ))}
      <Box size={[0.085, 0.075, 0.13]} color={C.black} rough={0.5} position={[0.452, 0.215, 0]} />
      <Cyl r={0.021} h={0.18} color={C.dark} metal={0.3} position={[0.452, 0.17, 0]} rotation={ALONG_Z} />
      {MOUNT_HOSES.map((g) => (
        <mesh key={g.uuid} geometry={g} userData={{ noEdges: true }}>
          <Mat color={C.black} rough={0.85} />
        </mesh>
      ))}
    </>
  )
}

/** Component id -> 3D part. Ids match the `components` in data/r5Data.js. */
const PARTS = { hood: Hood, tracks: Tracks, frames: Frames, bay: Bay, estop: EmergencyStop, breaker: Breaker, socket: Socket, mount: Mount }

/**
 * FarmRobo R5 without a tool, drawn from photos. Same structure and callbacks as R1Model.
 * `moving`: the tracks can run (simulation).
 */
function R5Model({ moving = false, onHoverPart, onSelectPart }) {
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
          <Part moving={moving} />
        </group>
      ))}
    </>
  )
}

export default memo(R5Model)
