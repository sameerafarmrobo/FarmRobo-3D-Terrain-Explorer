import { useLayoutEffect, useMemo, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import Parts from '../../tools/Parts.jsx'
import { CULTIVATORS } from '../../tools/cultivatorUnit.js'
import { armBolts } from '../../tools/hitch.js'
import { PIVOTS } from '../../tools/mowerUnit.js'
import { cover } from '../../tools/models/rotavatorCover.js'
import SeedRows from '../../tools/models/SeedRows.jsx'

/** Copy of a converted CAD file with every part where the designers drew it; the simulation moves the original. */
function asDrawn({ scene, parser }) {
  const drawn = new Map(parser.json.nodes.map((n) => [n.name, n]))
  const copy = scene.clone(true)
  copy.traverse((o) => {
    const n = drawn.get(o.name)
    if (!n) return
    o.position.fromArray(n.translation ?? [0, 0, 0])
    o.quaternion.fromArray(n.rotation ?? [0, 0, 0, 1])
  })
  return copy
}

const bolts = (front, rear) => [armBolts(front), armBolts(rear)]
const cultivatorBolts = ({ front: [x, y] }) => bolts([[x, y], [x, y + 0.2]], [[x - 0.41, y], [x - 0.41, y + 0.2]])
const BOLTS = {
  mower: bolts(PIVOTS.front, PIVOTS.rear),
  'cultivator-blade': cultivatorBolts(CULTIVATORS.blade),
  'cultivator-duck-foot': cultivatorBolts(CULTIVATORS.duckFoot),
}

/** What the STP file lacks; see the `note` of each tool in toolSpecs.js. */
function Extras({ id }) {
  if (id === 'rotavator') return <Parts of={cover()} />
  if (id === 'seeder') return <SeedRows />
  return BOLTS[id]?.map((make, i) => <Parts key={i} of={make()} />) ?? null
}

/** The converted CAD files of a tool. */
function CadModel({ tool, ref }) {
  const files = useGLTF(tool.models.map((m) => m.url), false, false)
  const cad = useMemo(() => {
    const group = new THREE.Group()
    files.forEach((file, i) => {
      const model = asDrawn(file)
      model.position.fromArray(tool.models[i].position ?? [0, 0, 0])
      group.add(model)
    })
    return group
  }, [files, tool])
  return <primitive ref={ref} object={cad} />
}

/**
 * One tool on its own, true to size, standing on the floor in the middle of the view.
 * onReady receives the box (THREE.Box3) of the tool, without the `extras`.
 */
export default function ToolModel({ tool, onReady }) {
  const invalidate = useThree((s) => s.invalidate)
  const placed = useRef()
  const model = useRef()
  const Drawn = tool.drawn

  useLayoutEffect(() => {
    placed.current.position.set(0, 0, 0)
    placed.current.updateWorldMatrix(true, true)
    const box = new THREE.Box3().setFromObject(model.current)
    const center = box.getCenter(new THREE.Vector3())
    const shift = new THREE.Vector3(-center.x, -box.min.y, -center.z)
    placed.current.position.copy(shift)
    onReady({ id: tool.id, box: box.translate(shift) })
    invalidate()
  }, [tool, onReady, invalidate])

  return (
    <group ref={placed} dispose={null}>
      {Drawn ? <group ref={model}><Drawn /></group> : <CadModel ref={model} tool={tool} />}
      <Extras id={tool.extras} />
    </group>
  )
}
