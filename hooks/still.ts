/* The still frame: the same vortex, worked out once on the CPU and written as
   SVG text. It shows wherever the shader does not play (Reduce Motion, mobile,
   an app that plays no shaders), carries the wordmark, and its ground tells
   the shader which register the app is in. */

const RAMP = ' .:-=+*#%@'
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const DARK = [
  '#27201d', '#312a27', '#3b3430', '#443d39', '#4d4642', '#564f4b', '#615752', '#6e5f56',
  '#7e6657', '#8f6c55', '#a17151', '#b3764a', '#c57b42', '#d78037', '#e7862c', '#f68c23',
  '#ff9422', '#ff9e2d', '#ffa838', '#ffb243', '#ffbe57', '#ffcd7e', '#ffdda2', '#ffe9b6',
]
const LIGHT = [
  '#d6cfcc', '#c7c1be', '#bcb6b3', '#b1aba8', '#a7a29f', '#a09894', '#9c8d85', '#9c8274',
  '#9d7660', '#9d6a4b', '#9e5e33', '#9d5116', '#9a4500', '#953a00', '#8d3100', '#852900',
  '#7d2100', '#741900', '#6c1000', '#610e00', '#521300', '#431700', '#351700', '#2b1401',
]
/** The ground in each register: void, and the bone register's surface. */
export const GROUND = { dark: '#090807', light: '#f2efe9' } as const

const VIEW_W = 1512
const VIEW_H = 945
const CW = 7.2
const CH = 12
const BUCKETS = 8
const TAU = Math.PI * 2

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

/** The integer hash the shader uses too, 0 to 1. */
export function hash2(x: number, y: number): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/* simplex noise in three dimensions, seeded so the still frame is the same every time */
const perm = new Uint8Array(512)
const pm12 = new Uint8Array(512)
{
  let s = 0x9e3779b9 | 0
  const rnd = () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const p = new Uint8Array(256)
  for (let i = 0; i < 256; i++) p[i] = i
  for (let i = 255; i > 0; i--) {
    const j = (rnd() * (i + 1)) | 0
    const t = p[i]!
    p[i] = p[j]!
    p[j] = t
  }
  for (let i = 0; i < 512; i++) {
    perm[i] = p[i & 255]!
    pm12[i] = perm[i]! % 12
  }
}
const GR = [1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0, 1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1, 0, 1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1]
const corner = (g: number, x: number, y: number, z: number) => {
  let t = 0.6 - x * x - y * y - z * z
  if (t < 0) return 0
  t *= t
  return t * t * (GR[g]! * x + GR[g + 1]! * y + GR[g + 2]! * z)
}
function noise3(xin: number, yin: number, zin: number): number {
  const s = (xin + yin + zin) / 3
  const i = Math.floor(xin + s), j = Math.floor(yin + s), k = Math.floor(zin + s)
  const t = (i + j + k) / 6
  const x0 = xin - (i - t), y0 = yin - (j - t), z0 = zin - (k - t)
  let i1, j1, k1, i2, j2, k2
  if (x0 >= y0) {
    if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0 }
    else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1 }
    else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1 }
  } else {
    if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1 }
    else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1 }
    else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0 }
  }
  const ii = i & 255, jj = j & 255, kk = k & 255
  const g0 = pm12[ii + perm[jj + perm[kk]!]!]! * 3
  const g1 = pm12[ii + i1 + perm[jj + j1 + perm[kk + k1]!]!]! * 3
  const g2 = pm12[ii + i2 + perm[jj + j2 + perm[kk + k2]!]!]! * 3
  const g3 = pm12[ii + 1 + perm[jj + 1 + perm[kk + 1]!]!]! * 3
  return 32 * (
    corner(g0, x0, y0, z0) +
    corner(g1, x0 - i1 + 1 / 6, y0 - j1 + 1 / 6, z0 - k1 + 1 / 6) +
    corner(g2, x0 - i2 + 1 / 3, y0 - j2 + 1 / 3, z0 - k2 + 1 / 3) +
    corner(g3, x0 - 0.5, y0 - 0.5, z0 - 0.5)
  )
}

