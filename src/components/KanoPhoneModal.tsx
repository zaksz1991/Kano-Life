import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CloudLightning,
  CloudRain,
  Heart,
  Newspaper,
  Phone,
  PhoneCall,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
  Wallet,
  Wind,
  X,
} from 'lucide-react';
import { formatNaira } from '../game/data';
import type { CareerSave, HudSnapshot, LifeScenario } from '../game/types';

interface KanoPhoneModalProps {
  save: CareerSave;
  hud: HudSnapshot;
  onClose: () => void;
  onTriggerCall: (category?: LifeScenario['category']) => void;
  onOpenLife: () => void;
}

interface StreetNewsItem {
  id: string;
  tag: 'MUHIYI' | 'KAROTA' | 'WEATHER' | 'MARKET' | 'FAMILY';
  headline: string;
  body: string;
  accent: string;
  actionLabel: string;
  category: LifeScenario['category'];
}

interface SpeedDialItem {
  id: string;
  name: string;
  subtitle: string;
  category: LifeScenario['category'];
  accent: string;
  icon: 'family' | 'security' | 'karota' | 'market' | 'economy' | 'street';
}

const SPEED_DIAL: SpeedDialItem[] = [
  {
    id: 'dial-home',
    name: 'Home & Family',
    subtitle: 'Mama · Amina · Updates',
    category: 'Family',
    accent: '#f472b6',
    icon: 'family',
  },
  {
    id: 'dial-muhiyi',
    name: 'Muhiyi Watch',
    subtitle: 'Snatchers & Night Alert',
    category: 'Security',
    accent: '#fb7185',
    icon: 'security',
  },
  {
    id: 'dial-karota',
    name: 'KAROTA Line',
    subtitle: 'Checkpoint & Permit',
    category: 'KAROTA',
    accent: '#fbbf24',
    icon: 'karota',
  },
  {
    id: 'dial-market',
    name: 'Market Traders',
    subtitle: 'Kurmi & Owambe Rides',
    category: 'Passenger',
    accent: '#34d399',
    icon: 'market',
  },
  {
    id: 'dial-economy',
    name: 'Adashi & Fuel',
    subtitle: 'Union · Fuel · Savings',
    category: 'Economy',
    accent: '#38bdf8',
    icon: 'economy',
  },
  {
    id: 'dial-street',
    name: 'Road Hotline',
    subtitle: 'Breakdowns & Rush',
    category: 'Street',
    accent: '#fb923c',
    icon: 'street',
  },
];

