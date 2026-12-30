import * as THREE from 'three';
import { fbm } from './noise';
import {
  keeperCurve,
  TARN_BOUNDS,
  BRIDGE_BOUNDS,
  SHRINE_ANCHOR,
  WATCHTOWER_ANCHOR,
  HUT_ANCHOR
} from '../config/timeline';

const SAMPLE_COUNT = 480;
const trailSamples = [];
for (let i = 0; i <= SAMPLE_COUNT; i++) {
  const u = i / SAMPLE_COUNT;
  const pt = keeperCurve.getPoint(u);
  trailSamples.push({ x: pt.x, y: pt.y, z: pt.z, u });
}

export function getTrailInfoAtZ(z) {
  if (z >= trailSamples[0].z) return trailSamples[0];
  const last = trailSamples[trailSamples.length - 1];
  if (z <= last.z) return last;

  let lo = 0;
  let hi = trailSamples.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (trailSamples[mid].z >= z) lo = mid;
    else hi = mid;
  }

  const a = trailSamples[lo];
  const b = trailSamples[hi];
  const span = a.z - b.z;
  const t = span > 1e-5 ? (a.z - z) / span : 0;

  return {
    x: THREE.MathUtils.lerp(a.x, b.x, t),
    y: THREE.MathUtils.lerp(a.y, b.y, t),
    z,
    u: THREE.MathUtils.lerp(a.u, b.u, t)
  };
}

export function getBridgePoint(z, elapsedTime = 0) {
  const { zStart, zEnd, xStart, xEnd, yStart, yEnd, sag } = BRIDGE_BOUNDS;
  const t = THREE.MathUtils.clamp((zStart - z) / (zStart - zEnd), 0, 1);
  const arch = Math.sin(t * Math.PI);

  const baseX = THREE.MathUtils.lerp(xStart, xEnd, t);
  const baseY = THREE.MathUtils.lerp(yStart, yEnd, t) - arch * sag;

  const swayX = Math.sin(elapsedTime * 1.45) * 0.14 * arch;
  const swayY = Math.cos(elapsedTime * 2.9) * 0.025 * arch;
  const rollZ = Math.sin(elapsedTime * 1.45) * 0.042 * arch;

  return { x: baseX + swayX, y: baseY + swayY, z, rollZ, t, arch };
}

