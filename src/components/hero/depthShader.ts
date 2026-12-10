import * as THREE from "three";

/**
 * Shared GLSL helpers for Demon_DN Spatial Depth-3D (V3):
 * - Right-anchored CSS cover mapping matching V2's bg-cover bg-right framing
 * - Smooth Dolly-zoom camera envelope across the 4 seasons (uSeason 0.0 -> 3.0)
 * - 3-step stereo relief search along the global camera-shift vector (zero local lens distortion)
 */
const SHARED_DEPTH_GLSL = /* glsl */ `
  uniform sampler2D uDepth0;
  uniform sampler2D uDepth1;
  uniform sampler2D uDepth2;
  uniform sampler2D uDepth3;
  uniform float uSeason;
  uniform vec2 uPointer;
  uniform float uParallaxStrength;
  uniform vec2 uResolution;
  uniform float uImageAspect;

  vec2 computeStageUv(vec2 screenUv, float season) {
    float viewAspect = uResolution.x / max(1.0, uResolution.y);
    vec2 uv = screenUv;

    // Match CSS background-size: cover + background-position: right center
    if (viewAspect < uImageAspect) {
      float ratio = viewAspect / uImageAspect;
      uv.x = 1.0 - (1.0 - uv.x) * ratio;
    } else {
      float ratio = uImageAspect / viewAspect;
      uv.y = (uv.y - 0.5) * ratio + 0.5;
    }

    // Subtle cinema dolly push-in across Spring -> Autumn and pull-back in Winter,
    // plus small safety overscan so stereo depth shift never exposes borders
    float progress = clamp(season / 3.0, 0.0, 1.0);
    float dollyWave = sin(progress * 3.14159265);
    float scale = 1.055 + dollyWave * 0.088 + progress * 0.032;

    // WebGL UV Y is bottom-up, so CSS transform-origin 82% 52% maps to (0.82, 0.48)
    vec2 pivot = vec2(0.82, 0.48);
    vec2 pan = vec2(progress * 0.011, -(0.5 - progress) * 0.008);
    return (uv - pivot) / scale + pivot + pan;
  }

  float sampleSeasonDepth(vec2 uv, float season) {
    vec2 clamped = clamp(uv, vec2(0.001), vec2(0.999));
    if (season <= 1.0) {
      float t = smoothstep(0.0, 1.0, season);
      return mix(texture2D(uDepth0, clamped).r, texture2D(uDepth1, clamped).r, t);
    } else if (season <= 2.0) {
      float t = smoothstep(0.0, 1.0, season - 1.0);
      return mix(texture2D(uDepth1, clamped).r, texture2D(uDepth2, clamped).r, t);
    } else {
      float t = smoothstep(0.0, 1.0, clamp(season - 2.0, 0.0, 1.0));
      return mix(texture2D(uDepth2, clamped).r, texture2D(uDepth3, clamped).r, t);
    }
  }

  /**
   * 3-step stereo relief search along the global camera shift vector.
   * Properly lets foreground petals/apples expand cleanly over the dark backdrop
   * without edge stretching or local watery lens warping.
   */
  vec3 resolveReliefUv(vec2 baseUv, float season, vec2 pointer, float strength) {
    float s = clamp(strength, 0.0, 0.016);
    vec2 ray = vec2(pointer.x, -pointer.y) * s;

    // Probe 3 height strata from foreground (0.86) -> mid (0.50) -> background (0.14)
    vec2 uvHi = baseUv + ray * 0.36;
    vec2 uvMid = baseUv;
    vec2 uvLo = baseUv - ray * 0.36;

    float dHi = sampleSeasonDepth(uvHi, season);
    float dMid = sampleSeasonDepth(uvMid, season);
    float dLo = sampleSeasonDepth(uvLo, season);

    float hHit;
    if (dHi >= 0.80) {
      hHit = dHi;
    } else if (dMid >= 0.45) {
      float t = clamp((dMid - 0.45) / max(0.001, (0.80 - dHi) + (dMid - 0.45)), 0.0, 1.0);
      hHit = mix(dHi, dMid, t);
    } else if (dLo >= 0.10) {
      float t = clamp((dLo - 0.10) / max(0.001, (0.45 - dMid) + (dLo - 0.10)), 0.0, 1.0);
      hHit = mix(dMid, dLo, t);
    } else {
      hHit = dLo;
    }

    // One refinement tap for crisp foreground silhouettes
    vec2 refinedUv = baseUv + ray * (hHit - 0.5);
    float dRefined = sampleSeasonDepth(refinedUv, season);
    float finalDepth = mix(hHit, dRefined, 0.55);
    vec2 finalUv = clamp(baseUv + ray * (finalDepth - 0.5), vec2(0.002), vec2(0.998));

    return vec3(finalUv, finalDepth);
  }
`;

