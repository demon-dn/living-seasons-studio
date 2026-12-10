"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { createSeasonalParticleAtlas } from "./botanicalTextures";
import { createSeasonalParticleMaterial } from "./particleShader";
import { computeScrollSeason } from "./seasonScroll";

interface ParticleState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  seed: number;
  depth: number;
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

const PARTICLE_COUNT = 170;

/**
 * Transparent WebGL2 directional cursor-wind particle overlay layered directly on top
 * of Version 2 (Demon_DN Scroll-Scrubbing Video) so petals, golden bokeh, autumn leaves,
 * and snowflakes physically surf along the user's cursor vector over the scrubbed film.
 */
export function SeasonalParticlesLayer() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let rafId = 0;
    let disposed = false;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const rand = mulberry32(20261209);
    const particles: ParticleState[] = [];
    const posArray = new Float32Array(PARTICLE_COUNT * 3);
    const seedArray = new Float32Array(PARTICLE_COUNT);
    const sizeArray = new Float32Array(PARTICLE_COUNT);
    const rotArray = new Float32Array(PARTICLE_COUNT);
    const alphaArray = new Float32Array(PARTICLE_COUNT);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const depth = 0.4 + rand() * 0.9;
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
    let particleGeom: THREE.BufferGeometry | null = null;
    let particleMaterial: THREE.ShaderMaterial | null = null;
    let posAttr: THREE.BufferAttribute | null = null;
    let rotAttr: THREE.BufferAttribute | null = null;
    let alphaAttr: THREE.BufferAttribute | null = null;

    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: false,
        powerPreference: "high-performance",
      });
      atlasTex = createSeasonalParticleAtlas();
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

      particleMaterial = createSeasonalParticleMaterial(atlasTex, dpr);
    } catch {
      atlasTex?.dispose();
      particleGeom?.dispose();
      particleMaterial?.dispose();
      renderer?.dispose();
      return;
    }

    renderer.setPixelRatio(dpr);
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const points = new THREE.Points(particleGeom, particleMaterial);
    points.frustumCulled = false;
    scene.add(points);

    let viewportW = Math.max(1, window.innerWidth);
    let viewportH = Math.max(1, window.innerHeight);

    const handleResize = () => {
      if (!renderer || !particleMaterial || disposed) return;
      viewportW = Math.max(1, window.innerWidth);
      viewportH = Math.max(1, window.innerHeight);
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(nextDpr);
      renderer.setSize(viewportW, viewportH, false);
      particleMaterial.uniforms.uDpr.value = nextDpr;
    };
    handleResize();
    window.addEventListener("resize", handleResize, { passive: true });

    let pointerNdcX = 0.5;
    let pointerNdcY = 0;
    let pointerVx = 0;
    let pointerVy = 0;
    let pointerActive = false;
    let lastClientX = -1;
    let lastClientY = -1;

    const handlePointerMove = (event: PointerEvent) => {
      pointerNdcX = (event.clientX / viewportW) * 2 - 1;
      pointerNdcY = -(event.clientY / viewportH) * 2 + 1;
      pointerActive = true;

      if (lastClientX >= 0) {
        const dx = ((event.clientX - lastClientX) / Math.max(320, viewportW)) * 2.0;
        const dy = -((event.clientY - lastClientY) / Math.max(320, viewportH)) * 2.0;
        pointerVx = THREE.MathUtils.clamp(pointerVx + dx * 28.0, -4.5, 4.5);
        pointerVy = THREE.MathUtils.clamp(pointerVy + dy * 28.0, -4.5, 4.5);
      }
      lastClientX = event.clientX;
      lastClientY = event.clientY;
    };
    window.addEventListener("pointermove", handlePointerMove, { passive: true });

    let currentSeason = computeScrollSeason();
    let elapsed = 0;
    let lastNow = performance.now();

    const animate = (now: number) => {
      if (disposed || !renderer || !particleMaterial || !posAttr || !rotAttr || !alphaAttr) {
        return;
      }

      const delta = Math.min(Math.max((now - lastNow) / 1000, 0.001), 0.05);
      lastNow = now;
      elapsed += delta;

      const targetSeason = computeScrollSeason();
      currentSeason += (targetSeason - currentSeason) * Math.min(1, delta * 5.8);

      const curVx = pointerVx;
      const curVy = pointerVy;
      const decay = Math.exp(-delta * 7.5);
      pointerVx *= decay;
      pointerVy *= decay;
      const cursorSpeed = Math.hypot(curVx, curVy);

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

      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const p = particles[i];
        const flutterX = Math.sin(elapsed * (1.1 + p.seed * 1.2) + p.seed * 31.0) * (0.08 + autumnW * 0.12);
        const flutterY = Math.cos(elapsed * (0.9 + p.seed) + p.seed * 19.0) * (0.04 + summerW * 0.06);

        const targetVx = (baseDriftX + flutterX * 0.5) * p.depth;
        const targetVy = (-baseGravity + flutterY * 0.5) * p.depth;
        p.vx = THREE.MathUtils.lerp(targetVx, p.vx, drag);
        p.vy = THREE.MathUtils.lerp(targetVy, p.vy, drag);

        if (pointerActive && cursorSpeed > 0.02) {
          const dx = (p.x - pointerNdcX) * aspect;
          const dy = p.y - pointerNdcY;
          const distSq = dx * dx + dy * dy;
          if (distSq < 0.34) {
            const falloff = Math.exp(-distSq * 6.5) * p.depth;
            const curlX = -dy * cursorSpeed * 0.45;
            const curlY = dx * cursorSpeed * 0.45;
            p.vx += (curVx * 1.15 + curlX) * falloff * delta * 14.0;
            p.vy += (curVy * 1.15 + curlY) * falloff * delta * 14.0;
            p.vRot += (curVx - curVy) * falloff * delta * 12.0;
          }
        }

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

        if (p.y < -1.2 || p.y > 1.25 || p.x < -1.25 || p.x > 1.25) {
          if (winterW > 0.45) {
            p.x = -1.1 + ((p.seed * 7.3 + elapsed * 0.31) % 1) * 2.25;
            p.y = 1.15;
          } else {
            p.x = -0.15 + ((p.seed * 5.7 + elapsed * 0.23) % 1) * 1.28;
            p.y = -0.3 + ((p.seed * 11.3 + elapsed * 0.17) % 1) * 1.42;
          }
          p.vx = baseDriftX * p.depth;
          p.vy = -baseGravity * p.depth;
        }

        posArray[i * 3] = p.x;
        posArray[i * 3 + 1] = p.y;
        rotArray[i] = p.rot;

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
      } else if (!disposed && rafId === 0) {
        lastNow = performance.now();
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
      scene.remove(points);
      atlasTex?.dispose();
      particleGeom?.dispose();
      particleMaterial?.dispose();
      renderer?.dispose();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 block h-full w-full"
    />
  );
}
