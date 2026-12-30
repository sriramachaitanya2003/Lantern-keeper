import React, { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { LANTERN_POSTS, TARN_BOUNDS, keeperCurve, progressToCurveU } from '../config/timeline';
import { getTerrainHeight, getBridgePoint } from '../utils/terrainMath';
import { getGlowTexture } from '../utils/glowTexture';
import { getTiledTexture } from '../utils/paintedTextures';
import { ScultaModel } from './ScultaAssets';

/**
 * 22 Interactive Trail Lantern Posts across all 8 chapters.
 * Automatically ignite as Keeper walks past OR can be clicked early by the user!
 * Assigns 3 dynamic physical point lights to the nearest active lit lanterns.
 */
export function Lanterns({ progressRef, litIds, onIgniteLantern }) {
  const postGroupsRef = useRef([]);
  const lanternHeadsRef = useRef([]);
  const glowSpritesRef = useRef([]);
  const pointLightsRef = useRef([]);
  const [hoveredId, setHoveredId] = useState(null);

  const glowTexture = useMemo(() => getGlowTexture(), []);
  const postWoodTex = useMemo(() => getTiledTexture('/textures/hut-wood.png', 0.5, 1.6), []);

  const resolvedPosts = useMemo(() => {
    return LANTERN_POSTS.map((post, idx) => {
      let y;
      if (post.onBridge) {
        y = 0;
      } else if (post.onPier) {
        y = TARN_BOUNDS.pierY - 0.08;
      } else {
        y = getTerrainHeight(post.x, post.z) - 0.08;
      }
      const tiltX = post.onPier || post.onBridge ? 0 : Math.sin(idx * 2.1) * 0.03;
      const tiltZ = post.onPier || post.onBridge ? 0 : Math.cos(idx * 3.7) * 0.03;
      const armRotY = post.x >= 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
      return { ...post, y, tiltX, tiltZ, armRotY };
    });
  }, []);

  // Track ignition animation intensity smoothly per lantern
  const animIntensityRef = useRef(LANTERN_POSTS.map(() => 0));
  const autoTriggeredRef = useRef(new Set());

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const time = state.clock.elapsedTime;
    const p = THREE.MathUtils.clamp(progressRef.current, 0, 1);
    const keeperPos = keeperCurve.getPoint(progressToCurveU(p));

    const litLanterns = [];

    resolvedPosts.forEach((post, i) => {
      const postGroup = postGroupsRef.current[i];
      if (!postGroup) return;

      let worldX = post.x;
      let worldY = post.y;
      const worldZ = post.z;

      if (post.onBridge) {
        const bPt = getBridgePoint(post.z, time);
        const cosR = Math.cos(bPt.rollZ);
        const sinR = Math.sin(bPt.rollZ);
        const railOffset = 0.85;
        worldX = bPt.x + railOffset * cosR;
        worldY = bPt.y + railOffset * sinR - 0.1;
        postGroup.position.set(worldX, worldY, worldZ);
        postGroup.rotation.set(0, 0, bPt.rollZ);
      }

      // Reset auto-trigger flag if lantern was cleared on replay
      if (!litIds.has(post.id) && p < post.triggerProgress) {
        autoTriggeredRef.current.delete(post.id);
      }

      const shouldAutoLight = p >= post.triggerProgress;
      if (shouldAutoLight && !autoTriggeredRef.current.has(post.id)) {
        autoTriggeredRef.current.add(post.id);
        if (!litIds.has(post.id)) {
          onIgniteLantern?.(post.id, true);
        }
      }

      const isLit = litIds.has(post.id) || shouldAutoLight;
      const targetRamp = isLit ? 1.0 : 0.0;
      const prev = animIntensityRef.current[i];
      const next = THREE.MathUtils.lerp(prev, targetRamp, 1 - Math.exp(-5.5 * dt));
      animIntensityRef.current[i] = next;

      const flicker = isLit
        ? 1.0 + Math.sin(time * 7.5 + i * 3.1) * 0.09 + Math.cos(time * 13.2 + i) * 0.05
        : 0;
      const intensity = next * flicker;
      const isHovered = hoveredId === post.id;

      const head = lanternHeadsRef.current[i];
      if (head && head.material) {
        head.material.emissiveIntensity = isLit
          ? 0.6 + intensity * 3.3
          : isHovered
            ? 1.3
            : 0.06;
        head.scale.setScalar(0.95 + next * 0.18 + (isHovered ? 0.12 : 0));
      }

      const sprite = glowSpritesRef.current[i];
      if (sprite) {
        sprite.material.opacity = isLit ? intensity * 0.88 : isHovered ? 0.36 : 0;
        const s = isLit ? 1.45 + intensity * 1.85 : 1.5;
        sprite.scale.set(s, s, s);
      }

      if (next > 0.04) {
        const dx = worldX - keeperPos.x;
        const dy = worldY + 2.0 - keeperPos.y;
        const dz = worldZ - keeperPos.z;
        litLanterns.push({
          x: worldX + (post.armRotY > 0 ? 0.28 : -0.28),
          y: worldY + 1.98,
          z: worldZ,
          distSq: dx * dx + dy * dy + dz * dz,
          intensity
        });
      }
    });

    litLanterns.sort((a, b) => a.distSq - b.distSq);
    const top3 = litLanterns.slice(0, 3);

    for (let l = 0; l < 3; l++) {
      const pLight = pointLightsRef.current[l];
      if (!pLight) continue;
      if (top3[l]) {
        pLight.position.set(top3[l].x, top3[l].y, top3[l].z);
        pLight.intensity = top3[l].intensity * 19.0;
        pLight.visible = true;
      } else {
        pLight.visible = false;
      }
    }
  });

  return (
    <group>
      {resolvedPosts.map((post, i) => (
        <group
          key={post.id}
          ref={(el) => (postGroupsRef.current[i] = el)}
          position={[post.x, post.y, post.z]}
          rotation={[post.tiltX, 0, post.tiltZ]}
          onClick={(e) => {
            e.stopPropagation();
            onIgniteLantern?.(post.id, false);
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHoveredId(post.id);
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            setHoveredId(null);
            document.body.style.cursor = 'auto';
          }}
        >
          {/* Wooden Post */}
          <mesh position={[0, 1.15, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.075, 0.105, 2.3, 12]} />
            <meshStandardMaterial map={postWoodTex} roughness={0.86} color="#b8987c" />
          </mesh>

          {/* Bracket Arm */}
          <group rotation={[0, post.armRotY, 0]} position={[0, 2.18, 0]}>
            <mesh position={[0, 0, 0.18]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.038, 0.045, 0.42, 10]} />
              <meshStandardMaterial roughness={0.82} color="#473324" />
            </mesh>

            {/* Hanging Sculpted Sculta Iron Lantern Assembly */}
            <group position={[0, -0.18, 0.34]}>
              <ScultaModel url="/models/iron_lantern.glb" position={[0, 0, 0]} scale={1.12} />
              <mesh ref={(el) => (lanternHeadsRef.current[i] = el)}>
                <cylinderGeometry args={[0.092, 0.075, 0.21, 16]} />
                <meshStandardMaterial
                  roughness={0.22}
                  color="#7a5b3e"
                  emissive="#ff9624"
                  emissiveIntensity={0.06}
                  toneMapped={false}
                />
              </mesh>
              <sprite ref={(el) => (glowSpritesRef.current[i] = el)} scale={[1.8, 1.8, 1.8]}>
                <spriteMaterial
                  map={glowTexture}
                  color="#ffaa33"
                  transparent
                  opacity={0}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                />
              </sprite>
            </group>
          </group>

          {/* Forgiving invisible click target */}
          <mesh position={[0, 1.6, 0]} visible={false}>
            <cylinderGeometry args={[0.65, 0.65, 2.5, 6]} />
            <meshBasicMaterial />
          </mesh>
        </group>
      ))}

      {[0, 1, 2].map((idx) => (
        <pointLight
          key={idx}
          ref={(el) => (pointLightsRef.current[idx] = el)}
          color="#ff9926"
          distance={14.5}
          decay={1.45}
          intensity={0}
          visible={false}
        />
      ))}
    </group>
  );
}
