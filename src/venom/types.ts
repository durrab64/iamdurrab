/** Shared types and constants for the ported Venom button simulation. */

export const NP = 14
export const MAXB = 5
export const MAXR = 6
export const MAXBR = 9
export const WP = 18
export const SUB = 1 / 240
export const ITER = 3
export const PEAK_H = 15
export const LIFT_H = 14
export const BEVEL = 3
export const HAND_BIG = 2.3
export const PULL_MAX = 10
export const TILT_MAX = 0.36
export const WRIST_ANG = Math.atan2(15.5, 5.7)
export const LABEL_W = 1024
export const LABEL_H = 256
export const LABEL_PX = 120

export interface Params {
  reach: number
  awareness: number
  maxStrands: number
  snapStretch: number
  maxLen: number
  creep: number
  slither: number
  whip: number
  magnet: number
  grip: number
  thickness: number
  pull: number
  gravity: number
  sheen: number
}

export const DEFAULT_PARAMS: Params = {
  reach: 120,
  awareness: 220,
  maxStrands: 6,
  snapStretch: 1.6,
  maxLen: 160,
  creep: 0.25,
  slither: 1.0,
  whip: 1.0,
  magnet: 1.6,
  grip: 1.0,
  thickness: 1.0,
  pull: 1.0,
  gravity: 900,
  sheen: 0,
}

export interface Finger {
  a: [number, number]
  b: [number, number]
  hw: number
  turns: number
  t0: number
  t1: number
}

export const FINGERS: Finger[] = [
  { a: [8.45, 4.4], b: [9.6, 10.8], hw: 1.5, turns: 2.4, t0: 0.12, t1: 0.78 },
  { a: [12.45, 8.4], b: [12.6, 12.8], hw: 1.38, turns: 1.6, t0: 0.12, t1: 0.82 },
  { a: [13.7, 16.9], b: [13.7, 20.1], hw: 4.1, turns: 1.4, t0: 0.08, t1: 0.92 },
  { a: [16.0, 8.6], b: [16.1, 12.8], hw: 1.55, turns: 1.6, t0: 0.12, t1: 0.82 },
  { a: [4.6, 11.4], b: [7.4, 14.6], hw: 1.25, turns: 1.7, t0: 0.1, t1: 0.82 },
  { a: [19.3, 9.6], b: [19.6, 12.8], hw: 1.1, turns: 1.4, t0: 0.12, t1: 0.86 },
]

export interface Wrap {
  f: number
  prog: number
  th0: number | null
  dir: number
  ph: number
  slide: number
  r: number
}

export interface ProbeData {
  nx?: number
  ny?: number
  dist?: number
  z: number
  dir?: number
  delay?: number
  len?: number
  ph?: number
}

export type StrandKind = 'reach' | 'micro' | 'probe' | 'piece'
export type StrandState = 'grow' | 'attached' | 'recoil'

export interface Strand {
  kind: StrandKind
  state: StrandState
  pin: 'anchor' | 'cursor'
  lx: number
  ly: number
  pos: Float32Array
  prev: Float32Array
  rad: Float32Array
  u: number
  ud: number
  uKick: boolean
  rest: number
  vol: number
  stretch: number
  pinch: number
  len: number
  neckS: number
  side: number
  wig: number
  phase: number
  snapMul: number
  lenMul: number
  wrap: Wrap | null
  lat: number
  life: number
  ttl: number
  probe: ProbeData | null
  mound: number
  dead: boolean
  retract: number
  elong?: number
  dirX?: number
  dirY?: number
}

export interface Ripple {
  x: number
  y: number
  age: number
  amp: number
}

export interface Crawler {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  r: number
  sq: number
  sqV: number
  t: number
  phase: number
  state: 'fall' | 'crawl'
  dead: boolean
}

export interface ButtonState {
  cx: number
  cy: number
  hw: number
  hh: number
  lbw: number
  lbh: number
  top: number
  sink: number
  dome: number
  lift: number
  liftV: number
  press: number
  pressV: number
  pressTarget: number
  intro: number
  introV: number
}

export interface CursorState {
  x: number
  y: number
  vx: number
  vy: number
  lx: number
  ly: number
  present: boolean
  down: boolean
  mouse: boolean
  t: number
}

export interface HandState {
  m: number
  mV: number
  s: number
  v: number
  ang: number
  angV: number
  on: boolean
  ready: boolean
  coat: number
  coatV: number
  thr: number
  ox: number
  oy: number
  oxV: number
  oyV: number
}

export interface Geometry {
  cx: number
  cy: number
  hw: number
  hh: number
  top: number
}
