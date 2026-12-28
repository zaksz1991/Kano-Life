import { KANO_RADIO_STATIONS } from './lifeData';

const ENGINE_AUDIO_URL = '/assets/models/audio/engine.mp3';
const HORN_AUDIO_URL = '/assets/models/audio/horn.mp3';
const WHISTLE_AUDIO_URL = '/assets/models/audio/whistle.mp3';

/**
 * Kano Run real audio engine backed by compressed recordings in /assets/models/audio/:
 * - Permanent 21-station Kano & Nigeria FM radio (plays every track completely before switching randomly)
 * - Real 2-stroke Adaidaita Sahu engine loop modulated by speed & throttle
 * - Instant pre-decoded real Keke horn recording (Web Audio buffer + HTMLAudio fallback)
 * - Real KAROTA enforcement whistle SFX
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
  private enabled = true;
  private masterVol = 0.72;
  private ambientVol = 0.45;
  private initialized = false;
  private hornCooldown = 0;
  private whistleCooldown = 0;

  // Permanent real radio stream element with strict full-track completion before switching
  private radioEnabled = true;
  private radioAutoAdvance = true;
  private radioStationIndex = Math.floor(Math.random() * KANO_RADIO_STATIONS.length);
  private radioEl: HTMLAudioElement | null = null;
  private radioRetryCooldown = 0;
  private radioErrorRetries = 0;
  private marketChatterAccum = 0;

  // Real SFX audio elements + instant decoded horn buffer
  private engineEl: HTMLAudioElement | null = null;
  private engineFailed = false;
  private hornEl: HTMLAudioElement | null = null;
  private hornBuffer: AudioBuffer | null = null;
  private hornLoading = false;
  private whistleEl: HTMLAudioElement | null = null;

  private pickRandomDifferentStationIndex(): number {
    const total = KANO_RADIO_STATIONS.length;
    if (total <= 1) return 0;
    let next = Math.floor(Math.random() * total);
    if (next === this.radioStationIndex) {
      next = (next + 1 + Math.floor(Math.random() * (total - 1))) % total;
    }
    return next;
  }

  private switchRandomRadioStation(): void {
    this.radioStationIndex = this.pickRandomDifferentStationIndex();
    this.playStaticBurst();
    this.syncRadioPlayback(true);
  }

  private radioSwitchGuard = false;

  private isTrackTrulyFinished(el: HTMLAudioElement): boolean {
    if (!el.ended) return false;
    if (!Number.isFinite(el.duration) || el.duration <= 0) return false;
    return el.currentTime >= el.duration - 0.08;
  }

  private ensureRadioEl(): void {
    if (this.radioEl || typeof Audio === 'undefined') return;
    const el = new Audio();
    el.preload = 'auto';
    el.loop = false;
    el.addEventListener('ended', () => {
      if (!this.enabled || !this.radioEnabled || this.radioSwitchGuard) return;
      if (!this.isTrackTrulyFinished(el)) {
        // Premature browser ended event: resume playback seamlessly without cutting off audio
        void el.play().catch(() => {});
        return;
      }
      this.radioSwitchGuard = true;
      window.setTimeout(() => { this.radioSwitchGuard = false; }, 350);
      if (this.radioAutoAdvance) {
        this.switchRandomRadioStation();
      } else {
        // Lock mode: replay the chosen station completely from 0:00
        el.currentTime = 0;
        void el.play().catch(() => {});
      }
    });
    el.addEventListener('error', () => {
      // Retry current station from saved timestamp — NEVER cut off or skip to another track!
      if (!this.enabled || !this.radioEnabled || this.radioErrorRetries >= 3) return;
      this.radioErrorRetries++;
      const resumeAt = Number.isFinite(el.currentTime) ? el.currentTime : 0;
      window.setTimeout(() => {
        if (!this.enabled || !this.radioEnabled || !this.radioEl) return;
        const st = KANO_RADIO_STATIONS[this.radioStationIndex] || KANO_RADIO_STATIONS[0];
        if (!st?.audioUrl) return;
        this.radioEl.src = st.audioUrl;
        const onReady = () => {
          if (resumeAt > 0.5 && this.radioEl && Number.isFinite(this.radioEl.duration) && resumeAt < this.radioEl.duration - 0.5) {
            try { this.radioEl.currentTime = resumeAt; } catch { /* ignore seek clamp */ }
          }
          this.radioEl?.removeEventListener('canplay', onReady);
        };
        this.radioEl.addEventListener('canplay', onReady);
        void this.radioEl.play().catch(() => {});
      }, 900 * this.radioErrorRetries);
    });
    this.radioEl = el;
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

  private getRadioVolume(): number {
    if (!this.enabled || !this.radioEnabled) return 0;
    return Math.max(0, Math.min(1, this.masterVol * Math.max(0.55, this.ambientVol)));
  }

  private syncRadioPlayback(forceReload = false): void {
    this.ensureRadioEl();
    if (!this.radioEl) return;
    const station = KANO_RADIO_STATIONS[this.radioStationIndex] || KANO_RADIO_STATIONS[0];
    if (!station?.audioUrl) return;

    const currentPath = this.radioEl.getAttribute('data-station-url');
    if (forceReload || currentPath !== station.audioUrl) {
      this.radioErrorRetries = 0;
      this.radioRetryCooldown = 2.0;
      this.radioEl.setAttribute('data-station-url', station.audioUrl);
      this.radioEl.src = station.audioUrl;
      this.radioEl.load();
    }

    this.radioEl.volume = this.getRadioVolume();
    if (this.enabled && this.radioEnabled) {
      if (forceReload || (this.radioEl.paused && !this.radioEl.ended)) {
        void this.radioEl.play().catch(() => {
          // Autoplay blocked until next user gesture
        });
      }
    } else {
      this.radioEl.pause();
    }
  }

  /** Retained as a no-op API compatibility stub (stations are permanently bundled). */
  public loadUserAudioFiles(_files: FileList | File[]): number {
    return 0;
  }

  public unlock(): void {
    this.ensureSfxEls();
    this.ensureRadioEl();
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
      if (this.enabled && this.radioEnabled) {
        this.syncRadioPlayback(false);
      }
      return;
    }

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.enabled ? this.masterVol : 0;
        this.masterGain.connect(this.ctx.destination);

        // Pre-decode user's real Keke horn recording for instant zero-latency honking!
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
      }
      this.initialized = true;
    } catch {
      this.initialized = true;
    }

    if (this.enabled && this.radioEnabled) {
      this.syncRadioPlayback(false);
    }
  }

  public setConfig(enabled: boolean, volume: number, ambientVolume: number): void {
    this.enabled = enabled;
    this.masterVol = Math.max(0, Math.min(1, volume));
    this.ambientVol = Math.max(0, Math.min(1, ambientVolume));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.enabled ? this.masterVol : 0, this.ctx.currentTime, 0.06);
    }
    if (this.radioEl) {
      this.radioEl.volume = this.getRadioVolume();
      if (!this.enabled || !this.radioEnabled) {
        this.radioEl.pause();
      } else if (this.initialized && this.radioEl.paused && !this.radioEl.ended) {
        void this.radioEl.play().catch(() => {});
      }
    }
    if (this.engineEl && !this.enabled) {
      this.engineEl.volume = 0;
      this.engineEl.pause();
    }
  }

  public getRadioState() {
    const st = KANO_RADIO_STATIONS[this.radioStationIndex] || KANO_RADIO_STATIONS[0];
    const dur = this.radioEl && Number.isFinite(this.radioEl.duration) ? this.radioEl.duration : 0;
    const cur = this.radioEl && Number.isFinite(this.radioEl.currentTime) ? this.radioEl.currentTime : 0;
    return {
      enabled: this.radioEnabled,
      autoAdvance: this.radioAutoAdvance,
      stationIndex: this.radioStationIndex,
      station: st,
      customTrackName: null as string | null,
      customTrackCount: KANO_RADIO_STATIONS.length,
      currentSec: cur,
      durationSec: dur,
      progress: dur > 0 ? Math.max(0, Math.min(1, cur / dur)) : 0,
    };
  }

  public isUnlocked(): boolean {
    return Boolean(this.initialized && (!this.ctx || this.ctx.state === 'running'));
  }

  public toggleRadio(): void {
    this.radioEnabled = !this.radioEnabled;
    if (this.radioEnabled) {
      this.playStaticBurst();
      this.syncRadioPlayback(false);
    } else {
      if (this.radioEl) this.radioEl.pause();
    }
  }

  public toggleRadioAutoAdvance(): void {
    this.radioAutoAdvance = !this.radioAutoAdvance;
  }

  public prevRadioStation(): void {
    this.radioEnabled = true;
    const total = KANO_RADIO_STATIONS.length;
    this.radioStationIndex = (this.radioStationIndex - 1 + total) % total;
    this.playStaticBurst();
    this.syncRadioPlayback(true);
  }

  public selectRadioStation(index: number): void {
    const total = KANO_RADIO_STATIONS.length;
    if (total === 0) return;
    this.radioEnabled = true;
    this.radioStationIndex = ((Math.floor(index) % total) + total) % total;
    this.playStaticBurst();
    this.syncRadioPlayback(true);
  }

  public nextRadioStation(): void {
    this.radioEnabled = true;
    this.radioStationIndex = (this.radioStationIndex + 1) % KANO_RADIO_STATIONS.length;
    this.playStaticBurst();
    this.syncRadioPlayback(true);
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

    // Gentle cooldown-gated resume so mobile WebViews never abort/skip an active track
    if (this.radioRetryCooldown > 0) this.radioRetryCooldown -= dt;
    if (this.enabled && this.radioEnabled && this.initialized && this.radioEl) {
      if (this.isTrackTrulyFinished(this.radioEl)) {
        if (!this.radioSwitchGuard) {
          this.radioSwitchGuard = true;
          window.setTimeout(() => { this.radioSwitchGuard = false; }, 350);
          if (this.radioAutoAdvance) {
            this.switchRandomRadioStation();
          } else {
            this.radioEl.currentTime = 0;
            void this.radioEl.play().catch(() => {});
          }
        }
      } else if (
        this.radioEl.paused &&
        !this.radioEl.ended &&
        !this.radioEl.seeking &&
        this.radioEl.readyState >= 2 &&
        this.radioRetryCooldown <= 0
      ) {
        this.radioRetryCooldown = 2.5;
        void this.radioEl.play().catch(() => {});
      }
    }

    // Real compressed Keke engine recording (pitch/volume follow speed + throttle)
    if (this.engineEl && !this.engineFailed) {
      if (this.enabled && isPlaying && this.initialized) {
        const targetVol = Math.max(0, Math.min(0.42, this.masterVol * (0.12 + speedRatio * 0.22 + Math.abs(throttle) * 0.08)));
        this.engineEl.volume = targetVol;
        this.engineEl.playbackRate = Math.max(0.75, Math.min(1.65, 0.8 + speedRatio * 0.72 + Math.abs(throttle) * 0.12));
        if (this.engineEl.paused) {
          void this.engineEl.play().catch(() => {});
        }
      } else {
        this.engineEl.volume = 0;
        if (!this.engineEl.paused) this.engineEl.pause();
      }
    }

    if (!this.initialized || !this.ctx || !this.engineOsc || !this.engineSubOsc || !this.engineGain || !this.ambientGain || !this.ambientFilter) {
      return;
    }

    const t = this.ctx.currentTime;
    if (!this.enabled || !isPlaying) {
      this.engineGain.gain.setTargetAtTime(0, t, 0.12);
      this.ambientGain.gain.setTargetAtTime(this.enabled ? 0.03 * this.ambientVol : 0, t, 0.25);
      this.marketGain?.gain.setTargetAtTime(0, t, 0.25);
      return;
    }

    // Use Web Audio synth hum only as a quiet fallback if real engine.mp3 fails/is paused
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
      const chatterWave = 0.65 + 0.35 * Math.sin(this.marketChatterAccum * 3.8) * Math.sin(this.marketChatterAccum * 1.9);
      const marketVol = nearMarket && !isNight ? 0.14 * this.ambientVol * chatterWave : nearMarket ? 0.05 * this.ambientVol : 0;
      this.marketFilter.frequency.setTargetAtTime(620 + Math.sin(this.marketChatterAccum * 2.4) * 260, t, 0.18);
      this.marketGain.gain.setTargetAtTime(marketVol, t, 0.28);
    }
  }

  public playHorn(): void {
    if (!this.enabled || this.hornCooldown > 0) return;
    this.hornCooldown = 0.24;

    // 1. Instant zero-latency playback using decoded real horn.mp3 AudioBuffer!
    if (this.ctx && this.masterGain && this.hornBuffer) {
      try {
        if (this.ctx.state === 'suspended') {
          void this.ctx.resume();
        }
        const src = this.ctx.createBufferSource();
        src.buffer = this.hornBuffer;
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

    // 2. HTMLAudioElement real horn.mp3 playback fallback
    this.ensureSfxEls();
    if (this.hornEl) {
      try {
        this.hornEl.currentTime = 0;
        this.hornEl.volume = Math.max(0, Math.min(1, this.masterVol));
        void this.hornEl.play().catch(() => this.playSynthHorn());
        return;
      } catch {
        // Fall through to synth fallback
      }
    }
    this.playSynthHorn();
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

  /**
   * Calls out the passenger's destination name (and a soft street chime fallback for Android WebViews)
   * when approaching a waiting passenger or nearing their drop-off stop.
   */
  public speakDestination(destinationName: string, isDropoff = false): void {
    if (!this.enabled) return;
    const clean = destinationName.trim();
    if (!clean) return;
    this.playStreetCallChime(isDropoff);
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const synth = window.speechSynthesis;
      if (synth.speaking || synth.pending) synth.cancel();
      const text = isDropoff ? `Stop here! ${clean}!` : clean;
      const u = new SpeechSynthesisUtterance(text);
      const voices = synth.getVoices?.() || [];
      const enVoice = voices.find((v) => /^en-(NG|GH|ZA|GB|US)/i.test(v.lang)) || voices.find((v) => /^en/i.test(v.lang));
      if (enVoice) u.voice = enVoice;
      u.rate = isDropoff ? 1.02 : 0.94;
      u.pitch = isDropoff ? 1.08 : 1.04;
      u.volume = Math.max(0.25, Math.min(0.95, this.masterVol * 0.92));
      synth.speak(u);
    } catch {
      // Gracefully ignore browsers without speech synthesis
    }
  }

  private playSynthHorn(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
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
      if (this.radioEl) {
        this.radioEl.pause();
        this.radioEl.src = '';
        this.radioEl = null;
      }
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
