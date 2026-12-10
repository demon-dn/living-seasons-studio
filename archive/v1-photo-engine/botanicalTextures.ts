import * as THREE from "three";

/**
 * Generates a 512x512 2x2 botanical particle sprite atlas for real-time seasonal particles
 * layered on top of the photorealistic 4-season cinema photography:
 * - Quadrant (0,0) top-left:     Spring apple blossom petal
 * - Quadrant (1,0) top-right:    Summer warm optical lens bokeh
 * - Quadrant (0,1) bottom-left:  Autumn botanical leaf with delicate midrib
 * - Quadrant (1,1) bottom-right: Winter soft crystalline snowflake
 */
export function createSeasonalParticleAtlas(): THREE.CanvasTexture {
  const size = 512;
  const half = size / 2;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("2D canvas context unavailable for particle atlas");
  }

  ctx.clearRect(0, 0, size, size);

  // ------------------------------------------------------------------
  // 1. TOP-LEFT (0, 0): Delicate Spring Apple Blossom Petal
  // ------------------------------------------------------------------
  ctx.save();
  ctx.translate(half * 0.5, half * 0.5);
  ctx.rotate(-0.22);

  const petalGrad = ctx.createRadialGradient(0, 12, 6, 0, -10, 92);
  petalGrad.addColorStop(0, "rgba(248, 198, 206, 0.95)");
  petalGrad.addColorStop(0.45, "rgba(255, 240, 242, 0.96)");
  petalGrad.addColorStop(0.88, "rgba(255, 250, 248, 0.85)");
  petalGrad.addColorStop(1, "rgba(255, 250, 248, 0)");

  ctx.beginPath();
  ctx.moveTo(0, 74);
  ctx.bezierCurveTo(-56, 48, -74, -22, -42, -74);
  ctx.bezierCurveTo(-20, -96, -4, -92, 0, -82);
  ctx.bezierCurveTo(6, -94, 24, -94, 44, -70);
  ctx.bezierCurveTo(72, -18, 52, 48, 0, 74);
  ctx.closePath();
  ctx.fillStyle = petalGrad;
  ctx.fill();

  // Subtle translucent petal veins
  ctx.strokeStyle = "rgba(232, 168, 178, 0.28)";
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 3, 60);
    ctx.quadraticCurveTo(i * 14, 0, i * 20, -64);
    ctx.stroke();
  }
  ctx.restore();

  // ------------------------------------------------------------------
  // 2. TOP-RIGHT (half, 0): Warm Summer Optical Lens Bokeh
  // ------------------------------------------------------------------
  ctx.save();
  ctx.translate(half * 1.5, half * 0.5);
  const bokehGrad = ctx.createRadialGradient(0, 0, 6, 0, 0, 96);
  bokehGrad.addColorStop(0, "rgba(255, 252, 236, 0.92)");
  bokehGrad.addColorStop(0.45, "rgba(255, 236, 188, 0.58)");
  bokehGrad.addColorStop(0.76, "rgba(255, 224, 152, 0.36)");
  bokehGrad.addColorStop(0.88, "rgba(255, 238, 195, 0.14)");
  bokehGrad.addColorStop(1, "rgba(255, 238, 195, 0)");
  ctx.fillStyle = bokehGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 96, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // ------------------------------------------------------------------
  // 3. BOTTOM-LEFT (0, half): Grayscale Textured Autumn Leaf
  // ------------------------------------------------------------------
  ctx.save();
  ctx.translate(half * 0.5, half * 1.5);
  ctx.rotate(0.18);

  const leafGrad = ctx.createLinearGradient(0, 88, 0, -96);
  leafGrad.addColorStop(0, "rgba(182, 182, 182, 0.96)");
  leafGrad.addColorStop(0.55, "rgba(232, 232, 232, 0.98)");
  leafGrad.addColorStop(1, "rgba(252, 252, 252, 0.92)");

  ctx.beginPath();
  ctx.moveTo(0, 86);
  ctx.bezierCurveTo(-56, 48, -74, -26, -34, -76);
  ctx.bezierCurveTo(-16, -96, -4, -102, 0, -106);
  ctx.bezierCurveTo(6, -100, 18, -94, 36, -72);
  ctx.bezierCurveTo(72, -22, 54, 48, 0, 86);
  ctx.closePath();
  ctx.fillStyle = leafGrad;
  ctx.fill();

  // Central vein & lateral ribs
  ctx.strokeStyle = "rgba(110, 110, 110, 0.52)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 94);
  ctx.lineTo(0, -100);
  ctx.stroke();

  ctx.lineWidth = 1.6;
  for (let i = -3; i <= 3; i++) {
    const y = i * 22;
    const span = 38 - Math.abs(i) * 7;
    ctx.beginPath();
    ctx.moveTo(0, y + 8);
    ctx.quadraticCurveTo(span * 0.5, y, span, y - 14);
    ctx.moveTo(0, y + 8);
    ctx.quadraticCurveTo(-span * 0.5, y, -span, y - 14);
    ctx.stroke();
  }
  ctx.restore();

  // ------------------------------------------------------------------
  // 4. BOTTOM-RIGHT (half, half): Soft Crystalline Winter Snowflake
  // ------------------------------------------------------------------
  ctx.save();
  ctx.translate(half * 1.5, half * 1.5);

  const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, 92);
  halo.addColorStop(0, "rgba(255, 255, 255, 0.96)");
  halo.addColorStop(0.32, "rgba(230, 242, 255, 0.72)");
  halo.addColorStop(0.68, "rgba(208, 228, 250, 0.24)");
  halo.addColorStop(1, "rgba(208, 228, 250, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 92, 0, Math.PI * 2);
  ctx.fill();

  // Subtle delicate 6-arm snow crystal core
  ctx.strokeStyle = "rgba(255, 255, 255, 0.58)";
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";
  for (let arm = 0; arm < 6; arm++) {
    ctx.save();
    ctx.rotate((arm * Math.PI) / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -56);
    ctx.moveTo(0, -28);
    ctx.lineTo(-14, -40);
    ctx.moveTo(0, -28);
    ctx.lineTo(14, -40);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
