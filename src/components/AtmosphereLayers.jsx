import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { BRIDGE_BOUNDS } from '../config/timeline';
import { getGlowTexture } from '../utils/glowTexture';
import { getAlphaCutoutFromBlack } from '../utils/paintedTextures';

/**
 * Living atmospheric layers across the 8 chapters:
 * 1. Drifting watercolor chasm mist inside the Rope Bridge gorge.
 * 2. Hand-painted Sea of Clouds blanketing the Summit Watchtower cliffs.
 * 3. Gliding owl/bird silhouettes circling in the Pine Trail & Mirror Tarn skies.
 * 4. Floating golden Sky Lanterns rising softly from the Village Valley in the finale.
 */
export function AtmosphereLayers({ progressRef, isMobile }) {
  const gorgeMistRef = useRef([]);
  const cloudBankRef = useRef([]);
  const birdRefs = useRef([]);
  const skyLanternRefs = useRef([]);

  const cloudTex = useMemo(() => getAlphaCutoutFromBlack('/textures/cloud-puff.png', 16, 115), []);
  const glowTex = useMemo(() => getGlowTexture(), []);

  // Gorge mist puffs
  const mistData = useMemo(() => {
    return Array.from({ length: isMobile ? 8 : 14 }, (_, i) => ({
      x: ((i % 5) - 2) * 8.5,
      y: -1.5 - (i % 3) * 2.2,
      z: (BRIDGE_BOUNDS.zStart + BRIDGE_BOUNDS.zEnd) * 0.5 + (Math.sin(i * 3.7) * 9.5),
      scale: 18 + (i % 4) * 5,
      speed: 0.7 + (i % 3) * 0.35,
      phase: i * 1.3
    }));
  }, [isMobile]);

  // Sea of Clouds around Snow Ridge & Summit (horizontal layers)
  const cloudData = useMemo(() => {
    return Array.from({ length: isMobile ? 12 : 22 }, (_, i) => {
      const side = i % 2 === 0 ? 1 : -1;
      return {
        x: side * (16 + (i % 6) * 8.5),
        y: 13.5 + (i % 4) * 1.8,
        z: -202 - i * 2.6,
        scale: 30 + (i % 5) * 9,
        speed: 0.4 + (i % 3) * 0.25,
        phase: i * 0.9
      };
    });
  }, [isMobile]);

  // Billowing upright watercolor cloud silhouettes visible across the alpine sky
  const skyCloudData = useMemo(() => {
    return [
      { x: -16, y: 12, z: -56, sx: 28, sy: 18, speed: 0.3, phase: 0.2, op: 0.42 },
      { x: 18,  y: 16, z: -76, sx: 32, sy: 20, speed: 0.25, phase: 1.4, op: 0.38 },
      { x: -14, y: 9,  z: -108, sx: 36, sy: 22, speed: 0.35, phase: 2.1, op: 0.46 },
      { x: 20,  y: 18, z: -124, sx: 34, sy: 20, speed: 0.28, phase: 3.0, op: 0.40 },
      { x: -24, y: 26, z: -178, sx: 42, sy: 25, speed: 0.22, phase: 0.9, op: 0.42 },
      { x: 26,  y: 30, z: -204, sx: 46, sy: 26, speed: 0.2, phase: 1.8, op: 0.45 },
      { x: -22, y: 36, z: -252, sx: 50, sy: 28, speed: 0.18, phase: 2.7, op: 0.40 },
      { x: 28,  y: 34, z: -268, sx: 48, sy: 26, speed: 0.24, phase: 3.6, op: 0.38 },
      { x: 0,   y: 18, z: -318, sx: 62, sy: 34, speed: 0.15, phase: 4.1, op: 0.32 }
    ];
  }, []);
  const skyCloudRefs = useRef([]);

  // Gliding night birds near Pine Trail & Mirror Tarn
  const birdData = useMemo(() => {
    return Array.from({ length: 5 }, (_, i) => ({
      centerX: (i - 2) * 5,
      centerZ: -30 - i * 10,
      y: 12 + (i % 3) * 2.8,
      radius: 9 + i * 2.2,
      speed: 0.45 + i * 0.08,
      phase: i * 1.6
    }));
  }, []);

  // Rising golden sky lanterns above Village Valley
  const skyLanternData = useMemo(() => {
    const count = isMobile ? 16 : 30;
    return Array.from({ length: count }, (_, i) => ({
      baseX: (Math.sin(i * 12.7) * 32),
      baseZ: -278 - ((i * 19) % 52),
      yOffset: (i * 2.7) % 36,
      speed: 0.65 + (i % 5) * 0.16,
      phase: i * 1.15
    }));
  }, [isMobile]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const p = progressRef.current;

    // 1. Gorge mist drift
    gorgeMistRef.current.forEach((mesh, i) => {
      if (!mesh) return;
      const d = mistData[i];
      mesh.position.x = d.x + Math.sin(t * 0.16 * d.speed + d.phase) * 7.5;
      mesh.position.y = d.y + Math.cos(t * 0.22 + d.phase) * 0.6;
    });

    // 2. Summit Sea of Clouds drift
    cloudBankRef.current.forEach((mesh, i) => {
      if (!mesh) return;
      const d = cloudData[i];
      mesh.position.x = d.x + Math.sin(t * 0.09 * d.speed + d.phase) * 8.0;
    });

    // 2b. Billowing upright sky clouds gentle horizontal drift
    skyCloudRefs.current.forEach((sp, i) => {
      if (!sp) return;
      const c = skyCloudData[i];
      sp.position.x = c.x + Math.sin(t * 0.11 * c.speed + c.phase) * 6.5;
      sp.position.y = c.y + Math.cos(t * 0.16 + c.phase) * 0.7;
    });

    // 3. Gliding birds / owls with subtle flapping wings
    birdRefs.current.forEach((grp, i) => {
      if (!grp) return;
      const b = birdData[i];
      const ang = t * b.speed + b.phase;
      grp.position.set(
        b.centerX + Math.cos(ang) * b.radius,
        b.y + Math.sin(ang * 2.0) * 0.6,
        b.centerZ + Math.sin(ang) * b.radius * 0.6
      );
      grp.rotation.y = -ang;
      const flap = Math.sin(t * 5.5 + b.phase) * 0.45;
      if (grp.children[0]) grp.children[0].rotation.z = flap;
      if (grp.children[1]) grp.children[1].rotation.z = -flap;
    });

    // 4. Village Sky Lanterns rising steadily (brighter as Chapter VII/VIII opens)
    const finaleBoost = THREE.MathUtils.clamp((p - 0.72) / 0.16, 0.25, 1.0);
    skyLanternRefs.current.forEach((grp, i) => {
      if (!grp) return;
      const d = skyLanternData[i];
      d.yOffset += dt * d.speed;
      if (d.yOffset > 44) d.yOffset = 0;
      const life = d.yOffset / 44;
      grp.position.set(
        d.baseX + Math.sin(t * 0.5 + d.phase) * 2.2,
        1.5 + d.yOffset,
        d.baseZ + Math.cos(t * 0.35 + d.phase) * 1.8
      );
      const fade = Math.sin(life * Math.PI) * finaleBoost;
      grp.visible = fade > 0.03;
      const sprite = grp.children[1];
      if (sprite && sprite.material) {
        sprite.material.opacity = fade * 0.78;
      }
    });
  });

  return (
    <group>
      {/* Gorge Chasm Mist Layers */}
      {mistData.map((d, i) => (
        <mesh
          key={`mist-${i}`}
          ref={(el) => (gorgeMistRef.current[i] = el)}
          position={[d.x, d.y, d.z]}
          rotation={[-Math.PI / 2, 0, i * 0.6]}
        >
          <planeGeometry args={[d.scale, d.scale]} />
          <meshBasicMaterial
            map={cloudTex}
            color="#96b8db"
            transparent
            opacity={0.28}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* Sea of Clouds surrounding Snow Ridge & Summit Watchtower */}
      {cloudData.map((d, i) => (
        <mesh
          key={`cloud-${i}`}
          ref={(el) => (cloudBankRef.current[i] = el)}
          position={[d.x, d.y, d.z]}
          rotation={[-Math.PI / 2, 0, i * 0.45]}
        >
          <planeGeometry args={[d.scale, d.scale * 0.85]} />
          <meshBasicMaterial
            map={cloudTex}
            color="#cadbf2"
            transparent
            opacity={0.34}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* Billowing Upright Watercolor Clouds across the Alpine Horizon */}
      {skyCloudData.map((c, i) => (
        <sprite
          key={`skycloud-${i}`}
          ref={(el) => (skyCloudRefs.current[i] = el)}
          position={[c.x, c.y, c.z]}
          scale={[c.sx, c.sy, 1]}
        >
          <spriteMaterial
            map={cloudTex}
            color="#d8e6f7"
            transparent
            opacity={c.op}
            depthWrite={false}
          />
        </sprite>
      ))}

      {/* Gliding Night Birds Silhouettes */}
      {birdData.map((_, i) => (
        <group key={`bird-${i}`} ref={(el) => (birdRefs.current[i] = el)}>
          <mesh position={[-0.36, 0, 0]} rotation={[0, 0, 0.2]}>
            <boxGeometry args={[0.7, 0.03, 0.22]} />
            <meshBasicMaterial color="#121826" />
          </mesh>
          <mesh position={[0.36, 0, 0]} rotation={[0, 0, -0.2]}>
            <boxGeometry args={[0.7, 0.03, 0.22]} />
            <meshBasicMaterial color="#121826" />
          </mesh>
        </group>
      ))}

      {/* Floating Sky Lanterns ascending above the Valley Village */}
      {skyLanternData.map((d, i) => (
        <group
          key={`skylantern-${i}`}
          ref={(el) => (skyLanternRefs.current[i] = el)}
          position={[d.baseX, 2 + d.yOffset, d.baseZ]}
        >
          <mesh>
            <cylinderGeometry args={[0.26, 0.2, 0.44, 6]} />
            <meshBasicMaterial color="#ffcf78" toneMapped={false} />
          </mesh>
          <sprite scale={[2.6, 2.6, 1]}>
            <spriteMaterial
              map={glowTex}
              color="#ffa938"
              transparent
              opacity={0.65}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </sprite>
        </group>
      ))}
    </group>
  );
}
