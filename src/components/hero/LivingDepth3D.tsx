"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { TimelapseVideoSources } from "@/lib/timelapse";
import { createSeasonalParticleAtlas } from "./botanicalTextures";
import {
  createDepthBackdropMaterial,
  createDepthOccludedParticleMaterial,
  type DepthSeasonTextures,
} from "./depthShader";
import { computeScrollSeason } from "./seasonScroll";

export interface LivingDepth3DProps {
  videoSources: TimelapseVideoSources;
  parallaxStrength?: number;
  onFallback: () => void;
}

interface DepthParticleState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  seed: number;
  /** Normalized scene depth [0.15, 0.98]: < branch depth weaves behind, > passes in front */
  depth: number;
  baseSize: number;
}

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const PARTICLE_COUNT = 170;
const MAX_PARALLAX = 0.016;

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function loadTexture(
  loader: THREE.TextureLoader,
  url: string,
  colorSpace: THREE.ColorSpace
): Promise<THREE.Texture> {
  return new Promise((resolve, reject) => {
    loader.load(
      url,
      (tex) => {
        tex.colorSpace = colorSpace;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = false;
        resolve(tex);
      },
      undefined,
      () => reject(new Error(`Failed to load texture: ${url}`))
    );
  });
}

/**
 * Version 3 — Demon_DN Spatial Depth-3D (Variant 3A):
 * Single WebGL2 context, 2 draw calls:
 * 1. 3-step relief stereo parallax across 4 photorealistic seasonal plates + depth map(s),
 *    strictly capped <= 0.016 with zero watery lens warping.
 * 2. 170 cursor-wind particles with per-particle depth [0.15..0.98] occluded cleanly
 *    behind and in front of blossoms, apples, and branches.
 * Includes an FPS watchdog and context-loss guard that fall back cleanly to V2.
 */
