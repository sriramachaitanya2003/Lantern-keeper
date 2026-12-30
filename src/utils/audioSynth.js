/**
 * Procedural Web Audio Ambient Synthesizer & Reactive SFX Engine
 * Generates 8 unique scene soundscapes + footsteps, lantern chimes,
 * deep Shrine Bell, Summit Beacon chord, Flare pulse, and Memory Wisp sparkles.
 */

const PENTATONIC = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99];

class ProceduralAmbientSynth {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.activeNodes = [];
    this.currentScene = -1;
    this.isMuted = true;
    this.initialized = false;
    this.noiseBuffer = null;
    this.chimeTimer = null;
  }

  init() {
    if (this.initialized) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioContext();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);

      this.ambienceGain = this.ctx.createGain();
      this.ambienceGain.gain.setValueAtTime(1, this.ctx.currentTime);
      this.ambienceGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.setValueAtTime(0.65, this.ctx.currentTime);
      this.sfxGain.connect(this.masterGain);

      this.noiseBuffer = this.createNoiseBuffer();
      this.initialized = true;
    } catch (e) {
      console.warn('Web Audio not supported:', e);
    }
  }

  setAmbienceMuted(mute) {
    if (!this.ambienceGain || !this.ctx) return;
    this.ambienceGain.gain.setTargetAtTime(mute ? 0 : 1, this.ctx.currentTime, 0.4);
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  setMute(mute) {
    this.isMuted = mute;
    if (!this.masterGain || !this.ctx) return;
    this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.52, this.ctx.currentTime, 0.35);
  }

  setScene(index) {
    if (this.currentScene === index || !this.initialized) return;
    this.currentScene = index;
    this.crossfadeToScene(index);
  }

  stopAll() {
    if (this.chimeTimer) {
      clearInterval(this.chimeTimer);
      this.chimeTimer = null;
    }
    this.activeNodes.forEach((node) => {
      try {
        if (node.gain) {
          node.gain.gain.setTargetAtTime(0.001, this.ctx.currentTime, 0.65);
          setTimeout(() => {
            node.source && node.source.stop && node.source.stop();
            node.source && node.source.disconnect && node.source.disconnect();
          }, 1100);
        }
      } catch (err) {}
    });
    this.activeNodes = [];
  }

  createNoiseBuffer() {
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  crossfadeToScene(sceneIndex) {
    if (!this.ctx) return;
    this.resume();
    this.stopAll();

    const now = this.ctx.currentTime;
    const sceneGain = this.ctx.createGain();
    sceneGain.gain.setValueAtTime(0.001, now);
    sceneGain.gain.setTargetAtTime(0.55, now, 1.1);
    sceneGain.connect(this.ambienceGain || this.masterGain);

    switch (sceneIndex) {
      case 0: // Hut
        this.addWind(sceneGain, 240, 1.2, 0.22);
        this.addCrackle(sceneGain, 0.12);
        this.addDrone(sceneGain, 110, 0.08);
        break;
      case 1: // Pine trail
        this.addWind(sceneGain, 320, 1.9, 0.2);
        this.addDrone(sceneGain, 146.83, 0.08);
        this.addDrone(sceneGain, 220.0, 0.045);
        break;
      case 2: // Mirror tarn
        this.addWind(sceneGain, 200, 0.7, 0.18);
        this.addWind(sceneGain, 540, 2.2, 0.08);
        this.addDrone(sceneGain, 164.81, 0.08);
        this.addDrone(sceneGain, 246.94, 0.05);
        this.startChimes(sceneGain, [329.63, 493.88, 659.25], 3800);
        break;
      case 3: // Rope bridge
        this.addWind(sceneGain, 180, 0.85, 0.42);
        this.addWind(sceneGain, 480, 1.8, 0.22);
        this.addDrone(sceneGain, 73.42, 0.12);
        break;
      case 4: // Mountain shrine
        this.addWind(sceneGain, 260, 1.5, 0.18);
        this.addDrone(sceneGain, 98.0, 0.1);
        this.addDrone(sceneGain, 196.0, 0.06);
        this.startChimes(sceneGain, [392.0, 440.0, 587.33], 3400);
        break;
      case 5: // Snow ridge
        this.addWind(sceneGain, 620, 3.4, 0.36);
        this.addWind(sceneGain, 130, 0.55, 0.32);
        this.addDrone(sceneGain, 65.41, 0.14);
        break;
      case 6: // Summit beacon
        this.addWind(sceneGain, 420, 2.4, 0.28);
        this.addDrone(sceneGain, 130.81, 0.1);
        this.addDrone(sceneGain, 196.0, 0.08);
        this.addDrone(sceneGain, 293.66, 0.05);
        this.startChimes(sceneGain, [523.25, 659.25, 783.99, 987.77], 3200);
        break;
      default: // Village below
        this.addWind(sceneGain, 220, 0.8, 0.14);
        this.addDrone(sceneGain, 130.81, 0.12);
        this.addDrone(sceneGain, 196.0, 0.08);
        this.addDrone(sceneGain, 261.63, 0.06);
        this.startChimes(sceneGain, [523.25, 659.25, 783.99, 1046.5], 2600);
        break;
    }

    this.activeNodes.push({ gain: sceneGain });
  }

  addWind(targetGain, freq, q, volume) {
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, this.ctx.currentTime);
    filter.Q.setValueAtTime(q, this.ctx.currentTime);

    const lfo = this.ctx.createOscillator();
    lfo.frequency.setValueAtTime(0.14 + Math.random() * 0.1, this.ctx.currentTime);
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.setValueAtTime(freq * 0.32, this.ctx.currentTime);
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, this.ctx.currentTime);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(targetGain);

    noise.start();
    lfo.start();
    this.activeNodes.push({ source: noise, gain });
  }

  addCrackle(targetGain, volume) {
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1400, this.ctx.currentTime);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, this.ctx.currentTime);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(targetGain);

    noise.start();
    this.activeNodes.push({ source: noise, gain });
  }

  addDrone(targetGain, freq, volume) {
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, this.ctx.currentTime);

    osc.connect(gain);
    gain.connect(targetGain);
    osc.start();
    this.activeNodes.push({ source: osc, gain });
  }

  startChimes(targetGain, pitches, intervalMs) {
    this.chimeTimer = setInterval(() => {
      if (!this.ctx || this.isMuted) return;
      if (Math.random() > 0.5) return;
      const pitch = pitches[Math.floor(Math.random() * pitches.length)];
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(pitch, this.ctx.currentTime);
      gain.gain.setValueAtTime(0.038, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 3.4);
      osc.connect(gain);
      gain.connect(targetGain);
      osc.start();
      osc.stop(this.ctx.currentTime + 3.5);
    }, intervalMs);
  }

  // ---- Interactive Reactive SFX ----

  playLanternChime(index = 0) {
    if (!this.ctx || this.isMuted) return;
    this.resume();
    const now = this.ctx.currentTime;
    const freq = PENTATONIC[index % PENTATONIC.length];

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    // Whisper-soft warm bell envelope (non-intrusive during scroll)
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.35);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 1.45);
  }

  playShrineBell() {
    if (!this.ctx || this.isMuted) return;
    this.resume();
    const now = this.ctx.currentTime;
    const partials = [
      { f: 146.83, amp: 0.28, dur: 4.8 },
      { f: 293.66, amp: 0.14, dur: 3.6 },
      { f: 440.0, amp: 0.08, dur: 2.8 },
      { f: 659.25, amp: 0.04, dur: 2.0 }
    ];
    partials.forEach((pt) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(pt.f, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(pt.amp, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + pt.dur);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + pt.dur + 0.1);
    });
  }

  playBeaconChord() {
    if (!this.ctx || this.isMuted) return;
    this.resume();
    const now = this.ctx.currentTime;
    [130.81, 196.0, 261.63, 329.63, 392.0].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i < 2 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      gain.gain.setValueAtTime(0.001, now + i * 0.08);
      gain.gain.linearRampToValueAtTime(0.09, now + i * 0.08 + 0.35);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.8);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now + i * 0.08);
      osc.stop(now + 4.0);
    });
  }

  playFlare() {
    if (!this.ctx || this.isMuted) return;
    this.resume();
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(280, now);
    filter.frequency.exponentialRampToValueAtTime(1400, now + 0.25);
    filter.frequency.exponentialRampToValueAtTime(240, now + 0.9);
    filter.Q.setValueAtTime(1.8, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);
    noise.stop(now + 1.0);

    // Subtle crystalline shimmer chord
    this.playLanternChime(5);
    setTimeout(() => this.playLanternChime(7), 85);
  }

  playWispSparkle() {
    if (!this.ctx || this.isMuted) return;
    this.resume();
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const now = this.ctx.currentTime + i * 0.07;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.08, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 1.3);
    });
  }

  playFootstep(sceneIdx = 0) {
    if (!this.ctx || this.isMuted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    if (sceneIdx === 2 || sceneIdx === 3) {
      // Wooden pier / rope bridge hollow tap
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(220 + Math.random() * 60, now);
      filter.Q.setValueAtTime(2.6, now);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    } else if (sceneIdx === 5 || sceneIdx === 6) {
      // Crisp snow crunch
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1600 + Math.random() * 400, now);
      filter.Q.setValueAtTime(1.1, now);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    } else if (sceneIdx === 4) {
      // Stone shrine step
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(650 + Math.random() * 140, now);
      filter.Q.setValueAtTime(3.0, now);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
    } else {
      // Soft earth / pine needles
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420 + Math.random() * 120, now);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
    }

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);
    noise.stop(now + 0.16);
  }
}

export const proceduralAudio = new ProceduralAmbientSynth();
