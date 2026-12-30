import { Howl } from 'howler';
import { AUDIO_CONFIG } from '../config/audio';
import { proceduralAudio } from './audioSynth';

const SFX_FILES = {
  bell: '/audio/sfx/shrine_bell.mp3',
  beacon: '/audio/sfx/beacon_ignite.mp3',
  wisp: '/audio/sfx/wisp_found.mp3',
  flare: '/audio/sfx/flare_whoosh.mp3'
};

class AudioManager {
  constructor() {
    this.howls = new Map();
    this.sfxHowls = new Map();
    this.activeHowl = null;
    this.currentSceneIndex = 0;
    this.isMuted = true;
    this.initialized = false;
    this.listeners = new Set();
    this.lastLanternChimeMs = 0;
  }

  subscribe(listener) {
    this.listeners.add(listener);
    listener(this.isMuted);
    return () => this.listeners.delete(listener);
  }

  notify() {
    this.listeners.forEach((fn) => fn(this.isMuted));
  }

  init() {
    if (this.initialized) return;
    this.initialized = true;

    // Load studio-rendered Earshot chapter ambience loops via Howler
    AUDIO_CONFIG.tracks.forEach((track) => {
      try {
        const sound = new Howl({
          src: [track.src],
          loop: true,
          volume: 0,
          html5: false,
          onload: () => {
            if (track.sceneIndex === this.currentSceneIndex && !this.activeHowl) {
              this.updateScene(this.currentSceneIndex);
            }
          },
          onloaderror: () => {}
        });
        this.howls.set(track.id, sound);
      } catch (e) {}
    });

    // Preload Earshot foley & interactive SFX
    Object.entries(SFX_FILES).forEach(([key, src]) => {
      try {
        const sfx = new Howl({
          src: [src],
          volume: 0.65,
          html5: false,
          onloaderror: () => {}
        });
        this.sfxHowls.set(key, sfx);
      } catch (e) {}
    });

    proceduralAudio.init();
    proceduralAudio.setMute(this.isMuted);
  }

  setMute(mute) {
    if (!this.initialized) this.init();
    this.isMuted = mute;

    // Keep synth ambience muted when real Earshot MP3 track plays, while allowing soft chimes/footsteps
    const usingRealTrack = this.activeHowl && this.activeHowl.state() === 'loaded';
    proceduralAudio.setMute(mute);
    proceduralAudio.setAmbienceMuted(usingRealTrack);

    if (!mute) {
      proceduralAudio.resume();
      if (!usingRealTrack) {
        proceduralAudio.setScene(this.currentSceneIndex);
      }
    }

    if (this.activeHowl) {
      if (mute) this.activeHowl.fade(this.activeHowl.volume(), 0, 350);
      else {
        if (!this.activeHowl.playing()) this.activeHowl.play();
        this.activeHowl.fade(this.activeHowl.volume(), AUDIO_CONFIG.masterVolume, 550);
      }
    }
    this.notify();
  }

  toggleMute() {
    this.setMute(!this.isMuted);
    return this.isMuted;
  }

  updateScene(sceneIndex) {
    this.currentSceneIndex = sceneIndex;
    if (!this.initialized) return;
    const trackConfig = AUDIO_CONFIG.tracks.find((t) => t.sceneIndex === sceneIndex);
    if (!trackConfig) return;

    const nextHowl = this.howls.get(trackConfig.id);
    if (nextHowl && nextHowl.state() === 'loaded') {
      // Mute fallback synth drone smoothly while real Earshot ambience plays
      proceduralAudio.setAmbienceMuted(true);
      if (this.activeHowl !== nextHowl) {
        if (this.activeHowl) {
          const prev = this.activeHowl;
          prev.fade(prev.volume(), 0, AUDIO_CONFIG.crossfadeDurationMs);
          setTimeout(() => prev.stop(), AUDIO_CONFIG.crossfadeDurationMs + 100);
        }
        nextHowl.volume(0);
        nextHowl.play();
        const targetVol = this.isMuted ? 0 : AUDIO_CONFIG.masterVolume;
        nextHowl.fade(0, targetVol, AUDIO_CONFIG.crossfadeDurationMs);
        this.activeHowl = nextHowl;
      }
    } else {
      proceduralAudio.setAmbienceMuted(false);
      proceduralAudio.setScene(sceneIndex);
    }
  }

  playSfx(key, fallbackFn, vol = 0.6) {
    if (this.isMuted) return;
    const howl = this.sfxHowls.get(key);
    if (howl && howl.state() === 'loaded') {
      howl.volume(vol);
      howl.play();
    } else {
      fallbackFn?.();
    }
  }

  playLanternChime(idx) {
    if (this.isMuted) return;
    // Gentle cooldown so scrolling quickly never triggers irritating stacked chimes
    const now = performance.now();
    if (now - this.lastLanternChimeMs < 550) return;
    this.lastLanternChimeMs = now;
    proceduralAudio.playLanternChime(idx);
  }

  playShrineBell() {
    this.playSfx('bell', () => proceduralAudio.playShrineBell(), 0.78);
  }

  playBeaconChord() {
    this.playSfx('beacon', () => proceduralAudio.playBeaconChord(), 0.72);
  }

  playFlare() {
    this.playSfx('flare', () => proceduralAudio.playFlare(), 0.55);
  }

  playWispSparkle() {
    this.playSfx('wisp', () => proceduralAudio.playWispSparkle(), 0.55);
  }

  playFootstep(sceneIdx) {
    if (!this.isMuted) proceduralAudio.playFootstep(sceneIdx);
  }
}

export const audioManager = new AudioManager();
