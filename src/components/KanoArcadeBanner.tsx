/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { FastForward, Users, Volume2, VolumeX } from 'lucide-react';
import {
  getNextLoadingConversation,
  SPEAKER_META,
} from '../game/hausaDialogues';
import {
  isHausaVoiceSupported,
  speakHausaLine,
  stopHausaSpeech,
} from '../game/audio';

interface KanoArcadeBannerProps {
  loadPct: number;
  assetsReady: boolean;
  onSkip?: () => void;
}

const SUN_MOTES = [
  { left: '12%', top: '28%', size: 4, delay: '0s', duration: '6.2s' },
  { left: '24%', top: '18%', size: 3, delay: '1.4s', duration: '7.1s' },
  { left: '76%', top: '22%', size: 5, delay: '0.8s', duration: '5.8s' },
  { left: '88%', top: '34%', size: 3, delay: '2.2s', duration: '6.8s' },
  { left: '68%', top: '14%', size: 4, delay: '3.1s', duration: '7.4s' },
];

function getBootStageLabel(pct: number): string {
  if (pct >= 100) return 'READY TO ROLL';
  if (pct >= 90) return 'PREPARING YOUR DAILY HUSTLE';
  if (pct >= 74) return 'INITIALIZING PHYSICS & TRAFFIC';
  if (pct >= 54) return 'LOADING MARKET ENVIRONMENTS';
  if (pct >= 32) return 'PREPARING PEDESTRIANS & PASSENGERS';
  if (pct >= 12) return 'LOADING KEKE VEHICLES';
  return 'PREPARING KANO STREETS';
}

