/**
 * Procedural Web Audio synthesizer with separate Master, SFX, and Music gain buses.
 * Zero external audio files — works offline and on mobile devices.
 */
export class SoundSystem {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicTimer = 0;
  private musicStep = 0;
  private musicActive = false;

  private masterVolume = 0.85;
  private sfxVolume = 0.9;
  private musicVolume = 0.32;
  private muted = false;

  public unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      this.syncGains();
      if (this.musicActive && !this.musicTimer) {
        this.startMusicLoop();
      }
      return;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();

      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.syncGains();

      // Pre-build 0.5s white noise buffer once for gunshots/footsteps/impacts
      const sampleRate = this.ctx.sampleRate;
      const len = Math.floor(sampleRate * 0.5);
      const buf = this.ctx.createBuffer(1, len, sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;

      if (this.musicActive) {
        this.startMusicLoop();
      }
    } catch {
      this.ctx = null;
    }
  }

  public setVolumes(opts: {
    master: number;
    sfx: number;
    music: number;
    muted: boolean;
  }): void {
    this.masterVolume = Math.max(0, Math.min(1, opts.master));
    this.sfxVolume = Math.max(0, Math.min(1, opts.sfx));
    this.musicVolume = Math.max(0, Math.min(1, opts.music));
    this.muted = opts.muted;
    this.syncGains();
  }

  public setMusicPlaying(active: boolean): void {
    this.musicActive = active;
    if (active) {
      if (this.ctx && !this.musicTimer) this.startMusicLoop();
    } else if (this.musicTimer) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = 0;
    }
  }

  private syncGains(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume, now, 0.03);
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume, now, 0.03);
    this.musicGain.gain.setTargetAtTime(this.musicVolume, now, 0.05);
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    this.syncGains();
    return this.muted;
  }

  private readySfx(): { ctx: AudioContext; out: AudioNode } | null {
    if (this.muted || !this.ctx || !this.sfxGain || this.ctx.state !== 'running') return null;
    return { ctx: this.ctx, out: this.sfxGain };
  }

  private startMusicLoop(): void {
    if (this.musicTimer || !this.ctx) return;
    // Subtle minimalist tactical synth bass pulse (low CPU, non-intrusive)
    const notes = [82.41, 82.41, 98.0, 73.42, 82.41, 82.41, 110.0, 92.5];
    const playPulse = () => {
      if (!this.musicActive || this.muted || this.musicVolume <= 0.01) return;
      if (!this.ctx || !this.musicGain || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const freq = notes[this.musicStep % notes.length];
      this.musicStep += 1;

      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(280, now);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.72);

      osc.connect(filter).connect(g).connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.75);
    };

    playPulse();
    this.musicTimer = window.setInterval(playPulse, 820);
  }

  public playPlayerShot(): void {
    const r = this.readySfx();
    if (!r || !this.noiseBuffer) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    const pitchVar = 0.94 + Math.random() * 0.12;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400 * pitchVar, now);
    filter.frequency.exponentialRampToValueAtTime(340, now + 0.11);
    filter.Q.value = 0.85;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    noise.connect(filter).connect(gain).connect(out);
    noise.start(now);
    noise.stop(now + 0.13);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190 * pitchVar, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.085);
    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.24, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(oscGain).connect(out);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  public playDryFire(): void {
    const r = this.readySfx();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.03);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public playHitMarker(headshot: boolean): void {
    const r = this.readySfx();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = headshot ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(headshot ? 1480 : 960, now);
    osc.frequency.exponentialRampToValueAtTime(
      headshot ? 2150 : 580,
      now + (headshot ? 0.075 : 0.045),
    );
    const g = ctx.createGain();
    g.gain.setValueAtTime(headshot ? 0.19 : 0.13, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (headshot ? 0.09 : 0.05));
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playBotEliminated(): void {
    const r = this.readySfx();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    [520, 740, 1020].forEach((freq, idx) => {
      const t = now + idx * 0.045;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + 0.12);
    });
  }

  public playReloadStart(): void {
    const r = this.readySfx();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.06);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  public playReloadFinish(): void {
    const r = this.readySfx();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    [410, 680].forEach((f, i) => {
      const t = now + i * 0.07;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + 0.08);
    });
  }

  public playBotTelegraph(highPitch = false): void {
    const r = this.readySfx();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(highPitch ? 820 : 480, now);
    osc.frequency.linearRampToValueAtTime(highPitch ? 1180 : 620, now + 0.14);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.035, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playBotShot(distance: number): void {
    const r = this.readySfx();
    if (!r || !this.noiseBuffer) return;
    const { ctx, out } = r;
    const atten = Math.max(0.15, 1 - distance / 36);
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(920, now);
    filter.Q.value = 1.1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.15 * atten, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    noise.connect(filter).connect(g).connect(out);
    noise.start(now);
    noise.stop(now + 0.1);
  }

  public playPlayerHurt(): void {
    const r = this.readySfx();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.14);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playJump(): void {
    const r = this.readySfx();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.08);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  public playLand(): void {
    const r = this.readySfx();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.07);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  public playFootstep(): void {
    const r = this.readySfx();
    if (!r || !this.noiseBuffer) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340 + Math.random() * 110;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.04, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    src.connect(filter).connect(g).connect(out);
    src.start(now);
    src.stop(now + 0.05);
  }

  public playVictory(): void {
    const r = this.readySfx();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const t = now + i * 0.09;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + 0.35);
    });
  }

  public playDefeat(): void {
    const r = this.readySfx();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    [320, 250, 185].forEach((f, i) => {
      const t = now + i * 0.14;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 720;
      osc.frequency.setValueAtTime(f, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.1, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      osc.connect(filter).connect(g).connect(out);
      osc.start(t);
      osc.stop(t + 0.32);
    });
  }

  public dispose(): void {
    if (this.musicTimer) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = 0;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.noiseBuffer = null;
  }
}
