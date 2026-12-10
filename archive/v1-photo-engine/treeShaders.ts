import * as THREE from "three";

export interface SeasonalPhotoUniforms {
  uSpring: { value: THREE.Texture };
  uSummer: { value: THREE.Texture };
  uAutumn: { value: THREE.Texture };
  uWinter: { value: THREE.Texture };
  uResolution: { value: THREE.Vector2 };
  uTime: { value: number };
  uSeason: { value: number };
  uBranchAngle: { value: number };
}

const BACKDROP_VERTEX = /* glsl */ `
  varying vec2 vScreenUv;
  void main() {
    vScreenUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/**
 * Photorealistic 4-season cinema plate shader:
 * - ZERO local UV distortion / lens warping: every leaf, blossom, and apple stays 100% optically sharp and undeformed.
 * - Uses ONLY an ultra-subtle rigid-body rotation around the off-screen root pivot (1.06, 0.84)
 *   so the entire sculpted bough breathes naturally in a calm breeze with zero rubbery stretching.
 * - Organic FBM botanical morph across Spring (0) -> Summer (1) -> Autumn (2) -> Winter (3).
 */
const BACKDROP_FRAGMENT = /* glsl */ `
  precision highp float;

  uniform sampler2D uSpring;
  uniform sampler2D uSummer;
  uniform sampler2D uAutumn;
  uniform sampler2D uWinter;
  uniform vec2 uResolution;
  uniform float uTime;
  uniform float uSeason;
  uniform float uBranchAngle;

  varying vec2 vScreenUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.04 + vec2(3.1, 7.4);
      a *= 0.5;
    }
    return v;
  }

  // Aspect-safe cover UV mapping anchored cleanly to the right edge on desktop monitors
  vec2 computePhotoUv(vec2 screenUv) {
    float screenAspect = uResolution.x / max(1.0, uResolution.y);
    float photoAspect = 16.0 / 9.0;

    vec2 uv = screenUv;
    if (screenAspect >= photoAspect) {
      float scaleX = screenAspect / photoAspect;
      uv.x = 1.0 - (1.0 - screenUv.x) * scaleX;
    } else if (screenAspect >= 1.05) {
      float scaleX = screenAspect / photoAspect;
      uv.x = mix(1.0 - scaleX, 1.0, screenUv.x);
    } else {
      float scaleX = screenAspect / photoAspect;
      float startX = clamp(0.88 - scaleX, 0.22, 0.55);
      uv.x = startX + screenUv.x * scaleX;
    }

    // Small 2.5% crop safety buffer around the off-screen right pivot so rigid rotation never hits image borders
    vec2 pivot = vec2(1.04, 0.82);
    uv = (uv - pivot) * 0.975 + pivot;
    return uv;
  }

  void main() {
    vec3 obsidian = vec3(0.0353, 0.0431, 0.0392); // Exact #090B0A
    vec2 baseUv = computePhotoUv(vScreenUv);

    // Pure conformal rigid-body rotation around the off-screen branch root (1.06, 0.84)
    // Aspect-corrected so circles (apples/blossoms) stay 100% mathematically circular — ZERO lens distortion!
    vec2 root = vec2(1.06, 0.84);
    vec2 d = baseUv - root;
    d.x *= 16.0 / 9.0;
    float c = cos(uBranchAngle);
    float s = sin(uBranchAngle);
    vec2 rotated = vec2(d.x * c - d.y * s, d.x * s + d.y * c);
    rotated.x /= 16.0 / 9.0;
    vec2 uv = root + rotated;

    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
      gl_FragColor = vec4(obsidian, 1.0);
      return;
    }

    // === ORGANIC FBM 4-SEASON MORPHING ===
    float n = fbm(uv * 5.6 + vec2(uTime * 0.02, -uTime * 0.015));
    float tipBias = clamp((0.88 - uv.x) * 0.55 + (uv.y - 0.3) * 0.22, 0.0, 1.0);

    vec3 col;

    if (uSeason <= 1.0) {
      vec3 cSpring = texture2D(uSpring, uv).rgb;
      vec3 cSummer = texture2D(uSummer, uv).rgb;
      float t = smoothstep(0.0, 1.0, uSeason);
      float mask = smoothstep(0.0, 1.0, clamp((t * 1.48) - (n * 0.32 + tipBias * 0.16), 0.0, 1.0));
      col = mix(cSpring, cSummer, mask);
    } else if (uSeason <= 2.0) {
      vec3 cSummer = texture2D(uSummer, uv).rgb;
      vec3 cAutumn = texture2D(uAutumn, uv).rgb;
      float t = smoothstep(1.0, 2.0, uSeason);
      float lumBoost = dot(cAutumn, vec3(0.35, 0.5, 0.15)) * 0.18;
      float mask = smoothstep(0.0, 1.0, clamp((t * 1.52) - (n * 0.28 + (1.0 - tipBias) * 0.18 - lumBoost), 0.0, 1.0));
      col = mix(cSummer, cAutumn, mask);
      float midGlow = sin(t * 3.14159) * smoothstep(0.25, 0.85, dot(col, vec3(0.33))) * 0.07;
      col += vec3(0.95, 0.52, 0.12) * midGlow;
    } else {
      vec3 cAutumn = texture2D(uAutumn, uv).rgb;
      vec2 winterUv = clamp(uv + vec2(-0.0021, 0.0), vec2(0.001), vec2(0.999));
      vec3 cWinter = texture2D(uWinter, winterUv).rgb;
      float t = smoothstep(2.0, 3.0, uSeason);
      float shedWave = n * 0.30 + (1.0 - tipBias) * 0.22;
      float mask = smoothstep(0.0, 1.0, clamp((t * 1.54) - shedWave, 0.0, 1.0));
      col = mix(cAutumn, cWinter, mask);
    }

    // Seamless blend of far-left photo edge into exact #090B0A obsidian background
    float leftSeamless = smoothstep(0.0, 0.26, uv.x);
    col = mix(obsidian, col, leftSeamless);

    gl_FragColor = vec4(col, 1.0);
  }