function smoothstep(edge0, edge1, x) {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Unified world-space terrain elevation y(x, z) spanning all 8 biomes
 * from the Hut (+6) through Mirror Tarn, Rope Bridge, Shrine, Snow Ridge,
 * Summit Watchtower (-242), Overlook (-254), and Village Valley (-280..-340).
 */
export function getTerrainHeight(x, z) {
  const macro = fbm(x * 0.02, z * 0.02, 4, 0.5, 2.0) * 11.5;
  const detail = fbm(x * 0.07 + 11.3, z * 0.07 - 4.7, 2, 0.5, 2.0) * 1.8;

  // Baseline elevation rises smoothly along the mountain ascent
  let baseClimb = 0;
  if (z <= 8 && z >= -254) {
    baseClimb = smoothstep(8, -254, z) * 26.8;
  } else if (z > 8) {
    baseClimb = 0;
  } else {
    baseClimb = 26.8;
  }

  let y = baseClimb + macro + detail;

  // 1. Hut clearing plateau
  const hutDist = Math.hypot((x + 2.8) * 0.85, (z - 4.8) * 0.9);
  const hutFlat = 1.0 - smoothstep(4.2, 11.8, hutDist);
  if (hutFlat > 0) y = THREE.MathUtils.lerp(y, 0.4, hutFlat);

  // 2. Trail corridor sculpting (excluding lake basin and chasm drop)
  const isInTarn = z < -45.0 && z > -77.0;
  const isInGorge = z < BRIDGE_BOUNDS.zStart && z > BRIDGE_BOUNDS.zEnd;

  if (z <= 8.5 && z >= -255.0 && !isInGorge && !isInTarn) {
    const trail = getTrailInfoAtZ(z);
    const distFromTrail = Math.abs(x - trail.x);
    const pathInfluence = 1.0 - smoothstep(2.0, 9.5, distFromTrail);
    if (pathInfluence > 0) y = THREE.MathUtils.lerp(y, trail.y, pathInfluence);

    // Dramatic right-side mountain wall and gentler left-side camera clearing
    const rightSlope = smoothstep(8.0, 36.0, distFromTrail);
    if (x > trail.x) {
      y += rightSlope * (6.5 + Math.abs(macro) * 0.85);
    } else {
      const leftSlope = smoothstep(14.0, 44.0, distFromTrail);
      y += leftSlope * (4.5 + Math.abs(macro) * 0.65);
    }
  }

  // 3. Mirror Tarn Alpine Lake Basin (-43 to -79)
  {
    const nx = (x - TARN_BOUNDS.centerX) / TARN_BOUNDS.radiusX;
    const nz = (z - TARN_BOUNDS.centerZ) / TARN_BOUNDS.radiusZ;
    const ellipseDist = Math.hypot(nx, nz);
    const basinBlend = 1.0 - smoothstep(0.62, 1.35, ellipseDist);
    if (basinBlend > 0) {
      const lakeBed = TARN_BOUNDS.waterY - 2.4 + Math.sin(x * 0.2) * 0.25;
      const shoreRim = TARN_BOUNDS.waterY + 0.62;
      const targetY = THREE.MathUtils.lerp(lakeBed, shoreRim, smoothstep(0.55, 1.08, ellipseDist));
      y = THREE.MathUtils.lerp(y, targetY, basinBlend);
    }
  }

  // 4. Gorge Chasm (-82.5 to -113.5)
  if (z <= -82.0 && z >= -114.0) {
    const gorgeT = (z - (-82.0)) / (-32.0);
    const gorgeProfile = Math.pow(Math.sin(THREE.MathUtils.clamp(gorgeT, 0, 1) * Math.PI), 1.15);
    const widthProfile = 1.0 - smoothstep(16.0, 48.0, Math.abs(x));
    y -= gorgeProfile * widthProfile * 26.0;

    // Planted solid cliff ledges beneath both bridge piers
    const nearRim =
      (1.0 - smoothstep(0.0, 2.8, Math.abs(z - BRIDGE_BOUNDS.zStart))) *
      (1.0 - smoothstep(2.2, 5.8, Math.abs(x - BRIDGE_BOUNDS.xStart)));
    const farRim =
      (1.0 - smoothstep(0.0, 2.8, Math.abs(z - BRIDGE_BOUNDS.zEnd))) *
      (1.0 - smoothstep(2.2, 5.8, Math.abs(x - BRIDGE_BOUNDS.xEnd)));

    if (nearRim > 0) y = THREE.MathUtils.lerp(y, BRIDGE_BOUNDS.yStart - 0.15, nearRim);
    if (farRim > 0) y = THREE.MathUtils.lerp(y, BRIDGE_BOUNDS.yEnd - 0.15, farRim);
  }

  // 5. Mountain Shrine Terrace Plateau (-136)
  {
    const shrineDist = Math.hypot((x - SHRINE_ANCHOR.x) * 0.78, (z - SHRINE_ANCHOR.z) * 0.75);
    const shrineFlat = 1.0 - smoothstep(5.5, 13.5, shrineDist);
    if (shrineFlat > 0) y = THREE.MathUtils.lerp(y, 9.0, shrineFlat);
  }

  // 6. Summit Watchtower Flat Shelf (4.2, -234)
  {
    const towerDist = Math.hypot((x - WATCHTOWER_ANCHOR.x) * 0.9, (z - WATCHTOWER_ANCHOR.z) * 0.9);
    const towerFlat = 1.0 - smoothstep(3.2, 8.0, towerDist);
    if (towerFlat > 0) y = THREE.MathUtils.lerp(y, 25.8, towerFlat);
  }

  // 7. Overlook Cliff Drop (-254 -> -278) into wide Village Valley Basin (-278..-355)
  if (z < -253.5) {
    const dropFactor = smoothstep(-253.5, -276.0, z);
    const valleyFloor = -2.2 + fbm(x * 0.025, z * 0.025, 2, 0.5, 2.0) * 1.4;
    const basinWalls = smoothstep(30.0, 72.0, Math.abs(x)) * 20.0;
    const farMountains = smoothstep(-332.0, -365.0, z) * (28.0 + Math.abs(macro) * 1.5);
    const valleyY = valleyFloor + basinWalls + farMountains;
    y = THREE.MathUtils.lerp(y, valleyY, dropFactor);
  }

  return y;
}

export function canPlaceProp(x, z, minTrailDist = 3.8) {
  // Hut clearing
  if (Math.hypot(x - HUT_ANCHOR.x, z - HUT_ANCHOR.z) < 6.5) return false;

  // Mirror Tarn lake water & pier corridor
  const nx = (x - TARN_BOUNDS.centerX) / (TARN_BOUNDS.radiusX * 1.06);
  const nz = (z - TARN_BOUNDS.centerZ) / (TARN_BOUNDS.radiusZ * 1.08);
  if (Math.hypot(nx, nz) < 1.02) return false;

  // Gorge chasm & rims
  if (z < -80.0 && z > -116.0 && Math.abs(x) < 30.0) return false;

  // Shrine courtyard
  if (Math.hypot(x - SHRINE_ANCHOR.x, z - SHRINE_ANCHOR.z) < 9.5) return false;

  // Summit watchtower shelf
  if (Math.hypot(x - WATCHTOWER_ANCHOR.x, z - WATCHTOWER_ANCHOR.z) < 5.6) return false;

  // Overlook & valley village center
  if (z < -246.0 && z > -278.0 && Math.abs(x) < 18.0) return false;
  if (z <= -276.0 && z >= -338.0 && Math.abs(x) < 38.0) return false;

  // Trail & camera corridor
  if (z <= 12.0 && z >= -255.0) {
    const trail = getTrailInfoAtZ(z);
    if (Math.abs(x - trail.x) < minTrailDist) return false;
    if (x < trail.x && Math.abs(x - (trail.x - 5.4)) < 3.4) return false;
  }

  return true;
}
