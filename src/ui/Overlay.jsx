import React from 'react';
import { STORY_CHAPTERS } from '../config/story';

/**
 * Editorial lower-third narrative overlay + poetic Memory Cairn whisper toast
 * + subtle interactive control hints and completion tally on the final vista.
 */
export function Overlay({
  progress,
  onReplay,
  hudHidden,
  whisperToast,
  litCount,
  totalLanterns,
  cairnCount,
  totalCairns
}) {
  if (hudHidden) return null;

  const activeChapter =
    STORY_CHAPTERS.find((ch) => progress >= ch.range[0] && progress <= ch.range[1]) ||
    STORY_CHAPTERS[0];

  let opacity = 1;
  const [start, end] = activeChapter.range;
  const duration = Math.max(end - start, 0.001);
  const localT = (progress - start) / duration;

  if (activeChapter.id === 'hut') {
    opacity = localT > 0.8 ? (1.0 - localT) / 0.2 : 1.0;
  } else if (activeChapter.id === 'village') {
    opacity = localT < 0.16 ? localT / 0.16 : 1.0;
  } else {
    if (localT < 0.14) opacity = localT / 0.14;
    else if (localT > 0.86) opacity = (1.0 - localT) / 0.14;
    else opacity = 1.0;
  }

  const clampedOpacity = Math.max(0, Math.min(opacity, 1));
  const isEnd = progress >= 0.92;

  return (
    <div className="story-overlay-container">
      <div className="story-bottom-scrim" />

      {/* Illustrated Memory Cairn Storybook Card */}
      {whisperToast && (
        <div className="whisper-toast" role="status" aria-live="polite">
          {whisperToast.id && (
            <img
              className="whisper-art"
              src={`/images/${whisperToast.id}.png`}
              alt={whisperToast.title}
            />
          )}
          <div className="whisper-body">
            <span className="whisper-label mono-label">MEMORY — {whisperToast.title}</span>
            <p className="whisper-text serif-heading">“{whisperToast.whisper}”</p>
          </div>
        </div>
      )}

      <div className="story-lower-third">
        <div
          className="story-passage"
          style={{
            opacity: clampedOpacity,
            transform: `translateY(${(1 - clampedOpacity) * 10}px)`
          }}
        >
          <div className="story-subtitle mono-label">{activeChapter.subtitle}</div>
          <h2 className="story-text serif-heading">“{activeChapter.text}”</h2>
        </div>

        {progress < 0.045 && (
          <div className="scroll-cue" style={{ opacity: Math.max(0, 1 - progress / 0.04) }}>
            <span className="scroll-cue-text mono-label">
              SCROLL · DRAG TO LOOK · CLICK LANTERNS · SPACE TO FLARE
            </span>
            <div className="scroll-cue-arrow">
              <svg width="16" height="20" viewBox="0 0 18 24" fill="none">
                <path
                  d="M9 4V18M9 18L3 12M9 18L15 12"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          </div>
        )}

        {isEnd && (
          <div className="replay-container">
            <div className="journey-tally mono-label">
              <span>{litCount}/{totalLanterns} LANTERNS LIT</span>
              <span className="tally-dot">·</span>
              <span>{cairnCount}/{totalCairns} MEMORIES FOUND</span>
            </div>
            <button type="button" className="walk-again-btn" onClick={onReplay}>
              <span className="btn-text">WALK AGAIN</span>
            </button>
            <span className="finale-availability mono-label">
              BUILT WITH THREE.JS · CUSTOM GLSL · AVAILABLE FOR 3D WEB PROJECTS
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
