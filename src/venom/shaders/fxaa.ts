/**
 * Pass 3 of the original Venom button: FXAA.
 *
 * The original shader is unchanged except that alpha is carried through the
 * filter and the colour is premultiplied for compositing over the dark site
 * instead of an opaque white studio. The luma test still ignores alpha.
 */
export const FXAA_SHADER = `#version 300 es
precision highp float;
uniform sampler2D uC;
uniform vec2 uRes;
out vec4 outC;
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
void main() {
  vec2 px = 1.0 / uRes, uv = gl_FragCoord.xy * px;
  vec4 cM = texture(uC, uv);
  vec4 cNW = texture(uC, uv + vec2(-1.0, -1.0) * px), cNE = texture(uC, uv + vec2(1.0, -1.0) * px);
  vec4 cSW = texture(uC, uv + vec2(-1.0, 1.0) * px), cSE = texture(uC, uv + vec2(1.0, 1.0) * px);
  float lNW = luma(cNW.rgb), lNE = luma(cNE.rgb), lSW = luma(cSW.rgb), lSE = luma(cSE.rgb);
  float lM = luma(cM.rgb);
  float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE))), lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
  if (lMax - lMin < max(0.03, lMax * 0.08)) { outC = cM; return; }
  vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
  float reduce = max((lNW + lNE + lSW + lSE) * 0.03125, 1.0 / 128.0);
  dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + reduce), -8.0, 8.0) * px;
  vec4 A = 0.5 * (texture(uC, uv - dir / 6.0) + texture(uC, uv + dir / 6.0));
  vec4 B = A * 0.5 + 0.25 * (texture(uC, uv - dir * 0.5) + texture(uC, uv + dir * 0.5));
  float lB = luma(B.rgb);
  outC = (lB < lMin || lB > lMax) ? A : B;
}`;