const BACKDROP_VERTEX = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const BACKDROP_FRAGMENT = /* glsl */ `
  precision highp float;

  uniform sampler2D uSpring;
  uniform sampler2D uSummer;
  uniform sampler2D uAutumn;
  uniform sampler2D uWinter;

  varying vec2 vUv;

  ${SHARED_DEPTH_GLSL}

  vec3 sampleSeasonColor(vec2 uv, float season) {
    if (season <= 1.0) {
      float t = smoothstep(0.0, 1.0, season);
      return mix(texture2D(uSpring, uv).rgb, texture2D(uSummer, uv).rgb, t);
    } else if (season <= 2.0) {
      float t = smoothstep(0.0, 1.0, season - 1.0);
      return mix(texture2D(uSummer, uv).rgb, texture2D(uAutumn, uv).rgb, t);
    } else {
      float t = smoothstep(0.0, 1.0, clamp(season - 2.0, 0.0, 1.0));
      return mix(texture2D(uAutumn, uv).rgb, texture2D(uWinter, uv).rgb, t);
    }
  }

  void main() {
    vec2 baseUv = computeStageUv(vUv, uSeason);
    vec3 relief = resolveReliefUv(baseUv, uSeason, uPointer, uParallaxStrength);
    vec2 finalUv = relief.xy;

    vec3 color = sampleSeasonColor(finalUv, uSeason);

    // Subtle upper-right seasonal anamorphic atmosphere matching V2 cinema grade
    float s1 = clamp(uSeason, 0.0, 1.0);
    float s2 = clamp(uSeason - 1.0, 0.0, 1.0);
    float s3 = clamp(uSeason - 2.0, 0.0, 1.0);

    vec3 flareCol = mix(vec3(0.855, 0.769, 0.557), vec3(0.941, 0.698, 0.424), s1);
    flareCol = mix(flareCol, vec3(0.910, 0.361, 0.188), s2);
    flareCol = mix(flareCol, vec3(0.573, 0.729, 0.910), s3);

    vec2 flareDelta = (vUv - vec2(0.88, 0.88)) / vec2(0.52, 0.48);
    float flareMask = clamp(1.0 - length(flareDelta), 0.0, 1.0);
    flareMask = flareMask * flareMask * 0.15;
    color += flareCol * flareMask;

    gl_FragColor = vec4(color, 1.0);
  }
`;

const DEPTH_PARTICLE_VERTEX = /* glsl */ `
  attribute float aSeed;
  attribute float aSize;
  attribute float aRot;
  attribute float aAlpha;
  attribute float aDepth;

  uniform float uDpr;
  uniform float uSeason;
  uniform vec2 uPointer;
  uniform float uParallaxStrength;

  varying float vSeed;
  varying float vAlpha;
  varying float vRot;
  varying float vSeason;
  varying float vDepth;

  void main() {
    vSeed = aSeed;
    vAlpha = aAlpha;
    vRot = aRot;
    vSeason = uSeason;
    vDepth = aDepth;

    // Shift particles in the exact same stereo depth space as the 2.5D branch
    float s = clamp(uParallaxStrength, 0.0, 0.016);
    vec2 parallaxNdc = vec2(-uPointer.x, uPointer.y) * (aDepth - 0.5) * s * 2.2;
    gl_Position = vec4(position.xy + parallaxNdc, 0.0, 1.0);

    float winterW = smoothstep(2.15, 2.95, uSeason);
    float autumnW = smoothstep(1.18, 1.95, uSeason) * (1.0 - winterW);
    float summerW = smoothstep(0.22, 0.92, uSeason) * (1.0 - autumnW) * (1.0 - winterW);

    float seasonScale = 1.0;
    seasonScale = mix(seasonScale, 0.78, summerW);
    seasonScale = mix(seasonScale, 1.28, autumnW);
    seasonScale = mix(seasonScale, 0.96, winterW);

    // Subtle perspective size scale by depth plane
    float depthScale = mix(0.66, 1.24, clamp((aDepth - 0.15) / 0.83, 0.0, 1.0));
    gl_PointSize = clamp(aSize * seasonScale * depthScale * uDpr, 3.5, 62.0);
  }
`;

