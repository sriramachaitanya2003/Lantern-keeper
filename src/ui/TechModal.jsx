import React, { useEffect } from 'react';

const RENDER_FEATURES = [
  { name: 'Displacement Mapping', detail: 'Vertex-displaced rocky crags driven by seamless procedural heightfield maps.' },
  { name: 'Fractal Trees', detail: 'Recursive 3D branching trunks & limbs with organic tapered silhouettes.' },
  { name: 'Alpha Masking', detail: 'Cutout needle frond cards & hanging Shrine Torii ivy curtains via alphaTest.' },
  { name: 'Procedural Textures', detail: 'Zero-asset Simplex FBM albedo, bark, stone, wood, snow & cloth maps.' },
  { name: 'Flow Map', detail: 'Dual-phase RG flow advection swirling Mirror Tarn currents around pier pilings.' },
  { name: 'GPU Particle System', detail: '1,800-point custom GLSL curl-turbulence particle field with twinkle & Flare push.' },
  { name: 'Volumetric Lighting', detail: 'Edge-Fresnel 3D volumetric light cones & warm/moonlight god-ray shafts.' },
  { name: 'Procedural Noise', detail: 'Toroidal multi-octave Simplex FBM across terrain, snow, wood, stone & cloth.' },
  { name: 'Normal Mapping', detail: 'Tangent-space normal maps synthesized from heightfields via central differences.' },
  { name: 'Roughness Mapping', detail: 'Micro-roughness maps separating wet stone cracks, matte cedar & crisp ice.' },
  { name: 'Ambient Occlusion', detail: 'Baked terrain vertex crevice concavity + multi-ring heightfield cavity AO.' },
  { name: 'Soft Shadows', detail: '2048px tracked PCFSoftShadowMap frustum + radial contact shadow decals.' },
  { name: 'Subsurface Scattering', detail: 'GLSL backlit translucency on snow ridges, pines, fronds, scarf & lantern.' },
  { name: 'Planar Reflection', detail: 'Dedicated WebGLRenderTarget mirror camera across Mirror Tarn with ripple distortion.' },
  { name: 'Water Caustics', detail: 'Dual-layer animated cellular Voronoi caustics across lakebed & pilings.' },
  { name: 'Fresnel Rim Light', detail: 'View-angle silhouette rim lighting on Keeper, pines, bell & lighthouse.' },
  { name: 'Volumetric Fog', detail: 'Animated height-attenuated GLSL floor fog drifting across 5 alpine zones.' },
  { name: 'Emissive Bloom', detail: 'Selective mipmap-blur HDR bloom preserving crisp snow & sky contrast.' },
  { name: 'ACES Tone Mapping', detail: 'Filmic highlight roll-off applied in both renderer & post-processing stack.' },
  { name: 'Sculta Parametric GLBs', detail: 'Watertight sculpted temple bell, iron brazier, lantern cages, crown & hat.' },
  { name: 'Earshot Foley & Audio', detail: '8 real-rendered chapter ambience loops + foley SFX crossfaded via Howler.' }
];

/**
 * Portfolio Tech Breakdown drawer showcasing all 19 real-time graphics techniques.
 */
export function TechModal({ isOpen, onClose }) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="journal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Rendering Breakdown">
      <div className="journal-panel tech-panel" onClick={(e) => e.stopPropagation()}>
        <div className="journal-header">
          <div>
            <span className="journal-kicker mono-label">19 REAL-TIME GRAPHICS TECHNIQUES · THREE.JS · CUSTOM GLSL</span>
            <h2 className="journal-title serif-heading">Rendering &amp; Shader Breakdown</h2>
          </div>
          <button type="button" className="hud-pill-btn" onClick={onClose} aria-label="Close Tech Breakdown">
            <span className="mono-label">CLOSE</span>
          </button>
        </div>

        <div className="tech-grid">
          {RENDER_FEATURES.map((item) => (
            <div key={item.name} className="tech-card">
              <span className="tech-card-title mono-label">{item.name}</span>
              <p className="tech-card-detail serif-heading">{item.detail}</p>
            </div>
          ))}
        </div>

        <div className="tech-footer">
          <span className="mono-label tech-cta-copy">
            OPEN FOR INTERACTIVE 3D WEBSITES &amp; WEBGL EXPERIENCES
          </span>
          <span className="mono-label tech-stack-pill">
            THREE.JS · R3F · GLSL · LENIS · WEB AUDIO
          </span>
        </div>
      </div>
    </div>
  );
}
