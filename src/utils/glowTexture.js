import * as THREE from 'three';

let cachedGlowTexture = null;

/**
 * Shared soft radial glow texture for lantern and flame billboard sprites.
 */
export function getGlowTexture() {
  if (cachedGlowTexture) return cachedGlowTexture;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0.0, 'rgba(255, 245, 210, 1.0)');
  gradient.addColorStop(0.18, 'rgba(255, 195, 95, 0.88)');
  gradient.addColorStop(0.45, 'rgba(255, 125, 30, 0.35)');
  gradient.addColorStop(0.75, 'rgba(220, 75, 10, 0.10)');
  gradient.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  cachedGlowTexture = texture;
  return texture;
}
