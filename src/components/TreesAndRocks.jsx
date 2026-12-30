import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getTerrainHeight, canPlaceProp } from '../utils/terrainMath';
import { getProceduralPBR, getFoliageAlphaTexture } from '../utils/pbrMaps';
import { enhanceMaterial } from '../utils/shaderEnhancements';

function createSeededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function mergeGeosWithUV(geometries) {
  const nonIndexed = geometries.map((g) => (g.index ? g.toNonIndexed() : g));
  let totalVerts = 0;
  nonIndexed.forEach((g) => {
    totalVerts += g.attributes.position.count;
  });

  const posArray = new Float32Array(totalVerts * 3);
  const normArray = new Float32Array(totalVerts * 3);
  const uvArray = new Float32Array(totalVerts * 2);
  let pOff = 0;
  let uOff = 0;

  nonIndexed.forEach((g) => {
    if (!g.attributes.normal) g.computeVertexNormals();
    posArray.set(g.attributes.position.array, pOff);
    normArray.set(g.attributes.normal.array, pOff);
    pOff += g.attributes.position.array.length;
    if (g.attributes.uv) {
      uvArray.set(g.attributes.uv.array, uOff);
    }
    uOff += g.attributes.position.count * 2;
  });

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normArray, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvArray, 2));
  return merged;
}

/**
 * Build a realistic branching alpine spruce/conifer archetype:
 * - Curved tapered trunk with flared root buttresses
 * - Radial whorls of drooping woody limbs
 * - Layered curved alpha-masked 256px pine-needle bough cards
 */
