import * as THREE from 'three';

const cache = new Map();

function createBlankCanvas(w = 2, h = 2, fill = null) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  if (fill) {
    const ctx = c.getContext('2d');
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, w, h);
  }
  return c;
}

function configureRepeat(tex, repeatX, repeatY) {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
}

/**
 * Load a repeating painted texture without Suspense flicker or WebGL empty-texture warnings.
 */
export function getTiledTexture(url, repeatX = 1, repeatY = 1) {
  const key = `${url}:${repeatX}:${repeatY}`;
  if (cache.has(key)) return cache.get(key);

  const imgKey = `img:${url}`;
  let entry = cache.get(imgKey);
  if (!entry) {
    entry = { loaded: false, img: null, waiters: [] };
    cache.set(imgKey, entry);

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      entry.loaded = true;
      entry.img = img;
      entry.waiters.forEach((fn) => fn(img));
      entry.waiters = [];
    };
    img.src = url;
  }

  // Fixed 512x512 canvas avoids WebGL glTexSubImage dimension mismatch warnings
  const size = 512;
  const placeholder = createBlankCanvas(size, size, '#9a8c82');
  const tex = new THREE.CanvasTexture(placeholder);
  configureRepeat(tex, repeatX, repeatY);
  tex.needsUpdate = true;

  const applyLoaded = (img) => {
    const ctx = placeholder.getContext('2d');
    ctx.drawImage(img, 0, 0, size, size);
    configureRepeat(tex, repeatX, repeatY);
    tex.needsUpdate = true;
  };

  if (entry.loaded && entry.img) {
    applyLoaded(entry.img);
  } else {
    entry.waiters.push(applyLoaded);
  }

  cache.set(key, tex);
  return tex;
}

/**
 * Load a painted image on a pure black background (moon.png, cloud-puff.png)
 * and convert dark luminance smoothly to alpha on a fixed-size canvas (zero GL resize warnings).
 */
export function getAlphaCutoutFromBlack(url, lowThreshold = 14, highThreshold = 90) {
  const key = `lumAlpha:${url}:${lowThreshold}:${highThreshold}`;
  if (cache.has(key)) return cache.get(key);

  const size = 512;
  const canvas = createBlankCanvas(size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(img, 0, 0, size, size);

    const imgData = ctx.getImageData(0, 0, size, size);
    const data = imgData.data;
    const span = Math.max(1, highThreshold - lowThreshold);

    for (let i = 0; i < data.length; i += 4) {
      const lum = Math.max(data[i], data[i + 1], data[i + 2]);
      if (lum <= lowThreshold) {
        data[i + 3] = 0;
      } else if (lum < highThreshold) {
        const a = (lum - lowThreshold) / span;
        data[i + 3] = Math.round(a * a * 255);
      } else {
        data[i + 3] = 255;
      }
    }

    ctx.putImageData(imgData, 0, 0);
    tex.needsUpdate = true;
  };
  img.src = url;
  return tex;
}

/**
 * Slice the 5 hand-painted linen prayer flags from '/textures/prayer-flags.png'
 * into fixed-size alpha-keyed canvases.
 */
const FLAG_CROPS = [
  { x: 0.005, y: 0.28, w: 0.205, h: 0.44 },
  { x: 0.205, y: 0.34, w: 0.205, h: 0.44 },
  { x: 0.415, y: 0.34, w: 0.195, h: 0.44 },
  { x: 0.605, y: 0.30, w: 0.205, h: 0.44 },
  { x: 0.795, y: 0.22, w: 0.20,  h: 0.44 }
];

export function getPrayerFlagTextures(url = '/textures/prayer-flags.png') {
  const key = `flags:${url}`;
  if (cache.has(key)) return cache.get(key);

  const fallbackColors = ['#a84638', '#c89232', '#4a6e8f', '#587860', '#d8ccb8'];
  const tw = 160;
  const th = 220;

  const canvases = FLAG_CROPS.map((_, idx) => createBlankCanvas(tw, th, fallbackColors[idx]));
  const textures = canvases.map((c) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });

  cache.set(key, textures);

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;

    const sampleCanvas = createBlankCanvas(64, 64);
    const sctx = sampleCanvas.getContext('2d');
    sctx.drawImage(img, 0, 0, iw * 0.2, ih * 0.12, 0, 0, 64, 64);
    const sdata = sctx.getImageData(0, 0, 64, 64).data;
    let br = 0, bg = 0, bb = 0, count = 0;
    for (let i = 0; i < sdata.length; i += 4) {
      br += sdata[i];
      bg += sdata[i + 1];
      bb += sdata[i + 2];
      count++;
    }
    br /= count;
    bg /= count;
    bb /= count;

    FLAG_CROPS.forEach((crop, idx) => {
      const c = canvases[idx];
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, tw, th);
      ctx.drawImage(img, crop.x * iw, crop.y * ih, crop.w * iw, crop.h * ih, 0, 0, tw, th);

      const d = ctx.getImageData(0, 0, tw, th);
      const px = d.data;
      for (let y = 0; y < th; y++) {
        for (let x = 0; x < tw; x++) {
          const i = (y * tw + x) * 4;
          const dist = Math.hypot(px[i] - br, px[i + 1] - bg, px[i + 2] - bb);
          const edgeDist = Math.min(x / tw, (tw - x) / tw, y / th, (th - y) / th);
          const nearEdge = edgeDist < 0.16 || y > th * 0.78;
          if (nearEdge && dist < 34) {
            px[i + 3] = 0;
          } else if (nearEdge && dist < 50) {
            px[i + 3] = Math.round(((dist - 34) / 16) * 255);
          }
        }
      }
      ctx.putImageData(d, 0, 0);
      textures[idx].needsUpdate = true;
    });
  };
  img.src = url;

  return textures;
}