/** The vortex at one point, from the top left of a W by H frame, at time t: brightness and tone. */
export function vortexAt(x: number, y: number, W: number, H: number, size: number, t: number, grain: number): [number, number] {
  const R0 = size * Math.min(W * 0.27, H * 0.7)
  const dx = x - W / 2, dy = y - H / 2
  const ct = Math.cos(-0.08), st = Math.sin(-0.08)
  const xr = dx * ct + dy * st, yr = dy * ct - dx * st
  let a = 0.58, rho = 0
  for (let k = 0; k < 3; k++) {
    const yy = yr / a
    rho = Math.sqrt(xr * xr + yy * yy) / R0
    a = 0.48 + 0.17 * smooth(0.3, 1.15, rho)
  }
  const front = (1 - Math.pow(1 - clamp01(t / 2.8), 3)) * 3.6
  if (rho > 3.4 || rho - 0.45 > front - grain * 0.6) return [0, 0]
  const th = Math.atan2(yr / a, xr)
  const lnr = Math.log(Math.max(rho, 0.05))
  const sp = th + 3.1 * lnr
  const rot = 0.07 * t

  const PER = 10
  const pa = (t / PER) % 1, pb = (t / PER + 0.5) % 1
  const wa = 1 - Math.abs(2 * pa - 1), wb = 1 - wa
  const norm = 1 / Math.sqrt(wa * wa + wb * wb)
  const sa = (Math.floor(t / PER) % 64) * 17.3
  const sb = (Math.floor(t / PER + 0.5) % 64) * 17.3 + 8.1
  const om = 0.115 / (0.3 + rho) - 0.07
  const z = (lnr + 0.04 * t) * 0.85
  const phA = sp - rot - om * pa * PER, phB = sp - rot - om * pb * PER
  const tex = (wa * noise3(Math.cos(phA) * 2.7, Math.sin(phA) * 2.7, z + sa) +
    wb * noise3(Math.cos(phB) * 2.7, Math.sin(phB) * 2.7, z + sb)) * norm
  const s01 = 0.5 + 0.5 * tex
  const arm = 0.5 + 0.5 * Math.cos(2 * (sp - rot) + 0.6)
  const beam = 1 + 0.22 * Math.cos(th - 2.3)

  const dr = (rho - 1) / (0.27 + 0.1 * arm)
  const open = smooth(0.5, 0.72, rho)
  let core = Math.exp(-dr * dr) * open * (0.5 + 0.55 * arm * arm) * (0.3 + 0.95 * s01) * beam
  const halo = rho < 1.25 ? smooth(0.8, 1.25, rho) : Math.exp(-(rho - 1.25) * 1.05)
  const field = halo * smooth(0.4, 0.8, s01) * (0.5 + 0.5 * arm) * 0.6
  const rim = smooth(0.5, 0.58, rho) * (1 - smooth(0.62, 0.72, rho)) * smooth(0.68, 0.86, s01) * 0.55

  const slot = Math.floor(t / 11)
  for (const back of [0, 1]) {
    const s = slot - back
    const age = t - (s * 11 + hash2(s, 1) * 2)
    if (age < 0) continue
    let dp = sp - rot - hash2(s, 2) * TAU
    dp -= TAU * Math.floor(dp / TAU + 0.5)
    const dl = lnr - (1 - age * 0.2)
    const along = dl > 0 ? Math.exp(-dl / 0.45) : Math.exp(-(dl * dl) / 0.004)
    core += Math.exp(-(dp * dp) / 0.05) * along * (0.75 + 0.35 * hash2(s, 3)) * smooth(0, 0.8, age) * (1 - smooth(7.5, 9, age)) * open
  }

  let v = rim, tone = 0.3
  if (core >= field && core >= rim) { v = core; tone = 0.24 + 0.6 * Math.min(1, core) + 0.25 * smooth(0.9, 1.3, core) }
  else if (field >= rim) { v = field; tone = 0.07 + 0.32 * field }
  return [v < 0.07 ? 0 : Math.min(v, 1), Math.min(tone, 1)]
}

