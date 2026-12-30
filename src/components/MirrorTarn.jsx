import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { TARN_BOUNDS } from '../config/timeline';
import { getTerrainHeight } from '../utils/terrainMath';
import { getTiledTexture } from '../utils/paintedTextures';
import { getProceduralPBR, ensureAOChannel, getFlowMapTexture } from '../utils/pbrMaps';
import { getGlowTexture } from '../utils/glowTexture';

/**
 * Chapter III: Mirror Tarn
 * Features:
 * - TRUE Real-Time Planar Reflection (dedicated WebGLRenderTarget + mirrored virtual camera)
 * - Dual-layer animated Voronoi/cellular GLSL Water Caustics across lake bed & pilings
 * - Fresnel sky/aurora reflection + moonlight specular shimmer
 * - Procedural Normal / Roughness / AO PBR wood maps on the weathered pier
 */
export function MirrorTarn({ progressRef, isMobile }) {
  const { gl, scene, camera } = useThree();
  const waterMeshRef = useRef();

  const pierWoodTex = useMemo(() => getTiledTexture('/textures/hut-wood.png', 1.4, 0.5), []);
  const beamWoodTex = useMemo(() => getTiledTexture('/textures/hut-wood.png', 1, 6), []);
  const pierPBR = useMemo(() => getProceduralPBR('wood', 1.4, 0.5), []);
  const beamPBR = useMemo(() => getProceduralPBR('wood', 1, 6), []);
  const causticGlowTex = useMemo(() => getGlowTexture(), []);
  const flowMapTex = useMemo(() => getFlowMapTexture(), []);

  // Pre-build AO-channel geometries for pier planks & stringer beams
  const plankGeo = useMemo(() => ensureAOChannel(new THREE.BoxGeometry(2.55, 0.08, 0.58)), []);
  const beamGeo = useMemo(
    () => ensureAOChannel(new THREE.BoxGeometry(0.18, 0.2, Math.abs(TARN_BOUNDS.pierZEnd - TARN_BOUNDS.pierZStart))),
    []
  );

  // Real-time planar reflection RenderTarget & mirrored camera
  const reflection = useMemo(() => {
    const res = isMobile ? 256 : 512;
    const rt = new THREE.WebGLRenderTarget(res, res, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      depthBuffer: true,
      stencilBuffer: false
    });
    const mirrorCam = new THREE.PerspectiveCamera();
    const texMatrix = new THREE.Matrix4();
    const biasMatrix = new THREE.Matrix4().set(
      0.5, 0.0, 0.0, 0.5,
      0.0, 0.5, 0.0, 0.5,
      0.0, 0.0, 0.5, 0.5,
      0.0, 0.0, 0.0, 1.0
    );
    const clipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -TARN_BOUNDS.waterY + 0.04);
    const lookTarget = new THREE.Vector3();
    const forward = new THREE.Vector3();
    return { rt, mirrorCam, texMatrix, biasMatrix, clipPlane, lookTarget, forward };
  }, [isMobile]);

  useEffect(() => {
    return () => {
      reflection.rt.dispose();
    };
  }, [reflection]);

  // Custom GLSL Lake Shader: Planar Reflection + Animated Voronoi Caustics + Fresnel + Ripples
  const waterMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uReflectTex: { value: reflection.rt.texture },
        uFlowMap: { value: flowMapTex },
        uTexMatrix: { value: reflection.texMatrix },
        uHasReflect: { value: 0 },
        uDeepColor: { value: new THREE.Color('#0c2136') },
        uShallowColor: { value: new THREE.Color('#1c4d66') },
        uSkyReflect: { value: new THREE.Color('#5a98c4') },
        uCausticColor: { value: new THREE.Color('#92ecff') },
        uMoonPos: { value: new THREE.Vector3(12.0, 26.0, -108.0) }
      },
      vertexShader: `
        uniform float uTime;
        uniform mat4 uTexMatrix;
        varying vec3 vWorldPos;
        varying vec2 vUv;
        varying vec4 vReflectUv;

        void main() {
          vUv = uv;
          vec3 pos = position;
          float ripple = sin(pos.x * 0.45 + uTime * 1.15) * 0.022 + cos(pos.y * 0.55 - uTime * 0.92) * 0.022;
          pos.z += ripple;
          vec4 wp = modelMatrix * vec4(pos, 1.0);
          vWorldPos = wp.xyz;
          vReflectUv = uTexMatrix * wp;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform sampler2D uReflectTex;
        uniform sampler2D uFlowMap;
        uniform float uHasReflect;
        uniform vec3 uDeepColor;
        uniform vec3 uShallowColor;
        uniform vec3 uSkyReflect;
        uniform vec3 uCausticColor;
        uniform vec3 uMoonPos;
        varying vec3 vWorldPos;
        varying vec2 vUv;
        varying vec4 vReflectUv;

        vec2 hash22(vec2 p) {
          p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
          return fract(sin(p) * 43758.5453123);
        }

        float voronoiCaustic(vec2 uv, float t) {
          vec2 n = floor(uv);
          vec2 f = fract(uv);
          float md = 8.0;
          for (int j = -1; j <= 1; j++) {
            for (int i = -1; i <= 1; i++) {
              vec2 g = vec2(float(i), float(j));
              vec2 o = hash22(n + g);
              o = 0.5 + 0.45 * sin(t + 6.2831 * o);
              vec2 r = g + o - f;
              float d = dot(r, r);
              md = min(md, d);
            }
          }
          return pow(clamp(sqrt(md), 0.0, 1.0), 3.4);
        }

        void main() {
          vec2 p = vWorldPos.xz;

          // Dual-phase Flow Map Advection (swirls visibly around pier & shorelines)
          vec2 flowDir = (texture2D(uFlowMap, vUv).rg - 0.5) * 2.0;
          float phase0 = fract(uTime * 0.16);
          float phase1 = fract(uTime * 0.16 + 0.5);
          float flowBlend = abs((0.5 - phase0) / 0.5);

          vec2 uvA = p * 0.46 + flowDir * phase0 * 2.2;
          vec2 uvB = p * 0.46 + flowDir * phase1 * 2.2;

          // Flow-advected multi-frequency procedural ripple normal
          float wA = sin(uvA.x * 2.0 + cos(uvA.y * 1.6)) + sin((uvA.x + uvA.y) * 3.1) * 0.35;
          float wB = sin(uvB.x * 2.0 + cos(uvB.y * 1.6)) + sin((uvB.x + uvB.y) * 3.1) * 0.35;
          float flowWave = mix(wB, wA, flowBlend);

          float w2 = cos(p.y * 1.48 - uTime * 1.12 + sin(p.x * 0.84 + uTime * 0.65));
          vec3 N = normalize(vec3(flowWave * 0.055, 1.0, (w2 * 0.05 + flowDir.y * 0.03)));
          vec3 V = normalize(cameraPosition - vWorldPos);

          float radial = length((vUv - 0.5) * 2.0);
          float shoreFactor = smoothstep(0.18, 0.92, radial);
          vec3 baseCol = mix(uDeepColor, uShallowColor, shoreFactor);

          // Flow-advected dual-layer animated Voronoi caustics
          float c1 = voronoiCaustic(uvA * 1.05, uTime * 1.05);
          float c2 = voronoiCaustic(uvB * 1.35 + 4.3, uTime * 1.25);
          float caustics = clamp(mix(c2, c1, flowBlend) * 1.25, 0.0, 1.0);
          float pierMask = exp(-pow(p.x * 0.36, 2.0)) * 0.68;
          float causticMask = mix(0.28, 1.0, clamp(shoreFactor + pierMask, 0.0, 1.0));
          vec3 causticGlow = uCausticColor * caustics * causticMask * 0.48;

          // Real-time planar reflection lookup distorted gently by flow ripple normal
          vec2 reflCoords = (vReflectUv.xy / max(vReflectUv.w, 0.001)) + N.xz * 0.042;
          reflCoords = clamp(reflCoords, 0.002, 0.998);
          vec3 planarRefl = texture2D(uReflectTex, reflCoords).rgb;

          float fresnel = 0.08 + 0.92 * pow(1.0 - max(dot(N, V), 0.0), 3.4);
          vec3 envRefl = mix(uSkyReflect, planarRefl, uHasReflect * 0.9);

          vec3 L = normalize(uMoonPos - vWorldPos);
          vec3 H = normalize(L + V);
          float moonSpec = pow(max(dot(N, H), 0.0), 48.0);

          float pierGlow = exp(-pow(p.x * 0.44, 2.0)) * (0.45 + 0.25 * sin(p.y * 0.78 + uTime * 0.55));
          vec3 warmReflect = vec3(1.0, 0.64, 0.24) * pierGlow * 0.26;

          vec3 col = mix(baseCol + causticGlow, envRefl, fresnel * 0.68)
            + vec3(0.88, 0.95, 1.0) * moonSpec * 0.9
            + warmReflect;

          float alpha = smoothstep(1.02, 0.78, radial) * 0.94;
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
  }, [reflection, flowMapTex]);

  const pierPlanks = useMemo(() => {
    const items = [];
    const count = 42;
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const z = THREE.MathUtils.lerp(TARN_BOUNDS.pierZStart, TARN_BOUNDS.pierZEnd, t);
      items.push({ z, i, jitterY: Math.sin(i * 4.3) * 0.012 });
    }
    return items;
  }, []);

  const pilings = useMemo(() => {
    const items = [];
    for (let z = TARN_BOUNDS.pierZStart; z >= TARN_BOUNDS.pierZEnd; z -= 5.0) {
      items.push({ x: -1.25, z });
      items.push({ x: 1.25, z });
    }
    return items;
  }, []);

  const reeds = useMemo(() => {
    const items = [];
    let seed = 777;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 40; i++) {
      const angle = rand() * Math.PI * 2;
      const rFactor = 0.72 + rand() * 0.22;
      const x = Math.cos(angle) * TARN_BOUNDS.radiusX * rFactor;
      const z = TARN_BOUNDS.centerZ + Math.sin(angle) * TARN_BOUNDS.radiusZ * rFactor;
      if (Math.abs(x) < 3.6) continue;
      const y = getTerrainHeight(x, z);
      if (y > TARN_BOUNDS.waterY + 0.55) continue;
      items.push({ x, z, y: Math.max(y, TARN_BOUNDS.waterY - 0.3), h: 0.75 + rand() * 0.65, rot: rand() * Math.PI });
    }
    return items;
  }, []);

  useFrame((state) => {
    const p = progressRef.current;
    waterMaterial.uniforms.uTime.value = state.clock.elapsedTime;

    const auroraGlow = THREE.MathUtils.clamp((p - 0.22) / 0.14, 0, 1);
    waterMaterial.uniforms.uSkyReflect.value
      .set('#4c84b3')
      .lerp(new THREE.Color('#58cbb8'), auroraGlow * 0.32);

    // Run real-time planar mirror render pass when camera approaches or crosses Mirror Tarn
    const nearTarn = p >= 0.16 && p <= 0.43;
    if (nearTarn && waterMeshRef.current) {
      const { rt, mirrorCam, texMatrix, biasMatrix, lookTarget, forward } = reflection;
      const waterY = TARN_BOUNDS.waterY;

      camera.updateMatrixWorld();
      mirrorCam.copy(camera);
      mirrorCam.position.set(camera.position.x, 2 * waterY - camera.position.y, camera.position.z);

      camera.getWorldDirection(forward);
      lookTarget.set(
        camera.position.x + forward.x * 20,
        2 * waterY - (camera.position.y + forward.y * 20),
        camera.position.z + forward.z * 20
      );
      mirrorCam.up.set(0, 1, 0);
      mirrorCam.lookAt(lookTarget);
      mirrorCam.updateMatrixWorld();
      mirrorCam.updateProjectionMatrix();

      texMatrix.copy(biasMatrix);
      texMatrix.multiply(mirrorCam.projectionMatrix);
      texMatrix.multiply(mirrorCam.matrixWorldInverse);

      const prevTarget = gl.getRenderTarget();
      const prevShadowAuto = gl.shadowMap.autoUpdate;
      waterMeshRef.current.visible = false;
      gl.shadowMap.autoUpdate = false;
      gl.setRenderTarget(rt);
      gl.clear();
      gl.render(scene, mirrorCam);
      gl.setRenderTarget(prevTarget);
      gl.shadowMap.autoUpdate = prevShadowAuto;
      waterMeshRef.current.visible = true;

      waterMaterial.uniforms.uHasReflect.value = 1.0;
    } else {
      waterMaterial.uniforms.uHasReflect.value = 0.0;
    }
  });

  return (
    <group>
      {/* Lake Water Surface with real-time planar reflection + Voronoi caustics */}
      <mesh
        ref={waterMeshRef}
        position={[TARN_BOUNDS.centerX, TARN_BOUNDS.waterY, TARN_BOUNDS.centerZ]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={waterMaterial}
      >
        <planeGeometry args={[TARN_BOUNDS.radiusX * 2.15, TARN_BOUNDS.radiusZ * 2.15, 52, 40]} />
      </mesh>

      {/* Pier Stringer Beams (procedural PBR wood maps) */}
      <mesh
        geometry={beamGeo}
        position={[-1.05, TARN_BOUNDS.pierY - 0.14, (TARN_BOUNDS.pierZStart + TARN_BOUNDS.pierZEnd) / 2]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          map={beamWoodTex}
          normalMap={beamPBR.normalMap}
          normalScale={new THREE.Vector2(0.8, 0.8)}
          roughnessMap={beamPBR.roughnessMap}
          aoMap={beamPBR.aoMap}
          aoMapIntensity={0.65}
          roughness={0.9}
          color="#a08875"
        />
      </mesh>
      <mesh
        geometry={beamGeo}
        position={[1.05, TARN_BOUNDS.pierY - 0.14, (TARN_BOUNDS.pierZStart + TARN_BOUNDS.pierZEnd) / 2]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          map={beamWoodTex}
          normalMap={beamPBR.normalMap}
          normalScale={new THREE.Vector2(0.8, 0.8)}
          roughnessMap={beamPBR.roughnessMap}
          aoMap={beamPBR.aoMap}
          aoMapIntensity={0.65}
          roughness={0.9}
          color="#a08875"
        />
      </mesh>

      {/* Weathered Pier Planks */}
      {pierPlanks.map((pl) => (
        <mesh
          key={pl.i}
          geometry={plankGeo}
          position={[0, TARN_BOUNDS.pierY - 0.04 + pl.jitterY, pl.z]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            map={pierWoodTex}
            normalMap={pierPBR.normalMap}
            normalScale={new THREE.Vector2(0.75, 0.75)}
            roughnessMap={pierPBR.roughnessMap}
            aoMap={pierPBR.aoMap}
            aoMapIntensity={0.6}
            roughness={0.88}
            color={pl.i % 3 === 0 ? '#cdb29b' : '#b29882'}
          />
        </mesh>
      ))}

      {/* Wooden Pilings rooted deep into lake bed + caustic glow collar at waterline */}
      {pilings.map((p, idx) => (
        <group key={idx} position={[p.x, 0, p.z]}>
          <mesh position={[0, TARN_BOUNDS.pierY - 1.15, 0]} castShadow>
            <cylinderGeometry args={[0.11, 0.13, 3.0, 12]} />
            <meshStandardMaterial
              map={beamWoodTex}
              normalMap={beamPBR.normalMap}
              roughness={0.88}
              color="#7a6452"
            />
          </mesh>
          <mesh position={[0, TARN_BOUNDS.waterY + 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[1.1, 1.1]} />
            <meshBasicMaterial
              map={causticGlowTex}
              color="#7ce4ff"
              transparent
              opacity={0.28}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        </group>
      ))}

      {/* Shoreline Reeds */}
      {reeds.map((r, i) => (
        <mesh key={i} position={[r.x, r.y + r.h * 0.45, r.z]} rotation={[0.06, r.rot, 0.04]}>
          <cylinderGeometry args={[0.018, 0.04, r.h, 8]} />
          <meshStandardMaterial roughness={0.86} color="#34523a" />
        </mesh>
      ))}

      {/* Gentle Moonlight Reflection Fill above Tarn */}
      <pointLight position={[0, 7.5, -61]} color="#7ec4eb" intensity={24} distance={38} decay={1.4} />
    </group>
  );
}
