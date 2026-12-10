"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export interface GlbKeyframeConfig {
  stage: number;
  camPos: [number, number, number];
  rotY: number;
  rotX: number;
  lightColor: string;
}

export interface GlbStageSceneConfig {
  version?: number;
  engine?: string;
  bgColor: string;
  glb3d: {
    modelSrc: string;
    posterSrc?: string;
    hdriPreset?: "studio-seasons" | "spring-gold" | "summer-day" | "autumn-amber" | "winter-silver";
    dracoDecoderPath?: string;
    cursorTiltDeg?: number;
    autoBreath?: boolean;
    keyframes: [GlbKeyframeConfig, GlbKeyframeConfig, GlbKeyframeConfig, GlbKeyframeConfig];
  };
}

export interface GlbStageBackdropProps {
  config: GlbStageSceneConfig;
  sectionIds?: [string, string, string, string];
  className?: string;
}

const DEFAULT_KEYFRAMES: [
  GlbKeyframeConfig,
  GlbKeyframeConfig,
  GlbKeyframeConfig,
  GlbKeyframeConfig,
] = [
  { stage: 0, camPos: [0, 0.2, 3.2], rotY: -0.25, rotX: 0.05, lightColor: "#ffe6c7" },
  { stage: 1, camPos: [0.2, 0.1, 2.9], rotY: 0.15, rotX: 0.02, lightColor: "#fff1d0" },
  { stage: 2, camPos: [-0.15, 0.0, 2.75], rotY: 0.55, rotX: -0.04, lightColor: "#ff9d52" },
  { stage: 3, camPos: [0, 0.15, 3.3], rotY: 0.95, rotX: 0.08, lightColor: "#c9e2ff" },
];

const SOFTWARE_RENDERER_RE = /SwiftShader|llvmpipe|Software|Microsoft Basic Render/i;

function computeScrollStage(sectionIds?: [string, string, string, string]): number {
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

function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const mat of mats) {
      for (const value of Object.values(mat)) {
        if (value instanceof THREE.Texture) {
          value.dispose();
        }
      }
      mat.dispose();
    }
  });
}

