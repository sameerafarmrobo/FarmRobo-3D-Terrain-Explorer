import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { gridGeometry } from '../scene/terrain/gridGeometry.js'
import { TERRAIN_SEGMENTS, TERRAIN_SIZE } from '../scene/terrain/heightField.js'
import { createSoilDetailTexture } from '../scene/terrain/soilTexture.js'
import { fieldColor, GROUND_MATERIAL } from '../scene/terrain/terrainPalette.js'
import { getFieldBase, getFieldPatch } from './fieldGround.js'
import { field } from './fieldRun.js'

const HALF = TERRAIN_SIZE / 2
const N = TERRAIN_SEGMENTS + 1
const CELL = TERRAIN_SIZE / TERRAIN_SEGMENTS
const REFRESH = 0.12 // s between updates of the worked ground

/** The soil shows what has been worked: its colour comes from the field map. */
function soilMaterial(id, work) {
  const m = GROUND_MATERIAL[id]
  const map = createSoilDetailTexture(id)
  map.repeat.set(TERRAIN_SIZE / m.repeat, TERRAIN_SIZE / m.repeat)
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, map, roughness: m.roughness, metalness: 0, envMapIntensity: m.envMapIntensity })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, work)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec4 workBox;\nvarying vec2 vWork;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWork = (position.xz - workBox.xy) / workBox.zw;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D workMap;\nvarying vec2 vWork;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vWork.x > 0.0 && vWork.x < 1.0 && vWork.y > 0.0 && vWork.y < 1.0) {
          vec4 worked = texture2D(workMap, vWork);
          diffuseColor.rgb = mix(diffuseColor.rgb, worked.rgb * sampledDiffuseColor.rgb, worked.a);
        }`)
  }
  return material
}

function workTexture(map) {
  const t = new THREE.DataTexture(map.color, map.nx, map.nz, THREE.RGBAFormat)
  t.colorSpace = THREE.SRGBColorSpace
  t.magFilter = t.minFilter = THREE.LinearFilter
  t.needsUpdate = true
  return t
}

/** Brings the texture up to date with the field map. */
function showWork(uniform, now, layout, dt) {
  now.since += dt
  if (!field || field.layout !== layout) return
  const { map } = field
  if (now.map !== map || !uniform.value) {
    uniform.value?.dispose()
    uniform.value = workTexture(map)
    Object.assign(now, { map, version: map.version })
  } else if (now.version !== map.version && now.since > REFRESH) {
    uniform.value.needsUpdate = true
    Object.assign(now, { version: map.version, since: 0 })
  }
}

export default function FieldGround({ layout }) {
  const { base, patch } = useMemo(() => {
    const grid = getFieldPatch(layout.id)
    const colorAt = (x, z, slope, out) => fieldColor(layout, x, z, slope, out)
    return {
      base: gridGeometry({ heights: getFieldBase(), nx: N, nz: N, dx: CELL, dz: CELL }, -HALF, -HALF, colorAt, grid),
      patch: gridGeometry(grid, grid.minX, grid.minZ, colorAt),
    }
  }, [layout])
  const work = useMemo(() => {
    const { box: b } = layout
    return { workMap: { value: null }, workBox: { value: new THREE.Vector4(b.minX, b.minZ, b.maxX - b.minX, b.maxZ - b.minZ) } }
  }, [layout])
  const material = useMemo(() => soilMaterial(layout.id, work), [layout, work])
  const shown = useRef({ map: null, version: -1, since: 0 })

  useFrame((_, dt) => showWork(work.workMap, shown.current, layout, dt))

  useEffect(() => () => {
    base.dispose()
    patch.dispose()
  }, [base, patch])
  useEffect(() => () => {
    material.map.dispose()
    material.dispose()
  }, [material])
  useEffect(() => () => work.workMap.value?.dispose(), [work])

  return (
    <group name="ground">
      <mesh geometry={base} material={material} receiveShadow />
      <mesh geometry={patch} material={material} receiveShadow />
    </group>
  )
}
