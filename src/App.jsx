import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { useScrollProgress } from './hooks/useScrollProgress';
import { World } from './scenes/World';
import { Loader } from './ui/Loader';
import { Overlay } from './ui/Overlay';
import { ProgressLine } from './ui/ProgressLine';
import { SoundToggle } from './ui/SoundToggle';
import { JournalModal } from './ui/JournalModal';
import { TechModal } from './ui/TechModal';
import { audioManager } from './utils/audioManager';
import { LANTERN_POSTS, MEMORY_CAIRNS } from './config/timeline';

export function App() {
  const [started, setStarted] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [hudHidden, setHudHidden] = useState(false);
  const [journalOpen, setJournalOpen] = useState(false);
  const [techOpen, setTechOpen] = useState(false);

  // Interactive world state
  const [litLanternIds, setLitLanternIds] = useState(() => new Set());
  const [foundCairnIds, setFoundCairnIds] = useState(() => new Set());
  const [brazierLit, setBrazierLit] = useState(false);
  const [beaconLit, setBeaconLit] = useState(false);
  const [flareSignal, setFlareSignal] = useState(0);
  const [whisperToast, setWhisperToast] = useState(null);
  const toastTimerRef = useRef(null);

  const {
    progress,
    sceneIndex,
    progressRef,
    isAutoWalking,
    toggleAutoWalk,
    scrollToProgress,
    resetScroll
  } = useScrollProgress();

  const handleIgniteLantern = useCallback((id) => {
    setLitLanternIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      audioManager.playLanternChime(next.size - 1);
      return next;
    });
  }, []);

  const handleDiscoverCairn = useCallback((cairn) => {
    audioManager.playWispSparkle();
    setFoundCairnIds((prev) => {
      if (prev.has(cairn.id)) return prev;
      const next = new Set(prev);
      next.add(cairn.id);
      return next;
    });
    setWhisperToast({ id: cairn.id, title: cairn.title, whisper: cairn.whisper });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setWhisperToast(null), 5200);
  }, []);

  const handleIgniteBrazier = useCallback(() => {
    setBrazierLit((prev) => {
      if (!prev) audioManager.playFlare();
      return true;
    });
  }, []);

  const handleRingBell = useCallback(() => {
    audioManager.playShrineBell();
  }, []);

  const handleIgniteBeacon = useCallback(() => {
    setBeaconLit((prev) => {
      if (!prev) audioManager.playBeaconChord();
      return true;
    });
  }, []);

  const handleTriggerFlare = useCallback(() => {
    setFlareSignal((n) => n + 1);
    audioManager.playFlare();
  }, []);

  const handleFootstep = useCallback((sceneIdx) => {
    audioManager.playFootstep(sceneIdx);
  }, []);

  const handleReplay = useCallback(() => {
    setLitLanternIds(new Set());
    setBrazierLit(false);
    setBeaconLit(false);
    resetScroll();
  }, [resetScroll]);

  useEffect(() => {
    const checkDevice = () => {
      const mobile = window.innerWidth <= 768 || (navigator.maxTouchPoints && navigator.maxTouchPoints > 1);
      setIsMobile(Boolean(mobile));
    };

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mediaQuery.matches);
    const onMotionChange = (e) => setPrefersReducedMotion(e.matches);
    mediaQuery.addEventListener('change', onMotionChange);

    checkDevice();
    window.addEventListener('resize', checkDevice);
    return () => {
      window.removeEventListener('resize', checkDevice);
      mediaQuery.removeEventListener('change', onMotionChange);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Keyboard shortcuts: Space = Flare, P = Auto-Walk, H = Cinema Mode
  useEffect(() => {
    if (!started) return undefined;
    const onKey = (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleTriggerFlare();
      } else if (e.key === 'p' || e.key === 'P') {
        toggleAutoWalk();
      } else if (e.key === 'h' || e.key === 'H') {
        setHudHidden((prev) => !prev);
      } else if (e.key === 'j' || e.key === 'J') {
        setJournalOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [started, handleTriggerFlare, toggleAutoWalk]);

  useEffect(() => {
    if (started) {
      audioManager.updateScene(sceneIndex);
    }
  }, [sceneIndex, started]);

  const handleBegin = () => {
    setStarted(true);
    audioManager.init();
    audioManager.setMute(false);
    audioManager.updateScene(sceneIndex);
  };

  const dpr = useMemo(() => {
    if (typeof window === 'undefined') return 1;
    return Math.min(window.devicePixelRatio || 1, 1.5);
  }, []);

  return (
    <main className="lantern-keeper-app">
      {!started && <Loader onBegin={handleBegin} />}

      {/* Brand Header & Quiet Counters */}
      {!hudHidden && (
        <header className="site-brand-badge">
          <h1 className="site-brand-title">THE LANTERN KEEPER</h1>
          <div className="brand-stats mono-label">
            <span>{litLanternIds.size}/{LANTERN_POSTS.length} LANTERNS</span>
            <span className="stats-sep">·</span>
            <span>{foundCairnIds.size}/{MEMORY_CAIRNS.length} MEMORIES</span>
          </div>
        </header>
      )}

      {/* Minimal Top-Right Controls Cluster */}
      <div className="hud-top-right">
        {!hudHidden && (
          <>
            <button
              type="button"
              className={`hud-pill-btn tech-btn ${techOpen ? 'active' : ''}`}
              onClick={() => setTechOpen((prev) => !prev)}
              title="Real-Time Rendering Breakdown"
              aria-label="Open Rendering Breakdown"
            >
              <span className="mono-label">TECH</span>
            </button>

            <button
              type="button"
              className={`hud-pill-btn journal-btn ${journalOpen ? 'active' : ''}`}
              onClick={() => setJournalOpen((prev) => !prev)}
              title="Open Illustrated Journal (J)"
              aria-label="Open Illustrated Journal"
            >
              <span className="mono-label">JOURNAL</span>
            </button>

            <button
              type="button"
              className={`hud-pill-btn ${isAutoWalking ? 'active' : ''}`}
              onClick={toggleAutoWalk}
              title={isAutoWalking ? 'Pause Auto-Walk (P)' : 'Auto-Walk Cinema Cruise (P)'}
              aria-label={isAutoWalking ? 'Pause Auto-Walk' : 'Start Auto-Walk'}
            >
              <span className="mono-label">{isAutoWalking ? 'PAUSE' : 'CRUISE'}</span>
            </button>

            <button
              type="button"
              className="hud-pill-btn flare-btn"
              onClick={handleTriggerFlare}
              title="Lantern Flare (Space)"
              aria-label="Trigger Lantern Flare"
            >
              <span className="mono-label">FLARE</span>
            </button>

            <SoundToggle />
          </>
        )}

        <button
          type="button"
          className={`hud-pill-btn cinema-btn ${hudHidden ? 'active' : ''}`}
          onClick={() => setHudHidden((prev) => !prev)}
          title={hudHidden ? 'Show Interface (H)' : 'Hide Interface / Cinema Mode (H)'}
          aria-label={hudHidden ? 'Show HUD' : 'Hide HUD'}
        >
          <span className="mono-label">{hudHidden ? 'HUD' : 'ZEN'}</span>
        </button>
      </div>

      <ProgressLine
        progress={progress}
        sceneIndex={sceneIndex}
        onSelectChapter={scrollToProgress}
        hudHidden={hudHidden}
      />

      <Overlay
        progress={progress}
        onReplay={handleReplay}
        hudHidden={hudHidden}
        whisperToast={whisperToast}
        litCount={litLanternIds.size}
        totalLanterns={LANTERN_POSTS.length}
        cairnCount={foundCairnIds.size}
        totalCairns={MEMORY_CAIRNS.length}
      />

      <JournalModal
        isOpen={journalOpen}
        onClose={() => setJournalOpen(false)}
        foundIds={foundCairnIds}
        onVisitChapter={scrollToProgress}
      />

      <TechModal isOpen={techOpen} onClose={() => setTechOpen(false)} />

      <div className="canvas-container">
        <Canvas
          shadows={!isMobile ? 'soft' : false}
          dpr={dpr}
          camera={{ fov: 46, near: 0.1, far: 540, position: [3.4, 2.75, 11.8] }}
          gl={{
            antialias: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.24,
            powerPreference: 'high-performance',
            stencil: false,
            depth: true
          }}
        >
          <World
            progressRef={progressRef}
            isMobile={isMobile}
            prefersReducedMotion={prefersReducedMotion}
            litLanternIds={litLanternIds}
            onIgniteLantern={handleIgniteLantern}
            foundCairnIds={foundCairnIds}
            onDiscoverCairn={handleDiscoverCairn}
            brazierLit={brazierLit}
            onIgniteBrazier={handleIgniteBrazier}
            onRingBell={handleRingBell}
            beaconLit={beaconLit}
            onIgniteBeacon={handleIgniteBeacon}
            flareSignal={flareSignal}
            onTriggerFlare={handleTriggerFlare}
            onFootstep={handleFootstep}
          />
        </Canvas>
      </div>

      <div className="scroll-height-driver" />
    </main>
  );
}

export default App;