const escapeXml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')

/** The wordmark as the eye shows it: uppercase, printable ASCII, at most 32 characters. */
export function wordmark(label: string): string {
  return label.toUpperCase().replace(/[^\x20-\x7e]/g, '').trim().slice(0, 32)
}

/** Half the wordmark's width in the frame's points, for the shader to leave open. */
export function wordmarkHalfWidth(label: string): number {
  const n = wordmark(label).length
  return n === 0 ? 0 : Math.min(400, n * 4.95 + 4)
}

/** The still frame as an Svg source: a moment a few seconds into a flare. */
export function stillScene(size: number, label: string): string {
  const cols = Math.ceil(VIEW_W / CW), rows = Math.ceil(VIEW_H / CH)
  const t = 22 + hash2(2, 1) * 2 + 3.4
  const lines: string[][] = Array.from({ length: BUCKETS }, () => [])
  for (let r = 0; r < rows; r++) {
    const chars: string[][] = Array.from({ length: BUCKETS }, () => [])
    for (let c = 0; c < cols; c++) {
      const [v, tone] = vortexAt((c + 0.5) * CW, (r + 0.5) * CH, VIEW_W, VIEW_H, size, t, hash2(c + 311, r + 97))
      const lv = v * 9 + 0.2 + (0.6 * (BAYER[(c & 3) + 4 * (r & 3)]! + 0.5)) / 16
      const g = lv < 1 ? 0 : Math.min(9, Math.floor(lv))
      const b = Math.min(BUCKETS - 1, Math.floor(tone * BUCKETS))
      for (let k = 0; k < BUCKETS; k++) chars[k]!.push(g > 0 && k === b ? RAMP[g]! : ' ')
    }
    for (let k = 0; k < BUCKETS; k++) {
      const row = chars[k]!.join('')
      const lead = row.length - row.trimStart().length
      const body = row.trim()
      if (body.length === 0) continue
      lines[k]!.push(
        `<text x="${+(lead * CW).toFixed(1)}" y="${r * CH + 10}" textLength="${+(body.length * CW).toFixed(1)}">${escapeXml(body)}</text>`,
      )
    }
  }
  const tone = (k: number) => Math.round(((k + 0.5) / BUCKETS) * 23)
  const darkInk = Array.from({ length: BUCKETS }, (_, k) => `.k${k}{fill:${DARK[tone(k)]}}`).join('')
  const lightInk = Array.from({ length: BUCKETS }, (_, k) => `.k${k}{fill:${LIGHT[tone(k)]}}`).join('')
  const word = wordmark(label)
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VIEW_W} ${VIEW_H}" preserveAspectRatio="xMidYMid slice" xml:space="preserve">`,
    '<style>',
    `.ground{fill:${GROUND.dark}}`,
    'text{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;white-space:pre}',
    darkInk,
    '.word{font-size:11px;letter-spacing:3.3px;fill:#e8e5df;opacity:.78}',
    `@media (prefers-color-scheme: light){.ground{fill:${GROUND.light}}${lightInk}.word{fill:#2b2622;opacity:.82}}`,
    '</style>',
    `<rect class="ground" x="-3000" y="-3000" width="${VIEW_W + 6000}" height="${VIEW_H + 6000}"/>`,
    ...lines.map((rowsOfTone, k) => (rowsOfTone.length ? `<g class="k${k}">${rowsOfTone.join('')}</g>` : '')),
    word ? `<text class="word" x="${VIEW_W / 2}" y="${VIEW_H / 2 + 4}" text-anchor="middle">${escapeXml(word)}</text>` : '',
    '</svg>',
  ].join('')
}
