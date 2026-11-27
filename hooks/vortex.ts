/* The live vortex. Three passes: the pointer's heat (one texel), the field
   per character cell (a quarter-resolution buffer), then the picture, which
   draws each cell's glyph over the ground the Svg underneath shows. */
import {
  PI, abs, atan, buffer, clamp, cos, dot, dt, exp, floor, fract, int, length, log, max, min, mix, mod,
  picture, pointers, px, scene, shader, sin, size, smoothstep, sqrt, step, table, time, unsigned,
  values, vec2, vec3, vec4,
} from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

const v = values({ speed: [0.25, 2], size: [0.5, 2], intensity: [0.2, 1], label: [0, 400] })

const TAU = PI * 2
const CW = 7.2 // a character cell is 0.6:1, 12 points tall
const CH = 12
const K = 3.1 // how tightly the arms wind
const OM = 0.07 // pattern speed, rad/s
const INF = 0.04 // infall, ln(radius) per second
const PER = 10 // texture clock period of the two-clock crossfade
const NA = 2.7 // streak noise across the spiral
const NB = 0.85 // and along it

/* Simplex noise in three dimensions, after Ashima Arts and Stefan Gustavson (MIT). */
const mod289v3 = (x: vec3) => vec3(x - floor(x * (1 / 289)) * 289)
const mod289v4 = (x: vec4) => vec4(x - floor(x * (1 / 289)) * 289)
const permute = (x: vec4) => mod289v4(vec4((x * 34 + 1) * x))

function snoise(p: vec3): number {
  let i = vec3(floor(p + dot(p, vec3(1 / 3))))
  const x0 = vec3(p - i + dot(i, vec3(1 / 6)))
  const g = vec3(step(x0.yzx, x0.xyz))
  const l = vec3(1 - g)
  const i1 = vec3(min(g.xyz, l.zxy))
  const i2 = vec3(max(g.xyz, l.zxy))
  const x1 = vec3(x0 - i1 + 1 / 6)
  const x2 = vec3(x0 - i2 + 1 / 3)
  const x3 = vec3(x0 - 0.5)
  i = mod289v3(i)
  const q = permute(
    vec4(
      permute(vec4(permute(vec4(vec4(0, i1.z, i2.z, 1) + i.z)) + i.y + vec4(0, i1.y, i2.y, 1))) +
        i.x +
        vec4(0, i1.x, i2.x, 1),
    ),
  )
  const ns = vec3(2 / 7, 0.5 / 7 - 1, 1 / 7)
  const j = vec4(q - 49 * floor(q * ns.z * ns.z))
  const xa = vec4(floor(j * ns.z))
  const ya = vec4(floor(j - 7 * xa))
  const x = vec4(xa * ns.x + ns.y)
  const y = vec4(ya * ns.x + ns.y)
  const h = vec4(1 - abs(x) - abs(y))
  const b0 = vec4(x.xy, y.xy)
  const b1 = vec4(x.zw, y.zw)
  const s0 = vec4(floor(b0) * 2 + 1)
  const s1 = vec4(floor(b1) * 2 + 1)
  const sh = vec4(0 - step(h, vec4(0)))
  const a0 = vec4(b0.xzyw + s0.xzyw * sh.xxyy)
  const a1 = vec4(b1.xzyw + s1.xzyw * sh.zzww)
  let p0 = vec3(a0.xy, h.x)
  let p1 = vec3(a0.zw, h.y)
  let p2 = vec3(a1.xy, h.z)
  let p3 = vec3(a1.zw, h.w)
  const nm = vec4(1.79284291400159 - 0.85373472095314 * vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)))
  p0 = vec3(p0 * nm.x)
  p1 = vec3(p1 * nm.y)
  p2 = vec3(p2 * nm.z)
  p3 = vec3(p3 * nm.w)
  let m = vec4(max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0))
  m = vec4(m * m)
  return 42 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)))
}

/* The same integer hash the still frame uses, 0 to 1. */
const hash = (a: number, b: number) => {
  let hh = int(int(a) * 374761393 + int(b) * 668265263)
  hh = int((hh ^ (hh >>> 13)) * 1274126177)
  return unsigned(hh ^ (hh >>> 16)) / 4294967296
}

