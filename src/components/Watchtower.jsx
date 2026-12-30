import React, { useMemo, useRef, useState, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { WATCHTOWER_ANCHOR } from '../config/timeline';
import { getTerrainHeight } from '../utils/terrainMath';
import { getGlowTexture } from '../utils/glowTexture';
import { getTiledTexture, getPrayerFlagTextures } from '../utils/paintedTextures';
import { getProceduralPBR } from '../utils/pbrMaps';
import { enhanceMaterial } from '../utils/shaderEnhancements';
import { ScultaModel } from './ScultaAssets';

/**
 * Chapter VII: Cliffside Summit Watchtower & Lighthouse Beacon
 * Rising above the Sea of Clouds. Click the crown or walk past to ignite a soaring
 * golden rotating volumetric beacon beam across the aurora sky.
 */
export function Watchtower({ progressRef, beaconLit, onIgniteBeacon }) {
  const beamRef = useRef();
  const coreRef = useRef();
  const haloRef = useRef();
  const lightRef = useRef();
  const autoIgnitedRef = useRef(false);
  const [hovered, setHovered] = useState(false);

  const glowTexture = useMemo(() => getGlowTexture(), []);
  const stoneBaseTex = useMemo(() => getTiledTexture('/textures/shrine-stone.png', 2.8, 1.2), []);
  const stoneShaftTex = useMemo(() => getTiledTexture('/textures/shrine-stone.png', 2.4, 2.8), []);
  const woodDeckTex = useMemo(() => getTiledTexture('/textures/hut-wood.png', 2.4, 0.8), []);
  const flagTextures = useMemo(() => getPrayerFlagTextures('/textures/prayer-flags.png'), []);
  const stonePBR = useMemo(() => getProceduralPBR('stone', 2.4, 2.8), []);
  const crownRimOptions = useMemo(
    () => ({
      key: 'sculta_crown_rim',
      rimColor: '#8ee6dc',
      rimIntensity: 0.36,
      rimPower: 2.5
    }),
    []
  );
  const shaftMatRef = useRef();
  const flagRefs = useRef([]);

  useEffect(() => {
    if (shaftMatRef.current) {
      enhanceMaterial(shaftMatRef.current, {
        key: 'watchtower_shaft',
        rimColor: '#8ee6dc',
        rimIntensity: 0.34,
        rimPower: 2.6
      });
    }
  }, []);
  const groundY = useMemo(
    () => getTerrainHeight(WATCHTOWER_ANCHOR.x, WATCHTOWER_ANCHOR.z),
    []
  );

  const handleClick = (e) => {
    e.stopPropagation();
    onIgniteBeacon?.();
  };

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const p = progressRef.current;

    if (p < 0.72 && !beaconLit) autoIgnitedRef.current = false;
    if (!autoIgnitedRef.current && p >= 0.83 && !beaconLit) {
      autoIgnitedRef.current = true;
      onIgniteBeacon?.();
    }

    const active = beaconLit || p >= 0.83;
    const pulse = active ? 1.0 + Math.sin(t * 5.2) * 0.1 : 0.05;
    const alpha = 1 - Math.exp(-3.5 * dt);

    if (beamRef.current) {
      beamRef.current.rotation.y += dt * (active ? 0.55 : 0.1);
      // Fade beam cleanly when at the Village overlook so it never washes out the valley vista
      const overlookFade = 1.0 - THREE.MathUtils.clamp((p - 0.87) / 0.05, 0, 1);
      beamRef.current.visible = active && overlookFade > 0.02;
      beamRef.current.children.forEach((m) => {
        if (m.material) m.material.opacity = 0.11 * overlookFade;
      });
    }
    if (coreRef.current && coreRef.current.material) {
      coreRef.current.material.emissiveIntensity = THREE.MathUtils.lerp(
        coreRef.current.material.emissiveIntensity,
        active ? 4.8 * pulse : hovered ? 1.4 : 0.25,
        alpha
      );
    }
    if (haloRef.current) {
      haloRef.current.material.opacity = THREE.MathUtils.lerp(
        haloRef.current.material.opacity,
        active ? 0.9 : hovered ? 0.35 : 0.08,
        alpha
      );
      const s = active ? 11.5 * pulse : 3.2;
      haloRef.current.scale.set(s, s, 1);
    }
    if (lightRef.current) {
      lightRef.current.intensity = THREE.MathUtils.lerp(
        lightRef.current.intensity,
        active ? 140 * pulse : 0,
        alpha
      );
    }

    // Wind-fluttering prayer flag line anchored to the Watchtower cliff deck
    flagRefs.current.forEach((f, idx) => {
      if (!f) return;
      f.rotation.x = 0.25 + Math.sin(t * 5.6 + idx * 0.85) * 0.28;
      f.rotation.y = 0.2 + Math.cos(t * 3.8 + idx) * 0.16;
    });
  });

  return (
    <group
      position={[WATCHTOWER_ANCHOR.x, groundY - 0.4, WATCHTOWER_ANCHOR.z]}
      onClick={handleClick}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Heavy Stone Base Plinth */}
      <mesh position={[0, 1.2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[2.25, 2.75, 2.6, 20]} />
        <meshStandardMaterial map={stoneBaseTex} normalMap={stonePBR.normalMap} normalScale={new THREE.Vector2(0.45, 0.45)} roughnessMap={stonePBR.roughnessMap} roughness={0.92} color="#bcc6d4" />
      </mesh>

      {/* Tapered Masonry Tower Shaft (procedural PBR stone + aurora Fresnel rim) */}
      <mesh position={[0, 5.2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.45, 2.1, 6.2, 24]} />
        <meshStandardMaterial
          ref={shaftMatRef}
          map={stoneShaftTex}
          normalMap={stonePBR.normalMap}
          normalScale={new THREE.Vector2(0.52, 0.52)}
          roughnessMap={stonePBR.roughnessMap}
          roughness={0.9}
          color="#cdd6e4"
        />
      </mesh>

      {/* Sculpted Sculta Watchtower Lantern Gallery, Balcony Railing, Iron Cage & Copper Cupola */}
      <ScultaModel
        url="/models/watchtower_crown.glb"
        position={[0, 8.2, 0]}
        scale={1.0}
        rimOptions={crownRimOptions}
      />

      {/* Beacon Flame Core */}
      <mesh ref={coreRef} position={[0, 9.6, 0]}>
        <octahedronGeometry args={[0.82, 1]} />
        <meshStandardMaterial
          color="#ffe399"
          emissive="#ffaa2b"
          emissiveIntensity={0.25}
          toneMapped={false}
        />
      </mesh>

      {/* Radiant Halo Sprite */}
      <sprite ref={haloRef} position={[0, 9.6, 0]} scale={[3.2, 3.2, 1]}>
        <spriteMaterial
          map={glowTexture}
          color="#ffb845"
          transparent
          opacity={0.1}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      {/* Rotating Volumetric Dual Light Beams */}
      <group ref={beamRef} position={[0, 9.6, 0]} visible={false}>
        <mesh position={[11, -1.0, 0]} rotation={[0, 0, Math.PI / 2 + 0.08]}>
          <coneGeometry args={[2.5, 22, 14, 1, true]} />
          <meshBasicMaterial
            color="#ffd175"
            transparent
            opacity={0.11}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[-11, -1.0, 0]} rotation={[0, 0, -Math.PI / 2 - 0.08]}>
          <coneGeometry args={[2.5, 22, 14, 1, true]} />
          <meshBasicMaterial
            color="#ffd175"
            transparent
            opacity={0.11}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* Strong Physical Beacon Light illuminating Summit & Clouds */}
      <pointLight ref={lightRef} position={[0, 10.0, 0]} color="#ffbe55" intensity={0} distance={65} decay={1.3} />

      {/* Hand-Painted Prayer Flag Line echoing the cliffside Watchtower illustration */}
      <group position={[-1.9, 8.2, 0.8]}>
        <mesh position={[-3.4, -2.5, 1.0]} rotation={[0, 0, -0.52]}>
          <cylinderGeometry args={[0.02, 0.02, 8.2, 4]} />
          <meshStandardMaterial color="#8c7156" roughness={0.88} />
        </mesh>
        {flagTextures.map((tex, idx) => {
          const frac = (idx + 0.5) / flagTextures.length;
          return (
            <mesh
              key={idx}
              ref={(el) => (flagRefs.current[idx] = el)}
              position={[-0.7 - frac * 5.4, -0.45 - frac * 4.0, 0.2 + frac * 1.6]}
            >
              <planeGeometry args={[0.58, 0.74]} />
              <meshStandardMaterial
                map={tex}
                transparent
                alphaTest={0.18}
                side={THREE.DoubleSide}
                roughness={0.88}
              />
            </mesh>
          );
        })}
      </group>
    </group>
  );
}