export function LivingDepth3D({
  videoSources,
  parallaxStrength = 0.014,
  onFallback,
}: LivingDepth3DProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fallbackRef = useRef(onFallback);
  fallbackRef.current = onFallback;

  const [ready, setReady] = useState(false);

  const clampedParallax = Math.min(MAX_PARALLAX, Math.max(0, parallaxStrength));
  const useSeasonalDepth = videoSources.seasonalDepthMaps;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let disposed = false;
    let rafId = 0;
    let renderer: THREE.WebGLRenderer | null = null;
    let backdropGeom: THREE.PlaneGeometry | null = null;
    let backdropMat: THREE.ShaderMaterial | null = null;
    let particleGeom: THREE.BufferGeometry | null = null;
    let particleMat: THREE.ShaderMaterial | null = null;
    let atlasTex: THREE.CanvasTexture | null = null;
    const loadedTextures: THREE.Texture[] = [];

    const triggerFallback = () => {
      if (!disposed) {
        fallbackRef.current();
      }
    };

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      triggerFallback();
    };
    canvas.addEventListener("webglcontextlost", handleContextLost, false);

    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: false,
        antialias: false,
        powerPreference: "high-performance",
      });
      if (!renderer.capabilities.isWebGL2) {
        renderer.dispose();
        renderer = null;
        triggerFallback();
        return () => {
          canvas.removeEventListener("webglcontextlost", handleContextLost);
        };
      }
    } catch {
      triggerFallback();
      return () => {
        canvas.removeEventListener("webglcontextlost", handleContextLost);
      };
    }

    const dprInitial = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dprInitial);
    renderer.setClearColor(0x05070a, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const rand = mulberry32(20261209);
    const particles: DepthParticleState[] = [];
    const posArray = new Float32Array(PARTICLE_COUNT * 3);
    const seedArray = new Float32Array(PARTICLE_COUNT);
    const sizeArray = new Float32Array(PARTICLE_COUNT);
    const rotArray = new Float32Array(PARTICLE_COUNT);
    const alphaArray = new Float32Array(PARTICLE_COUNT);
    const depthArray = new Float32Array(PARTICLE_COUNT);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      // Stratified depth layers: rear (~40%), mid-canopy (~30%), foreground (~30%)
      const lane = rand();
      const depth =
        lane < 0.4
          ? 0.15 + rand() * 0.43
          : lane < 0.7
            ? 0.58 + rand() * 0.24
            : 0.82 + rand() * 0.16;

      const motionScale = 0.55 + depth * 0.75;
      const p: DepthParticleState = {
        x: -1.15 + rand() * 2.35,
        y: -1.15 + rand() * 2.35,
        vx: (-0.02 - rand() * 0.04) * motionScale,
        vy: (-0.04 - rand() * 0.08) * motionScale,
        rot: rand() * Math.PI * 2,
        vRot: (rand() - 0.5) * 1.4,
        seed: rand(),
        depth,
        baseSize: 9 + rand() * 17,
      };
      particles.push(p);
      posArray[i * 3] = p.x;
      posArray[i * 3 + 1] = p.y;
      posArray[i * 3 + 2] = 0;
      seedArray[i] = p.seed;
      sizeArray[i] = p.baseSize;
      rotArray[i] = p.rot;
      alphaArray[i] = 0.5;
      depthArray[i] = p.depth;
    }

    let viewportW = Math.max(1, window.innerWidth);
    let viewportH = Math.max(1, window.innerHeight);
    const resolutionVec = new THREE.Vector2(viewportW, viewportH);
    const bufferResVec = new THREE.Vector2(
      viewportW * dprInitial,
      viewportH * dprInitial
    );

    const handleResize = () => {
      if (!renderer || disposed) return;
      viewportW = Math.max(1, window.innerWidth);
      viewportH = Math.max(1, window.innerHeight);
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(nextDpr);
      renderer.setSize(viewportW, viewportH, false);
      resolutionVec.set(viewportW, viewportH);
      bufferResVec.set(viewportW * nextDpr, viewportH * nextDpr);
      if (backdropMat) {
        backdropMat.uniforms.uResolution.value.copy(resolutionVec);
      }
      if (particleMat) {
        particleMat.uniforms.uResolution.value.copy(resolutionVec);
        particleMat.uniforms.uBufferResolution.value.copy(bufferResVec);
        particleMat.uniforms.uDpr.value = nextDpr;
      }
    };
    window.addEventListener("resize", handleResize, { passive: true });

    let pointerSmoothX = 0;
    let pointerSmoothY = 0;
    let targetPointerX = 0;
    let targetPointerY = 0;
    let pointerNdcX = 0.5;
    let pointerNdcY = 0;
    let pointerVx = 0;
    let pointerVy = 0;
    let pointerActive = false;
    let lastClientX = -1;
    let lastClientY = -1;

    const handlePointerMove = (event: PointerEvent) => {
      targetPointerX = event.clientX / Math.max(1, viewportW) - 0.5;
      targetPointerY = event.clientY / Math.max(1, viewportH) - 0.5;
      pointerNdcX = (event.clientX / Math.max(1, viewportW)) * 2 - 1;
      pointerNdcY = -(event.clientY / Math.max(1, viewportH)) * 2 + 1;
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

    let posAttr: THREE.BufferAttribute | null = null;
    let rotAttr: THREE.BufferAttribute | null = null;
    let alphaAttr: THREE.BufferAttribute | null = null;
    let currentSeason = computeScrollSeason();
    let elapsed = 0;
    let lastNow = performance.now();
    let slowFrames = 0;
    let warmupFrames = 0;

    const animate = (now: number) => {
      if (
        disposed ||
        !renderer ||
        !backdropMat ||
        !particleMat ||
        !posAttr ||
        !rotAttr ||
        !alphaAttr
      ) {
        return;
      }

      const rawDt = (now - lastNow) / 1000;
      const delta = Math.min(Math.max(rawDt, 0.001), 0.05);
      lastNow = now;
      elapsed += delta;

      // FPS Watchdog: fall back gracefully to V2 if GPU sustains < 22 FPS after warmup
      if (!document.hidden) {
        warmupFrames += 1;
        if (warmupFrames > 45) {
          if (rawDt > 0.048) {
            slowFrames += 1;
            if (slowFrames >= 38) {
              triggerFallback();
              return;
            }
          } else {
            slowFrames = Math.max(0, slowFrames - 2);
          }
        }
      }

      const targetSeason = computeScrollSeason();
      currentSeason += (targetSeason - currentSeason) * Math.min(1, delta * 6.5);

      const ptrLerp = Math.min(1, delta * 5.2);
      pointerSmoothX += (targetPointerX - pointerSmoothX) * ptrLerp;
      pointerSmoothY += (targetPointerY - pointerSmoothY) * ptrLerp;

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
        const speedDepth = 0.55 + p.depth * 0.72;
        const flutterX =
          Math.sin(elapsed * (1.1 + p.seed * 1.2) + p.seed * 31.0) *
          (0.08 + autumnW * 0.12);
        const flutterY =
          Math.cos(elapsed * (0.9 + p.seed) + p.seed * 19.0) *
          (0.04 + summerW * 0.06);

        const targetVx = (baseDriftX + flutterX * 0.5) * speedDepth;
        const targetVy = (-baseGravity + flutterY * 0.5) * speedDepth;
        p.vx = THREE.MathUtils.lerp(targetVx, p.vx, drag);
        p.vy = THREE.MathUtils.lerp(targetVy, p.vy, drag);

        if (pointerActive && cursorSpeed > 0.02) {
          const dx = (p.x - pointerNdcX) * aspect;
          const dy = p.y - pointerNdcY;
          const distSq = dx * dx + dy * dy;
          if (distSq < 0.34) {
            const falloff = Math.exp(-distSq * 6.5) * speedDepth;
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
        p.vRot = THREE.MathUtils.lerp(
          (p.seed - 0.5) * 1.5,
          p.vRot,
          Math.exp(-delta * 2.2)
        );
        p.rot += p.vRot * delta;

        if (p.y < -1.2 || p.y > 1.25 || p.x < -1.25 || p.x > 1.25) {
          if (winterW > 0.45) {
            p.x = -1.1 + ((p.seed * 7.3 + elapsed * 0.31) % 1) * 2.25;
            p.y = 1.15;
          } else {
            p.x = -0.15 + ((p.seed * 5.7 + elapsed * 0.23) % 1) * 1.28;
            p.y = -0.3 + ((p.seed * 11.3 + elapsed * 0.17) % 1) * 1.42;
          }
          p.vx = baseDriftX * speedDepth;
          p.vy = -baseGravity * speedDepth;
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
        const shimmer = 0.64 + 0.36 * Math.sin(elapsed * 1.5 + p.seed * 20.0);
        alphaArray[i] =
          edgeX *
          edgeY *
          canopyFade *
          shimmer *
          THREE.MathUtils.lerp(0.56, 0.88, Math.min(1, winterW + autumnW * 0.45));
      }

      posAttr.needsUpdate = true;
      rotAttr.needsUpdate = true;
      alphaAttr.needsUpdate = true;

      backdropMat.uniforms.uSeason.value = currentSeason;
      backdropMat.uniforms.uPointer.value.set(pointerSmoothX, pointerSmoothY);

      particleMat.uniforms.uSeason.value = currentSeason;
      particleMat.uniforms.uPointer.value.set(pointerSmoothX, pointerSmoothY);

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(animate);
    };

    const handleVisibility = () => {
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!disposed && rafId === 0 && backdropMat) {
        lastNow = performance.now();
        slowFrames = 0;
        rafId = window.requestAnimationFrame(animate);
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    const loader = new THREE.TextureLoader();

    const loadAllTextures = async () => {
      try {
        const [spring, summer, autumn, winter] = await Promise.all([
          loadTexture(loader, `${BASE_PATH}/seasons/spring.webp`, THREE.NoColorSpace),
          loadTexture(loader, `${BASE_PATH}/seasons/summer.webp`, THREE.NoColorSpace),
          loadTexture(loader, `${BASE_PATH}/seasons/autumn.webp`, THREE.NoColorSpace),
          loadTexture(loader, `${BASE_PATH}/seasons/winter.webp`, THREE.NoColorSpace),
        ]);
        loadedTextures.push(spring, summer, autumn, winter);

        let depth0: THREE.Texture;
        let depth1: THREE.Texture;
        let depth2: THREE.Texture;
        let depth3: THREE.Texture;

        if (useSeasonalDepth) {
          const [d0, d1, d2, d3] = await Promise.all([
            loadTexture(loader, `${BASE_PATH}/seasons/depth-spring.webp`, THREE.NoColorSpace),
            loadTexture(loader, `${BASE_PATH}/seasons/depth-summer.webp`, THREE.NoColorSpace),
            loadTexture(loader, `${BASE_PATH}/seasons/depth-autumn.webp`, THREE.NoColorSpace),
            loadTexture(loader, `${BASE_PATH}/seasons/depth-winter.webp`, THREE.NoColorSpace),
          ]);
          loadedTextures.push(d0, d1, d2, d3);
          depth0 = d0;
          depth1 = d1;
          depth2 = d2;
          depth3 = d3;
        } else {
          const unifiedDepth = await loadTexture(
            loader,
            `${BASE_PATH}/seasons/depth.webp`,
            THREE.NoColorSpace
          );
          loadedTextures.push(unifiedDepth);
          depth0 = unifiedDepth;
          depth1 = unifiedDepth;
          depth2 = unifiedDepth;
          depth3 = unifiedDepth;
        }

        if (disposed || !renderer) {
          for (const tex of loadedTextures) tex.dispose();
          loadedTextures.length = 0;
          return;
        }

        const textures: DepthSeasonTextures = {
          spring,
          summer,
          autumn,
          winter,
          depth0,
          depth1,
          depth2,
          depth3,
        };

        // Draw call 1: 2.5D stereo depth backdrop
        backdropGeom = new THREE.PlaneGeometry(2, 2);
        backdropMat = createDepthBackdropMaterial(
          textures,
          resolutionVec,
          clampedParallax
        );
        const backdropMesh = new THREE.Mesh(backdropGeom, backdropMat);
        backdropMesh.frustumCulled = false;
        backdropMesh.renderOrder = 0;
        scene.add(backdropMesh);

        // Draw call 2: 170 depth-occluded seasonal wind particles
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
        particleGeom.setAttribute("aDepth", new THREE.BufferAttribute(depthArray, 1));

        particleMat = createDepthOccludedParticleMaterial(
          atlasTex,
          textures,
          resolutionVec,
          bufferResVec,
          Math.min(window.devicePixelRatio || 1, 2),
          clampedParallax
        );
        const points = new THREE.Points(particleGeom, particleMat);
        points.frustumCulled = false;
        points.renderOrder = 1;
        scene.add(points);

        handleResize();
        lastNow = performance.now();
        renderer.render(scene, camera);
        setReady(true);
        rafId = window.requestAnimationFrame(animate);
      } catch {
        triggerFallback();
      }
    };

    void loadAllTextures();

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("pointermove", handlePointerMove);
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      scene.clear();
      backdropGeom?.dispose();
      backdropMat?.dispose();
      particleGeom?.dispose();
      particleMat?.dispose();
      atlasTex?.dispose();
      for (const tex of loadedTextures) tex.dispose();
      loadedTextures.length = 0;
      renderer?.dispose();
    };
  }, [clampedParallax, useSeasonalDepth]);

  return (
    <div
      aria-hidden="true"
      className="relative h-full w-full overflow-hidden bg-[var(--bg)]"
    >
      {/* Instant static first-paint plate while WebGL2 textures decode (~40ms) */}
      <div
        className="absolute inset-0 bg-cover bg-right bg-no-repeat transition-opacity duration-300"
        style={{
          backgroundImage: `url(${BASE_PATH}/seasons/spring.webp)`,
          opacity: ready ? 0 : 1,
        }}
      />
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 block h-full w-full"
      />
    </div>
  );
}
