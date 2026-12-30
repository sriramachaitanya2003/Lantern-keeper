import { useEffect, useState, useRef, useCallback } from 'react';
import Lenis from 'lenis';
import { getSceneIndexForProgress } from '../config/story';

/**
 * Smooth scroll progress driver backed by Lenis + native scroll/keyboard sync +
 * Cinema Cruise Auto-Walk mode.
 */
export function useScrollProgress() {
  const [progress, setProgress] = useState(0);
  const [sceneIndex, setSceneIndex] = useState(0);
  const [isAutoWalking, setIsAutoWalking] = useState(false);

  const lenisRef = useRef(null);
  const progressRef = useRef(0);
  const velocityRef = useRef(0);
  const lastUiSyncRef = useRef(-1);
  const autoWalkRef = useRef(false);

  useEffect(() => {
    autoWalkRef.current = isAutoWalking;
  }, [isAutoWalking]);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const lenis = new Lenis({
      duration: prefersReducedMotion ? 0.3 : 1.35,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: 'vertical',
      gestureOrientation: 'vertical',
      smoothWheel: true,
      wheelMultiplier: 0.9,
      touchMultiplier: 1.4,
      infinite: false
    });

    lenisRef.current = lenis;

    const syncFromScroll = (scrollY, vel = 0) => {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      const rawProgress = maxScroll > 0 ? Math.min(Math.max(scrollY / maxScroll, 0), 1) : 0;

      progressRef.current = rawProgress;
      velocityRef.current = vel;

      const nextScene = getSceneIndexForProgress(rawProgress);
      setSceneIndex((prev) => (prev !== nextScene ? nextScene : prev));

      if (Math.abs(rawProgress - lastUiSyncRef.current) >= 0.0015 || rawProgress === 0 || rawProgress === 1) {
        lastUiSyncRef.current = rawProgress;
        setProgress(rawProgress);
      }

      if (rawProgress >= 0.998 && autoWalkRef.current) {
        autoWalkRef.current = false;
        setIsAutoWalking(false);
      }
    };

    let lastTime = performance.now();
    let rafId;

    function raf(time) {
      const dt = Math.min((time - lastTime) / 1000, 0.05);
      lastTime = time;

      // Advance smoothly during Cinema Cruise Auto-Walk (~75s full 8-chapter voyage)
      if (autoWalkRef.current) {
        const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
        if (maxScroll > 0) {
          const speedPxPerSec = maxScroll * 0.0155;
          const nextY = Math.min(maxScroll, (window.scrollY || 0) + speedPxPerSec * dt);
          window.scrollTo({ top: nextY, behavior: 'auto' });
          syncFromScroll(nextY, 1.0);
        }
      }

      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    }
    rafId = requestAnimationFrame(raf);

    lenis.on('scroll', (e) => {
      syncFromScroll(e.scroll, e.velocity || 0);
    });

    const onNativeScroll = () => {
      syncFromScroll(window.scrollY || document.documentElement.scrollTop || 0, 0);
    };
    window.addEventListener('scroll', onNativeScroll, { passive: true });

    // Cancel Auto-Walk politely if user scrolls manually
    const onManualInput = () => {
      if (autoWalkRef.current) {
        autoWalkRef.current = false;
        setIsAutoWalking(false);
      }
    };
    window.addEventListener('wheel', onManualInput, { passive: true });
    window.addEventListener('touchmove', onManualInput, { passive: true });

    const onKeyDown = (e) => {
      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        onManualInput();
        const step = e.key === 'PageDown' ? 0.12 : 0.032;
        const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
        const target = Math.min(1, progressRef.current + step) * maxScroll;
        lenis.scrollTo(target, { duration: 1.0 });
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        onManualInput();
        const step = e.key === 'PageUp' ? 0.12 : 0.032;
        const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
        const target = Math.max(0, progressRef.current - step) * maxScroll;
        lenis.scrollTo(target, { duration: 1.0 });
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onNativeScroll);
      window.removeEventListener('wheel', onManualInput);
      window.removeEventListener('touchmove', onManualInput);
      window.removeEventListener('keydown', onKeyDown);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  const scrollToProgress = useCallback((targetProgress, duration = 2.0) => {
    autoWalkRef.current = false;
    setIsAutoWalking(false);
    const clamped = Math.min(Math.max(targetProgress, 0), 1);
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    const targetScroll = clamped * maxScroll;

    if (lenisRef.current) {
      lenisRef.current.scrollTo(targetScroll, {
        duration,
        easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
      });
    } else {
      window.scrollTo({ top: targetScroll, behavior: 'smooth' });
    }
  }, []);

  const resetScroll = useCallback(() => {
    scrollToProgress(0, 2.4);
  }, [scrollToProgress]);

  const toggleAutoWalk = useCallback(() => {
    setIsAutoWalking((prev) => {
      const next = !prev;
      if (next && progressRef.current >= 0.99) {
        window.scrollTo({ top: 0, behavior: 'auto' });
        progressRef.current = 0;
        setProgress(0);
      }
      return next;
    });
  }, []);

  return {
    progress,
    sceneIndex,
    progressRef,
    velocityRef,
    isAutoWalking,
    toggleAutoWalk,
    scrollToProgress,
    resetScroll
  };
}
