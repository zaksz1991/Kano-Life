/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { FastForward, Subtitles, Users, Volume2, VolumeX } from 'lucide-react';
import {
  getNextLoadingConversation,
  SPEAKER_META,
} from '../game/hausaDialogues';
import { hausaVoiceEngine } from '../game/hausaVoiceEngine';
import { playLoadingStartupSound, stopLoadingStartupSound } from '../game/audio';

interface KanoArcadeBannerProps {
  loadPct: number;
  assetsReady: boolean;
  onSkip?: () => void;
}

function getBootStageLabel(pct: number): string {
  if (pct >= 100) return 'READY TO ROLL';
  if (pct >= 90) return 'PREPARING YOUR DAILY HUSTLE';
  if (pct >= 74) return 'INITIALIZING PHYSICS & TRAFFIC';
  if (pct >= 54) return 'LOADING MARKET ENVIRONMENTS';
  if (pct >= 32) return 'PREPARING PEDESTRIANS & PASSENGERS';
  if (pct >= 12) return 'LOADING KEKE VEHICLES';
  return 'PREPARING KANO STREETS';
}

/**
 * Lightweight, zero-bloat loading screen optimized for affordable Android GPUs:
 * - No second WebGL context, no blur filters, no continuous particle/spin timers.
 * - Plays prerecorded human Hausa voice clips via hausaVoiceEngine (zero robotic TTS).
 * - Gracefully runs as crisp timed Hausa/English subtitles when audio files are missing.
 */
