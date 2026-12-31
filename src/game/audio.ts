import { getHornPack } from './fleet';
import { radioManager } from './radioManager';

const ENGINE_AUDIO_URL = '/assets/models/audio/engine.mp3';
const HORN_AUDIO_URL = '/assets/models/audio/horn.mp3';
const WHISTLE_AUDIO_URL = '/assets/models/audio/whistle.mp3';

/**
 * Kano Run real audio engine backed by compressed recordings in /assets/models/audio/:
 * - Delegates all radio playback to the persistent singleton `radioManager` (survives React
 *   StrictMode / engine restarts and advances strictly on native `ended` events — zero polling).
 * - Real 2-stroke Adaidaita Sahu engine loop modulated by speed & throttle.
 * - Instant pre-decoded real Keke horn recording (Web Audio buffer + HTMLAudio fallback).
 * - Authentic Keke Napep reverse warning beep.
 * - Real KAROTA enforcement whistle SFX.
 */
export class KanoAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private noiseBufferRef: AudioBuffer | null = null;
  private thunderCooldown = 0;
  private marketGain: GainNode | null = null;
  private marketFilter: BiquadFilterNode | null = null;
  private enabled = true;
  private masterVol = 0.72;
  private ambientVol = 0.45;
  private initialized = false;
  private hornCooldown = 0;
  private whistleCooldown = 0;
  private reverseBeepCooldown = 0;
  private enginePlayRetryCooldown = 0;
  private marketChatterAccum = 0;

  // Real SFX audio elements + instant decoded horn buffer
  private engineEl: HTMLAudioElement | null = null;
  private engineFailed = false;
  private hornEl: HTMLAudioElement | null = null;
  private hornBuffer: AudioBuffer | null = null;
  private hornLoading = false;
  private whistleEl: HTMLAudioElement | null = null;

  constructor() {
    radioManager.setStaticBurstHook(() => this.playStaticBurst());
  }

  private getRadioVolume(): number {
    if (!this.enabled) return 0;
    return Math.max(0, Math.min(1, this.masterVol * Math.max(0.55, this.ambientVol)));
  }

  private loadHornBuffer(): void {
    if (!this.ctx || this.hornBuffer || this.hornLoading || typeof fetch === 'undefined') return;
    this.hornLoading = true;
    void fetch(HORN_AUDIO_URL)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((buf) => (buf && this.ctx ? this.ctx.decodeAudioData(buf) : null))
      .then((decoded) => {
        if (decoded) this.hornBuffer = decoded;
      })
      .catch(() => {
        // Fallback to HTMLAudioElement cleanly
      })
      .finally(() => {
        this.hornLoading = false;
      });
  }

  private ensureSfxEls(): void {
    if (typeof Audio === 'undefined') return;
    if (!this.engineEl) {
      const el = new Audio();
      el.src = ENGINE_AUDIO_URL;
      el.loop = true;
      el.preload = 'metadata';
      el.volume = 0;
      el.addEventListener('error', () => {
        this.engineFailed = true;
      });
      this.engineEl = el;
    }
    if (!this.hornEl) {
      const h = new Audio();
      h.src = HORN_AUDIO_URL;
      h.preload = 'auto';
      h.load();
      this.hornEl = h;
    }
    if (!this.whistleEl) {
      const w = new Audio();
      w.src = WHISTLE_AUDIO_URL;
      w.preload = 'none';
      this.whistleEl = w;
    }
  }

  public loadUserAudioFiles(files: FileList | File[]): number {
    return radioManager.loadUserAudioFiles(files);
  }

  public unlock(): void {
    this.ensureSfxEls();
    radioManager.setMasterVolume(this.enabled, this.getRadioVolume());
    radioManager.unlock();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.getVoices();
      } catch {
        // Ignore browsers that restrict voice lookup
      }
    }

    if (this.initialized) {
      if (this.ctx?.state === 'suspended') {
        void this.ctx.resume();
      }
      this.loadHornBuffer();
      return;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.enabled ? this.masterVol : 0;
        this.masterGain.connect(this.ctx.destination);

        this.loadHornBuffer();

        // Subtle Web Audio fallback oscillators if real engine.mp3 cannot play
        const engineFilter = this.ctx.createBiquadFilter();
        engineFilter.type = 'lowpass';
        engineFilter.frequency.value = 260;
        engineFilter.Q.value = 1.8;

        this.engineGain = this.ctx.createGain();
        this.engineGain.gain.value = 0;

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
          output[i] = (b0 + b1 + b2 + white * 0.02) * 0.45;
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

        // Market murmur near Kurmi / Sabon Gari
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

        // Save pink-noise buffer for procedural rain & thunder synthesis
        this.noiseBufferRef = noiseBuffer;

        // Tropical rain patter bed
        const rainSrc = this.ctx.createBufferSource();
        rainSrc.buffer = noiseBuffer;
        rainSrc.loop = true;
        this.rainFilter = this.ctx.createBiquadFilter();
        this.rainFilter.type = 'highpass';
        this.rainFilter.frequency.value = 1150;
        this.rainFilter.Q.value = 0.5;
        this.rainGain = this.ctx.createGain();
        this.rainGain.gain.value = 0;
        rainSrc.connect(this.rainFilter);
        this.rainFilter.connect(this.rainGain);
        this.rainGain.connect(this.masterGain);
        rainSrc.start();

        // Dry Harmattan wind gusts
        const windSrc = this.ctx.createBufferSource();
        windSrc.buffer = noiseBuffer;
        windSrc.loop = true;
        this.windFilter = this.ctx.createBiquadFilter();
        this.windFilter.type = 'bandpass';
        this.windFilter.frequency.value = 340;
        this.windFilter.Q.value = 1.9;
        this.windGain = this.ctx.createGain();
        this.windGain.gain.value = 0;
        windSrc.connect(this.windFilter);
        this.windFilter.connect(this.windGain);
        this.windGain.connect(this.masterGain);
        windSrc.start();
      }
      this.initialized = true;
    } catch {
      this.initialized = true;
    }
  }

  public setConfig(enabled: boolean, volume: number, ambientVolume: number): void {
    this.enabled = enabled;
    this.masterVol = Math.max(0, Math.min(1, volume));
    this.ambientVol = Math.max(0, Math.min(1, ambientVolume));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.enabled ? this.masterVol : 0,
        this.ctx.currentTime,
        0.06,
      );
    }
    radioManager.setMasterVolume(this.enabled, this.getRadioVolume());
    if (this.engineEl && !this.enabled) {
      this.engineEl.volume = 0;
      this.engineEl.pause();
    }
  }

  public getRadioState() {
    return radioManager.getState();
  }

  public isUnlocked(): boolean {
    return Boolean(this.initialized && (!this.ctx || this.ctx.state === 'running'));
  }

  public toggleRadio(): void {
    radioManager.toggle();
  }

  public toggleRadioAutoAdvance(): void {
    radioManager.toggleAutoAdvance();
  }

  public prevRadioStation(): void {
    radioManager.prevStation();
  }

  public selectRadioStation(index: number): void {
    radioManager.selectStation(index);
  }

  public nextRadioStation(): void {
    radioManager.nextStation();
  }

  private playStaticBurst(): void {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    try {
      const len = Math.floor(this.ctx.sampleRate * 0.11);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = (Math.random() * 2 - 1) * (1 - i / len) * 0.25;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 1800;
      const g = this.ctx.createGain();
      g.gain.value = 0.2;
      src.connect(f);
      f.connect(g);
      g.connect(this.masterGain);
      src.start();
    } catch {
      // Ignore Web Audio transient errors
    }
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
    if (this.whistleCooldown > 0) this.whistleCooldown -= dt;
    if (this.reverseBeepCooldown > 0) this.reverseBeepCooldown -= dt;
    if (this.enginePlayRetryCooldown > 0) this.enginePlayRetryCooldown -= dt;

    // NOTE: Zero radio polling here — RadioManager advances strictly via native `ended` event!

    // Real compressed Keke engine recording (smoothed pitch/volume prevent crackle on mobile)
    if (this.engineEl && !this.engineFailed) {
      if (this.enabled && isPlaying && this.initialized) {
        const targetVol = Math.max(
          0,
          Math.min(0.42, this.masterVol * (0.12 + speedRatio * 0.22 + Math.abs(throttle) * 0.08)),
        );
        const targetRate = Math.max(
          0.75,
          Math.min(1.65, 0.8 + speedRatio * 0.72 + Math.abs(throttle) * 0.12),
        );
        const smooth = Math.min(1, dt * 10);
        this.engineEl.volume = this.engineEl.volume + (targetVol - this.engineEl.volume) * smooth;
        this.engineEl.playbackRate =
          this.engineEl.playbackRate + (targetRate - this.engineEl.playbackRate) * smooth;
        if (this.engineEl.paused && this.enginePlayRetryCooldown <= 0) {
          this.enginePlayRetryCooldown = 0.75;
          void this.engineEl.play().catch(() => {});
        }
      } else {
        this.engineEl.volume = 0;
        if (!this.engineEl.paused) this.engineEl.pause();
      }
    }

    if (
      !this.initialized ||
      !this.ctx ||
      !this.engineOsc ||
      !this.engineSubOsc ||
      !this.engineGain ||
      !this.ambientGain ||
      !this.ambientFilter
    ) {
      return;
    }

    const t = this.ctx.currentTime;
    if (!this.enabled || !isPlaying) {
      this.engineGain.gain.setTargetAtTime(0, t, 0.12);
      this.ambientGain.gain.setTargetAtTime(this.enabled ? 0.03 * this.ambientVol : 0, t, 0.25);
      this.marketGain?.gain.setTargetAtTime(0, t, 0.25);
      return;
    }

    const usingRealEngine = Boolean(this.engineEl && !this.engineFailed && !this.engineEl.paused);
    const baseFreq = 50 + speedRatio * 105 + Math.abs(throttle) * 24;
    this.engineOsc.frequency.setTargetAtTime(baseFreq, t, 0.05);
    this.engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, t, 0.05);
    const vol = usingRealEngine ? 0 : 0.045 + speedRatio * 0.065 + Math.abs(throttle) * 0.025;
    this.engineGain.gain.setTargetAtTime(vol, t, 0.06);

    const targetAmbFreq = isNight ? 980 : 390 + speedRatio * 200;
    const targetAmbGain = (isNight ? 0.03 : 0.065) * this.ambientVol;
    this.ambientFilter.frequency.setTargetAtTime(targetAmbFreq, t, 0.5);
    this.ambientGain.gain.setTargetAtTime(targetAmbGain, t, 0.35);

    if (this.marketGain && this.marketFilter) {
      this.marketChatterAccum += dt;
      const chatterWave =
        0.65 +
        0.35 *
          Math.sin(this.marketChatterAccum * 3.8) *
          Math.sin(this.marketChatterAccum * 1.9);
      const marketVol =
        nearMarket && !isNight
          ? 0.14 * this.ambientVol * chatterWave
          : nearMarket
            ? 0.05 * this.ambientVol
            : 0;
      this.marketFilter.frequency.setTargetAtTime(
        620 + Math.sin(this.marketChatterAccum * 2.4) * 260,
        t,
        0.18,
      );
      this.marketGain.gain.setTargetAtTime(marketVol, t, 0.28);
    }
  }

  public updateWeatherAudio(rain: number, dust: number, storm: number, dt: number, elapsed: number): void {
    if (this.thunderCooldown > 0) this.thunderCooldown = Math.max(0, this.thunderCooldown - dt);
    if (!this.initialized || !this.ctx || !this.rainGain || !this.rainFilter || !this.windGain || !this.windFilter) {
      return;
    }
    const t = this.ctx.currentTime;
    if (!this.enabled) {
      this.rainGain.gain.setTargetAtTime(0, t, 0.2);
      this.windGain.gain.setTargetAtTime(0, t, 0.2);
      return;
    }
    const rainTarget = Math.min(1, rain) * (0.14 + storm * 0.08) * this.ambientVol;
    this.rainFilter.frequency.setTargetAtTime(980 + storm * 320, t, 0.25);
    this.rainGain.gain.setTargetAtTime(rainTarget, t, 0.35);

    const gustMod = 0.72 + 0.28 * Math.sin(elapsed * 0.75);
    const windAmt = Math.min(1, dust * 0.95 + storm * 0.85);
    const windTarget = windAmt * 0.12 * gustMod * this.ambientVol;
    this.windFilter.frequency.setTargetAtTime(260 + gustMod * 240 + storm * 90, t, 0.25);
    this.windGain.gain.setTargetAtTime(windTarget, t, 0.3);
  }

  public playThunder(intensity = 0.85): void {
    if (!this.enabled || !this.ctx || !this.masterGain || !this.noiseBufferRef || this.thunderCooldown > 0) return;
    this.thunderCooldown = 2.6;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBufferRef;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(190, t);
    filter.frequency.exponentialRampToValueAtTime(52, t + 2.4);

    const g = this.ctx.createGain();
    const peak = Math.min(0.45, 0.34 * intensity * Math.max(0.4, this.ambientVol));
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.12);
    g.gain.exponentialRampToValueAtTime(peak * 0.45, t + 0.55);
    g.gain.exponentialRampToValueAtTime(0.001, t + 2.8);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(t);
    src.stop(t + 2.85);
  }

  public playReverseBeep(): void {
    if (!this.enabled || !this.ctx || !this.masterGain || this.reverseBeepCooldown > 0) return;
    this.reverseBeepCooldown = 0.68;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1020, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.075, t + 0.015);
    g.gain.setValueAtTime(0.075, t + 0.22);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.27);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.29);
  }

  public playHorn(): void {
    if (!this.enabled || this.hornCooldown > 0) return;
    this.hornCooldown = 0.24;
    const pack = getHornPack();

    if (pack !== 'CLASSIC') {
      if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
      this.playSynthHorn(pack);
      return;
    }

    if (this.ctx && this.masterGain && this.hornBuffer) {
      try {
        if (this.ctx.state === 'suspended') {
          void this.ctx.resume();
        }
        const src = this.ctx.createBufferSource();
        src.buffer = this.hornBuffer;
        src.playbackRate.value = 0.985 + Math.random() * 0.03;
        const g = this.ctx.createGain();
        g.gain.value = 1.15;
        src.connect(g);
        g.connect(this.masterGain);
        src.start(0);
        return;
      } catch {
        // Fall through to HTMLAudioElement
      }
    }

    this.ensureSfxEls();
    if (this.hornEl) {
      try {
        this.hornEl.currentTime = 0;
        this.hornEl.volume = Math.max(0, Math.min(1, this.masterVol));
        void this.hornEl.play().catch(() => this.playSynthHorn('CLASSIC'));
        return;
      } catch {
        // Fall through to synth fallback
      }
    }
    this.playSynthHorn('CLASSIC');
  }

  public playWhistle(): void {
    if (!this.enabled || this.whistleCooldown > 0) return;
    this.whistleCooldown = 1.4;
    this.ensureSfxEls();
    if (this.whistleEl) {
      try {
        this.whistleEl.currentTime = 0;
        this.whistleEl.volume = Math.max(0, Math.min(1, this.masterVol * 0.78));
        void this.whistleEl.play().catch(() => {});
      } catch {
        // Ignore playback errors
      }
    }
  }

  private playStreetCallChime(isDropoff = false): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const freqs = isDropoff ? [784, 587] : [523, 698];
    freqs.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const st = t + idx * 0.11;
      osc.frequency.setValueAtTime(freq, st);
      gain.gain.setValueAtTime(0.001, st);
      gain.gain.linearRampToValueAtTime(0.09, st + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.001, st + 0.22);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(st);
      osc.stop(st + 0.24);
    });
  }

  public speakDestination(destinationName: string, isDropoff = false): void {
    if (!this.enabled) return;
    const clean = destinationName.trim();
    if (!clean) return;
    this.playStreetCallChime(isDropoff);
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const synth = window.speechSynthesis;
      if (synth.speaking || synth.pending) synth.cancel();
      const callouts = isDropoff
        ? [`Akwai! ${clean}!`, `Oya stop here, ${clean}!`, `Yauwa, mun iso ${clean}!`]
        : [`Mai Keke! ${clean}!`, `Abeg go ${clean}!`, `Gaskiya, ${clean} zani!`, `Oya ${clean} sharp-sharp!`];
      const text = callouts[Math.floor(Math.random() * callouts.length)];
      const u = new SpeechSynthesisUtterance(text);
      const voices = synth.getVoices?.() || [];
      const enVoice =
        voices.find((v) => /^en-(NG|GH|ZA|GB|US)/i.test(v.lang)) ||
        voices.find((v) => /^en/i.test(v.lang));
      if (enVoice) u.voice = enVoice;
      u.rate = isDropoff ? 1.04 : 0.96;
      u.pitch = isDropoff ? 1.08 : 1.02;
      u.volume = Math.max(0.25, Math.min(0.95, this.masterVol * 0.92));
      synth.speak(u);
    } catch {
      // Gracefully ignore browsers without speech synthesis
    }
  }

  public playPhoneRing(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    try {
      const t = this.ctx.currentTime;
      [0, 0.22, 0.72, 0.94].forEach((offset) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(offset % 0.72 < 0.1 ? 880 : 1108, t + offset);
        g.gain.setValueAtTime(0.001, t + offset);
        g.gain.linearRampToValueAtTime(0.11, t + offset + 0.015);
        g.gain.setValueAtTime(0.11, t + offset + 0.14);
        g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.19);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(t + offset);
        osc.stop(t + offset + 0.2);
      });
    } catch {
      // Ignore transient Web Audio errors
    }
  }

  private playSynthHorn(pack: 'CLASSIC' | 'AIRHORN' | 'MELODY' | 'VIP' = 'CLASSIC'): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const playTone = (
      start: number,
      dur: number,
      f1: number,
      f2: number,
      type: OscillatorType = 'sawtooth',
      vol = 0.14,
      filterHz = 1100,
    ) => {
      if (!this.ctx || !this.masterGain) return;
      const o1 = this.ctx.createOscillator();
      const o2 = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o1.type = type;
      o2.type = 'triangle';
      o1.frequency.setValueAtTime(f1, start);
      o2.frequency.setValueAtTime(f2, start);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterHz;
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(vol, start + 0.015);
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

    if (pack === 'AIRHORN') {
      playTone(t, 0.22, 235, 312, 'sawtooth', 0.2, 820);
      playTone(t + 0.26, 0.3, 235, 312, 'sawtooth', 0.22, 860);
    } else if (pack === 'MELODY') {
      playTone(t, 0.12, 523.25, 659.25, 'triangle', 0.16, 1500);
      playTone(t + 0.14, 0.12, 659.25, 783.99, 'triangle', 0.16, 1600);
      playTone(t + 0.28, 0.24, 783.99, 1046.5, 'triangle', 0.18, 1750);
    } else if (pack === 'VIP') {
      playTone(t, 0.08, 690, 880, 'square', 0.09, 1800);
      playTone(t + 0.1, 0.08, 880, 1108, 'square', 0.09, 1950);
    } else {
      playTone(t, 0.11, 420, 530);
      playTone(t + 0.14, 0.16, 420, 530);
    }
  }

  public playCollision(intensity = 0.7): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const clamped = Math.max(0.2, Math.min(1, intensity));

    // Layer 1: heavy low-end impact thud
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145 + clamped * 40, t);
    osc.frequency.exponentialRampToValueAtTime(28, t + 0.22);
    g.gain.setValueAtTime(0.32 * clamped, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.28);

    // Layer 2: crisp metallic scrape / crash noise burst
    if (this.noiseBufferRef) {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.noiseBufferRef;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(920 + clamped * 700, t);
      bp.frequency.exponentialRampToValueAtTime(280, t + 0.18);
      bp.Q.value = 1.1;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.26 * clamped, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      nSrc.connect(bp);
      bp.connect(ng);
      ng.connect(this.masterGain);
      nSrc.start(t);
      nSrc.stop(t + 0.22);
    }

    // Layer 3: bumper rattle on medium/heavy crash
    if (clamped > 0.5) {
      const rattle = this.ctx.createOscillator();
      const rg = this.ctx.createGain();
      rattle.type = 'sawtooth';
      rattle.frequency.setValueAtTime(210, t + 0.03);
      rattle.frequency.exponentialRampToValueAtTime(75, t + 0.14);
      rg.gain.setValueAtTime(0.09 * clamped, t + 0.03);
      rg.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      rattle.connect(rg);
      rg.connect(this.masterGain);
      rattle.start(t + 0.03);
      rattle.stop(t + 0.18);
    }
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
    // Detach static burst hook cleanly, but NEVER kill the persistent radioManager singleton!
    radioManager.setStaticBurstHook(null);
    try {
      if (this.engineEl) {
        this.engineEl.pause();
        this.engineEl.src = '';
        this.engineEl = null;
      }
      if (this.hornEl) {
        this.hornEl.pause();
        this.hornEl.src = '';
        this.hornEl = null;
      }
      if (this.whistleEl) {
        this.whistleEl.pause();
        this.whistleEl.src = '';
        this.whistleEl = null;
      }
      this.hornBuffer = null;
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

/**
 * Shared lightweight Hausa dialogue speech helper backed by browser SpeechSynthesis.
 * Respects autoplay restrictions (caller triggers only after user gesture),
 * cancels any active utterance to prevent overlapping dialogue, and uses
 * distinct pitch/rate profiles per Kano character role.
 */
export function isHausaVoiceSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopHausaSpeech(): void {
  if (!isHausaVoiceSupported()) return;
  try {
    const synth = window.speechSynthesis;
    if (synth.speaking || synth.pending) synth.cancel();
  } catch {
    // Ignore restricted speech synthesis states
  }
}

export function speakHausaLine(
  text: string,
  options: { pitch?: number; rate?: number; volume?: number; onEnd?: () => void } = {},
): boolean {
  if (!isHausaVoiceSupported()) return false;
  const clean = text.trim();
  if (!clean) return false;
  try {
    const synth = window.speechSynthesis;
    if (synth.speaking || synth.pending) synth.cancel();
    const u = new SpeechSynthesisUtterance(clean);
    const voices = synth.getVoices?.() || [];
    const bestVoice =
      voices.find((v) => /^ha(-|$)/i.test(v.lang)) ||
      voices.find((v) => /^en-(NG|GH|ZA|KE)/i.test(v.lang)) ||
      voices.find((v) => /^en-(GB|US)/i.test(v.lang)) ||
      voices[0];
    if (bestVoice) u.voice = bestVoice;
    u.lang = bestVoice?.lang || 'ha-NG';
    u.pitch = options.pitch ?? 1.0;
    u.rate = options.rate ?? 0.98;
    u.volume = Math.max(0.0, Math.min(1.0, options.volume ?? 0.9));
    if (options.onEnd) {
      u.onend = options.onEnd;
      u.onerror = options.onEnd;
    }
    synth.speak(u);
    return true;
  } catch {
    return false;
  }
}
