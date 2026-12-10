"use client";

import { useEffect, useRef, useState } from "react";

export type ParticlePreset = "botanical" | "gold" | "snow" | "embers" | "none";
export type BackdropAnchor = "right" | "left" | "center";

export interface StagePlateConfig {
  id: string;
  src: string;
  offsetX?: number;
  offsetY?: number;
  scale?: number;
}

/**
 * Exact JSON schema exported by archive/v1-photo-engine/studio.html ("Скачать scene.json").
 */
export interface FourStageSceneConfig {
  version?: number;
  bgColor: string;
  anchor: BackdropAnchor;
  edgeFade: number;
  swayDeg: number;
  pivot: [number, number];
  particles: {
    preset: ParticlePreset;
    count: number;
    windStrength: number;
  };
  stages: [StagePlateConfig, StagePlateConfig, StagePlateConfig, StagePlateConfig];
}

export interface FourStageBackdropProps {
  config: FourStageSceneConfig;
  /** Optional DOM element IDs for custom scroll anchors; defaults to full-page 0..100% scroll. */
  sectionIds?: [string, string, string, string];
  className?: string;
}

function hexToRgb01(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const n = parseInt(full, 16);
  if (!Number.isFinite(n)) return [0.035, 0.043, 0.039];
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function computeProgress(sectionIds?: [string, string, string, string]): number {
  if (typeof window === "undefined") return 0;
  const vh = Math.max(1, window.innerHeight);
  const sy = window.scrollY;
  const maxS = Math.max(1, document.documentElement.scrollHeight - vh);
  if (sy <= 4) return 0;
  if (sy >= maxS - 24) return 3;

  if (sectionIds) {
    const probeY = sy + vh * 0.42;
    const anchors: Array<{ y: number; stage: number }> = [];
    sectionIds.forEach((id, idx) => {
      const el = document.getElementById(id);
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const top = rect.top + sy;
      anchors.push({
        y: idx === 0 ? top + vh * 0.42 : top + Math.min(rect.height * 0.25, vh * 0.36),
        stage: idx,
      });
    });
    if (anchors.length >= 2) {
      if (probeY <= anchors[0].y) return anchors[0].stage;
      const last = anchors[anchors.length - 1];
      if (probeY >= last.y) return last.stage;
      for (let i = 0; i < anchors.length - 1; i++) {
        if (probeY >= anchors[i].y && probeY <= anchors[i + 1].y) {
          const t = (probeY - anchors[i].y) / Math.max(1, anchors[i + 1].y - anchors[i].y);
          return anchors[i].stage + (anchors[i + 1].stage - anchors[i].stage) * t;
        }
      }
    }
  }

  return Math.min(3, Math.max(0, (sy / maxS) * 3));
}

const BG_VS = `#version 300 es
  in vec2 aPos;
  out vec2 vUv;
  void main() {
    vUv = aPos * 0.5 + 0.5;
    gl_Position = vec4(aPos, 0.0, 1.0);
  }
`;

const BG_FS = `#version 300 es
  precision highp float;
  precision highp int;
  in vec2 vUv;
  out vec4 fragColor;

  uniform sampler2D uTex0;
  uniform sampler2D uTex1;
  uniform sampler2D uTex2;
  uniform sampler2D uTex3;
  uniform vec2 uResolution;
  uniform vec3 uBgColor;
  uniform float uTime;
  uniform float uSeason;
  uniform float uBranchAngle;
  uniform vec2 uPivot;
  uniform float uEdgeFade;
  uniform int uAnchor;
  uniform vec3 uAlign1;
  uniform vec3 uAlign2;
  uniform vec3 uAlign3;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
    for (int i = 0; i < 4; i++) { v += a * noise(p); p = rot * p * 2.04 + vec2(3.1, 7.4); a *= 0.5; }
    return v;
  }

  vec3 sampleAligned(sampler2D tex, vec2 uv, vec3 al) {
    vec2 p = (uv - 0.5) / max(0.5, al.z) + 0.5 - vec2(al.x, -al.y);
    if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) return uBgColor;
    return texture(tex, vec2(p.x, 1.0 - p.y)).rgb;
  }

  void main() {
    float sa = uResolution.x / max(1.0, uResolution.y);
    float pa = 16.0 / 9.0;
    float sx = sa / pa;
    vec2 baseUv = vUv;
    baseUv.x = uAnchor == 0 ? 1.0 - (1.0 - vUv.x) * sx : (uAnchor == 1 ? vUv.x * sx : 0.5 + (vUv.x - 0.5) * sx);
    baseUv = (baseUv - uPivot) * 0.975 + uPivot;

    vec2 d = baseUv - uPivot;
    d.x *= pa;
    float c = cos(uBranchAngle), s = sin(uBranchAngle);
    vec2 rt = vec2(d.x * c - d.y * s, d.x * s + d.y * c);
    rt.x /= pa;
    vec2 uv = uPivot + rt;

    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
      fragColor = vec4(uBgColor, 1.0);
      return;
    }

    float n = fbm(uv * 5.6 + vec2(uTime * 0.02, -uTime * 0.015));
    float tipBias = clamp((0.88 - uv.x) * 0.55 + (uv.y - 0.3) * 0.22, 0.0, 1.0);
    vec3 col;

    if (uSeason <= 1.0) {
      vec3 c0 = texture(uTex0, vec2(uv.x, 1.0 - uv.y)).rgb;
      vec3 c1 = sampleAligned(uTex1, uv, uAlign1);
      float mask = smoothstep(0.0, 1.0, clamp(smoothstep(0.0, 1.0, uSeason) * 1.48 - (n * 0.32 + tipBias * 0.16), 0.0, 1.0));
      col = mix(c0, c1, mask);
    } else if (uSeason <= 2.0) {
      vec3 c1 = sampleAligned(uTex1, uv, uAlign1);
      vec3 c2 = sampleAligned(uTex2, uv, uAlign2);
      float mask = smoothstep(0.0, 1.0, clamp(smoothstep(1.0, 2.0, uSeason) * 1.52 - (n * 0.28 + (1.0 - tipBias) * 0.18), 0.0, 1.0));
      col = mix(c1, c2, mask);
    } else {
      vec3 c2 = sampleAligned(uTex2, uv, uAlign2);
      vec3 c3 = sampleAligned(uTex3, uv, uAlign3);
      float mask = smoothstep(0.0, 1.0, clamp(smoothstep(2.0, 3.0, uSeason) * 1.54 - (n * 0.30 + (1.0 - tipBias) * 0.22), 0.0, 1.0));
      col = mix(c2, c3, mask);
    }

    if (uEdgeFade > 0.005) {
      float e = uAnchor == 0 ? smoothstep(0.0, uEdgeFade, uv.x) : (uAnchor == 1 ? smoothstep(1.0, 1.0 - uEdgeFade, uv.x) : smoothstep(0.0, uEdgeFade, min(uv.x, 1.0 - uv.x)));
      col = mix(uBgColor, col, e);
    }

    fragColor = vec4(col, 1.0);
  }
`;

/**
 * Zero-dependency drop-in React/Next.js component for any 4-photo scroll-morphing landing backdrop.
 * Directly consumes scene.json exported by studio.html and falls back cleanly to 2D CSS crossfade
 * when WebGL2 is unavailable or prefers-reduced-motion is active.
 */
export function FourStageBackdrop({
  config,
  sectionIds,
  className = "",
}: FourStageBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [fallback2D, setFallback2D] = useState(false);
  const [fallbackStage, setFallbackStage] = useState(0);

  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setFallback2D(true);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
    if (!gl) {
      setFallback2D(true);
      return;
    }

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type);
      if (!sh) throw new Error("shader");
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error("compile");
      return sh;
    };

    let prog: WebGLProgram;
    try {
      prog = gl.createProgram()!;
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, BG_VS));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, BG_FS));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("link");
    } catch {
      setFallback2D(true);
      return;
    }

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const bg = hexToRgb01(config.bgColor);
    const pixel = new Uint8Array([
      Math.round(bg[0] * 255),
      Math.round(bg[1] * 255),
      Math.round(bg[2] * 255),
      255,
    ]);

    let disposed = false;
    const textures = config.stages.map((st) => {
      const tex = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      const img = new Image();
      img.onload = () => {
        if (disposed) return;
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.generateMipmap(gl.TEXTURE_2D);
      };
      img.src = st.src;
      return tex;
    });

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(window.innerWidth * dpr));
      canvas.height = Math.max(1, Math.round(window.innerHeight * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();
    window.addEventListener("resize", resize, { passive: true });

    let curSeason = computeProgress(sectionIds);
    let lastNow = performance.now();
    let elapsed = 0;
    let rafId = 0;
    const anchorInt = config.anchor === "right" ? 0 : config.anchor === "left" ? 1 : 2;
    const maxRad = (config.swayDeg * Math.PI) / 180;

    const frame = (now: number) => {
      if (disposed) return;
      const dt = Math.min(Math.max((now - lastNow) / 1000, 0.001), 0.05);
      lastNow = now;
      elapsed += dt;

      const target = computeProgress(sectionIds);
      curSeason += (target - curSeason) * Math.min(1, dt * 6.0);

      gl.useProgram(prog);
      gl.bindVertexArray(vao);
      textures.forEach((tex, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.uniform1i(gl.getUniformLocation(prog, `uTex${i}`), i);
      });

      gl.uniform2f(gl.getUniformLocation(prog, "uResolution"), canvas.width, canvas.height);
      gl.uniform3f(gl.getUniformLocation(prog, "uBgColor"), bg[0], bg[1], bg[2]);
      gl.uniform1f(gl.getUniformLocation(prog, "uTime"), elapsed);
      gl.uniform1f(gl.getUniformLocation(prog, "uSeason"), curSeason);
      gl.uniform1f(
        gl.getUniformLocation(prog, "uBranchAngle"),
        (Math.sin(elapsed * 0.72) * 0.68 + Math.cos(elapsed * 1.35) * 0.32) * maxRad
      );
      gl.uniform2f(gl.getUniformLocation(prog, "uPivot"), config.pivot[0], config.pivot[1]);
      gl.uniform1f(gl.getUniformLocation(prog, "uEdgeFade"), config.edgeFade);
      gl.uniform1i(gl.getUniformLocation(prog, "uAnchor"), anchorInt);

      for (let i = 1; i <= 3; i++) {
        const st = config.stages[i];
        gl.uniform3f(
          gl.getUniformLocation(prog, `uAlign${i}`),
          (st.offsetX ?? 0) / 1920,
          (st.offsetY ?? 0) / 1080,
          st.scale ?? 1
        );
      }

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      rafId = window.requestAnimationFrame(frame);
    };
    rafId = window.requestAnimationFrame(frame);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      textures.forEach((t) => gl.deleteTexture(t));
      gl.deleteBuffer(vbo);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(prog);
    };
  }, [config, sectionIds]);

  useEffect(() => {
    if (!fallback2D) return;
    const onScroll = () => setFallbackStage(computeProgress(sectionIds));
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [fallback2D, sectionIds]);

  if (fallback2D) {
    const posClass =
      config.anchor === "left"
        ? "bg-left"
        : config.anchor === "center"
          ? "bg-center"
          : "bg-right";
    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-0 overflow-hidden ${className}`}
        style={{ backgroundColor: config.bgColor }}
      >
        {config.stages.map((st, idx) => (
          <div
            key={st.id}
            className={`absolute inset-0 bg-cover ${posClass} bg-no-repeat transition-opacity duration-200`}
            style={{
              backgroundImage: `url(${st.src})`,
              opacity: idx === 0 ? 1 : Math.min(1, Math.max(0, fallbackStage - (idx - 1))),
            }}
          />
        ))}
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-0 block h-full w-full ${className}`}
      style={{ backgroundColor: config.bgColor }}
    />
  );
}
