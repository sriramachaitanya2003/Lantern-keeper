import { useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { cameraCurve, lookAtCurve, progressToCurveU } from '../config/timeline';
import { getTerrainHeight } from '../utils/terrainMath';

/**
 * Frame-rate independent spline camera tracking with:
 * - gentle breathing & subtle hover parallax
 * - interactive click-and-drag free-look orbit (eases gracefully back when released)
 * - guaranteed terrain clearance
 */
export function CameraController({ progressRef, prefersReducedMotion, isMobile }) {
  const { camera, gl } = useThree();
  const stateRef = useRef({
    initialized: false,
    pos: new THREE.Vector3(),
    lookAt: new THREE.Vector3(),
    pointerX: 0,
    pointerY: 0,
    dragging: false,
    lastX: 0,
    lastY: 0,
    orbitYaw: 0,
    orbitPitch: 0
  });

  useEffect(() => {
    const dom = gl.domElement;

    const onPointerDown = (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      stateRef.current.dragging = true;
      stateRef.current.lastX = e.clientX;
      stateRef.current.lastY = e.clientY;
    };

    const onPointerMove = (e) => {
      const st = stateRef.current;
      if (!isMobile && !prefersReducedMotion) {
        st.pointerX = (e.clientX / window.innerWidth - 0.5) * 2;
        st.pointerY = (e.clientY / window.innerHeight - 0.5) * 2;
      }
      if (st.dragging) {
        const dx = e.clientX - st.lastX;
        const dy = e.clientY - st.lastY;
        st.lastX = e.clientX;
        st.lastY = e.clientY;
        st.orbitYaw = THREE.MathUtils.clamp(st.orbitYaw - dx * 0.0048, -0.75, 0.75);
        st.orbitPitch = THREE.MathUtils.clamp(st.orbitPitch + dy * 0.0038, -0.25, 0.42);
      }
    };

    const onPointerUp = () => {
      stateRef.current.dragging = false;
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    return () => {
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [gl, isMobile, prefersReducedMotion]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const p = THREE.MathUtils.clamp(progressRef.current, 0, 1);
    const u = progressToCurveU(p);
    const st = stateRef.current;

    const targetPos = cameraCurve.getPoint(u);
    const targetLookAt = lookAtCurve.getPoint(u);

    // Gracefully ease free-look orbit back toward neutral once user releases drag
    if (!st.dragging) {
      const ease = 1 - Math.exp(-1.4 * dt);
      st.orbitYaw = THREE.MathUtils.lerp(st.orbitYaw, 0, ease);
      st.orbitPitch = THREE.MathUtils.lerp(st.orbitPitch, 0, ease);
    }

    // Apply free-look orbital offset around targetLookAt
    if (Math.abs(st.orbitYaw) > 0.001 || Math.abs(st.orbitPitch) > 0.001) {
      const offset = targetPos.clone().sub(targetLookAt);
      const radius = offset.length();
      const baseTheta = Math.atan2(offset.x, offset.z);
      const basePhi = Math.asin(THREE.MathUtils.clamp(offset.y / Math.max(radius, 0.01), -0.95, 0.95));
      const theta = baseTheta + st.orbitYaw;
      const phi = THREE.MathUtils.clamp(basePhi + st.orbitPitch, 0.04, 1.15);

      targetPos.set(
        targetLookAt.x + radius * Math.cos(phi) * Math.sin(theta),
        targetLookAt.y + radius * Math.sin(phi),
        targetLookAt.z + radius * Math.cos(phi) * Math.cos(theta)
      );
    }

    if (!prefersReducedMotion) {
      const time = state.clock.elapsedTime;
      targetPos.x += Math.sin(time * 0.72) * 0.07 + st.pointerX * 0.28;
      targetPos.y += Math.cos(time * 0.54) * 0.05 - st.pointerY * 0.16;
    }

    const groundY = getTerrainHeight(targetPos.x, targetPos.z);
    if (targetPos.y < groundY + 1.85) {
      targetPos.y = groundY + 1.85;
    }

    if (!st.initialized) {
      st.pos.copy(targetPos);
      st.lookAt.copy(targetLookAt);
      camera.position.copy(targetPos);
      camera.lookAt(targetLookAt);
      st.initialized = true;
      return;
    }

    const alpha = 1 - Math.exp(-6.2 * dt);
    st.pos.lerp(targetPos, alpha);
    st.lookAt.lerp(targetLookAt, alpha);

    camera.position.copy(st.pos);
    camera.lookAt(st.lookAt);
  });

  return null;
}
