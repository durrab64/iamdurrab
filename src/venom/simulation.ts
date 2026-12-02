/**
 * The original Venom button simulation, ported from download.htm.
 *
 * This module owns the goo physics and nothing else: Verlet tendrils, finger
 * wraps, silk bridges data, probes, magnetic pull, crawling droplets, ripples,
 * volume conservation, and the spring-driven button. Rendering and DOM input
 * live in VenomScene.ts so the simulation can be reasoned about on its own.
 */
import {
  BEVEL,
  DEFAULT_PARAMS,
  FINGERS,
  HAND_BIG,
  ITER,
  LIFT_H,
  MAXB,
  MAXBR,
  MAXR,
  NP,
  PEAK_H,
  PULL_MAX,
  SUB,
  TILT_MAX,
  WP,
  WRIST_ANG,
  type ButtonState,
  type Crawler,
  type CursorState,
  type Geometry,
  type HandState,
  type Params,
  type ProbeData,
  type Ripple,
  type Strand,
} from './types'

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x)
const ease = (e0: number, e1: number, x: number) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1)
  return t * t * (3 - 2 * t)
}
const rand = (a: number, b: number) => a + Math.random() * (b - a)
export const spring = (
  o: Record<string, number>,
  k: string,
  kv: string,
  target: number,
  w: number,
  z: number,
  dt: number,
) => {
  o[kv] += (w * w * (target - o[k]) - 2 * z * w * o[kv]) * dt
  o[k] += o[kv] * dt
}

/** Virtual margin around the real link that the scene is allowed to use. */
export const ZONE_MARGIN = 260

/**
 * How close the pointer must get to the pill before the drawn cursor replaces
 * the OS cursor. It matches the goo's own reach plus a small margin, so a
 * tendril never reaches out to an invisible cursor. Neighbouring controls are
 * excluded by target in VenomScene rather than by shrinking this radius.
 */
const HAND_RADIUS = 160

export class VenomSimulation {
  readonly P: Params = { ...DEFAULT_PARAMS }
  readonly reduced: boolean
  readonly maxS: number
  readonly maxC: number

  time: number
  lastSnap = -1
  lastSpawn = -1
  lastMicro = -1
  nextProbe = 2.6
  awareNow = 0
  labelAmt = 0
  labelTarget = 0
  labelInkW = 0
  labelCss = 19

  strands: Strand[] = []
  crawlers: Crawler[] = []
  ripples: Ripple[] = []

  btn: ButtonState
  cur: CursorState
  pull = { x: 0, y: 0, amt: 0, v: 0 }
  peak = { x: 0, y: 0, amt: 0, v: 0 }
  hand: HandState
  CURZ = 25

  scale = 1
  worldW = 1
  worldH = 1

  private lastProbeT = Math.random()
  private cum = new Float32Array(NP)
  private tmpP = new Float32Array(NP * 3)
  private tmpV = new Float32Array(NP * 3)
  private cp: [number, number, number, number] = [0, 0, 0, 0]

  constructor(reduced: boolean, maxS: number, maxC: number) {
    this.reduced = reduced
    this.maxS = maxS
    this.maxC = maxC
    this.time = reduced ? 3 : 0
    this.btn = {
      cx: 0,
      cy: 0,
      hw: 150,
      hh: 30,
      lbw: 72,
      lbh: 18,
      top: 14,
      sink: 5,
      dome: 1.2,
      lift: 0,
      liftV: 0,
      press: 0,
      pressV: 0,
      pressTarget: 0,
      intro: reduced ? 1 : 0,
      introV: 0,
    }
    this.cur = { x: -1e4, y: -1e4, vx: 0, vy: 0, lx: -1e4, ly: -1e4, present: false, down: false, mouse: false, t: 0 }
    this.hand = {
      m: 0,
      mV: 0,
      s: HAND_BIG,
      v: 0,
      ang: 0,
      angV: 0,
      on: false,
      ready: false,
      coat: -60,
      coatV: 0,
      thr: 0.8,
      ox: 0,
      oy: 0,
      oxV: 0,
      oyV: 0,
    }
  }

  /** Fit the original 60px-tall product pill onto the actual DOM link rect. */
  setLayout(linkW: number, linkH: number) {
    const scale = Math.max(0.24, linkH / 60)
    this.scale = scale
    this.btn.hw = linkW / (2 * scale)
    this.btn.hh = linkH / (2 * scale)
    this.btn.cx = ZONE_MARGIN + this.btn.hw
    this.btn.cy = ZONE_MARGIN + this.btn.hh
    this.worldW = linkW / scale + ZONE_MARGIN * 2
    this.worldH = linkH / scale + ZONE_MARGIN * 2
  }

  geo(): Geometry {
    const e = this.btn.intro
    const pr = this.btn.press
    return {
      cx: this.btn.cx,
      cy: this.btn.cy,
      hw: this.btn.hh * 0.5 + (this.btn.hw - this.btn.hh * 0.5) * e + 2.5 * pr,
      hh: this.btn.hh * (0.55 + 0.45 * e) + 1 * pr,
      top: Math.max(1, this.btn.top * e * (1 - 0.3 * pr)),
    }
  }

