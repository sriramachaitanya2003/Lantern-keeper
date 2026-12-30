import React, { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { SCENE_PALETTES } from '../config/palette';
import { keeperCurve, progressToCurveU } from '../config/timeline';
import { getSceneIndexForProgress } from '../config/story';

/**
 * Global atmospheric lighting rig: Ambient + Hemisphere sky/ground bounce +
 * Tracked Directional Sun/Moonlight whose shadow frustum follows the Keeper.
 */
export function SceneLights({ progressRef, isMobile }) {
  const ambientRef = useRef();
  const hemiRef = useRef();
  const dirLightRef = useRef();
  const targetObj = useMemo(() => new THREE.Object3D(), []);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const alpha = 1 - Math.exp(-4.5 * dt);
    const p = THREE.MathUtils.clamp(progressRef.current, 0, 1);
    const pal = SCENE_PALETTES[getSceneIndexForProgress(p)];

    if (ambientRef.current) {
      ambientRef.current.color.lerp(new THREE.Color(pal.ambientColor), alpha);
      ambientRef.current.intensity = THREE.MathUtils.lerp(ambientRef.current.intensity, pal.ambientIntensity, alpha);
    }

    if (hemiRef.current) {
      hemiRef.current.color.lerp(new THREE.Color(pal.hemiSkyColor), alpha);
      hemiRef.current.groundColor.lerp(new THREE.Color(pal.hemiGroundColor), alpha);
      hemiRef.current.intensity = THREE.MathUtils.lerp(hemiRef.current.intensity, pal.hemiIntensity, alpha);
    }

    if (dirLightRef.current) {
      const focusPt = keeperCurve.getPoint(progressToCurveU(p));
      targetObj.position.lerp(focusPt, 0.25);
      targetObj.updateMatrixWorld();

      const desiredPos = new THREE.Vector3(
        focusPt.x + pal.dirLightOffset[0],
        focusPt.y + pal.dirLightOffset[1],
        focusPt.z + pal.dirLightOffset[2]
      );

      dirLightRef.current.color.lerp(new THREE.Color(pal.dirLightColor), alpha);
      dirLightRef.current.intensity = THREE.MathUtils.lerp(dirLightRef.current.intensity, pal.dirLightIntensity, alpha);
      dirLightRef.current.position.lerp(desiredPos, alpha);
    }
  });

  return (
    <>
      <primitive object={targetObj} />
      <ambientLight ref={ambientRef} intensity={SCENE_PALETTES[0].ambientIntensity} color={SCENE_PALETTES[0].ambientColor} />
      <hemisphereLight
        ref={hemiRef}
        color={SCENE_PALETTES[0].hemiSkyColor}
        groundColor={SCENE_PALETTES[0].hemiGroundColor}
        intensity={SCENE_PALETTES[0].hemiIntensity}
      />
      <directionalLight
        ref={dirLightRef}
        target={targetObj}
        position={[16, 14, 16]}
        intensity={SCENE_PALETTES[0].dirLightIntensity}
        color={SCENE_PALETTES[0].dirLightColor}
        castShadow={!isMobile}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-radius={4.5}
        shadow-camera-near={1}
        shadow-camera-far={95}
        shadow-camera-left={-30}
        shadow-camera-right={30}
        shadow-camera-top={30}
        shadow-camera-bottom={-30}
        shadow-bias={-0.00035}
        shadow-normalBias={0.035}
      />
    </>
  );
}
