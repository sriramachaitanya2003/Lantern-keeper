import React, { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { HUT_ANCHOR } from '../config/timeline';
import { getTerrainHeight } from '../utils/terrainMath';
import { getGlowTexture } from '../utils/glowTexture';
import { getTiledTexture, getAlphaCutoutFromBlack } from '../utils/paintedTextures';
import { getProceduralPBR, getContactShadowTexture } from '../utils/pbrMaps';
import { ScultaModel } from './ScultaAssets';

/**
 * Smooth-shaded PBR mountain cabin anchored cleanly on the trailhead plateau.
 * Features hand-painted cedar wood & granite stone, procedural normal/roughness maps,
 * overhanging rafters/eaves, roof ridge beam & layered shingle courses, braced porch posts,
 * recessed framed doorway & mullioned windows, Sculta porch lantern, and billowing smoke sprites.
 */
export function Hut() {
  const smokeRef = useRef([]);
  const glowTexture = useMemo(() => getGlowTexture(), []);
  const contactTex = useMemo(() => getContactShadowTexture(), []);
  const cloudTex = useMemo(() => getAlphaCutoutFromBlack('/textures/cloud-puff.png', 16, 110), []);
  const woodTex = useMemo(() => getTiledTexture('/textures/hut-wood.png', 2, 1.4), []);
  const roofTex = useMemo(() => getTiledTexture('/textures/hut-wood.png', 2.8, 2.4), []);
  const stoneTex = useMemo(() => getTiledTexture('/textures/shrine-stone.png', 2.2, 1), []);
  const woodPBR = useMemo(() => getProceduralPBR('wood', 2, 1.4), []);
  const stonePBR = useMemo(() => getProceduralPBR('stone', 2.2, 1), []);

  const hutY = useMemo(() => getTerrainHeight(HUT_ANCHOR.x, HUT_ANCHOR.z), []);

  const smokeCount = 12;
  const smokeParticles = useMemo(() => {
    return Array.from({ length: smokeCount }, (_, i) => ({
      yOffset: (i / smokeCount) * 5.2,
      speed: 0.65 + (i % 3) * 0.2
    }));
  }, []);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    smokeRef.current.forEach((sprite, i) => {
      if (!sprite) return;
      const p = smokeParticles[i];
      p.yOffset += Math.min(delta, 0.05) * p.speed;
      if (p.yOffset > 5.2) p.yOffset = 0;

      const life = p.yOffset / 5.2;
      sprite.position.set(
        -1.15 + Math.sin(t * 1.15 + i * 0.7) * 0.55 * life,
        4.1 + p.yOffset,
        -0.55 + Math.cos(t * 0.9 + i * 0.8) * 0.35 * life
      );
      const s = THREE.MathUtils.lerp(0.65, 2.4, life);
      sprite.scale.set(s * 1.15, s * 0.82, 1);
      if (sprite.material) {
        sprite.material.opacity = Math.sin(life * Math.PI) * 0.34;
      }
    });
  });

  return (
    <group position={[HUT_ANCHOR.x, hutY, HUT_ANCHOR.z]} rotation={[0, HUT_ANCHOR.rotY, 0]}>
      {/* Soft Contact Ground Shadow */}
      <mesh position={[0, 0.03, 0.25]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[7.8, 8.2]} />
        <meshBasicMaterial map={contactTex} transparent opacity={0.56} depthWrite={false} />
      </mesh>

      {/* Deep Stone Foundation anchored firmly into ground */}
      <mesh position={[0, -0.05, 0.15]} castShadow receiveShadow>
        <boxGeometry args={[4.45, 0.72, 5.18]} />
        <meshStandardMaterial
          map={stoneTex}
          normalMap={stonePBR.normalMap}
          normalScale={new THREE.Vector2(0.62, 0.62)}
          roughnessMap={stonePBR.roughnessMap}
          roughness={0.92}
          color="#a49fa6"
        />
      </mesh>
      {/* Stone Plinth Ledge Cap */}
      <mesh position={[0, 0.31, 0.15]} castShadow receiveShadow>
        <boxGeometry args={[4.58, 0.09, 5.32]} />
        <meshStandardMaterial
          map={stoneTex}
          normalMap={stonePBR.normalMap}
          roughness={0.9}
          color="#8f8b94"
        />
      </mesh>

      {/* Front Porch Deck & Step */}
      <mesh position={[0.75, 0.18, 2.52]} castShadow receiveShadow>
        <boxGeometry args={[2.55, 0.18, 1.05]} />
        <meshStandardMaterial
          map={woodTex}
          normalMap={woodPBR.normalMap}
          roughnessMap={woodPBR.roughnessMap}
          roughness={0.86}
          color="#ba987c"
        />
      </mesh>
      <mesh position={[0.75, 0.06, 3.05]} castShadow receiveShadow>
        <boxGeometry args={[1.65, 0.18, 0.56]} />
        <meshStandardMaterial
          map={woodTex}
          normalMap={woodPBR.normalMap}
          roughnessMap={woodPBR.roughnessMap}
          roughness={0.88}
          color="#aa8a70"
        />
      </mesh>

      {/* Wooden Cabin Body */}
      <mesh position={[0, 1.32, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.0, 2.02, 4.2]} />
        <meshStandardMaterial
          map={woodTex}
          normalMap={woodPBR.normalMap}
          normalScale={new THREE.Vector2(0.58, 0.58)}
          roughnessMap={woodPBR.roughnessMap}
          roughness={0.88}
          color="#d2b092"
        />
      </mesh>

      {/* Corner Timber Log Trim Posts */}
      {[
        [-2.0, -2.1],
        [2.0, -2.1],
        [-2.0, 2.1],
        [2.0, 2.1]
      ].map(([cx, cz], idx) => (
        <mesh key={idx} position={[cx, 1.32, cz]} castShadow>
          <cylinderGeometry args={[0.13, 0.14, 2.12, 12]} />
          <meshStandardMaterial
            map={woodTex}
            normalMap={woodPBR.normalMap}
            roughness={0.88}
            color="#6f513b"
          />
        </mesh>
      ))}

      {/* Gabled Roof - Left & Right Slants with deeper overhang */}
      <mesh position={[-1.22, 2.74, 0.22]} rotation={[0, 0, Math.PI / 4.7]} castShadow receiveShadow>
        <boxGeometry args={[2.92, 0.18, 5.45]} />
        <meshStandardMaterial
          map={roofTex}
          normalMap={woodPBR.normalMap}
          normalScale={new THREE.Vector2(0.65, 0.65)}
          roughnessMap={woodPBR.roughnessMap}
          roughness={0.84}
          color="#7f6554"
        />
      </mesh>
      <mesh position={[1.22, 2.74, 0.22]} rotation={[0, 0, -Math.PI / 4.7]} castShadow receiveShadow>
        <boxGeometry args={[2.92, 0.18, 5.45]} />
        <meshStandardMaterial
          map={roofTex}
          normalMap={woodPBR.normalMap}
          normalScale={new THREE.Vector2(0.65, 0.65)}
          roughnessMap={woodPBR.roughnessMap}
          roughness={0.84}
          color="#7f6554"
        />
      </mesh>

      {/* Overlapping Cedar Shingle Course Strips on Roof */}
      {[0.25, 0.55, 0.85].map((f, idx) => (
        <React.Fragment key={idx}>
          <mesh position={[-2.1 * f, 3.6 - 1.52 * f, 0.22]} rotation={[0, 0, Math.PI / 4.7]}>
            <boxGeometry args={[0.38, 0.05, 5.52]} />
            <meshStandardMaterial roughness={0.86} color={idx % 2 === 0 ? '#5c4638' : '#6c5343'} />
          </mesh>
          <mesh position={[2.1 * f, 3.6 - 1.52 * f, 0.22]} rotation={[0, 0, -Math.PI / 4.7]}>
            <boxGeometry args={[0.38, 0.05, 5.52]} />
            <meshStandardMaterial roughness={0.86} color={idx % 2 === 0 ? '#5c4638' : '#6c5343'} />
          </mesh>
        </React.Fragment>
      ))}

      {/* Heavy Ridge Timber Beam */}
      <mesh position={[0, 3.74, 0.22]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.13, 0.13, 5.65, 12]} />
        <meshStandardMaterial
          map={woodTex}
          normalMap={woodPBR.normalMap}
          roughness={0.84}
          color="#503a2a"
        />
      </mesh>

      {/* Gable End Triangles Fill */}
      <mesh position={[0, 2.02, 2.04]} rotation={[0, 0, Math.PI / 4]}>
        <boxGeometry args={[2.05, 2.05, 0.08]} />
        <meshStandardMaterial map={woodTex} normalMap={woodPBR.normalMap} roughness={0.88} color="#d2b092" />
      </mesh>
      <mesh position={[0, 2.02, -2.04]} rotation={[0, 0, Math.PI / 4]}>
        <boxGeometry args={[2.05, 2.05, 0.08]} />
        <meshStandardMaterial map={woodTex} normalMap={woodPBR.normalMap} roughness={0.88} color="#d2b092" />
      </mesh>

      {/* Porch Support Pillars + Header Beam + Knee Braces */}
      {[1.8, -0.2].map((px, idx) => (
        <group key={idx} position={[px, 0, 2.68]}>
          <mesh position={[0, 1.25, 0]} castShadow>
            <cylinderGeometry args={[0.085, 0.095, 2.15, 12]} />
            <meshStandardMaterial
              map={woodTex}
              normalMap={woodPBR.normalMap}
              roughness={0.86}
              color="#4a3324"
            />
          </mesh>
          {/* Base stone block */}
          <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.26, 0.16, 0.26]} />
            <meshStandardMaterial map={stoneTex} roughness={0.92} color="#7e7a82" />
          </mesh>
        </group>
      ))}
      <mesh position={[0.8, 2.34, 2.68]} castShadow>
        <boxGeometry args={[2.35, 0.16, 0.18]} />
        <meshStandardMaterial map={woodTex} roughness={0.86} color="#473123" />
      </mesh>

      {/* Recessed Framed Cabin Door with Timber Planks & Brass Handle */}
      <group position={[0.75, 1.15, 2.1]}>
        <mesh position={[0, 0, 0.02]}>
          <boxGeometry args={[1.22, 1.84, 0.08]} />
          <meshStandardMaterial roughness={0.82} color="#2c1b12" />
        </mesh>
        <mesh position={[0, -0.02, 0.045]}>
          <boxGeometry args={[0.98, 1.66, 0.05]} />
          <meshStandardMaterial
            map={woodTex}
            normalMap={woodPBR.normalMap}
            roughness={0.84}
            color="#6e4b32"
          />
        </mesh>
        {/* Warm Door Glass Pane */}
        <mesh position={[0, 0.36, 0.075]}>
          <planeGeometry args={[0.42, 0.48]} />
          <meshStandardMaterial
            color="#ffb955"
            emissive="#ff9224"
            emissiveIntensity={2.6}
            toneMapped={false}
          />
        </mesh>
        {/* Door Handle */}
        <mesh position={[0.34, -0.06, 0.095]}>
          <sphereGeometry args={[0.042, 10, 8]} />
          <meshStandardMaterial roughness={0.32} metalness={0.85} color="#cfa04c" />
        </mesh>
      </group>

      {/* Deeper Framed Glowing Window with Sill & Mullions */}
      <group position={[-1.0, 1.45, 2.1]}>
        <mesh position={[0, 0, 0.025]}>
          <boxGeometry args={[1.14, 1.12, 0.08]} />
          <meshStandardMaterial roughness={0.82} color="#342116" />
        </mesh>
        {/* Window Sill */}
        <mesh position={[0, -0.56, 0.09]}>
          <boxGeometry args={[1.26, 0.08, 0.16]} />
          <meshStandardMaterial roughness={0.86} color="#4f3626" />
        </mesh>
        <mesh position={[0, 0, 0.068]}>
          <planeGeometry args={[0.84, 0.84]} />
          <meshStandardMaterial
            color="#ffbd59"
            emissive="#ff9022"
            emissiveIntensity={3.2}
            toneMapped={false}
          />
        </mesh>
        {/* Cross Mullions */}
        <mesh position={[0, 0, 0.08]}>
          <boxGeometry args={[0.88, 0.055, 0.03]} />
          <meshStandardMaterial color="#342116" />
        </mesh>
        <mesh position={[0, 0, 0.08]}>
          <boxGeometry args={[0.055, 0.88, 0.03]} />
          <meshStandardMaterial color="#342116" />
        </mesh>
      </group>

      {/* Hanging Sculta Forged-Iron Porch Lantern */}
      <group position={[1.55, 2.04, 2.55]}>
        <ScultaModel url="/models/iron_lantern.glb" position={[0, 0, 0]} scale={0.95} />
        <mesh position={[0, 0, 0]}>
          <cylinderGeometry args={[0.075, 0.06, 0.16, 12]} />
          <meshStandardMaterial
            color="#ffd180"
            emissive="#ff9d2e"
            emissiveIntensity={3.4}
            toneMapped={false}
          />
        </mesh>
        <sprite scale={[1.6, 1.6, 1.6]}>
          <spriteMaterial
            map={glowTexture}
            color="#ffaa33"
            transparent
            opacity={0.75}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </sprite>
      </group>

      {/* Warm Hearth Light illuminating the porch, steps, and keeper */}
      <pointLight position={[0.4, 2.2, 3.2]} color="#ff9e38" intensity={22} distance={14} decay={1.6} />

      {/* Stacked Stone Chimney with Cap Bricks */}
      <mesh position={[-1.15, 2.95, -0.55]} castShadow receiveShadow>
        <boxGeometry args={[0.76, 1.9, 0.76]} />
        <meshStandardMaterial
          map={stoneTex}
          normalMap={stonePBR.normalMap}
          normalScale={new THREE.Vector2(0.55, 0.55)}
          roughnessMap={stonePBR.roughnessMap}
          roughness={0.92}
          color="#b4afb8"
        />
      </mesh>
      <mesh position={[-1.15, 3.94, -0.55]} castShadow>
        <boxGeometry args={[0.92, 0.14, 0.92]} />
        <meshStandardMaterial map={stoneTex} normalMap={stonePBR.normalMap} roughness={0.9} color="#8f8b96" />
      </mesh>

      {/* Soft Hand-Painted Billowing Chimney Smoke Sprites */}
      {smokeParticles.map((_, i) => (
        <sprite key={i} ref={(el) => (smokeRef.current[i] = el)} position={[-1.15, 4.1, -0.55]}>
          <spriteMaterial
            map={cloudTex}
            color="#e8d8ca"
            transparent
            opacity={0.3}
            depthWrite={false}
          />
        </sprite>
      ))}
    </group>
  );
}
