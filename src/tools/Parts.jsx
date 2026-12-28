import { TOOL_MATERIALS } from './buildGeometry.js'

/** Renders what pieces().build() returned. The geometry is cached, so it is not disposed. */
export default function Parts({ of, ref, ...props }) {
  return (
    <group ref={ref} {...props} dispose={null}>
      {Object.entries(of).map(([finish, geometry]) => (
        <mesh key={finish} geometry={geometry} material={TOOL_MATERIALS[finish]} castShadow receiveShadow />
      ))}
    </group>
  )
}
