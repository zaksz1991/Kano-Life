import { useEffect, useState, type FormEvent } from 'react';
import { Cloud, LogOut, MapPin, Play, User, X } from 'lucide-react';
import { renderAvatarPortraits } from '../game/avatarPortraits';
import { DRIVER_AVATARS, NIGERIA_LOCATION_SUGGESTIONS } from '../game/data';
import type { DriverAvatarId, NaijaCulture } from '../game/types';

interface DriverProfileModalProps {
  initialName: string;
  initialLocation: string;
  initialTribe: NaijaCulture;
  initialAvatar?: DriverAvatarId;
  isEditMode?: boolean;
  cloudUserName?: string | null;
  cloudBusy?: boolean;
  onSignInGoogle: () => void;
  onSignOutGoogle: () => void;
  onSubmit: (profile: {
    name: string;
    location: string;
    tribe: NaijaCulture;
    avatar: DriverAvatarId;
  }) => void;
  onClose?: () => void;
}

const TRIBES: Array<{ id: NaijaCulture; greeting: string; color: string }> = [
  { id: 'Hausa', greeting: 'Barka da Zuwa', color: '#10b981' },
  { id: 'Yoruba', greeting: 'Ẹ Káàbọ̀', color: '#f59e0b' },
  { id: 'Igbo', greeting: 'Nnọọ', color: '#38bdf8' },
];

