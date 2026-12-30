import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { getTerrainHeight, canPlaceProp } from '../utils/terrainMath';
import { getProceduralPBR, getFoliageAlphaTexture } from '../utils/pbrMaps';
import { enhanceMaterial } from '../utils/shaderEnhancements';

function createSeededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function mergeGeos(list) {
  const nonIndexed = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let totalVerts = 0;
  nonIndexed.forEach((g) => {
    totalVerts += g.attributes.position.count;
  });

  const posArr = new Float32Array(totalVerts * 3);
  const normArr = new Float32Array(totalVerts * 3);
  const uvArr = new Float32Array(totalVerts * 2);
  let pOff = 0;
  let uOff = 0;

  nonIndexed.forEach((g) => {
    if (!g.attributes.normal) g.computeVertexNormals();
    posArr.set(g.attributes.position.array, pOff);
    normArr.set(g.attributes.normal.array, pOff);
    pOff += g.attributes.position.array.length;
    if (g.attributes.uv) {
      uvArr.set(g.attributes.uv.array, uOff);
    }
    uOff += g.attributes.position.count * 2;
  });

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  return merged;
}

/**
 * Recursive 3D Fractal Branching Tree Generator (smooth organic TubeGeometry limbs).
 * Returns { woodGeo, frondGeo } with lush layered 256px alpha-masked bough clusters.
 */
