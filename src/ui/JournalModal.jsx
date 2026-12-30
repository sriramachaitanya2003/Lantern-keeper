import React, { useEffect } from 'react';
import { MEMORY_CAIRNS } from '../config/timeline';

const CAIRN_CHAPTER_JUMP = {
  'cairn-1': { label: 'Ch I — Dusk at the Hut', progress: 0.02 },
  'cairn-2': { label: 'Ch II — Pine Trail', progress: 0.165 },
  'cairn-3': { label: 'Ch III — Mirror Tarn', progress: 0.25 },
  'cairn-4': { label: 'Ch V — Mountain Shrine', progress: 0.56 },
  'cairn-5': { label: 'Ch VI — Snow Ridge', progress: 0.71 },
  'cairn-6': { label: 'Ch VII — Summit Beacon', progress: 0.815 }
};

/**
 * Illustrated Keeper's Journal showcasing all 6 hand-painted Memory Cairn artworks.
 * Clicking any card glides straight to that chapter so every illustration can be enjoyed anytime.
 */
export function JournalModal({ isOpen, onClose, foundIds, onVisitChapter }) {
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
    <div className="journal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Keeper's Journal">
      <div className="journal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="journal-header">
          <div>
            <span className="journal-kicker mono-label">ILLUSTRATED MEMORIES · {foundIds.size}/{MEMORY_CAIRNS.length} DISCOVERED</span>
            <h2 className="journal-title serif-heading">The Keeper’s Journal</h2>
          </div>
          <button type="button" className="hud-pill-btn" onClick={onClose} aria-label="Close Journal">
            <span className="mono-label">CLOSE</span>
          </button>
        </div>

        <div className="journal-grid">
          {MEMORY_CAIRNS.map((cairn) => {
            const isFound = foundIds.has(cairn.id);
            const jump = CAIRN_CHAPTER_JUMP[cairn.id] || { label: 'Trail', progress: 0 };

            return (
              <button
                key={cairn.id}
                type="button"
                className={`journal-card ${isFound ? 'found' : ''}`}
                onClick={() => {
                  onVisitChapter?.(jump.progress);
                  onClose();
                }}
              >
                <div className="journal-img-wrap">
                  <img
                    src={`/images/${cairn.id}.png`}
                    alt={cairn.title}
                    className="journal-img"
                  />
                  {isFound && <span className="journal-badge mono-label">FOUND</span>}
                </div>
                <div className="journal-card-body">
                  <span className="journal-card-chapter mono-label">{jump.label}</span>
                  <h3 className="journal-card-title serif-heading">{cairn.title}</h3>
                  <p className="journal-card-quote serif-heading">“{cairn.whisper}”</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
