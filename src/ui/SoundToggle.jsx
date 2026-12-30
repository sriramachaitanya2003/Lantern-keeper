import React, { useState, useEffect } from 'react';
import { audioManager } from '../utils/audioManager';

/**
 * Minimalist audio mute/unmute pill synchronized with audioManager.
 */
export function SoundToggle() {
  const [isMuted, setIsMuted] = useState(audioManager.isMuted);

  useEffect(() => {
    return audioManager.subscribe(setIsMuted);
  }, []);

  const handleToggle = () => {
    audioManager.toggleMute();
  };

  return (
    <button
      type="button"
      className={`sound-toggle-btn ${!isMuted ? 'sound-active' : ''}`}
      onClick={handleToggle}
      aria-label={isMuted ? 'Unmute Audio' : 'Mute Audio'}
      title={isMuted ? 'Sound: Off (Click to unmute)' : 'Sound: On (Click to mute)'}
    >
      <div className="sound-waves">
        <span className="wave-bar bar-1" />
        <span className="wave-bar bar-2" />
        <span className="wave-bar bar-3" />
      </div>
      <span className="sound-label mono-label">
        SOUND [{isMuted ? 'OFF' : 'ON'}]
      </span>
    </button>
  );
}
