/**
 * Procedural Web Audio synthesizer for Kano Run.
 * Zero external audio assets required.
 */
export class KanoAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private enabled = true;
  private masterVol = 0.72;
  private ambientVol = 0.45;
  private initialized = false;
  private hornCooldown = 0;

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx?.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? this.masterVol : 0;
      this.masterGain.connect(this.ctx.destination);

      // 2-stroke Adaidaita Sahu engine oscillator pair
      const engineFilter = this.ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 280;
      engineFilter.Q.value = 2.0;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.0;

      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 54;

      this.engineSubOsc = this.ctx.createOscillator();
      this.engineSubOsc.type = 'triangle';
      this.engineSubOsc.frequency.value = 27;

      this.engineOsc.connect(engineFilter);
      this.engineSubOsc.connect(engineFilter);
      engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);

      this.engineOsc.start();
      this.engineSubOsc.start();

      // Ambient city/market wind & street bed (filtered pink-ish noise loop)
      const bufferSize = this.ctx.sampleRate * 2;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        output[i] = (b0 + b1 + b2 + white * 0.02) * 0.55;
      }

      const noiseSrc = this.ctx.createBufferSource();
      noiseSrc.buffer = noiseBuffer;
      noiseSrc.loop = true;

      this.ambientFilter = this.ctx.createBiquadFilter();
      this.ambientFilter.type = 'bandpass';
      this.ambientFilter.frequency.value = 420;
      this.ambientFilter.Q.value = 0.6;

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0;

      noiseSrc.connect(this.ambientFilter);
      this.ambientFilter.connect(this.ambientGain);
      this.ambientGain.connect(this.masterGain);
      noiseSrc.start();

      this.initialized = true;
    } catch {
      // Audio unavailable
    }
  }

  public setConfig(enabled: boolean, volume: number, ambientVolume: number): void {
    this.enabled = enabled;
    this.masterVol = Math.max(0, Math.min(1, volume));
    this.ambientVol = Math.max(0, Math.min(1, ambientVolume));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.enabled ? this.masterVol : 0, this.ctx.currentTime, 0.06);
    }
  }

  public update(speedRatio: number, throttle: number, isPlaying: boolean, isNight: boolean, dt: number): void {
    if (this.hornCooldown > 0) this.hornCooldown -= dt;
    if (!this.initialized || !this.ctx || !this.engineOsc || !this.engineSubOsc || !this.engineGain || !this.ambientGain || !this.ambientFilter) {
      return;
    }
    const t = this.ctx.currentTime;
    if (!this.enabled || !isPlaying) {
      this.engineGain.gain.setTargetAtTime(0, t, 0.12);
      this.ambientGain.gain.setTargetAtTime(this.enabled ? 0.05 * this.ambientVol : 0, t, 0.25);
      return;
    }

    const baseFreq = 50 + speedRatio * 105 + Math.abs(throttle) * 24;
    this.engineOsc.frequency.setTargetAtTime(baseFreq, t, 0.05);
    this.engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, t, 0.05);
    const vol = 0.055 + speedRatio * 0.075 + Math.abs(throttle) * 0.035;
    this.engineGain.gain.setTargetAtTime(vol, t, 0.06);

    // Market/street murmur is warmer and louder by day, softer/higher hiss at night
    const targetAmbFreq = isNight ? 980 : 390 + speedRatio * 200;
    const targetAmbGain = (isNight ? 0.045 : 0.11) * this.ambientVol;
    this.ambientFilter.frequency.setTargetAtTime(targetAmbFreq, t, 0.5);
    this.ambientGain.gain.setTargetAtTime(targetAmbGain, t, 0.35);
  }

  public playHorn(): void {
    if (!this.enabled || !this.ctx || !this.masterGain || this.hornCooldown > 0) return;
    this.hornCooldown = 0.35;
    const t = this.ctx.currentTime;
    const playBeep = (start: number, dur: number) => {
      if (!this.ctx || !this.masterGain) return;
      const o1 = this.ctx.createOscillator();
      const o2 = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o1.type = 'sawtooth';
      o2.type = 'triangle';
      o1.frequency.setValueAtTime(420, start);
      o2.frequency.setValueAtTime(530, start);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1100;
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.14, start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, start + dur);
      o1.connect(filter);
      o2.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      o1.start(start);
      o2.start(start);
      o1.stop(start + dur + 0.02);
      o2.stop(start + dur + 0.02);
    };
    playBeep(t, 0.11);
    playBeep(t + 0.14, 0.16);
  }

  public playCollision(intensity = 0.7): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const clamped = Math.max(0.2, Math.min(1, intensity));
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(125, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.18);
    g.gain.setValueAtTime(0.24 * clamped, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.22);
  }

  public playPickup(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const notes = [523.25, 659.25, 783.99];
    const t = this.ctx.currentTime;
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + idx * 0.065);
      g.gain.setValueAtTime(0.001, t + idx * 0.065);
      g.gain.linearRampToValueAtTime(0.14, t + idx * 0.065 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.065 + 0.24);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t + idx * 0.065);
      osc.stop(t + idx * 0.065 + 0.26);
    });
  }

  public playCash(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const notes = [659.25, 880.0, 1046.5, 1318.5];
    const t = this.ctx.currentTime;
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + idx * 0.055);
      g.gain.setValueAtTime(0.001, t + idx * 0.055);
      g.gain.linearRampToValueAtTime(0.16, t + idx * 0.055 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.055 + 0.34);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t + idx * 0.055);
      osc.stop(t + idx * 0.055 + 0.36);
    });
  }

  public dispose(): void {
    try {
      this.engineOsc?.stop();
      this.engineSubOsc?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.ctx = null;
    this.initialized = false;
  }
}