`;

// ============================================================================
// REAL STATEFUL WIND-MOMENTUM SEASONAL PARTICLES
// Positions, rotations, and alphas are physically integrated per-frame in JS
// so particles genuinely accelerate, tumble, and trail along cursor wind direction!
// ============================================================================
const PARTICLE_VERTEX = /* glsl */ `
  attribute float aSeed;
  attribute float aSize;
  attribute float aRot;
  attribute float aAlpha;

  uniform float uDpr;
  uniform float uSeason;

  varying float vSeed;
  varying float vAlpha;
  varying float vRot;
  varying float vSeason;

  void main() {
    vSeed = aSeed;
    vAlpha = aAlpha;
    vRot = aRot;
    vSeason = uSeason;

    gl_Position = vec4(position.xy, 0.0, 1.0);

    float winterW = smoothstep(2.15, 2.95, uSeason);
    float autumnW = smoothstep(1.18, 1.95, uSeason) * (1.0 - winterW);
    float summerW = smoothstep(0.22, 0.92, uSeason) * (1.0 - autumnW) * (1.0 - winterW);

    float seasonScale = 1.0;
    seasonScale = mix(seasonScale, 0.78, summerW);
    seasonScale = mix(seasonScale, 1.28, autumnW);
    seasonScale = mix(seasonScale, 0.96, winterW);

    gl_PointSize = clamp(aSize * seasonScale * uDpr, 3.5, 58.0);
  }
