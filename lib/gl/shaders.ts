export const VERT_SRC = `#version 300 es
layout(location = 0) in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

export const FRAG_SRC = `#version 300 es
precision highp float;
precision highp sampler3D;
precision highp sampler2D;

in vec2 vUv;
out vec4 outColor;

uniform sampler2D uImage;
uniform sampler3D uLut;
uniform sampler2D uStamp;

uniform vec3 uDomainMin;
uniform vec3 uDomainMax;
uniform float uLutSize;
uniform float uLutStrength;
uniform float uExposure;
uniform float uHighlight;
uniform float uWarmth;
uniform float uContrast;
uniform float uMatte;
uniform float uSaturation;
uniform float uGrain;
uniform float uGrainSize;
uniform float uVignette;
uniform float uBypass;
uniform vec4 uCrop;
uniform float uZoom;
uniform float uMirror;
uniform vec2 uResolution;
uniform float uTime;
uniform float uStampEnabled;
uniform vec4 uStampRect;
uniform float uHasImage;
uniform float uDigicam;

float hash(vec2 p) {
  // fract/dot stays stable for cell coordinates. sin() of a large angle
  // collapses to a constant on common WebGL GPUs, which erases the grain.
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec3 grade(vec3 color) {
  vec3 c = color * exp2(uExposure);
  c.r += uWarmth * 0.16;
  c.b -= uWarmth * 0.16;
  c.g += uWarmth * 0.015;
  c = (c - 0.5) * uContrast + 0.5;

  float amt = clamp(uHighlight, 0.0, 1.0);
  vec3 hi = max(c - vec3(0.72), vec3(0.0));
  vec3 soft = hi / (1.0 + hi * (amt * 8.0));
  vec3 rolled = min(c, vec3(0.72)) + soft;
  c = mix(c, rolled, amt);

  float matte = clamp(uMatte, 0.0, 1.0);
  c = c * (1.0 - matte * 0.34) + vec3(matte * 0.055);
  c = min(c, vec3(1.0 - matte * 0.045));
  c = clamp(c, 0.0, 1.0);

  vec3 denom = max(uDomainMax - uDomainMin, vec3(1e-4));
  vec3 lutT = clamp((c - uDomainMin) / denom, 0.0, 1.0);
  float n = max(uLutSize, 2.0);
  vec3 coord = (lutT * (n - 1.0) + 0.5) / n;
  vec3 mapped = texture(uLut, coord).rgb;
  c = mix(c, mapped, clamp(uLutStrength, 0.0, 1.0));

  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float sat = clamp(uSaturation + 1.0, 0.0, 2.0);
  c = mix(vec3(luma), c, sat);

  float cell = max(uGrainSize, 0.35) * 2.2 * (uResolution.y / 1080.0);
  vec2 cellId = floor(gl_FragCoord.xy / max(cell, 0.5));
  // uTime may be large; reduce it before adding it to the cell id so the
  // seed stays inside the exact integer range of float32.
  float tick = mod(uTime, 48.0);
  vec2 anim = vec2(floor(tick * 24.0), floor(tick * 11.0));
  float coarse = hash(cellId + anim);
  float fine = hash(gl_FragCoord.xy + anim.yx);
  float grainN = coarse * 0.75 + fine * 0.25;
  float mask = mix(1.45, 0.42, smoothstep(0.04, 0.86, luma));
  c += (grainN - 0.5) * uGrain * 0.9 * mask;

  if (uDigicam > 0.001) {
    float cr = hash(gl_FragCoord.xy + vec2(anim.x, 3.0)) - 0.5;
    float cb = hash(gl_FragCoord.yx + vec2(5.0, anim.y)) - 0.5;
    c.r += cr * uDigicam * 0.045;
    c.b += cb * uDigicam * 0.04;
    c.g -= (cr + cb) * uDigicam * 0.01;
  }

  vec2 vp = (vUv - 0.5) * vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
  float vig = smoothstep(1.18, 0.28, length(vp));
  c *= mix(1.0, vig, clamp(uVignette, 0.0, 1.0));
  return clamp(c, 0.0, 1.0);
}

void main() {
  vec3 color = vec3(0.05);
  if (uHasImage > 0.5) {
    vec2 uv = (vUv - 0.5) / max(uZoom, 0.001) + 0.5;
    vec2 suv = mix(uCrop.xy, uCrop.zw, uv);
    if (uMirror > 0.5) suv.x = 1.0 - suv.x;
    color = texture(uImage, suv).rgb;
    if (uBypass < 0.5 && uDigicam > 0.001) {
      vec2 stepUv = (uCrop.zw - uCrop.xy) / max(uResolution, vec2(1.0));
      stepUv /= max(uZoom, 0.001);
      vec3 blur = (
        texture(uImage, suv + vec2(stepUv.x, 0.0)).rgb +
        texture(uImage, suv - vec2(stepUv.x, 0.0)).rgb +
        texture(uImage, suv + vec2(0.0, stepUv.y)).rgb +
        texture(uImage, suv - vec2(0.0, stepUv.y)).rgb
      ) * 0.25;
      color += (color - blur) * (0.7 * uDigicam);
    }
    if (uBypass < 0.5) color = grade(color);
  }

  if (uStampEnabled > 0.5 && uBypass < 0.5 && uStampRect.z > 0.0 && uStampRect.w > 0.0) {
    vec2 minUv = uStampRect.xy;
    vec2 maxUv = uStampRect.xy + uStampRect.zw;
    if (vUv.x >= minUv.x && vUv.x <= maxUv.x && vUv.y >= minUv.y && vUv.y <= maxUv.y) {
      vec2 stampUv = (vUv - minUv) / max(maxUv - minUv, vec2(1e-4));
      vec4 stamp = texture(uStamp, stampUv);
      color = mix(color, stamp.rgb, stamp.a);
    }
  }

  outColor = vec4(color, 1.0);
}
`;
