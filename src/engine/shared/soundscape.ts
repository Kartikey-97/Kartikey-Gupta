/**
 * Optional, muted-by-default procedural Victorian tactile soundscape.
 * Pure Web Audio API synthesis — zero external MP3/WAV payloads.
 */

type SoundListener = (enabled: boolean) => void;

const STORAGE_KEY = 'portfolio_soundscape_enabled';

class VictorianSoundscape {
  private enabled = false;
  private ctx: AudioContext | null = null;
  private listeners = new Set<SoundListener>();

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        this.enabled = window.localStorage.getItem(STORAGE_KEY) === '1';
      } catch {
        this.enabled = false;
      }
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  subscribe(fn: SoundListener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  toggle(): boolean {
    this.enabled = !this.enabled;
    try {
      window.localStorage.setItem(STORAGE_KEY, this.enabled ? '1' : '0');
    } catch {
      // Ignore storage failures
    }
    if (this.enabled) {
      this.ensureContext();
      this.playBrassClick();
    }
    this.listeners.forEach((fn) => fn(this.enabled));
    return this.enabled;
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /** Subtle antique brass detent for navigation and button clicks */
  playBrassClick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.045);
    gain.gain.setValueAtTime(0.032, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  /** Soft filtered parchment rustle when unsealing dossiers or flipping cards */
  playParchment(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const dur = 0.14;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env * 0.25;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1850;
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.value = 0.085;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  }

  /** Low limestone resonance when inspecting a monolith rune */
  playStoneTap(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(98, now + 0.08);
    gain.gain.setValueAtTime(0.048, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  /** Distant muffled thunder for Tyrant sigil or mirror zap */
  playThunder(close = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const dur = close ? 0.95 : 0.65;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const env = Math.pow(1 - t, 1.8) * (0.7 + 0.3 * Math.sin(t * 28));
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = close ? 220 : 140;

    const gain = ctx.createGain();
    gain.gain.value = close ? 0.14 : 0.075;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  }

  /** Subtle silver-glass shimmer when the antique mirror responds */
  playMirrorChime(ominous = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = ominous ? [293.66, 311.13] : [587.33, 880];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.04);
      gain.gain.setValueAtTime(0.028, now + idx * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55 + idx * 0.06);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.04);
      osc.stop(now + 0.65);
    });
  }
}

export const soundscape = new VictorianSoundscape();