  /** Nearest point on the pill boundary (optionally inset), outward normal, signed distance. */
  pillEdge(x: number, y: number, g: Geometry, inset = 0) {
    const a = g.hw - g.hh
    const ax = clamp(x - g.cx, -a, a)
    let dx = x - g.cx - ax
    let dy = y - g.cy
    let L = Math.hypot(dx, dy)
    if (L < 1e-3) {
      dx = 0
      dy = -1
      L = 1e-3
    } else {
      dx /= L
      dy /= L
    }
    const R = g.hh - inset
    return { x: g.cx + ax + dx * R, y: g.cy + dy * R, nx: dx, ny: dy, d: L - g.hh }
  }

  anchorFor(px: number, py: number, lat: number, g: Geometry) {
    const e = this.pillEdge(px, py, g)
    return this.pillEdge(e.x - e.ny * lat - e.nx * 4, e.y + e.nx * lat - e.ny * 4, g, 10)
  }

  addRipple(x: number, y: number, amp: number) {
    if (this.reduced) return
    this.ripples.push({ x, y, age: 0, amp })
    if (this.ripples.length > MAXR) this.ripples.shift()
  }

  handToWorld(ix: number, iy: number): [number, number] {
    const h = this.hand
    const dx = (ix - 8) * h.s
    const dy = (iy - 3) * h.s
    const c = Math.cos(h.ang)
    const sn = Math.sin(h.ang)
    return [this.cur.x + h.ox + c * dx - sn * dy, this.cur.y + h.oy + sn * dx + c * dy]
  }

  handTh() {
    return 0.8 * this.hand.s
  }

  /**
   * Point on a wrap coil: an elliptical helix around the finger axis. Crossings
   * with sin(theta) > 0 pass over the icon, the rest tuck underneath it.
   */
  coilPoint(s: Strand, f: number, hair: boolean, out: number[] = this.cp) {
    const w = s.wrap
    if (!w) return out
    const F = FINGERS[w.f]
    const A = this.handToWorld(F.a[0], F.a[1])
    const B = this.handToWorld(F.b[0], F.b[1])
    let ux = B[0] - A[0]
    let uy = B[1] - A[1]
    const L = Math.hypot(ux, uy) || 1
    ux /= L
    uy /= L
    const nx = -uy
    const ny = ux
    if (w.th0 === null) {
      const side = (s.pos[0] - (A[0] + B[0]) / 2) * nx + (s.pos[1] - (A[1] + B[1]) / 2) * ny
      w.th0 = side > 0 ? 0 : Math.PI
      w.dir = side > 0 ? 1 : -1
    }
    const r = (hair ? 0.45 : w.r) * this.P.thickness
    const phi = f * F.turns * (hair ? 1.25 : 1) * 2 * Math.PI * w.prog
    const t = clamp(
      F.t0 + w.slide + ((F.t1 - F.t0) * phi) / (F.turns * 2 * Math.PI * (hair ? 1.1 : 1)),
      0.02,
      0.98,
    )
    const th = w.th0 + w.dir * phi
    const hw = F.hw * this.hand.s + r + 0.35
    const zr = this.handTh() + r + 0.3
    out[0] = A[0] + ux * t * L + nx * Math.cos(th) * hw
    out[1] = A[1] + uy * t * L + ny * Math.cos(th) * hw
    out[2] = this.CURZ + Math.sin(th) * zr
    out[3] = r * (1 - 0.35 * f * f)
    return out
  }

  coilStart(s: Strand): [number, number, number] {
    const p = this.coilPoint(s, 0, false)
    return [p[0], p[1], p[2]]
  }

  newStrand(kind: Strand['kind'], g: Geometry, ax: number, ay: number): Strand {
    const s: Strand = {
      kind,
      state: 'grow',
      pin: 'anchor',
      lx: (ax - g.cx) / g.hw,
      ly: (ay - g.cy) / g.hh,
      pos: new Float32Array(NP * 3),
      prev: new Float32Array(NP * 3),
      rad: new Float32Array(NP).fill(2),
      u: 0,
      ud: 0,
      uKick: true,
      rest: 1,
      vol: 0,
      stretch: 1,
      pinch: 0,
      len: 0,
      neckS: rand(0.42, 0.62),
      side: Math.random() < 0.5 ? -1 : 1,
      wig: rand(0.5, 1.2),
      phase: rand(0, 100),
      snapMul: rand(0.85, 1.15),
      lenMul: rand(0.88, 1.12),
      wrap: null,
      lat: 0,
      life: 0,
      ttl: 0,
      probe: null,
      mound: 0,
      dead: false,
      retract: 0,
    }
    const z = Math.max(2, g.top - 4) + this.btn.lift * LIFT_H
    const e = this.pillEdge(ax, ay, g)
    for (let i = 0; i < NP; i++) {
      const o = i * 3
      s.pos[o] = s.prev[o] = ax + e.nx * i * 0.4
      s.pos[o + 1] = s.prev[o + 1] = ay + e.ny * i * 0.4
      s.pos[o + 2] = s.prev[o + 2] = z
    }
    return s
  }

