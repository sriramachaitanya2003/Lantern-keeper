import * as THREE from 'three';

/**
 * Single source of truth for the expanded 8-chapter journey (1500vh).
 * Covers z = +6.15 (Hut) down to z = -255 (Overlook), with Village at z = -282..-334.
 */

export const HUT_ANCHOR = {
  x: -4.2,
  z: 3.8,
  rotY: 0.38
};

export const TARN_BOUNDS = {
  centerX: 0.0,
  centerZ: -61.0,
  radiusX: 28.0,
  radiusZ: 18.5,
  waterY: 2.05,
  pierZStart: -45.5,
  pierZEnd: -76.5,
  pierY: 2.68
};

export const BRIDGE_BOUNDS = {
  zStart: -84.0,
  zEnd: -112.0,
  xStart: 0.4,
  xEnd: 1.1,
  yStart: 4.55,
  yEnd: 5.2,
  sag: 1.12
};

export const SHRINE_ANCHOR = {
  x: 0.0,
  z: -136.0,
  bellPos: [3.2, 0.0, -135.5], // y derived from terrain
  brazierPos: [-2.6, 0.0, -135.0]
};

export const WATCHTOWER_ANCHOR = {
  x: 4.2,
  z: -234.0
};

/**
 * 24 synchronized spline milestones (i = 0..23) pairing Keeper, Camera, and LookAt
 * across all 8 chapters so framing stays clean and dramatic everywhere.
 */
export const PROGRESS_MILESTONES = [
  0.00, // 0: Hut porch
  0.05, // 1: Trailhead departure
  0.10, // 2: Entering pine trail
  0.15, // 3: Pines curve left
  0.19, // 4: Pines curve right
  0.23, // 5: Mirror Tarn shoreline
  0.28, // 6: Pier entry
  0.32, // 7: Pier midpoint over lake
  0.37, // 8: Far shoreline leaving tarn
  0.40, // 9: Near rim of gorge bridge
  0.43, // 10: Bridge first third
  0.46, // 11: Bridge midpoint
  0.50, // 12: Far rim of gorge bridge
  0.54, // 13: Approach to Shrine gate
  0.58, // 14: Shrine courtyard & brazier
  0.64, // 15: Exiting shrine ascending
  0.68, // 16: Snow ridge switchback 1
  0.73, // 17: Snow ridge switchback 2
  0.77, // 18: Ascending above clouds
  0.81, // 19: Summit watchtower approach
  0.85, // 20: Watchtower beacon ignition
  0.89, // 21: Overlook trailhead
  0.94, // 22: Cliff edge vista
  1.00  // 23: Final valley panorama
];

export const PATH_WAYPOINTS = [
  // Ch 1: Hut & Hearth
  new THREE.Vector3(-0.85, 0.42, 6.15),
  new THREE.Vector3(-0.4, 0.58, 1.0),
  new THREE.Vector3(1.1, 1.0, -9.5),

  // Ch 2: Pine Trail
  new THREE.Vector3(-2.3, 1.7, -20.5),
  new THREE.Vector3(2.2, 2.3, -32.0),
  new THREE.Vector3(0.2, 2.65, -43.5),

  // Ch 3: Mirror Tarn Wooden Pier (straight, calm reflection walk)
  new THREE.Vector3(0.0, TARN_BOUNDS.pierY, -49.0),
  new THREE.Vector3(0.0, TARN_BOUNDS.pierY, -62.0),
  new THREE.Vector3(0.1, TARN_BOUNDS.pierY + 0.15, -77.5),

  // Ch 4: Rope Bridge across Gorge Chasm
  new THREE.Vector3(0.4, BRIDGE_BOUNDS.yStart, BRIDGE_BOUNDS.zStart),
  new THREE.Vector3(0.62, 4.02, -93.0),
  new THREE.Vector3(0.75, 3.76, -98.0),
  new THREE.Vector3(1.1, BRIDGE_BOUNDS.yEnd, BRIDGE_BOUNDS.zEnd),

  // Ch 5: Ancient Mountain Shrine
  new THREE.Vector3(0.6, 7.6, -124.0),
  new THREE.Vector3(0.0, 9.0, -135.5),
  new THREE.Vector3(-0.8, 11.4, -152.0),

  // Ch 6: Snow Ridge Switchbacks
  new THREE.Vector3(-2.6, 14.5, -168.0),
  new THREE.Vector3(2.4, 18.2, -186.0),
  new THREE.Vector3(-0.8, 21.2, -204.0),

  // Ch 7: Summit Watchtower
  new THREE.Vector3(0.0, 23.8, -220.0),
  new THREE.Vector3(0.4, 25.8, -234.0),
  new THREE.Vector3(0.2, 26.8, -244.0),

  // Ch 8: Village Overlook
  new THREE.Vector3(0.0, 27.0, -251.5),
  new THREE.Vector3(0.0, 27.0, -254.0)
];

