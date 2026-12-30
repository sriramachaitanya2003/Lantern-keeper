import React, { useMemo, useRef, useState, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { SHRINE_ANCHOR } from '../config/timeline';
import { getTerrainHeight } from '../utils/terrainMath';
import { getGlowTexture } from '../utils/glowTexture';
import { getTiledTexture, getPrayerFlagTextures } from '../utils/paintedTextures';
import { getProceduralPBR, getContactShadowTexture } from '../utils/pbrMaps';
import { enhanceMaterial } from '../utils/shaderEnhancements';
import { ScultaModel } from './ScultaAssets';

/**
 * Chapter V: Ancient Mountain Shrine
 * Features a vermilion-weathered Torii archway, mossy painted stone courtyard & ruins,
 * an interactive hanging bronze Temple Bell (click to swing & ring!),
 * and an interactive central Iron Brazier that bursts into warm golden fire.
 */
export function MountainShrine({ progressRef, brazierLit, onIgniteBrazier, onRingBell }) {
  const bellRef = useRef();
  const bellSwingRef = useRef({ angle: 0, vel: 0 });
  const flameRef = useRef();
  const glowRef = useRef();
  const lightRef = useRef();
  const [hoveredTarget, setHoveredTarget] = useState(null);

  const glowTexture = useMemo(() => getGlowTexture(), []);
  const stoneTex = useMemo(() => getTiledTexture('/textures/shrine-stone.png', 2.4, 2.4), []);
  const pillarStoneTex = useMemo(() => getTiledTexture('/textures/shrine-stone.png', 1.2, 1.5), []);
  const woodTex = useMemo(() => getTiledTexture('/textures/hut-wood.png', 1.5, 1.0), []);
  const flagTextures = useMemo(() => getPrayerFlagTextures('/textures/prayer-flags.png'), []);
  const stonePBR = useMemo(() => getProceduralPBR('stone', 2.4, 2.4), []);
  const contactTex = useMemo(() => getContactShadowTexture(), []);
  const bellRimOptions = useMemo(
    () => ({
      key: 'sculta_bell_rim',
      rimColor: '#ffcf80',
      rimIntensity: 0.42,
      rimPower: 2.2
    }),
    []
  );
  const garlandFlagsRef = useRef([]);
  const groundY = useMemo(() => getTerrainHeight(SHRINE_ANCHOR.x, SHRINE_ANCHOR.z), []);
  const brazierY = useMemo(
    () => getTerrainHeight(SHRINE_ANCHOR.brazierPos[0], SHRINE_ANCHOR.brazierPos[2]),
    []
  );
  const bellY = useMemo(
    () => getTerrainHeight(SHRINE_ANCHOR.bellPos[0], SHRINE_ANCHOR.bellPos[2]),
    []
  );

  // Auto-ignite brazier when Keeper reaches shrine courtyard
  const autoLitTriggeredRef = useRef(false);

  const strikeBell = (e) => {
    e?.stopPropagation();
    bellSwingRef.current.vel += 3.2;
    onRingBell?.();
  };

  const ignite = (e) => {
    e?.stopPropagation();
    onIgniteBrazier?.();
  };

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const p = progressRef.current;

    if (p < 0.50 && !brazierLit) autoLitTriggeredRef.current = false;
    if (!autoLitTriggeredRef.current && p >= 0.565 && !brazierLit) {
      autoLitTriggeredRef.current = true;
      onIgniteBrazier?.();
    }

    // Damped pendulum for hanging bronze bell
    const sw = bellSwingRef.current;
    const wind = Math.sin(t * 1.4) * 0.06;
    const acc = -16.0 * sw.angle - 1.4 * sw.vel + wind;
    sw.vel += acc * dt;
    sw.angle = THREE.MathUtils.clamp(sw.angle + sw.vel * dt, -0.55, 0.55);
    if (bellRef.current) {
      bellRef.current.rotation.z = sw.angle;
    }

    // Subtle flutter on shrine Torii prayer flags
    garlandFlagsRef.current.forEach((f, idx) => {
      if (!f) return;
      f.rotation.x = 0.14 + Math.sin(t * 4.4 + idx * 0.9) * 0.2;
      f.rotation.z = Math.cos(t * 3.1 + idx * 0.7) * 0.08;
    });

    // Brazier flame & light ramp
    const active = brazierLit || p >= 0.565;
    const flicker = active ? 1.0 + Math.sin(t * 11.0) * 0.14 + Math.cos(t * 17.5) * 0.08 : 0.0;
    const targetScale = active ? flicker : 0.01;

    if (flameRef.current) {
      const s = THREE.MathUtils.lerp(flameRef.current.scale.y, targetScale, 1 - Math.exp(-6 * dt));
      flameRef.current.scale.set(s * 0.85, s * 1.25, s * 0.85);
    }
    if (glowRef.current) {
      glowRef.current.material.opacity = THREE.MathUtils.lerp(
        glowRef.current.material.opacity,
        active ? 0.85 * flicker : 0.08,
        1 - Math.exp(-6 * dt)
      );
      const gs = active ? 4.4 * flicker : 1.0;
      glowRef.current.scale.set(gs, gs, 1);
    }
    if (lightRef.current) {
      lightRef.current.intensity = THREE.MathUtils.lerp(
        lightRef.current.intensity,
        active ? 46 * flicker : 0,
        1 - Math.exp(-5 * dt)
      );
    }
  });

  return (
    <group>
      {/* Weathered Torii Archway spanning trail entry */}
      <group position={[0, groundY, -130.5]}>
        <mesh position={[-2.6, 2.35, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.24, 0.3, 4.9, 18]} />
          <meshStandardMaterial roughness={0.78} color="#8c3b2e" />
        </mesh>
        <mesh position={[2.6, 2.35, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.24, 0.3, 4.9, 18]} />
          <meshStandardMaterial roughness={0.78} color="#8c3b2e" />
        </mesh>
        {/* Pillar Stone Plinths */}
        <mesh position={[-2.6, 0.25, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.42, 0.48, 0.65, 16]} />
          <meshStandardMaterial map={pillarStoneTex} roughness={0.92} color="#686d78" />
        </mesh>
        <mesh position={[2.6, 0.25, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.42, 0.48, 0.65, 16]} />
          <meshStandardMaterial map={pillarStoneTex} roughness={0.92} color="#686d78" />
        </mesh>
        {/* Crossbeams (Kasagi & Nuki) */}
        <mesh position={[0, 4.05, 0]} castShadow>
          <boxGeometry args={[6.4, 0.26, 0.34]} />
          <meshStandardMaterial roughness={0.78} color="#8c3b2e" />
        </mesh>
        <mesh position={[0, 4.88, 0]} castShadow>
          <boxGeometry args={[7.8, 0.36, 0.56]} />
          <meshStandardMaterial roughness={0.76} color="#342b2d" />
        </mesh>

        {/* Hand-Painted Prayer Flag Garland hanging beneath Torii crossbeam */}
        {flagTextures.map((tex, idx) => {
          const fx = -1.6 + idx * 0.8;
          const sag = Math.sin(((idx + 0.5) / flagTextures.length) * Math.PI) * 0.22;
          return (
            <mesh
              key={idx}
              ref={(el) => (garlandFlagsRef.current[idx] = el)}
              position={[fx, 3.68 - sag, 0.16]}
            >
              <planeGeometry args={[0.56, 0.72]} />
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

      {/* Ancient Mossy Stone Courtyard Flagstones (with PBR normal & roughness maps) */}
      <mesh position={[0, groundY + 0.03, SHRINE_ANCHOR.z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[5.4, 32]} />
        <meshStandardMaterial
          map={stoneTex}
          normalMap={stonePBR.normalMap}
          normalScale={new THREE.Vector2(0.24, 0.24)}
          roughnessMap={stonePBR.roughnessMap}
          roughness={0.9}
          color="#9ea6b2"
        />
      </mesh>

      {/* Broken Flanking Ruin Pillars */}
      {[
        [-5.2, -138.0, 2.2],
        [5.4, -141.0, 1.8],
        [-4.8, -142.0, 1.4]
      ].map(([px, pz, ph], idx) => (
        <mesh key={idx} position={[px, getTerrainHeight(px, pz) + ph * 0.45, pz]} castShadow receiveShadow>
          <cylinderGeometry args={[0.38, 0.44, ph, 16]} />
          <meshStandardMaterial map={pillarStoneTex} normalMap={stonePBR.normalMap} roughness={0.92} color="#b4bec9" />
        </mesh>
      ))}

      {/* Interactive Central Iron Brazier */}
      <group
        position={[SHRINE_ANCHOR.brazierPos[0], brazierY, SHRINE_ANCHOR.brazierPos[2]]}
        onClick={ignite}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHoveredTarget('brazier');
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHoveredTarget(null);
          document.body.style.cursor = 'auto';
        }}
      >
        <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.6, 2.6]} />
          <meshBasicMaterial map={contactTex} transparent opacity={0.55} depthWrite={false} />
        </mesh>
        {/* Sculpted Sculta Iron Brazier on Beveled Granite Pedestal */}
        <ScultaModel url="/models/shrine_brazier.glb" position={[0, 0, 0]} scale={1.0} />
        {/* Glowing Fire Core raised visibly above bowl rim */}
        <mesh ref={flameRef} position={[0, 1.62, 0]} scale={[0.01, 0.01, 0.01]}>
          <coneGeometry args={[0.48, 1.15, 7]} />
          <meshStandardMaterial
            color="#ffe599"
            emissive="#ff881a"
            emissiveIntensity={3.6}
            toneMapped={false}
          />
        </mesh>
        <sprite ref={glowRef} position={[0, 1.65, 0]} scale={[1, 1, 1]}>
          <spriteMaterial
            map={glowTexture}
            color={hoveredTarget === 'brazier' ? '#ffe099' : '#ff9926'}
            transparent
            opacity={0.1}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </sprite>
        <pointLight ref={lightRef} position={[0, 2.0, 0]} color="#ff9d36" intensity={0} distance={22} decay={1.4} />
      </group>

      {/* Interactive Hanging Bronze Temple Bell */}
      <group
        position={[SHRINE_ANCHOR.bellPos[0], bellY, SHRINE_ANCHOR.bellPos[2]]}
        onClick={strikeBell}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHoveredTarget('bell');
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHoveredTarget(null);
          document.body.style.cursor = 'auto';
        }}
      >
        {/* Wooden Belfry Frame */}
        <mesh position={[-1.05, 1.55, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.18, 3.2, 16]} />
          <meshStandardMaterial map={woodTex} roughness={0.86} color="#b8987e" />
        </mesh>
        <mesh position={[1.05, 1.55, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.18, 3.2, 16]} />
          <meshStandardMaterial map={woodTex} roughness={0.86} color="#b8987e" />
        </mesh>
        <mesh position={[0, 3.0, 0]} castShadow>
          <boxGeometry args={[2.9, 0.28, 0.42]} />
          <meshStandardMaterial map={woodTex} roughness={0.86} color="#9e8068" />
        </mesh>
        <mesh position={[0, 3.35, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[2.0, 0.8, 4]} />
          <meshStandardMaterial roughness={0.82} color="#2c2a30" />
        </mesh>

        {/* Swinging Sculpted Sculta Bronze Bonsho Temple Bell */}
        <group ref={bellRef} position={[0, 2.86, 0]}>
          <mesh position={[0, -0.22, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 0.45, 6]} />
            <meshStandardMaterial color="#3b3630" roughness={0.6} />
          </mesh>
          <ScultaModel
            url="/models/temple_bell.glb"
            position={[0, -1.5, 0]}
            scale={1.02}
            rimOptions={bellRimOptions}
          />
        </group>
      </group>
    </group>
  );
}
