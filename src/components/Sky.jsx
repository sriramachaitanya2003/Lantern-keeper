import React, { useRef, useMemo, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { SCENE_PALETTES } from '../config/palette';
import { getAlphaCutoutFromBlack } from '../utils/paintedTextures';

const ANCHORS = SCENE_PALETTES.map((p) => p.centerProgress);

function sampleSkyPalette(p, outTop, outBottom, outFog) {
  const n = SCENE_PALETTES.length;
  if (p <= ANCHORS[0]) {
    const pal = SCENE_PALETTES[0];
    outTop.set(pal.skyTop);
    outBottom.set(pal.skyBottom);
    outFog.set(pal.fogColor);
    return {
      fogDensity: pal.fogDensity,
      starOpacity: pal.starOpacity,
      aurora: pal.auroraIntensity,
      moon: pal.moonOpacity
    };
  }
  if (p >= ANCHORS[n - 1]) {
    const pal = SCENE_PALETTES[n - 1];
    outTop.set(pal.skyTop);
    outBottom.set(pal.skyBottom);
    outFog.set(pal.fogColor);
    return {
      fogDensity: pal.fogDensity,
      starOpacity: pal.starOpacity,
      aurora: pal.auroraIntensity,
      moon: pal.moonOpacity
    };
  }

  for (let i = 0; i < n - 1; i++) {
    if (p >= ANCHORS[i] && p <= ANCHORS[i + 1]) {
      const t = (p - ANCHORS[i]) / (ANCHORS[i + 1] - ANCHORS[i]);
      const st = t * t * (3 - 2 * t);
      const a = SCENE_PALETTES[i];
      const b = SCENE_PALETTES[i + 1];
      outTop.set(a.skyTop).lerp(new THREE.Color(b.skyTop), st);
      outBottom.set(a.skyBottom).lerp(new THREE.Color(b.skyBottom), st);
      outFog.set(a.fogColor).lerp(new THREE.Color(b.fogColor), st);
      return {
        fogDensity: THREE.MathUtils.lerp(a.fogDensity, b.fogDensity, st),
        starOpacity: THREE.MathUtils.lerp(a.starOpacity, b.starOpacity, st),
        aurora: THREE.MathUtils.lerp(a.auroraIntensity, b.auroraIntensity, st),
        moon: THREE.MathUtils.lerp(a.moonOpacity, b.moonOpacity, st)
      };
    }
  }
  return { fogDensity: 0.008, starOpacity: 0.6, aurora: 0, moon: 0.8 };
}

/**
 * Sky dome with horizon gradient, GLSL rippling Aurora Borealis ribbons,
 * twinkling starfield, and a soft glowing Moon positioned down-range.
 */
export function Sky({ progressRef }) {
  const { scene, camera } = useThree();
  const skyGroupRef = useRef();
  const starMatRef = useRef();
  const moonMatRef = useRef();
  const moonHaloMatRef = useRef();

  const scratch = useMemo(
    () => ({ top: new THREE.Color(), bottom: new THREE.Color(), fog: new THREE.Color() }),
    []
  );

  useEffect(() => {
    scene.fog = new THREE.FogExp2(SCENE_PALETTES[0].fogColor, SCENE_PALETTES[0].fogDensity);
    return () => {
      scene.fog = null;
    };
  }, [scene]);

  const skyMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        topColor: { value: new THREE.Color(SCENE_PALETTES[0].skyTop) },
        bottomColor: { value: new THREE.Color(SCENE_PALETTES[0].skyBottom) },
        exponent: { value: 0.52 },
        uTime: { value: 0 },
        uAurora: { value: 0 }
      },
      vertexShader: `
        varying vec3 vLocalDir;
        void main() {
          vLocalDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        uniform float exponent;
        uniform float uTime;
        uniform float uAurora;
        varying vec3 vLocalDir;

        float wave(vec2 p) {
          return sin(p.x * 2.4 + uTime * 0.25 + sin(p.y * 1.9 - uTime * 0.16)) * 0.5 + 0.5;
        }

        void main() {
          float h = clamp(vLocalDir.y + 0.12, 0.0, 1.0);
          vec3 col = mix(bottomColor, topColor, pow(h, exponent));

          // Rippling Aurora Borealis curtains visible toward the northern horizon (-Z)
          if (uAurora > 0.005 && vLocalDir.y > 0.04) {
            float northMask = smoothstep(0.15, -0.45, vLocalDir.z);
            float heightBand = smoothstep(0.05, 0.28, vLocalDir.y) * smoothstep(0.76, 0.26, vLocalDir.y);

            float ribbon1 = wave(vec2(vLocalDir.x * 3.1, vLocalDir.z * 2.0 + uTime * 0.08));
            float ribbon2 = wave(vec2(vLocalDir.x * 5.2 - 1.4, vLocalDir.y * 3.0 - uTime * 0.12));
            float curtain = pow(ribbon1, 2.2) * (0.55 + 0.45 * ribbon2);

            float shimmer = sin(vLocalDir.x * 18.0 + uTime * 0.8 + ribbon1 * 4.0) * 0.5 + 0.5;
            curtain *= (0.65 + 0.35 * shimmer);

            vec3 auroraLow = vec3(0.20, 0.92, 0.72);
            vec3 auroraHigh = vec3(0.45, 0.52, 0.98);
            vec3 auroraCol = mix(auroraLow, auroraHigh, smoothstep(0.16, 0.58, vLocalDir.y));

            col += auroraCol * curtain * northMask * heightBand * uAurora * 0.82;
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
  }, []);

  // Starfield on upper hemisphere
  const starGeometry = useMemo(() => {
    const count = 680;
    const positions = new Float32Array(count * 3);
    let seed = 2026;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < count; i++) {
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(0.1 + rand() * 0.9);
      const r = 340;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, []);

  // Hand-painted watercolor moon disc (black bg keyed cleanly to alpha)
  const moonTex = useMemo(() => getAlphaCutoutFromBlack('/textures/moon.png', 10, 60), []);

  // Soft moon halo canvas texture
  const moonHaloTex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
    g.addColorStop(0.0, 'rgba(235, 244, 255, 0.9)');
    g.addColorStop(0.3, 'rgba(175, 210, 255, 0.35)');
    g.addColorStop(1.0, 'rgba(120, 160, 220, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }, []);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const alpha = 1 - Math.exp(-5 * dt);
    const p = THREE.MathUtils.clamp(progressRef.current, 0, 1);

    const { fogDensity, starOpacity, aurora, moon } = sampleSkyPalette(
      p,
      scratch.top,
      scratch.bottom,
      scratch.fog
    );

    skyMaterial.uniforms.uTime.value = state.clock.elapsedTime;
    skyMaterial.uniforms.topColor.value.lerp(scratch.top, alpha);
    skyMaterial.uniforms.bottomColor.value.lerp(scratch.bottom, alpha);
    skyMaterial.uniforms.uAurora.value = THREE.MathUtils.lerp(
      skyMaterial.uniforms.uAurora.value,
      aurora,
      alpha
    );

    if (scene.fog) {
      scene.fog.color.lerp(scratch.fog, alpha);
      scene.fog.density = THREE.MathUtils.lerp(scene.fog.density, fogDensity, alpha);
    }

    if (starMatRef.current) {
      starMatRef.current.opacity = THREE.MathUtils.lerp(starMatRef.current.opacity, starOpacity, alpha);
    }
    if (moonMatRef.current) {
      moonMatRef.current.opacity = THREE.MathUtils.lerp(moonMatRef.current.opacity, moon, alpha);
    }
    if (moonHaloMatRef.current) {
      moonHaloMatRef.current.opacity = THREE.MathUtils.lerp(moonHaloMatRef.current.opacity, moon * 0.65, alpha);
    }

    if (skyGroupRef.current) {
      skyGroupRef.current.position.set(camera.position.x, camera.position.y * 0.35, camera.position.z);
    }
  });

  return (
    <group ref={skyGroupRef}>
      <mesh material={skyMaterial} renderOrder={-3}>
        <sphereGeometry args={[395, 36, 22]} />
      </mesh>

      <points geometry={starGeometry} renderOrder={-2}>
        <pointsMaterial
          ref={starMatRef}
          color="#fff6e3"
          size={1.55}
          sizeAttenuation={false}
          transparent
          opacity={0.25}
          depthWrite={false}
          fog={false}
        />
      </points>

      {/* Hand-Painted Watercolor Moon down-range framing Tarn, Bridge, Ridge & Village */}
      <group position={[58, 128, -280]}>
        <sprite scale={[38, 38, 1]} renderOrder={-1}>
          <spriteMaterial
            ref={moonMatRef}
            map={moonTex}
            color="#f5f8ff"
            transparent
            opacity={0.35}
            depthWrite={false}
            fog={false}
            toneMapped={false}
          />
        </sprite>
        <sprite scale={[84, 84, 1]} renderOrder={-1}>
          <spriteMaterial
            ref={moonHaloMatRef}
            map={moonHaloTex}
            color="#b8d8ff"
            transparent
            opacity={0.25}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            fog={false}
          />
        </sprite>
      </group>
    </group>
  );
}