  spawnReach(g: Geometry) {
    if (this.strands.length >= this.maxS - 1) return
    const k = this.strands.filter((s) => s.kind === 'reach' && s.pin === 'anchor' && s.state !== 'recoil').length
    const lat = [0, 30, -30, 58, -58, 82, -82][k % 7] + rand(-6, 6)
    const a = this.anchorFor(this.cur.x, this.cur.y, lat, g)
    const s = this.newStrand('reach', g, a.x, a.y)
    s.lat = lat
    s.vol = Math.PI * 1.25 * 1.25 * 170
    const taken = new Set(this.strands.filter((o) => o.wrap).map((o) => o.wrap!.f))
    let f = 0
    while (taken.has(f) && f < FINGERS.length - 1) f++
    s.wrap = { f, prog: 0, th0: null, dir: 1, ph: rand(0, 6.28), slide: 0, r: 0.7 }
    this.strands.push(s)
  }

  spawnMicro(g: Geometry) {
    if (this.strands.length >= this.maxS - 6) return
    const lat = rand(-1, 1) * 75
    const a = this.anchorFor(this.cur.x, this.cur.y, lat, g)
    const s = this.newStrand('micro', g, a.x, a.y)
    s.lat = lat
    s.probe = { len: rand(0.5, 1.2), z: rand(1, 5), ph: rand(0, 6.28) }
    s.ttl = rand(0.7, 1.9)
    s.vol = Math.PI * 0.55 * 0.55 * 40
    this.strands.push(s)
  }

  outlineAt(t: number, g: Geometry) {
    const a = g.hw - g.hh
    const straight = 2 * a
    const cap = Math.PI * g.hh
    const per = 2 * straight + 2 * cap
    let s = (((t % 1) + 1) % 1) * per
    if (s < straight) return this.pillEdge(g.cx - a + s, g.cy - g.hh - 1, g)
    s -= straight
    if (s < cap) {
      const th = -Math.PI / 2 + s / g.hh
      return this.pillEdge(g.cx + a + Math.cos(th) * g.hh * 2, g.cy + Math.sin(th) * g.hh * 2, g)
    }
    s -= cap
    if (s < straight) return this.pillEdge(g.cx + a - s, g.cy + g.hh + 1, g)
    s -= straight
    const th = Math.PI / 2 + s / g.hh
    return this.pillEdge(g.cx - a + Math.cos(th) * g.hh * 2, g.cy + Math.sin(th) * g.hh * 2, g)
  }

  spawnProbe(g: Geometry) {
    const dir = Math.random() < 0.5 ? -1 : 1
    const n = Math.random() < 0.5 ? 2 : 3
    const t = this.lastProbeT + rand(0.25, 0.75)
    this.lastProbeT = t
    const base = this.outlineAt(t, g)
    for (let i = 0; i < n && this.strands.length < this.maxS - 2; i++) {
      const lat = (i - (n - 1) / 2) * 13 + rand(-3, 3)
      const a = this.pillEdge(base.x - base.ny * lat, base.y + base.nx * lat, g, 8)
      const s = this.newStrand('probe', g, a.x, a.y)
      s.probe = { nx: a.nx, ny: a.ny, dist: rand(11, 20), z: rand(2, 6), dir, delay: i * 0.07 }
      s.ttl = rand(0.8, 1.0)
      s.vol = Math.PI * 0.8 * 0.8 * 40
      this.strands.push(s)
    }
  }