function buildRealisticConiferGeometry(seed = 202) {
  const rand = createSeededRandom(seed);
  const woodGeos = [];
  const frondGeos = [];

  // 1. Curved organic main trunk (height ~6.2)
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.25, 0),
    new THREE.Vector3((rand() - 0.5) * 0.14, 1.4, (rand() - 0.5) * 0.14),
    new THREE.Vector3((rand() - 0.5) * 0.22, 3.2, (rand() - 0.5) * 0.22),
    new THREE.Vector3((rand() - 0.5) * 0.12, 5.0, (rand() - 0.5) * 0.12),
    new THREE.Vector3(0, 6.25, 0)
  ]);

  // Build tapered tube along trunkCurve manually for organic root flare
  const trunkRings = 9;
  const trunkSegs = 6;
  const trunkPos = [];
  const trunkUV = [];
  const trunkIdx = [];
  const frames = trunkCurve.computeFrenetFrames(trunkRings, false);

  for (let i = 0; i <= trunkRings; i++) {
    const t = i / trunkRings;
    const pt = trunkCurve.getPoint(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    // Wide flared root base tapering cleanly to thin spire tip
    const rootFlare = Math.exp(-t * 9.5) * 0.18;
    const baseR = THREE.MathUtils.lerp(0.24, 0.032, Math.pow(t, 0.85)) + rootFlare;

    for (let j = 0; j <= trunkSegs; j++) {
      const a = (j / trunkSegs) * Math.PI * 2;
      const flute = rootFlare > 0.01 ? 1.0 + Math.sin(a * 5.0) * rootFlare * 1.15 : 1.0;
      const r = baseR * flute;
      const vx = pt.x + (Math.cos(a) * N.x + Math.sin(a) * B.x) * r;
      const vy = pt.y + (Math.cos(a) * N.y + Math.sin(a) * B.y) * r;
      const vz = pt.z + (Math.cos(a) * N.z + Math.sin(a) * B.z) * r;
      trunkPos.push(vx, vy, vz);
      trunkUV.push(j / trunkSegs, t * 4.0);
    }
  }
  const stride = trunkSegs + 1;
  for (let i = 0; i < trunkRings; i++) {
    for (let j = 0; j < trunkSegs; j++) {
      const a = i * stride + j;
      const b = a + stride;
      trunkIdx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const trunkGeo = new THREE.BufferGeometry();
  trunkGeo.setAttribute('position', new THREE.Float32BufferAttribute(trunkPos, 3));
  trunkGeo.setAttribute('uv', new THREE.Float32BufferAttribute(trunkUV, 2));
  trunkGeo.setIndex(trunkIdx);
  trunkGeo.computeVertexNormals();
  woodGeos.push(trunkGeo);

  // 2. Whorls of curved drooping woody boughs + layered alpha-masked spruce frond cards
  const tiers = 6;
  for (let tier = 0; tier < tiers; tier++) {
    const tHeight = tier / (tiers - 1); // 0 = lower canopy, 1 = upper crown
    const y = THREE.MathUtils.lerp(1.45, 5.55, tHeight);
    const trunkCenter = trunkCurve.getPoint(THREE.MathUtils.clamp((y + 0.25) / 6.5, 0, 1));
    const branchCount = tier >= 4 ? 3 : 4;
    const baseLen = THREE.MathUtils.lerp(2.45, 0.88, Math.pow(tHeight, 0.88));
    const droop = THREE.MathUtils.lerp(-0.48, 0.05, tHeight);

    for (let b = 0; b < branchCount; b++) {
      const az = (b / branchCount) * Math.PI * 2 + tier * 0.72 + (rand() - 0.5) * 0.28;
      const len = baseLen * (0.86 + rand() * 0.28);
      const dx = Math.cos(az);
      const dz = Math.sin(az);

      // Curved woody branch limb
      const bCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(trunkCenter.x, y, trunkCenter.z),
        new THREE.Vector3(
          trunkCenter.x + dx * len * 0.52,
          y + droop * 0.65 * len * 0.52,
          trunkCenter.z + dz * len * 0.52
        ),
        new THREE.Vector3(
          trunkCenter.x + dx * len,
          y + (droop + 0.14) * len * 0.62,
          trunkCenter.z + dz * len
        )
      ]);
      const limbRadius = THREE.MathUtils.lerp(0.058, 0.024, tHeight);
      const limbGeo = new THREE.TubeGeometry(bCurve, 2, limbRadius, 4, false);
      woodGeos.push(limbGeo);

      // Rich drooping spruce-needle frond card spanning the bough
      const anchor = bCurve.getPoint(0.42);
      const tangent = bCurve.getTangent(0.5);

      const cardW = len * 1.66 * (0.92 + rand() * 0.16);
      const cardH = cardW * 1.18;
      const card = new THREE.PlaneGeometry(cardW, cardH, 1, 1);
      card.translate(0, cardH * 0.24, 0);

      const flatDir = new THREE.Vector3(tangent.x, tangent.y * 0.72 - 0.24, tangent.z).normalize();
      const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), flatDir);
      const roll = new THREE.Quaternion().setFromAxisAngle(flatDir, (rand() - 0.5) * 0.45);
      quat.premultiply(roll);

      card.applyMatrix4(new THREE.Matrix4().compose(anchor, quat, new THREE.Vector3(1, 1, 1)));
      card.computeVertexNormals();
      frondGeos.push(card);

      // Crossed angled bough skirt on lower/mid tiers so trees read lush from low trail camera
      if (tier <= 3) {
        const skirt = new THREE.PlaneGeometry(cardW * 0.94, cardH * 0.92, 1, 1);
        skirt.translate(0, cardH * 0.22, 0);
        const sq = quat.clone().multiply(
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0.32, 0.42 * (b % 2 === 0 ? 1 : -1), 0.76))
        );
        skirt.applyMatrix4(new THREE.Matrix4().compose(anchor, sq, new THREE.Vector3(1, 1, 1)));
        skirt.computeVertexNormals();
        frondGeos.push(skirt);
      }
    }
  }

  // 3. Crown spire frond cross at very top
  const tip = trunkCurve.getPoint(0.96);
  for (let k = 0; k < 2; k++) {
    const crownCard = new THREE.PlaneGeometry(1.15, 1.55);
    crownCard.translate(0, 0.55, 0);
    crownCard.rotateY(k * (Math.PI / 2) + 0.3);
    crownCard.translate(tip.x, tip.y - 0.35, tip.z);
    crownCard.computeVertexNormals();
    frondGeos.push(crownCard);
  }

  return {
    woodGeo: mergeGeosWithUV(woodGeos),
    frondGeo: mergeGeosWithUV(frondGeos)
  };
}

/**
 * Smooth-shaded multi-octave granite boulder geometry with baked moss/snow vertex colors
 * on upward-facing slopes (zero flatShading, zero UV-seam displacement map).
 */