/* The pointer's heat builds with its speed and cools at e^(-2.2t). */
const heat: Buffer = buffer({ size: [1, 1], float: 16, filter: 'nearest' }, () => {
  const last = heat.at(vec2(0, 0))
  let warm = last.x * exp(-2.2 * dt)
  let at = vec2(last.y, last.z)
  for (const q of pointers) {
    if (q.age > 0 && q.gone < 0.001) {
      warm = min(1.4, warm + min(length(vec2(q.at - q.was)), 60) * 0.004)
      at = vec2(q.where.x, q.where.y)
    }
  }
  return vec4(warm, at.x, at.y, 1)
})

/* The vortex at one cell's centre, measured in points from the top left:
   x is the glyph's brightness, y its tone, z how much it glows. */
function vortexAt(c: vec2, cell: vec2): vec3 {
  const W = size.x
  const H = size.y
  const t = time * v.speed
  const R0 = v.size * min(W * 0.27, H * 0.7)
  const d = vec2(c - vec2(W, H) * 0.5)
  const ct = cos(-0.08)
  const st = sin(-0.08)
  const xr = d.x * ct + d.y * st
  const yr = d.y * ct - d.x * st
  /* the pupil is an almond and the outer disc rounder, so the aspect depends on the radius */
  let a = 0.58
  let rho = 0
  for (let k = 0; k < 3; k++) {
    const yy = yr / a
    rho = sqrt(xr * xr + yy * yy) / R0
    a = 0.48 + 0.17 * smoothstep(0.3, 1.15, rho)
  }
  const grain = hash(cell.x + 311, cell.y + 97)
  const front = (1 - (1 - clamp(t / 2.8, 0, 1)) * (1 - clamp(t / 2.8, 0, 1)) * (1 - clamp(t / 2.8, 0, 1))) * 3.6
  if (rho > 3.4 || rho - 0.45 > front - grain * 0.6) {
    return vec3(0, 0, 0)
  }
  const th = atan(yr / a, xr)
  const lnr = log(max(rho, 0.05))
  const sp = th + K * lnr
  const rot = OM * t

  /* two texture clocks half a period apart, each reset while its weight is zero */
  const pa = fract(t / PER)
  const pb = fract(t / PER + 0.5)
  const wa = 1 - abs(2 * pa - 1)
  const wb = 1 - wa
  const norm = 1 / sqrt(wa * wa + wb * wb)
  const sa = mod(floor(t / PER), 64) * 17.3
  const sb = mod(floor(t / PER + 0.5), 64) * 17.3 + 8.1

  const hs = heat.at(vec2(0, 0))
  const dd = vec2(c - vec2(hs.y * W, (1 - hs.z) * H))
  const w = exp(-dot(dd, dd) / 8100)
  const tw = hs.x * w * 1.3

  const om = 0.115 / (0.3 + rho) - OM // inner rings outrun the pattern
  const z = (lnr + INF * t) * NB
  const phA = sp - rot - om * pa * PER + tw
  const phB = sp - rot - om * pb * PER + tw
  const tex =
    (wa * snoise(vec3(cos(phA) * NA, sin(phA) * NA, z + sa)) + wb * snoise(vec3(cos(phB) * NA, sin(phB) * NA, z + sb))) *
    norm
  const s01 = 0.5 + 0.5 * tex
  const arm = 0.5 + 0.5 * cos(2 * (sp - rot) + 0.6)
  const beam = 1 + 0.22 * cos(th - 2.3) // the approaching side burns brighter

  const dr = (rho - 1) / (0.27 + 0.1 * arm)
  const open = smoothstep(0.5, 0.72, rho)
  let core = exp(-dr * dr) * open * (0.5 + 0.55 * arm * arm) * (0.3 + 0.95 * s01) * beam
  const halo = rho < 1.25 ? smoothstep(0.8, 1.25, rho) : exp(-(rho - 1.25) * 1.05)
  let field = halo * smoothstep(0.4, 0.8, s01) * (0.5 + 0.5 * arm) * 0.6
  const rim = smoothstep(0.5, 0.58, rho) * (1 - smoothstep(0.62, 0.72, rho)) * smoothstep(0.68, 0.86, s01) * 0.55

  /* a flare every 11 s slot spirals down an arm into the eye */
  const slot = floor(t / 11)
  for (const back of [0, 1]) {
    const s = slot - back
    const age = t - (s * 11 + hash(s, 1) * 2)
    let dp = sp - rot - hash(s, 2) * TAU
    dp = dp - TAU * floor(dp / TAU + 0.5)
    const dl = lnr - (1 - age * 0.2)
    const along = dl > 0 ? exp(-dl / 0.45) : exp(-(dl * dl) / 0.004)
    const live = step(0, age) * smoothstep(0, 0.8, age) * (1 - smoothstep(7.5, 9, age))
    core = core + exp(-(dp * dp) / 0.05) * along * (0.75 + 0.35 * hash(s, 3)) * live * open
  }
  core = core * (1 + 0.7 * hs.x * w)
  field = field + 0.3 * hs.x * w * s01

  let V = rim
  let tone = 0.3
  if (core >= field && core >= rim) {
    V = core
    tone = 0.24 + 0.6 * min(1, core) + 0.25 * smoothstep(0.9, 1.3, core)
  } else if (field >= rim) {
    V = field
    tone = 0.07 + 0.32 * field
  }
  const shown = V < 0.07 ? 0 : min(V, 1)
  return vec3(shown, min(tone, 1), shown * smoothstep(0.3, 0.8, tone))
}

