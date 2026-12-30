import React, { useRef, useMemo, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { keeperCurve, progressToCurveU, BRIDGE_BOUNDS } from '../config/timeline';
import { getBridgePoint } from '../utils/terrainMath';
import { getGlowTexture } from '../utils/glowTexture';
import { getSceneIndexForProgress } from '../config/story';
import { getProceduralPBR, getContactShadowTexture } from '../utils/pbrMaps';
import { enhanceMaterial } from '../utils/shaderEnhancements';
import { ScultaModel } from './ScultaAssets';

function shortestAngleDiff(current, target) {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

const STEP_PUFF_COUNT = 8;

/**
 * Build a smooth pleated wool traveler's cloak via LatheGeometry + subtle fold displacement.
 */
function buildPleatedCloakGeometry() {
  const pts = [];
  const height = 0.96;
  for (let i = 0; i <= 16; i++) {
    const t = i / 16; // 0 = hem, 1 = shoulder neck
    const y = t * height - 0.08;
    // Natural bell flare at the bottom, slightly pinched waist, rounded shoulders
    const r =
      0.47 * Math.pow(1 - t, 1.35) +
      0.22 * t +
      Math.sin(t * Math.PI) * 0.055 -
      Math.exp(-Math.pow((t - 0.56) * 5.2, 2)) * 0.032;
    pts.push(new THREE.Vector2(Math.max(0.18, r), y));
  }
  const geo = new THREE.LatheGeometry(pts, 28);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const colCloak = new THREE.Color('#3c4d61');
  const colTrim = new THREE.Color('#c47435');
  const colFoldDark = new THREE.Color('#273342');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp((y + 0.08) / height, 0, 1);
    const angle = Math.atan2(z, x);
    // Deeper vertical cloth pleats near hem, softer toward shoulders
    const pleatAmp = (1 - t) * (1 - t) * 0.028 + 0.005;
    const pleatWave = Math.sin(angle * 7.0) + Math.cos(angle * 11.0 + 1.2) * 0.4;
    const pleat = pleatWave * pleatAmp;
    const hemWave = (1 - t) * Math.sin(angle * 5.0 + 0.8) * 0.015;
    const rad = Math.hypot(x, z) || 1;
    pos.setXYZ(i, x + (x / rad) * pleat, y + hemWave, z + (z / rad) * pleat);

    // Bake soft crevice darkening into pleat valleys + crisp ochre woven trim band at hem (zero clipping!)
    const valley = THREE.MathUtils.clamp((-pleatWave) * 0.35 * (1 - t * 0.5), 0, 0.55);
    tmp.copy(colCloak).lerp(colFoldDark, valley);
    if (t < 0.085) {
      const band = THREE.MathUtils.smoothstep(t, 0.075, 0.048);
      tmp.lerp(colTrim, band);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Draped shoulder mantle / capelet sitting cleanly over the upper cloak.
 */
function buildMantleGeometry() {
  const pts = [
    new THREE.Vector2(0.41, 0.54),
    new THREE.Vector2(0.39, 0.62),
    new THREE.Vector2(0.34, 0.72),
    new THREE.Vector2(0.28, 0.81),
    new THREE.Vector2(0.20, 0.86)
  ];
  const geo = new THREE.LatheGeometry(pts, 24);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const angle = Math.atan2(z, x);
    const wave = Math.sin(angle * 6.0) * 0.014 * (1 - (y - 0.54) / 0.34);
    const rad = Math.hypot(x, z) || 1;
    // Slight oval broadening across shoulders (X) and longer drape in back (-Z)
    const backDrop = z < 0 ? -0.055 * (1 - (y - 0.54) / 0.34) : 0;
    pos.setXYZ(i, x * 1.1 + (x / rad) * wave, y + backDrop, z * 0.94 + (z / rad) * wave);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Curved natural bamboo traveler's staff with subtle bend and shepherd's hook.
 */
function buildStaffGeometry() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.68, 0.0),
    new THREE.Vector3(0.015, 0.0, 0.01),
    new THREE.Vector3(0.0, 0.72, -0.01),
    new THREE.Vector3(-0.015, 1.18, 0.03),
    new THREE.Vector3(0.0, 1.40, 0.14),
    new THREE.Vector3(0.0, 1.38, 0.28)
  ]);
  return new THREE.TubeGeometry(curve, 24, 0.024, 10, false);
}

/**
 * The Lantern Keeper: smooth-shaded organic traveler with pleated cloak,
 * shoulder mantle, expedition backpack & bedroll, brass canteen, sculpted boots,
 * multi-segment wind-rippling scarf, curved bamboo staff, Sculta kasa hat & iron lantern.
 */
export function Keeper({ progressRef, flareSignal, onTriggerFlare, onFootstep }) {
  const groupRef = useRef();
  const bodyRef = useRef();
  const leftLegRef = useRef();
  const rightLegRef = useRef();
  const scarfSeg1Ref = useRef();
  const scarfSeg2Ref = useRef();
  const scarfSeg3Ref = useRef();
  const poleRef = useRef();
  const lanternSwingRef = useRef();
  const flameRef = useRef();
  const lanternLightRef = useRef();
  const lanternHaloRef = useRef();
  const flareRingRef = useRef();
  const puffRefs = useRef([]);

  const glowTexture = useMemo(() => getGlowTexture(), []);
  const contactTex = useMemo(() => getContactShadowTexture(), []);
  const fabricPBR = useMemo(() => getProceduralPBR('fabric', 3, 3), []);
  const woodPBR = useMemo(() => getProceduralPBR('wood', 1, 2), []);

  const cloakGeo = useMemo(() => buildPleatedCloakGeometry(), []);
  const mantleGeo = useMemo(() => buildMantleGeometry(), []);
  const staffGeo = useMemo(() => buildStaffGeometry(), []);

  const cloakMatRef = useRef();
  const mantleMatRef = useRef();
  const scarfMatRef = useRef();
  const lanternGlassMatRef = useRef();
  const hatRimOptions = useMemo(
    () => ({
      key: 'sculta_hat_rim',
      rimColor: '#ffe0a8',
      rimIntensity: 0.34,
      rimPower: 2.4
    }),
    []
  );

  // Fresnel rim light & warm backlit SSS on fabrics & lantern glass
  useEffect(() => {
    if (cloakMatRef.current) {
      enhanceMaterial(cloakMatRef.current, {
        key: 'keeper_cloak_v2',
        rimColor: '#ffd494',
        rimIntensity: 0.36,
        rimPower: 2.5
      });
    }
    if (mantleMatRef.current) {
      enhanceMaterial(mantleMatRef.current, {
        key: 'keeper_mantle_v2',
        rimColor: '#e6c28f',
        rimIntensity: 0.3,
        rimPower: 2.6
      });
    }
    if (scarfMatRef.current) {
      enhanceMaterial(scarfMatRef.current, {
        key: 'keeper_scarf_v2',
        rimColor: '#ffbc75',
        rimIntensity: 0.4,
        rimPower: 2.2,
        sssColor: '#ff7733',
        sssIntensity: 0.28,
        sssPower: 2.0
      });
    }
    if (lanternGlassMatRef.current) {
      enhanceMaterial(lanternGlassMatRef.current, {
        key: 'lantern_sss_v2',
        rimColor: '#fff2cc',
        rimIntensity: 0.38,
        rimPower: 1.8,
        sssColor: '#ffae3b',
        sssIntensity: 0.78,
        sssPower: 1.6
      });
    }
  }, []);

  const physicsRef = useRef({
    initialized: false,
    prevProgress: 0,
    smoothedSpeed: 0,
    walkPhase: 0,
    lastStepHalf: 0,
    yaw: Math.PI,
    pendulumX: 0,
    pendulumZ: 0,
    velX: 0,
    velZ: 0,
    flareAge: 99,
    puffIndex: 0
  });

  const puffsData = useRef(
    Array.from({ length: STEP_PUFF_COUNT }, () => ({
      active: false,
      age: 0,
      pos: new THREE.Vector3()
    }))
  );

  useEffect(() => {
    if (flareSignal > 0) {
      physicsRef.current.flareAge = 0;
    }
  }, [flareSignal]);

  useFrame((state, rawDelta) => {
    if (!groupRef.current) return;
    const dt = Math.min(rawDelta, 0.05);
    const time = state.clock.elapsedTime;
    const phys = physicsRef.current;

    const p = THREE.MathUtils.clamp(progressRef.current, 0, 1);
    const u = progressToCurveU(p);
    const sceneIdx = getSceneIndexForProgress(p);

    const pos = keeperCurve.getPoint(u);
    const tangent = keeperCurve.getTangent(u);

    if (pos.z <= BRIDGE_BOUNDS.zStart && pos.z >= BRIDGE_BOUNDS.zEnd) {
      const bridgePt = getBridgePoint(pos.z, time);
      pos.x = bridgePt.x;
      pos.y = bridgePt.y + 0.04;
    }

    const dp = phys.initialized ? (p - phys.prevProgress) / Math.max(dt, 0.001) : 0;
    phys.prevProgress = p;
    const targetSpeed = THREE.MathUtils.clamp(Math.abs(dp) * 28.0, 0, 3.2);
    phys.smoothedSpeed = THREE.MathUtils.lerp(
      phys.smoothedSpeed,
      targetSpeed,
      1 - Math.exp(-10 * dt)
    );

    const isMoving = phys.smoothedSpeed > 0.06;
    const walkDir = dp >= 0 ? 1 : -1;

    if (isMoving) {
      phys.walkPhase += dt * (2.6 + phys.smoothedSpeed * 3.8) * walkDir;

      const currentHalf = Math.floor(phys.walkPhase / Math.PI);
      if (currentHalf !== phys.lastStepHalf) {
        phys.lastStepHalf = currentHalf;
        onFootstep?.(sceneIdx);

        const idx = phys.puffIndex % STEP_PUFF_COUNT;
        phys.puffIndex++;
        const side = currentHalf % 2 === 0 ? -0.14 : 0.14;
        puffsData.current[idx].active = true;
        puffsData.current[idx].age = 0;
        puffsData.current[idx].pos.set(pos.x + side, pos.y + 0.08, pos.z);
      }
    } else {
      const nearestHalf = Math.round(phys.walkPhase / Math.PI) * Math.PI;
      phys.walkPhase = THREE.MathUtils.lerp(phys.walkPhase, nearestHalf, 1 - Math.exp(-6 * dt));
    }

    const strideAmp = THREE.MathUtils.clamp(phys.smoothedSpeed * 0.52, 0, 0.48);
    const bob = isMoving ? Math.abs(Math.sin(phys.walkPhase)) * 0.052 : Math.sin(time * 1.8) * 0.012;
    const bodyLeanX = THREE.MathUtils.clamp(phys.smoothedSpeed * 0.05, 0, 0.12) + Math.max(0, tangent.y) * 0.12;
    const bodyRollZ = isMoving ? Math.cos(phys.walkPhase) * 0.032 : 0;

    groupRef.current.position.set(pos.x, pos.y + bob, pos.z);

    if (tangent.lengthSq() > 1e-5) {
      const targetYaw = Math.atan2(tangent.x, tangent.z);
      if (!phys.initialized) {
        phys.yaw = targetYaw;
        phys.initialized = true;
      } else {
        phys.yaw += shortestAngleDiff(phys.yaw, targetYaw) * (1 - Math.exp(-9 * dt));
      }
      groupRef.current.rotation.y = phys.yaw;
    }

    if (bodyRef.current) {
      bodyRef.current.rotation.x = bodyLeanX;
      bodyRef.current.rotation.z = bodyRollZ;
    }

    const legAngle = Math.sin(phys.walkPhase) * strideAmp;
    if (leftLegRef.current) leftLegRef.current.rotation.x = legAngle;
    if (rightLegRef.current) rightLegRef.current.rotation.x = -legAngle;

    // Multi-segment wind-rippling scarf physics
    const exposure = sceneIdx >= 3 && sceneIdx <= 6 ? 1.85 : 0.9;
    const moveBillow = phys.smoothedSpeed * 0.16;
    if (scarfSeg1Ref.current) {
      scarfSeg1Ref.current.rotation.x = -0.32 - moveBillow + Math.sin(time * 4.2) * 0.09 * exposure;
      scarfSeg1Ref.current.rotation.z = Math.cos(time * 3.1) * 0.08 * exposure;
    }
    if (scarfSeg2Ref.current) {
      scarfSeg2Ref.current.rotation.x = -0.14 - moveBillow * 0.4 + Math.sin(time * 4.2 - 0.9) * 0.16 * exposure;
      scarfSeg2Ref.current.rotation.z = Math.cos(time * 3.1 - 0.8) * 0.12 * exposure;
    }
    if (scarfSeg3Ref.current) {
      scarfSeg3Ref.current.rotation.x = 0.08 + Math.sin(time * 4.2 - 1.8) * 0.22 * exposure;
      scarfSeg3Ref.current.rotation.z = Math.cos(time * 3.1 - 1.6) * 0.16 * exposure;
    }

    if (poleRef.current) {
      const liftT = THREE.MathUtils.clamp(p / 0.05, 0, 1);
      const smoothLift = liftT * liftT * (3 - 2 * liftT);
      poleRef.current.rotation.x = THREE.MathUtils.lerp(0.36, 0.22, smoothLift);
      poleRef.current.rotation.z = THREE.MathUtils.lerp(-0.16, -0.2, smoothLift);
      poleRef.current.position.y = THREE.MathUtils.lerp(0.68, 0.78, smoothLift);
    }

    // Damped spring-pendulum lantern physics
    if (lanternSwingRef.current) {
      const windStrength = sceneIdx >= 3 && sceneIdx <= 6 ? 2.5 : 0.9;
      const windForceX = Math.sin(time * 2.2) * 0.85 * windStrength;
      const windForceZ = Math.cos(time * 1.7) * 0.65 * windStrength;
      const stepImpulse = isMoving ? Math.sin(phys.walkPhase) * phys.smoothedSpeed * 3.2 : 0;

      const k = 26.0;
      const c = 4.6;
      phys.velX += (-k * phys.pendulumX - c * phys.velX - stepImpulse + windForceX) * dt;
      phys.velZ += (-k * phys.pendulumZ - c * phys.velZ + windForceZ) * dt;
      phys.pendulumX = THREE.MathUtils.clamp(phys.pendulumX + phys.velX * dt, -0.45, 0.45);
      phys.pendulumZ = THREE.MathUtils.clamp(phys.pendulumZ + phys.velZ * dt, -0.4, 0.4);

      lanternSwingRef.current.rotation.x = phys.pendulumX;
      lanternSwingRef.current.rotation.z = phys.pendulumZ;
    }

    // Lantern Flare Pulse Animation
    phys.flareAge += dt;
    const flareDuration = 1.25;
    const flareActive = phys.flareAge < flareDuration;
    const flareT = flareActive ? phys.flareAge / flareDuration : 1;
    const flareEnvelope = flareActive ? Math.sin((1 - flareT) * Math.PI * 0.5) * Math.exp(-flareT * 2.4) : 0;

    if (lanternLightRef.current) {
      lanternLightRef.current.intensity = 26 + flareEnvelope * 95;
      lanternLightRef.current.distance = 14 + flareEnvelope * 16;
    }
    if (lanternHaloRef.current) {
      const s = 2.2 + flareEnvelope * 4.8;
      lanternHaloRef.current.scale.set(s, s, 1);
      lanternHaloRef.current.material.opacity = 0.85 + flareEnvelope * 0.15;
    }
    if (flareRingRef.current) {
      flareRingRef.current.visible = flareActive;
      if (flareActive) {
        const ringScale = 0.35 + flareT * 8.5;
        flareRingRef.current.scale.set(ringScale, ringScale, ringScale);
        flareRingRef.current.material.opacity = (1 - flareT) * 0.72;
      }
    }

    if (flameRef.current) {
      const flicker = 1.0 + Math.sin(time * 13.0) * 0.1 + Math.cos(time * 21.0) * 0.08 + flareEnvelope * 0.9;
      flameRef.current.scale.set(flicker, flicker * 1.15, flicker);
    }

    // World-space boot dust / snow puffs
    puffsData.current.forEach((pf, idx) => {
      const mesh = puffRefs.current[idx];
      if (!mesh) return;
      if (!pf.active) {
        mesh.visible = false;
        return;
      }
      pf.age += dt;
      if (pf.age > 0.75) {
        pf.active = false;
        mesh.visible = false;
        return;
      }
      const life = pf.age / 0.75;
      mesh.visible = true;
      mesh.position.set(pf.pos.x, pf.pos.y + life * 0.38, pf.pos.z);
      const sc = THREE.MathUtils.lerp(0.08, 0.28, life);
      mesh.scale.setScalar(sc);
      if (mesh.material) {
        mesh.material.color.set(sceneIdx >= 5 ? '#e4f0ff' : '#ffd59a');
        mesh.material.opacity = (1 - life) * 0.52;
      }
    });
  });

  return (
    <>
      <group
        ref={groupRef}
        position={[-0.85, 0.42, 6.15]}
        onClick={(e) => {
          e.stopPropagation();
          onTriggerFlare?.();
        }}
        onPointerOver={() => {
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        {/* Ground Contact Shadow */}
        <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.45, 1.45]} />
          <meshBasicMaterial
            map={contactTex}
            transparent
            opacity={0.72}
            depthWrite={false}
          />
        </mesh>

        {/* Sculpted Articulated Legs & Rounded Leather Boots */}
        {[-0.135, 0.135].map((lx, idx) => (
          <group
            key={idx}
            ref={idx === 0 ? leftLegRef : rightLegRef}
            position={[lx, 0.64, 0]}
          >
            {/* Tapered wool trouser leg */}
            <mesh position={[0, -0.26, 0]} castShadow>
              <cylinderGeometry args={[0.084, 0.068, 0.54, 14]} />
              <meshStandardMaterial
                normalMap={fabricPBR.normalMap}
                normalScale={new THREE.Vector2(0.18, 0.18)}
                roughnessMap={fabricPBR.roughnessMap}
                roughness={0.88}
                color="#333944"
              />
            </mesh>
            {/* Leather boot cuff / gaiter */}
            <mesh position={[0, -0.49, 0]} castShadow>
              <cylinderGeometry args={[0.078, 0.074, 0.15, 14]} />
              <meshStandardMaterial roughness={0.62} metalness={0.08} color="#4a3020" />
            </mesh>
            {/* Rounded boot ankle & toe */}
            <mesh position={[0, -0.575, 0.05]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <capsuleGeometry args={[0.062, 0.1, 8, 12]} />
              <meshStandardMaterial roughness={0.58} metalness={0.1} color="#3b2416" />
            </mesh>
            {/* Thick rubber/leather sole */}
            <mesh position={[0, -0.625, 0.045]}>
              <cylinderGeometry args={[0.068, 0.07, 0.025, 12]} />
              <meshStandardMaterial roughness={0.92} color="#1f1712" />
            </mesh>
          </group>
        ))}

        {/* Upper Body, Pleated Cloak, Mantle & Expedition Gear */}
        <group ref={bodyRef} position={[0, 0.62, 0]}>
          {/* Pleated Draped Wool Cloak with baked ochre woven hem trim & fold shading */}
          <mesh geometry={cloakGeo} castShadow receiveShadow>
            <meshStandardMaterial
              ref={cloakMatRef}
              vertexColors
              normalMap={fabricPBR.normalMap}
              normalScale={new THREE.Vector2(0.24, 0.24)}
              roughnessMap={fabricPBR.roughnessMap}
              roughness={0.88}
              metalness={0.04}
              color="#ffffff"
              side={THREE.DoubleSide}
            />
          </mesh>

          {/* Draped Leather Shoulder Mantle */}
          <mesh geometry={mantleGeo} castShadow receiveShadow>
            <meshStandardMaterial
              ref={mantleMatRef}
              normalMap={fabricPBR.normalMap}
              normalScale={new THREE.Vector2(0.22, 0.22)}
              roughnessMap={fabricPBR.roughnessMap}
              roughness={0.76}
              metalness={0.08}
              color="#2f3a48"
              side={THREE.DoubleSide}
            />
          </mesh>

          {/* Leather Waist Belt seated cleanly outside pinched cloak waist + Brass Buckle */}
          <mesh position={[0, 0.36, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[0.342, 0.03, 10, 28]} />
            <meshStandardMaterial roughness={0.55} metalness={0.12} color="#523320" />
          </mesh>
          <mesh position={[0, 0.36, 0.36]}>
            <boxGeometry args={[0.075, 0.068, 0.026]} />
            <meshStandardMaterial roughness={0.32} metalness={0.85} color="#cfa04c" />
          </mesh>

          {/* Side Leather Satchel & Glinting Brass Canteen */}
          <group position={[-0.31, 0.26, 0.05]} rotation={[0.08, -0.15, 0.14]}>
            <mesh castShadow>
              <boxGeometry args={[0.1, 0.16, 0.15]} />
              <meshStandardMaterial roughness={0.68} color="#5e3a22" />
            </mesh>
            <mesh position={[-0.045, 0.04, 0]}>
              <boxGeometry args={[0.02, 0.04, 0.04]} />
              <meshStandardMaterial roughness={0.32} metalness={0.85} color="#cca04e" />
            </mesh>
          </group>
          <mesh position={[0.29, 0.29, -0.06]} rotation={[0, 0, -0.25]} castShadow>
            <cylinderGeometry args={[0.058, 0.058, 0.11, 14]} />
            <meshStandardMaterial roughness={0.34} metalness={0.82} color="#b8904a" />
          </mesh>

          {/* Expedition Backpack + Lashed Rolled Bedroll */}
          <group position={[0, 0.48, -0.34]} rotation={[-0.08, 0, 0]}>
            {/* Rounded Canvas Pack Body */}
            <mesh castShadow receiveShadow>
              <capsuleGeometry args={[0.165, 0.2, 10, 16]} />
              <meshStandardMaterial
                normalMap={fabricPBR.normalMap}
                normalScale={new THREE.Vector2(0.26, 0.26)}
                roughness={0.9}
                color="#5c4936"
              />
            </mesh>
            {/* Top Flap */}
            <mesh position={[0, 0.19, -0.03]} rotation={[0.28, 0, 0]} castShadow>
              <boxGeometry args={[0.3, 0.12, 0.18]} />
              <meshStandardMaterial roughness={0.72} color="#473626" />
            </mesh>
            {/* Leather Flap Straps */}
            {[-0.085, 0.085].map((sx, idx) => (
              <mesh key={idx} position={[sx, 0.06, -0.155]}>
                <boxGeometry args={[0.03, 0.24, 0.02]} />
                <meshStandardMaterial roughness={0.55} color="#2e1d12" />
              </mesh>
            ))}
            {/* Lashed Wool Bedroll across top of pack */}
            <mesh position={[0, 0.3, -0.02]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.082, 0.082, 0.42, 16]} />
              <meshStandardMaterial
                normalMap={fabricPBR.normalMap}
                roughness={0.9}
                color="#7c533c"
              />
            </mesh>
            {[-0.12, 0.12].map((bx, idx) => (
              <mesh key={idx} position={[bx, 0.3, -0.02]} rotation={[0, Math.PI / 2, 0]}>
                <torusGeometry args={[0.086, 0.011, 8, 16]} />
                <meshStandardMaterial roughness={0.5} color="#3a2417" />
              </mesh>
            ))}
          </group>

          {/* Layered Wrapped Neck Scarf Collar */}
          <mesh position={[0, 0.81, 0.01]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[0.21, 0.072, 12, 24]} />
            <meshStandardMaterial
              ref={scarfMatRef}
              normalMap={fabricPBR.normalMap}
              normalScale={new THREE.Vector2(0.24, 0.24)}
              roughnessMap={fabricPBR.roughnessMap}
              roughness={0.86}
              color="#bf5628"
            />
          </mesh>

          {/* Articulated 3-Segment Wind-Rippling Scarf Tail */}
          <group ref={scarfSeg1Ref} position={[-0.1, 0.78, -0.21]}>
            <mesh position={[0, -0.1, -0.05]} rotation={[0.32, 0, 0]} castShadow>
              <boxGeometry args={[0.13, 0.22, 0.036]} />
              <meshStandardMaterial roughness={0.86} color="#bf5628" />
            </mesh>
            <group ref={scarfSeg2Ref} position={[0, -0.2, -0.09]}>
              <mesh position={[0, -0.1, -0.03]} rotation={[0.16, 0, 0]} castShadow>
                <boxGeometry args={[0.12, 0.22, 0.032]} />
                <meshStandardMaterial roughness={0.86} color="#c96030" />
              </mesh>
              <group ref={scarfSeg3Ref} position={[0, -0.2, -0.06]}>
                <mesh position={[0, -0.09, -0.02]} rotation={[0.08, 0, 0]} castShadow>
                  <boxGeometry args={[0.105, 0.2, 0.026]} />
                  <meshStandardMaterial roughness={0.88} color="#d46b38" />
                </mesh>
              </group>
            </group>
          </group>

          {/* Smooth Hooded Cowl & Warmly Framed Head */}
          <mesh position={[0, 0.99, -0.01]} castShadow>
            <sphereGeometry args={[0.215, 22, 18]} />
            <meshStandardMaterial
              normalMap={fabricPBR.normalMap}
              roughness={0.86}
              color="#2d3642"
            />
          </mesh>
          {/* Face */}
          <mesh position={[0, 0.96, 0.135]}>
            <sphereGeometry args={[0.115, 18, 16]} />
            <meshStandardMaterial roughness={0.72} color="#cca07c" />
          </mesh>
          {/* Sculpted Sculta Curved Woven Wanderer Hat (Kasa) */}
          <ScultaModel
            url="/models/keeper_hat.glb"
            position={[0, 1.01, 0.01]}
            rotation={[-0.06, 0, 0]}
            scale={1.06}
            rimOptions={hatRimOptions}
          />

          {/* Right Arm holding Lantern Staff */}
          <group position={[0.28, 0.68, 0.06]} rotation={[-0.68, 0.18, -0.42]}>
            <mesh position={[0, -0.18, 0]} castShadow>
              <capsuleGeometry args={[0.058, 0.34, 8, 14]} />
              <meshStandardMaterial
                normalMap={fabricPBR.normalMap}
                roughness={0.86}
                color="#3c4d61"
              />
            </mesh>
            {/* Leather Gauntlet / Hand */}
            <mesh position={[0, -0.4, 0]} castShadow>
              <sphereGeometry args={[0.058, 14, 12]} />
              <meshStandardMaterial roughness={0.62} color="#472d1c" />
            </mesh>
          </group>

          {/* Left Arm resting smoothly by side */}
          <group position={[-0.29, 0.64, 0.02]} rotation={[0.18, 0, 0.28]}>
            <mesh position={[0, -0.18, 0]} castShadow>
              <capsuleGeometry args={[0.056, 0.32, 8, 14]} />
              <meshStandardMaterial
                normalMap={fabricPBR.normalMap}
                roughness={0.86}
                color="#3c4d61"
              />
            </mesh>
            <mesh position={[0, -0.39, 0]} castShadow>
              <sphereGeometry args={[0.056, 14, 12]} />
              <meshStandardMaterial roughness={0.62} color="#472d1c" />
            </mesh>
          </group>

          {/* Curved Bamboo Lantern Staff with Iron Ferrule */}
          <group ref={poleRef} position={[0.48, 0.78, 0.24]} rotation={[0.22, 0, -0.2]}>
            <mesh geometry={staffGeo} castShadow>
              <meshStandardMaterial
                map={woodPBR.map}
                normalMap={woodPBR.normalMap}
                roughness={0.78}
                color="#967452"
              />
            </mesh>
            {/* Bamboo Node Rings */}
            {[-0.22, 0.18, 0.56, 0.94].map((ny, idx) => (
              <mesh key={idx} position={[0, ny, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.027, 0.005, 6, 14]} />
                <meshStandardMaterial roughness={0.72} color="#5c432d" />
              </mesh>
            ))}
            {/* Iron Butt Cap */}
            <mesh position={[0, -0.68, 0]}>
              <cylinderGeometry args={[0.026, 0.02, 0.12, 12]} />
              <meshStandardMaterial roughness={0.42} metalness={0.78} color="#3a3e46" />
            </mesh>

            {/* Suspended Sculta Forged-Iron Lantern Assembly */}
            <group ref={lanternSwingRef} position={[0, 1.38, 0.28]}>
              <ScultaModel
                url="/models/iron_lantern.glb"
                position={[0, -0.15, 0]}
                scale={1.06}
              />
              <mesh position={[0, -0.15, 0]}>
                <cylinderGeometry args={[0.088, 0.072, 0.2, 16]} />
                <meshStandardMaterial
                  ref={lanternGlassMatRef}
                  color="#ffd28a"
                  emissive="#ff9c2a"
                  emissiveIntensity={3.2}
                  transparent
                  opacity={0.92}
                  toneMapped={false}
                />
              </mesh>
              <mesh ref={flameRef} position={[0, -0.15, 0]}>
                <octahedronGeometry args={[0.05, 1]} />
                <meshBasicMaterial color="#fff8e0" toneMapped={false} />
              </mesh>
              <sprite ref={lanternHaloRef} position={[0, -0.15, 0]} scale={[2.2, 2.2, 1]}>
                <spriteMaterial
                  map={glowTexture}
                  color="#ffaa38"
                  transparent
                  opacity={0.85}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                />
              </sprite>
              <pointLight
                ref={lanternLightRef}
                position={[0, -0.15, 0]}
                color="#ff9d36"
                intensity={26}
                distance={14}
                decay={1.5}
                castShadow={false}
              />

              {/* Expanding Golden Lantern Flare Shockwave Sphere */}
              <mesh ref={flareRingRef} position={[0, -0.15, 0]} visible={false}>
                <sphereGeometry args={[0.8, 20, 14]} />
                <meshBasicMaterial
                  color="#ffd580"
                  transparent
                  opacity={0}
                  wireframe
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                />
              </mesh>
            </group>
          </group>

          {/* Warm self-fill light so Keeper cloak folds & backpack stay crisp in every biome */}
          <pointLight
            position={[0.2, 0.9, 0.65]}
            color="#ffc480"
            intensity={4.2}
            distance={3.8}
            decay={1.5}
            castShadow={false}
          />
        </group>
      </group>

      {/* World-space Boot Footstep Puffs */}
      {Array.from({ length: STEP_PUFF_COUNT }, (_, i) => (
        <mesh key={i} ref={(el) => (puffRefs.current[i] = el)} visible={false}>
          <sphereGeometry args={[0.45, 10, 8]} />
          <meshBasicMaterial
            color="#ffd59a"
            transparent
            opacity={0}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      ))}
    </>
  );
}
