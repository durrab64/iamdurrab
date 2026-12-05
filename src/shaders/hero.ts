/**
 * Obsidian / Symbiote hero field.
 *
 * A domain-warped liquid mass anchored to the right of the identity card.
 * The surface is shaded as glossy obsidian: low ambient plum, violet energy
 * in the troughs, thin ridged filaments, and restrained silver/ice speculars.
 * The left side is deliberately kept dark so the identity copy keeps contrast.
 */
export const heroFragmentShader = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform vec2 u_resolution;
uniform float u_time;
uniform vec2 u_pointer;
uniform float u_hover;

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

  for (int i = 0; i < 4; i++) {
    value += amplitude * vnoise(p);
    p = rot * p * 2.03 + vec2(11.7, 5.3);
    amplitude *= 0.5;
  }

  return value;
}

void main() {
  vec2 uv = v_uv;
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  float t = u_time * 0.05;

  vec2 pointer = (u_pointer - 0.5) * vec2(aspect, 1.0);
  float pointerDistance = length(p - pointer);
  float influence = exp(-pointerDistance * 3.2) * u_hover;

  p += normalize(p - pointer + vec2(0.0001)) * influence * 0.055;

  vec2 q = vec2(
    fbm(p * 1.15 + vec2(0.0, t)),
    fbm(p * 1.15 + vec2(5.2, 1.3) - t * 0.8)
  );

  vec2 r = vec2(
    fbm(p * 1.55 + 1.8 * q + vec2(1.7, 9.2) + t * 0.9),
    fbm(p * 1.55 + 1.8 * q + vec2(8.3, 2.8) - t * 0.7)
  );

  float field = fbm(p * 1.3 + 1.9 * r);

  float filament = 1.0 - abs(2.0 * vnoise(p * 2.5 + 1.3 * q + vec2(t * 0.9, -t * 0.5)) - 1.0);
  filament = pow(filament, 8.0);

  float band = 0.5 + 0.5 * sin(field * 11.0 + t * 2.0 + q.x * 2.6);

  float height = field * 0.6 + band * 0.16 + filament * 0.3;
  height += influence * 0.06 * sin(pointerDistance * 9.0 - u_time * 1.3);

  vec3 normal = normalize(vec3(
    -dFdx(height) * 11.0,
    -dFdy(height) * 11.0,
    1.0
  ));

  vec3 light = normalize(vec3(-0.55, 0.7, 0.48));
  float diffuse = clamp(dot(normal, light), 0.0, 1.0);
  float specular = pow(
    clamp(dot(reflect(-light, normal), vec3(0.0, 0.0, 1.0)), 0.0, 1.0),
    18.0
  );
  float chrome = pow(
    clamp(dot(reflect(-light, normal), normalize(vec3(0.3, -0.22, 0.93))), 0.0, 1.0),
    42.0
  );
  float fresnel = pow(1.0 - clamp(normal.z, 0.0, 1.0), 2.6);

  // The mass lives right of the copy; the left third stays near-black.
  float mass = 1.0 - smoothstep(0.14, 0.64, length((p - vec2(0.27, 0.02)) * vec2(0.9, 1.0)));
  float exposure = mix(0.28, 1.0, mass) * mix(0.5, 1.0, smoothstep(-0.16, 0.34, p.x));

  vec3 obsidian = vec3(0.006, 0.005, 0.011);
  vec3 plum = vec3(0.085, 0.032, 0.14);
  vec3 violet = vec3(0.34, 0.13, 0.78);
  vec3 electric = vec3(0.58, 0.36, 1.0);
  vec3 ice = vec3(0.42, 0.78, 1.0);
  vec3 silver = vec3(0.78, 0.8, 0.92);

  vec3 color = obsidian;
  color += plum * (0.3 + diffuse * 1.15) * (0.3 + mass * 0.95);
  color += violet * smoothstep(0.42, 0.82, field) * 0.3 * mass;
  color += violet * smoothstep(0.5, 0.95, band) * 0.12 * mass;
  color += electric * filament * 0.4 * mass;
  color += ice * filament * 0.14 * mass;
  color += violet * fresnel * 0.3;
  color += silver * specular * (0.25 + filament * 0.9);
  color += ice * chrome * 0.42;
  color += ice * specular * fresnel * 0.55;
  color += ice * (1.0 - smoothstep(0.0, 0.2, pointerDistance)) * influence * 0.05;

  color *= exposure;

  float vignette = 1.0 - smoothstep(0.34, 0.95, length((uv - 0.5) * vec2(0.85, 1.0)));
  color *= 0.55 + vignette * 0.45;

  float grain = hash21(gl_FragCoord.xy + fract(u_time) * 37.0) - 0.5;
  color += grain * 0.008;

  fragColor = vec4(max(color, 0.0), 1.0);
}
`
