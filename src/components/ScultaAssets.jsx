import React, { useMemo, useEffect, Suspense } from 'react';
import { useGLTF } from '@react-three/drei';
import { enhanceMaterial } from '../utils/shaderEnhancements';

function ScultaModelInner({ url, scale = 1, position = [0, 0, 0], rotation = [0, 0, 0], rimOptions = null, castShadow = true, receiveShadow = true }) {
  const { scene } = useGLTF(url);

  const cloned = useMemo(() => {
    const copy = scene.clone(true);
    copy.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = castShadow;
        child.receiveShadow = receiveShadow;
        if (child.material && rimOptions) {
          child.material = child.material.clone();
          enhanceMaterial(child.material, rimOptions);
        }
      }
    });
    return copy;
  }, [scene, castShadow, receiveShadow, rimOptions]);

  useEffect(() => {
    return () => {
      cloned.traverse((child) => {
        if (child.isMesh && child.material && rimOptions) {
          child.material.dispose();
        }
      });
    };
  }, [cloned, rimOptions]);

  return (
    <primitive
      object={cloned}
      position={position}
      rotation={rotation}
      scale={scale}
    />
  );
}

/**
 * Safe Suspense-wrapped renderer for watertight Sculta `.glb` sculptures.
 */
export function ScultaModel(props) {
  return (
    <Suspense fallback={null}>
      <ScultaModelInner {...props} />
    </Suspense>
  );
}

// Preload all 5 Sculta hero sculptures so transitions never pop
useGLTF.preload('/models/temple_bell.glb');
useGLTF.preload('/models/shrine_brazier.glb');
useGLTF.preload('/models/iron_lantern.glb');
useGLTF.preload('/models/watchtower_crown.glb');
useGLTF.preload('/models/keeper_hat.glb');