function buildRealisticBoulderGeometry() {
  const geo = new THREE.IcosahedronGeometry(1.0, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n1 = Math.sin(x * 2.8 + 0.4) * Math.cos(y * 2.5 - 0.3) * Math.sin(z * 2.7 + 0.9);
    const n2 = Math.sin(x * 6.2 - z * 5.4) * Math.cos(y * 5.8 + 1.1) * 0.45;
    const n3 = Math.cos((x + y + z) * 9.5) * 0.18;
    const disp = 1.0 + (n1 * 0.22 + n2 * 0.14 + n3 * 0.08);
    // Flatten underside slightly so boulders sit naturally in soil
    const yScale = y < -0.25 ? 0.54 : 0.72;
    pos.setXYZ(i, x * disp, y * disp * yScale, z * disp * 0.94);
  }
  geo.computeVertexNormals();

  // Subtle ambient-occlusion darkening underneath + lighter weathered granite cap
  const norm = geo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  const base = new THREE.Color('#6a727f');
  const cap = new THREE.Color('#9aa6b8');
  const dark = new THREE.Color('#303640');
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const ny = norm.getY(i);
    if (ny > 0.25) {
      tmp.copy(base).lerp(cap, THREE.MathUtils.clamp((ny - 0.25) / 0.65, 0, 1));
    } else {
      tmp.copy(base).lerp(dark, THREE.MathUtils.clamp((0.25 - ny) / 0.85, 0, 1) * 0.78);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/**
 * Instanced realistic branching conifers & smooth-shaded FBM granite boulders
 * populating all 8 chapters of the world.
 */
export function TreesAndRocks({ progressRef, isMobile }) {
  const trunksRef = useRef();
  const canopiesRef = useRef();
  const rocksRef = useRef();
  const barkMatRef = useRef();
  const canopyMatRef = useRef();
  const rockMatRef = useRef();

  const barkPBR = useMemo(() => getProceduralPBR('bark', 1, 2.5), []);
  const rockPBR = useMemo(() => getProceduralPBR('stone', 1.6, 1.6), []);
  const pineAlphaTex = useMemo(() => getFoliageAlphaTexture('pine'), []);

  const { woodGeo, frondGeo } = useMemo(() => buildRealisticConiferGeometry(202), []);
  const rockGeometry = useMemo(() => buildRealisticBoulderGeometry(), []);

  const maxTrees = isMobile ? 120 : 220;
  const maxRocks = isMobile ? 95 : 190;
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    if (!trunksRef.current || !canopiesRef.current || !rocksRef.current) return;

    const rand = createSeededRandom(9123);
    let treePlaced = 0;
    let attempts = 0;

    while (treePlaced < maxTrees && attempts < maxTrees * 6) {
      attempts++;
      const z = 14.0 - rand() * 355.0;
      if (z < -176 && z > -266 && rand() > 0.22) continue;

      const side = rand() > 0.5 ? 1 : -1;
      const minClearance = z < -165 && z > -215 ? 9.5 : 6.8;
      const x = side * (minClearance + Math.pow(rand(), 0.78) * 42.0);

      if (!canPlaceProp(x, z, 5.2)) continue;
      const y = getTerrainHeight(x, z);
      if (y < -6.0) continue;

      const scale = 0.78 + rand() * 0.92;
      const heightScale = scale * (0.88 + rand() * 0.36);

      dummy.position.set(x, y - 0.14, z);
      dummy.rotation.set((rand() - 0.5) * 0.05, rand() * Math.PI * 2, (rand() - 0.5) * 0.05);
      dummy.scale.set(scale, heightScale, scale);
      dummy.updateMatrix();

      trunksRef.current.setMatrixAt(treePlaced, dummy.matrix);
      canopiesRef.current.setMatrixAt(treePlaced, dummy.matrix);

      // Subtle per-tree hue/value variation: snow-frosted evergreens on high ridges & summit!
      const isSnowZone = z < -160 && z > -266;
      if (isSnowZone) {
        const frost = 0.72 + rand() * 0.28;
        tmpColor.setRGB(frost * 0.82, frost * 0.96, frost * 1.04);
      } else {
        const v = 0.72 + rand() * 0.42;
        tmpColor.setRGB(v * 0.78, v * 1.04, v * 0.86);
      }
      canopiesRef.current.setColorAt(treePlaced, tmpColor);
      treePlaced++;
    }

    trunksRef.current.count = treePlaced;
    canopiesRef.current.count = treePlaced;
    trunksRef.current.instanceMatrix.needsUpdate = true;
    canopiesRef.current.instanceMatrix.needsUpdate = true;
    if (canopiesRef.current.instanceColor) canopiesRef.current.instanceColor.needsUpdate = true;

    let rockPlaced = 0;
    attempts = 0;
    while (rockPlaced < maxRocks && attempts < maxRocks * 6) {
      attempts++;
      const z = 14.0 - rand() * 345.0;
      const side = rand() > 0.5 ? 1 : -1;
      const x = side * (3.6 + rand() * 38.0);

      if (!canPlaceProp(x, z, 3.4)) continue;
      const y = getTerrainHeight(x, z);
      if (y < -12.0) continue;
      // Avoid floating boulders on extreme vertical cliff faces
      const slopeX = Math.abs(getTerrainHeight(x + 1.2, z) - getTerrainHeight(x - 1.2, z));
      const slopeZ = Math.abs(getTerrainHeight(x, z + 1.2) - getTerrainHeight(x, z - 1.2));
      if (slopeX > 1.8 || slopeZ > 1.8) continue;

      const scale = 0.55 + rand() * 1.45;
      const scaleY = scale * (0.55 + rand() * 0.55);

      dummy.position.set(x, y - scaleY * 0.54, z);
      dummy.rotation.set(rand() * 0.35, rand() * Math.PI * 2, rand() * 0.35);
      dummy.scale.set(scale, scaleY, scale * (0.8 + rand() * 0.4));
      dummy.updateMatrix();

      rocksRef.current.setMatrixAt(rockPlaced, dummy.matrix);

      const isSnowRock = z < -160 && z > -266;
      const shade = isSnowRock ? 0.82 + rand() * 0.2 : 0.62 + rand() * 0.34;
      tmpColor.setRGB(shade * 0.94, shade * 0.98, shade * 1.06);
      rocksRef.current.setColorAt(rockPlaced, tmpColor);
      rockPlaced++;
    }

    rocksRef.current.count = rockPlaced;
    rocksRef.current.instanceMatrix.needsUpdate = true;
    if (rocksRef.current.instanceColor) rocksRef.current.instanceColor.needsUpdate = true;
  }, [maxTrees, maxRocks, dummy, tmpColor]);

  // Subsurface scattering on evergreen pine needles & cool Fresnel rim light on bark/canopy/boulders
  useEffect(() => {
    if (barkMatRef.current) {
      enhanceMaterial(barkMatRef.current, {
        key: 'spruce_bark_v2',
        rimColor: '#98c2e8',
        rimIntensity: 0.14,
        rimPower: 3.0
      });
    }
    if (canopyMatRef.current) {
      enhanceMaterial(canopyMatRef.current, {
        key: 'spruce_frond_v3',
        rimColor: '#5da69a',
        rimIntensity: 0.09,
        rimPower: 3.1,
        sssColor: '#2c7050',
        sssIntensity: 0.09,
        sssPower: 2.5
      });
    }
    if (rockMatRef.current) {
      enhanceMaterial(rockMatRef.current, {
        key: 'boulder_smooth_v3',
        rimColor: '#8cbef0',
        rimIntensity: 0.14,
        rimPower: 3.1
      });
    }
  }, []);

  useFrame((_, rawDelta) => {
    if (!canopyMatRef.current || !rockMatRef.current) return;
    const dt = Math.min(rawDelta, 0.05);
    const p = progressRef.current;
    const isSnow = p >= 0.62 && p < 0.90;
    const alpha = 1 - Math.exp(-3.5 * dt);

    canopyMatRef.current.color.lerp(new THREE.Color(isSnow ? '#64808a' : '#4a6b54'), alpha);
    rockMatRef.current.color.lerp(new THREE.Color(isSnow ? '#b8c8d8' : '#8c96a4'), alpha);
  });

  return (
    <group>
      {/* Realistic Tapered Flared Trunks & Woody Boughs */}
      <instancedMesh
        ref={trunksRef}
        args={[woodGeo, null, maxTrees]}
        castShadow={!isMobile}
        receiveShadow
      >
        <meshStandardMaterial
          ref={barkMatRef}
          map={barkPBR.map}
          normalMap={barkPBR.normalMap}
          normalScale={new THREE.Vector2(0.85, 0.85)}
          roughnessMap={barkPBR.roughnessMap}
          roughness={0.94}
          color="#a08876"
        />
      </instancedMesh>

      {/* Layered Alpha-Masked 256px Spruce Needle Frond Canopies */}
      <instancedMesh
        ref={canopiesRef}
        args={[frondGeo, null, maxTrees]}
        receiveShadow
      >
        <meshStandardMaterial
          ref={canopyMatRef}
          map={pineAlphaTex}
          alphaTest={0.28}
          side={THREE.DoubleSide}
          roughness={0.88}
          metalness={0.01}
          color="#4a6b54"
        />
      </instancedMesh>

      {/* Smooth Multi-Octave FBM Granite Boulders */}
      <instancedMesh
        ref={rocksRef}
        args={[rockGeometry, null, maxRocks]}
        castShadow={!isMobile}
        receiveShadow
      >
        <meshStandardMaterial
          ref={rockMatRef}
          vertexColors
          normalMap={rockPBR.normalMap}
          normalScale={new THREE.Vector2(0.18, 0.18)}
          roughnessMap={rockPBR.roughnessMap}
          roughness={0.88}
          metalness={0.05}
          color="#8c96a4"
        />
      </instancedMesh>
    </group>
  );
}
