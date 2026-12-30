import React, { useState, useEffect } from 'react';

/**
 * Minimalist lantern ignition loader introducing the journey.
 */
export function Loader({ onBegin }) {
  const [percent, setPercent] = useState(0);
  const [ready, setReady] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    let current = 0;
    const interval = setInterval(() => {
      current += Math.floor(Math.random() * 10) + 5;
      if (current >= 100) {
        current = 100;
        setPercent(100);
        setReady(true);
        clearInterval(interval);
      } else {
        setPercent(current);
      }
    }, 35);

    return () => clearInterval(interval);
  }, []);

  const handleStart = () => {
    if (fadingOut) return;
    setFadingOut(true);
    setTimeout(() => {
      onBegin();
    }, 650);
  };

  const flameOpacity = percent / 100;
  const glowScale = 0.4 + (percent / 100) * 0.8;

  return (
    <div className={`loader-container ${fadingOut ? 'fade-out' : ''}`}>
      <div
        className="loader-backdrop-art"
        style={{ backgroundImage: "url('/images/loader-bg.png')" }}
      />
      <div className="loader-backdrop-scrim" />
      <div className="loader-content">
        <div className="loader-lantern-wrapper">
          <svg
            className="loader-lantern-svg"
            viewBox="0 0 100 140"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <circle cx="50" cy="14" r="8" stroke="#8c7866" strokeWidth="2.5" />
            <path d="M50 22V28" stroke="#8c7866" strokeWidth="2.5" />
            <polygon points="50,28 78,42 22,42" fill="#3a2f26" stroke="#524337" strokeWidth="1.5" />
            <polygon points="26,42 74,42 68,98 32,98" stroke="#524337" strokeWidth="2" fill="rgba(25, 20, 18, 0.6)" />
            <line x1="50" y1="42" x2="50" y2="98" stroke="#524337" strokeWidth="1.5" />
            <polygon points="30,98 70,98 74,108 26,108" fill="#3a2f26" stroke="#524337" strokeWidth="1.5" />

            <radialGradient id="lanternGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ffc83b" stopOpacity={flameOpacity * 0.9} />
              <stop offset="45%" stopColor="#ff8c1a" stopOpacity={flameOpacity * 0.5} />
              <stop offset="100%" stopColor="#ff6200" stopOpacity="0" />
            </radialGradient>
            <circle cx="50" cy="70" r={24 * glowScale} fill="url(#lanternGlow)" />

            <path
              d="M50 56C50 56 42 66 42 74C42 79 45.5 83 50 83C54.5 83 58 79 58 74C58 66 50 56 50 56Z"
              fill={flameOpacity > 0.8 ? '#fff8e7' : '#ffa834'}
              opacity={flameOpacity}
            />
          </svg>
        </div>

        <h1 className="loader-title">THE LANTERN KEEPER</h1>
        <p className="loader-subtitle">A journey through dusk and mountain pass</p>

        <div className="loader-action-area">
          {!ready ? (
            <div className="loader-progress-track">
              <span className="loader-percentage mono-label">
                {String(percent).padStart(3, '0')}%
              </span>
              <div className="loader-bar-bg">
                <div className="loader-bar-fill" style={{ width: `${percent}%` }} />
              </div>
              <span className="loader-status mono-label">IGNITING PATH...</span>
            </div>
          ) : (
            <button type="button" className="loader-begin-btn" onClick={handleStart}>
              <span className="btn-text">BEGIN JOURNEY</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
