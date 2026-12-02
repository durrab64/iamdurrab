/**
 * Pass 2 of the original Venom button: studio shading, heightfield soft
 * shadows, AO, thin-film sheen, silver label, hand decal, and tone mapping.
 *
 * The lighting model and all simulation-driven terms are unchanged. Colors are
 * remapped from the original warm white studio to Obsidian / Symbiote: deep
 * plum walls, violet key light, icy rim lights, silver speculars, and a
 * transparent violet pool instead of the white floor.
 */

export function createShadeShader(floatBuf: boolean) {
  return `#version 300 es
precision highp float;
${floatBuf ? '' : '#define ENC8 1'}
uniform sampler2D uG;
uniform sampler2D uLabel;
uniform vec2 uRes;
uniform float uDpr;
uniform float uTime;
uniform vec4 uLabelBox;
uniform float uLabelAmt;
uniform float uLabelLod;
uniform float uIri;
uniform float uZMax;
uniform float uLift;
uniform vec4 uBtnP;   // button centre and half size, for the face's planar reflection
uniform vec2 uWin;    // window reflection centre x and half width, in button half-widths
uniform vec2 uBtnH;   // button top height and current lift, px (for its floor shadow)
uniform sampler2D uHandCol;
uniform sampler2D uArrowCol;
uniform float uMorph;
uniform vec4 uHand;
uniform vec4 uHand2;
out vec4 outC;

vec3 KEY;

vec4 dec(vec4 g) {
#ifdef ENC8
  if (g.a < 0.1) return vec4(g.r * 4.0, 0.0, 0.0, 0.0);
  return vec4(g.rg * 2.0 - 1.0, g.b * 128.0, g.a * 4.0);
#else
  return g;
#endif
}
float decH(vec4 g) {
#ifdef ENC8
  return g.b * 128.0;
#else
  return g.b;
#endif
}
vec2 uvOf(vec2 p) { return vec2(p.x * uDpr / uRes.x, 1.0 - p.y * uDpr / uRes.y); }
vec4 gAt(ivec2 c) { return dec(texelFetch(uG, clamp(c, ivec2(0), ivec2(uRes) - 1), 0)); }
float hAt(vec2 p, float lod) { return decH(textureLod(uG, uvOf(p), lod)); }
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }

float softShadow(vec2 p, float h0) {
  vec2 L2 = normalize(KEY.xy);
  float tanE = KEY.z / length(KEY.xy);
  float res = 1.0, s = 1.0;
  for (int i = 0; i < 28; i++) {
    float zr = h0 + s * tanE;
    if (zr > uZMax) break;
    float hgt = hAt(p + L2 * s, log2(1.0 + s * 0.08 * uDpr));
    res = min(res, (1.5 - 0.7 * uLift) * (zr - hgt) / s);
    if (res < -0.2) break;
    s += 0.8 + s * 0.14;
  }
  res = clamp(res, 0.0, 1.0);
  return res * res * (3.0 - 2.0 * res);
}
float occlusion(vec2 p, float h) {
  vec2 uv = uvOf(p);
  float o = 0.0;
  o += 0.50 * clamp((decH(textureLod(uG, uv, log2(6.0 * uDpr))) - h) / 9.0, 0.0, 1.0);
  o += 0.32 * clamp((decH(textureLod(uG, uv, log2(20.0 * uDpr))) - h) / 26.0, 0.0, 1.0);
  o += 0.26 * clamp((decH(textureLod(uG, uv, log2(60.0 * uDpr))) - h) / 60.0, 0.0, 1.0);
  return clamp(1.0 - o, 0.0, 1.0);
}
bool isNear(vec2 p) {
  float l = log2(96.0 * uDpr);
  float m = max(max(hAt(p + vec2(48.0, 48.0), l), hAt(p + vec2(-48.0, 48.0), l)),
                max(hAt(p + vec2(48.0, -48.0), l), hAt(p + vec2(-48.0, -48.0), l)));
  return max(m, hAt(p, l)) > 0.02;
}

float softbox(vec3 R, vec3 c, vec2 size, float edge) {
  float cd = dot(R, c);
  if (cd <= 0.0) return 0.0;
  vec3 t1 = normalize(cross(c, vec3(0.0, 0.0, 1.0)));
  vec3 t2 = cross(t1, c);
  vec2 q = abs(vec2(dot(R, t1), dot(R, t2)) / cd) / size;
  return (1.0 - smoothstep(edge, 1.0, q.x)) * (1.0 - smoothstep(edge, 1.0, q.y)) * (0.85 + 0.15 * (1.0 - q.y));
}
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y);
}

// Obsidian chamber: a deep plum wall, a violet-to-ice window, and a dim lamp.
// The geometry of the original studio reflection is preserved.
vec3 room(vec3 R) {
  vec3 c = normalize(vec3(-0.34, -0.42, 0.84));
  float cd = dot(R, c);
  if (cd <= 0.2) return vec3(0.0);
  vec3 t1 = normalize(cross(c, vec3(0.0, 0.0, 1.0)));
  vec3 t2 = cross(t1, c);
  vec2 w = vec2(dot(R, t1), dot(R, t2)) / cd / vec2(0.34, 0.28);
  float wallMask = 1.0 - smoothstep(1.3, 2.3, length(w * vec2(0.8, 1.0)));
  vec3 col = vec3(0.075, 0.025, 0.16) * 0.75 * wallMask;
  float shelf = smoothstep(-2.3, -2.2, w.y) * (1.0 - smoothstep(-1.35, -1.25, w.y));
  col = mix(col, vec3(0.035, 0.012, 0.075) * 0.85, shelf * wallMask);
  vec2 lp = w - vec2(1.75, -0.55);
  col += vec3(0.52, 0.2, 1.0) * 4.6 * exp(-dot(lp, lp) / 0.05);
  vec2 aw = abs(w);
  float glass = (1.0 - smoothstep(0.94, 1.0, aw.x)) * (1.0 - smoothstep(0.94, 1.0, aw.y));
  if (glass > 0.0) {
    float v = w.y * 0.5 + 0.5;
    vec3 sky = mix(vec3(0.4, 0.16, 0.82), vec3(0.14, 0.38, 0.92), smoothstep(0.2, 1.0, v)) * 5.2;
    float line = 0.3 + 0.16 * vn(vec2(w.x * 4.0, 3.1)) + 0.07 * vn(vec2(w.x * 11.0, 7.3));
    float tree = 1.0 - smoothstep(line - 0.03, line + 0.03, v);
    vec3 deep = mix(vec3(0.035, 0.012, 0.08), vec3(0.15, 0.045, 0.3), vn(w * 9.0)) * 2.0;
    vec3 view = mix(sky, deep, tree);
    float mull = max(1.0 - smoothstep(0.025, 0.05, aw.x), 1.0 - smoothstep(0.025, 0.05, abs(w.y - 0.1)));
    view = mix(view, vec3(0.62, 0.56, 0.82) * 0.32, mull);
    col = mix(col, view, glass);
  }
  return col;
}

// Obsidian product studio: violet and icy strip lights describe the form;
// everything else stays jet black.
vec3 env(vec3 R) {
  vec2 rd = normalize(R.xy + vec2(1e-5));
  float keySide = 0.5 + 0.5 * dot(rd, normalize(KEY.xy));
  if (R.z < 0.0) return mix(vec3(0.055, 0.025, 0.1) * keySide, vec3(0.0015), smoothstep(0.0, -0.22, R.z));
  vec3 c = vec3(0.0015);
  c += room(R);
  c += vec3(0.55, 0.32, 1.0) * 7.0 * softbox(R, normalize(vec3(-0.96, 0.08, 0.2)), vec2(0.75, 0.035), 0.7);
  c += vec3(0.3, 0.66, 1.0) * 5.2 * softbox(R, normalize(vec3(0.95, -0.12, 0.24)), vec2(0.75, 0.035), 0.7);
  c += vec3(0.85, 0.82, 1.0) * 5.0 * softbox(R, normalize(vec3(0.45, 0.55, 0.75)), vec2(0.07, 0.07), 0.5);
  c += vec3(0.16, 0.07, 0.3) * softbox(R, normalize(vec3(0.12, 0.25, 1.0)), vec2(0.8, 0.55), 0.2);
  float wall = 1.0 - smoothstep(0.0, 0.1, R.z);
  c += vec3(0.16, 0.06, 0.34) * wall * wall * keySide * keySide * keySide;
  return c;
}

// The label is a flat layer of polished silver, shaded independently so the
// letters cannot warp; only their stamped edges catch the light.
vec3 shadeLabel(vec2 lu, float sh, float ao) {
  vec2 tx = vec2(2.5 / 1024.0, 2.5 / 256.0);
  float mx = textureLod(uLabel, lu + vec2(tx.x, 0.0), uLabelLod).a - textureLod(uLabel, lu - vec2(tx.x, 0.0), uLabelLod).a;
  float my = textureLod(uLabel, lu + vec2(0.0, tx.y), uLabelLod).a - textureLod(uLabel, lu - vec2(0.0, tx.y), uLabelLod).a;
  vec3 N = normalize(vec3(-mx * 1.1, -my * 1.1, 1.0));
  vec3 R = reflect(vec3(0.0, 0.0, -1.0), N);
  vec3 silver = vec3(0.9, 0.91, 0.94);
  float t = clamp((lu.y - 0.32) / 0.36, 0.0, 1.0);
  float grad = t < 0.48 ? mix(1.12, 0.74, smoothstep(0.0, 0.48, t))
                        : mix(0.6, 0.95, smoothstep(0.5, 1.0, t));
  vec3 col = silver * grad * (0.82 + 0.18 * sh);
  col += env(R) * silver * 0.3;
  float edge = clamp(length(vec2(mx, my)) * 1.6, 0.0, 1.0);
  float facing = dot(normalize(vec2(mx, my) + 1e-5), normalize(KEY.xy));
  col *= 1.0 - 0.25 * edge * smoothstep(0.0, 0.8, -facing);
  col += vec3(1.0) * 0.55 * edge * smoothstep(0.1, 0.9, facing);
  vec3 Hh = normalize(KEY + vec3(0.0, 0.0, 1.0));
  float NdH = max(dot(N, Hh), 0.0), a2 = 0.01;
  col += vec3(1.0) * a2 / (3.14159 * pow(NdH * NdH * (a2 - 1.0) + 1.0, 2.0)) * 0.05 * sh;
  return col * mix(0.85, 1.0, ao);
}

// Soft violet/ice reflection in the button face. The original out-of-focus
// window becomes a blurred violet-to-ice panel, with the sash shadow intact.
vec3 faceWindow(vec2 b) {
  vec2 w = vec2((b.x - uWin.x + b.y * 0.08) / uWin.y, (b.y + 0.3) / 1.15);
  float fade = 1.0 - smoothstep(0.2, 1.05, length(w * vec2(0.85, 0.8)));
  if (fade <= 0.0) return vec3(0.0);
  float v = 0.5 - 0.5 * w.y;
  vec3 sky = mix(vec3(0.55, 0.26, 0.95), vec3(0.2, 0.5, 1.0), smoothstep(0.2, 1.0, v));
  float line = 0.36 + 0.1 * vn(vec2(w.x * 1.6, 2.0));
  float tree = 1.0 - smoothstep(line - 0.2, line + 0.2, v);
  vec3 view = mix(sky, vec3(0.05, 0.018, 0.12) * 0.8, tree * 0.85);
  float sash = 1.0 - smoothstep(0.04, 0.26, abs(w.y + 0.1));
  float stile = 1.0 - smoothstep(0.05, 0.3, abs(w.x));
  view *= 1.0 - 0.5 * max(sash, stile * 0.6);
  return view * 0.24 * fade;
}

vec3 shadeGoo(vec2 p, vec4 g) {
  vec3 N = vec3(g.xy, sqrt(max(1e-4, 1.0 - dot(g.xy, g.xy))));
  float strandness = clamp(g.w - 1.0, 0.0, 1.0);
  vec3 V = vec3(0.0, 0.0, 1.0);
  float NdV = clamp(N.z, 0.03, 1.0);
  vec3 R = reflect(-V, N);
  float F = 0.04 + 0.96 * pow(1.0 - NdV, 5.0);
  float sh = softShadow(p, g.z + 0.6);
  float ao = occlusion(p, g.z);

  // reflection dispersion: thin violet/ice colour fringes on the rim
  vec3 dN = vec3(N.xy, 0.0) * 0.07 + vec3(0.012, 0.008, 0.0);
  vec3 spec = vec3(env(normalize(R + dN)).r, env(R).g, env(normalize(R - dN)).b) * F * mix(0.5, 1.0, min(sh, ao));
  float fr = pow(1.0 - NdV, 2.0);
  vec3 film = mix(vec3(0.55, 0.66, 1.15), vec3(0.86, 0.56, 1.2), 0.5 + 0.5 * sin((1.0 - NdV) * 9.0));
  spec *= mix(vec3(1.0), film, uIri * fr);

  vec3 Hh = normalize(KEY + V);
  float NdH = max(dot(N, Hh), 0.0), a2 = 0.0025;
  float D = a2 / (3.14159 * pow(NdH * NdH * (a2 - 1.0) + 1.0, 2.0));
  spec += vec3(0.86, 0.92, 1.0) * D * F * 0.55 * sh;

  // the face is glossier than the original matte rubber, but tendrils keep
  // the full chrome response
  float matte = (1.0 - strandness) * 0.62;
  float ar2 = 0.16;
  float Dr = ar2 / (3.14159 * pow(NdH * NdH * (ar2 - 1.0) + 1.0, 2.0));
  vec3 cRoom = normalize(vec3(-0.34, -0.42, 0.84));
  vec3 rough = vec3(1.0) * Dr * F * 0.06 * sh
             + vec3(0.86, 0.82, 1.0) * pow(max(dot(R, cRoom), 0.0), 10.0) * F * 0.9;
  spec = mix(spec, rough, matte);

  vec3 diff = vec3(0.0007) * (1.8 * max(dot(N, KEY), 0.0) * sh + 0.9 * ao);
  vec3 col = diff + spec;

  // On the obsidian stage the original jet-black gel would lose its silhouette.
  // A trace of violet body light plus an icy grazing rim keeps tendrils legible
  // without changing their gloss or turning them into neon. The light fades out
  // around the drawn cursor so the goo that coats the white icon stays black,
  // exactly as it does in the original studio scene.
  float handMask = 1.0;
  if (uHand.w > 0.5) {
    vec2 hc = uHand.xy + mat2(uHand2.x, uHand2.y, -uHand2.y, uHand2.x) * (vec2(4.0, 9.0) * uHand.z);
    handMask = smoothstep(18.0, 46.0, length(p - hc));
  }
  float strandLight = smoothstep(0.55, 1.0, strandness) * handMask;
  float sRim = pow(1.0 - NdV, 2.2);
  col += vec3(0.075, 0.034, 0.17) * strandLight * (0.55 + 0.45 * sRim) * mix(0.5, 1.0, sh);
  col += vec3(0.22, 0.42, 0.75) * strandLight * sRim * 0.22 * mix(0.4, 1.0, sh);

  // violet energy under the surface, strongest in the body's core
  float core = exp(-length((p - uBtnP.xy) / max(uBtnP.zw, vec2(1.0))) * 1.5);
  float flow = 0.5 + 0.5 * sin(p.x * 0.032 + p.y * 0.021 - uTime * 1.15 + vn(p * 0.014) * 4.0);
  col += vec3(0.16, 0.04, 0.42) * core * flow * mix(0.4, 0.12, handMask) * (0.4 + 0.6 * (1.0 - strandness));
  col += vec3(0.06, 0.022, 0.14) * pow(1.0 - clamp(N.z, 0.0, 1.0), 2.0) * (0.5 + 0.5 * ao);

  // planar reflection of the violet/ice panel on the face
  vec2 bq = (p - uBtnP.xy) / uBtnP.zw + N.xy * 1.6;
  vec2 dsp = normalize(bq - vec2(uWin.x, -0.3) + 1e-4) * 0.02;
  vec3 win = vec3(faceWindow(bq + dsp).r, faceWindow(bq).g, faceWindow(bq - dsp).b);
  col += win * matte * mix(0.6, 1.0, ao);

  // rim light: icy on the window side, violet from below, silver travelling glint
  float bevel = 1.0 - smoothstep(0.3, 0.86, N.z);
  vec2 nd = normalize(N.xy + 1e-5);
  float rimL = pow(max(dot(nd, vec2(-0.6, -0.8)), 0.0), 2.0);
  float rimR = pow(max(dot(nd, vec2(0.8, 0.6)), 0.0), 3.0) * 0.55;
  vec2 cq = (p - uBtnP.xy) / uBtnP.zw;
  float glint = pow(0.5 + 0.5 * cos(atan(cq.y, cq.x) - uTime * 0.9), 28.0);
  vec3 rimC = vec3(0.4, 0.7, 1.0) * rimL + vec3(0.72, 0.4, 1.0) * rimR + vec3(1.0) * glint * 1.4;
  col += rimC * bevel * 0.5 * (1.0 - strandness) * mix(0.7, 1.0, sh);

  if (uLabelAmt > 0.0) {
    vec2 lu = (p - uLabelBox.xy) / (2.0 * uLabelBox.zw) + 0.5;
    if (lu.x > 0.0 && lu.y > 0.0 && lu.x < 1.0 && lu.y < 1.0) {
      float m = textureLod(uLabel, lu, uLabelLod).a * (1.0 - smoothstep(0.15, 0.5, strandness)) * uLabelAmt;
      if (m > 0.002) col = mix(col, shadeLabel(lu, sh, ao), m);
    }
  }
  return col;
}

// The hand/arrow icon: its own white fill + black outline, lit like a glossy
// vinyl decal.
vec3 shadeHand(vec2 p, vec4 g) {
  vec3 N = vec3(g.xy, sqrt(max(1e-4, 1.0 - dot(g.xy, g.xy))));
  vec2 d = p - uHand.xy;
  vec2 r = vec2(uHand2.x * d.x + uHand2.y * d.y, -uHand2.y * d.x + uHand2.x * d.y) / uHand.z;
  vec4 tc = mix(textureLod(uArrowCol, clamp((r + vec2(6.1, 0.9)) / 24.0, 0.0, 1.0), 0.0),
                textureLod(uHandCol, clamp((r + vec2(8.0, 3.0)) / 24.0, 0.0, 1.0), 0.0), uMorph);
  vec3 alb = pow(mix(vec3(0.0), tc.rgb, smoothstep(0.2, 0.8, tc.a)), vec3(2.2)) * 0.86 + 0.012;
  float sh = softShadow(p, g.z + 0.6);
  float ao = occlusion(p, g.z);
  vec3 R = reflect(vec3(0.0, 0.0, -1.0), N);
  float F = 0.04 + 0.96 * pow(1.0 - clamp(N.z, 0.03, 1.0), 5.0);
  vec3 Hh = normalize(KEY + vec3(0.0, 0.0, 1.0));
  float NdH = max(dot(N, Hh), 0.0), a2 = 0.004;
  float D = a2 / (3.14159 * pow(NdH * NdH * (a2 - 1.0) + 1.0, 2.0));
  return alb * (1.2 * max(dot(N, KEY), 0.0) * sh + 0.9 * ao) + env(R) * F * 1.15 * mix(0.6, 1.0, sh) + vec3(0.95) * D * F * 0.5 * sh;
}
vec3 shadeAny(vec2 p, vec4 g) { return g.w > 2.5 ? shadeHand(p, g) : shadeGoo(p, g); }

float sdPill(vec2 q, vec2 b) { return length(vec2(max(abs(q.x) - (b.x - b.y), 0.0), q.y)) - b.y; }
// Grounding: a tight contact crease, a soft cast shadow, and a wide ambient
// spread, now rendered as a transparent violet pool.
float buttonShadow(vec2 p) {
  vec2 q = p - uBtnP.xy;
  float d0 = max(sdPill(q, uBtnP.zw), 0.0);
  float lift = uBtnH.y, h = uBtnH.x + lift;
  vec2 off = -normalize(KEY.xy) * (h * 0.38 + lift * 0.45);
  float d1 = max(sdPill(q - off, uBtnP.zw - vec2(1.0)), 0.0);
  float grounded = 1.0 - smoothstep(0.0, 12.0, lift);
  float contact = exp(-d0 / (2.2 + lift * 0.4)) * 0.62 * grounded;
  float occl = exp(-d0 / 7.0) * 0.3 * mix(0.45, 1.0, grounded);
  float dropSh = exp(-d1 / (8.0 + h * 0.25 + lift * 0.6)) * (0.34 - 0.08 * (1.0 - grounded));
  float ambient = exp(-d0 / 34.0) * 0.12;
  float lit = (1.0 - contact) * (1.0 - occl) * (1.0 - dropSh) * (1.0 - ambient);
  return clamp(1.0 - lit, 0.0, 0.88);
}

vec3 floorShade(vec2 p) {
  float sh = 1.0, ao = 1.0;
  if (isNear(p)) { sh = softShadow(p, 0.0); ao = mix(occlusion(p, 0.0), 1.0, 0.55 * uLift); }
  vec2 q = p - uBtnP.xy;
  float pool = exp(-max(sdPill(q, uBtnP.zw), 0.0) / 26.0);
  vec3 col = vec3(0.05, 0.015, 0.12) * pool * 0.8;
  col += vec3(0.28, 0.08, 0.6) * pool * 0.35;
  col *= mix(0.35, 1.0, sh) * mix(0.55, 1.0, ao);
  return col;
}

vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }

void main() {
  KEY = normalize(vec3(-0.45, -0.56, 0.74));
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr;
  vec4 g = gAt(c);
  vec3 col;
  float alpha = 1.0;
  if (g.w < 0.5) {
    col = floorShade(p);
    float shadow = buttonShadow(p);
    float pool = exp(-max(sdPill(p - uBtnP.xy, uBtnP.zw), 0.0) / 30.0);
    vec2 vp = (p - uBtnP.xy) / max(uRes / uDpr, vec2(1.0));
    float vig = 1.0 - smoothstep(0.35, 0.95, length(vp * 1.5));
    alpha = clamp(shadow * 0.55 + pool * 0.4, 0.0, 0.9) * vig;
    // analytic edge coverage from the closest approach of the ray
    float cov = clamp(0.5 - g.x * uDpr, 0.0, 1.0);
    if (cov > 0.0) {
      vec4 n0 = gAt(c + ivec2(1, 0)), n1 = gAt(c - ivec2(1, 0)), n2 = gAt(c + ivec2(0, 1)), n3 = gAt(c - ivec2(0, 1));
      vec4 gn = n0.w > 0.5 ? n0 : n1.w > 0.5 ? n1 : n2.w > 0.5 ? n2 : n3.w > 0.5 ? n3 : vec4(0.0);
      col = mix(col, gn.w > 0.5 ? shadeAny(p, gn) : vec3(0.012), cov);
      alpha = mix(alpha, 1.0, cov);
    }
  } else {
    col = shadeAny(p, g);
  }
  col = pow(aces(col * 0.95), vec3(1.0 / 2.2));
  col += (hash12(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 255.0;
  outC = vec4(col * alpha, alpha);
}`;
}