  /** Keep the first Lnew pixels of the polyline, redistributed over all points. */
  truncate(s: Strand, Lnew: number) {
    const pos = s.pos
    const prev = s.prev
    const cum = this.cum
    const tmpP = this.tmpP
    const tmpV = this.tmpV
    cum[0] = 0
    for (let i = 1; i < NP; i++) {
      const a = (i - 1) * 3
      const b = i * 3
      cum[i] = cum[i - 1] + Math.hypot(pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2])
    }
    if (cum[NP - 1] < 1e-3 || Lnew >= cum[NP - 1]) return
    let k = 0
    for (let j = 0; j < NP; j++) {
      const target = (Lnew * j) / (NP - 1)
      while (k < NP - 2 && cum[k + 1] < target) k++
      const t = clamp((target - cum[k]) / Math.max(cum[k + 1] - cum[k], 1e-6), 0, 1)
      for (let c = 0; c < 3; c++) {
        tmpP[j * 3 + c] = pos[k * 3 + c] * (1 - t) + pos[(k + 1) * 3 + c] * t
        tmpV[j * 3 + c] = prev[k * 3 + c] * (1 - t) + prev[(k + 1) * 3 + c] * t
      }
    }
    pos.set(tmpP)
    prev.set(tmpV)
  }

  private resample(src: Float32Array, a: number, b: number) {
    const out = new Float32Array(NP * 3)
    for (let j = 0; j < NP; j++) {
      const f = a + ((b - a) * j) / (NP - 1)
      const i0 = clamp(Math.floor(f), 0, NP - 2)
      const t = f - i0
      for (let c = 0; c < 3; c++) out[j * 3 + c] = src[i0 * 3 + c] * (1 - t) + src[(i0 + 1) * 3 + c] * t
    }
    return out
  }

  /** Pinch-off at the neck: the base whips back into the surface, the tip recoils. */
  split(s: Strand, g: Geometry) {
    const k = s.neckS * (NP - 1)
    const base: Strand = {
      ...s,
      kind: 'piece',
      state: 'recoil',
      pin: 'anchor',
      pinch: 0,
      mound: s.mound,
      wrap: null,
      pos: this.resample(s.pos, 0, k),
      prev: this.resample(s.prev, 0, k),
      rad: new Float32Array(NP),
      vol: s.vol * s.neckS,
    }
    const tip: Strand = {
      ...s,
      kind: 'piece',
      state: 'recoil',
      pin: 'cursor',
      pinch: 0,
      mound: 0,
      pos: this.resample(s.pos, NP - 1, k),
      prev: this.resample(s.prev, NP - 1, k),
      rad: new Float32Array(NP),
      vol: s.vol * (1 - s.neckS),
    }
    base.len = s.len * s.neckS
    base.rest = base.len / (NP - 1)
    tip.len = s.len * (1 - s.neckS)
    tip.rest = tip.len / (NP - 1)
    base.retract = tip.retract = 0
    const idx = this.strands.indexOf(s)
    this.strands[idx] = base
    if (this.strands.length < this.maxS) this.strands.push(tip)
    this.addRipple(g.cx + s.lx * g.hw, g.cy + s.ly * g.hh, 0.8)
    this.lastSnap = this.time
  }

  releaseAll(absorb: boolean) {
    for (const s of this.strands) {
      if (s.kind === 'reach' && (s.state === 'grow' || s.state === 'attached')) {
        if (absorb || s.state === 'grow') {
          s.state = 'recoil'
          s.kind = 'piece'
        } else if (!s.pinch) s.pinch = 1e-4
      }
    }
  }

  stepStrand(s: Strand, dt: number, g: Geometry) {
    s.life += dt
    const w = s.wrap
    if (w) {
      w.slide = 0.045 * Math.sin(this.time * 1.4 + w.ph)
      if (s.state === 'attached') w.prog += (1 - w.prog) * (1 - Math.exp(-dt * 10))
      else if (s.state === 'recoil') {
        w.prog -= dt * 5
        if (w.prog <= 0) {
          s.wrap = null
          if (s.pin === 'cursor') s.dead = true
        }
      }
    }

    const R: [number, number, number] =
      s.pin === 'anchor'
        ? [g.cx + s.lx * g.hw, g.cy + s.ly * g.hh, Math.max(2, g.top - 4) + this.btn.lift * LIFT_H]
        : s.wrap
          ? this.coilStart(s)
          : [this.cur.x, this.cur.y, this.CURZ]

    let T: [number, number, number] | null = null
    if (s.kind === 'reach' && (s.state === 'grow' || s.state === 'attached')) {
      T = this.coilStart(s)
      if (s.state === 'attached') {
        const an = this.anchorFor(this.cur.x, this.cur.y, s.lat, g)
        const k = 1 - Math.exp(-dt * 1.4)
        s.lx += ((an.x - g.cx) / g.hw - s.lx) * k
        s.ly += ((an.y - g.cy) / g.hh - s.ly) * k
      }
    } else if (s.kind === 'micro' && s.state !== 'recoil') {
      const an = this.anchorFor(this.cur.x, this.cur.y, s.lat, g)
      const k = 1 - Math.exp(-dt * 2)
      s.lx += ((an.x - g.cx) / g.hw - s.lx) * k
      s.ly += ((an.y - g.cy) / g.hh - s.ly) * k
      const e2 = this.pillEdge(R[0], R[1], g)
      let tx = this.cur.x - R[0]
      let ty = this.cur.y - R[1]
      const tl = Math.hypot(tx, ty) || 1
      let dx = e2.nx * 0.25 + (tx / tl) * 0.75
      let dy = e2.ny * 0.25 + (ty / tl) * 0.75
      const dl = Math.hypot(dx, dy) || 1
      dx /= dl
      dy /= dl
      const probe = s.probe as ProbeData
      const len = (10 + 38 * this.awareNow) * probe.len!
      const sway = Math.sin(this.time * 3 + probe.ph!) * 4
      T = [R[0] + dx * len - dy * sway, R[1] + dy * len + dx * sway, R[2] + probe.z * this.awareNow]
      if (s.life > s.ttl || this.awareNow < 0.08) {
        s.state = 'recoil'
        T = null
      }
    } else if (s.kind === 'probe' && s.state !== 'recoil') {
      const pr = s.probe as ProbeData
      const f = clamp((s.life - pr.delay!) / s.ttl, 0, 1)
      const wave = Math.sin(Math.PI * f)
      const glide = pr.dir! * (f - 0.3) * 24
      const out = 3 + pr.dist! * wave
      T = [R[0] + pr.nx! * out - pr.ny! * glide, R[1] + pr.ny! * out + pr.nx! * glide, R[2] + pr.z * wave]
      if (s.life > s.ttl + pr.delay!) {
        s.state = 'recoil'
        T = null
      }
    }

    let tip: [number, number, number] | null = null
    if (T) {
      const L0 = Math.hypot(T[0] - R[0], T[1] - R[1], T[2] - R[2])
      if (s.state === 'grow') {
        const f = 3.8 * this.P.whip * (0.75 + 0.25 * this.P.magnet)
        const z = 0.5
        const r = -0.2
        const k1 = z / (Math.PI * f)
        const k2 = 1 / ((2 * Math.PI * f) ** 2)
        const k3 = (r * z) / (2 * Math.PI * f)
        const xd = s.uKick ? 1 / dt : 0
        s.uKick = false
        const k2s = Math.max(k2, (dt * dt) / 2 + (dt * k1) / 2, dt * k1)
        s.u += dt * s.ud
        s.ud += (dt * (1 + k3 * xd - s.u - k1 * s.ud)) / k2s
        const u = s.u
        const uc = clamp(u, 0, 1)
        const L2 = Math.hypot(T[0] - R[0], T[1] - R[1]) || 1
        const nx = -(T[1] - R[1]) / L2
        const ny = (T[0] - R[0]) / L2
        const lat = s.side * s.wig * Math.sin(Math.PI * uc) * Math.min(L2 * 0.3, 38)
        tip = [
          R[0] + (T[0] - R[0]) * u + nx * lat,
          R[1] + (T[1] - R[1]) * u + ny * lat,
          R[2] + (T[2] - R[2]) * uc + 22 * Math.sin(Math.PI * uc),
        ]
        s.rest = (Math.max(4, L0 * Math.max(u, 0.03)) * 1.05) / (NP - 1)
        if (u > 0.85 && Math.abs(s.ud) < 1.6) s.state = 'attached'
      } else {
        tip = T
        let Lr = s.rest * (NP - 1)
        if (L0 < Lr * 1.03) Lr += (L0 * 1.03 - Lr) * (1 - Math.exp(-dt * 3.5))
        else Lr += (L0 - Lr) * (1 - Math.exp(-dt * this.P.creep))
        s.rest = Lr / (NP - 1)
        s.stretch = L0 / Math.max(Lr, 1)
        if (s.kind === 'reach' && !s.pinch && (s.stretch > this.P.snapStretch * s.snapMul || L0 > this.P.maxLen * s.lenMul)) {
          s.pinch = 1e-4
        }
      }
    } else if (s.state === 'recoil') {
      s.retract += dt
      const Ln = Math.max(0, s.len * Math.exp(-dt * 9) - (s.pin === 'cursor' ? 160 : 110) * dt)
      this.truncate(s, Ln)
      s.rest = Ln / (NP - 1)
    }

    if (s.pinch > 0) {
      s.pinch += dt / 0.1
      if (s.pinch >= 1) {
        this.split(s, g)
        return
      }
    }

    const pos = s.pos
    const prev = s.prev
    const damp = s.state === 'recoil' ? 0.94 : 0.975
    const lastO = (NP - 1) * 3
    const ex = pos[lastO] - R[0]
    const ey = pos[lastO + 1] - R[1]
    const el = Math.hypot(ex, ey) || 1
    const px = -ey / el
    const py = ex / el
    const slack = clamp(1.35 - s.stretch, 0.15, 1)
    const amp = (this.reduced || s.state === 'recoil' ? 0 : 700) * this.P.slither * slack * (s.state === 'grow' ? 0.4 : 1)
    const gdt = this.P.gravity * dt * dt
    const mag =
      (s.kind === 'reach' || s.kind === 'micro') && s.state !== 'recoil' && this.cur.present
        ? this.P.magnet * 900 * dt * dt
        : 0
    for (let i = 1; i < NP; i++) {
      const o = i * 3
      const sp = i / (NP - 1)
      const vx = (pos[o] - prev[o]) * damp
      const vy = (pos[o + 1] - prev[o + 1]) * damp
      const vz = (pos[o + 2] - prev[o + 2]) * damp
      prev[o] = pos[o]
      prev[o + 1] = pos[o + 1]
      prev[o + 2] = pos[o + 2]
      const env = Math.sin(Math.PI * sp)
      const wave = Math.sin(sp * 8.5 - this.time * 7.5 + s.phase) * env * amp * dt * dt
      pos[o] += vx + px * wave
      pos[o + 1] += vy + py * wave
      pos[o + 2] += vz - gdt + Math.cos(sp * 6 - this.time * 5 + s.phase) * env * amp * 0.25 * dt * dt
      if (mag) {
        const mx = this.cur.x - pos[o]
        const my = this.cur.y - pos[o + 1]
        const ml = Math.hypot(mx, my) || 1
        pos[o] += (mx / ml) * mag * env
        pos[o + 1] += (my / ml) * mag * env
      }
    }

    const rest = Math.max(s.rest, 0.05)
    for (let it = 0; it < ITER; it++) {
      pos[0] = R[0]
      pos[1] = R[1]
      pos[2] = R[2]
      if (tip) {
        pos[lastO] = tip[0]
        pos[lastO + 1] = tip[1]
        pos[lastO + 2] = tip[2]
      }
      for (let i = 0; i < NP - 1; i++) {
        const a = i * 3
        const b = a + 3
        let dx = pos[b] - pos[a]
        let dy = pos[b + 1] - pos[a + 1]
        let dz = pos[b + 2] - pos[a + 2]
        const d = Math.hypot(dx, dy, dz) || 1e-6
        const wa = i === 0 ? 0 : 1
        const wb = i + 1 === NP - 1 && tip ? 0 : 1
        const ws = wa + wb
        if (!ws) continue
        const diff = ((d - rest) / d) * 0.95
        dx *= diff
        dy *= diff
        dz *= diff
        if (wa) {
          const f = wa / ws
          pos[a] += dx * f
          pos[a + 1] += dy * f
          pos[a + 2] += dz * f
        }
        if (wb) {
          const f = wb / ws
          pos[b] -= dx * f
          pos[b + 1] -= dy * f
          pos[b + 2] -= dz * f
        }
      }
      for (let i = 0; i < NP - 2; i++) {
        const a = i * 3
        const b = a + 6
        let dx = pos[b] - pos[a]
        let dy = pos[b + 1] - pos[a + 1]
        let dz = pos[b + 2] - pos[a + 2]
        const d = Math.hypot(dx, dy, dz) || 1e-6
        const min = rest * 1.55
        if (d >= min) continue
        const wa = i === 0 ? 0 : 1
        const wb = i + 2 === NP - 1 && tip ? 0 : 1
        const ws = wa + wb
        if (!ws) continue
        const diff = ((d - min) / d) * 0.25
        dx *= diff
        dy *= diff
        dz *= diff
        if (wa) {
          const f = wa / ws
          pos[a] += dx * f
          pos[a + 1] += dy * f
          pos[a + 2] += dz * f
        }
        if (wb) {
          const f = wb / ws
          pos[b] -= dx * f
          pos[b + 1] -= dy * f
          pos[b + 2] -= dz * f
        }
      }
    }
    for (let i = 1; i < NP; i++) {
      const o = i * 3
      const rmin = s.rad[i] * 0.7
      if (pos[o + 2] < rmin) {
        pos[o + 2] = rmin
        prev[o] += (pos[o] - prev[o]) * 0.3
        prev[o + 1] += (pos[o + 1] - prev[o + 1]) * 0.3
      }
    }

    let L = 0
    for (let i = 0; i < NP - 1; i++) {
      const a = i * 3
      const b = a + 3
      L += Math.hypot(pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2])
    }
    s.len = L
    const rMean =
      clamp(Math.sqrt(s.vol / (Math.PI * Math.max(L, 2))), 0.55, s.state === 'recoil' ? 5 : 7.5) * this.P.thickness
    const held = s.state === 'attached'
    const neck = held ? clamp((s.stretch - 1.15) / 1.2, 0, 0.7) : 0
    const nk = neck * (1 - s.pinch) + s.pinch * 0.96
    const bead = held ? clamp((s.stretch - 1.5) / 0.8, 0, 1) : 0
    const beadFreq = L / (9 * Math.max(rMean, 0.6))
    const capGrow = s.state === 'recoil' ? Math.min(0.8, s.retract * 3) : 0
    for (let i = 0; i < NP; i++) {
      const sp = i / (NP - 1)
      let r = rMean * (s.pin === 'cursor' ? 0.6 : 1 + 0.55 * Math.exp(-sp / 0.08))
      if ((s.wrap && s.kind === 'reach') || s.kind === 'micro' || s.kind === 'probe') r *= 1 - 0.62 * ease(0.5, 1, sp)
      else r *= 1 + (0.5 + capGrow) * Math.exp(-(1 - sp) / 0.07)
      r *= 1 - nk * Math.exp(-(((sp - s.neckS) / 0.16) ** 2))
      r *= 1 + bead * 0.3 * Math.sin(sp * Math.PI * 2 * beadFreq + s.phase)
      s.rad[i] = Math.max(r, 0.35)
    }

    let moundT = 0
    let elongT = 0
    if (s.pin === 'anchor') {
      if (s.state === 'grow') {
        moundT = 7
        elongT = 0.9
      } else if (s.state === 'attached') {
        moundT = 6 + 6 * clamp(s.stretch - 1, 0, 1.4)
        elongT = 1.0 + 1.6 * clamp(s.stretch - 0.8, 0, 1.4)
      }
      if (s.kind === 'micro') {
        moundT *= 0.35
        elongT *= 0.6
      }
      if (s.kind === 'probe') {
        moundT *= 0.12
        elongT *= 0.4
      }
    }
    s.mound += (moundT * 0.55 * this.P.pull - s.mound) * (1 - Math.exp(-dt * (moundT > s.mound ? 10 : 5)))
    s.elong = (s.elong || 0) + (elongT - (s.elong || 0)) * (1 - Math.exp(-dt * 8))
    const dxm = pos[9] - pos[0]
    const dym = pos[10] - pos[1]
    const dm = Math.hypot(dxm, dym)
    if (dm > 1) {
      s.dirX = dxm / dm
      s.dirY = dym / dm
    } else if (s.dirX === undefined) {
      s.dirX = 0
      s.dirY = -1
    }

    if (s.state === 'recoil' && (s.rest * (NP - 1) < 12 || L < 5)) {
      s.dead = true
      if (s.pin === 'anchor' && s.kind !== 'micro') this.addRipple(R[0], R[1], 0.5)
    }
  }

  stepCrawler(c: Crawler, dt: number, g: Geometry) {
    c.t += dt
    if (c.state === 'fall') {
      c.vz -= this.P.gravity * 1.6 * dt
      c.x += c.vx * dt
      c.y += c.vy * dt
      c.z += c.vz * dt
      c.vx *= 0.985
      c.vy *= 0.985
      if (c.z <= c.r * 0.55) {
        c.z = c.r * 0.55
        c.state = 'crawl'
        c.sqV = -5
        c.sq = 0.55
      }
      return
    }
    const e = this.pillEdge(c.x, c.y, g)
    const pulse = Math.sin(c.t * 9) ** 2
    const speed = 110 + 230 * pulse
    const wob = Math.sin(c.t * 11 + c.phase) * 40
    c.x += (-e.nx * speed - e.ny * wob) * dt
    c.y += (-e.ny * speed + e.nx * wob) * dt
    spring(c as unknown as Record<string, number>, 'sq', 'sqV', 0.5 + 0.16 * pulse, 30, 0.5, dt)
    c.z = c.r * c.sq * 0.9
    if (e.d < -c.r) {
      c.dead = true
      this.addRipple(e.x + e.nx * c.r, e.y + e.ny * c.r, 1.0)
    }
  }

  step(dt: number) {
    if (!this.reduced) this.time += dt
    spring(this.btn as unknown as Record<string, number>, 'intro', 'introV', 1, 9, 0.85, dt)
    spring(this.btn as unknown as Record<string, number>, 'press', 'pressV', this.btn.pressTarget, 30, 0.75, dt)
    this.labelAmt += (this.labelTarget - this.labelAmt) * (1 - Math.exp(-dt * (this.time > 0.6 ? 4 : 0)))
    const g = this.geo()

    const present = this.cur.present && this.btn.intro > 0.6
    const e = this.pillEdge(this.cur.x, this.cur.y, g)
    const inside = present && e.d < -4
    const aware = present && !inside ? ease(this.P.awareness, 18, e.d) : 0
    this.awareNow = aware

    spring(this.pull, 'amt', 'v', 0, 14, 1.0, dt)
    const pk = 1 - Math.exp(-dt * 10)
    this.pull.x += (e.x - e.nx * 6 - this.pull.x) * pk
    this.pull.y += (e.y - e.ny * 6 - this.pull.y) * pk
    spring(this.peak, 'amt', 'v', 0, 12, 1.0, dt)
    spring(this.btn as unknown as Record<string, number>, 'lift', 'liftV', inside ? 1 : 0, 11, 0.95, dt)
    this.CURZ = g.top + this.btn.lift * LIFT_H + 11
    const fk = 1 - Math.exp(-dt * 14)
    this.peak.x += (this.cur.x - this.peak.x) * (this.peak.amt < 0.02 ? 1 : fk)
    this.peak.y += (this.cur.y - this.peak.y) * (this.peak.amt < 0.02 ? 1 : fk)

    if (!this.reduced) {
      const active = this.strands.filter(
        (s) => s.kind === 'reach' && (s.state === 'grow' || s.state === 'attached'),
      ).length
      if (!present) this.releaseAll(false)
      else if (inside) this.releaseAll(true)
      else {
        const want =
          e.d < this.P.reach
            ? Math.min(
                this.P.maxStrands,
                Math.round(
                  Math.min(2, this.P.maxStrands) + Math.max(0, this.P.maxStrands - 2) * ease(this.P.reach, this.P.reach * 0.4, e.d),
                ),
              )
            : 0
        if (active < want && this.time - this.lastSpawn > rand(0.03, 0.06) && this.time - this.lastSnap > 0.15) {
          this.spawnReach(g)
          this.lastSpawn = this.time
        }
        const micro = this.strands.filter((s) => s.kind === 'micro' && s.state !== 'recoil').length
        if (micro < Math.round(9 * ease(0.1, 0.8, aware)) && this.time - this.lastMicro > rand(0.03, 0.07)) {
          this.spawnMicro(g)
          this.lastMicro = this.time
        }
      }
      if (!inside && aware < 0.02 && this.time > this.nextProbe && this.btn.intro > 0.95) {
        if (this.strands.every((s) => s.kind === 'probe' || s.state === 'recoil')) this.spawnProbe(g)
        this.nextProbe = this.time + rand(1.8, 2.3)
      }
    }

    for (let i = 0; i < this.strands.length; i++) this.stepStrand(this.strands[i], dt, g)
    for (let i = this.strands.length - 1; i >= 0; i--) if (this.strands[i].dead) this.strands.splice(i, 1)

    const hand = this.hand
    const near = present && (inside || e.d < HAND_RADIUS)
    const wrapped = this.strands.some((s) => s.wrap)
    const engage = !this.reduced && hand.ready && near && (e.d < this.P.reach + 40 || inside || wrapped)
    spring(hand as unknown as Record<string, number>, 's', 'v', HAND_BIG, 16, 0.9, dt)
    spring(hand as unknown as Record<string, number>, 'coat', 'coatV', inside ? 160 : present ? clamp(45 - e.d, -60, 160) : -60, 9, 0.9, dt)
    const thrT = inside ? 0.57 : 0.8 - 0.2 * clamp(1 - e.d / 60, 0, 1)
    hand.thr += (thrT - hand.thr) * (1 - Math.exp(-dt * 4))
    hand.on = hand.ready && this.cur.mouse && near
    const touching =
      inside ||
      this.strands.some(
        (s) => s.kind === 'reach' && (s.state === 'attached' || (s.state === 'grow' && s.u > 0.5)),
      )
    spring(hand as unknown as Record<string, number>, 'm', 'mV', (engage && touching) || (hand.on && inside) ? 1 : 0, 32, 1.0, dt)
    hand.m = clamp(hand.m, 0, 1)

    let tx = 0
    let ty = 0
    for (const s of this.strands) {
      if (s.kind !== 'reach' || s.state !== 'attached' || !s.wrap) continue
      const a = (NP - 1) * 3
      const b = (NP - 4) * 3
      const dx = s.pos[b] - s.pos[a]
      const dy = s.pos[b + 1] - s.pos[a + 1]
      const dl = Math.hypot(dx, dy) || 1
      const tension = clamp(s.stretch - 0.7, 0, 1.2) * s.wrap.prog
      tx += (dx / dl) * tension
      ty += (dy / dl) * tension
    }
    const tm = Math.hypot(tx, ty)
    const grip = hand.on ? Math.min(1, tm / 1.5) * this.P.grip : 0
    const ux = tm > 1e-4 ? tx / tm : 0
    const uy = tm > 1e-4 ? ty / tm : 0
    spring(hand as unknown as Record<string, number>, 'ox', 'oxV', ux * PULL_MAX * grip, 16, 0.62, dt)
    spring(hand as unknown as Record<string, number>, 'oy', 'oyV', uy * PULL_MAX * grip, 16, 0.62, dt)
    let dA = Math.atan2(uy, ux) - WRIST_ANG
    dA = Math.atan2(Math.sin(dA), Math.cos(dA))
    const pullTilt = tm > 1e-4 ? clamp(dA * 0.35, -TILT_MAX, TILT_MAX) * grip : 0
    spring(
      hand as unknown as Record<string, number>,
      'ang',
      'angV',
      clamp(this.cur.vx * 0.00022, -0.32, 0.32) + pullTilt,
      12,
      0.85,
      dt,
    )

    for (const c of this.crawlers) this.stepCrawler(c, dt, g)
    for (let i = this.crawlers.length - 1; i >= 0; i--) if (this.crawlers[i].dead) this.crawlers.splice(i, 1)
    for (const r of this.ripples) r.age += dt
    while (this.ripples.length && this.ripples[0].age > 1.6) this.ripples.shift()

    this.cur.vx *= Math.exp(-dt * 8)
    this.cur.vy *= Math.exp(-dt * 8)
  }

  /** Release momentum held by the goo; used by pointer press/release and keyboard. */
  press(on: boolean, x?: number, y?: number) {
    this.btn.pressTarget = on ? 1 : 0
    if (!on) {
      const g = this.geo()
      this.addRipple(x ?? g.cx, y ?? g.cy, 1.6)
      for (const s of this.strands) if (s.state === 'attached') s.rest *= 0.82
    }
  }

  isInside(x: number, y: number) {
    return this.pillEdge(x, y, this.geo()).d < 0
  }

  get debugUniforms() {
    return {
      bevel: BEVEL,
      peakH: PEAK_H,
      peakPull: this.P.pull,
      maxB: MAXB,
      maxBr: MAXBR,
      maxR: MAXR,
      wp: WP,
      sub: SUB,
    }
  }
}