`;

const PARTICLE_FRAGMENT = /* glsl */ `
  precision highp float;

  uniform sampler2D uAtlas;

  varying float vSeed;
  varying float vAlpha;
  varying float vRot;
  varying float vSeason;

  vec4 sampleTile(vec2 ptCoord, vec2 tileOffset, float angle) {
    vec2 centered = ptCoord - 0.5;
    float c = cos(angle);
    float s = sin(angle);
    vec2 rotated = vec2(centered.x * c - centered.y * s, centered.x * s + centered.y * c) + 0.5;
    if (rotated.x < 0.02 || rotated.x > 0.98 || rotated.y < 0.02 || rotated.y > 0.98) {
      return vec4(0.0);
    }
    vec2 uv = tileOffset + rotated * 0.5;
    return texture2D(uAtlas, uv);
  }

  void main() {
    if (vAlpha < 0.02) discard;

    vec2 tileSpring = vec2(0.0, 0.5);
    vec2 tileSummer = vec2(0.5, 0.5);
    vec2 tileAutumn = vec2(0.0, 0.0);
    vec2 tileWinter = vec2(0.5, 0.0);

    vec4 col;

    if (vSeason <= 1.0) {
      float t = smoothstep(0.18, 0.92, vSeason);
      vec4 sp = sampleTile(gl_PointCoord, tileSpring, vRot);
      vec4 su = sampleTile(gl_PointCoord, tileSummer, 0.0);
      sp.rgb *= mix(vec3(1.0, 0.96, 0.95), vec3(0.98, 0.82, 0.87), vSeed);
      su.rgb *= vec3(0.98, 0.84, 0.52);
      col = mix(sp, su, t);
    } else if (vSeason <= 2.0) {
      float t = smoothstep(1.18, 1.92, vSeason);
      vec4 su = sampleTile(gl_PointCoord, tileSummer, 0.0);
      vec4 au = sampleTile(gl_PointCoord, tileAutumn, vRot);
      su.rgb *= vec3(0.98, 0.84, 0.52);
      vec3 autTint = vSeed < 0.36
        ? vec3(0.98, 0.74, 0.16)
        : (vSeed < 0.7 ? vec3(0.92, 0.42, 0.10) : vec3(0.86, 0.16, 0.14));
      au.rgb *= autTint;
      col = mix(su, au, t);
    } else {
      float t = smoothstep(2.18, 2.90, vSeason);
      vec4 au = sampleTile(gl_PointCoord, tileAutumn, vRot);
      vec4 wi = sampleTile(gl_PointCoord, tileWinter, vRot * 0.35);
      vec3 autTint = vSeed < 0.5 ? vec3(0.94, 0.64, 0.16) : vec3(0.86, 0.22, 0.14);
      au.rgb *= autTint;
      wi.rgb *= mix(vec3(0.86, 0.93, 1.0), vec3(1.0, 1.0, 1.0), vSeed);
      col = mix(au, wi, t);
    }

    if (col.a < 0.04) discard;
    gl_FragColor = vec4(col.rgb, col.a * vAlpha);
  }
`;

export function createSeasonalPhotoMaterial(
  springTex: THREE.Texture,
  summerTex: THREE.Texture,
  autumnTex: THREE.Texture,
  winterTex: THREE.Texture
): THREE.ShaderMaterial {
  const uniforms: SeasonalPhotoUniforms = {
    uSpring: { value: springTex },
    uSummer: { value: summerTex },
    uAutumn: { value: autumnTex },
    uWinter: { value: winterTex },
    uResolution: { value: new THREE.Vector2(1440, 900) },
    uTime: { value: 0 },
    uSeason: { value: 0 },
    uBranchAngle: { value: 0 },
  };

  return new THREE.ShaderMaterial({
    vertexShader: BACKDROP_VERTEX,
    fragmentShader: BACKDROP_FRAGMENT,
    uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
    depthWrite: false,
    depthTest: false,
  });
}

export function createSeasonalParticleMaterial(
  atlasTex: THREE.Texture,
  dpr: number
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: PARTICLE_VERTEX,
    fragmentShader: PARTICLE_FRAGMENT,
    uniforms: {
      uAtlas: { value: atlasTex },
      uDpr: { value: dpr },
      uSeason: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    depthTest: false,
  });
}