export function KanoArcadeBanner({
  loadPct,
  assetsReady,
  onSkip,
}: KanoArcadeBannerProps) {
  const [bgFailed, setBgFailed] = useState(false);
  const [mounted, setMounted] = useState(true);
  const [skipped, setSkipped] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [lineIndex, setLineIndex] = useState(0);

  const conversation = useMemo(() => getNextLoadingConversation(), []);
  const activeLine = conversation.lines[lineIndex % conversation.lines.length];
  const speakerMeta = SPEAKER_META[activeLine.speaker];
  const lineTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (assetsReady || skipped) return;
    if (lineTimerRef.current !== null) {
      window.clearTimeout(lineTimerRef.current);
      lineTimerRef.current = null;
    }

    const advance = () => {
      setLineIndex((i) => (i + 1) % conversation.lines.length);
    };

    if (voiceEnabled && !muted && activeLine.dialogueId) {
      const status = hausaVoiceEngine.playById(activeLine.dialogueId, {
        onEnd: () => {
          lineTimerRef.current = window.setTimeout(advance, 320);
        },
      });
      if (status === 'playing') {
        lineTimerRef.current = window.setTimeout(advance, 4800);
        return () => {
          if (lineTimerRef.current !== null) window.clearTimeout(lineTimerRef.current);
        };
      }
    }

    lineTimerRef.current = window.setTimeout(advance, 2800);
    return () => {
      if (lineTimerRef.current !== null) window.clearTimeout(lineTimerRef.current);
    };
  }, [
    activeLine.dialogueId,
    assetsReady,
    conversation.lines.length,
    lineIndex,
    muted,
    skipped,
    voiceEnabled,
  ]);

  useEffect(() => {
    if (!assetsReady && !skipped) {
      setMounted(true);
      return;
    }
    hausaVoiceEngine.stop();
    stopLoadingStartupSound();
    const timer = window.setTimeout(() => setMounted(false), 420);
    return () => window.clearTimeout(timer);
  }, [assetsReady, skipped]);

  useEffect(() => {
    return () => {
      hausaVoiceEngine.stop();
      stopLoadingStartupSound();
      if (lineTimerRef.current !== null) window.clearTimeout(lineTimerRef.current);
    };
  }, []);

  if (!mounted) return null;

  const pct = Math.max(0, Math.min(100, Math.round(assetsReady ? 100 : loadPct)));
  const filledSeats = Math.min(5, Math.floor((pct / 100) * 5) + (pct > 6 ? 1 : 0));
  const stageLabel = getBootStageLabel(pct);
  const fadingOut = assetsReady || skipped;

  const handleEnableVoices = () => {
    hausaVoiceEngine.unlock();
    const nextEnabled = !voiceEnabled;
    setVoiceEnabled(nextEnabled);
    setMuted(false);
    hausaVoiceEngine.setSettings({ enabled: nextEnabled, muted: false, subtitlesEnabled: showSubtitles });
    if (nextEnabled) {
      playLoadingStartupSound();
      if (activeLine.dialogueId) {
        hausaVoiceEngine.playById(activeLine.dialogueId);
      }
    } else {
      hausaVoiceEngine.stop();
      stopLoadingStartupSound();
    }
  };

  const handleToggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    hausaVoiceEngine.setSettings({ muted: nextMuted });
    if (nextMuted) {
      hausaVoiceEngine.stop();
      stopLoadingStartupSound();
    }
  };

  const handleSkip = () => {
    hausaVoiceEngine.stop();
    stopLoadingStartupSound();
    setSkipped(true);
    onSkip?.();
  };

  return (
    <div
      className={`fixed inset-0 z-50 w-full h-[100dvh] overflow-hidden select-none transition-opacity duration-400 ease-out ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100 pointer-events-auto'
      }`}
      style={{ backgroundColor: '#09070c' }}
      role="status"
      aria-live="polite"
      aria-label={`Loading Kano Run ${pct}%`}
    >
      {/* Clean static key art — zero heavy GPU pan/blur animations during asset boot */}
      {!bgFailed ? (
        <img
          src="/src/assets/images/kano_arcade_splash_bg_1798618527929.jpg"
          alt="Early morning in Kano — Keke Napep preparing for the hustle"
          referrerPolicy="no-referrer"
          decoding="async"
          fetchPriority="high"
          onError={() => setBgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover object-[50%_24%] sm:object-center"
        />
      ) : (
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, #1b1124 0%, #7c2d12 52%, #f59e0b 82%, #1e130c 100%)',
          }}
        />
      )}

      {/* Lightweight flat readability scrims (no backdrop-blur or shadow animations) */}
      <div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-[#07050a]/90 via-[#07050a]/50 to-transparent pointer-events-none" />
      <div className="absolute inset-x-0 bottom-0 h-56 sm:h-64 bg-gradient-to-t from-[#07050a]/96 via-[#07050a]/86 to-transparent pointer-events-none" />

      {/* Header — RuffNeck Entertainment Presents / Kano Run / The Hustle of Life */}
      <header
        className="absolute inset-x-0 top-0 z-20 flex flex-col sm:flex-row items-center sm:items-start justify-between gap-2 px-4 sm:px-10"
        style={{ paddingTop: 'max(0.95rem, env(safe-area-inset-top))' }}
      >
        <div className="shrink-0 pointer-events-none">
          <div className="text-center sm:text-left text-[9.5px] sm:text-[10.5px] font-extrabold tracking-[0.22em] uppercase text-[#fef08a] mb-0.5">
            RuffNeck Entertainment Presents
          </div>
          <svg
            viewBox="0 0 360 110"
            className="w-[178px] sm:w-[244px] md:w-[280px] h-auto"
            role="img"
            aria-label="Kano Run: The Hustle of Life"
          >
            <defs>
              <linearGradient id="krViceGold" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#fef9c3" />
                <stop offset="50%" stopColor="#fbbf24" />
                <stop offset="100%" stopColor="#f97316" />
              </linearGradient>
              <linearGradient id="krChrome" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#cbd5e1" />
              </linearGradient>
            </defs>
            <text x="10" y="72" fontFamily="Barlow Condensed, system-ui, sans-serif" fontWeight="900" fontStyle="italic" fontSize="76" fill="#09070c" stroke="#09070c" strokeWidth="15" strokeLinejoin="round">KANO</text>
            <text x="196" y="72" fontFamily="Barlow Condensed, system-ui, sans-serif" fontWeight="900" fontStyle="italic" fontSize="70" fill="#09070c" stroke="#09070c" strokeWidth="13" strokeLinejoin="round">RUN</text>
            <text x="8" y="68" fontFamily="Barlow Condensed, system-ui, sans-serif" fontWeight="900" fontStyle="italic" fontSize="76" fill="url(#krViceGold)" stroke="#451a03" strokeWidth="2.6" strokeLinejoin="round">KANO</text>
            <text x="194" y="68" fontFamily="Barlow Condensed, system-ui, sans-serif" fontWeight="900" fontStyle="italic" fontSize="70" fill="url(#krChrome)" stroke="#0f172a" strokeWidth="2.2" strokeLinejoin="round">RUN</text>
            <rect x="10" y="80" width="230" height="21" rx="4" fill="#09131c" stroke="#fbbf24" strokeWidth="1.5" />
            <text x="125" y="95" textAnchor="middle" fontFamily="Plus Jakarta Sans, system-ui, sans-serif" fontWeight="800" fontSize="10.4" letterSpacing="2.0" fill="#fef08a">THE HUSTLE OF LIFE · 3D</text>
          </svg>
        </div>

        {/* Clean Controls: Enable Street Voices / Mute / Subtitles / Skip */}
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          <button
            type="button"
            onClick={handleEnableVoices}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] sm:text-xs font-extrabold border transition-colors ${
              voiceEnabled && !muted
                ? 'bg-[#10b981] text-[#052e16] border-[#6ee7b7]'
                : 'bg-[#0f172a]/92 text-[#fef08a] border-[#fbbf24]/60'
            }`}
          >
            {voiceEnabled && !muted ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span>{voiceEnabled && !muted ? 'Voices Ready' : 'Enable Street Voices'}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleMute}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] sm:text-xs font-bold bg-[#0f172a]/90 text-white border border-white/25"
          >
            {muted ? 'Unmute' : 'Mute'}
          </button>

          <button
            type="button"
            onClick={() => setShowSubtitles((s) => !s)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] sm:text-xs font-bold border ${
              showSubtitles
                ? 'bg-white/20 text-[#fef08a] border-white/35'
                : 'bg-[#0f172a]/90 text-white/65 border-white/20'
            }`}
          >
            <Subtitles className="w-3.5 h-3.5" />
            <span>{showSubtitles ? 'Subtitles On' : 'Subtitles Off'}</span>
          </button>

          {pct >= 88 && (
            <button
              type="button"
              onClick={handleSkip}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] sm:text-xs font-bold bg-[#fbbf24] text-[#120d0a]"
            >
              <FastForward className="w-3.5 h-3.5" />
              Skip
            </button>
          )}
        </div>
      </header>

      {/* Bottom Lightweight Dialogue & Real Loading Progress Dock */}
      <footer
        className="absolute inset-x-0 bottom-0 z-20 px-4 sm:px-10"
        style={{ paddingBottom: 'max(1.15rem, env(safe-area-inset-bottom))' }}
      >
        <div className="max-w-4xl mx-auto flex flex-col gap-2">
          {showSubtitles && (
            <div className="rounded-xl bg-[#0d0a12]/90 border border-white/14 px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-2 mb-0.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="text-[9.5px] font-black uppercase tracking-[0.14em] px-1.5 py-0.5 rounded shrink-0"
                    style={{
                      backgroundColor: `${speakerMeta.color}26`,
                      color: speakerMeta.color,
                    }}
                  >
                    {speakerMeta.label}
                  </span>
                  <span className="text-[10px] text-white/55 truncate">
                    {conversation.category} · {conversation.title}
                  </span>
                </div>
                <span className="text-[10px] font-mono-num text-white/45 shrink-0">
                  {lineIndex + 1}/{conversation.lines.length}
                </span>
              </div>
              <p className="text-sm sm:text-[15px] font-extrabold text-[#fef9c3] leading-snug">
                “{activeLine.hausa}”
              </p>
              <div className="flex items-center justify-between gap-2 mt-0.5">
                <p className="text-[11px] sm:text-xs text-[#e2e8f0]/82 leading-snug">
                  {activeLine.english}
                </p>
              </div>
            </div>
          )}

          {/* Honest Stage Label + Real Percentage */}
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1 inline-flex items-center gap-1.5 text-[10px] sm:text-xs font-black tracking-[0.14em] text-[#f8fafc] uppercase">
              <span className="w-1.5 h-1.5 rounded-full bg-[#34d399] shrink-0" />
              <span className="truncate">{stageLabel}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <div className="hidden sm:flex items-center gap-1" aria-label={`${filledSeats} of 5 seats ready`}>
                <Users className="w-3.5 h-3.5 text-[#34d399] mr-0.5" />
                {[0, 1, 2, 3, 4].map((idx) => (
                  <span
                    key={idx}
                    className={`w-1.5 h-1.5 rounded-full ${
                      idx < filledSeats ? 'bg-[#34d399]' : 'bg-white/25'
                    }`}
                  />
                ))}
              </div>
              <span className="font-mono-num text-xl sm:text-2xl font-black text-[#fef08a] leading-none">
                {pct}%
              </span>
            </div>
          </div>

          {/* Crisp flat progress rail (minimal GPU cost) */}
          <div className="w-full h-1.5 sm:h-2 rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#34d399] via-[#fde047] to-[#fb923c] transition-[width] duration-200 ease-out"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </footer>
    </div>
  );
}
