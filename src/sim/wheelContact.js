import { sampleSurface } from './surface.js'

const hit = { rockId: null }

/**
 * Rests a rigid wheel (radius r, width w) on the surface.
 *
 * The tyre profile is a circle in the wheel's rolling plane. Each surface
 * sample at distance s along the rolling direction pushes the wheel centre up
 * to surface(s) + sqrt(r² − s²); the highest one is where the wheel rests.
 * A rock ahead of the wheel therefore lifts it smoothly as the tyre rolls onto
 * the rock face, instead of the wheel popping on top or passing through.
 *
 * Sample points are pinned to a fixed spacing along the travel line (not to the
 * wheel), so the resting height changes continuously as the wheel moves. This
 * keeps the climb-angle check free of sampling jumps at sharp rock edges.
 * Several lines across the tyre width catch rocks under one edge of the tyre.
 *
 * @param spacing distance (m) between samples along the rolling direction
 * @param out receives { centerY, contactS, contactAngle, rockId }
 *   contactAngle: angle (rad) of the contact point from straight below the axle;
 *   positive = contact is ahead of the wheel in its rolling direction.
 */
export function restWheel(cx, cz, fwdX, fwdZ, r, w, spacing, samplesAcross, out) {
  const latX = -fwdZ
  const latZ = fwdX
  const t0 = cx * fwdX + cz * fwdZ // wheel position along the travel line
  const first = Math.ceil((t0 - r) / spacing) * spacing // first pinned sample inside the tyre
  let best = -Infinity
  let bestS = 0
  let bestRock = null

  for (let j = 0; j < samplesAcross; j++) {
    const l = samplesAcross === 1 ? 0 : (j / (samplesAcross - 1) - 0.5) * w * 0.9
    for (let t = first; t < t0 + r; t += spacing) {
      const s = t - t0
      const px = cx + fwdX * s + latX * l
      const pz = cz + fwdZ * s + latZ * l
      const y = sampleSurface(px, pz, hit) + Math.sqrt(Math.max(0, r * r - s * s))
      if (y > best) {
        best = y
        bestS = s
        bestRock = hit.rockId
      }
    }
  }

  out.centerY = best
  out.contactS = bestS
  out.contactAngle = Math.asin(Math.max(-1, Math.min(1, bestS / r)))
  out.rockId = bestRock
  return out
}
