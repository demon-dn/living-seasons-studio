"use client";

import { useEffect, useState } from "react";
import { computeScrollSeason } from "./seasonScroll";

export interface LivingTreeFallback2DProps {
  reducedMotion?: boolean;
  onSeasonChange?: (season: number) => void;
}

const LAYER_SOURCES = [
  { id: "spring", src: "/seasons/spring.webp" },
  { id: "summer", src: "/seasons/summer.webp" },
  { id: "autumn", src: "/seasons/autumn.webp" },
  { id: "winter", src: "/seasons/winter.webp" },
] as const;

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

/**
 * Photorealistic fallback renderer for non-WebGL2 devices and prefers-reduced-motion:
 * uses the exact same 4 pixel-aligned cinema WebP plates with smooth real-time scroll
 * crossfading and subtle cursor parallax (disabled when reducedMotion is active).
 */
export function LivingTreeFallback2D({
  reducedMotion = false,
  onSeasonChange,
}: LivingTreeFallback2DProps) {
  const [season, setSeason] = useState<number>(0);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    const sync = () => {
      const next = computeScrollSeason();
      setSeason(next);
      onSeasonChange?.(next);
    };
    sync();
    window.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync, { passive: true });
    return () => {
      window.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
    };
  }, [onSeasonChange]);

  useEffect(() => {
    if (reducedMotion) return;
    const onMove = (e: PointerEvent) => {
      const nx = e.clientX / Math.max(1, window.innerWidth) - 0.5;
      const ny = e.clientY / Math.max(1, window.innerHeight) - 0.5;
      setOffset({ x: -nx * 14, y: -ny * 10 });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [reducedMotion]);

  // Smooth cumulative layer opacities across season 0.0 -> 3.0
  const opacities = [
    1,
    clamp01(season),
    clamp01(season - 1),
    clamp01(season - 2),
  ];

  return (
    <div
      aria-hidden="true"
      className="relative h-full w-full overflow-hidden bg-[var(--bg)]"
    >
      <div
        className="absolute -inset-4 transition-transform duration-300 ease-out will-change-transform"
        style={{
          transform: reducedMotion
            ? "none"
            : `translate3d(${offset.x.toFixed(1)}px, ${offset.y.toFixed(1)}px, 0)`,
        }}
      >
        {LAYER_SOURCES.map((layer, index) => (
          <div
            key={layer.id}
            className="absolute inset-0 bg-cover bg-right bg-no-repeat transition-opacity duration-200"
            style={{
              backgroundImage: `url(${layer.src})`,
              opacity: opacities[index],
            }}
          />
        ))}
      </div>
    </div>
  );
}