const field: Buffer = buffer({ scale: 0.25, filter: 'mipmap' }, p => {
  const top = vec2(p.point.x, size.y - p.point.y)
  const cell = vec2(floor(top / vec2(CW, CH)))
  const f = vortexAt(vec2((cell + 0.5) * vec2(CW, CH)), cell)
  return vec4(f.x, f.y, f.z, 1)
})

const BAYER = table([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5])
/* the two ramps, 24 steps each: ash to ember to cream, and stone to copper to near-void */
const DARK = table([
  [0.152, 0.125, 0.113], [0.193, 0.166, 0.152], [0.23, 0.203, 0.188], [0.266, 0.238, 0.223],
  [0.302, 0.273, 0.258], [0.338, 0.309, 0.292], [0.379, 0.342, 0.321], [0.431, 0.372, 0.336],
  [0.492, 0.399, 0.34], [0.56, 0.422, 0.333], [0.63, 0.444, 0.316], [0.702, 0.464, 0.291],
  [0.774, 0.483, 0.257], [0.842, 0.502, 0.217], [0.906, 0.524, 0.174], [0.964, 0.55, 0.137],
  [1, 0.582, 0.132], [1, 0.62, 0.175], [1, 0.659, 0.221], [1, 0.698, 0.262],
  [1, 0.743, 0.339], [1, 0.806, 0.492], [1, 0.867, 0.634], [1, 0.914, 0.715],
])
const LIGHT = table([
  [0.838, 0.814, 0.802], [0.781, 0.757, 0.746], [0.736, 0.713, 0.701], [0.695, 0.672, 0.661],
  [0.657, 0.634, 0.622], [0.627, 0.596, 0.579], [0.614, 0.555, 0.522], [0.611, 0.511, 0.454],
  [0.614, 0.465, 0.378], [0.617, 0.417, 0.294], [0.619, 0.367, 0.202], [0.615, 0.318, 0.086],
  [0.604, 0.27, 0], [0.584, 0.227, 0], [0.554, 0.193, 0], [0.521, 0.162, 0],
  [0.489, 0.131, 0], [0.457, 0.099, 0], [0.425, 0.062, 0], [0.381, 0.055, 0],
  [0.323, 0.076, 0], [0.261, 0.09, 0], [0.207, 0.091, 0], [0.17, 0.077, 0.005],
])

const seg = (q: vec2, a: vec2, b: vec2) => {
  const pa = vec2(q - a)
  const ba = vec2(b - a)
  const k = clamp(dot(pa, ba) / dot(ba, ba), 0, 1)
  return length(vec2(pa - ba * k))
}
const ring = (q: vec2, c: vec2, r: number) => abs(length(vec2(q - c)) - r)

