import * as THREE from 'three'
import { createRng } from './noise.js'

// Procedurally painted, tileable ground detail textures (no image downloads).
// They are greyscale and multiply the terrain's vertex colours, adding
// close-up grain, pebbles, clods or grass blades depending on the style.

const STYLES = {
  // Stage 1/2 soil: mottling, grain and pebbles
  rock: { base: 225, mottles: 900, mottleAlpha: 0.1, grain: 26000, grainMin: 110, grainRange: 140, grainAlpha: 0.35, pebbles: 260, blades: 0 },
  // Fine, bright, even grains with very few pebbles
  sand: { base: 236, mottles: 500, mottleAlpha: 0.06, grain: 42000, grainMin: 165, grainRange: 90, grainAlpha: 0.3, pebbles: 25, blades: 0 },
  // Smooth wet clay: large soft blotches, little grain
  mud: { base: 222, mottles: 1400, mottleAlpha: 0.13, grain: 9000, grainMin: 120, grainRange: 110, grainAlpha: 0.22, pebbles: 40, blades: 0 },
  // Dense short blades
  grass: { base: 214, mottles: 600, mottleAlpha: 0.08, grain: 8000, grainMin: 120, grainRange: 120, grainAlpha: 0.25, pebbles: 0, blades: 5200 },
  // Fields: crumbly tilth, and soil with straw lying about
  seeding: { base: 214, mottles: 1500, mottleAlpha: 0.16, grain: 30000, grainMin: 95, grainRange: 150, grainAlpha: 0.32, pebbles: 60, blades: 0 },
  stubble: { base: 222, mottles: 700, mottleAlpha: 0.1, grain: 14000, grainMin: 110, grainRange: 140, grainAlpha: 0.3, pebbles: 40, blades: 1500 },
  crops: { base: 218, mottles: 1200, mottleAlpha: 0.14, grain: 26000, grainMin: 100, grainRange: 145, grainAlpha: 0.32, pebbles: 70, blades: 120 },
}

export function createSoilDetailTexture(style = 'rock', size = 512, seed = 11) {
  const st = STYLES[style] ?? STYLES.rock
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  const rng = createRng(seed)

  ctx.fillStyle = `rgb(${st.base},${st.base},${st.base})`
  ctx.fillRect(0, 0, size, size)

  // Draws a shape and its wrapped copies so the texture tiles seamlessly.
  const wrapped = (x, y, r, draw) => {
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        if (x + ox + r < 0 || x + ox - r > size || y + oy + r < 0 || y + oy - r > size) continue
        draw(x + ox, y + oy)
      }
    }
  }

  // Soft mottling
  for (let i = 0; i < st.mottles; i++) {
    const x = rng() * size
    const y = rng() * size
    const r = 6 + rng() * 26
    const v = 150 + rng() * 90
    ctx.fillStyle = `rgba(${v},${v},${v},${st.mottleAlpha})`
    wrapped(x, y, r, (px, py) => {
      ctx.beginPath()
      ctx.arc(px, py, r, 0, Math.PI * 2)
      ctx.fill()
    })
  }

  // Grain
  for (let i = 0; i < st.grain; i++) {
    const x = rng() * size
    const y = rng() * size
    const v = st.grainMin + rng() * st.grainRange
    ctx.fillStyle = `rgba(${v},${v},${v},${st.grainAlpha})`
    ctx.fillRect(x, y, 1 + rng() * 1.5, 1 + rng() * 1.5)
  }

  // Grass blades: short strokes in mixed directions
  ctx.lineCap = 'round'
  for (let i = 0; i < st.blades; i++) {
    const x = rng() * size
    const y = rng() * size
    const len = 4 + rng() * 9
    const a = rng() * Math.PI * 2
    const v = 120 + rng() * 135
    ctx.strokeStyle = `rgba(${v},${v},${v},0.55)`
    ctx.lineWidth = 0.8 + rng() * 1.2
    wrapped(x, y, len, (px, py) => {
      ctx.beginPath()
      ctx.moveTo(px, py)
      ctx.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len)
      ctx.stroke()
    })
  }

  // Small pebbles with a highlight and shadow
  for (let i = 0; i < st.pebbles; i++) {
    const x = rng() * size
    const y = rng() * size
    const r = 1.2 + rng() * 3.2
    wrapped(x, y, r + 2, (px, py) => {
      ctx.fillStyle = 'rgba(60,60,60,0.45)'
      ctx.beginPath()
      ctx.ellipse(px + 1, py + 1, r, r * 0.8, 0, 0, Math.PI * 2)
      ctx.fill()
      const v = 170 + rng() * 70
      ctx.fillStyle = `rgb(${v},${v},${v})`
      ctx.beginPath()
      ctx.ellipse(px, py, r, r * 0.8, rng() * Math.PI, 0, Math.PI * 2)
      ctx.fill()
    })
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}
