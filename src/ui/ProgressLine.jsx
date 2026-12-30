import React from 'react';
import { STORY_CHAPTERS } from '../config/story';

/**
 * Interactive vertical 8-chapter timeline rail along the right border.
 */
export function ProgressLine({ progress, sceneIndex, onSelectChapter, hudHidden }) {
  if (hudHidden) return null;

  const currentChapter = STORY_CHAPTERS[sceneIndex] || STORY_CHAPTERS[0];
  const total = String(STORY_CHAPTERS.length).padStart(2, '0');
  const currentNum = String(sceneIndex + 1).padStart(2, '0');

  return (
    <nav className="progress-line-container" aria-label="Story Chapters">
      <div className="progress-chapter-info mono-label">
        <span className="chapter-num">{currentNum}</span>
        <span className="chapter-divider">/</span>
        <span className="chapter-total">{total}</span>
        <span className="chapter-name">{currentChapter.title.toUpperCase()}</span>
      </div>

      <div className="progress-vertical-rail">
        <div
          className="progress-rail-fill"
          style={{ height: `${Math.min(Math.max(progress * 100, 0), 100)}%` }}
        />

        {STORY_CHAPTERS.map((ch, idx) => {
          const topPercent = ((ch.range[0] + ch.range[1]) / 2) * 100;
          const isActive = idx === sceneIndex;
          const isPassed = progress >= ch.range[0];

          return (
            <button
              key={ch.id}
              type="button"
              className={`progress-node ${isActive ? 'active' : ''} ${isPassed ? 'passed' : ''}`}
              style={{ top: `${topPercent}%` }}
              onClick={() => onSelectChapter?.(ch.focusProgress)}
              title={ch.title}
              aria-label={`Jump to Chapter ${idx + 1}: ${ch.title}`}
            >
              <span className="node-tooltip mono-label">{ch.title}</span>
              <span className="node-dot" />
            </button>
          );
        })}
      </div>
    </nav>
  );
}
