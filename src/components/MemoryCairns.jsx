import React, { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { MEMORY_CAIRNS } from '../config/timeline';
import { getTerrainHeight } from '../utils/terrainMath';
import { getGlowTexture } from '../utils/glowTexture';
import { getProceduralPBR } from '../utils/pbrMaps';

/**
 * 6 Hidden Memory Cairns tucked gently off the trail.
 * Clicking a hovering wisp awakens its poetic whisper and marks it discovered.
 */
export function MemoryCairns({ foundIds, onDiscover }) {
  const wispRefs = useRef([]);
  const [hoveredId, setHoveredId] = useState(null);
  const glowTex = useMemo(() => getGlowTexture(), []);
  const stonePBR = useMemo(() => getProceduralPBR('stone', 1.2, 1.2), []);

  const resolvedCairns = useMemo(() => {
    return MEMORY_CAIRNS.map((c) => ({
      ...c,
      y: getTerrainHeight(c.x, c.z) - 0.18
    }));
  }, []);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    resolvedCairns.forEach((c, i) => {
      const grp = wispRefs.current[i];
      if (!grp) return;
      const isFound = foundIds.has(c.id);
      const bob = Math.sin(t * 2.4 + i * 1.4) * 0.14;
      grp.position.y = (isFound ? 1.55 : 1.32) + bob;
      grp.rotation.y = t * (isFound ? 1.6 : 0.8) + i;
      const s = hoveredId === c.id ? 1.35 : isFound ? 1.15 : 0.92 + Math.sin(t * 3.5 + i) * 0.1;
      grp.scale.setScalar(s);
    });
  });

  return (
    <group>
      {resolvedCairns.map((c, i) => {
        const isFound = foundIds.has(c.id);
        const isHovered = hoveredId === c.id;
        const wispColor = isFound ? '#ffcf6e' : '#7df2e6';

        return (
          <group
            key={c.id}
            position={[c.x, c.y, c.z]}
            onClick={(e) => {
              e.stopPropagation();
              onDiscover?.(c);
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHoveredId(c.id);
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              setHoveredId(null);
              document.body.style.cursor = 'auto';
            }}
          >
            {/* Stacked Smooth River Stone Cairn */}
            <mesh position={[0, 0.16, 0]} scale={[1.15, 0.68, 1.0]} castShadow receiveShadow>
              <sphereGeometry args={[0.36, 16, 12]} />
              <meshStandardMaterial normalMap={stonePBR.normalMap} normalScale={new THREE.Vector2(0.45, 0.45)} roughnessMap={stonePBR.roughnessMap} roughness={0.88} color="#58606d" />
            </mesh>
            <mesh position={[0.04, 0.44, -0.02]} scale={[1.12, 0.64, 0.96]} castShadow receiveShadow>
              <sphereGeometry args={[0.26, 14, 10]} />
              <meshStandardMaterial normalMap={stonePBR.normalMap} normalScale={new THREE.Vector2(0.45, 0.45)} roughnessMap={stonePBR.roughnessMap} roughness={0.88} color="#687280" />
            </mesh>
            <mesh position={[-0.02, 0.66, 0.03]} scale={[1.08, 0.65, 0.95]} castShadow receiveShadow>
              <sphereGeometry args={[0.17, 12, 10]} />
              <meshStandardMaterial normalMap={stonePBR.normalMap} normalScale={new THREE.Vector2(0.4, 0.4)} roughnessMap={stonePBR.roughnessMap} roughness={0.86} color="#7a8494" />
            </mesh>

            {/* Hovering Interactive Memory Wisp */}
            <group ref={(el) => (wispRefs.current[i] = el)} position={[0, 1.32, 0]}>
              <mesh>
                <octahedronGeometry args={[0.14, 0]} />
                <meshStandardMaterial
                  color="#ffffff"
                  emissive={wispColor}
                  emissiveIntensity={isHovered ? 4.8 : isFound ? 3.2 : 2.6}
                  toneMapped={false}
                />
              </mesh>
              <sprite scale={[isHovered ? 2.2 : 1.65, isHovered ? 2.2 : 1.65, 1]}>
                <spriteMaterial
                  map={glowTex}
                  color={wispColor}
                  transparent
                  opacity={isHovered ? 0.95 : isFound ? 0.78 : 0.62}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                />
              </sprite>
            </group>

            {/* Generous invisible hit sphere for easy clicking/tapping */}
            <mesh position={[0, 0.9, 0]} visible={false}>
              <sphereGeometry args={[0.95, 8, 8]} />
              <meshBasicMaterial />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
