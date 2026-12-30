// QR code generator for short links: version 5 (37 × 37 modules), error correction M, byte mode, up to 84 bytes.

const SIZE = 37
const DATA = 86 // data bytes, in two blocks of 43
const BLOCK = 43
const ECC = 24 // error correction bytes per block
export const QR_MAX_BYTES = 84

// ---- Reed-Solomon over GF(256)
const EXP = new Uint8Array(512)
const LOG = new Uint8Array(256)
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = EXP[i + 255] = x
  LOG[x] = i
  x = x & 128 ? (x << 1) ^ 0x11d : x << 1
}
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0)

export function errorCorrection(data, count) {
  let gen = [1]
  for (let i = 0; i < count; i++) {
    const next = [...gen, 0]
    gen.forEach((g, j) => (next[j + 1] ^= mul(g, EXP[i])))
    gen = next
  }
  const rest = [...data, ...Array(count).fill(0)]
  for (let i = 0; i < data.length; i++) {
    const lead = rest[i]
    if (lead) gen.forEach((g, j) => (rest[i + j] ^= mul(g, lead)))
  }
  return rest.slice(data.length)
}

function codewords(text) {
  const bytes = new TextEncoder().encode(text)
  if (bytes.length > QR_MAX_BYTES) throw new Error('Link too long for the QR code')
  const bits = []
  const push = (value, n) => {
    for (let i = n - 1; i >= 0; i--) bits.push((value >> i) & 1)
  }
  push(0b0100, 4) // byte mode
  push(bytes.length, 8)
  bytes.forEach((b) => push(b, 8))
  push(0, 4)
  const data = []
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2))
  for (let i = 0; data.length < DATA; i++) data.push(i % 2 ? 0x11 : 0xec)
  const blocks = [data.slice(0, BLOCK), data.slice(BLOCK)]
  const ecc = blocks.map((b) => errorCorrection(b, ECC))
  const weave = ([a, b]) => a.flatMap((v, i) => [v, b[i]])
  return [...weave(blocks), ...weave(ecc)]
}

const MASKS = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (r, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
]

/** The 15 format bits: level M (00) and mask number, with their own error correction. */
export function formatBits(mask) {
  let rest = mask << 10
  for (let i = 14; i >= 10; i--) if ((rest >> i) & 1) rest ^= 0x537 << (i - 10)
  return ((mask << 10) | rest) ^ 0x5412
}

/** Finder, timing and alignment patterns; null = free for data. */
function fixedPatterns() {
  const m = Array.from({ length: SIZE }, () => Array(SIZE).fill(null))
  const finder = (r0, c0) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        if (m[r0 + r]?.[c0 + c] === undefined) continue
        const ring = Math.max(Math.abs(r - 3), Math.abs(c - 3))
        m[r0 + r][c0 + c] = ring !== 2 && ring !== 4
      }
    }
  }
  finder(0, 0)
  finder(0, SIZE - 7)
  finder(SIZE - 7, 0)
  for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) m[30 + r][30 + c] = Math.max(Math.abs(r), Math.abs(c)) !== 1
  for (let i = 8; i < SIZE - 8; i++) m[6][i] = m[i][6] = i % 2 === 0
  return m
}

function placeFormat(m, mask) {
  const bits = formatBits(mask)
  for (let i = 0; i < 15; i++) {
    const on = ((bits >> i) & 1) === 1 // i = 0 is the last bit
    if (i < 6) m[i][8] = on
    else if (i < 8) m[i + 1][8] = on
    else if (i === 8) m[8][7] = on
    else m[8][14 - i] = on
    if (i < 8) m[8][SIZE - 1 - i] = on
    else m[SIZE - 15 + i][8] = on
  }
  m[SIZE - 8][8] = true
}

/** Lower is easier to scan (rules of the QR standard). */
function penalty(m) {
  let score = 0
  const columns = m[0].map((_, c) => m.map((row) => row[c]))
  for (const line of [...m, ...columns]) {
    const s = line.map((v) => (v ? '1' : '0')).join('')
    for (const run of s.match(/0{5,}|1{5,}/g) ?? []) score += run.length - 2
    for (let i = 0; i + 11 <= SIZE; i++) if (['10111010000', '00001011101'].includes(s.slice(i, i + 11))) score += 40
  }
  let dark = 0
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (m[r][c]) dark++
      if (r && c && m[r][c] === m[r - 1][c] && m[r][c] === m[r][c - 1] && m[r][c] === m[r - 1][c - 1]) score += 3
    }
  }
  return score + Math.floor(Math.abs((dark * 100) / SIZE ** 2 - 50) / 5) * 10
}

/** Rows of true (dark) and false modules, without the white border of 4 modules a printed code needs. */
export function qrMatrix(text) {
  const bits = codewords(text).flatMap((b) => [7, 6, 5, 4, 3, 2, 1, 0].map((i) => (b >> i) & 1))
  const base = fixedPatterns()
  placeFormat(base, 0) // reserves the format area
  const free = []
  let up = true
  for (let right = SIZE - 1; right > 0; right -= 2) {
    if (right === 6) right-- // timing column
    for (let i = 0; i < SIZE; i++) {
      const r = up ? SIZE - 1 - i : i
      for (const c of [right, right - 1]) if (base[r][c] === null) free.push([r, c])
    }
    up = !up
  }
  const candidates = MASKS.map((flip, mask) => {
    const m = base.map((row) => [...row])
    free.forEach(([r, c], i) => (m[r][c] = (bits[i] === 1) !== flip(r, c)))
    placeFormat(m, mask)
    return { m, score: penalty(m) }
  })
  return candidates.reduce((a, b) => (b.score < a.score ? b : a)).m
}