const DEPTH_PARTICLE_FRAGMENT = /* glsl */ `
  precision highp float;

  uniform sampler2D uAtlas;
  uniform vec2 uBufferResolution;

  varying float vSeed;
  varying float vAlpha;
  varying float vRot;
  varying float vSeason;
  varying float vDepth;

  ${SHARED_DEPTH_GLSL}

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

    // True 3D depth occlusion against the parallaxed botanical scene
    vec2 screenUv = gl_FragCoord.xy / max(vec2(1.0), uBufferResolution);
    vec2 baseUv = computeStageUv(screenUv, vSeason);
    float sceneDepth = resolveReliefUv(baseUv, vSeason, uPointer, uParallaxStrength).z;

    // Soft smoothstep rim so particles glide behind blossoms/apples/branches without aliasing
    float occlusion = smoothstep(sceneDepth - 0.06, sceneDepth + 0.04, vDepth);
    if (occlusion < 0.02) discard;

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
    // Slight atmospheric depth dimming for far particles behind the branch
    float depthLuminance = mix(0.76, 1.0, clamp((vDepth - 0.15) / 0.83, 0.0, 1.0));
    gl_FragColor = vec4(col.rgb * depthLuminance, col.a * vAlpha * occlusion);
  }
`;

export interface DepthSeasonTextures {
  spring: THREE.Texture;
  summer: THREE.Texture;
  autumn: THREE.Texture;
  winter: THREE.Texture;
  depth0: THREE.Texture;
  depth1: THREE.Texture;
  depth2: THREE.Texture;
  depth3: THREE.Texture;
}

export function createDepthBackdropMaterial(
  textures: DepthSeasonTextures,
  resolution: THREE.Vector2,
  parallaxStrength = 0.014
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: BACKDROP_VERTEX,
    fragmentShader: BACKDROP_FRAGMENT,
    uniforms: {
      uSpring: { value: textures.spring },
      uSummer: { value: textures.summer },
      uAutumn: { value: textures.autumn },
      uWinter: { value: textures.winter },
      uDepth0: { value: textures.depth0 },
      uDepth1: { value: textures.depth1 },
      uDepth2: { value: textures.depth2 },
      uDepth3: { value: textures.depth3 },
      uSeason: { value: 0 },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uParallaxStrength: { value: Math.min(0.016, Math.max(0, parallaxStrength)) },
      uResolution: { value: resolution.clone() },
      uImageAspect: { value: 1920 / 1080 },
    },
    depthWrite: false,
    depthTest: false,
  });
}

export function createDepthOccludedParticleMaterial(
  atlasTex: THREE.Texture,
  textures: DepthSeasonTextures,
  resolution: THREE.Vector2,
  bufferResolution: THREE.Vector2,
  dpr: number,
  parallaxStrength = 0.014
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: DEPTH_PARTICLE_VERTEX,
    fragmentShader: DEPTH_PARTICLE_FRAGMENT,
    uniforms: {
      uAtlas: { value: atlasTex },
      uDepth0: { value: textures.depth0 },
      uDepth1: { value: textures.depth1 },
      uDepth2: { value: textures.depth2 },
      uDepth3: { value: textures.depth3 },
      uDpr: { value: dpr },
      uSeason: { value: 0 },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uParallaxStrength: { value: Math.min(0.016, Math.max(0, parallaxStrength)) },
      uResolution: { value: resolution.clone() },
      uBufferResolution: { value: bufferResolution.clone() },
      uImageAspect: { value: 1920 / 1080 },
    },
    transparent: true,
    depthWrite: false,
    depthTest: false,
  });
}
