import React from 'react';
import { EffectComposer, Bloom, Vignette, Noise, ToneMapping } from '@react-three/postprocessing';

// postprocessing ToneMappingMode.ACES_FILMIC === 6
const ACES_FILMIC_MODE = 6;

/**
 * Cinema Post-Processing Pipeline:
 * - Selective HDR Emissive Bloom (flames, caustics glints, windows, aurora, beacon)
 * - Explicit ACES Filmic Tone Mapping applied AFTER Bloom for rich filmic roll-off
 * - Subtle atmospheric Vignette & organic film grain
 */
export function Effects({ isMobile, prefersReducedMotion }) {
  if (isMobile) {
    return (
      <EffectComposer disableNormalPass multisampling={0}>
        <Bloom
          luminanceThreshold={0.84}
          luminanceSmoothing={0.3}
          intensity={0.82}
          mipmapBlur
        />
        <Vignette eskil={false} offset={0.42} darkness={0.26} />
        <ToneMapping mode={ACES_FILMIC_MODE} />
      </EffectComposer>
    );
  }

  return (
    <EffectComposer disableNormalPass multisampling={0}>
      <Bloom
        luminanceThreshold={0.82}
        luminanceSmoothing={0.34}
        intensity={0.95}
        radius={0.68}
        mipmapBlur
      />
      <Vignette eskil={false} offset={0.42} darkness={0.26} />
      {!prefersReducedMotion && (
        <Noise opacity={0.02} premultiply />
      )}
      <ToneMapping mode={ACES_FILMIC_MODE} />
    </EffectComposer>
  );
}
