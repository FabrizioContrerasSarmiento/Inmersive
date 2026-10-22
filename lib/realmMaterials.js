import * as THREE from "three";

// Small deterministic canvas maps: grain remains attached to the geometry.
export function grainTexture(kind = "wood") {
  const canvas = document.createElement("canvas"); canvas.width = 128; canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = kind === "skin" ? "#f5e6c8" : "#d6c8ad"; ctx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 180; i++) {
    const x = (i * 47) % 128, y = (i * 83) % 256;
    ctx.strokeStyle = i % 3 ? "#49352425" : "#fff1c83b"; ctx.lineWidth = kind === "stone" ? 3 : .6 + i % 2;
    ctx.beginPath(); ctx.moveTo(x, kind === "stone" ? y : 0);
    ctx.bezierCurveTo(x + Math.sin(i) * 8, y, x - Math.cos(i) * 7, y + 25, x + (i % 7) - 3, kind === "stone" ? y + 10 : 256); ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}
