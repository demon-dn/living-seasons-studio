"use client";

import { useEffect, useRef, useState } from "react";
import { computeScrollSeason } from "./seasonScroll";
import { SeasonalParticlesLayer } from "./SeasonalParticlesLayer";
import type { TimelapseVideoSources } from "@/lib/timelapse";

export interface LivingVideoScrubProps {
  videoSources: TimelapseVideoSources;
  reducedMotion?: boolean;
  enableParticles?: boolean;
}

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const CINEMA_PLATES = [
  { id: "spring", src: `${BASE_PATH}/seasons/spring.webp` },
  { id: "summer", src: `${BASE_PATH}/seasons/summer.webp` },
  { id: "autumn", src: `${BASE_PATH}/seasons/autumn.webp` },
  { id: "winter", src: `${BASE_PATH}/seasons/winter.webp` },
] as const;

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Version 2 — Demon_DN Scroll-Scrubbing 4-Season Cinema Engine:
 * 1. Automatically scrubs a real all-keyframe AI timelapse video (/seasons/timelapse.webm or .mp4)
 *    directly via page scroll with damped spring currentTime seeking + seeking-lock guard.
 * 2. When timelapse video is not yet placed in public/seasons/, runs the built-in damped
 *    Demon_DN Cinema Dolly Scrubber over the 4 photorealistic 1920x1080 WebP plates so V2
 *    looks unmistakably distinct and buttery-smooth out of the box.
 * 3. Layers 170 directional cursor-wind particles right on top of the scrubbed film.
 */
