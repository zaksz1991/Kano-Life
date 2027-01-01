/**
 * Lightweight, priority-based, non-overlapping prerecorded Hausa voice engine.
 * - ZERO robotic browser TTS usage (prerecorded human audio only).
 * - Lazy-loads prerecorded clips only when requested.
 * - Caches missing audio paths so unavailable recordings never spam retries or crash.
 * - Supports distance-based spatial attenuation without creating heavy per-NPC graphs.
 * - Respects browser autoplay restrictions (silent subtitle fallback until user gesture).
 */

import {
  CharacterVoiceRole,
  getDialogueById,
  HAUSA_AUDIO_MANIFEST,
  HausaAudioEntry,
  VOICE_PRIORITY,
  VoicePriority,
} from './hausaAudioManifest';
import { voiceClipStore } from './voiceClipStore';

export interface ActiveVoiceSubtitle {
  dialogueId: string;
  role: CharacterVoiceRole;
  hausa: string;
  english: string;
  hasRecording: boolean;
}

export interface PlayVoiceOptions {
  priority?: VoicePriority;
  distanceMeters?: number;
  maxDistanceMeters?: number;
  onEnd?: () => void;
}

/**
 * Computes smooth inverse-linear spatial attenuation (1.0 when close, 0.0 beyond maxDistance).
 */
export function computeSpatialGain(distanceMeters = 0, maxDistanceMeters = 32): number {
  if (!Number.isFinite(distanceMeters) || distanceMeters <= 0) return 1;
  if (!Number.isFinite(maxDistanceMeters) || maxDistanceMeters <= 0) return 1;
  if (distanceMeters >= maxDistanceMeters) return 0;
  const normalized = 1 - distanceMeters / maxDistanceMeters;
  return Math.max(0, Math.min(1, Number((normalized * normalized).toFixed(3))));
}

class HausaVoiceEngine {
  private unlocked = false;
  private enabled = true;
  private subtitlesEnabled = true;
  private muted = false;
  private masterVolume = 0.72;
  private voiceVolume = 0.9;

  private activePriority: number = 0;
  private activeAudio: HTMLAudioElement | null = null;
  private activeTimer: number | null = null;
  private activeSubtitle: ActiveVoiceSubtitle | null = null;

  private audioCache = new Map<string, HTMLAudioElement>();
  private missingPaths = new Set<string>();
  private listeners = new Set<(sub: ActiveVoiceSubtitle | null) => void>();

  public subscribe(listener: (sub: ActiveVoiceSubtitle | null) => void): () => void {
    this.listeners.add(listener);
    listener(this.activeSubtitle);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emitSubtitle(sub: ActiveVoiceSubtitle | null): void {
    this.activeSubtitle = sub;
    this.listeners.forEach((cb) => cb(sub));
  }

  public unlock(): void {
    this.unlocked = true;
    void voiceClipStore.hydrate();
  }

  public isUnlocked(): boolean {
    return this.unlocked;
  }

  public setSettings(opts: {
    enabled?: boolean;
    subtitlesEnabled?: boolean;
    muted?: boolean;
    masterVolume?: number;
    voiceVolume?: number;
  }): void {
    if (typeof opts.enabled === 'boolean') this.enabled = opts.enabled;
    if (typeof opts.subtitlesEnabled === 'boolean') this.subtitlesEnabled = opts.subtitlesEnabled;
    if (typeof opts.muted === 'boolean') this.muted = opts.muted;
    if (typeof opts.masterVolume === 'number' && Number.isFinite(opts.masterVolume)) {
      this.masterVolume = Math.max(0, Math.min(1, opts.masterVolume));
    }
    if (typeof opts.voiceVolume === 'number' && Number.isFinite(opts.voiceVolume)) {
      this.voiceVolume = Math.max(0, Math.min(1, opts.voiceVolume));
    }
    if (!this.enabled || this.muted || this.masterVolume === 0 || this.voiceVolume === 0) {
      if (this.activeAudio) {
        try {
          this.activeAudio.pause();
          this.activeAudio.currentTime = 0;
        } catch {
          // Ignore pause errors
        }
      }
    } else if (this.activeAudio) {
      this.activeAudio.volume = this.computeEffectiveVolume(1);
    }
  }

  private computeEffectiveVolume(spatialGain: number): number {
    if (this.muted || !this.enabled) return 0;
    return Math.max(0, Math.min(1, this.masterVolume * this.voiceVolume * spatialGain));
  }

  public stop(): void {
    if (this.activeTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.activeTimer);
      this.activeTimer = null;
    }
    if (this.activeAudio) {
      try {
        this.activeAudio.pause();
        this.activeAudio.currentTime = 0;
      } catch {
        // Ignore cleanup errors
      }
      this.activeAudio = null;
    }
    this.activePriority = 0;
    this.emitSubtitle(null);
  }

