import { KANO_RADIO_STATIONS, KanoRadioStation } from './lifeData';

const RADIO_PREFS_KEY = 'kano_run_radio_v1';

interface RadioPrefs {
  enabled: boolean;
  autoAdvance: boolean;
  stationIndex: number;
  volume: number;
}

export interface RadioSnapshot {
  enabled: boolean;
  autoAdvance: boolean;
  stationIndex: number;
  station: KanoRadioStation;
  customTrackName: string | null;
  customTrackCount: number;
  currentSec: number;
  durationSec: number;
  progress: number;
  isBuffering: boolean;
  volume: number;
}

type TrackSwitchHook = () => void;

/**
 * Persistent singleton RadioManager living strictly outside React/UI render loops
 * and outside KanoRunEngine instances:
 * - React re-renders, StrictMode double-mounts, and engine restarts NEVER destroy
 *   or recreate the active HTMLAudioElement.
 * - Track advancement happens STRICTLY inside the native `ended` event listener—
 *   never via setTimeout, hardcoded durations, or polling `!audio.paused`.
 * - `stalled`, `waiting`, and transient `error` events buffer/resume at the current
 *   playback position instead of skipping tracks prematurely.
 * - Station choice, enabled state, auto-advance mode, and volume persist in localStorage.
 */
export class RadioManager {
  private static instance: RadioManager | null = null;

  public static getInstance(): RadioManager {
    if (!RadioManager.instance) {
      RadioManager.instance = new RadioManager();
    }
    return RadioManager.instance;
  }

  private el: HTMLAudioElement | null = null;
  private customTracks: Array<{ name: string; url: string }> = [];
  private enabled = true;
  private autoAdvance = false;
  private stationIndex = 0;
  private targetVolume = 0.48;
  private isBuffering = false;
  private userUnlocked = false;
  private unlockListenersBound = false;
  private fatalErrorCount = 0;
  private fadeRaf = 0;
  private lastKnownTime = 0;
  private onStaticBurst: TrackSwitchHook | null = null;
  private boundUrl = '';

  private constructor() {
    this.loadPrefs();
    this.bindGlobalUnlockListeners();
  }

