import React from 'react';
import { Environment, Lightformer } from '@react-three/drei';
import { Sky } from '../components/Sky';
import { SceneLights } from '../components/SceneLights';
import { Terrain } from '../components/Terrain';
import { TreesAndRocks } from '../components/TreesAndRocks';
import { FractalTrees } from '../components/FractalTrees';
import { GroundDetails } from '../components/GroundDetails';
import { Hut } from '../components/Hut';
import { MirrorTarn } from '../components/MirrorTarn';
import { Bridge } from '../components/Bridge';
import { MountainShrine } from '../components/MountainShrine';
import { Watchtower } from '../components/Watchtower';
import { Lanterns } from '../components/Lanterns';
import { Keeper } from '../components/Keeper';
import { Village } from '../components/Village';
import { MemoryCairns } from '../components/MemoryCairns';
import { AtmosphereLayers } from '../components/AtmosphereLayers';
import { VolumetricFog } from '../components/VolumetricFog';
import { Particles } from '../components/Particles';
import { CameraController } from '../components/CameraController';
import { Effects } from '../components/Effects';

/**
 * Consolidated 8-chapter 3D world with interactive biomes, aurora sky,
 * lake reflections, fluttering bridge prayer flags, shrine bell & brazier,
 * watchtower beacon, memory cairns, and rising village sky lanterns.
 */
export function World({
  progressRef,
  isMobile,
  prefersReducedMotion,
  litLanternIds,
  onIgniteLantern,
  foundCairnIds,
  onDiscoverCairn,
  brazierLit,
  onIgniteBrazier,
  onRingBell,
  beaconLit,
  onIgniteBeacon,
  flareSignal,
  onTriggerFlare,
  onFootstep
}) {
  return (
    <>
      {/* Procedural Image-Based Lighting (PMREM) so metals, bronze bells, iron lanterns, copper cupolas & stone gleam naturally */}
      <Environment resolution={64} frames={1} environmentIntensity={0.58}>
        <Lightformer
          form="ring"
          intensity={1.6}
          color="#557ca8"
          position={[0, 14, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={28}
        />
        <Lightformer
          form="circle"
          intensity={3.2}
          color="#dceeff"
          position={[12, 16, -24]}
          scale={8}
        />
        <Lightformer
          form="rect"
          intensity={1.8}
          color="#ff9d52"
          position={[-18, 2, 10]}
          rotation={[0, Math.PI / 2.2, 0]}
          scale={[26, 8, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.5}
          color="#6ad8c6"
          position={[16, 10, -22]}
          rotation={[0, -Math.PI / 3, 0]}
          scale={[32, 10, 1]}
        />
        <Lightformer
          form="rect"
          intensity={0.55}
          color="#263142"
          position={[0, -10, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[40, 40, 1]}
        />
      </Environment>

      <Sky progressRef={progressRef} />
      <SceneLights progressRef={progressRef} isMobile={isMobile} />
      <CameraController
        progressRef={progressRef}
        prefersReducedMotion={prefersReducedMotion}
        isMobile={isMobile}
      />

      <Terrain progressRef={progressRef} />
      <TreesAndRocks progressRef={progressRef} isMobile={isMobile} />
      <FractalTrees isMobile={isMobile} />
      <GroundDetails isMobile={isMobile} />

      <Hut />
      <MirrorTarn progressRef={progressRef} isMobile={isMobile} />
      <Bridge />
      <MountainShrine
        progressRef={progressRef}
        brazierLit={brazierLit}
        onIgniteBrazier={onIgniteBrazier}
        onRingBell={onRingBell}
      />
      <Watchtower
        progressRef={progressRef}
        beaconLit={beaconLit}
        onIgniteBeacon={onIgniteBeacon}
      />

      <Lanterns
        progressRef={progressRef}
        litIds={litLanternIds}
        onIgniteLantern={onIgniteLantern}
      />
      <MemoryCairns
        foundIds={foundCairnIds}
        onDiscover={onDiscoverCairn}
      />

      <Keeper
        progressRef={progressRef}
        flareSignal={flareSignal}
        onTriggerFlare={onTriggerFlare}
        onFootstep={onFootstep}
      />

      <Village progressRef={progressRef} />
      <AtmosphereLayers progressRef={progressRef} isMobile={isMobile} />
      <VolumetricFog isMobile={isMobile} />
      <Particles progressRef={progressRef} isMobile={isMobile} flareSignal={flareSignal} />
      <Effects isMobile={isMobile} prefersReducedMotion={prefersReducedMotion} />
    </>
  );
}
