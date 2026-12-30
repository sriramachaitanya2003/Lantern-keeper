import * as THREE from 'three';
import { fbm } from './noise';

const presetCanvasCache = new Map();
const pbrBundleCache = new Map();
const extraTexCache = new Map();

/**
 * Tileable 2D periodic noise using toroidal trigonometric blending on our Simplex FBM.
 */
function tileableFbm(u, v, scale, octaves = 3, seedX = 0, seedY = 0) {
  const s = Math.max(1, scale);
  const a = u * Math.PI * 2;
  const b = v * Math.PI * 2;
  const nx = Math.cos(a) * s + seedX;
  const ny = Math.sin(a) * s + seedY;
  const nz = Math.cos(b) * s + seedX * 0.7;
  const nw = Math.sin(b) * s + seedY * 0.7;
  const n1 = fbm(nx * 0.5 + nz * 0.35, ny * 0.5 + nw * 0.35, octaves, 0.52, 2.0);
  const n2 = fbm(nz * 0.45 - ny * 0.25 + 17.3, nw * 0.45 + nx * 0.25 - 9.1, Math.max(2, octaves - 1), 0.5, 2.0);
  return 0.5 + 0.5 * (n1 * 0.65 + n2 * 0.35);
}

function makeTexture(canvas, isColor = false, repeatX = 1, repeatY = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function buildPresetCanvases(preset) {
  if (presetCanvasCache.has(preset)) return presetCanvasCache.get(preset);

  const size = 128;
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      let h = 0.5;

      if (preset === 'wood') {
        const planks = Math.abs(Math.sin(v * Math.PI * 5.0));
        const seam = Math.min(1.0, Math.pow(planks, 0.16));
        const grain = tileableFbm(u, v * 4.0, 2.2, 3, 3.1, 1.7);
        h = seam * (0.56 + grain * 0.44);
      } else if (preset === 'bark') {
        const furrows = Math.sin(u * Math.PI * 16 + tileableFbm(u, v, 2.4, 3, 4.1, 8.3) * 4.5) * 0.5 + 0.5;
        const flake = tileableFbm(u * 2.0, v * 0.8, 3.2, 3, 15.2, 2.4);
        h = furrows * 0.62 + flake * 0.38;
      } else if (preset === 'stone') {
        const macro = tileableFbm(u, v, 2.6, 3, 5.4, 9.2);
        const cracks = Math.abs(tileableFbm(u, v, 3.8, 2, 21.1, 4.3) - 0.5) * 2.0;
        const crackMask = THREE.MathUtils.smoothstep(cracks, 0.04, 0.22);
        h = macro * 0.72 * (0.35 + 0.65 * crackMask) + 0.28 * crackMask;
      } else if (preset === 'terrain') {
        const macro = tileableFbm(u, v, 3.2, 3, 8.2, 3.5);
        const grit = tileableFbm(u, v, 8.0, 2, 19.7, 11.1);
        h = macro * 0.62 + grit * 0.38;
      } else if (preset === 'snow') {
        const drift = tileableFbm(u, v, 2.0, 3, 14.2, 2.8);
        const sparkle = tileableFbm(u, v, 10.0, 2, 7.6, 18.9);
        h = drift * 0.72 + sparkle * 0.28;
      } else {
        const warp = Math.sin(u * Math.PI * 48) * 0.5 + 0.5;
        const weft = Math.sin(v * Math.PI * 48) * 0.5 + 0.5;
        const noise = tileableFbm(u, v, 3.5, 2, 1.5, 7.3);
        h = warp * 0.32 + weft * 0.32 + noise * 0.36;
      }

      heights[y * size + x] = THREE.MathUtils.clamp(h, 0, 1);
    }
  }

  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = size;
  normalCanvas.height = size;
  const nCtx = normalCanvas.getContext('2d');
  const nImg = nCtx.createImageData(size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');
  const rImg = rCtx.createImageData(size, size);

  const aoCanvas = document.createElement('canvas');
  aoCanvas.width = size;
  aoCanvas.height = size;
  const aoCtx = aoCanvas.getContext('2d');
  const aoImg = aoCtx.createImageData(size, size);

  const dispCanvas = document.createElement('canvas');
  dispCanvas.width = size;
  dispCanvas.height = size;
  const dCtx = dispCanvas.getContext('2d');
  const dImg = dCtx.createImageData(size, size);

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d');
  const aImg = aCtx.createImageData(size, size);

  const strength =
    preset === 'bark' ? 3.2 :
    preset === 'stone' ? 2.1 :
    preset === 'wood' ? 2.5 :
    preset === 'terrain' ? 2.0 :
    preset === 'fabric' ? 1.5 : 1.2;

  const sampleH = (x, y) => heights[((y + size) % size) * size + ((x + size) % size)];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const hC = sampleH(x, y);
      const dx = (sampleH(x - 1, y) - sampleH(x + 1, y)) * strength;
      const dy = (sampleH(x, y - 1) - sampleH(x, y + 1)) * strength;
      const invLen = 1.0 / Math.hypot(dx, dy, 1.0);

      nImg.data[idx] = Math.round(((dx * invLen) * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round(((dy * invLen) * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;

      let roughVal = 0.85;
      if (preset === 'wood') roughVal = 0.68 + (1 - hC) * 0.28;
      else if (preset === 'bark') roughVal = 0.78 + (1 - hC) * 0.18;
      else if (preset === 'stone') roughVal = 0.58 + (1 - hC) * 0.36;
      else if (preset === 'terrain') roughVal = 0.66 + (1 - hC) * 0.3;
      else if (preset === 'snow') roughVal = 0.38 + (1 - hC) * 0.44;
      else roughVal = 0.72 + (1 - hC) * 0.24;

      const rByte = Math.round(THREE.MathUtils.clamp(roughVal, 0.2, 0.98) * 255);
      rImg.data[idx] = rByte;
      rImg.data[idx + 1] = rByte;
      rImg.data[idx + 2] = rByte;
      rImg.data[idx + 3] = 255;

      const ringAvg =
        (sampleH(x - 2, y) + sampleH(x + 2, y) + sampleH(x, y - 2) + sampleH(x, y + 2)) * 0.25;
      const cavity = Math.max(0, ringAvg - hC);
      const ao = THREE.MathUtils.clamp(1.0 - cavity * 2.8 - (1 - hC) * 0.22, 0.38, 1.0);
      const aoByte = Math.round(ao * 255);
      aoImg.data[idx] = aoByte;
      aoImg.data[idx + 1] = aoByte;
      aoImg.data[idx + 2] = aoByte;
      aoImg.data[idx + 3] = 255;

      // Displacement height byte
      const dByte = Math.round(hC * 255);
      dImg.data[idx] = dByte;
      dImg.data[idx + 1] = dByte;
      dImg.data[idx + 2] = dByte;
      dImg.data[idx + 3] = 255;

      // Procedural Albedo color texture per preset
      let ar = 180, ag = 180, ab = 180;
      if (preset === 'bark') {
        ar = Math.round(58 + hC * 42);
        ag = Math.round(42 + hC * 28);
        ab = Math.round(30 + hC * 20);
      } else if (preset === 'stone') {
        const moss = Math.max(0, 0.42 - hC) * 1.8;
        ar = Math.round(78 + hC * 58 - moss * 18);
        ag = Math.round(86 + hC * 60 + moss * 16);
        ab = Math.round(98 + hC * 64 - moss * 22);
      } else if (preset === 'wood') {
        ar = Math.round(86 + hC * 62);
        ag = Math.round(58 + hC * 40);
        ab = Math.round(38 + hC * 26);
      } else if (preset === 'snow') {
        ar = Math.round(205 + hC * 42);
        ag = Math.round(218 + hC * 32);
        ab = Math.round(235 + hC * 20);
      } else {
        ar = Math.round(110 + hC * 70);
        ag = Math.round(110 + hC * 70);
        ab = Math.round(116 + hC * 70);
      }
      aImg.data[idx] = THREE.MathUtils.clamp(ar, 0, 255);
      aImg.data[idx + 1] = THREE.MathUtils.clamp(ag, 0, 255);
      aImg.data[idx + 2] = THREE.MathUtils.clamp(ab, 0, 255);
      aImg.data[idx + 3] = 255;
    }
  }

  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  aoCtx.putImageData(aoImg, 0, 0);
  dCtx.putImageData(dImg, 0, 0);
  aCtx.putImageData(aImg, 0, 0);

  const canvases = { normalCanvas, roughCanvas, aoCanvas, dispCanvas, albedoCanvas };
  presetCanvasCache.set(preset, canvases);
  return canvases;
}

/**
 * Get cached procedural PBR map bundle:
 * { map, normalMap, roughnessMap, aoMap, displacementMap }
 */
export function getProceduralPBR(preset = 'stone', repeatX = 1, repeatY = 1) {
  const key = `${preset}:${repeatX}:${repeatY}`;
  if (pbrBundleCache.has(key)) return pbrBundleCache.get(key);

  const { normalCanvas, roughCanvas, aoCanvas, dispCanvas, albedoCanvas } = buildPresetCanvases(preset);
  const bundle = {
    map: makeTexture(albedoCanvas, true, repeatX, repeatY),
    normalMap: makeTexture(normalCanvas, false, repeatX, repeatY),
    roughnessMap: makeTexture(roughCanvas, false, repeatX, repeatY),
    aoMap: makeTexture(aoCanvas, false, repeatX, repeatY),
    displacementMap: makeTexture(dispCanvas, false, repeatX, repeatY)
  };
  pbrBundleCache.set(key, bundle);
  return bundle;
}

/**
 * Procedural 2-channel RG Flow Map for Mirror Tarn.
 * Generates gentle curl currents flowing around the central pier & shoreline vortexes.
 */
export function getFlowMapTexture() {
  const key = 'mirror-tarn-flow';
  if (extraTexCache.has(key)) return extraTexCache.get(key);

  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size - 0.5;
    for (let x = 0; x < size; x++) {
      const u = x / size - 0.5;
      const idx = (y * size + x) * 4;

      // Swirling tangential current + downstream drift parting around central pier (u ≈ 0)
      const r = Math.hypot(u, v) + 0.05;
      const swirlX = -v / r * Math.exp(-r * 2.2) * 0.55;
      const swirlY = u / r * Math.exp(-r * 2.2) * 0.55;

      // Repel outward softly around pier spine
      const pierPushX = Math.sign(u || 1) * Math.exp(-Math.abs(u) * 14.0) * 0.42;
      const driftY = 0.28 + Math.sin(u * 12.0) * 0.14;

      // Curl noise organic perturbation
      const curl = fbm(u * 4.5 + 3.0, v * 4.5 - 2.0, 2, 0.5, 2.0);
      const fx = THREE.MathUtils.clamp(0.5 + (swirlX + pierPushX + (curl - 0.5) * 0.45) * 0.45, 0.0, 1.0);
      const fy = THREE.MathUtils.clamp(0.5 + (swirlY + driftY + (curl - 0.5) * 0.35) * 0.45, 0.0, 1.0);

      img.data[idx] = Math.round(fx * 255);
      img.data[idx + 1] = Math.round(fy * 255);
      img.data[idx + 2] = 128;
      img.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = makeTexture(c, false, 1, 1);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  extraTexCache.set(key, tex);
  return tex;
}

/**
 * Procedural Alpha-Masked Pine Frond, Hanging Ivy & Alpine Grass Cutout Textures.
 * High-detail 256px branching silhouettes for realistic alphaTest foliage cards.
 */
export function getFoliageAlphaTexture(variant = 'pine') {
  const key = `foliage-alpha:${variant}`;
  if (extraTexCache.has(key)) return extraTexCache.get(key);

  const size = variant === 'pine' ? 256 : 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  if (variant === 'pine') {
    // Organic spruce/conifer bough fan with woody twigs and hundreds of fine needles
    let seed = 4219;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const drawTwig = (x0, y0, angle, len, width, depth) => {
      const x1 = x0 + Math.cos(angle) * len;
      const y1 = y0 + Math.sin(angle) * len;

      // Woody inner twig
      if (depth <= 1) {
        ctx.strokeStyle = depth === 0 ? '#2f2218' : '#3a2a1d';
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }

      // Dense overlapping needles along twig
      const needleCount = Math.max(12, Math.floor(len * (depth === 0 ? 0.62 : 0.92)));
      for (let i = 0; i < needleCount; i++) {
        const t = i / needleCount;
        const nx = x0 + (x1 - x0) * t;
        const ny = y0 + (y1 - y0) * t;
        for (const side of [-1, 1]) {
          const nLen = (12 + rand() * 15) * (1.0 - t * 0.34) * (depth === 0 ? 1.22 : 0.95);
          const nAng = angle + side * (0.44 + rand() * 0.52);
          const ex = nx + Math.cos(nAng) * nLen;
          const ey = ny + Math.sin(nAng) * nLen;
          const light = t * 0.45 + rand() * 0.55;
          const r = Math.round(14 + light * 20);
          const g = Math.round(30 + light * 38);
          const b = Math.round(22 + light * 24);
          ctx.strokeStyle = `rgb(${r},${g},${b})`;
          ctx.lineWidth = 3.0 + rand() * 1.4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(nx, ny);
          ctx.lineTo(ex, ey);
          ctx.stroke();
        }
      }

      if (depth === 0) {
        const pairs = 8;
        for (let p = 0; p < pairs; p++) {
          const t = 0.08 + (p / (pairs - 1)) * 0.82;
          const bx = x0 + (x1 - x0) * t;
          const by = y0 + (y1 - y0) * t;
          const subLen = len * (0.56 - t * 0.3) * (0.85 + rand() * 0.25);
          for (const side of [-1, 1]) {
            const subAng = angle + side * (0.54 + (rand() - 0.5) * 0.16 + t * 0.12);
            drawTwig(bx, by, subAng, subLen, 2.8, 1);
          }
        }
      }
    };

    // Main central bough + two flanking sub-boughs for a lush natural spruce silhouette
    drawTwig(128, 240, -Math.PI * 0.5, 214, 5.2, 0);
    drawTwig(128, 224, -Math.PI * 0.5 - 0.44, 126, 3.2, 1);
    drawTwig(128, 224, -Math.PI * 0.5 + 0.44, 126, 3.2, 1);
  } else if (variant === 'grass') {
    // Organic alpine grass & fern tuft silhouette
    let seed = 8111;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const blades = 17;
    for (let i = 0; i < blades; i++) {
      const bx = 24 + (i / (blades - 1)) * 80 + (rand() - 0.5) * 8;
      const lean = (bx - 64) * 0.72 + (rand() - 0.5) * 28;
      const height = 56 + rand() * 58;
      const tx = bx + lean;
      const ty = 124 - height;
      const cx = bx + lean * 0.32;
      const cy = 124 - height * 0.56;
      const shade = rand();
      const r = Math.round(46 + shade * 42);
      const g = Math.round(68 + shade * 52);
      const b = Math.round(42 + shade * 28);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.beginPath();
      ctx.moveTo(bx - 3.6, 128);
      ctx.quadraticCurveTo(cx - 2.0, cy, tx, ty);
      ctx.quadraticCurveTo(cx + 2.0, cy, bx + 3.6, 128);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    // Hanging mossy ivy curtain for Shrine Torii beam
    for (let s = 0; s < 6; s++) {
      const sx = 16 + s * 19;
      const len = 72 + Math.sin(s * 2.4) * 34;
      ctx.strokeStyle = '#2d4a34';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.quadraticCurveTo(sx + Math.sin(s) * 8, len * 0.5, sx - Math.cos(s) * 5, len);
      ctx.stroke();

      for (let l = 12; l < len; l += 14) {
        const side = (l / 14) % 2 === 0 ? 1 : -1;
        ctx.fillStyle = l % 28 === 0 ? '#3f6e49' : '#2e573a';
        ctx.beginPath();
        ctx.ellipse(sx + side * 7, l, 7, 4.2, side * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  extraTexCache.set(key, tex);
  return tex;
}

export function ensureAOChannel(geometry) {
  if (!geometry || !geometry.attributes.uv) return geometry;
  if (!geometry.attributes.uv1) {
    geometry.setAttribute('uv1', geometry.attributes.uv.clone());
  }
  return geometry;
}

let contactTex = null;
export function getContactShadowTexture() {
  if (contactTex) return contactTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  g.addColorStop(0.0, 'rgba(5, 8, 16, 0.72)');
  g.addColorStop(0.48, 'rgba(6, 10, 18, 0.34)');
  g.addColorStop(1.0, 'rgba(6, 10, 18, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  contactTex = new THREE.CanvasTexture(c);
  contactTex.needsUpdate = true;
  return contactTex;
}
