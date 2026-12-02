/**
 * Pass 1 of the original Venom button: a top-down ray march of the 3D SDF
 * scene into a G-buffer (normal.xy, height, material).
 *
 * Ported from download.htm. The SDF layout, masks, ray march, and materials
 * are unchanged; only the compile-time buffer sizes are parameterized.
 */

const NP = 14
const MAXB = 5
const MAXR = 6
const MAXBR = 9
const WP = 18

export function createSceneShader(maxS: number, maxC: number, floatBuf: boolean) {
  return `#version 300 es
precision highp float;
precision highp int;
#define MAXS ${maxS}
#define NP ${NP}
#define MAXB ${MAXB}
#define MAXR ${MAXR}
#define MAXBR ${MAXBR}
#define MAXC ${maxC}
#define WP ${WP}
${floatBuf ? '' : '#define ENC8 1'}

uniform vec2 uRes;
uniform float uDpr;
uniform float uTime;
uniform int uNC;
uniform vec4 uCoil[MAXC * WP]; // goo coils wrapped around the hand (xyz + r)
uniform vec4 uCBox[MAXC];
uniform sampler2D uHandSDF;    // signed distance of the hand icon, in icon units (24-unit frame)
uniform sampler2D uArrowSDF;   // same for the arrow icon
uniform float uMorph;         // 0 = arrow, 1 = hand
uniform vec4 uHand;            // hotspot x, y, px per icon unit, visible
uniform vec4 uHand2;           // cos, sin of tilt, slab centre z, slab half thickness
uniform vec3 uCoat;            // engulf front (px of pill distance), softness, patch threshold
uniform vec2 uCoatOff;         // keeps the coat noise anchored to the source hotspot
uniform vec4 uBtn;     // cx, cy, half width, half height
uniform vec4 uBtnZ;    // top, sink, dome, flow amplitude
uniform vec4 uBtnZ2;   // lift off the floor, bevel radius
uniform vec4 uPull;    // x, y, amount, sigma
uniform vec4 uPeak;    // x, y, amount, sigma
uniform int uNS;
uniform vec4 uPts[MAXS * NP];  // xyz + radius
uniform vec4 uBox[MAXS];       // strand 2D bounds
uniform vec4 uAnc[MAXS];       // anchor x, y, mound, sigma
uniform vec4 uAncD[MAXS];      // pull direction xy, elongation
uniform int uNBr;
uniform vec4 uBr[MAXBR * 3];   // silk bridges: a, sag midpoint, b (xyz + r)
uniform int uNB;
uniform vec4 uBlob[MAXB];      // x, y, z, r
uniform float uBlobZ[MAXB];    // vertical squash
uniform vec4 uRip[MAXR];       // x, y, age, amp
uniform sampler2D uLabel;
uniform vec4 uLabelBox;
uniform float uEmboss;
uniform float uZTop;
uniform vec3 uK;               // smooth radii: strand-strand, strand-button, blob

out vec4 outG;

uint gMask[MAXS];
uint gCMask[MAXC];
bool gBlob[MAXB];
bool gBr[MAXBR];
bool gHand;
const vec2 HOT = vec2(8.0, 3.0);    // hotspot of the hand icon (index fingertip)
const vec2 HOT_A = vec2(6.1, 0.9);  // hotspot of the arrow icon (its tip)

vec2 iconQ(vec2 p, vec2 hot) {
  vec2 d = p - uHand.xy;
  return vec2(uHand2.x * d.x + uHand2.y * d.y, -uHand2.y * d.x + uHand2.x * d.y) / uHand.z + hot;
}
float iconSdf(sampler2D t, vec2 q) {
  vec2 qc = clamp(q, vec2(0.0), vec2(24.0));
  return textureLod(t, qc / 24.0, 0.0).r + length(q - qc);
}
// the cursor icon as a thin floating slab. Arrow and hand distance fields are blended, so the
// silhouette flows from one shape into the other while both hotspots stay pinned to the pointer
float hand2D(vec2 p) {
  float dh = uMorph > 0.001 ? iconSdf(uHandSDF, iconQ(p, HOT)) : 0.0;
  float da = uMorph < 0.999 ? iconSdf(uArrowSDF, iconQ(p, HOT_A)) : 0.0;
  return mix(da, dh, uMorph) * uHand.z;
}
float sdHand(float h2, float z, float th) {
  return length(vec2(max(h2 + th, 0.0), z - uHand2.z)) - th;
}

float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = hash12(i), b = hash12(i + vec2(1, 0)), c = hash12(i + vec2(0, 1)), d = hash12(i + vec2(1, 1));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 3; i++) { s += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= 0.5; }
  return s;
}
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }

// 2D pill distance + surface displacement (both depend only on xy, so a vertical ray computes them once)
vec2 button2D(vec2 p) {
  vec2 q = p - uBtn.xy;
  float d = length(vec2(max(abs(q.x) - (uBtn.z - uBtn.w), 0.0), q.y)) - uBtn.w;
  if (d > 110.0) return vec2(d, 0.0);
  float inner = clamp(-d / uBtn.w, 0.0, 1.0);
  float disp = uBtnZ.z * (1.0 - (1.0 - inner) * (1.0 - inner));
  // everything below only lifts the top surface: zero at the outline, so the pill never changes size;
  // the reaching happens through the strands that leave it
  float body = smoothstep(1.0, -14.0, d);
  float lift = 0.0;
  // living surface: a slow, broad swell only, so the pill keeps its shape and reads like poured glass
  float t = uTime;
  vec2 nq = q * 0.008;
  vec2 w = vec2(vnoise(nq + vec2(t * 0.07, -t * 0.05)), vnoise(nq * 1.3 + vec2(-t * 0.06, t * 0.04) + 4.7));
  lift += (vnoise(nq * 1.2 + 1.2 * w) - 0.5) * uBtnZ.w;
  vec2 dp = p - uPull.xy;
  lift += uPull.z * exp(-dot(dp, dp) / (2.0 * uPull.w * uPull.w));
  dp = p - uPeak.xy;
  float rr = dot(dp, dp) / (uPeak.w * uPeak.w);
  lift += uPeak.z / ((1.0 + rr) * (1.0 + rr));
  for (int i = 0; i < MAXS; i++) {
    if (i >= uNS) break;
    vec4 an = uAnc[i];
    if (an.z <= 0.0) continue;
    vec4 ad = uAncD[i];
    dp = p - an.xy;
    float al = dot(dp, ad.xy), ac = dp.x * ad.y - dp.y * ad.x;
    float sl = an.w * (1.0 + ad.z), a0 = an.w * ad.z * 0.7;
    lift += an.z * exp(-ac * ac / (2.0 * an.w * an.w) - (al - a0) * (al - a0) / (2.0 * sl * sl));
  }
  for (int i = 0; i < MAXR; i++) {
    vec4 r = uRip[i];
    if (r.w <= 0.0) continue;
    // melted-rubber settle: one soft swell that spreads and sinks, no rings
    float sg = 12.0 + r.z * 40.0, rd = length(p - r.xy);
    lift += r.w * 0.6 * exp(-rd * rd / (2.0 * sg * sg)) * exp(-r.z * 5.0);
  }
  disp += lift * body;
  if (uEmboss > 0.0) {
    vec2 lu = (p - uLabelBox.xy) / (2.0 * uLabelBox.zw) + 0.5;
    if (lu.x > 0.0 && lu.y > 0.0 && lu.x < 1.0 && lu.y < 1.0) disp += uEmboss * textureLod(uLabel, lu, 2.0).a;
  }
  return vec2(d, disp);
}

// a slab of goo with a tight bevel, so the gloss runs right up to a crisp border; uBtnZ2.x lifts it off the floor
float sdButton(vec2 bd, float z) {
  float hh = 0.5 * (uBtnZ.x + uBtnZ.y), zc = 0.5 * (uBtnZ.x - uBtnZ.y) + uBtnZ2.x;
  float re = min(uBtnZ2.y, hh);
  vec2 w = vec2(bd.x + re, abs(z - zc) - hh + re);
  return min(max(w.x, w.y), 0.0) + length(max(w, 0.0)) - re - bd.y;
}
float sdSeg(vec3 p, vec4 a, vec4 b) {
  vec3 pa = p - a.xyz, ba = b.xyz - a.xyz;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(a.w, b.w, h);
}
float sdEll(vec3 p, vec3 r) { float k0 = length(p / r); float k1 = length(p / (r * r)); return k0 * (k0 - 1.0) / max(k1, 1e-5); }

float map(vec3 p, vec2 bd, float h2, out float dB, out float dS, out float dH) {
  dB = sdButton(bd, p.z);
  float ds = 1e5;
  for (int s = 0; s < MAXS; s++) {
    if (s >= uNS) break;
    uint m = gMask[s];
    if (m == 0u) continue;
    float dd = 1e5;
    for (int j = 0; j < NP - 1; j++) {
      if ((m & (1u << uint(j))) == 0u) continue;
      dd = min(dd, sdSeg(p, uPts[s * NP + j], uPts[s * NP + j + 1]));
    }
    ds = smin(ds, dd, uK.x);
  }
  for (int b = 0; b < MAXBR; b++) {
    if (b >= uNBr) break;
    if (!gBr[b]) continue;
    vec4 a = uBr[b * 3], m = uBr[b * 3 + 1], c = uBr[b * 3 + 2];
    ds = smin(ds, min(sdSeg(p, a, m), sdSeg(p, m, c)), uK.x * 0.6);
  }
  for (int b = 0; b < MAXB; b++) {
    if (b >= uNB) break;
    if (!gBlob[b]) continue;
    vec4 bl = uBlob[b];
    ds = smin(ds, sdEll(p - bl.xyz, vec3(bl.w, bl.w, bl.w * uBlobZ[b])), uK.z);
  }
  for (int c = 0; c < MAXC; c++) {
    if (c >= uNC) break;
    uint m = gCMask[c];
    if (m == 0u) continue;
    for (int j = 0; j < WP - 1; j++) {
      if ((m & (1u << uint(j))) == 0u) continue;
      ds = smin(ds, sdSeg(p, uCoil[c * WP + j], uCoil[c * WP + j + 1]), 0.8);
    }
  }
  dH = 1e5;
  if (gHand) {
    dH = sdHand(h2, p.z, uHand2.w);
    // the closer the hand is to the body, the more the goo takes it over: a shell creeps across the
    // icon from whatever is nearest the button (uneven, living front), fully sealing it over the button
    if (uCoat.x > -uCoat.y) {
      // goo blends onto the icon in drifting patches; the threshold keeps most of the icon visible
      float n = 0.6 * vnoise((p.xy + uCoatOff) * 0.075 + vec2(uTime * 0.55, -uTime * 0.35)) + 0.4 * vnoise((p.xy + uCoatOff) * 0.16 - vec2(uTime * 0.8, uTime * 0.45));
      float coat = clamp((uCoat.x - bd.x) / uCoat.y, 0.0, 1.0) * smoothstep(uCoat.z, uCoat.z + 0.12, n);
      if (coat > 0.0) {
        float sh = 2.8 * coat - 0.9;
        ds = smin(ds, sdHand(h2 - sh, p.z, uHand2.w + sh), 2.5);
      }
    }
  }
  dS = ds;
  float dg = smin(dB, ds, uK.y);
  if (!gHand) return dg;
  return smin(dg, dH, 1.2);  // goo clings to the icon with a tiny meniscus
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr;

  // per-pixel candidate segments: a vertical ray never gets closer than the 2D distance
  for (int s = 0; s < MAXS; s++) {
    gMask[s] = 0u;
    if (s >= uNS) continue;
    vec4 bb = uBox[s];
    if (p.x < bb.x || p.y < bb.y || p.x > bb.z || p.y > bb.w) continue;
    uint m = 0u;
    for (int j = 0; j < NP - 1; j++) {
      vec4 a = uPts[s * NP + j], b = uPts[s * NP + j + 1];
      vec2 pa = p - a.xy, ba = b.xy - a.xy;
      float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
      if (length(pa - ba * h) - max(a.w, b.w) < uK.y + 2.0) m |= (1u << uint(j));
    }
    gMask[s] = m;
  }
  for (int b = 0; b < MAXB; b++) {
    gBlob[b] = false;
    if (b >= uNB) continue;
    gBlob[b] = length(p - uBlob[b].xy) - uBlob[b].w < uK.y + uK.z + 2.0;
  }
  for (int b = 0; b < MAXBR; b++) {
    gBr[b] = false;
    if (b >= uNBr) continue;
    vec2 lo = min(min(uBr[b * 3].xy, uBr[b * 3 + 1].xy), uBr[b * 3 + 2].xy) - uK.x - 3.0;
    vec2 hi = max(max(uBr[b * 3].xy, uBr[b * 3 + 1].xy), uBr[b * 3 + 2].xy) + uK.x + 3.0;
    gBr[b] = all(greaterThan(p, lo)) && all(lessThan(p, hi));
  }
  for (int c = 0; c < MAXC; c++) {
    gCMask[c] = 0u;
    if (c >= uNC) continue;
    vec4 bb = uCBox[c];
    if (p.x < bb.x || p.y < bb.y || p.x > bb.z || p.y > bb.w) continue;
    uint m = 0u;
    for (int j = 0; j < WP - 1; j++) {
      vec4 a = uCoil[c * WP + j], b = uCoil[c * WP + j + 1];
      vec2 pa = p - a.xy, ba = b.xy - a.xy;
      float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
      if (length(pa - ba * h) - max(a.w, b.w) < uK.y + 2.0) m |= (1u << uint(j));
    }
    gCMask[c] = m;
  }
  // icon centre (12,12) sits at offset (4,9) from the hotspot
  vec2 hc = uHand.xy + mat2(uHand2.x, uHand2.y, -uHand2.y, uHand2.x) * (vec2(4.0, 9.0) * uHand.z);
  gHand = uHand.w > 0.5 && length(p - hc) < 17.5 * uHand.z + 4.0;

  vec2 bd = button2D(p);
  float h2 = gHand ? hand2D(p) : 1e5;
  float z = uZTop, minD = 1e5, dB, dS, dH;
  bool hit = false;
  for (int i = 0; i < 64; i++) {
    float d = map(vec3(p, z), bd, h2, dB, dS, dH);
    minD = min(minD, d);
    if (d < 0.02) { hit = true; break; }
    z -= max(d * 0.8, 0.01);
    if (z < 0.0) break;
  }
  if (!hit) {
#ifdef ENC8
    outG = vec4(clamp(minD / 4.0, 0.0, 1.0), 0.0, 0.0, 0.0);
#else
    outG = vec4(minD, 0.0, 0.0, 0.0);
#endif
    return;
  }

  vec3 pos = vec3(p, z);
  const vec2 k = vec2(1.0, -1.0);
  const float e = 0.3;
  float t0, t1, t2;
  vec3 n = k.xyy * map(pos + k.xyy * e, button2D(pos.xy + k.xy * e), gHand ? hand2D(pos.xy + k.xy * e) : 1e5, t0, t1, t2)
         + k.yyx * map(pos + k.yyx * e, button2D(pos.xy + k.yy * e), gHand ? hand2D(pos.xy + k.yy * e) : 1e5, t0, t1, t2)
         + k.yxy * map(pos + k.yxy * e, button2D(pos.xy + k.yx * e), gHand ? hand2D(pos.xy + k.yx * e) : 1e5, t0, t1, t2)
         + k.xxx * map(pos + k.xxx * e, button2D(pos.xy + k.xx * e), gHand ? hand2D(pos.xy + k.xx * e) : 1e5, t0, t1, t2);
  n = normalize(n);
  // material: 0 floor, 1..2 goo (button → strand), 3 hand icon
  float mat = dH < min(dB, dS) - 0.05 ? 3.0 : 1.0 + smoothstep(-1.5, 1.5, dB - dS);
#ifdef ENC8
  outG = vec4(n.xy * 0.5 + 0.5, z / 128.0, mat * 0.25);
#else
  outG = vec4(n.xy, z, mat);
#endif
}`;
}
