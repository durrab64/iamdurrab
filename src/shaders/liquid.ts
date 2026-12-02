/**
 * Liquid-metal CTA surface.
 *
 * The pill is an SDF with a noise-displaced edge. A small set of smoothed
 * metaballs creates the tendrils; the interior is shaded with a slow flowing
 * height field and a restrained chrome highlight. The canvas is larger than
 * the button, so the tendrils can emerge beyond its silhouette.
 */
export const liquidFragmentShader = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform vec2 u_resolution;
uniform vec2 u_button;
uniform vec2 u_pointer;
uniform float u_time;
uniform float u_hover;
uniform float u_press;
uniform float u_reach;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);

  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float value = 0.0;
  float amplitude = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);

  for (int i = 0; i < 3; i++) {
    value += amplitude * vnoise(p);
    p = rot * p * 2.07 + vec2(7.1, 3.7);
    amplitude *= 0.5;
  }

  return value;
}

float fbm2(vec2 p) {
  float value = 0.0;
  float amplitude = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);

  for (int i = 0; i < 2; i++) {
    value += amplitude * vnoise(p);
    p = rot * p * 2.05 + vec2(7.1, 3.7);
    amplitude *= 0.5;
  }

  return value;
}

float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

void main() {
  vec2 p = (v_uv - 0.5) * u_resolution;
  vec2 halfSize = max(u_button * 0.5, vec2(8.0));
  float radius = min(halfSize.x, halfSize.y);

  float wobble = fbm(p * 0.05 + vec2(u_time * 0.16, -u_time * 0.09));
  float distanceField = sdRoundBox(p, halfSize - vec2(1.0), radius - 1.0);
  distanceField += (wobble - 0.5) * (1.0 + u_hover * 2.4);

  float tendrils = 1e5;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float angle = fi * 1.5708 + u_time * 0.16;
    vec2 center = vec2(cos(angle), sin(angle)) * halfSize * 0.94;
    float reach = (3.0 + 8.0 * (0.5 + 0.5 * sin(u_time * 0.65 + fi * 1.7))) * u_hover * u_reach;
    tendrils = smin(tendrils, length(p - center) - max(reach, 0.0), 3.0);
  }

  distanceField = smin(distanceField, tendrils, 3.0);

  float inside = 1.0 - smoothstep(-1.2, 0.6, distanceField);
  float rim = 1.0 - smoothstep(0.0, 2.0, abs(distanceField));

  vec2 pointer = u_pointer - u_resolution * 0.5;
  float pointerDistance = length(p - pointer);
  float ripple = sin(pointerDistance * 0.14 - u_time * 3.6)
    * exp(-pointerDistance * 0.03)
    * (0.2 + u_press * 0.8);

  float height = fbm2(p * 0.045 + vec2(u_time * 0.1, -u_time * 0.075));
  height += ripple * 0.1;

  vec3 normal = normalize(vec3(
    -dFdx(height) * 7.0,
    -dFdy(height) * 7.0,
    1.0
  ));

  vec3 light = normalize(vec3(-0.55, 0.7, 0.55));
  float diffuse = clamp(dot(normal, light), 0.0, 1.0);
  float specular = pow(
    clamp(dot(reflect(-light, normal), vec3(0.0, 0.0, 1.0)), 0.0, 1.0),
    13.0
  );
  float chrome = pow(
    clamp(dot(reflect(-light, normal), normalize(vec3(0.3, -0.2, 0.9))), 0.0, 1.0),
    26.0
  );
  float fresnel = pow(1.0 - clamp(normal.z, 0.0, 1.0), 2.0);

  vec3 obsidian = vec3(0.009, 0.007, 0.016);
  vec3 plum = vec3(0.09, 0.04, 0.15);
  vec3 violet = vec3(0.36, 0.13, 0.82);
  vec3 ice = vec3(0.4, 0.76, 1.0);
  vec3 silver = vec3(0.8, 0.79, 0.9);

  float core = 1.0 - smoothstep(0.0, 0.65, length(p / halfSize));
  float sheen = smoothstep(0.0, 1.0, 0.5 + 0.5 * sin(p.x * 0.07 + p.y * 0.045 + u_time * 0.7));

  vec3 color = obsidian;
  color += plum * (0.55 + height * 0.9);
  color += violet * smoothstep(0.42, 0.82, height) * 0.26;
  color += violet * core * 0.07;
  color += silver * sheen * inside * 0.045;
  color += violet * fresnel * 0.3;
  color += silver * specular * 0.42;
  color += ice * chrome * 0.38;
  color += ice * rim * 0.42;
  color += violet * rim * 0.28;
  color += violet * u_hover * 0.025;
  color += ice * u_press * 0.06;

  float topGloss = (1.0 - smoothstep(halfSize.y * 0.2, halfSize.y, p.y)) * 0.05;
  color += silver * topGloss * inside;
  color *= inside;

  float alpha = inside;
  fragColor = vec4(color * alpha, alpha);
}
`