  private loadPrefs(): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      const raw = window.localStorage.getItem(RADIO_PREFS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<RadioPrefs>;
      if (typeof parsed.enabled === 'boolean') this.enabled = parsed.enabled;
      // Strict manual station lock: stations never auto-switch
      this.autoAdvance = false;
      if (typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)) {
        this.targetVolume = Math.max(0, Math.min(1, parsed.volume));
      }
      if (typeof parsed.stationIndex === 'number' && Number.isInteger(parsed.stationIndex)) {
        const len = Math.max(1, KANO_RADIO_STATIONS.length);
        this.stationIndex = ((parsed.stationIndex % len) + len) % len;
      }
    } catch {
      // Ignore corrupt preferences cleanly
    }
  }

  private savePrefs(): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      const safeIndex = this.stationIndex < KANO_RADIO_STATIONS.length ? this.stationIndex : 0;
      const payload: RadioPrefs = {
        enabled: this.enabled,
        autoAdvance: this.autoAdvance,
        stationIndex: safeIndex,
        volume: Number(this.targetVolume.toFixed(3)),
      };
      window.localStorage.setItem(RADIO_PREFS_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }

  private bindGlobalUnlockListeners(): void {
    if (this.unlockListenersBound || typeof window === 'undefined') return;
    this.unlockListenersBound = true;
    const onFirstGesture = () => {
      this.unlock();
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
    };
    window.addEventListener('pointerdown', onFirstGesture, { passive: true, once: true });
    window.addEventListener('keydown', onFirstGesture, { passive: true, once: true });
  }

  public setStaticBurstHook(hook: TrackSwitchHook | null): void {
    this.onStaticBurst = hook;
  }

  private getPlaylistLength(): number {
    return KANO_RADIO_STATIONS.length + this.customTracks.length;
  }

  private getActiveTrack(): { name: string; url: string; isCustom: boolean } {
    if (this.customTracks.length > 0 && this.stationIndex >= KANO_RADIO_STATIONS.length) {
      const idx = (this.stationIndex - KANO_RADIO_STATIONS.length) % this.customTracks.length;
      const tr = this.customTracks[idx];
      if (tr) return { name: tr.name, url: tr.url, isCustom: true };
    }
    const st = KANO_RADIO_STATIONS[this.stationIndex % KANO_RADIO_STATIONS.length] || KANO_RADIO_STATIONS[0];
    return { name: st.name, url: st.audioUrl || '', isCustom: false };
  }

  private ensureElement(): HTMLAudioElement | null {
    if (this.el || typeof Audio === 'undefined') return this.el;
    const el = new Audio();
    el.preload = 'auto';
    el.loop = false;
    el.volume = this.enabled ? this.targetVolume : 0;

    el.addEventListener('timeupdate', () => {
      if (Number.isFinite(el.currentTime) && el.currentTime > 0) {
        this.lastKnownTime = el.currentTime;
      }
    });

    el.addEventListener('playing', () => {
      this.isBuffering = false;
      this.fatalErrorCount = 0;
    });

    el.addEventListener('canplay', () => {
      this.isBuffering = false;
      if (this.enabled && this.userUnlocked && el.paused && !el.ended) {
        void el.play().catch(() => {
          // Wait for next user gesture if browser blocks autoplay
        });
      }
    });

    // Gracefully buffer instead of skipping tracks prematurely on mobile networks
    el.addEventListener('waiting', () => {
      this.isBuffering = true;
    });

    el.addEventListener('stalled', () => {
      this.isBuffering = true;
      if (!this.enabled || !this.userUnlocked || el.ended) return;
      const resumeAt = this.lastKnownTime;
      if (el.readyState >= 2) {
        void el.play().catch(() => {});
      } else if (
        el.networkState !== 2 &&
        resumeAt > 0.25 &&
        Number.isFinite(el.duration) &&
        resumeAt < el.duration - 0.5
      ) {
        // Nudge the media pipeline cleanly without aborting an active download or changing station
        try {
          el.currentTime = resumeAt;
        } catch {
          // Ignore seek clamp errors while buffering
        }
      }
    });

    // Recover gracefully from transient network/decoder errors; advance ONLY on unrecoverable source failure
    el.addEventListener('error', () => {
      this.isBuffering = false;
      if (!this.enabled) return;
      const mediaErr = el.error;
      const isUnsupported = mediaErr?.code === 4; // MEDIA_ERR_SRC_NOT_SUPPORTED
      if (!isUnsupported && this.fatalErrorCount < 3) {
        this.fatalErrorCount += 1;
        const resumeAt = this.lastKnownTime;
        const active = this.getActiveTrack();
        if (!active.url) return;
        const restoreSeek = () => {
          el.removeEventListener('loadedmetadata', restoreSeek);
          if (resumeAt > 0.5 && Number.isFinite(el.duration) && resumeAt < el.duration - 0.5) {
            try {
              el.currentTime = resumeAt;
            } catch {
              // Ignore seek clamp
            }
          }
          if (this.enabled && this.userUnlocked) {
            void el.play().catch(() => {});
          }
        };
        el.addEventListener('loadedmetadata', restoreSeek);
        el.src = active.url;
        el.load();
        return;
      }
      // Strict manual station lock: do not auto-switch stations on error
      this.fatalErrorCount = 0;
      this.isBuffering = false;
    });

    // STRICT loop within native `ended` event listener — manual station switch only
    el.addEventListener('ended', () => {
      this.isBuffering = false;
      this.lastKnownTime = 0;
      if (!this.enabled) return;
      try {
        el.currentTime = 0;
      } catch {
        // Ignore reset clamp before reload
      }
      void el.play().catch(() => {
        // Keep unlocked state ready to resume on next user interaction without changing station
        this.userUnlocked = false;
        this.bindGlobalUnlockListeners();
      });
    });

    this.el = el;
    return el;
  }

  private rampVolumeTo(target: number, durationMs = 260): void {
    const el = this.el;
    if (!el) return;
    if (typeof window === 'undefined' || typeof performance === 'undefined') {
      el.volume = Math.max(0, Math.min(1, target));
      return;
    }
    if (this.fadeRaf) cancelAnimationFrame(this.fadeRaf);
    const startVol = el.volume;
    const clampedTarget = Math.max(0, Math.min(1, target));
    const startAt = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - startAt) / Math.max(40, durationMs));
      const eased = 1 - Math.pow(1 - t, 2);
      if (this.el) {
        this.el.volume = Math.max(0, Math.min(1, startVol + (clampedTarget - startVol) * eased));
      }
      if (t < 1) {
        this.fadeRaf = requestAnimationFrame(step);
      } else {
        this.fadeRaf = 0;
      }
    };
    this.fadeRaf = requestAnimationFrame(step);
  }

  private syncSource(forceReload = false): void {
    const el = this.ensureElement();
    if (!el) return;
    const active = this.getActiveTrack();
    if (!active.url) return;

    if (forceReload || this.boundUrl !== active.url) {
      this.boundUrl = active.url;
      this.fatalErrorCount = 0;
      this.lastKnownTime = 0;
      this.isBuffering = true;
      el.volume = 0;
      el.src = active.url;
      el.load();
    }

    if (this.enabled && this.userUnlocked) {
      if (forceReload || el.paused) {
        void el.play().catch(() => {
          // Will resume cleanly on next user interaction
        });
      }
      this.rampVolumeTo(this.targetVolume, forceReload ? 320 : 180);
    } else if (!this.enabled) {
      el.pause();
      el.volume = 0;
    }
  }

  private pickRandomDifferentIndex(): number {
    const total = this.getPlaylistLength();
    if (total <= 1) return 0;
    let next = Math.floor(Math.random() * total);
    if (next === this.stationIndex) {
      next = (next + 1 + Math.floor(Math.random() * (total - 1))) % total;
    }
    return next;
  }

  private switchRandomStation(): void {
    this.stationIndex = this.pickRandomDifferentIndex();
    this.savePrefs();
    this.onStaticBurst?.();
    this.syncSource(true);
  }

  public unlock(): void {
    this.userUnlocked = true;
    if (this.enabled) {
      this.syncSource(false);
    }
  }

  public setMasterVolume(enabled: boolean, volume: number): void {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.48));
    this.targetVolume = clamped;
    this.savePrefs();
    if (!this.el) {
      if (enabled && this.enabled && this.userUnlocked) this.syncSource(false);
      return;
    }
    if (!enabled || !this.enabled) {
      this.el.pause();
      this.el.volume = 0;
    } else {
      this.rampVolumeTo(this.targetVolume, 160);
      if (this.userUnlocked && this.el.paused && !this.el.ended) {
        void this.el.play().catch(() => {});
      }
    }
  }

  public toggle(): void {
    this.enabled = !this.enabled;
    this.userUnlocked = true;
    this.savePrefs();
    if (this.enabled) {
      this.onStaticBurst?.();
      this.syncSource(false);
    } else if (this.el) {
      this.el.pause();
      this.el.volume = 0;
    }
  }

  public toggleAutoAdvance(): void {
    // Manual station lock: automatic station switching is disabled by player request
    this.autoAdvance = false;
    this.savePrefs();
  }

  public prevStation(): void {
    this.userUnlocked = true;
    this.enabled = true;
    const total = this.getPlaylistLength();
    this.stationIndex = (this.stationIndex - 1 + total) % total;
    this.savePrefs();
    this.onStaticBurst?.();
    this.syncSource(true);
  }

  public nextStation(): void {
    this.userUnlocked = true;
    this.enabled = true;
    const total = this.getPlaylistLength();
    this.stationIndex = (this.stationIndex + 1) % total;
    this.savePrefs();
    this.onStaticBurst?.();
    this.syncSource(true);
  }

  public selectStation(index: number): void {
    const total = this.getPlaylistLength();
    if (total === 0) return;
    this.userUnlocked = true;
    this.enabled = true;
    this.stationIndex = ((Math.floor(index) % total) + total) % total;
    this.savePrefs();
    this.onStaticBurst?.();
    this.syncSource(true);
  }

  public loadUserAudioFiles(files: FileList | File[]): number {
    if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return 0;
    const list = Array.from(files || []).filter(
      (f) =>
        f &&
        f.size > 0 &&
        (!f.type || f.type.startsWith('audio/') || /\.(mp3|m4a|ogg|wav|aac|flac)$/i.test(f.name)),
    );
    if (list.length === 0) return 0;
    const firstNewIdx = KANO_RADIO_STATIONS.length + this.customTracks.length;
    for (const file of list) {
      const cleanName = file.name.replace(/\.[^/.]+$/, '').trim() || 'Custom Track';
      this.customTracks.push({ name: cleanName, url: URL.createObjectURL(file) });
    }
    this.userUnlocked = true;
    this.enabled = true;
    this.stationIndex = firstNewIdx;
    this.onStaticBurst?.();
    this.syncSource(true);
    return list.length;
  }

  public getState(): RadioSnapshot {
    const isCustom =
      this.customTracks.length > 0 && this.stationIndex >= KANO_RADIO_STATIONS.length;
    const customTrack = isCustom
      ? this.customTracks[
          (this.stationIndex - KANO_RADIO_STATIONS.length) % this.customTracks.length
        ]
      : null;
    const st =
      KANO_RADIO_STATIONS[this.stationIndex % KANO_RADIO_STATIONS.length] ||
      KANO_RADIO_STATIONS[0];
    const dur = this.el && Number.isFinite(this.el.duration) ? this.el.duration : 0;
    const cur = this.el && Number.isFinite(this.el.currentTime) ? this.el.currentTime : 0;
    return {
      enabled: this.enabled,
      autoAdvance: this.autoAdvance,
      stationIndex: this.stationIndex,
      station: st,
      customTrackName: customTrack ? customTrack.name : null,
      customTrackCount: this.getPlaylistLength(),
      currentSec: cur,
      durationSec: dur,
      progress: dur > 0 ? Math.max(0, Math.min(1, cur / dur)) : 0,
      isBuffering: this.isBuffering,
      volume: this.targetVolume,
    };
  }
}

export const radioManager = RadioManager.getInstance();
