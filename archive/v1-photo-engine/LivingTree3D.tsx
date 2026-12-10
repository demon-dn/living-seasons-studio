"use client";

import React, { Component, useEffect, useRef } from "react";
import * as THREE from "three";
import { createSeasonalParticleAtlas } from "./botanicalTextures";
import {
  createSeasonalParticleMaterial,
  createSeasonalPhotoMaterial,
} from "./treeShaders";
import { computeScrollSeason } from "./seasonScroll";

export interface LivingTree3DProps {
  onFallback: (reason: string) => void;
  onSeasonChange?: (season: number) => void;
}

interface ErrorBoundaryProps {
  onError: (reason: string) => void;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class WebGLErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(): void {
    this.props.onError("webgl-runtime-error");
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

interface ParticleState {
  x: number; // NDC [-1.2, 1.2]
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  seed: number;
  depth: number; // 0.35 (far) .. 1.25 (near foreground)
  baseSize: number;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makePlaceholderTexture(): THREE.DataTexture {
  const data = new Uint8Array([9, 11, 10, 255]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const SEASON_URLS = [
  "/seasons/spring.webp",
  "/seasons/summer.webp",
  "/seasons/autumn.webp",
  "/seasons/winter.webp",
] as const;

const PARTICLE_COUNT = 190;

function LivingTree3DCanvas({ onFallback, onSeasonChange }: LivingTree3DProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onFallbackRef = useRef(onFallback);
  const onSeasonChangeRef = useRef(onSeasonChange);

  useEffect(() => {
    onFallbackRef.current = onFallback;
  }, [onFallback]);

  useEffect(() => {
    onSeasonChangeRef.current = onSeasonChange;
  }, [onSeasonChange]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let rafId = 0;
    let disposed = false;
    let fallbackTriggered = false;

    const triggerFallback = (reason: string) => {
      if (fallbackTriggered || disposed) return;
      fallbackTriggered = true;
      onFallbackRef.current(reason);
    };

    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      triggerFallback("context-lost");
    };
    canvas.addEventListener("webglcontextlost", handleContextLost, false);

    const placeholders: THREE.Texture[] = [
      makePlaceholderTexture(),
      makePlaceholderTexture(),
      makePlaceholderTexture(),
      makePlaceholderTexture(),
    ];
    const loadedTextures: Array<THREE.Texture | null> = [null, null, null, null];

    // Initialize stateful physical particles (real momentum, air drag, spin, cursor wind wake)
    const rand = mulberry32(20261208);
    const particles: ParticleState[] = [];
    const posArray = new Float32Array(PARTICLE_COUNT * 3);
    const seedArray = new Float32Array(PARTICLE_COUNT);
    const sizeArray = new Float32Array(PARTICLE_COUNT);
    const rotArray = new Float32Array(PARTICLE_COUNT);
    const alphaArray = new Float32Array(PARTICLE_COUNT);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const depth = 0.38 + rand() * 0.92;
      const p: ParticleState = {
        x: -1.15 + rand() * 2.35,
        y: -1.15 + rand() * 2.35,
        vx: -0.02 - rand() * 0.04,
        vy: -0.04 - rand() * 0.08,
        rot: rand() * Math.PI * 2,
        vRot: (rand() - 0.5) * 1.4,
        seed: rand(),
        depth,
        baseSize: (7 + rand() * 19) * depth,
      };
      particles.push(p);
      posArray[i * 3] = p.x;
      posArray[i * 3 + 1] = p.y;
      posArray[i * 3 + 2] = 0;
      seedArray[i] = p.seed;
      sizeArray[i] = p.baseSize;
      rotArray[i] = p.rot;
      alphaArray[i] = 0.5;
    }

    let atlasTex: THREE.CanvasTexture | null = null;
    let quadGeom: THREE.PlaneGeometry | null = null;
    let particleGeom: THREE.BufferGeometry | null = null;
    let photoMaterial: THREE.ShaderMaterial | null = null;
    let particleMaterial: THREE.ShaderMaterial | null = null;

    let posAttr: THREE.BufferAttribute | null = null;
    let rotAttr: THREE.BufferAttribute | null = null;
    let alphaAttr: THREE.BufferAttribute | null = null;

    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: false,
        antialias: false,
        powerPreference: "high-performance",
      });

      atlasTex = createSeasonalParticleAtlas();
      quadGeom = new THREE.PlaneGeometry(2, 2);

      particleGeom = new THREE.BufferGeometry();
      posAttr = new THREE.BufferAttribute(posArray, 3);
      posAttr.setUsage(THREE.DynamicDrawUsage);
      rotAttr = new THREE.BufferAttribute(rotArray, 1);
      rotAttr.setUsage(THREE.DynamicDrawUsage);
      alphaAttr = new THREE.BufferAttribute(alphaArray, 1);
      alphaAttr.setUsage(THREE.DynamicDrawUsage);

      particleGeom.setAttribute("position", posAttr);
      particleGeom.setAttribute("aSeed", new THREE.BufferAttribute(seedArray, 1));
      particleGeom.setAttribute("aSize", new THREE.BufferAttribute(sizeArray, 1));
      particleGeom.setAttribute("aRot", rotAttr);
      particleGeom.setAttribute("aAlpha", alphaAttr);

      photoMaterial = createSeasonalPhotoMaterial(
        placeholders[0],
        placeholders[1],
        placeholders[2],
        placeholders[3]
      );
      particleMaterial = createSeasonalParticleMaterial(atlasTex, dpr);
    } catch {
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      for (const p of placeholders) p.dispose();
      atlasTex?.dispose();
      quadGeom?.dispose();
      particleGeom?.dispose();
      photoMaterial?.dispose();
      particleMaterial?.dispose();
      renderer?.dispose();
      triggerFallback("webgl-init-failed");
      return;
    }

    renderer.setPixelRatio(dpr);
    renderer.setClearColor(0x090b0a, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const backdropMesh = new THREE.Mesh(quadGeom, photoMaterial);
    backdropMesh.frustumCulled = false;
    backdropMesh.renderOrder = 0;
    scene.add(backdropMesh);

    const particlePoints = new THREE.Points(particleGeom, particleMaterial);
    particlePoints.frustumCulled = false;
    particlePoints.renderOrder = 1;
    scene.add(particlePoints);

    const loader = new THREE.TextureLoader();
    const uniformKeys = ["uSpring", "uSummer", "uAutumn", "uWinter"] as const;

    SEASON_URLS.forEach((url, idx) => {
      loader.load(
        url,
        (tex) => {
          if (disposed || !photoMaterial) {
            tex.dispose();
            return;
          }
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.minFilter = THREE.LinearMipmapLinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.wrapS = THREE.ClampToEdgeWrapping;
          tex.wrapT = THREE.ClampToEdgeWrapping;
          tex.generateMipmaps = true;
          tex.needsUpdate = true;

          loadedTextures[idx] = tex;
          photoMaterial.uniforms[uniformKeys[idx]].value = tex;
        },
        undefined,
        () => {
          if (idx === 0) triggerFallback("texture-load-failed");
        }
      );
    });

    let viewportW = Math.max(1, window.innerWidth);
    let viewportH = Math.max(1, window.innerHeight);

    const handleResize = () => {
      if (!renderer || !photoMaterial || !particleMaterial || disposed) return;
      viewportW = Math.max(1, window.innerWidth);
      viewportH = Math.max(1, window.innerHeight);
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(nextDpr);
      renderer.setSize(viewportW, viewportH, false);
      photoMaterial.uniforms.uResolution.value.set(viewportW, viewportH);
      particleMaterial.uniforms.uDpr.value = nextDpr;
    };
    handleResize();
    window.addEventListener("resize", handleResize, { passive: true });

    // Cursor wind vector in NDC space (-1..1)
    let pointerNdcX = 0.5;
    let pointerNdcY = 0.0;
    let pointerVx = 0;
    let pointerVy = 0;
    let pointerActive = false;
    let lastClientX = -1;
    let lastClientY = -1;

    // Ultra-subtle rigid-body branch angular spring (zero lens distortion!)
    let branchAngle = 0;
    let branchAngVel = 0;

    const handlePointerMove = (event: PointerEvent) => {
      const ndcX = (event.clientX / viewportW) * 2 - 1;
      const ndcY = -(event.clientY / viewportH) * 2 + 1;
      pointerNdcX = ndcX;
      pointerNdcY = ndcY;
      pointerActive = true;

      if (lastClientX >= 0) {
        const dx = ((event.clientX - lastClientX) / Math.max(320, viewportW)) * 2.0;
        const dy = -((event.clientY - lastClientY) / Math.max(320, viewportH)) * 2.0;
        pointerVx = THREE.MathUtils.clamp(pointerVx + dx * 28.0, -4.5, 4.5);
        pointerVy = THREE.MathUtils.clamp(pointerVy + dy * 28.0, -4.5, 4.5);
        // Very gentle rigid-body impulse on the whole branch when sweeping across right canopy
        if (ndcX > -0.1) {
          branchAngVel = THREE.MathUtils.clamp(
            branchAngVel + (dx * 0.014 - dy * 0.01),
            -0.032,
            0.032
          );
        }
      }
      lastClientX = event.clientX;
      lastClientY = event.clientY;
    };
    window.addEventListener("pointermove", handlePointerMove, { passive: true });

    let targetSeason = computeScrollSeason();
    let currentSeason = targetSeason;
    let lastReportedSeason = -1;

    const handleScroll = () => {
      targetSeason = computeScrollSeason();
    };
    window.addEventListener("scroll", handleScroll, { passive: true });

    let elapsed = 0;
    let lastNow = performance.now();
    let watchdogStart = lastNow;
    let watchdogFrames = 0;
    let watchdogDone = false;

    const animate = (now: number) => {
      if (
        disposed ||
        !renderer ||
        !photoMaterial ||
        !particleMaterial ||
        !posAttr ||
        !rotAttr ||
        !alphaAttr
      ) {
        return;
      }

      const rawDelta = (now - lastNow) / 1000;
      lastNow = now;
      const delta = Math.min(Math.max(rawDelta, 0.001), 0.05);
      elapsed += delta;

      if (!watchdogDone) {
        watchdogFrames += 1;
        const span = now - watchdogStart;
        if (span >= 3000) {
          watchdogDone = true;
          const avgFps = (watchdogFrames * 1000) / span;
          if (avgFps < 16) {
            triggerFallback(`low-fps-${Math.round(avgFps)}`);
            return;
          }
        }
      }

      targetSeason = computeScrollSeason();
      currentSeason += (targetSeason - currentSeason) * Math.min(1, delta * 5.8);

      if (Math.abs(currentSeason - lastReportedSeason) > 0.012) {
        lastReportedSeason = currentSeason;
        onSeasonChangeRef.current?.(currentSeason);
      }

      // Gentle rigid-body breeze spring on the branch (±0.0075 rad ≈ ±0.43° max -> zero distortion!)
      const ambientTarget =
        Math.sin(elapsed * 0.72) * 0.0042 + Math.cos(elapsed * 1.35) * 0.002;
      const springForce = (ambientTarget - branchAngle) * 7.5;
      branchAngVel = (branchAngVel + springForce * delta) * Math.exp(-delta * 2.8);
      branchAngle = THREE.MathUtils.clamp(branchAngle + branchAngVel * delta, -0.014, 0.014);

      // Decay global cursor velocity impulse
      const cursorDecay = Math.exp(-delta * 7.5);
      const curVx = pointerVx;
      const curVy = pointerVy;
      pointerVx *= cursorDecay;
      pointerVy *= cursorDecay;
      const cursorSpeed = Math.hypot(curVx, curVy);

      // Season-specific particle dynamics
      const winterW = THREE.MathUtils.smoothstep(currentSeason, 2.15, 2.95);
      const autumnW = THREE.MathUtils.smoothstep(currentSeason, 1.18, 1.95) * (1 - winterW);
      const springW = 1 - THREE.MathUtils.smoothstep(currentSeason, 0.15, 0.92);
      const summerW = (1 - springW) * (1 - autumnW) * (1 - winterW);

      const baseGravity =
        springW * 0.11 + summerW * 0.025 + autumnW * 0.22 + winterW * 0.18;
      const baseDriftX =
        -(springW * 0.055 + summerW * 0.018 + autumnW * 0.095 + winterW * 0.04);
      const drag = Math.exp(-delta * (1.85 + summerW * 1.1));
      const aspect = viewportW / Math.max(1, viewportH);

      // Integrate real wind-momentum physics for all 190 seasonal particles
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const p = particles[i];

        // Natural buoyancy/flutter oscillation
        const flutterX = Math.sin(elapsed * (1.1 + p.seed * 1.2) + p.seed * 31.0) * (0.08 + autumnW * 0.12);
        const flutterY = Math.cos(elapsed * (0.9 + p.seed) + p.seed * 19.0) * (0.04 + summerW * 0.06);

        // Relax gently toward natural seasonal wind velocity
        const targetVx = (baseDriftX + flutterX * 0.5) * p.depth;
        const targetVy = (-baseGravity + flutterY * 0.5) * p.depth;
        p.vx = THREE.MathUtils.lerp(targetVx, p.vx, drag);
        p.vy = THREE.MathUtils.lerp(targetVy, p.vy, drag);

        // Apply directional cursor wind wake (particles physically surf along cursor direction!)
        if (pointerActive && cursorSpeed > 0.02) {
          const dx = (p.x - pointerNdcX) * aspect;
          const dy = p.y - pointerNdcY;
          const distSq = dx * dx + dy * dy;
          const radius = 0.58;
          if (distSq < radius * radius) {
            const falloff = Math.exp(-distSq * 6.5) * p.depth;
            // Push directly along cursor movement vector + gentle turbulent curl swirl
            const curlX = -dy * cursorSpeed * 0.45;
            const curlY = dx * cursorSpeed * 0.45;
            p.vx += (curVx * 1.15 + curlX) * falloff * delta * 14.0;
            p.vy += (curVy * 1.15 + curlY) * falloff * delta * 14.0;
            p.vRot += (curVx - curVy) * falloff * delta * 12.0;
          }
        }

        // Clamp extreme velocities so particles remain graceful and cinema-smooth
        const speed = Math.hypot(p.vx, p.vy);
        if (speed > 2.4) {
          const s = 2.4 / speed;
          p.vx *= s;
          p.vy *= s;
        }

        p.x += p.vx * delta;
        p.y += p.vy * delta;
        p.vRot = THREE.MathUtils.lerp((p.seed - 0.5) * 1.5, p.vRot, Math.exp(-delta * 2.2));
        p.rot += p.vRot * delta;

        // Respawn cleanly along the right canopy / upper sky when leaving screen
        if (p.y < -1.2 || p.y > 1.25 || p.x < -1.25 || p.x > 1.25) {
          if (winterW > 0.45) {
            p.x = -1.1 + ((p.seed * 7.3 + elapsed * 0.31) % 1) * 2.25;
            p.y = 1.15;
          } else {
            // Spawn naturally near the right-side blossoms/foliage canopy
            p.x = -0.15 + ((p.seed * 5.7 + elapsed * 0.23) % 1) * 1.28;
            p.y = -0.3 + ((p.seed * 11.3 + elapsed * 0.17) % 1) * 1.42;
          }
          p.vx = baseDriftX * p.depth;
          p.vy = -baseGravity * p.depth;
        }

        posArray[i * 3] = p.x;
        posArray[i * 3 + 1] = p.y;
        rotArray[i] = p.rot;

        // Soft fade near viewport edges & subtle concentration near canopy (wider in winter snow)
        const edgeX = 1 - THREE.MathUtils.smoothstep(Math.abs(p.x), 0.92, 1.2);
        const edgeY = 1 - THREE.MathUtils.smoothstep(Math.abs(p.y), 0.88, 1.2);
        const canopyFade = THREE.MathUtils.lerp(
          THREE.MathUtils.smoothstep(p.x, -0.95, 0.18),
          1.0,
          winterW * 0.85
        );
        const shimmer = 0.62 + 0.38 * Math.sin(elapsed * 1.5 + p.seed * 20.0);
        alphaArray[i] =
          edgeX *
          edgeY *
          canopyFade *
          shimmer *
          THREE.MathUtils.lerp(0.54, 0.86, Math.min(1, winterW + autumnW * 0.45));
      }

      posAttr.needsUpdate = true;
      rotAttr.needsUpdate = true;
      alphaAttr.needsUpdate = true;

      photoMaterial.uniforms.uTime.value = elapsed;
      photoMaterial.uniforms.uSeason.value = currentSeason;
      photoMaterial.uniforms.uBranchAngle.value = branchAngle;
      particleMaterial.uniforms.uSeason.value = currentSeason;

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(animate);
    };

    const handleVisibility = () => {
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!disposed && !fallbackTriggered && rafId === 0) {
        lastNow = performance.now();
        watchdogStart = lastNow;
        watchdogFrames = 0;
        rafId = window.requestAnimationFrame(animate);
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("scroll", handleScroll);
      canvas.removeEventListener("webglcontextlost", handleContextLost);

      scene.remove(backdropMesh, particlePoints);
      for (const p of placeholders) p.dispose();
      for (const tex of loadedTextures) tex?.dispose();
      atlasTex?.dispose();
      quadGeom?.dispose();
      particleGeom?.dispose();
      photoMaterial?.dispose();
      particleMaterial?.dispose();
      renderer?.dispose();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="block h-full w-full"
    />
  );
}

export function LivingTree3D(props: LivingTree3DProps) {
  return (
    <WebGLErrorBoundary onError={props.onFallback}>
      <LivingTree3DCanvas {...props} />
    </WebGLErrorBoundary>
  );
}