/* The ramp ` .:-=+*#%@` as drawn shapes, so it stays crisp at any scale. q is
   points from the cell's centre, y down; the stroke is 1.1 points. */
function glyph(g: number, q: vec2): number {
  let d = 99
  if (g < 1.5) {
    d = length(vec2(q.x, q.y - 2.6)) - 0.3
  } else if (g < 2.5) {
    d = min(length(vec2(q.x, q.y - 2.6)), length(vec2(q.x, q.y + 1.6))) - 0.3
  } else if (g < 3.5) {
    d = seg(q, vec2(-2.3, -0.3), vec2(2.3, -0.3))
  } else if (g < 4.5) {
    d = min(seg(q, vec2(-2.3, -1.6), vec2(2.3, -1.6)), seg(q, vec2(-2.3, 1), vec2(2.3, 1)))
  } else if (g < 5.5) {
    d = min(seg(q, vec2(-2.4, -0.3), vec2(2.4, -0.3)), seg(q, vec2(0, -2.7), vec2(0, 2.1)))
  } else if (g < 6.5) {
    d = min(seg(q, vec2(0, -3.4), vec2(0, 1)), min(seg(q, vec2(-2.1, -2.3), vec2(2.1, -0.1)), seg(q, vec2(-2.1, -0.1), vec2(2.1, -2.3))))
  } else if (g < 7.5) {
    d = min(
      min(seg(q, vec2(-1.2, -3.4), vec2(-1.2, 3.2)), seg(q, vec2(1.2, -3.4), vec2(1.2, 3.2))),
      min(seg(q, vec2(-2.8, -1.3), vec2(2.8, -1.3)), seg(q, vec2(-2.8, 1.2), vec2(2.8, 1.2))),
    )
  } else if (g < 8.5) {
    d = min(seg(q, vec2(-2.6, 3.2), vec2(2.6, -3.6)), min(ring(q, vec2(-1.6, -2.2), 0.95), ring(q, vec2(1.6, 1.8), 0.95)))
  } else {
    d = min(ring(q, vec2(0, -0.2), 2.9), ring(q, vec2(0.2, -0.2), 1.15))
  }
  return clamp((0.55 - d) / px + 0.5, 0, 1)
}

const out = picture(p => {
  const W = size.x
  const H = size.y
  const top = vec2(p.point.x, H - p.point.y)
  /* the wordmark lives in the Svg underneath: leave its strip open */
  const sc = max(W / 1512, H / 945)
  if (v.label > 0 && abs(top.x - W * 0.5) < (v.label + 8) * sc && abs(top.y - H * 0.5) < 10 * sc) {
    return vec4(0, 0, 0, 0)
  }
  /* which register the app is in: the Svg's ground, just above the eye's centre */
  const ground = vec3(scene.sample(vec2(0.5, 0.5 + 34 / H)).rgb)
  const light = step(0.5, dot(ground, vec3(0.299, 0.587, 0.114)))

  const cell = vec2(floor(top / vec2(CW, CH)))
  const centre = vec2((cell + 0.5) * vec2(CW, CH))
  const f = field.sample(vec2(centre.x / W, 1 - centre.y / H), 0)
  const lv = f.x * 9 + 0.2 + (0.6 * (BAYER.at(mod(cell.x, 4) + 4 * mod(cell.y, 4)) + 0.5)) / 16
  const g = lv < 1 ? 0 : min(floor(lv), 9)
  const cover = g < 0.5 ? 0 : glyph(g, vec2(top - centre))
  const k = floor(f.y * 23 + 0.5)
  const ink = vec3(mix(DARK.at(k), LIGHT.at(k), light))

  /* glow: light added on void, ink bled into bone */
  const copper = vec3(mix(DARK.at(14), LIGHT.at(12), light))
  const halo = field.sample(p.uv, 2.2).z * v.intensity
  const lit = vec3(ground + copper * halo * 0.3)
  const bled = vec3(ground * (1 - (1 - copper) * halo * 0.24))
  const base = vec3(mix(lit, bled, light))
  return vec4(vec3(mix(base, ink, cover * v.intensity)), 1)
})

export default shader({ fps: 30, passes: [heat, field, out] })
