import * as THREE from 'three';

/**
 * Inject real-time Fresnel Rim Lighting and view-dependent Subsurface Scattering (SSS)
 * into a standard Three.js MeshStandardMaterial via onBeforeCompile.
 * Keeps shadows, PBR normal/roughness/AO maps, and fog 100% intact.
 */
export function enhanceMaterial(material, options = {}) {
  const {
    rimColor = '#9cc9f5',
    rimIntensity = 0.0,
    rimPower = 2.6,
    sssColor = '#a8e2ff',
    sssIntensity = 0.0,
    sssDistortion = 0.35,
    sssPower = 2.4,
    lightDir = new THREE.Vector3(0.4, 0.75, 0.45).normalize(),
    key = 'default'
  } = options;

  const uniforms = {
    uRimColor: { value: new THREE.Color(rimColor) },
    uRimIntensity: { value: rimIntensity },
    uRimPower: { value: rimPower },
    uSSSColor: { value: new THREE.Color(sssColor) },
    uSSSIntensity: { value: sssIntensity },
    uSSSDistortion: { value: sssDistortion },
    uSSSPower: { value: sssPower },
    uSSSLightDir: { value: lightDir.clone().normalize() }
  };

  material.userData.shaderUniforms = uniforms;
  material.customProgramCacheKey = () => `lk_enhanced_${key}`;

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    // Expose world-space normal & view vector reliably
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vLkWorldNormal;
        varying vec3 vLkWorldPos;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 lkWp = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          lkWp = instanceMatrix * lkWp;
        #endif
        lkWp = modelMatrix * lkWp;
        vLkWorldPos = lkWp.xyz;
        vec3 lkWn = objectNormal;
        #ifdef USE_INSTANCING
          lkWn = mat3( instanceMatrix ) * lkWn;
        #endif
        vLkWorldNormal = normalize( mat3( modelMatrix ) * lkWn );`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uRimColor;
        uniform float uRimIntensity;
        uniform float uRimPower;
        uniform vec3 uSSSColor;
        uniform float uSSSIntensity;
        uniform float uSSSDistortion;
        uniform float uSSSPower;
        uniform vec3 uSSSLightDir;
        varying vec3 vLkWorldNormal;
        varying vec3 vLkWorldPos;`
      )
      .replace(
        '#include <dithering_fragment>',
        `
        vec3 lkN = normalize( vLkWorldNormal );
        vec3 lkV = normalize( cameraPosition - vLkWorldPos );

        // 1. Fresnel Rim Light (grazing silhouette atmospheric edge glow)
        if ( uRimIntensity > 0.001 ) {
          float lkFresnel = pow( clamp( 1.0 - max( dot( lkN, lkV ), 0.0 ), 0.0, 1.0 ), uRimPower );
          gl_FragColor.rgb += uRimColor * lkFresnel * uRimIntensity;
        }

        // 2. View-dependent Subsurface Scattering / Back-Lit Translucency Approximation
        if ( uSSSIntensity > 0.001 ) {
          vec3 lkHalf = normalize( uSSSLightDir + lkN * uSSSDistortion );
          float lkBack = pow( clamp( dot( lkV, -lkHalf ), 0.0, 1.0 ), uSSSPower );
          float lkWrap = max( 0.0, dot( lkN, uSSSLightDir ) * 0.5 + 0.5 );
          gl_FragColor.rgb += uSSSColor * ( lkBack * 0.85 + lkWrap * 0.15 ) * uSSSIntensity;
        }
        #include <dithering_fragment>`
      );
  };

  material.needsUpdate = true;
  return uniforms;
}
