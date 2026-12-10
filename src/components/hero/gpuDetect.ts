export type RenderTier = "webgl3d" | "canvas2d" | "static";

const SOFTWARE_RENDERER_PATTERN =
  /SwiftShader|llvmpipe|Software|Microsoft Basic Render/i;

export function isReducedMotionPreferred(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function detectRenderTier(): RenderTier {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return "static";
  }

  if (isReducedMotionPreferred()) {
    return "static";
  }

  if (
    typeof navigator !== "undefined" &&
    typeof navigator.hardwareConcurrency === "number" &&
    navigator.hardwareConcurrency > 0 &&
    navigator.hardwareConcurrency <= 2
  ) {
    return "canvas2d";
  }

  let canvas: HTMLCanvasElement | null = null;
  let gl: WebGL2RenderingContext | null = null;

  try {
    canvas = document.createElement("canvas");
    gl = canvas.getContext("webgl2", {
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });

    if (!gl) {
      return "canvas2d";
    }

    const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
    if (debugInfo) {
      const renderer = String(
        gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) ?? ""
      );
      if (SOFTWARE_RENDERER_PATTERN.test(renderer)) {
        return "canvas2d";
      }
    }

    return "webgl3d";
  } catch {
    return "canvas2d";
  } finally {
    if (gl) {
      try {
        gl.getExtension("WEBGL_lose_context")?.loseContext();
      } catch {
        // Ignore context-loss cleanup errors on probe canvas
      }
    }
    canvas = null;
  }
}
