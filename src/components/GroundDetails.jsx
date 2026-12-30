import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getTerrainHeight, getTrailInfoAtZ, canPlaceProp } from '../utils/terrainMath';
import { getFoliageAlphaTexture, getProceduralPBR } from '../utils/pbrMaps';
import { BRIDGE_BOUNDS, TARN_BOUNDS } from '../config/timeline';

function createSeededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildGrassClumpGeometry() {
  const planes = [];
  for (let i = 0; i < 3; i++) {
    const p = new THREE.PlaneGeometry(0.95, 0.72, 1, 2);
    p.translate(0, 0.34, 0);
    p.rotateY((i / 3) * Math.PI);
    planes.push(p.toNonIndexed());
  }
  let totalVerts = 0;
  planes.forEach((g) => {
    totalVerts += g.attributes.position.count;
  });
  const posArr = new Float32Array(totalVerts * 3);
  const uvArr = new Float32Array(totalVerts * 2);
  let pOff = 0;
  let uOff = 0;
  planes.forEach((g) => {
    posArr.set(g.attributes.position.array, pOff);
    uvArr.set(g.attributes.uv.array, uOff);
    pOff += g.attributes.position.array.length;
    uOff += g.attributes.uv.array.length;
  });
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  merged.computeVertexNormals();
  return merged;
}

/**
 * Instanced organic alpine grass/fern tufts with live vertex wind sway
 * and smooth river/trailside pebbles grounding the path across Chapters I–V.
 */
