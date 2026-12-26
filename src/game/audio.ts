import { WeaponId } from './weapons';

/**
 * Procedural Web Audio synthesizer with separate Master, SFX, and Music gain buses.
 * Includes distinct synthesized sound profiles for all 8 weapons.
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

      const sampleRate = this.ctx.sampleRate;
      const len = Math.floor(sampleRate * 0.6);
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

  /** Synthesizes distinct gunfire audio for each of the 8 weapons. */
  public playWeaponShot(weaponId: WeaponId): void {
    const r = this.readySfx();
    if (!r || !this.noiseBuffer) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    const p = 0.94 + Math.random() * 0.12;

    const noiseBurst = (
      freqStart: number,
      freqEnd: number,
      q: number,
      gainVal: number,
      dur: number,
      filterType: BiquadFilterType = 'bandpass',
      delay = 0,
    ) => {
      const t = now + delay;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer!;
      const f = ctx.createBiquadFilter();
      f.type = filterType;
      f.frequency.setValueAtTime(freqStart * p, t);
      f.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t + dur);
      f.Q.value = q;
      const g = ctx.createGain();
      g.gain.setValueAtTime(gainVal, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(f).connect(g).connect(out);
      src.start(t);
      src.stop(t + dur + 0.02);
    };

    const punchOsc = (
      type: OscillatorType,
      freqStart: number,
      freqEnd: number,
      gainVal: number,
      dur: number,
      delay = 0,
    ) => {
      const t = now + delay;
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart * p, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, freqEnd), t + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(gainVal, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    };

    switch (weaponId) {
      case 'ak':
        // Deep heavy bark + sharp metallic crack
        noiseBurst(1150, 260, 0.75, 0.34, 0.16);
        punchOsc('sawtooth', 165, 42, 0.22, 0.11);
        punchOsc('triangle', 280, 68, 0.16, 0.07);
        break;
      case 'm4':
        // Tight crisp tactical pop
        noiseBurst(1750, 420, 1.0, 0.26, 0.11);
        punchOsc('triangle', 220, 60, 0.2, 0.075);
        break;
      case 'sniper':
        // Massive cannon boom + echo tail + bolt action cycle click
        noiseBurst(860, 140, 0.55, 0.44, 0.36, 'lowpass');
        noiseBurst(2200, 380, 1.2, 0.24, 0.24);
        punchOsc('sawtooth', 130, 28, 0.34, 0.26);
        // Delayed bolt pull & push clicks
        punchOsc('square', 760, 440, 0.06, 0.045, 0.42);
        punchOsc('square', 520, 920, 0.065, 0.045, 0.58);
        break;
      case 'pistol_std':
        // Clean balanced 9mm snap
        noiseBurst(1900, 520, 1.1, 0.21, 0.085);
        punchOsc('triangle', 240, 72, 0.16, 0.06);
        break;
      case 'pistol_heavy':
        // Heavy Magnum boom + ringing slap
        noiseBurst(1080, 210, 0.68, 0.36, 0.2);
        punchOsc('sawtooth', 150, 36, 0.28, 0.15);
        punchOsc('sine', 420, 110, 0.14, 0.09);
        break;
      case 'pistol_auto':
        // Fast light crack
        noiseBurst(2200, 640, 1.35, 0.17, 0.06);
        punchOsc('triangle', 310, 95, 0.12, 0.042);
        break;
      case 'smg':
        // Compact rapid suppressed-ish chug
        noiseBurst(1550, 480, 1.25, 0.18, 0.068);
        punchOsc('triangle', 260, 88, 0.13, 0.045);
        break;
      case 'shotgun':
        // Wide booming scatter blast + delayed pump rack
        noiseBurst(920, 160, 0.45, 0.42, 0.28, 'lowpass');
        noiseBurst(1400, 260, 0.7, 0.26, 0.19);
        punchOsc('sawtooth', 120, 30, 0.3, 0.19);
        // Delayed pump rack
        noiseBurst(1200, 520, 1.8, 0.09, 0.06, 'bandpass', 0.28);
        noiseBurst(1600, 740, 2.0, 0.1, 0.06, 'bandpass', 0.39);
        break;
    }
  }

  public playPlayerShot(): void {
    this.playWeaponShot('m4');
  }

  public playShellLoad(): void {
    const r = this.readySfx();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(580, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.045);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playWeaponSwap(): void {
    const r = this.readySfx();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    [320, 480].forEach((f, i) => {
      const t = now + i * 0.04;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.075, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + 0.05);
    });
  }

  public playZoomToggle(level: number): void {
    const r = this.readySfx();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    const base = level === 0 ? 440 : level === 1 ? 680 : 920;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.18, now + 0.04);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.055);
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

  public playRouletteTick(pitchMult = 1): void {
    const r = this.readySfx();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(680 * pitchMult, now);
    osc.frequency.exponentialRampToValueAtTime(340 * pitchMult, now + 0.028);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.085, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.038);
  }

  public playCrateReveal(rarity: 'common' | 'rare' | 'epic' | 'legendary'): void {
    const r = this.readySfx();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    const seq =
      rarity === 'legendary'
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
        : rarity === 'epic'
          ? [440, 554.37, 659.25, 880]
          : rarity === 'rare'
            ? [493.88, 659.25, 783.99]
            : [440, 523.25];

    seq.forEach((f, idx) => {
      const t = now + idx * 0.07;
      const osc = ctx.createOscillator();
      osc.type = rarity === 'legendary' ? 'sawtooth' : 'triangle';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = rarity === 'legendary' ? 2400 : 1800;
      osc.frequency.setValueAtTime(f, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(rarity === 'legendary' ? 0.14 : 0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + (rarity === 'legendary' ? 0.45 : 0.28));
      osc.connect(filter).connect(g).connect(out);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  public playCoinEarn(): void {
    const r = this.readySfx();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    [987.77, 1318.5].forEach((f, i) => {
      const t = now + i * 0.045;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.075, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + 0.12);
    });
  }

  public playUiError(): void {
    const r = this.readySfx();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.1);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.07, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.12);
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
