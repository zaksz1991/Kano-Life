import { KANO_RADIO_STATIONS } from './lifeData';

/**
 * Procedural Web Audio synthesizer for Kano Run:
 * - 2-stroke Adaidaita Sahu engine
 * - Proximity-reactive Hausa market chatter & street ambience
 * - Built-in 4-station Kano FM Radio tuner + real local audio file playback (MP3/M4A/WAV/OGG)
 * - No AI / browser speech synthesis voice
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

  // User-loaded real audio tracks (MP3/M4A/WAV/OGG) persisted permanently in IndexedDB
  private userTracks: Array<{ name: string; url: string }> = [];
  private userTrackIndex = 0;
  private userAudioEl: HTMLAudioElement | null = null;
  private persistedLoaded = false;

  private openRadioDb(): Promise<IDBDatabase | null> {
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    return new Promise((resolve) => {
      try {
        const req = indexedDB.open('kano-run-radio-db', 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('tracks')) {
            db.createObjectStore('tracks', { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  private async saveTracksToDb(files: File[]): Promise<void> {
    const db = await this.openRadioDb();
    if (!db) return;
    try {
      const tx = db.transaction('tracks', 'readwrite');
      const store = tx.objectStore('tracks');
      store.clear();
      files.forEach((f, idx) => {
        store.put({
          id: idx,
          name: f.name.replace(/\.[^.]+$/, ''),
          type: f.type || 'audio/mpeg',
          blob: f,
        });
      });
    } catch {
      // Ignore quota or storage restriction errors cleanly
    }
  }

  private async restoreTracksFromDb(): Promise<void> {
    if (this.persistedLoaded || this.userTracks.length > 0) return;
    this.persistedLoaded = true;
    const db = await this.openRadioDb();
    if (!db) return;
    try {
      const tx = db.transaction('tracks', 'readonly');
      const store = tx.objectStore('tracks');
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result || []) as Array<{ id: number; name: string; blob: Blob }>;
        if (!rows.length || this.userTracks.length > 0) return;
        rows.sort((a, b) => a.id - b.id);
        this.userTracks = rows.map((r) => ({
          name: r.name,
          url: URL.createObjectURL(r.blob),
        }));
        this.userTrackIndex = 0;
        this.ensureUserAudioEl();
        if (this.enabled && this.radioEnabled) {
          this.playActiveUserTrack();
        }
      };
    } catch {
      // Ignore IndexedDB read failures cleanly
    }
  }

  public loadUserAudioFiles(files: FileList | File[]): number {
    const list = Array.from(files).filter((f) => f.type.startsWith('audio/') || /\.(mp3|m4a|wav|ogg|aac|webm)$/i.test(f.name));
    if (list.length === 0) return 0;

    // Revoke previous object URLs cleanly
    this.userTracks.forEach((tr) => URL.revokeObjectURL(tr.url));
    this.userTracks = list.map((f) => ({
      name: f.name.replace(/\.[^.]+$/, ''),
      url: URL.createObjectURL(f),
    }));
    this.userTrackIndex = 0;
    this.radioEnabled = true;
    void this.saveTracksToDb(list);
    this.ensureUserAudioEl();
    this.playActiveUserTrack();
    return this.userTracks.length;
  }

  private ensureUserAudioEl(): void {
    if (this.userAudioEl || typeof Audio === 'undefined') return;
    const el = new Audio();
    el.preload = 'auto';
    el.volume = Math.max(0, Math.min(1, this.masterVol * Math.max(0.4, this.ambientVol)));
    el.addEventListener('ended', () => {
      if (this.userTracks.length > 0 && this.radioEnabled) {
        this.userTrackIndex = (this.userTrackIndex + 1) % this.userTracks.length;
        this.playActiveUserTrack();
      }
    });
    this.userAudioEl = el;
  }

  private playActiveUserTrack(): void {
    if (!this.userAudioEl || this.userTracks.length === 0) return;
    const tr = this.userTracks[this.userTrackIndex];
    if (!tr) return;
    if (this.userAudioEl.src !== tr.url) {
      this.userAudioEl.src = tr.url;
    }
    this.userAudioEl.volume = this.enabled && this.radioEnabled ? Math.max(0, Math.min(1, this.masterVol * Math.max(0.45, this.ambientVol))) : 0;
    if (this.enabled && this.radioEnabled) {
      void this.userAudioEl.play().catch(() => {
        // Autoplay blocked until next gesture
      });
    } else {
      this.userAudioEl.pause();
    }
    if (this.radioGain && this.ctx) {
      this.radioGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    }
  }

  public unlock(): void {
    void this.restoreTracksFromDb();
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

      // FM Radio Bus (clearly audible above engine/ambience)
      this.radioGain = this.ctx.createGain();
      this.radioGain.gain.value = this.enabled && this.radioEnabled ? 0.42 * Math.max(0.5, this.ambientVol) : 0;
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
    if (this.userAudioEl) {
      this.userAudioEl.volume = this.enabled && this.radioEnabled ? Math.max(0, Math.min(1, this.masterVol * Math.max(0.5, this.ambientVol))) : 0;
      if (!this.enabled || !this.radioEnabled) this.userAudioEl.pause();
    }
    if (this.radioGain && this.ctx) {
      const useSynth = this.userTracks.length === 0;
      this.radioGain.gain.setTargetAtTime(
        useSynth && this.enabled && this.radioEnabled ? 0.42 * Math.max(0.5, this.ambientVol) : 0,
        this.ctx.currentTime,
        0.08,
      );
    }
  }

  public getRadioState() {
    const st = KANO_RADIO_STATIONS[this.radioStationIndex] || KANO_RADIO_STATIONS[0];
    const activeUser = this.userTracks[this.userTrackIndex] || null;
    return {
      enabled: this.radioEnabled,
      stationIndex: this.radioStationIndex,
      station: st,
      customTrackName: activeUser ? activeUser.name : null,
      customTrackCount: this.userTracks.length,
    };
  }

  public isUnlocked(): boolean {
    return Boolean(this.initialized && this.ctx && this.ctx.state === 'running');
  }

  public toggleRadio(): void {
    this.radioEnabled = !this.radioEnabled;
    if (this.userTracks.length > 0 && this.userAudioEl) {
      if (this.radioEnabled) {
        this.playActiveUserTrack();
      } else {
        this.userAudioEl.pause();
      }
      return;
    }
    if (this.radioEnabled) {
      this.playStaticBurst();
      this.startRadioLoop();
    }
    if (this.radioGain && this.ctx) {
      this.radioGain.gain.setTargetAtTime(
        this.enabled && this.radioEnabled ? 0.42 * Math.max(0.5, this.ambientVol) : 0,
        this.ctx.currentTime,
        0.08,
      );
    }
  }

  public nextRadioStation(): void {
    this.radioEnabled = true;
    if (this.userTracks.length > 0) {
      this.userTrackIndex = (this.userTrackIndex + 1) % this.userTracks.length;
      this.playActiveUserTrack();
      return;
    }
    this.radioStationIndex = (this.radioStationIndex + 1) % KANO_RADIO_STATIONS.length;
    this.radioStep = 0;
    this.playStaticBurst();
    if (this.radioGain && this.ctx) {
      this.radioGain.gain.setTargetAtTime(
        this.enabled ? 0.42 * Math.max(0.5, this.ambientVol) : 0,
        this.ctx.currentTime,
        0.05,
      );
    }
    this.startRadioLoop();
  }

  private playStaticBurst(): void {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    const len = Math.floor(this.ctx.sampleRate * 0.14);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * (1 - i / len) * 0.35;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1800;
    const g = this.ctx.createGain();
    g.gain.value = 0.25;
    src.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    src.start();
  }

  private playNoiseHit(t: number, freq: number, q: number, dur: number, peak: number): void {
    if (!this.ctx || !this.radioGain) return;
    const len = Math.max(128, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(peak, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.radioGain);
    src.start(t);
  }

  private startRadioLoop(): void {
    if (this.radioTimer !== null) {
      window.clearInterval(this.radioTimer);
      this.radioTimer = null;
    }
    const station = KANO_RADIO_STATIONS[this.radioStationIndex] || KANO_RADIO_STATIONS[0];
    // 16th-note groove for crisp Afrobeat / Highlife / Arewa talking-drum energy
    const stepMs = Math.max(95, Math.round((60 / station.tempoBpm / 4) * 1000));
    const scales: Record<string, number[]> = {
      freedom: [1, 1.125, 1.25, 1.5, 1.667, 2.0, 2.25],
      dala: [1, 1.2, 1.333, 1.5, 1.8, 2.0, 2.4],
      rahama: [1, 1.125, 1.333, 1.5, 1.667, 2.0],
      arewa: [1, 1.189, 1.335, 1.498, 1.782, 2.0],
    };
    const scale = scales[station.id] || scales.freedom;
    const leadPatterns: number[][] = [
      [0, -1, 2, -1, 4, -1, 3, 2, -1, 1, -1, 2, 4, -1, 5, -1],
      [0, 2, -1, 4, -1, 3, 2, -1, 5, -1, 4, 2, -1, 1, 0, -1],
      [2, -1, -1, 4, -1, 2, 1, -1, 0, -1, 2, -1, 3, -1, 2, -1],
      [0, -1, 3, -1, 2, -1, 1, -1, 4, -1, 3, -1, 2, 1, -1, -1],
    ];
    const pattern = leadPatterns[this.radioStationIndex % leadPatterns.length];

    this.radioTimer = window.setInterval(() => {
      if (this.userTracks.length > 0) return;
      if (!this.ctx || !this.radioGain || !this.enabled || !this.radioEnabled || this.ctx.state !== 'running') {
        return;
      }
      const t = this.ctx.currentTime;
      const step = this.radioStep % 16;
      const bar = Math.floor(this.radioStep / 16) % 4;
      this.radioStep++;

      // 1. Punchy Afrobeat / Kalangu Kick & Talking Drum
      if (step === 0 || step === 4 || step === 8 || step === 10 || step === 12 || (this.radioStationIndex === 1 && step === 14)) {
        const kick = this.ctx.createOscillator();
        const kg = this.ctx.createGain();
        kick.type = 'sine';
        const isBend = step === 10 || step === 14;
        const base = isBend ? station.bassNote * 1.45 : station.bassNote * 0.9;
        kick.frequency.setValueAtTime(base * 2.1, t);
        kick.frequency.exponentialRampToValueAtTime(isBend ? base * 0.95 : 46, t + 0.14);
        kg.gain.setValueAtTime(0.001, t);
        kg.gain.linearRampToValueAtTime(isBend ? 0.24 : 0.42, t + 0.008);
        kg.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
        kick.connect(kg);
        kg.connect(this.radioGain);
        kick.start(t);
        kick.stop(t + 0.22);
      }

      // 2. Crisp Rimshot / Clap on classic 3-3-2 / backbeat syncopation
      if (step === 3 || step === 6 || step === 12 || (bar % 2 === 1 && step === 15)) {
        this.playNoiseHit(t, step === 12 ? 1600 : 2400, 1.8, 0.075, step === 12 ? 0.22 : 0.16);
      }

      // 3. Soft Shekere / Shaker on off-beats
      if (step % 2 === 1) {
        this.playNoiseHit(t, 5200, 1.0, 0.032, step % 4 === 1 ? 0.08 : 0.12);
      }

      // 4. Warm Rolling Bassline (switches root every bar for real chord progression)
      const rootMult = [1, 1.125, 1.333, 1.25][bar];
      if (step === 0 || step === 6 || step === 8 || step === 14) {
        const bass = this.ctx.createOscillator();
        const bg = this.ctx.createGain();
        const bf = this.ctx.createBiquadFilter();
        bass.type = 'sawtooth';
        bf.type = 'lowpass';
        bf.frequency.value = 320;
        const f = station.bassNote * rootMult * (step === 14 ? 1.125 : 1);
        bass.frequency.setValueAtTime(f, t);
        bg.gain.setValueAtTime(0.001, t);
        bg.gain.linearRampToValueAtTime(0.2, t + 0.014);
        bg.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        bass.connect(bf);
        bf.connect(bg);
        bg.connect(this.radioGain);
        bass.start(t);
        bass.stop(t + 0.26);
      }

      // 5. Electric-piano / Highlife chord stabs on beats 0 & 6
      if (step === 0 || step === 6) {
        const chordRatios = [1, 1.25, 1.5];
        chordRatios.forEach((cr) => {
          if (!this.ctx || !this.radioGain) return;
          const co = this.ctx.createOscillator();
          const cg = this.ctx.createGain();
          co.type = 'triangle';
          co.frequency.setValueAtTime(station.bassNote * 2 * rootMult * cr, t);
          cg.gain.setValueAtTime(0.001, t);
          cg.gain.linearRampToValueAtTime(0.068, t + 0.016);
          cg.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
          co.connect(cg);
          cg.connect(this.radioGain);
          co.start(t);
          co.stop(t + 0.3);
        });
      }

      // 6. Plucked Sahel / Arewa Lead Melody
      const degIdx = pattern[step];
      if (degIdx >= 0) {
        const note = this.ctx.createOscillator();
        const ng = this.ctx.createGain();
        note.type = station.id === 'dala' ? 'triangle' : 'sine';
        const deg = scale[degIdx % scale.length];
        note.frequency.setValueAtTime(station.bassNote * 2 * rootMult * deg, t);
        ng.gain.setValueAtTime(0.001, t);
        ng.gain.linearRampToValueAtTime(station.id === 'dala' ? 0.16 : 0.14, t + 0.01);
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
      if (this.userAudioEl) {
        this.userAudioEl.pause();
        this.userAudioEl.src = '';
        this.userAudioEl = null;
      }
      this.userTracks.forEach((tr) => URL.revokeObjectURL(tr.url));
      this.userTracks = [];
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