export function KanoArcadeBanner({
  loadPct,
  assetsReady,
  onSkip,
}: KanoArcadeBannerProps) {
  const [bgFailed, setBgFailed] = useState(false);
  const [mounted, setMounted] = useState(true);
  const [skipped, setSkipped] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [lineIndex, setLineIndex] = useState(0);
  const voiceSupported = useMemo(() => isHausaVoiceSupported(), []);

  // Pick one rotating authentic Hausa conversation per loading session
  const conversation = useMemo(() => getNextLoadingConversation(), []);
  const activeLine = conversation.lines[lineIndex % conversation.lines.length];
  const speakerMeta = SPEAKER_META[activeLine.speaker];
  const voiceTimerRef = useRef<number | null>(null);

  // Rotate conversation lines smoothly without blocking startup
  useEffect(() => {
    if (assetsReady || skipped) return;
    if (voiceTimerRef.current) {
      window.clearTimeout(voiceTimerRef.current);
      voiceTimerRef.current = null;
    }

    const advance = () => {
      setLineIndex((i) => (i + 1) % conversation.lines.length);
    };

    if (voiceEnabled && voiceSupported) {
      const ok = speakHausaLine(activeLine.hausa, {
        pitch: speakerMeta.pitch,
        rate: speakerMeta.rate,
        volume: 0.92,
        onEnd: () => {
          voiceTimerRef.current = window.setTimeout(advance, 420);
        },
      });
      if (ok) {
        // Fallback guard in case a browser never fires onend
        voiceTimerRef.current = window.setTimeout(advance, 4600);
        return () => {
          if (voiceTimerRef.current) window.clearTimeout(voiceTimerRef.current);
        };
      }
    }

    voiceTimerRef.current = window.setTimeout(advance, 2900);
    return () => {
      if (voiceTimerRef.current) window.clearTimeout(voiceTimerRef.current);
    };
  }, [
    activeLine.hausa,
    assetsReady,
    conversation.lines.length,
    lineIndex,
    skipped,
    speakerMeta.pitch,
    speakerMeta.rate,
    voiceEnabled,
    voiceSupported,
  ]);

  useEffect(() => {
    if (!assetsReady && !skipped) {
      setMounted(true);
      return;
    }
    stopHausaSpeech();
    const timer = window.setTimeout(() => setMounted(false), 480);
    return () => window.clearTimeout(timer);
  }, [assetsReady, skipped]);

  useEffect(() => {
    return () => {
      stopHausaSpeech();
      if (voiceTimerRef.current) window.clearTimeout(voiceTimerRef.current);
    };
  }, []);

  if (!mounted) return null;

  const pct = Math.max(0, Math.min(100, Math.round(assetsReady ? 100 : loadPct)));
  const filledSeats = Math.min(5, Math.floor((pct / 100) * 5) + (pct > 6 ? 1 : 0));
  const stageLabel = getBootStageLabel(pct);
  const fadingOut = assetsReady || skipped;

  const handleToggleVoice = () => {
    if (voiceEnabled) {
      stopHausaSpeech();
      setVoiceEnabled(false);
    } else {
      setVoiceEnabled(true);
      speakHausaLine(activeLine.hausa, {
        pitch: speakerMeta.pitch,
        rate: speakerMeta.rate,
        volume: 0.92,
      });
    }
  };

  const handleSkip = () => {
    stopHausaSpeech();
    setSkipped(true);
    onSkip?.();
  };

  return (
    <div
      className={`fixed inset-0 z-50 w-full h-[100dvh] overflow-hidden select-none transition-all duration-500 ease-out ${
        fadingOut ? 'opacity-0 scale-[1.02] pointer-events-none' : 'opacity-100 scale-100 pointer-events-auto'
      }`}
      style={{ backgroundColor: '#09070c' }}
      role="status"
      aria-live="polite"
      aria-label={`Loading Kano Run ${pct}%`}
    >
      {/* Full-Viewport Key Art with subtle morning parallax pan */}
      {!bgFailed ? (
        <img
          src="/src/assets/images/kano_arcade_splash_bg_1798618527929.jpg"
          alt="Early morning in Kano — Keke Napep preparing for the hustle"
          referrerPolicy="no-referrer"
          decoding="async"
          fetchPriority="high"
          onError={() => setBgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover object-[50%_24%] sm:object-center arcade-bg-pan"
        />
      ) : (
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, #1b1124 0%, #7c2d12 48%, #f59e0b 78%, #1e130c 100%)',
          }}
        />
      )}

      {/* Early-morning Sahel warm sunrise + crisp atmospheric vignette */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 50% 40%, transparent 28%, rgba(9,7,14,0.72) 100%), linear-gradient(125deg, rgba(251,146,60,0.2) 0%, transparent 45%, rgba(56,189,248,0.12) 100%)',
        }}
        aria-hidden="true"
      />

      {/* Volumetric sunbeam sweep */}
      <div
        className="loading-sunbeam absolute -inset-y-24 left-1/4 w-56 sm:w-96 bg-gradient-to-r from-transparent via-[#fef08a]/20 to-transparent blur-2xl pointer-events-none"
        aria-hidden="true"
      />

      {/* Floating sunlit dust motes */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
        {SUN_MOTES.map((m, idx) => (
          <span
            key={idx}
            className="loading-mote absolute rounded-full bg-[#fef08a] shadow-[0_0_10px_#fde047]"
            style={{
              left: m.left,
              top: m.top,
              width: m.size,
              height: m.size,
              animationDelay: m.delay,
              animationDuration: m.duration,
            }}
          />
        ))}
      </div>

      {/* Lightweight Animated Early-Morning Kano Street Silhouette Strip (no second WebGL world!) */}
      <div
        className="absolute inset-x-0 bottom-[184px] sm:bottom-[198px] h-14 sm:h-16 pointer-events-none overflow-hidden opacity-90"
        aria-hidden="true"
      >
        {/* Subtle Kano horizon & Dala Hill / minaret skyline */}
        <svg
          viewBox="0 0 1200 72"
          preserveAspectRatio="none"
          className="absolute inset-x-0 bottom-0 w-full h-full text-[#140e0b]/70"
        >
          <path
            d="M0 72 L0 54 Q110 26 220 50 L290 50 L290 36 L340 36 L340 50 L460 50 Q510 18 560 50 L620 50 L620 26 L636 10 L652 26 L652 50 L820 50 L820 34 L890 34 L890 50 L980 50 Q1060 28 1140 50 L1200 50 L1200 72 Z"
            fill="currentColor"
          />
          <rect x="0" y="64" width="1200" height="8" fill="#1e1712" />
        </svg>

        {/* Animated Keke Napep silhouette cruising gently across the dawn road */}
        <div
          className="absolute bottom-1 left-0 flex items-center"
          style={{
            animation: 'kanoRoadCruise 14s linear infinite',
          }}
        >
          <svg width="78" height="44" viewBox="0 0 78 44" className="drop-shadow-[0_2px_8px_rgba(251,191,36,0.5)]">
            {/* Warm headlight beam */}
            <polygon points="62,24 78,18 78,34" fill="rgba(254,240,138,0.34)" />
            {/* Canopy */}
            <path d="M12 20 Q16 6 38 6 L54 8 Q60 12 61 20 Z" fill="#f59e0b" />
            {/* Windshield */}
            <path d="M46 10 L56 12 L59 20 L46 20 Z" fill="#bae6fd" opacity="0.88" />
            {/* Body */}
            <rect x="8" y="20" width="54" height="14" rx="4" fill="#059669" />
            <rect x="10" y="24" width="48" height="3" fill="#fde047" />
            {/* Headlight */}
            <circle cx="62" cy="24" r="3" fill="#fef08a" />
            {/* Rotating Wheels */}
            <g style={{ transformOrigin: '18px 35px', animation: 'spin 0.9s linear infinite' }}>
              <circle cx="18" cy="35" r="7" fill="#0f172a" stroke="#94a3b8" strokeWidth="1.5" />
              <line x1="18" y1="29" x2="18" y2="41" stroke="#fde047" strokeWidth="1" />
            </g>
            <g style={{ transformOrigin: '54px 35px', animation: 'spin 0.9s linear infinite' }}>
              <circle cx="54" cy="35" r="7" fill="#0f172a" stroke="#94a3b8" strokeWidth="1.5" />
              <line x1="54" y1="29" x2="54" y2="41" stroke="#fde047" strokeWidth="1" />
            </g>
          </svg>
        </div>
      </div>

      {/* Inline keyframe for smooth road cruise */}
      <style>{`
        @keyframes kanoRoadCruise {
          0% { transform: translateX(-90px); }
          100% { transform: translateX(calc(100vw + 90px)); }
        }
      `}</style>

      {/* Precision hairline corner brackets */}
      <div className="absolute inset-3 sm:inset-5 pointer-events-none z-10" aria-hidden="true">
        <span className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-[#fbbf24]/70" />
        <span className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-[#38bdf8]/70" />
        <span className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-[#34d399]/70" />
        <span className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-[#fbbf24]/70" />
      </div>

      {/* Top & bottom readability scrims */}
      <div className="absolute inset-x-0 top-0 h-40 sm:h-44 bg-gradient-to-b from-[#07050a]/90 via-[#07050a]/48 to-transparent pointer-events-none" />
      <div className="absolute inset-x-0 bottom-0 h-64 sm:h-72 bg-gradient-to-t from-[#07050a]/97 via-[#07050a]/88 to-transparent pointer-events-none" />

      {/* Responsive Header — RuffNeck Entertainment Presents / Kano Run / The Hustle of Life */}
      <header
        className="absolute inset-x-0 top-0 z-20 flex flex-col sm:flex-row items-center sm:items-start justify-between gap-2 px-5 sm:px-10"
        style={{ paddingTop: 'max(1.05rem, env(safe-area-inset-top))' }}
      >
        <div className="shrink-0 pointer-events-none">
          <div className="text-center sm:text-left text-[9.5px] sm:text-[10.5px] font-extrabold tracking-[0.22em] uppercase text-[#fef08a] mb-0.5 drop-shadow">
            RuffNeck Entertainment Presents
          </div>
          <svg
            viewBox="0 0 360 110"
            className="w-[186px] sm:w-[252px] md:w-[292px] h-auto drop-shadow-[0_8px_22px_rgba(0,0,0,0.9)]"
            role="img"
            aria-label="Kano Run: The Hustle of Life"
          >
            <defs>
              <linearGradient id="krViceGold" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#fef9c3" />
                <stop offset="48%" stopColor="#fbbf24" />
                <stop offset="100%" stopColor="#f97316" />
              </linearGradient>
              <linearGradient id="krChrome" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="52%" stopColor="#e2e8f0" />
                <stop offset="100%" stopColor="#94a3b8" />
              </linearGradient>
            </defs>
            <text
              x="10"
              y="72"
              fontFamily="Barlow Condensed, system-ui, sans-serif"
              fontWeight="900"
              fontStyle="italic"
              fontSize="76"
              fill="#09070c"
              stroke="#09070c"
              strokeWidth="16"
              strokeLinejoin="round"
            >
              KANO
            </text>
            <text
              x="196"
              y="72"
              fontFamily="Barlow Condensed, system-ui, sans-serif"
              fontWeight="900"
              fontStyle="italic"
              fontSize="70"
              fill="#09070c"
              stroke="#09070c"
              strokeWidth="14"
              strokeLinejoin="round"
            >
              RUN
            </text>
            <text
              x="8"
              y="68"
              fontFamily="Barlow Condensed, system-ui, sans-serif"
              fontWeight="900"
              fontStyle="italic"
              fontSize="76"
              fill="url(#krViceGold)"
              stroke="#451a03"
              strokeWidth="2.8"
              strokeLinejoin="round"
            >
              KANO
            </text>
            <text
              x="194"
              y="68"
              fontFamily="Barlow Condensed, system-ui, sans-serif"
              fontWeight="900"
              fontStyle="italic"
              fontSize="70"
              fill="url(#krChrome)"
              stroke="#0f172a"
              strokeWidth="2.4"
              strokeLinejoin="round"
            >
              RUN
            </text>
            <rect x="10" y="80" width="230" height="21" rx="4" fill="#09131c" stroke="#fbbf24" strokeWidth="1.6" />
            <text
              x="125"
              y="95"
              textAnchor="middle"
              fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
              fontWeight="800"
              fontSize="10.4"
              letterSpacing="2.0"
              fill="#fef08a"
            >
              THE HUSTLE OF LIFE · 3D
            </text>
          </svg>
        </div>

        {/* Audio unlock + Skip controls (never blocks loading!) */}
        <div className="flex items-center gap-2">
          {voiceSupported && (
            <button
              type="button"
              onClick={handleToggleVoice}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10.5px] sm:text-xs font-extrabold border transition-colors shadow-lg ${
                voiceEnabled
                  ? 'bg-[#10b981] text-[#052e16] border-[#6ee7b7]'
                  : 'bg-[#0f172a]/90 text-[#fef08a] border-[#fbbf24]/60 hover:bg-[#1e293b]'
              }`}
            >
              {voiceEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span className="whitespace-nowrap">
                {voiceEnabled ? 'Hausa Voices On' : 'Enable Hausa Street Voices'}
              </span>
            </button>
          )}
          {pct >= 92 && (
            <button
              type="button"
              onClick={handleSkip}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10.5px] sm:text-xs font-bold bg-white/15 hover:bg-white/25 text-white border border-white/25"
            >
              <FastForward className="w-3.5 h-3.5" />
              Skip
            </button>
          )}
        </div>
      </header>

      {/* Bottom Cinematic Hausa Conversation & Real Loading Progress Dock */}
      <footer
        className="absolute inset-x-0 bottom-0 z-20 px-4 sm:px-10"
        style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
      >
        <div className="max-w-4xl mx-auto flex flex-col gap-2.5">
          {/* Live Hausa Street Dialogue Card */}
          <div className="rounded-xl bg-[#0d0a12]/82 border border-white/12 px-3.5 py-2.5 backdrop-blur-sm">
            <div className="flex items-center justify-between gap-2 mb-1">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="text-[9.5px] font-black uppercase tracking-[0.14em] px-1.5 py-0.5 rounded shrink-0"
                  style={{
                    backgroundColor: `${speakerMeta.color}24`,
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
            <p
              key={`${conversation.id}-${lineIndex}`}
              className="loading-tip-in text-sm sm:text-[15px] font-extrabold text-[#fef9c3] leading-snug"
            >
              “{activeLine.hausa}”
            </p>
            <p className="text-[11px] sm:text-xs text-[#e2e8f0]/80 leading-snug mt-0.5">
              {activeLine.english}
            </p>
          </div>

          {/* Honest Measurable Stage + Real Percentage */}
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0 flex-1 inline-flex items-center gap-1.5 text-[10px] sm:text-xs font-black tracking-[0.14em] text-[#f8fafc] uppercase">
              <span className="w-1.5 h-1.5 rounded-full bg-[#34d399] animate-pulse shrink-0" />
              <span className="truncate">{stageLabel}</span>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <div className="hidden sm:flex items-center gap-1" aria-label={`${filledSeats} of 5 seats ready`}>
                <Users className="w-3.5 h-3.5 text-[#34d399] mr-0.5" />
                {[0, 1, 2, 3, 4].map((idx) => (
                  <span
                    key={idx}
                    className={`w-1.5 h-1.5 rounded-full transition-colors duration-300 ${
                      idx < filledSeats ? 'bg-[#34d399]' : 'bg-white/25'
                    }`}
                  />
                ))}
              </div>
              <span className="font-mono-num text-xl sm:text-2xl font-black tracking-tight text-[#fef08a] leading-none">
                {pct}%
              </span>
            </div>
          </div>

          {/* Progress Rail */}
          <div className="relative w-full h-1.5 sm:h-2 rounded-full bg-white/15 overflow-hidden">
            <div
              className="relative h-full rounded-full bg-gradient-to-r from-[#34d399] via-[#fde047] to-[#fb923c] transition-all duration-200 ease-out overflow-hidden shadow-[0_0_12px_rgba(251,191,36,0.65)]"
              style={{ width: `${pct}%` }}
            >
              <span
                className="loading-sheen absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/80 to-transparent"
                aria-hidden="true"
              />
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