export const CAMERA_WAYPOINTS = [
  // Ch 1: 3/4 framing of hut & Keeper standing outside
  new THREE.Vector3(3.4, 2.75, 11.8),
  new THREE.Vector3(3.1, 2.7, 6.8),
  new THREE.Vector3(4.2, 3.1, -2.5),

  // Ch 2: Pine forest tracking
  new THREE.Vector3(-5.6, 3.8, -13.5),
  new THREE.Vector3(5.4, 4.3, -24.5),
  new THREE.Vector3(-4.2, 4.8, -37.0),

  // Ch 3: Wide lakeside perspective reflecting sky, moon & pier
  new THREE.Vector3(-7.6, 4.6, -44.0),
  new THREE.Vector3(-8.2, 4.5, -56.5),
  new THREE.Vector3(-5.5, 5.1, -71.0),

  // Ch 4: Dramatic chasm angle across swaying bridge & prayer flags
  new THREE.Vector3(-6.0, 6.6, -84.0),
  new THREE.Vector3(-6.8, 6.2, -92.0),
  new THREE.Vector3(-6.2, 6.5, -100.0),
  new THREE.Vector3(-4.8, 7.6, -108.0),

  // Ch 5: Grand shrine framing inside courtyard beyond Torii gate (unobstructed Brazier, Keeper & Bell)
  new THREE.Vector3(-3.8, 10.6, -121.0),
  new THREE.Vector3(-1.4, 11.4, -132.6),
  new THREE.Vector3(-5.0, 14.2, -145.5),

  // Ch 6: Low-angle alpine ridge under aurora borealis
  new THREE.Vector3(-6.8, 17.0, -161.0),
  new THREE.Vector3(6.6, 20.6, -179.0),
  new THREE.Vector3(-5.8, 23.6, -197.0),

  // Ch 7: Epic watchtower framing showing full lighthouse crown, aurora & sea of clouds
  new THREE.Vector3(-9.5, 29.0, -206.0),
  new THREE.Vector3(-12.5, 31.8, -214.0),
  new THREE.Vector3(-8.2, 32.2, -231.0),

  // Ch 8: Sweeping panoramic overlook revealing full village basin + sky lanterns + aurora
  new THREE.Vector3(-6.0, 35.8, -242.5),
  new THREE.Vector3(-6.2, 37.8, -245.5)
];

export const LOOKAT_WAYPOINTS = [
  // Ch 1
  new THREE.Vector3(-2.1, 1.45, 5.0),
  new THREE.Vector3(-0.6, 1.45, 0.8),
  new THREE.Vector3(0.8, 1.75, -10.5),

  // Ch 2
  new THREE.Vector3(-1.8, 2.3, -21.5),
  new THREE.Vector3(1.8, 2.9, -33.5),
  new THREE.Vector3(0.2, 3.0, -48.0),

  // Ch 3: Mirror Tarn vista
  new THREE.Vector3(0.8, 2.5, -56.0),
  new THREE.Vector3(1.2, 2.8, -68.0),
  new THREE.Vector3(0.2, 3.6, -82.0),

  // Ch 4: Gorge bridge
  new THREE.Vector3(0.5, 4.4, -90.0),
  new THREE.Vector3(0.7, 4.0, -96.5),
  new THREE.Vector3(0.9, 4.4, -104.0),
  new THREE.Vector3(0.6, 6.2, -118.0),

  // Ch 5: Shrine gate & courtyard
  new THREE.Vector3(0.4, 9.2, -133.5),
  new THREE.Vector3(0.4, 10.5, -136.5),
  new THREE.Vector3(-1.0, 12.6, -158.0),

  // Ch 6: Snow ridge & aurora horizon
  new THREE.Vector3(-1.8, 15.8, -172.0),
  new THREE.Vector3(1.6, 19.6, -190.0),
  new THREE.Vector3(-0.4, 22.8, -210.0),

  // Ch 7: Summit watchtower & beacon crown
  new THREE.Vector3(2.2, 29.8, -231.0),
  new THREE.Vector3(2.6, 31.2, -234.0),
  new THREE.Vector3(1.2, 28.0, -252.0),

  // Ch 8: Village valley & rising sky lanterns
  new THREE.Vector3(1.0, 16.5, -286.0),
  new THREE.Vector3(1.5, 13.8, -296.0)
];

export const keeperCurve = new THREE.CatmullRomCurve3(PATH_WAYPOINTS, false, 'catmullrom', 0.45);
export const cameraCurve = new THREE.CatmullRomCurve3(CAMERA_WAYPOINTS, false, 'catmullrom', 0.45);
export const lookAtCurve = new THREE.CatmullRomCurve3(LOOKAT_WAYPOINTS, false, 'catmullrom', 0.45);

