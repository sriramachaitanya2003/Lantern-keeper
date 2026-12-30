import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { BRIDGE_BOUNDS, HUT_ANCHOR, SHRINE_ANCHOR, TARN_BOUNDS } from '../config/timeline';

/**
 * Volumetric Fog & View-Angle Fresnel Volumetric Lighting Cones
 * Uses smooth normal-dot-view edge falloff so volumetric cones dissolve naturally
 * into the atmosphere with ZERO harsh flat rectangle edges.
 */
export function VolumetricFog({ isMobile }) {
  const beamGroupRefs = useRef([]);

  const volumetricFogMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color('#7ca3cc') },
        uOpacity: { value: 0.14 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;

        float vnoise(vec2 p) {
          return sin(p.x * 2.1 + uTime * 0.18 + cos(p.y * 1.8 - uTime * 0.14)) * 0.5 + 0.5;
        }

        void main() {
          vec2 d = (vUv - 0.5) * 2.0;
          float radial = smoothstep(1.0, 0.25, length(d));
          float n1 = vnoise(vUv * 4.5 + vec2(uTime * 0.05, 0.0));
          float n2 = vnoise(vUv * 8.2 - vec2(0.0, uTime * 0.04));
          float density = mix(n1, n2, 0.45);
          float alpha = radial * smoothstep(0.18, 0.88, density) * uOpacity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `
    });
  }, []);

  // True 3D Volumetric Light Cone shader with view-angle edge softness & vertical attenuation
  const createConeMat = (hex, intensity) => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(hex) },
        uIntensity: { value: intensity }
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor;
        uniform float uIntensity;
        varying vec2 vUv;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;

        void main() {
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(cameraPosition - vWorldPos);
          // Fade softly at silhouette edges of the cone so zero hard polygon borders appear
          float edgeSoft = pow(clamp(abs(dot(N, V)), 0.0, 1.0), 2.1);
          // Fade along vertical height from bright source apex (vUv.y=1) down into ground mist
          float vertFade = smoothstep(0.0, 0.45, vUv.y) * smoothstep(1.0, 0.82, vUv.y);
          float dust = 0.82 + 0.18 * sin(vWorldPos.y * 1.4 - uTime * 0.65 + vWorldPos.x * 0.8);
          float alpha = edgeSoft * vertFade * dust * uIntensity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `
    });
  };

  const coneMats = useMemo(
    () => ({
      warm: createConeMat('#ffba66', isMobile ? 0.08 : 0.13),
      moon: createConeMat('#9ed0ff', isMobile ? 0.05 : 0.085),
      aurora: createConeMat('#7ee8dc', isMobile ? 0.045 : 0.075)
    }),
    [isMobile]
  );

  const fogVolumes = useMemo(
    () => [
      { pos: [0, 2.3, -24], size: [36, 26] },
      { pos: [0, TARN_BOUNDS.waterY + 0.55, TARN_BOUNDS.centerZ], size: [52, 34] },
      { pos: [0, -0.4, (BRIDGE_BOUNDS.zStart + BRIDGE_BOUNDS.zEnd) * 0.5], size: [46, 38] },
      { pos: [0, 10.6, SHRINE_ANCHOR.z - 2], size: [26, 20] },
      { pos: [0, 18.0, -210], size: [66, 36] }
    ],
    []
  );

  const lightCones = useMemo(
    () => [
      // Warm dusk porch hearth cone streaming forward from Hut
      { pos: [HUT_ANCHOR.x + 1.1, 2.1, HUT_ANCHOR.z + 2.8], rot: [0.65, 0, -0.25], r: 2.2, h: 6.2, mat: 'warm' },
      // Moonlight god-ray cones filtering down into Pine Trail
      { pos: [-2.6, 11.5, -18], rot: [0.16, 0, -0.32], r: 3.4, h: 19, mat: 'moon' },
      { pos: [2.4, 12.2, -31], rot: [0.14, 0, -0.28], r: 3.8, h: 20, mat: 'moon' },
      // Mirror Tarn ethereal moonlight beam cone
      { pos: [0.8, 12.8, -60], rot: [0.12, 0, -0.24], r: 5.2, h: 22, mat: 'aurora' },
      // Gorge chasm atmospheric shaft
      { pos: [0.5, 16.5, -96], rot: [0.14, 0, -0.25], r: 5.4, h: 24, mat: 'moon' },
      // Warm sanctuary column rising gently over Mountain Shrine brazier
      { pos: [SHRINE_ANCHOR.brazierPos[0], 15.8, SHRINE_ANCHOR.brazierPos[2]], rot: [0.08, 0, -0.14], r: 3.6, h: 15, mat: 'warm' },
      // High alpine aurora shaft above Snow Ridge
      { pos: [1.8, 26.5, -178], rot: [0.12, 0, -0.22], r: 4.8, h: 22, mat: 'aurora' }
    ],
    []
  );

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    volumetricFogMaterial.uniforms.uTime.value = t;
    coneMats.warm.uniforms.uTime.value = t;
    coneMats.moon.uniforms.uTime.value = t;
    coneMats.aurora.uniforms.uTime.value = t;
  });

  return (
    <group>
      {/* Height-Attenuated Volumetric Fog Sheets */}
      {fogVolumes.map((v, i) => (
        <mesh key={`vfog-${i}`} position={v.pos} rotation={[-Math.PI / 2, 0, i * 0.4]} material={volumetricFogMaterial}>
          <planeGeometry args={v.size} />
        </mesh>
      ))}

      {/* Smooth View-Angle Fresnel Volumetric Light Cones */}
      {lightCones.map((c, i) => (
        <mesh
          key={`vcone-${i}`}
          ref={(el) => (beamGroupRefs.current[i] = el)}
          position={c.pos}
          rotation={c.rot}
          material={coneMats[c.mat]}
        >
          <coneGeometry args={[c.r, c.h, 18, 1, true]} />
        </mesh>
      ))}
    </group>
  );
}