function isSafeModelUrl(raw: string): boolean {
  if (!raw) return false;
  if (raw.startsWith("/") || raw.startsWith("./") || raw.startsWith("../")) return true;
  try {
    const parsed = new URL(raw);
    return (
      parsed.protocol === "https:" ||
      (parsed.protocol === "http:" &&
        (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost"))
    );
  } catch {
    return false;
  }
}

/**
 * Reusable React/Next.js component for Variant 3B (Demon_DN GLB Stage).
 * Consumes scene.json v3 ("glb3d"), loads a .glb asset (with optional Draco decoding),
 * generates procedural studio HDRI lighting via PMREMGenerator + RoomEnvironment,
 * interpolates 4 scroll camera/light keyframes, adds spring cursor tilt,
 * and falls back cleanly to posterSrc on reduced-motion, software GPU, load failure, or low FPS.
 */
export function GlbStageBackdrop({
  config,
  sectionIds,
  className = "",
}: GlbStageBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [usePosterFallback, setUsePosterFallback] = useState(false);
  const [modelReady, setModelReady] = useState(false);

  const glbCfg = config.glb3d;
  const posterSrc = glbCfg.posterSrc || "/seasons/spring.webp";

  useEffect(() => {
    if (typeof window === "undefined") return;
    const reduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || !isSafeModelUrl(glbCfg.modelSrc)) {
      setUsePosterFallback(true);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    let disposed = false;
    let rafId = 0;
    let renderer: THREE.WebGLRenderer | null = null;
    let pmrem: THREE.PMREMGenerator | null = null;
    let envRT: THREE.WebGLRenderTarget | null = null;
    let draco: DRACOLoader | null = null;
    let modelRoot: THREE.Object3D | null = null;

    const failToPoster = () => {
      if (!disposed) setUsePosterFallback(true);
    };

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      failToPoster();
    };
    canvas.addEventListener("webglcontextlost", onContextLost, false);

    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
      const glCtx = renderer.getContext();
      const dbg = glCtx.getExtension("WEBGL_debug_renderer_info");
      if (dbg) {
        const name = String(glCtx.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? "");
        if (SOFTWARE_RENDERER_RE.test(name)) {
          renderer.dispose();
          renderer = null;
          failToPoster();
          return () => canvas.removeEventListener("webglcontextlost", onContextLost);
        }
      }
    } catch {
      failToPoster();
      return () => canvas.removeEventListener("webglcontextlost", onContextLost);
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      36,
      Math.max(1, window.innerWidth) / Math.max(1, window.innerHeight),
      0.1,
      100
    );

    pmrem = new THREE.PMREMGenerator(renderer);
    envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;

    const keyLight = new THREE.DirectionalLight(0xffe6c7, 2.2);
    keyLight.position.set(3.2, 4.0, 3.6);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xc9e2ff, 1.35);
    rimLight.position.set(-3.5, 1.8, -2.6);
    scene.add(rimLight);

    const fillLight = new THREE.HemisphereLight(0xf6f3ec, 0x0b1017, 0.75);
    scene.add(fillLight);

    const pivotGroup = new THREE.Group();
    scene.add(pivotGroup);

    const keyframes =
      glbCfg.keyframes && glbCfg.keyframes.length === 4
        ? glbCfg.keyframes
        : DEFAULT_KEYFRAMES;

    const camCurve = new THREE.CatmullRomCurve3(
      keyframes.map((k) => new THREE.Vector3(k.camPos[0], k.camPos[1], k.camPos[2]))
    );
    const keyColors = keyframes.map((k) => new THREE.Color(k.lightColor || "#ffe6c7"));
    const tmpColor = new THREE.Color();
    const tmpCamPos = new THREE.Vector3();

    const loader = new GLTFLoader();
    if (glbCfg.dracoDecoderPath) {
      draco = new DRACOLoader();
      draco.setDecoderPath(glbCfg.dracoDecoderPath);
      loader.setDRACOLoader(draco);
    }

    loader.load(
      glbCfg.modelSrc,
      (gltf) => {
        if (disposed) {
          disposeObject3D(gltf.scene);
          return;
        }
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const scale = 2.0 / maxDim;
        root.scale.setScalar(scale);
        root.position.sub(center.multiplyScalar(scale));
        pivotGroup.add(root);
        modelRoot = root;
        setModelReady(true);
      },
      undefined,
      () => failToPoster()
    );

    const handleResize = () => {
      if (!renderer || disposed) return;
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h, false);
    };
    handleResize();
    window.addEventListener("resize", handleResize, { passive: true });

    let ptrX = 0;
    let ptrY = 0;
    let smoothPtrX = 0;
    let smoothPtrY = 0;
    const onPointerMove = (e: PointerEvent) => {
      ptrX = e.clientX / Math.max(1, window.innerWidth) - 0.5;
      ptrY = e.clientY / Math.max(1, window.innerHeight) - 0.5;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    const maxTiltRad = ((glbCfg.cursorTiltDeg ?? 6.0) * Math.PI) / 180;
    const autoBreath = glbCfg.autoBreath !== false;

    let currentStage = computeScrollStage(sectionIds);
    let elapsed = 0;
    let lastNow = performance.now();
    let warmup = 0;
    let slowFrames = 0;

    const animate = (now: number) => {
      if (disposed || !renderer) return;
      const rawDt = (now - lastNow) / 1000;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      lastNow = now;
      elapsed += dt;

      if (!document.hidden && modelRoot) {
        warmup += 1;
        if (warmup > 45) {
          if (rawDt > 0.05) {
            slowFrames += 1;
            if (slowFrames >= 38) {
              failToPoster();
              return;
            }
          } else {
            slowFrames = Math.max(0, slowFrames - 2);
          }
        }
      }

      const targetStage = computeScrollStage(sectionIds);
      currentStage += (targetStage - currentStage) * Math.min(1, dt * 6.0);
      smoothPtrX += (ptrX - smoothPtrX) * Math.min(1, dt * 5.0);
      smoothPtrY += (ptrY - smoothPtrY) * Math.min(1, dt * 5.0);

      const u = THREE.MathUtils.clamp(currentStage / 3, 0, 1);
      camCurve.getPoint(u, tmpCamPos);
      camera.position.copy(tmpCamPos);
      camera.lookAt(0, 0, 0);

      const segIdx = Math.min(2, Math.floor(currentStage));
      const segT = THREE.MathUtils.smoothstep(currentStage - segIdx, 0, 1);
      const k0 = keyframes[segIdx];
      const k1 = keyframes[segIdx + 1];

      const breathY = autoBreath ? Math.sin(elapsed * 0.9) * 0.035 : 0;
      const breathRot = autoBreath ? Math.sin(elapsed * 0.65) * 0.03 : 0;

      pivotGroup.position.y = breathY;
      pivotGroup.rotation.y =
        THREE.MathUtils.lerp(k0.rotY, k1.rotY, segT) +
        smoothPtrX * maxTiltRad * 1.4 +
        breathRot;
      pivotGroup.rotation.x =
        THREE.MathUtils.lerp(k0.rotX, k1.rotX, segT) + smoothPtrY * maxTiltRad;

      tmpColor.copy(keyColors[segIdx]).lerp(keyColors[segIdx + 1], segT);
      keyLight.color.copy(tmpColor);

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      if (modelRoot) {
        pivotGroup.remove(modelRoot);
        disposeObject3D(modelRoot);
      }
      draco?.dispose();
      envRT?.dispose();
      pmrem?.dispose();
      renderer?.dispose();
    };
  }, [config, glbCfg, sectionIds]);

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-0 overflow-hidden ${className}`}
      style={{ backgroundColor: config.bgColor }}
    >
      <div
        className="absolute inset-0 bg-cover bg-right bg-no-repeat transition-opacity duration-500"
        style={{
          backgroundImage: `url(${posterSrc})`,
          opacity: usePosterFallback || !modelReady ? 1 : 0,
        }}
      />
      {!usePosterFallback ? (
        <canvas ref={canvasRef} className="block h-full w-full" />
      ) : null}
    </div>
  );
}
