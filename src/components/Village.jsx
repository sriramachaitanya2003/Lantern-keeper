import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getTerrainHeight } from '../utils/terrainMath';
import { getGlowTexture } from '../utils/glowTexture';
import { getTiledTexture, getAlphaCutoutFromBlack } from '../utils/paintedTextures';
import { getProceduralPBR } from '../utils/pbrMaps';

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Peaceful valley village nestled in the open basin below the overlook cliff (-280..-334).
 * Upgraded with smooth-shaded PBR cedar walls, overhanging shingle roofs, stone chimneys,
 * ridge beams, glowing framed windows, and soft billowing cloud-puff smoke sprites.
 */
export function Village({ progressRef }) {
  const windowMaterialsRef = useRef([]);
  const smokeRefs = useRef([]);
  const glowTexture = useMemo(() => getGlowTexture(), []);
  const cloudTex = useMemo(() => getAlphaCutoutFromBlack('/textures/cloud-puff.png', 16, 110), []);
  const woodTex = useMemo(() => getTiledTexture('/textures/hut-wood.png', 1.4, 1.0), []);
  const stoneTex = useMemo(() => getTiledTexture('/textures/shrine-stone.png', 1.2, 1.0), []);
  const woodPBR = useMemo(() => getProceduralPBR('wood', 1.4, 1.0), []);

  const cottages = useMemo(() => {
    const rand = seededRand(8877);
    const list = [];
    const count = 48;
    for (let i = 0; i < count; i++) {
      const row = Math.floor(i / 8);
      const col = (i % 8) - 3.5;
      const x = col * 8.2 + (rand() - 0.5) * 4.4;
      const z = -280.0 - row * 8.4 + (rand() - 0.5) * 3.6;
      const y = getTerrainHeight(x, z) - 0.15;
      const scale = 0.9 + rand() * 0.6;
      const rotY = (rand() - 0.5) * 0.65;
      const roofTone = i % 3 === 0 ? '#5c4034' : i % 3 === 1 ? '#453e4e' : '#634838';
      list.push({ id: i, pos: [x, y, z], scale, rotY, roofTone });
    }
    return list;
  }, []);

  const smokePuffs = useMemo(() => {
    return cottages.filter((_, i) => i % 4 === 0).map((c, idx) => ({
      x: c.pos[0] + 0.6 * c.scale,
      baseY: c.pos[1] + 3.5 * c.scale,
      z: c.pos[2] + 0.5 * c.scale,
      offset: (idx * 1.4) % 8.0,
      phase: idx * 0.8
    }));
  }, [cottages]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const p = progressRef.current;
    const villageFactor = THREE.MathUtils.clamp((p - 0.80) / 0.16, 0, 1);
    const intensity = 2.6 + villageFactor * 3.2;

    windowMaterialsRef.current.forEach((mat) => {
      if (mat) mat.emissiveIntensity = intensity;
    });

    smokeRefs.current.forEach((sprite, i) => {
      if (!sprite) return;
      const s = smokePuffs[i];
      s.offset += dt * 0.8;
      if (s.offset > 8.5) s.offset = 0;
      const life = s.offset / 8.5;
      sprite.position.set(
        s.x + Math.sin(t * 0.8 + s.phase) * 1.3 * life,
        s.baseY + s.offset,
        s.z + Math.cos(t * 0.6 + s.phase) * 0.8 * life
      );
      const sc = THREE.MathUtils.lerp(1.2, 4.2, life);
      sprite.scale.set(sc * 1.15, sc * 0.82, 1);
      if (sprite.material) {
        sprite.material.opacity = Math.sin(life * Math.PI) * 0.24;
      }
    });
  });

  return (
    <group>
      {cottages.map((c, idx) => (
        <group key={c.id} position={c.pos} rotation={[0, c.rotY, 0]} scale={c.scale}>
          {/* Stone foundation base */}
          <mesh position={[0, 0.12, 0]} receiveShadow>
            <boxGeometry args={[2.46, 0.3, 2.86]} />
            <meshStandardMaterial map={stoneTex} roughness={0.92} color="#8e8a92" />
          </mesh>
          {/* PBR Timber Wall Body */}
          <mesh position={[0, 0.94, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.3, 1.72, 2.7]} />
            <meshStandardMaterial
              map={woodTex}
              normalMap={woodPBR.normalMap}
              normalScale={new THREE.Vector2(0.42, 0.42)}
              roughnessMap={woodPBR.roughnessMap}
              roughness={0.88}
              color="#9a7e68"
            />
          </mesh>
          {/* Overhanging Pitched Roof */}
          <mesh position={[0, 2.38, 0]} rotation={[0, 0, Math.PI / 4]} castShadow>
            <boxGeometry args={[1.92, 1.92, 3.12]} />
            <meshStandardMaterial
              map={woodTex}
              normalMap={woodPBR.normalMap}
              roughness={0.84}
              color={c.roofTone}
            />
          </mesh>
          {/* Roof Ridge Beam */}
          <mesh position={[0, 3.08, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.09, 0.09, 3.24, 8]} />
            <meshStandardMaterial roughness={0.86} color="#34261e" />
          </mesh>
          {/* Stone Chimney */}
          <mesh position={[0.62, 2.92, 0.5]}>
            <boxGeometry args={[0.42, 1.05, 0.42]} />
            <meshStandardMaterial map={stoneTex} roughness={0.92} color="#88848c" />
          </mesh>

          {/* Warm Glowing Framed Windows */}
          <mesh position={[0.48, 0.9, 1.37]}>
            <planeGeometry args={[0.58, 0.58]} />
            <meshStandardMaterial
              ref={(el) => (windowMaterialsRef.current[idx * 2] = el)}
              color="#ffc266"
              emissive="#ff9926"
              emissiveIntensity={3.2}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[-0.48, 0.9, 1.37]}>
            <planeGeometry args={[0.52, 0.52]} />
            <meshStandardMaterial
              color="#ffc266"
              emissive="#ff9926"
              emissiveIntensity={3.2}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[-1.17, 0.9, -0.2]} rotation={[0, -Math.PI / 2, 0]}>
            <planeGeometry args={[0.54, 0.54]} />
            <meshStandardMaterial
              ref={(el) => (windowMaterialsRef.current[idx * 2 + 1] = el)}
              color="#ffc266"
              emissive="#ff9926"
              emissiveIntensity={3.2}
              toneMapped={false}
            />
          </mesh>

          {idx % 2 === 0 && (
            <sprite position={[0, 1.2, 1.6]} scale={[3.8, 3.8, 3.8]}>
              <spriteMaterial
                map={glowTexture}
                color="#ff9b2e"
                transparent
                opacity={0.44}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
              />
            </sprite>
          )}
        </group>
      ))}

      {/* Soft Hand-Painted Village Chimney Smoke Sprites */}
      {smokePuffs.map((s, i) => (
        <sprite key={i} ref={(el) => (smokeRefs.current[i] = el)} position={[s.x, s.baseY, s.z]}>
          <spriteMaterial
            map={cloudTex}
            color="#d8d2d0"
            transparent
            opacity={0.22}
            depthWrite={false}
          />
        </sprite>
      ))}

      {/* Warm golden village basin bounce lights */}
      <pointLight position={[0, 6, -304]} color="#ff9e38" intensity={120} distance={78} decay={1.25} />
      <pointLight position={[-22, 4, -292]} color="#ff8e24" intensity={80} distance={58} decay={1.25} />
      <pointLight position={[22, 4, -314]} color="#ffa842" intensity={80} distance={58} decay={1.25} />
    </group>
  );
}
