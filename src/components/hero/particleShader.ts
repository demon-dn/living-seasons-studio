import * as THREE from "three";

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
