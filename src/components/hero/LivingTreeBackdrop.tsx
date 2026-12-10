"use client";

import { useEffect, useState } from "react";
import { detectRenderTier, type RenderTier } from "./gpuDetect";
import { LivingVideoScrub } from "./LivingVideoScrub";
import { LivingDepth3D } from "./LivingDepth3D";
import { usePreviewVersion } from "@/components/navigation/PreviewVersionSwitcher";
import type { TimelapseVideoSources } from "@/lib/timelapse";

export interface LivingTreeBackdropProps {
  videoSources: TimelapseVideoSources;
}

/**
 * Full-viewport fixed 4-season backdrop supporting parallel V2 | V3 comparison:
 * - V2 (default stable prod): Demon_DN Scroll-Scrubbing (timelapse.webm/.mp4 or Cinema Dolly Scrubber).
 * - V3 (Variant 3A): Demon_DN Spatial Depth-3D (2.5D stereo depth parallax + depth-occluded particles)
 *   with automatic seamless fallback to V2 if depth map is absent, GPU is software/weak, or video exists.
 */
export function LivingTreeBackdrop({ videoSources }: LivingTreeBackdropProps) {
  const { version } = usePreviewVersion();
  const [renderTier, setRenderTier] = useState<RenderTier>("static");
  const [depthFallback, setDepthFallback] = useState(false);

  useEffect(() => {
    setRenderTier(detectRenderTier());

    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (e: MediaQueryListEvent) => {
      setRenderTier(e.matches ? "static" : detectRenderTier());
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const hasRealVideo = videoSources.mp4 || videoSources.webm;
  const hasDepth = videoSources.depthMap || videoSources.seasonalDepthMaps;
  const useDepthV3 =
    version === "v3" &&
    !depthFallback &&
    !hasRealVideo &&
    hasDepth &&
    renderTier === "webgl3d";

  return (
    <div
      aria-hidden="true"
      data-active-engine={useDepthV3 ? "v3-depth" : "v2-cinema"}
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[var(--bg)]"
    >
      <div className="absolute inset-0">
        {useDepthV3 ? (
          <LivingDepth3D
            videoSources={videoSources}
            onFallback={() => setDepthFallback(true)}
          />
        ) : (
          <LivingVideoScrub
            videoSources={videoSources}
            reducedMotion={renderTier === "static"}
            enableParticles={renderTier === "webgl3d"}
          />
        )}
      </div>

      {/* Left reading wash keeping ivory typography razor-sharp while right cinema stage shines */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(90deg, rgba(5,7,10,0.90) 0%, rgba(5,7,10,0.58) 32%, rgba(5,7,10,0.12) 56%, rgba(5,7,10,0) 76%)",
        }}
      />

      {/* Subtle top & bottom framing depth */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(5,7,10,0.36) 0%, rgba(5,7,10,0) 14%, rgba(5,7,10,0) 82%, rgba(5,7,10,0.54) 100%)",
        }}
      />
    </div>
  );
}
