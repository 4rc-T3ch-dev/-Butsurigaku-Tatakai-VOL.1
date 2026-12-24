/**
 * Procedural Web Audio synthesizer for playful anime arcade physics effects.
 * Zero external audio assets required.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private driftNoise: AudioBufferSourceNode | null = null;
  private driftGain: GainNode | null = null;
  private driftFilter: BiquadFilterNode | null = null;
  private initialized = false;

  public unlock() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.initialized = true;

      // Subtle hover-craft engine hum
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'triangle';
      this.engineOsc.frequency.value = 72;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.0;
      const engineLP = this.ctx.createBiquadFilter();
      engineLP.type = 'lowpass';
      engineLP.frequency.value = 260;
      this.engineOsc.connect(engineLP);
      engineLP.connect(this.engineGain);
      this.engineGain.connect(this.ctx.destination);
      this.engineOsc.start();

      // Drift tire/plasma whoosh noise loop
      const bufferSize = this.ctx.sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.driftNoise = this.ctx.createBufferSource();
      this.driftNoise.buffer = buffer;
      this.driftNoise.loop = true;

      this.driftFilter = this.ctx.createBiquadFilter();
      this.driftFilter.type = 'bandpass';
      this.driftFilter.frequency.value = 950;
      this.driftFilter.Q.value = 2.4;

      this.driftGain = this.ctx.createGain();
      this.driftGain.gain.value = 0.0;

      this.driftNoise.connect(this.driftFilter);
      this.driftFilter.connect(this.driftGain);
      this.driftGain.connect(this.ctx.destination);
      this.driftNoise.start();
    } catch {
      // Gracefully ignore audio errors in restricted contexts
    }
  }

  public setMuted(m: boolean) {
    this.muted = m;
    if (this.muted && this.engineGain && this.driftGain && this.ctx) {
      this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
      this.driftGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public updateContinuous(speedRatio: number, isDrifting: boolean, active: boolean) {
    if (!this.ctx || !this.engineOsc || !this.engineGain || !this.driftGain || !this.driftFilter) return;
    const now = this.ctx.currentTime;
    if (this.muted || !active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.driftGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }
    const clamped = Math.max(0, Math.min(1.5, speedRatio));
    this.engineOsc.frequency.setTargetAtTime(68 + clamped * 115, now, 0.08);
    this.engineGain.gain.setTargetAtTime(0.02 + clamped * 0.032, now, 0.08);

    const driftVol = isDrifting && clamped > 0.2 ? 0.036 * Math.min(1, clamped) : 0;
    this.driftGain.gain.setTargetAtTime(driftVol, now, 0.05);
    this.driftFilter.frequency.setTargetAtTime(800 + clamped * 950, now, 0.05);
  }

  public playInertiaLock() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Crisp metallic brass chime + punchy sub
    const osc1 = this.ctx.createOscillator();
    const g1 = this.ctx.createGain();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(220, now);
    osc1.frequency.exponentialRampToValueAtTime(75, now + 0.18);
    g1.gain.setValueAtTime(0.14, now);
    g1.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc1.connect(g1).connect(this.ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.21);

    const osc2 = this.ctx.createOscillator();
    const g2 = this.ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(660, now);
    osc2.frequency.exponentialRampToValueAtTime(440, now + 0.14);
    g2.gain.setValueAtTime(0.08, now);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc2.connect(g2).connect(this.ctx.destination);
    osc2.start(now);
    osc2.stop(now + 0.17);
  }

  public playLorentzBeam() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1280, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.22);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);

    const osc2 = this.ctx.createOscillator();
    const g2 = this.ctx.createGain();
    osc2.type = 'square';
    osc2.frequency.setValueAtTime(860, now);
    osc2.frequency.exponentialRampToValueAtTime(360, now + 0.12);
    g2.gain.setValueAtTime(0.045, now);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc2.connect(g2).connect(this.ctx.destination);
    osc2.start(now);
    osc2.stop(now + 0.14);
  }

  public playDash() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.16);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1400;
    osc.connect(filter).connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playTimeDilation() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [520, 390, 260].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.055);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.48, now + idx * 0.055 + 0.28);
      g.gain.setValueAtTime(0.09, now + idx * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.3);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.32);
    });
  }

  public playUltimate(isNewton: boolean) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const freqs = isNewton ? [164, 246, 329, 493] : [130, 196, 293, 440];
    freqs.forEach((f, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = isNewton ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.03);
      osc.frequency.exponentialRampToValueAtTime(isNewton ? f * 1.45 : f * 0.55, now + 0.58);
      g.gain.setValueAtTime(0.07, now + i * 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1800;
      osc.connect(lp).connect(g).connect(this.ctx.destination);
      osc.start(now + i * 0.03);
      osc.stop(now + 0.64);
    });
  }

  public playImpact(heavy = false) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const pitchJitter = 0.92 + Math.random() * 0.16;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = heavy ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime((heavy ? 185 : 260) * pitchJitter, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + (heavy ? 0.24 : 0.11));
    g.gain.setValueAtTime(heavy ? 0.18 : 0.1, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.26 : 0.12));
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + (heavy ? 0.27 : 0.13));
  }

  public playPickup(combo = 1) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const base = 520 + Math.min(5, combo) * 75;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.38, now + 0.11);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playComboTier(tier: number) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const f = 420 + tier * 95;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.setValueAtTime(f * 1.25, now + 0.06);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playTelegraph() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.24);
    g.gain.setValueAtTime(0.05, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playUpgrade() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.055);
      g.gain.setValueAtTime(0.09, now + idx * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.22);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.24);
    });
  }

  public playVictory() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.09);
      g.gain.setValueAtTime(0.11, now + idx * 0.09);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.42);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.45);
    });
  }

  public playDefeat() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [392, 349.23, 311.13, 261.63].forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now + idx * 0.12);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 900;
      g.gain.setValueAtTime(0.08, now + idx * 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.36);
      osc.connect(lp).connect(g).connect(this.ctx.destination);
      osc.start(now + idx * 0.12);
      osc.stop(now + idx * 0.12 + 0.38);
    });
  }

  public dispose() {
    try {
      this.engineOsc?.stop();
      this.driftNoise?.stop();
      this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
    this.initialized = false;
  }
}