function buildFractalTreeGeometry(seed = 101) {
  const rand = createSeededRand(seed);
  const branchGeos = [];
  const frondGeos = [];
  const UP = new THREE.Vector3(0, 1, 0);

  function addTaperedCurve(origin, dir, length, rStart, rEnd, bendAmp) {
    const mid = origin
      .clone()
      .addScaledVector(dir, length * 0.5)
      .add(new THREE.Vector3((rand() - 0.5) * bendAmp, (rand() - 0.3) * bendAmp * 0.4, (rand() - 0.5) * bendAmp));
    const end = origin.clone().addScaledVector(dir, length);
    const curve = new THREE.CatmullRomCurve3([origin.clone(), mid, end]);

    const rings = 6;
    const segs = 7;
    const frames = curve.computeFrenetFrames(rings, false);
    const pos = [];
    const uv = [];
    const idx = [];

    for (let i = 0; i <= rings; i++) {
      const t = i / rings;
      const pt = curve.getPoint(t);
      const N = frames.normals[i];
      const B = frames.binormals[i];
      const flare = rStart > 0.18 ? Math.exp(-t * 8.0) * 0.12 : 0;
      const r = THREE.MathUtils.lerp(rStart, rEnd, t) + flare;
      for (let j = 0; j <= segs; j++) {
        const a = (j / segs) * Math.PI * 2;
        pos.push(
          pt.x + (Math.cos(a) * N.x + Math.sin(a) * B.x) * r,
          pt.y + (Math.cos(a) * N.y + Math.sin(a) * B.y) * r,
          pt.z + (Math.cos(a) * N.z + Math.sin(a) * B.z) * r
        );
        uv.push(j / segs, t * 2.2);
      }
    }
    const stride = segs + 1;
    for (let i = 0; i < rings; i++) {
      for (let j = 0; j < segs; j++) {
        const a = i * stride + j;
        const b = a + stride;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    branchGeos.push(geo);
    return curve;
  }

  function addBranch(origin, dir, length, radius, depth) {
    const rEnd = radius * 0.58;
    const curve = addTaperedCurve(origin, dir, length, radius, rEnd, length * (depth === 0 ? 0.08 : 0.16));
    const end = curve.getPoint(1);

    if (depth >= 2) {
      // Triple-crossed arched 256px alpha-masked evergreen frond cards at branch tips
      const quat = new THREE.Quaternion().setFromUnitVectors(UP, curve.getTangent(0.95));
      const cardSize = 1.65 + rand() * 0.55;
      for (let k = 0; k < 3; k++) {
        const plane = new THREE.PlaneGeometry(cardSize, cardSize * 1.18, 2, 2);
        const cp = plane.attributes.position;
        for (let v = 0; v < cp.count; v++) {
          cp.setZ(v, -cp.getX(v) * cp.getX(v) * 0.12);
        }
        plane.translate(0, cardSize * 0.2, 0);
        const fQuat = quat.clone().multiply(
          new THREE.Quaternion().setFromEuler(
            new THREE.Euler(0.45 + (rand() - 0.5) * 0.35, k * ((Math.PI * 2) / 3) + rand() * 0.3, (rand() - 0.5) * 0.25)
          )
        );
        const fMat = new THREE.Matrix4().compose(end, fQuat, new THREE.Vector3(1, 1, 1));
        plane.applyMatrix4(fMat);
        plane.computeVertexNormals();
        frondGeos.push(plane);
      }
      return;
    }

    const children = depth === 0 ? 5 : 3;
    for (let i = 0; i < children; i++) {
      const azimuth = (i / children) * Math.PI * 2 + rand() * 0.55;
      const spread = depth === 0 ? 0.55 + rand() * 0.22 : 0.65 + rand() * 0.25;
      const childDir = dir
        .clone()
        .add(new THREE.Vector3(Math.cos(azimuth) * spread, 0.26 + rand() * 0.22, Math.sin(azimuth) * spread))
        .normalize();

      const startT = depth === 0 ? 0.52 + (i / children) * 0.42 : 0.82;
      const childOrigin = curve.getPoint(Math.min(startT, 0.98));
      addBranch(childOrigin, childDir, length * (0.64 + rand() * 0.14), radius * 0.56, depth + 1);
    }

    if (depth === 0) {
      const topDir = dir
        .clone()
        .add(new THREE.Vector3((rand() - 0.5) * 0.14, 0.52, (rand() - 0.5) * 0.14))
        .normalize();
      addBranch(end, topDir, length * 0.7, radius * 0.52, 1);
    }
  }

  addBranch(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1, 0), 2.95, 0.26, 0);
  return {
    woodGeo: mergeGeos(branchGeos),
    frondGeo: mergeGeos(frondGeos)
  };
}

/**
 * Hero Recursive Fractal Trees + High-Detail Alpha-Masked Evergreen Fronds + Shrine Ivy Curtain.
 */
export function FractalTrees({ isMobile }) {
  const barkRef = useRef();
  const frondRef = useRef();
  const barkMatRef = useRef();
  const frondMatRef = useRef();

  const barkPBR = useMemo(() => getProceduralPBR('bark', 1, 2.5), []);
  const pineAlphaTex = useMemo(() => getFoliageAlphaTexture('pine'), []);
  const ivyAlphaTex = useMemo(() => getFoliageAlphaTexture('ivy'), []);

  const { woodGeo, frondGeo } = useMemo(() => buildFractalTreeGeometry(707), []);

  const placements = useMemo(() => {
    const spots = [
      [-9.2, 6.2, 1.25],
      [6.2, 4.8, 1.08],
      [-7.8, -12.5, 1.15],
      [6.4, -18.0, 1.3],
      [-8.5, -28.0, 1.2],
      [7.2, -36.0, 1.1],
      [-11.5, -46.0, 1.35],
      [9.5, -45.5, 1.18],
      [-16.0, -61.0, 1.4],
      [15.5, -58.5, 1.28],
      [-11.0, -76.5, 1.2],
      [9.8, -77.5, 1.15],
      [-9.0, -125.0, 1.12],
      [8.8, -127.0, 1.22],
      [-10.2, -142.0, 1.15],
      [9.6, -143.5, 1.25],
      [-11.0, -162.0, 1.05],
      [10.8, -172.0, 1.0]
    ];
    return spots
      .filter(([x, z]) => canPlaceProp(x, z, 3.6))
      .map(([x, z, s], idx) => ({
        x,
        y: getTerrainHeight(x, z) - 0.22,
        z,
        scale: s,
        rotY: idx * 1.7
      }));
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    if (!barkRef.current || !frondRef.current) return;
    placements.forEach((pt, idx) => {
      dummy.position.set(pt.x, pt.y, pt.z);
      dummy.rotation.set(0, pt.rotY, 0);
      dummy.scale.setScalar(pt.scale);
      dummy.updateMatrix();
      barkRef.current.setMatrixAt(idx, dummy.matrix);
      frondRef.current.setMatrixAt(idx, dummy.matrix);
    });
    barkRef.current.count = placements.length;
    frondRef.current.count = placements.length;
    barkRef.current.instanceMatrix.needsUpdate = true;
    frondRef.current.instanceMatrix.needsUpdate = true;
  }, [placements, dummy]);

  useEffect(() => {
    if (barkMatRef.current) {
      enhanceMaterial(barkMatRef.current, {
        key: 'fractal_bark_v2',
        rimColor: '#98c2e8',
        rimIntensity: 0.16,
        rimPower: 3.0
      });
    }
    if (frondMatRef.current) {
      enhanceMaterial(frondMatRef.current, {
        key: 'fractal_frond_v3',
        rimColor: '#5da69a',
        rimIntensity: 0.1,
        rimPower: 3.0,
        sssColor: '#327656',
        sssIntensity: 0.1,
        sssPower: 2.5
      });
    }
  }, []);

  const shrineGateY = useMemo(() => getTerrainHeight(0, -130.5), []);

  return (
    <group>
      {/* Smooth Curved Recursive Fractal Trunks & Limbs */}
      <instancedMesh
        ref={barkRef}
        args={[woodGeo, null, placements.length]}
        castShadow={!isMobile}
        receiveShadow
      >
        <meshStandardMaterial
          ref={barkMatRef}
          map={barkPBR.map}
          normalMap={barkPBR.normalMap}
          normalScale={new THREE.Vector2(0.88, 0.88)}
          roughnessMap={barkPBR.roughnessMap}
          roughness={0.94}
          color="#a8907e"
        />
      </instancedMesh>

      {/* Triple-Crossed Arched 256px Evergreen Needle Fronds */}
      <instancedMesh
        ref={frondRef}
        args={[frondGeo, null, placements.length]}
      >
        <meshStandardMaterial
          ref={frondMatRef}
          map={pineAlphaTex}
          alphaTest={0.28}
          side={THREE.DoubleSide}
          roughness={0.88}
          color="#4d6f56"
        />
      </instancedMesh>

      {/* Alpha-Masked Hanging Moss/Ivy Curtains beneath Mountain Shrine Torii */}
      {[-2.1, 2.1].map((ix, idx) => (
        <mesh key={`ivy-${idx}`} position={[ix, shrineGateY + 3.55, -130.22]}>
          <planeGeometry args={[1.15, 1.4]} />
          <meshStandardMaterial
            map={ivyAlphaTex}
            alphaTest={0.35}
            side={THREE.DoubleSide}
            roughness={0.88}
            color="#a6c4aa"
          />
        </mesh>
      ))}
    </group>
  );
}
