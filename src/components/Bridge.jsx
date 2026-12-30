import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { BRIDGE_BOUNDS } from '../config/timeline';
import { getBridgePoint } from '../utils/terrainMath';
import { getTiledTexture, getPrayerFlagTextures } from '../utils/paintedTextures';
import { getProceduralPBR } from '../utils/pbrMaps';

const PLANK_COUNT = 36;
const tmpStart = new THREE.Vector3();
const tmpEnd = new THREE.Vector3();
const tmpDir = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/**
 * Swaying suspension rope bridge spanning the deep misty gorge chasm,
 * complete with mossy stone anchor piers, painted wood planks, catenary ropes,
 * and hand-painted fluttering tattered linen prayer flags.
 */
export function Bridge() {
  const plankRefs = useRef([]);
  const leftRopeRefs = useRef([]);
  const rightRopeRefs = useRef([]);
  const leftFlagRefs = useRef([]);
  const rightFlagRefs = useRef([]);

  const woodTex = useMemo(() => getTiledTexture('/textures/hut-wood.png', 1.2, 0.5), []);
  const stoneTex = useMemo(() => getTiledTexture('/textures/shrine-stone.png', 1, 1.8), []);
  const woodPBR = useMemo(() => getProceduralPBR('wood', 1.2, 0.5), []);
  const stonePBR = useMemo(() => getProceduralPBR('stone', 1, 1.8), []);
  const flagTextures = useMemo(() => getPrayerFlagTextures('/textures/prayer-flags.png'), []);

  const plankMeta = useMemo(() => {
    const items = [];
    for (let i = 0; i <= PLANK_COUNT; i++) {
      const t = i / PLANK_COUNT;
      const z = THREE.MathUtils.lerp(BRIDGE_BOUNDS.zStart, BRIDGE_BOUNDS.zEnd, t);
      const jitterY = Math.sin(i * 7.3) * 0.025;
      const jitterZ = Math.cos(i * 4.1) * 0.03;
      const width = 1.68 + Math.sin(i * 2.9) * 0.08;
      items.push({ z, t, jitterY, jitterZ, width });
    }
    return items;
  }, []);

  useFrame((state) => {
    const time = state.clock.elapsedTime;
    const leftTops = [];
    const rightTops = [];

    for (let i = 0; i <= PLANK_COUNT; i++) {
      const meta = plankMeta[i];
      const pt = getBridgePoint(meta.z, time);
      const group = plankRefs.current[i];

      if (group) {
        group.position.set(pt.x, pt.y + meta.jitterY, pt.z);
        group.rotation.set(0, 0, pt.rollZ + meta.jitterZ);
      }

      const cosR = Math.cos(pt.rollZ);
      const sinR = Math.sin(pt.rollZ);
      const halfW = 0.82;
      const postH = 0.92;

      leftTops.push(new THREE.Vector3(pt.x - halfW * cosR - postH * sinR, pt.y + postH * cosR - halfW * sinR, pt.z));
      rightTops.push(new THREE.Vector3(pt.x + halfW * cosR - postH * sinR, pt.y + postH * cosR + halfW * sinR, pt.z));
    }

    for (let i = 0; i < PLANK_COUNT; i++) {
      const updateSegment = (mesh, p0, p1) => {
        if (!mesh) return;
        tmpStart.copy(p0);
        tmpEnd.copy(p1);
        tmpDir.subVectors(tmpEnd, tmpStart);
        const len = tmpDir.length();
        mesh.position.copy(tmpStart).addScaledVector(tmpDir, 0.5);
        mesh.scale.set(1, len, 1);
        if (len > 1e-5) {
          mesh.quaternion.setFromUnitVectors(UP, tmpDir.normalize());
        }
      };

      updateSegment(leftRopeRefs.current[i], leftTops[i], leftTops[i + 1]);
      updateSegment(rightRopeRefs.current[i], rightTops[i], rightTops[i + 1]);

      // Fluttering mountain prayer flags every 3rd segment
      if (i % 3 === 1) {
        const lf = leftFlagRefs.current[i];
        const rf = rightFlagRefs.current[i];
        const flutter = 0.35 + Math.sin(time * 6.2 + i * 0.9) * 0.28;
        if (lf) {
          lf.position.copy(leftTops[i]).lerp(leftTops[i + 1], 0.5);
          lf.rotation.set(flutter * 0.4, Math.sin(time * 4.5 + i) * 0.3, -flutter);
        }
        if (rf) {
          rf.position.copy(rightTops[i]).lerp(rightTops[i + 1], 0.5);
          rf.rotation.set(flutter * 0.4, Math.cos(time * 4.2 + i) * 0.3, flutter);
        }
      }
    }
  });

  return (
    <group>
      {/* Static Stone Anchor Piers firmly embedded in cliff rims */}
      <group position={[BRIDGE_BOUNDS.xStart, BRIDGE_BOUNDS.yStart, BRIDGE_BOUNDS.zStart + 0.4]}>
        <mesh position={[-1.05, 0.1, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.7, 2.6, 1.1]} />
          <meshStandardMaterial map={stoneTex} normalMap={stonePBR.normalMap} normalScale={new THREE.Vector2(0.55, 0.55)} roughnessMap={stonePBR.roughnessMap} roughness={0.92} color="#b4bcc8" />
        </mesh>
        <mesh position={[1.05, 0.1, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.7, 2.6, 1.1]} />
          <meshStandardMaterial map={stoneTex} normalMap={stonePBR.normalMap} normalScale={new THREE.Vector2(0.55, 0.55)} roughnessMap={stonePBR.roughnessMap} roughness={0.92} color="#b4bcc8" />
        </mesh>
      </group>

      <group position={[BRIDGE_BOUNDS.xEnd, BRIDGE_BOUNDS.yEnd, BRIDGE_BOUNDS.zEnd - 0.4]}>
        <mesh position={[-1.05, 0.1, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.7, 2.6, 1.1]} />
          <meshStandardMaterial map={stoneTex} normalMap={stonePBR.normalMap} normalScale={new THREE.Vector2(0.55, 0.55)} roughnessMap={stonePBR.roughnessMap} roughness={0.92} color="#b4bcc8" />
        </mesh>
        <mesh position={[1.05, 0.1, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.7, 2.6, 1.1]} />
          <meshStandardMaterial map={stoneTex} normalMap={stonePBR.normalMap} normalScale={new THREE.Vector2(0.55, 0.55)} roughnessMap={stonePBR.roughnessMap} roughness={0.92} color="#b4bcc8" />
        </mesh>
      </group>

      {/* Swaying Wooden Planks & Rope Hangers */}
      {plankMeta.map((plank, i) => (
        <group key={i} ref={(el) => (plankRefs.current[i] = el)}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[plank.width, 0.09, 0.62]} />
            <meshStandardMaterial
              map={woodTex}
              normalMap={woodPBR.normalMap}
              normalScale={new THREE.Vector2(0.5, 0.5)}
              roughnessMap={woodPBR.roughnessMap}
              roughness={0.86}
              color={i % 3 === 0 ? '#cfb094' : '#b29478'}
            />
          </mesh>

          {i % 2 === 0 && (
            <>
              <mesh position={[-0.82, 0.46, 0]}>
                <cylinderGeometry args={[0.016, 0.016, 0.92, 8]} />
                <meshStandardMaterial color="#856a4e" roughness={0.85} />
              </mesh>
              <mesh position={[0.82, 0.46, 0]}>
                <cylinderGeometry args={[0.016, 0.016, 0.92, 8]} />
                <meshStandardMaterial color="#856a4e" roughness={0.85} />
              </mesh>
            </>
          )}
        </group>
      ))}

      {/* Handrail Ropes & Fluttering Prayer Flags */}
      {Array.from({ length: PLANK_COUNT }, (_, i) => (
        <React.Fragment key={i}>
          <mesh ref={(el) => (leftRopeRefs.current[i] = el)}>
            <cylinderGeometry args={[0.032, 0.032, 1, 10]} />
            <meshStandardMaterial roughness={0.84} color="#917355" />
          </mesh>
          <mesh ref={(el) => (rightRopeRefs.current[i] = el)}>
            <cylinderGeometry args={[0.032, 0.032, 1, 10]} />
            <meshStandardMaterial roughness={0.84} color="#917355" />
          </mesh>
          {i % 3 === 1 && (
            <>
              <mesh ref={(el) => (leftFlagRefs.current[i] = el)}>
                <planeGeometry args={[0.38, 0.5]} />
                <meshStandardMaterial
                  map={flagTextures[i % flagTextures.length]}
                  transparent
                  alphaTest={0.2}
                  side={THREE.DoubleSide}
                  roughness={0.88}
                />
              </mesh>
              <mesh ref={(el) => (rightFlagRefs.current[i] = el)}>
                <planeGeometry args={[0.38, 0.5]} />
                <meshStandardMaterial
                  map={flagTextures[(i + 2) % flagTextures.length]}
                  transparent
                  alphaTest={0.2}
                  side={THREE.DoubleSide}
                  roughness={0.88}
                />
              </mesh>
            </>
          )}
        </React.Fragment>
      ))}
    </group>
  );
}