export function LivingVideoScrub({
  videoSources,
  reducedMotion = false,
  enableParticles = true,
}: LivingVideoScrubProps) {
  const hasRealVideo = videoSources.webm || videoSources.mp4;

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const layerRefs = useRef<Array<HTMLDivElement | null>>([]);
  const flareRef = useRef<HTMLDivElement | null>(null);

  const [videoFailed, setVideoFailed] = useState(false);

  const useRealVideo = hasRealVideo && !videoFailed;

  useEffect(() => {
    let rafId = 0;
    let disposed = false;

    let currentSeason = computeScrollSeason();
    let pointerX = 0;
    let pointerY = 0;
    let targetPointerX = 0;
    let targetPointerY = 0;
    let lastNow = performance.now();

    const handlePointerMove = (e: PointerEvent) => {
      if (reducedMotion) return;
      targetPointerX = e.clientX / Math.max(1, window.innerWidth) - 0.5;
      targetPointerY = e.clientY / Math.max(1, window.innerHeight) - 0.5;
    };
    window.addEventListener("pointermove", handlePointerMove, { passive: true });

    const applyCinemaFrame = (season: number, px: number, py: number) => {
      const progress = clamp01(season / 3.0);

      // 1. Subtle Demon_DN cinema camera dolly-zoom + lateral tracking along the branch
      const stage = stageRef.current;
      if (stage) {
        if (reducedMotion) {
          stage.style.transform = "scale(1.03)";
        } else {
          // Continuous macro push-in across Spring -> Autumn, serene pull-back in Winter
          const dollyWave = Math.sin(progress * Math.PI);
          const scale = 1.03 + dollyWave * 0.095 + progress * 0.035;
          const panX = -px * 16 - progress * 22;
          const panY = -py * 11 + (0.5 - progress) * 14;
          stage.style.transform = `translate3d(${panX.toFixed(1)}px, ${panY.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
        }
      }

      // 2. Real <video> Demon_DN Scroll-Scrubbing (when timelapse.webm / .mp4 is present & loaded)
      const video = videoRef.current;
      if (useRealVideo && video && video.readyState >= 1 && Number.isFinite(video.duration) && video.duration > 0) {
        const targetTime = progress * Math.max(0.05, video.duration - 0.04);
        if (!video.seeking && Math.abs(video.currentTime - targetTime) > 0.018) {
          try {
            video.currentTime = targetTime;
          } catch {
            // Ignore transient decode seek exceptions while buffering
          }
        }
      } else {
        // 3. Cinema Timeline Scrubber over the 4 high-res WebP plates (fallback until AI video is dropped in)
        const opacities = [
          1,
          clamp01(season),
          clamp01(season - 1),
          clamp01(season - 2),
        ];
        for (let i = 0; i < CINEMA_PLATES.length; i++) {
          const el = layerRefs.current[i];
          if (el) {
            el.style.opacity = opacities[i].toFixed(3);
          }
        }
      }

      // 4. Adaptive seasonal anamorphic light flare on upper-right cinema corner
      const flare = flareRef.current;
      if (flare) {
        const s1 = clamp01(season);
        const s2 = clamp01(season - 1);
        const s3 = clamp01(season - 2);
        let r = lerp(218, 240, s1);
        let g = lerp(196, 178, s1);
        let b = lerp(142, 108, s1);
        r = lerp(r, 232, s2);
        g = lerp(g, 92, s2);
        b = lerp(b, 48, s2);
        r = lerp(r, 146, s3);
        g = lerp(g, 186, s3);
        b = lerp(b, 232, s3);
        flare.style.background = `radial-gradient(ellipse 52% 48% at 88% 12%, rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},0.16) 0%, rgba(5,7,10,0) 70%)`;
      }
    };

    const tick = (now: number) => {
      if (disposed) return;
      const delta = Math.min(Math.max((now - lastNow) / 1000, 0.001), 0.05);
      lastNow = now;

      const targetSeason = computeScrollSeason();
      currentSeason = reducedMotion
        ? targetSeason
        : currentSeason + (targetSeason - currentSeason) * Math.min(1, delta * 6.8);

      pointerX += (targetPointerX - pointerX) * Math.min(1, delta * 4.0);
      pointerY += (targetPointerY - pointerY) * Math.min(1, delta * 4.0);

      applyCinemaFrame(currentSeason, pointerX, pointerY);

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    applyCinemaFrame(currentSeason, 0, 0);

    if (reducedMotion) {
      const onScroll = () => applyCinemaFrame(computeScrollSeason(), 0, 0);
      window.addEventListener("scroll", onScroll, { passive: true });
      return () => {
        disposed = true;
        window.removeEventListener("pointermove", handlePointerMove);
        window.removeEventListener("scroll", onScroll);
      };
    }

    rafId = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", handlePointerMove);
    };
  }, [useRealVideo, reducedMotion]);

  return (
    <div
      aria-hidden="true"
      className="relative h-full w-full overflow-hidden bg-[var(--bg)]"
    >
      {/* Scrubbed Cinema Stage (Real AI Timelapse <video> OR Demon_DN Cinema Dolly Scrubber) */}
      <div
        ref={stageRef}
        className="absolute inset-0 will-change-transform"
        style={{ transformOrigin: "82% 52%" }}
      >
        {useRealVideo ? (
          <video
            ref={videoRef}
            muted
            playsInline
            preload="auto"
            poster={`${BASE_PATH}/seasons/spring.webp`}
            onError={() => setVideoFailed(true)}
            className="h-full w-full object-cover object-right"
          >
            {videoSources.webm ? (
              <source src={`${BASE_PATH}/seasons/timelapse.webm`} type="video/webm" />
            ) : null}
            {videoSources.mp4 ? (
              <source src={`${BASE_PATH}/seasons/timelapse.mp4`} type="video/mp4" />
            ) : null}
          </video>
        ) : (
          CINEMA_PLATES.map((plate, index) => (
            <div
              key={plate.id}
              ref={(el) => {
                layerRefs.current[index] = el;
              }}
              className="absolute inset-0 bg-cover bg-right bg-no-repeat will-change-[opacity]"
              style={{
                backgroundImage: `url(${plate.src})`,
                opacity: index === 0 ? 1 : 0,
              }}
            />
          ))
        )}
      </div>

      {/* Subtle cinema upper-right anamorphic seasonal atmosphere */}
      <div ref={flareRef} className="pointer-events-none absolute inset-0" />

      {/* 170 directional cursor-wind botanical particles floating over the scrubbed cinema layer */}
      {!reducedMotion && enableParticles ? <SeasonalParticlesLayer /> : null}
    </div>
  );
}
