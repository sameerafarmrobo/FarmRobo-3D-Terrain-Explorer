import { TOOL_COLORS as C } from '../buildGeometry.js'

/**
 * Three-point headstock shared by the linkage tools. Its pins sit where ToolMount puts the
 * ends of the lift links: x = -0.2; lower pins y 0.37, z ±0.115; top pin y 0.60, z 0.
 * `to` = [x, y] of the tool frame that the rear braces reach.
 */
export function headstock(p, { to, color, spread = 0.2 }) {
  for (const s of [-1, 1]) {
    p.plate([[-0.225, 0.32], [-0.178, 0.32], [-0.178, 0.42], [-0.19, 0.46], [-0.225, 0.46]], 0.012, s * 0.14, color)
    p.plate([[-0.225, 0.32], [-0.178, 0.32], [-0.178, 0.42], [-0.19, 0.46], [-0.225, 0.46]], 0.012, s * 0.09, color)
    p.cyl(0.011, 0.08, [-0.2, 0.37, s * 0.115], 'z', C.steel, { finish: 'metal' })
    p.beam([-0.215, 0.4, s * 0.115], [-0.215, 0.62, s * 0.03], [0.035, 0.022], color)
    p.beam([-0.22, 0.6, s * 0.03], [to[0], to[1], s * spread], [0.03, 0.014], color)
    p.beam([-0.21, 0.34, s * 0.115], [to[0], to[1], s * spread], [0.032, 0.024], color)
    p.plate([[-0.235, 0.565], [-0.18, 0.565], [-0.18, 0.625], [-0.235, 0.64]], 0.01, s * 0.026, color)
  }
  p.box([0.035, 0.035, 0.29], [-0.215, 0.4, 0], color)
  p.cyl(0.011, 0.08, [-0.2, 0.6, 0], 'z', C.steel, { finish: 'metal' })
  return p
}
