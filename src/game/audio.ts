import { KANO_RADIO_STATIONS } from './lifeData';

/**
 * Procedural Web Audio synthesizer for Kano Run:
 * - 2-stroke Adaidaita Sahu engine
 * - Proximity-reactive Hausa market chatter & street ambience
 * - Built-in 4-station Kano FM Radio tuner (zero CORS / zero buffering on mobile!)
 * - Optional safe Web Speech callouts when roadside passengers hail the driver
 */
export class KanoAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private marketGain: GainNode | null = null;
  private marketFilter: BiquadFilterNode | null = null;
  private radioGain: GainNode | null = null;
  private enabled = true;
  private masterVol = 0.72;
  private ambientVol = 0.45;
  private initialized = false;
  private hornCooldown = 0;

  // FM Radio state
  private radioEnabled = true;
  private radioStationIndex = 0;
  private radioTimer: number | null = null;
  private radioStep = 0;
  private marketChatterAccum = 0;
  private speechCooldown = 0;

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx?.state === 'suspended') {
        void this.ctx.resume();
      }
      this.startRadioLoop();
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

      // Street wind bed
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

      // Layered Hausa market chatter bed (modulated formant-band filtered noise)
      const marketSrc = this.ctx.createBufferSource();
      marketSrc.buffer = noiseBuffer;
      marketSrc.loop = true;
      this.marketFilter = this.ctx.createBiquadFilter();
      this.marketFilter.type = 'bandpass';
      this.marketFilter.frequency.value = 780;
      this.marketFilter.Q.value = 1.4;
      this.marketGain = this.ctx.createGain();
      this.marketGain.gain.value = 0;
      marketSrc.connect(this.marketFilter);
      this.marketFilter.connect(this.marketGain);
      this.marketGain.connect(this.masterGain);
      marketSrc.start();

      // FM Radio Bus
      this.radioGain = this.ctx.createGain();
      this.radioGain.gain.value = this.enabled && this.radioEnabled ? 0.22 * this.ambientVol : 0;
      this.radioGain.connect(this.masterGain);

      this.initialized = true;
      this.startRadioLoop();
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
    if (this.radioGain && this.ctx) {
      this.radioGain.gain.setTargetAtTime(
        this.enabled && this.radioEnabled ? 0.24 * Math.max(0.35, this.ambientVol) : 0,
        this.ctx.currentTime,
        0.08,
      );
    }
  }

  public getRadioState() {
    const st = KANO_RADIO_STATIONS[this.radioStationIndex] || KANO_RADIO_STATIONS[0];
    return { enabled: this.radioEnabled, stationIndex: this.radioStationIndex, station: st };
  }

  public toggleRadio(): void {
    this.radioEnabled = !this.radioEnabled;
    if (this.radioEnabled) this.playStaticBurst();
    if (this.radioGain && this.ctx) {
      this.radioGain.gain.setTargetAtTime(
        this.enabled && this.radioEnabled ? 0.24 * Math.max(0.35, this.ambientVol) : 0,
        this.ctx.currentTime,
        0.08,
      );
    }
  }

  public nextRadioStation(): void {
    this.radioEnabled = true;
    this.radioStationIndex = (this.radioStationIndex + 1) % KANO_RADIO_STATIONS.length;
    this.radioStep = 0;
    this.playStaticBurst();
    this.startRadioLoop();
  }

  private playStaticBurst(): void {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    const len = Math.floor(this.ctx.sampleRate * 0.14);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * (1 - i / len) * 0.3;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1800;
    const g = this.ctx.createGain();
    g.gain.value = 0.22;
    src.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    src.start();
  }

  private startRadioLoop(): void {
    if (this.radioTimer !== null) {
      window.clearInterval(this.radioTimer);
      this.radioTimer = null;
    }
    const station = KANO_RADIO_STATIONS[this.radioStationIndex] || KANO_RADIO_STATIONS[0];
    const stepMs = Math.round((60 / station.tempoBpm / 2) * 1000);
    const pentatonic = [1, 1.125, 1.25, 1.5, 1.667, 2];

    this.radioTimer = window.setInterval(() => {
      if (!this.ctx || !this.radioGain || !this.enabled || !this.radioEnabled || this.ctx.state !== 'running') {
        return;
      }
      const t = this.ctx.currentTime;
      const step = this.radioStep++ % 8;

      // Warm kalangu / Arewa talking-drum pulse on beats 0, 3, 4, 6
      if (step === 0 || step === 3 || step === 4 || step === 6) {
        const kick = this.ctx.createOscillator();
        const kg = this.ctx.createGain();
        kick.type = 'triangle';
        const pitch = step === 3 ? station.bassNote * 1.18 : step === 6 ? station.bassNote * 1.32 : station.bassNote;
        kick.frequency.setValueAtTime(pitch * 1.35, t);
        kick.frequency.exponentialRampToValueAtTime(pitch * 0.65, t + 0.14);
        kg.gain.setValueAtTime(0.001, t);
        kg.gain.linearRampToValueAtTime(0.28, t + 0.01);
        kg.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        kick.connect(kg);
        kg.connect(this.radioGain);
        kick.start(t);
        kick.stop(t + 0.2);
      }

      // Bright highlife / Sahel plucked melody accent
      if (step % 2 === 1 || (step === 0 && this.radioStep % 16 < 8)) {
        const note = this.ctx.createOscillator();
        const ng = this.ctx.createGain();
        note.type = station.id === 'dala' ? 'square' : 'sine';
        const deg = pentatonic[(step + this.radioStationIndex * 2) % pentatonic.length];
        note.frequency.setValueAtTime(station.bassNote * 2 * deg, t);
        ng.gain.setValueAtTime(0.001, t);
        ng.gain.linearRampToValueAtTime(station.id === 'dala' ? 0.05 : 0.085, t + 0.01);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        note.connect(ng);
        ng.connect(this.radioGain);
        note.start(t);
        note.stop(t + 0.24);
      }
    }, stepMs);
  }

  public update(
    speedRatio: number,
    throttle: number,
    isPlaying: boolean,
    isNight: boolean,
    dt: number,
    nearMarket = false,
  ): void {
    if (this.hornCooldown > 0) this.hornCooldown -= dt;
    if (this.speechCooldown > 0) this.speechCooldown -= dt;
    if (!this.initialized || !this.ctx || !this.engineOsc || !this.engineSubOsc || !this.engineGain || !this.ambientGain || !this.ambientFilter) {
      return;
    }
    const t = this.ctx.currentTime;
    if (!this.enabled || !isPlaying) {
      this.engineGain.gain.setTargetAtTime(0, t, 0.12);
      this.ambientGain.gain.setTargetAtTime(this.enabled ? 0.04 * this.ambientVol : 0, t, 0.25);
      this.marketGain?.gain.setTargetAtTime(0, t, 0.25);
      return;
    }

    const baseFreq = 50 + speedRatio * 105 + Math.abs(throttle) * 24;
    this.engineOsc.frequency.setTargetAtTime(baseFreq, t, 0.05);
    this.engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, t, 0.05);
    const vol = 0.05 + speedRatio * 0.07 + Math.abs(throttle) * 0.03;
    this.engineGain.gain.setTargetAtTime(vol, t, 0.06);

    const targetAmbFreq = isNight ? 980 : 390 + speedRatio * 200;
    const targetAmbGain = (isNight ? 0.04 : 0.09) * this.ambientVol;
    this.ambientFilter.frequency.setTargetAtTime(targetAmbFreq, t, 0.5);
    this.ambientGain.gain.setTargetAtTime(targetAmbGain, t, 0.35);

    // Dynamic Hausa market chatter bed (modulated vocal-band murmur near Kurmi / Sabon Gari)
    if (this.marketGain && this.marketFilter) {
      this.marketChatterAccum += dt;
      const chatterWave = 0.65 + 0.35 * Math.sin(this.marketChatterAccum * 3.8) * Math.sin(this.marketChatterAccum * 1.9);
      const marketVol = nearMarket && !isNight ? 0.18 * this.ambientVol * chatterWave : nearMarket ? 0.06 * this.ambientVol : 0;
      this.marketFilter.frequency.setTargetAtTime(620 + Math.sin(this.marketChatterAccum * 2.4) * 260, t, 0.18);
      this.marketGain.gain.setTargetAtTime(marketVol, t, 0.28);
    }
  }

  /**
   * Plays a crisp hail chime and optionally voices the roadside passenger holler safely.
   */
  public speakCallout(text: string): void {
    if (!this.enabled) return;
    this.playPickup();
    if (this.speechCooldown > 0) return;
    this.speechCooldown = 7.5;
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.rate = 1.08;
        utter.pitch = 1.05;
        utter.volume = Math.min(0.65, this.masterVol * 0.75);
        window.speechSynthesis.speak(utter);
      }
    } catch {
      // Safe no-op on older Android WebViews without TTS
    }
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
      g.gain.linearRampToValueAtTime(0.12, t + idx * 0.065 + 0.015);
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
      if (this.radioTimer !== null) window.clearInterval(this.radioTimer);
      this.engineOsc?.stop();
      this.engineSubOsc?.stop();
      window.speechSynthesis?.cancel();
      void this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.ctx = null;
    this.initialized = false;
  }
}