  public getMissingPaths(): string[] {
    return Array.from(this.missingPaths);
  }

  public hasRecordingMissing(audioPath: string): boolean {
    return this.missingPaths.has(audioPath);
  }

  public clearMissingPath(audioPath: string): void {
    this.missingPaths.delete(audioPath);
    this.audioCache.delete(audioPath);
  }

  public getManifestCount(): number {
    return HAUSA_AUDIO_MANIFEST.length;
  }

  public playById(dialogueId: string, opts: PlayVoiceOptions = {}): 'playing' | 'subtitle-only' | 'skipped' {
    const entry = getDialogueById(dialogueId);
    if (!entry) return 'skipped';
    return this.playEntry(entry, opts);
  }

  public playEntry(
    entry: HausaAudioEntry,
    opts: PlayVoiceOptions = {},
  ): 'playing' | 'subtitle-only' | 'skipped' {
    const priority = opts.priority ?? entry.priority;
    if (this.activePriority > priority) {
      return 'skipped';
    }

    const spatialGain = computeSpatialGain(opts.distanceMeters ?? 0, opts.maxDistanceMeters ?? 32);
    if (spatialGain <= 0.02) {
      return 'skipped';
    }

    // Stop lower-or-equal priority active line so voices never overlap
    this.stop();
    this.activePriority = priority;

    const finish = () => {
      if (this.activeTimer !== null && typeof window !== 'undefined') {
        window.clearTimeout(this.activeTimer);
        this.activeTimer = null;
      }
      this.activeAudio = null;
      this.activePriority = 0;
      this.emitSubtitle(null);
      opts.onEnd?.();
    };

    const showSubtitleOnly = () => {
      if (this.subtitlesEnabled) {
        this.emitSubtitle({
          dialogueId: entry.id,
          role: entry.role,
          hausa: entry.hausa,
          english: entry.english,
          hasRecording: false,
        });
      }
      if (typeof window !== 'undefined') {
        this.activeTimer = window.setTimeout(finish, Math.max(1500, Math.round(entry.durationSec * 1000)));
      }
      return 'subtitle-only' as const;
    };

    const customUrl = voiceClipStore.getCustomUrl(entry.id);
    const effVol = this.computeEffectiveVolume(spatialGain);
    if (
      typeof window === 'undefined' ||
      typeof Audio === 'undefined' ||
      !this.unlocked ||
      effVol <= 0.01 ||
      (!customUrl && this.missingPaths.has(entry.audioPath))
    ) {
      return showSubtitleOnly();
    }

    const resolvedSrc = customUrl || entry.audioPath;
    const cacheKey = customUrl ? `${entry.id}::custom` : entry.audioPath;
    let el = this.audioCache.get(cacheKey);
    if (!el || el.src !== resolvedSrc) {
      el = new Audio();
      el.preload = 'none';
      el.src = resolvedSrc;
      this.audioCache.set(cacheKey, el);
    }

    el.volume = effVol;
    el.currentTime = 0;
    this.activeAudio = el;

    if (this.subtitlesEnabled) {
      this.emitSubtitle({
        dialogueId: entry.id,
        role: entry.role,
        hausa: entry.hausa,
        english: entry.english,
        hasRecording: true,
      });
    }

    el.onended = () => finish();
    el.onerror = () => {
      this.missingPaths.add(entry.audioPath);
      this.activeAudio = null;
      showSubtitleOnly();
    };

    const playPromise = el.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        this.missingPaths.add(entry.audioPath);
        this.activeAudio = null;
        showSubtitleOnly();
      });
    }

    // Safety fallback timeout so turn-based conversations can never stall
    this.activeTimer = window.setTimeout(finish, Math.max(2500, Math.round((entry.durationSec + 2.0) * 1000)));
    return 'playing';
  }

  public getActivePriority(): number {
    return this.activePriority;
  }

  public playContextRandom(
    context: HausaAudioEntry['context'],
    opts: PlayVoiceOptions = {},
  ): 'playing' | 'subtitle-only' | 'skipped' {
    const candidates = HAUSA_AUDIO_MANIFEST.filter((e) => e.context === context);
    if (candidates.length === 0) return 'skipped';
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    return this.playEntry(pick, {
      ...opts,
      priority: opts.priority ?? (context === 'dropoff' || context === 'pickup' ? VOICE_PRIORITY.PASSENGER : pick.priority),
    });
  }
}

export const hausaVoiceEngine = new HausaVoiceEngine();
