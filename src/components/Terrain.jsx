import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getTerrainHeight, getTrailInfoAtZ } from '../utils/terrainMath';
import { BRIDGE_BOUNDS, TARN_BOUNDS, SHRINE_ANCHOR } from '../config/timeline';
import { getProceduralPBR, ensureAOChannel } from '../utils/pbrMaps';
import { enhanceMaterial } from '../utils/shaderEnhancements';

const SCENE_TINTS = [
  new THREE.Color('#fff3e6'),
  new THREE.Color('#d2e0f2'),
  new THREE.Color('#cce4f2'),
  new THREE.Color('#c8d8eb'),
  new THREE.Color('#e8d8ec'),
  new THREE.Color('#e8f2ff'),
  new THREE.Color('#e2f2fc'),
  new THREE.Color('#dcdcf0')
];

/**
 * Procedural low-poly world terrain enhanced with:
 * - Procedural Normal Map, Roughness Map, & AO Map (seamless multi-octave FBM)
 * - Baked vertex crevice Ambient Occlusion in ravines & cliff bases
 * - Subsurface Scattering (SSS) & subtle Fresnel Rim on snowy high ridges
 */
export function Terrain({ progressRef }) {
  const materialRef = useRef();
  const terrainPBR = useMemo(() => getProceduralPBR('terrain', 26, 48), []);

  const geometry = useMemo(() => {
    const width = 210;
    const depth = 400;
    const segW = 112;
    const segD = 208;

    const geo = new THREE.PlaneGeometry(width, depth, segW, segD);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0, -168);

    const pos = geo.attributes.position;
    const count = pos.count;
    for (let i = 0; i < count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, getTerrainHeight(x, z));
    }

    // Compute smooth normals first so we can blend rock strata on steep cliffs vs moss/snow on ledges
    geo.computeVertexNormals();
    const norm = geo.attributes.normal;
    const colors = new Float32Array(count * 3);

    const colDirtPath = new THREE.Color('#6e5745');
    const colStoneFlag = new THREE.Color('#666a78');
    const colDuskGrass = new THREE.Color('#3b3a32');
    const colForestMoss = new THREE.Color('#274033');
    const colLakeBed = new THREE.Color('#1d343e');
    const colShorePebble = new THREE.Color('#475056');
    const colGorgeRock = new THREE.Color('#363f4e');
    const colAlpineRock = new THREE.Color('#535d70');
    const colCliffStrata = new THREE.Color('#2f3644');
    const colSnow = new THREE.Color('#d2e4f6');
    const colValley = new THREE.Color('#29343e');
    const tmp = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const ny = norm.getY(i);
      const steepness = THREE.MathUtils.clamp((0.88 - ny) / 0.34, 0, 1);

      // Compute real vertex crevice Ambient Occlusion from surrounding neighbors
      const nAvg =
        (getTerrainHeight(x + 2.8, z) +
          getTerrainHeight(x - 2.8, z) +
          getTerrainHeight(x, z + 2.8) +
          getTerrainHeight(x, z - 2.8)) *
        0.25;
      const concavity = Math.max(0, nAvg - y);
      const vertexAO = THREE.MathUtils.clamp(1.0 - concavity * 0.18, 0.52, 1.0);

      const isGorge = z < BRIDGE_BOUNDS.zStart + 1.5 && z > BRIDGE_BOUNDS.zEnd - 1.5;
      const nx = (x - TARN_BOUNDS.centerX) / TARN_BOUNDS.radiusX;
      const nz = (z - TARN_BOUNDS.centerZ) / TARN_BOUNDS.radiusZ;
      const tarnDist = Math.hypot(nx, nz);

      if (z > -10) {
        tmp.copy(colDuskGrass);
      } else if (z > -44) {
        const t = THREE.MathUtils.clamp((-10 - z) / 34, 0, 1);
        tmp.copy(colDuskGrass).lerp(colForestMoss, t);
      } else if (tarnDist < 1.18) {
        if (y < TARN_BOUNDS.waterY - 0.1) {
          tmp.copy(colLakeBed);
        } else {
          tmp.copy(colShorePebble).lerp(colForestMoss, THREE.MathUtils.clamp((y - TARN_BOUNDS.waterY) / 1.5, 0, 1));
        }
      } else if (isGorge) {
        tmp.copy(colGorgeRock);
      } else if (z > -152) {
        const t = THREE.MathUtils.clamp((-112 - z) / 40, 0, 1);
        tmp.copy(colGorgeRock).lerp(colAlpineRock, t);
        const shrineD = Math.hypot(x - SHRINE_ANCHOR.x, z - SHRINE_ANCHOR.z);
        if (shrineD < 9.0) {
          tmp.lerp(colStoneFlag, (1 - shrineD / 9.0) * 0.72);
        }
      } else if (z > -256) {
        const snowT = THREE.MathUtils.clamp((-152 - z) / 34, 0, 1);
        const hSnow = THREE.MathUtils.clamp((y - 12.0) / 8.0, 0, 1);
        // Snow clings softly to flatter faces while steep cliffs expose dark granite
        const blend = Math.max(snowT * 0.88, hSnow) * (1.0 - steepness * 0.72);
        tmp.copy(colAlpineRock).lerp(colSnow, blend);
      } else {
        const dropT = THREE.MathUtils.clamp((-255 - z) / 22, 0, 1);
        const peakSnow = THREE.MathUtils.clamp((y - 8.0) / 14.0, 0, 1);
        tmp.copy(colSnow).lerp(colValley, dropT);
        if (y > 8.5) tmp.lerp(colSnow, peakSnow * 0.85 * (1.0 - steepness * 0.65));
      }

      // Slope-based horizontal rock strata banding on steep cliff walls
      if (steepness > 0.08) {
        const strata = 0.86 + Math.sin(y * 1.9 + x * 0.22 + z * 0.18) * 0.14;
        const strataCol = colCliffStrata.clone().multiplyScalar(strata);
        tmp.lerp(strataCol, steepness * 0.78);
      }

      if (z <= 8 && z >= -254.5 && !isGorge && tarnDist >= 0.96) {
        const trail = getTrailInfoAtZ(z);
        const dist = Math.abs(x - trail.x);
        if (dist < 2.2) {
          const pathMix = THREE.MathUtils.smoothstep(2.2, 0.25, dist);
          const pathTone =
            z < -156
              ? colSnow.clone().lerp(colAlpineRock, 0.35)
              : z < -118 && z > -150
                ? colStoneFlag
                : colDirtPath;
          tmp.lerp(pathTone, pathMix * 0.74);
        }
      }

      // Subtle organic micro-variation so ground never looks flat
      const grain = 0.94 + Math.sin(x * 1.35) * Math.cos(z * 1.15) * 0.06;
      tmp.multiplyScalar(vertexAO * grain);

      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    ensureAOChannel(geo);
    return geo;
  }, []);

  // Inject subtle SSS snow translucency & cool atmospheric Fresnel rim
  useEffect(() => {
    if (!materialRef.current) return;
    enhanceMaterial(materialRef.current, {
      key: 'terrain',
      rimColor: '#90c2f0',
      rimIntensity: 0.14,
      rimPower: 3.4,
      sssColor: '#9be0ff',
      sssIntensity: 0.08,
      sssPower: 2.2
    });
  }, []);

  useFrame((_, rawDelta) => {
    if (!materialRef.current) return;
    const dt = Math.min(rawDelta, 0.05);
    const p = progressRef.current;

    let idx = 0;
    if (p < 0.10) idx = 0;
    else if (p < 0.23) idx = 1;
    else if (p < 0.37) idx = 2;
    else if (p < 0.50) idx = 3;
    else if (p < 0.64) idx = 4;
    else if (p < 0.77) idx = 5;
    else if (p < 0.89) idx = 6;
    else idx = 7;

    materialRef.current.color.lerp(SCENE_TINTS[idx], 1 - Math.exp(-3.5 * dt));

    const u = materialRef.current.userData.shaderUniforms;
    if (u) {
      // Amplify ice/snow Subsurface Scattering visibly on Snow Ridge & Summit
      const snowFactor = THREE.MathUtils.clamp((p - 0.58) / 0.12, 0, 1) * (1 - THREE.MathUtils.clamp((p - 0.90) / 0.1, 0, 1));
      u.uSSSIntensity.value = THREE.MathUtils.lerp(0.05, 0.22, snowFactor);
      u.uRimIntensity.value = idx === 0 ? 0.1 : idx >= 5 ? 0.22 : 0.14;
      u.uRimColor.value.set(idx === 0 ? '#ffa96b' : idx === 6 ? '#7de8dc' : '#94c4f5');
    }
  });

  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial
        ref={materialRef}
        vertexColors
        normalMap={terrainPBR.normalMap}
        normalScale={new THREE.Vector2(0.42, 0.42)}
        roughnessMap={terrainPBR.roughnessMap}
        aoMap={terrainPBR.aoMap}
        aoMapIntensity={0.44}
        roughness={0.92}
        metalness={0.04}
        color="#fff3e6"
      />
    </mesh>
  );
}
