import fs from "node:fs";
import path from "node:path";

export interface TimelapseVideoSources {
  mp4: boolean;
  webm: boolean;
  depthMap: boolean;
  seasonalDepthMaps: boolean;
}

const SEASONAL_DEPTH_FILES = [
  "depth-spring.webp",
  "depth-summer.webp",
  "depth-autumn.webp",
  "depth-winter.webp",
] as const;

/**
 * Checks on the server whether AI timelapse video or 2.5D depth maps exist in public/seasons/
 * so the browser never issues failing 404 requests.
 */
export function detectTimelapseVideoSources(): TimelapseVideoSources {
  const seasonsDir = path.join(process.cwd(), "public", "seasons");
  const depthMap = fs.existsSync(path.join(seasonsDir, "depth.webp"));
  const seasonalDepthMaps = SEASONAL_DEPTH_FILES.every((file) =>
    fs.existsSync(path.join(seasonsDir, file))
  );

  return {
    mp4: fs.existsSync(path.join(seasonsDir, "timelapse.mp4")),
    webm: fs.existsSync(path.join(seasonsDir, "timelapse.webm")),
    depthMap,
    seasonalDepthMaps,
  };
}