export function KanoPhoneModal({
  save,
  hud,
  onClose,
  onTriggerCall,
  onOpenLife,
}: KanoPhoneModalProps) {
  const [tab, setTab] = useState<'NEWS' | 'CALLS' | 'WALLET'>('NEWS');

  const newsFeed = useMemo<StreetNewsItem[]>(() => {
    const items: StreetNewsItem[] = [];

    if (hud.weather === 'HARMATTAN') {
      items.push({
        id: 'wx-harmattan',
        tag: 'WEATHER',
        headline: 'Harmattan Dust Advisory Across Kano',
        body: 'Heavy Sahara winds reducing visibility around Zoo Road & Dawanau. Surge fares boosted +15%!',
        accent: '#f59e0b',
        actionLabel: 'Drive Dust Event',
        category: 'Street',
      });
    } else if (hud.weather === 'RAIN' || hud.weather === 'STORM') {
      items.push({
        id: 'wx-rain',
        tag: 'WEATHER',
        headline: hud.weather === 'STORM' ? 'Flash Damina Storm Alert' : 'Wet Asphalt Caution',
        body:
          hud.weather === 'STORM'
            ? 'Thunderstorm active with lightning & puddles. Ease off braking and earn +30% surge fares.'
            : 'Light tropical rain cooling Keke engines faster. Slippery turns — earn +20% surge fares.',
        accent: hud.weather === 'STORM' ? '#a78bfa' : '#38bdf8',
        actionLabel: 'Check Road Alert',
        category: 'Street',
      });
    } else {
      items.push({
        id: 'wx-clear',
        tag: 'WEATHER',
        headline: 'Clear Sahel Skies — Smooth Traffic',
        body: 'Great road grip along Ahmadu Bello Way and Bompai corridor. Ideal time for multi-drop combos.',
        accent: '#fde047',
        actionLabel: 'Trigger Street Moment',
        category: 'Street',
      });
    }

    if (hud.ticketCount > 0) {
      items.push({
        id: 'karota-heat',
        tag: 'KAROTA',
        headline: `Active Citation Watch (${hud.ticketCount}/3)`,
        body: 'Stop cleanly at red lights and avoid middle-lane parking to dodge KAROTA impoundment.',
        accent: '#f87171',
        actionLabel: 'Handle Checkpoint',
        category: 'KAROTA',
      });
    } else {
      items.push({
        id: 'karota-ok',
        tag: 'KAROTA',
        headline: 'Clean Driver Record Today',
        body: 'Officers at Kofar Nassarawa & Sabon Gari are rewarding compliant Kekes with smooth passage.',
        accent: '#34d399',
        actionLabel: 'Meet Officer',
        category: 'KAROTA',
      });
    }

    items.push(
      {
        id: 'muhiyi-news',
        tag: 'MUHIYI',
        headline: 'Muhiyi Patrol Update — Phone Snatching Watch',
        body: 'Keep side curtains alert near crowded junctions after dusk. Steering clear of Yan Daba touts protects tips.',
        accent: '#fb7185',
        actionLabel: 'Respond to Alert',
        category: 'Security',
      },
      {
        id: 'market-rush',
        tag: 'MARKET',
        headline: 'Peak Rush at Kurmi & Singa Markets',
        body: 'Traders heading to Dawanau, Kantin Kwari, and Sabon Gari are paying higher tips for smooth rides.',
        accent: '#fbbf24',
        actionLabel: 'Take Market Offer',
        category: 'Passenger',
      },
      {
        id: 'family-note',
        tag: 'FAMILY',
        headline: `Day ${hud.dayNumber} Check-In`,
        body: save.familyPaidToday
          ? 'Home upkeep settled today. Keep mood high for bonus ratings.'
          : 'Stay close with family & girlfriends and answer home calls to keep morale strong.',
        accent: '#f472b6',
        actionLabel: 'Call Home',
        category: 'Family',
      },
    );

    return items;
  }, [hud.weather, hud.ticketCount, hud.dayNumber, save.familyPaidToday]);

  const dailyPct = Math.min(100, Math.round((hud.dailyEarnings / (hud.dailyBalanceTarget ?? 3500)) * 100));

  const fireEvent = (category?: LifeScenario['category']) => {
    onClose();
    onTriggerCall(category);
  };

  const renderDialIcon = (kind: SpeedDialItem['icon'], color: string) => {
    switch (kind) {
      case 'family':
        return <Heart className="w-4 h-4 shrink-0" style={{ color }} />;
      case 'security':
        return <ShieldAlert className="w-4 h-4 shrink-0" style={{ color }} />;
      case 'karota':
        return <ShieldCheck className="w-4 h-4 shrink-0" style={{ color }} />;
      case 'market':
        return <Users className="w-4 h-4 shrink-0" style={{ color }} />;
      case 'economy':
        return <Wallet className="w-4 h-4 shrink-0" style={{ color }} />;
      default:
        return <AlertTriangle className="w-4 h-4 shrink-0" style={{ color }} />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:justify-end p-3 sm:p-5 bg-[#05080f]/55"
      onClick={onClose}
    >
      {/* Crisp Titanium Kano Driver Smartphone Frame (zero backdrop-blur over WebGL) */}
      <div
        className="w-full max-w-[344px] rounded-[28px] border-[3px] border-[#3d3026] bg-[#100c09] shadow-[0_24px_60px_rgba(0,0,0,0.75)] overflow-hidden text-[#f7f2e8]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Phone Status Bar & Speaker Notch */}
        <div className="px-4 pt-2.5 pb-2 bg-[#1a130e] border-b border-[#f7f2e8]/10">
          <div className="w-14 h-1 rounded-full bg-[#f7f2e8]/20 mx-auto mb-2" />
          <div className="flex items-center justify-between text-[10px] font-mono-num text-[#f7f2e8]/75">
            <span>{hud.clockLabel} · KANO 4G</span>
            <span className="inline-flex items-center gap-1">
              {hud.weather === 'HARMATTAN' ? (
                <Wind className="w-3 h-3 text-[#f59e0b]" />
              ) : hud.weather === 'RAIN' ? (
                <CloudRain className="w-3 h-3 text-[#38bdf8]" />
              ) : hud.weather === 'STORM' ? (
                <CloudLightning className="w-3 h-3 text-[#c4b5fd]" />
              ) : (
                <Sun className="w-3 h-3 text-[#fde047]" />
              )}
              {hud.weatherLabel}
            </span>
          </div>
          <div className="flex items-center justify-between mt-1.5">
            <div>
              <h2 className="text-sm font-extrabold tracking-tight text-white">Kano Hustler Phone</h2>
              <p className="text-[10px] text-[#fde68a]/75">Calls · Muhiyi News · Quick Events</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close phone"
              className="w-8 h-8 rounded-full bg-[#f7f2e8]/10 hover:bg-[#f7f2e8]/20 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Phone Screen Body */}
        <div className="p-3 h-[372px] overflow-y-auto space-y-2.5">
          {tab === 'NEWS' && (
            <>
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#fbbf24]">
                  <Bell className="w-3 h-3" />
                  Live Kano Dispatch Feed
                </div>
                <button
                  type="button"
                  onClick={() => fireEvent()}
                  className="text-[10px] font-bold text-[#34d399] hover:text-[#6ee7b7]"
                >
                  Trigger Event
                </button>
              </div>
              {newsFeed.map((item) => (
                <div
                  key={item.id}
                  className="p-2.5 rounded-xl bg-[#1a1410] border border-[#f7f2e8]/10 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-[9px] font-black uppercase tracking-wider"
                      style={{ color: item.accent }}
                    >
                      {item.tag}
                    </span>
                    <span className="text-[9px] text-[#f7f2e8]/45">Live</span>
                  </div>
                  <div className="text-xs font-bold text-white leading-snug">{item.headline}</div>
                  <p className="text-[11px] text-[#f7f2e8]/72 leading-snug">{item.body}</p>
                  <button
                    type="button"
                    onClick={() => fireEvent(item.category)}
                    className="w-full min-h-[32px] rounded-lg bg-[#261c15] hover:bg-[#33261d] border text-[10px] font-bold text-[#fde68a] transition-colors"
                    style={{ borderColor: `${item.accent}55` }}
                  >
                    {item.actionLabel}
                  </button>
                </div>
              ))}
            </>
          )}

          {tab === 'CALLS' && (
            <div className="space-y-2.5">
              <div className="p-3 rounded-xl bg-[#1e1510] border border-[#f59e0b]/40 text-center">
                <div className="w-10 h-10 rounded-full bg-[#10b981]/20 border border-[#34d399]/60 flex items-center justify-center mx-auto mb-1.5">
                  <PhoneCall className="w-5 h-5 text-[#34d399]" />
                </div>
                <div className="text-xs font-bold text-white">Live Street &amp; Family Line</div>
                <p className="text-[11px] text-[#f7f2e8]/70 mt-0.5">
                  Tap any contact below to trigger an instant one-tap pop-up event while driving.
                </p>
                <button
                  type="button"
                  onClick={() => fireEvent()}
                  className="mt-2 w-full min-h-[38px] rounded-xl bg-[#10b981] hover:bg-[#34d399] text-[#052e16] font-extrabold text-xs transition-colors"
                >
                  Answer Random Live Call
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {SPEED_DIAL.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => fireEvent(item.category)}
                    className="p-2.5 rounded-xl bg-[#1a1410] hover:bg-[#261d17] border border-[#f7f2e8]/10 text-left transition-colors"
                  >
                    <div className="flex items-center gap-1.5 mb-1">
                      {renderDialIcon(item.icon, item.accent)}
                      <span className="text-[11px] font-bold text-white truncate">{item.name}</span>
                    </div>
                    <div className="text-[9.5px] text-[#f7f2e8]/60 leading-tight">{item.subtitle}</div>
                  </button>
                ))}
              </div>

              <div className="p-2.5 rounded-xl bg-[#1a1410] border border-[#f7f2e8]/10">
                <div className="text-[10px] font-bold text-[#f9a8d4] uppercase mb-1 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Relationships &amp; Home
                </div>
                <div className="text-[11px] text-[#f7f2e8]/80 space-y-0.5">
                  <div>Stage: <strong className="text-white">{save.relationshipStage || 'Single'}</strong></div>
                  <div>Mood: <strong className="text-white">{Math.round(save.mood)}%</strong> · Respect: <strong className="text-white">{Math.round(save.communityRespect)}%</strong></div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenLife();
                  }}
                  className="mt-2 w-full min-h-[34px] rounded-lg bg-[#2a1d15] hover:bg-[#38271c] border border-[#f9a8d4]/30 text-[11px] font-semibold text-[#fbcfe8]"
                >
                  Open My Life &amp; Contacts
                </button>
              </div>
            </div>
          )}

          {tab === 'WALLET' && (
            <div className="space-y-2.5">
              <div className="p-3 rounded-xl bg-gradient-to-br from-[#2b1f12] to-[#1a140f] border border-[#f59e0b]/45">
                <div className="text-[10px] uppercase tracking-wider text-[#fde68a]/80">Pocket Cash</div>
                <div className="font-mono-num text-2xl font-extrabold text-[#fbbf24]">
                  {formatNaira(hud.cash)}
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#93c5fd] mt-2 pt-2 border-t border-white/10">
                  <span>Bank / POS</span>
                  <span className="font-mono-num font-bold">{formatNaira(hud.bankBalance ?? 8000)}</span>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-[#1a1410] border border-[#f7f2e8]/10">
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="font-semibold text-white">Today&apos;s Owner Balance</span>
                  <span className="font-mono-num text-[#34d399] font-bold">{dailyPct}%</span>
                </div>
                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full bg-[#10b981] transition-all" style={{ width: `${dailyPct}%` }} />
                </div>
                <div className="text-[10px] text-[#f7f2e8]/65 mt-1 font-mono-num">
                  {formatNaira(hud.dailyEarnings)} / {formatNaira(hud.dailyBalanceTarget ?? 3500)}
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-[#1a1410] border border-[#f7f2e8]/10 grid grid-cols-2 gap-2 text-center">
                <div>
                  <div className="text-[9px] uppercase text-[#f7f2e8]/55">Surge</div>
                  <div className="font-mono-num text-sm font-bold text-[#fde047]">{hud.surgeMultiplier.toFixed(2)}x</div>
                </div>
                <div>
                  <div className="text-[9px] uppercase text-[#f7f2e8]/55">Trips Today</div>
                  <div className="font-mono-num text-sm font-bold text-white">{hud.runTrips}</div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => fireEvent('Economy')}
                className="w-full min-h-[38px] rounded-xl bg-[#1d4ed8]/25 hover:bg-[#1d4ed8]/40 border border-[#60a5fa]/45 text-xs font-bold text-[#bfdbfe]"
              >
                Check Adashi &amp; Economy Alerts
              </button>
            </div>
          )}
        </div>

        {/* Bottom Phone Navigation Tabs */}
        <div className="grid grid-cols-3 border-t border-[#f7f2e8]/12 bg-[#16100c]">
          <button
            type="button"
            onClick={() => setTab('NEWS')}
            className={`py-2.5 flex flex-col items-center gap-0.5 text-[10px] font-bold ${
              tab === 'NEWS' ? 'text-[#fbbf24]' : 'text-[#f7f2e8]/55'
            }`}
          >
            <Newspaper className="w-4 h-4" />
            News
          </button>
          <button
            type="button"
            onClick={() => setTab('CALLS')}
            className={`py-2.5 flex flex-col items-center gap-0.5 text-[10px] font-bold ${
              tab === 'CALLS' ? 'text-[#34d399]' : 'text-[#f7f2e8]/55'
            }`}
          >
            <Phone className="w-4 h-4" />
            Calls
          </button>
          <button
            type="button"
            onClick={() => setTab('WALLET')}
            className={`py-2.5 flex flex-col items-center gap-0.5 text-[10px] font-bold ${
              tab === 'WALLET' ? 'text-[#60a5fa]' : 'text-[#f7f2e8]/55'
            }`}
          >
            <Wallet className="w-4 h-4" />
            Wallet
          </button>
        </div>
      </div>
    </div>
  );
}