export function progressToCurveU(progress) {
  const p = Math.min(Math.max(progress, 0), 1);
  const n = PROGRESS_MILESTONES.length;
  if (p <= PROGRESS_MILESTONES[0]) return 0;
  if (p >= PROGRESS_MILESTONES[n - 1]) return 1;

  for (let i = 0; i < n - 1; i++) {
    const startP = PROGRESS_MILESTONES[i];
    const endP = PROGRESS_MILESTONES[i + 1];
    if (p >= startP && p <= endP) {
      const local = (p - startP) / (endP - startP);
      return (i + local) / (n - 1);
    }
  }
  return 1;
}

/**
 * 22 interactive trail lantern posts across all 8 chapters.
 */
export const LANTERN_POSTS = [
  // Ch 1: Hut
  { id: 1, x: -0.1, z: 3.2, triggerProgress: 0.025, scene: 0 },
  { id: 2, x: 1.7, z: -4.5, triggerProgress: 0.075, scene: 0 },

  // Ch 2: Pine trail
  { id: 3, x: -1.6, z: -15.5, triggerProgress: 0.13, scene: 1 },
  { id: 4, x: 1.4, z: -26.5, triggerProgress: 0.17, scene: 1 },
  { id: 5, x: -0.9, z: -38.0, triggerProgress: 0.21, scene: 1 },

  // Ch 3: Mirror Tarn pier posts
  { id: 6, x: 1.55, z: -47.0, triggerProgress: 0.25, scene: 2, onPier: true },
  { id: 7, x: -1.55, z: -55.0, triggerProgress: 0.285, scene: 2, onPier: true },
  { id: 8, x: 1.55, z: -63.0, triggerProgress: 0.315, scene: 2, onPier: true },
  { id: 9, x: -1.55, z: -72.0, triggerProgress: 0.35, scene: 2, onPier: true },

  // Ch 4: Rope bridge rims & center stanchion
  { id: 10, x: -1.1, z: -83.2, triggerProgress: 0.39, scene: 3 },
  { id: 11, x: 1.6, z: -98.0, triggerProgress: 0.445, scene: 3, onBridge: true },
  { id: 12, x: -0.3, z: -112.8, triggerProgress: 0.495, scene: 3 },

  // Ch 5: Mountain shrine courtyard
  { id: 13, x: -2.2, z: -128.0, triggerProgress: 0.535, scene: 4 },
  { id: 14, x: 2.2, z: -128.0, triggerProgress: 0.545, scene: 4 },
  { id: 15, x: -2.5, z: -143.0, triggerProgress: 0.60, scene: 4 },

  // Ch 6: Snow ridge switchbacks
  { id: 16, x: -1.4, z: -162.0, triggerProgress: 0.66, scene: 5 },
  { id: 17, x: 3.1, z: -178.0, triggerProgress: 0.71, scene: 5 },
  { id: 18, x: -2.2, z: -194.0, triggerProgress: 0.75, scene: 5 },

  // Ch 7: Summit watchtower approach
  { id: 19, x: -1.6, z: -214.0, triggerProgress: 0.795, scene: 6 },
  { id: 20, x: 1.8, z: -226.0, triggerProgress: 0.825, scene: 6 },

  // Ch 8: Overlook beacons
  { id: 21, x: 2.0, z: -248.5, triggerProgress: 0.91, scene: 7 },
  { id: 22, x: 2.4, z: -252.0, triggerProgress: 0.94, scene: 7 }
];

/**
 * 6 Hidden Memory Cairns tucked gently off the trail.
 * Clicking them awakens a soft poetic whisper and counts toward discovery.
 */
export const MEMORY_CAIRNS = [
  {
    id: 'cairn-1',
    x: 3.5,
    z: 0.5,
    title: 'Hearthstone',
    whisper: 'The keeper before you left a matchbox beneath the cedar step.'
  },
  {
    id: 'cairn-2',
    x: -4.6,
    z: -24.0,
    title: 'Mossy Marker',
    whisper: 'Fireflies gather where footsteps pause to listen.'
  },
  {
    id: 'cairn-3',
    x: 5.2,
    z: -48.5,
    title: 'Shoreline Stone',
    whisper: 'Before the gorge, the sky checks its reflection here.'
  },
  {
    id: 'cairn-4',
    x: -4.8,
    z: -131.5,
    title: 'Votive Pile',
    whisper: 'A hundred quiet wishes hang inside the shrine bronze.'
  },
  {
    id: 'cairn-5',
    x: 3.1,
    z: -179.0,
    title: 'Frost Cairn',
    whisper: 'The wind only roars when you stop facing forward.'
  },
  {
    id: 'cairn-6',
    x: -3.2,
    z: -230.0,
    title: 'Skyward Watch',
    whisper: 'No flame climbs this high just to warm itself.'
  }
];
