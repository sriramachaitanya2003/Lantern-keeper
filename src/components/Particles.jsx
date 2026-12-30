import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { SCENE_PALETTES } from '../config/palette';
import { keeperCurve, progressToCurveU } from '../config/timeline';
import { getSceneIndexForProgress } from '../config/story';

/**
 * Dual-Layer Real-Time Particle System:
 * 1. GPU Custom GLSL `Points` System (1,800 desktop / 750 mobile soft bokeh particles)
 *    with vertex-shader curl turbulence, per-particle twinkle phase, cursor repulsion,
 *    and Lantern Flare burst energy.
 * 2. Hero Instanced atmospheric motes (crisp diamond fireflies/snowflakes close to camera).
 */
export function Particles({ progressRef, isMobile, flareSignal }) {
  const meshRef = useRef();
  const materialRef = useRef();
  const gpuPointsRef = useRef();
  const pointerRef = useRef({ x: 0, y: 0 });
  const flareBoostRef = useRef(0);

  const gpuCount = isMobile ? 750 : 1800;
  const instCount = isMobile ? 80 : 160;
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    if (flareSignal > 0) flareBoostRef.current = 1.0;
  }, [flareSignal]);

  useEffect(() => {
    const onMove = (e) => {
      pointerRef.current.x = (e.clientX / window.innerWidth - 0.5) * 2;
      pointerRef.current.y = -(e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  // ---- GPU Custom GLSL Particle Field ----
  const gpuGeometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(gpuCount * 3);
    const seed = new Float32Array(gpuCount);
    const size = new Float32Array(gpuCount);

    for (let i = 0; i < gpuCount; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 56;
      pos[i * 3 + 1] = (Math.random() - 0.25) * 28;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 56;
      seed[i] = Math.random();
      size[i] = 1.6 + Math.random() * 3.8;
    }

    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    return geo;
  }, [gpuCount]);

  const gpuMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(SCENE_PALETTES[0].particleColor) },
        uMode: { value: 0.0 }, // 0 drift, 1 snow fall, 2 rise embers
        uFlare: { value: 0.0 },
        uCursor: { value: new THREE.Vector2(0, 0) },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.5) }
      },
      vertexShader: `
        attribute float aSeed;
        attribute float aSize;
        uniform float uTime;
        uniform float uMode;
        uniform float uFlare;
        uniform vec2 uCursor;
        uniform float uPixelRatio;
        varying float vAlpha;

        void main() {
          vec3 p = position;
          float phase = aSeed * 6.28318;

          if (uMode > 0.5 && uMode < 1.5) {
            // Falling blizzard snow with horizontal wind curl
            p.y = mod(p.y - uTime * (2.8 + aSeed * 2.6) + 14.0, 28.0) - 8.0;
            p.x += sin(uTime * 1.4 + phase + p.y * 0.15) * 2.2 - mod(uTime * 0.9, 10.0) + 5.0;
          } else if (uMode >= 1.5) {
            // Rising golden embers & shrine sparks
            p.y = mod(p.y + uTime * (0.9 + aSeed * 1.4) + 6.0, 26.0) - 6.0;
            p.x += sin(uTime * 0.9 + phase) * 1.4;
          } else {
            // Gentle firefly / dusk mote curl drift
            p.x += sin(uTime * 0.75 + phase) * 2.1;
            p.y += cos(uTime * 0.62 + phase * 1.3) * 1.4;
            p.z += sin(uTime * 0.5 + phase * 0.7) * 1.8;
          }

          // Subtle cursor swirl & Flare radial push
          vec2 toCursor = p.xy - uCursor * vec2(14.0, 7.0);
          float cd = length(toCursor) + 0.01;
          if (cd < 7.0) {
            p.xy += normalize(toCursor) * (1.0 - cd / 7.0) * (1.4 + uFlare * 4.0);
          }

          if (uFlare > 0.01) {
            p.xz += normalize(p.xz + 0.001) * uFlare * 5.2 * (0.4 + aSeed * 0.8);
          }

          vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mvPos;

          float twinkle = 0.45 + 0.55 * sin(uTime * (2.6 + aSeed * 4.0) + phase);
          float distFade = smoothstep(55.0, 8.0, -mvPos.z);
          vAlpha = twinkle * distFade * (0.42 + uFlare * 0.4);

          gl_PointSize = clamp(aSize * uPixelRatio * (110.0 / max(-mvPos.z, 2.0)) * (1.0 + uFlare * 0.45), 1.5, 24.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        varying float vAlpha;

        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          if (d > 1.0) discard;
          float soft = pow(1.0 - d, 2.2);
          gl_FragColor = vec4(uColor, soft * vAlpha);
        }
      `
    });
  }, []);

  // ---- Secondary Hero Instanced Motes ----
  const particleData = useMemo(() => {
    return Array.from({ length: instCount }, () => ({
      x: (Math.random() - 0.5) * 38,
      yOffset: -2 + Math.random() * 16,
      zOffset: (Math.random() - 0.5) * 40,
      speed: 0.7 + Math.random() * 0.8,
      scale: 0.05 + Math.random() * 0.09,
      phase: Math.random() * Math.PI * 2,
      seed: Math.random()
    }));
  }, [instCount]);

  const geometry = useMemo(() => new THREE.OctahedronGeometry(0.28, 0), []);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const time = state.clock.elapsedTime;
    const p = THREE.MathUtils.clamp(progressRef.current, 0, 1);
    const sceneIdx = getSceneIndexForProgress(p);
    const pal = SCENE_PALETTES[sceneIdx];

    const isSnow = sceneIdx === 5 || sceneIdx === 6;
    const isFirefly = sceneIdx === 1 || sceneIdx === 2;
    const isEmber = sceneIdx === 4 || sceneIdx === 7;

    const focusPt = keeperCurve.getPoint(progressToCurveU(p));
    const flare = flareBoostRef.current;
    flareBoostRef.current = Math.max(0, flare - dt * 1.35);

    // Update GPU Particle Field
    if (gpuPointsRef.current) {
      gpuPointsRef.current.position.copy(focusPt);
      gpuMaterial.uniforms.uTime.value = time;
      gpuMaterial.uniforms.uColor.value.lerp(new THREE.Color(pal.particleColor), 1 - Math.exp(-5 * dt));
      gpuMaterial.uniforms.uMode.value = isSnow ? 1.0 : isEmber ? 2.0 : 0.0;
      gpuMaterial.uniforms.uFlare.value = flare;
      gpuMaterial.uniforms.uCursor.value.set(pointerRef.current.x, pointerRef.current.y);
    }

    // Update close instanced motes
    if (!meshRef.current) return;
    if (materialRef.current) {
      materialRef.current.color.lerp(new THREE.Color(pal.particleColor), 1 - Math.exp(-5 * dt));
    }

    for (let i = 0; i < instCount; i++) {
      const pt = particleData[i];
      if (isSnow) {
        pt.yOffset -= dt * (3.0 + pt.seed * 2.2);
        pt.x += Math.sin(time * 2.4 + pt.phase) * dt * 1.8 - dt * 1.1;
        if (pt.yOffset < -3) pt.yOffset = 15;
      } else if (isFirefly) {
        pt.x += Math.sin(time * 1.3 + pt.phase) * dt * 0.8;
        pt.yOffset += Math.cos(time * 1.1 + pt.phase) * dt * 0.45;
        if (pt.yOffset < 0.3) pt.yOffset = 4.2;
        if (pt.yOffset > 8.0) pt.yOffset = 1.4;
      } else {
        pt.yOffset += dt * 0.55 * pt.speed;
        pt.x += Math.sin(time * 0.7 + pt.phase) * dt * 0.4;
        if (pt.yOffset > 15) pt.yOffset = -3;
      }

      if (pt.x > 20) pt.x = -20;
      if (pt.x < -20) pt.x = 20;

      const pulse = isFirefly || isEmber ? 0.45 + Math.sin(time * 3.8 + pt.phase) * 0.5 : 1.0;
      dummy.position.set(focusPt.x + pt.x, focusPt.y + pt.yOffset, focusPt.z + pt.zOffset);
      dummy.scale.setScalar(Math.max(0.01, pt.scale * pulse * (1 + flare * 0.45)));
      dummy.rotation.set(time * pt.seed, time * (1 - pt.seed), 0);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      <points ref={gpuPointsRef} geometry={gpuGeometry} material={gpuMaterial} frustumCulled={false} />
      <instancedMesh ref={meshRef} args={[geometry, null, instCount]} frustumCulled={false}>
        <meshBasicMaterial
          ref={materialRef}
          color={SCENE_PALETTES[0].particleColor}
          transparent
          opacity={0.72}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </instancedMesh>
    </group>
  );
}