export function GroundDetails({ isMobile }) {
  const grassRef = useRef();
  const pebbleRef = useRef();
  const grassMatRef = useRef();
  const timeUniformRef = useRef({ value: 0 });

  const grassTex = useMemo(() => getFoliageAlphaTexture('grass'), []);
  const stonePBR = useMemo(() => getProceduralPBR('stone', 1, 1), []);
  const grassGeo = useMemo(() => buildGrassClumpGeometry(), []);
  const pebbleGeo = useMemo(() => {
    const g = new THREE.IcosahedronGeometry(0.18, 2);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const n = 1.0 + Math.sin(x * 11.0 + z * 9.0) * 0.14;
      pos.setXYZ(i, x * n * 1.18, y * 0.56 * n, z * n * 0.92);
    }
    g.computeVertexNormals();
    return g;
  }, []);

  const maxGrass = isMobile ? 220 : 520;
  const maxPebbles = isMobile ? 140 : 320;
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    if (!grassRef.current || !pebbleRef.current) return;
    const rand = createSeededRandom(5519);

    let gPlaced = 0;
    let attempts = 0;
    while (gPlaced < maxGrass && attempts < maxGrass * 7) {
      attempts++;
      // Chapters I–V: trailhead meadow through shrine approach (before deep snow)
      const z = 11.0 - rand() * 165.0;
      if (z < BRIDGE_BOUNDS.zStart + 1.8 && z > BRIDGE_BOUNDS.zEnd - 1.8) continue;

      const trail = getTrailInfoAtZ(z);
      const side = rand() > 0.5 ? 1 : -1;
      const offset = 1.65 + Math.pow(rand(), 0.72) * 14.5;
      const x = trail.x + side * offset;

      const nx = (x - TARN_BOUNDS.centerX) / TARN_BOUNDS.radiusX;
      const nz = (z - TARN_BOUNDS.centerZ) / TARN_BOUNDS.radiusZ;
      if (Math.hypot(nx, nz) < 0.94) continue;
      if (!canPlaceProp(x, z, 2.0)) continue;

      const y = getTerrainHeight(x, z);
      if (y < TARN_BOUNDS.waterY + 0.08 && Math.hypot(nx, nz) < 1.25) continue;

      const s = 0.62 + rand() * 0.72;
      dummy.position.set(x, y - 0.05, z);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.set(s, s * (0.75 + rand() * 0.55), s);
      dummy.updateMatrix();
      grassRef.current.setMatrixAt(gPlaced, dummy.matrix);

      // Subtle biome-aware tint variation
      if (z > -12) tmpColor.setRGB(0.86 + rand() * 0.14, 0.78 + rand() * 0.16, 0.64 + rand() * 0.14);
      else if (z > -112) tmpColor.setRGB(0.62 + rand() * 0.18, 0.88 + rand() * 0.16, 0.68 + rand() * 0.14);
      else tmpColor.setRGB(0.76 + rand() * 0.16, 0.82 + rand() * 0.14, 0.74 + rand() * 0.14);
      grassRef.current.setColorAt(gPlaced, tmpColor);
      gPlaced++;
    }
    grassRef.current.count = gPlaced;
    grassRef.current.instanceMatrix.needsUpdate = true;
    if (grassRef.current.instanceColor) grassRef.current.instanceColor.needsUpdate = true;

    let pPlaced = 0;
    attempts = 0;
    while (pPlaced < maxPebbles && attempts < maxPebbles * 6) {
      attempts++;
      const z = 10.0 - rand() * 255.0;
      if (z < BRIDGE_BOUNDS.zStart + 1.0 && z > BRIDGE_BOUNDS.zEnd - 1.0) continue;

      const trail = getTrailInfoAtZ(z);
      const side = rand() > 0.5 ? 1 : -1;
      const x = trail.x + side * (1.25 + rand() * 4.8);
      const nx = (x - TARN_BOUNDS.centerX) / TARN_BOUNDS.radiusX;
      const nz = (z - TARN_BOUNDS.centerZ) / TARN_BOUNDS.radiusZ;
      if (Math.hypot(nx, nz) < 0.96) continue;

      const y = getTerrainHeight(x, z);
      const slopeX = Math.abs(getTerrainHeight(x + 0.8, z) - getTerrainHeight(x - 0.8, z));
      const slopeZ = Math.abs(getTerrainHeight(x, z + 0.8) - getTerrainHeight(x, z - 0.8));
      if (slopeX > 1.1 || slopeZ > 1.1) continue;
      const s = 0.55 + rand() * 1.45;
      dummy.position.set(x, y - 0.14 * s, z);
      dummy.rotation.set(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.4);
      dummy.scale.set(s, s * (0.65 + rand() * 0.5), s * (0.8 + rand() * 0.4));
      dummy.updateMatrix();
      pebbleRef.current.setMatrixAt(pPlaced, dummy.matrix);

      const gShade = z < -160 ? 0.65 + rand() * 0.25 : 0.38 + rand() * 0.28;
      tmpColor.setRGB(gShade, gShade * 1.02, gShade * 1.08);
      pebbleRef.current.setColorAt(pPlaced, tmpColor);
      pPlaced++;
    }
    pebbleRef.current.count = pPlaced;
    pebbleRef.current.instanceMatrix.needsUpdate = true;
    if (pebbleRef.current.instanceColor) pebbleRef.current.instanceColor.needsUpdate = true;
  }, [maxGrass, maxPebbles, dummy, tmpColor]);

  // Attach gentle wind sway to grass blade tips via onBeforeCompile
  useEffect(() => {
    const mat = grassMatRef.current;
    if (!mat) return;
    mat.customProgramCacheKey = () => 'lk_grass_sway_v1';
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = timeUniformRef.current;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uTime;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float tipFactor = clamp(position.y / 0.7, 0.0, 1.0);
          #ifdef USE_INSTANCING
            vec3 instPos = instanceMatrix[3].xyz;
            float swayPhase = instPos.x * 0.45 + instPos.z * 0.32;
          #else
            float swayPhase = 0.0;
          #endif
          transformed.x += sin(uTime * 1.9 + swayPhase) * 0.11 * tipFactor * tipFactor;
          transformed.z += cos(uTime * 1.5 + swayPhase * 1.3) * 0.07 * tipFactor * tipFactor;`
        );
    };
    mat.needsUpdate = true;
  }, []);

  useFrame((state) => {
    timeUniformRef.current.value = state.clock.elapsedTime;
  });

  return (
    <group>
      <instancedMesh ref={grassRef} args={[grassGeo, null, maxGrass]} receiveShadow>
        <meshStandardMaterial
          ref={grassMatRef}
          map={grassTex}
          alphaTest={0.34}
          side={THREE.DoubleSide}
          roughness={0.86}
          color="#c8dbc2"
        />
      </instancedMesh>

      <instancedMesh ref={pebbleRef} args={[pebbleGeo, null, maxPebbles]} receiveShadow>
        <meshStandardMaterial
          normalMap={stonePBR.normalMap}
          normalScale={new THREE.Vector2(0.18, 0.18)}
          roughnessMap={stonePBR.roughnessMap}
          roughness={0.88}
          metalness={0.04}
          color="#b2b9c4"
        />
      </instancedMesh>
    </group>
  );
}