export function DriverProfileModal({
  initialName,
  initialLocation,
  initialTribe,
  initialAvatar = 'hausa-man',
  isEditMode = false,
  cloudUserName,
  cloudBusy = false,
  onSignInGoogle,
  onSignOutGoogle,
  onSubmit,
  onClose,
}: DriverProfileModalProps) {
  const [name, setName] = useState(initialName);
  const [location, setLocation] = useState(initialLocation);
  const [tribe, setTribe] = useState<NaijaCulture>(initialTribe || 'Hausa');
  const [avatar, setAvatar] = useState<DriverAvatarId>(initialAvatar || 'hausa-man');
  const [portraits, setPortraits] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  useEffect(() => {
    const cancel = renderAvatarPortraits(DRIVER_AVATARS, (id, dataUrl) => {
      setPortraits((prev) => (prev[id] === dataUrl ? prev : { ...prev, [id]: dataUrl }));
    });
    return cancel;
  }, []);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim().replace(/\s+/g, ' ').slice(0, 40);
    const cleanLoc = location.trim().replace(/\s+/g, ' ').slice(0, 60);
    if (!cleanName) {
      setError('Please enter your driver name to start.');
      return;
    }
    if (!cleanLoc) {
      setError('Please enter or pick your location.');
      return;
    }
    setError('');
    onSubmit({ name: cleanName, location: cleanLoc, tribe, avatar });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="driver-profile-heading"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#160f0b] border border-[#f59e0b]/55 p-5 sm:p-6 space-y-4 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="driver-profile-heading" className="font-display text-2xl sm:text-3xl font-extrabold text-[#f7f2e8]">
              {isEditMode ? 'Driver Profile' : 'Enter Driver Details'}
            </h2>
            <p className="text-xs text-[#f7f2e8]/70 mt-0.5">
              Saved with your achievements, game resume, and Naija Challenge leaderboard.
            </p>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close profile dialog"
              className="w-9 h-9 flex items-center justify-center rounded-xl border border-[var(--border-hairline)] text-[#f7f2e8] hover:bg-[#f7f2e8]/10 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <label className="block space-y-1.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#fde68a]">
            <User className="w-3.5 h-3.5" />
            Driver Name
          </span>
          <input
            type="text"
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Hassan, Amina, Tunde, Chinedu"
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#241811] border border-[#f7f2e8]/20 text-sm text-[#f7f2e8] placeholder:text-[#f7f2e8]/40 focus:outline-none focus:border-[#f59e0b]"
          />
        </label>

        <div className="space-y-1.5">
          <label className="block space-y-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#fde68a]">
              <MapPin className="w-3.5 h-3.5" />
              Your Location (City / LGA)
            </span>
            <input
              type="text"
              maxLength={60}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Kano Municipal, Sabon Gari, Lagos"
              list="kano-location-options"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#241811] border border-[#f7f2e8]/20 text-sm text-[#f7f2e8] placeholder:text-[#f7f2e8]/40 focus:outline-none focus:border-[#f59e0b]"
            />
            <datalist id="kano-location-options">
              {NIGERIA_LOCATION_SUGGESTIONS.map((loc) => (
                <option key={loc} value={loc} />
              ))}
            </datalist>
          </label>
          <div className="flex flex-wrap gap-1.5">
            {['Kano Municipal', 'Sabon Gari, Kano', 'Zoo Road, Kano', 'Lagos', 'Abuja', 'Enugu'].map((loc) => (
              <button
                key={loc}
                type="button"
                onClick={() => setLocation(loc)}
                className="px-2.5 py-1 rounded-lg text-[10px] font-semibold bg-[#241811] border border-[#f7f2e8]/15 text-[#f7f2e8]/80 hover:border-[#f59e0b]"
              >
                {loc}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-semibold text-[#fde68a]">
            Naija Challenge Tribe
          </span>
          <div className="grid grid-cols-3 gap-2">
            {TRIBES.map((tr) => {
              const active = tribe === tr.id;
              return (
                <button
                  key={tr.id}
                  type="button"
                  onClick={() => setTribe(tr.id)}
                  className="p-2.5 rounded-xl border text-center transition-colors"
                  style={{
                    backgroundColor: active ? tr.color : '#241811',
                    borderColor: active ? tr.color : 'rgba(247,242,232,0.18)',
                    color: active ? '#120d0a' : '#f7f2e8',
                  }}
                >
                  <div className="text-xs font-extrabold">{tr.id}</div>
                  <div className="text-[9px] opacity-85 truncate">{tr.greeting}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="block text-xs font-semibold text-[#fde68a]">
              Driver Avatar (Male 70% · Female 30%)
            </span>
            <span className="text-[10px] text-[#f7f2e8]/65">7 Male · 3 Female</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {DRIVER_AVATARS.map((av) => {
              const active = avatar === av.id;
              const pic = portraits[av.id];
              return (
                <button
                  key={av.id}
                  type="button"
                  onClick={() => setAvatar(av.id)}
                  className="p-2 rounded-xl border text-left transition-colors flex flex-col items-center gap-1.5"
                  style={{
                    backgroundColor: active ? `${av.accentHex}2a` : '#241811',
                    borderColor: active ? av.accentHex : 'rgba(247,242,232,0.18)',
                  }}
                >
                  <div
                    className="relative w-16 h-16 rounded-xl overflow-hidden border flex items-center justify-center shrink-0"
                    style={{
                      background: `radial-gradient(circle at 50% 35%, ${av.accentHex}44, #140e0a 78%)`,
                      borderColor: active ? av.accentHex : 'rgba(255,255,255,0.14)',
                    }}
                  >
                    {pic ? (
                      <img
                        src={pic}
                        alt={av.label}
                        className="w-full h-full object-contain scale-110"
                        draggable={false}
                      />
                    ) : (
                      <User className="w-7 h-7" style={{ color: av.accentHex }} />
                    )}
                    <span
                      className="absolute bottom-0.5 right-0.5 px-1 py-0.2 rounded text-[8px] font-extrabold text-[#120d0a]"
                      style={{
                        backgroundColor: av.gender === 'Female' ? '#f472b6' : '#38bdf8',
                      }}
                    >
                      {av.gender === 'Female' ? 'F' : 'M'}
                    </span>
                  </div>
                  <div className="w-full text-center">
                    <div className="text-[11px] font-bold text-[#f7f2e8] truncate">
                      {av.label}
                    </div>
                    <div className="text-[9px] text-[#f7f2e8]/65 truncate">
                      {av.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <p className="text-xs font-semibold text-[#fca5a5] bg-[#450a0a]/80 border border-[#ef4444]/60 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <button
          type="submit"
          className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#f59e0b] text-[#120d0a] font-display text-lg font-extrabold hover:bg-[#fbbf24]"
        >
          <Play className="w-4 h-4 fill-current" />
          {isEditMode ? 'Save Driver Profile' : 'Save & Start Driving'}
        </button>

        <div className="pt-3 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2">
          {cloudUserName ? (
            <>
              <div className="flex items-center gap-1.5 text-[11px] text-[#34d399] font-semibold min-w-0">
                <Cloud className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Cloud synced: {cloudUserName}</span>
              </div>
              <button
                type="button"
                onClick={onSignOutGoogle}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#f7f2e8]/20 text-[10px] font-semibold text-[#f7f2e8]/80 hover:bg-[#f7f2e8]/10 shrink-0"
              >
                <LogOut className="w-3 h-3" />
                Sign Out
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={cloudBusy}
              onClick={onSignInGoogle}
              className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#241811] border border-[#f7f2e8]/20 text-xs font-semibold text-[#f7f2e8] hover:border-[#f59e0b] disabled:opacity-50"
            >
              <Cloud className="w-4 h-4 text-[#38bdf8]" />
              {cloudBusy ? 'Connecting...' : 'Optional: Sign in with Google for Cloud Save & Global Top 3'}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
