import React, { useMemo, useState } from 'react';
import {
  Church,
  HeartHandshake,
  Home,
  MessageCircle,
  MoonStar,
  ShoppingBag,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import {
  ActiveLifeInteraction,
  CHURCH_ACTIONS,
  HOME_ACTIONS,
  HomeRoutineAction,
  KANO_SHOP_ITEMS,
  MOSQUE_ACTIONS,
  OpinionOption,
  PrayerAction,
  ShopItem,
} from '../game/lifePlaces';
import { formatNaira } from '../game/data';

export interface InteriorNeedsSnapshot {
  energy: number;
  hunger: number;
  thirst: number;
  hygiene: number;
  stress: number;
}

interface LifeInteractModalProps {
  interaction: ActiveLifeInteraction;
  cash: number;
  needs?: InteriorNeedsSnapshot;
  timeText?: string;
  onClose: () => void;
  onPrayer: (action: PrayerAction) => void;
  onBuyItem: (item: ShopItem) => void;
  onAnswerOpinion: (option: OpinionOption) => void;
  onHomeAction: (action: HomeRoutineAction) => void;
}

const HOME_ROOMS = ['All', 'Bedroom', 'Washroom', 'Kitchen', 'Family', 'Hustle'] as const;
const SHOP_CATEGORIES = ['All', 'Food', 'Style', 'Family', 'Hustle'] as const;

function NeedsStrip({ needs }: { needs?: InteriorNeedsSnapshot }) {
  if (!needs) return null;
  const rows = [
    { label: 'Energy', val: Math.round(needs.energy), color: '#fbbf24' },
    { label: 'Hunger', val: Math.round(needs.hunger), color: '#fb923c' },
    { label: 'Thirst', val: Math.round(needs.thirst), color: '#38bdf8' },
    { label: 'Clean', val: Math.round(needs.hygiene), color: '#34d399' },
  ];
  return (
    <div className="grid grid-cols-4 gap-1.5 px-3.5 py-2 bg-black/30 border-b border-white/10">
      {rows.map((r) => (
        <div key={r.label} className="min-w-0">
          <div className="flex items-center justify-between text-[9px] font-bold text-white/75 mb-0.5">
            <span>{r.label}</span>
            <span className="font-mono-num">{Math.max(0, Math.min(100, r.val))}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-white/12 overflow-hidden">
            <div
              className="h-full rounded-full transition-[width] duration-300"
              style={{
                width: `${Math.max(0, Math.min(100, r.val))}%`,
                backgroundColor: r.color,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export const LifeInteractModal: React.FC<LifeInteractModalProps> = ({
  interaction,
  cash,
  needs,
  timeText,
  onClose,
  onPrayer,
  onBuyItem,
  onAnswerOpinion,
  onHomeAction,
}) => {
  const [replyText, setReplyText] = useState<string | null>(null);
  const [boughtIds, setBoughtIds] = useState<string[]>([]);
  const [homeRoom, setHomeRoom] = useState<(typeof HOME_ROOMS)[number]>('All');
  const [shopCategory, setShopCategory] = useState<(typeof SHOP_CATEGORIES)[number]>('All');
  const [bargainedIds, setBargainedIds] = useState<Record<string, number>>({});
  const [worshipTab, setWorshipTab] = useState<'HALL' | 'COMMUNITY'>('HALL');

  const filteredHomeActions = useMemo(() => {
    if (homeRoom === 'All') return HOME_ACTIONS;
    return HOME_ACTIONS.filter((a) => a.room === homeRoom);
  }, [homeRoom]);

  const filteredShopItems = useMemo(() => {
    if (shopCategory === 'All') return KANO_SHOP_ITEMS;
    return KANO_SHOP_ITEMS.filter((i) => i.category === shopCategory);
  }, [shopCategory]);

  if (interaction.kind === 'HOME') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/70">
        <div className="w-full max-w-md max-h-[90dvh] flex flex-col rounded-2xl bg-[#110d17] border border-[#a855f7]/45 shadow-2xl overflow-hidden">
          <div className="relative px-4 py-3.5 bg-gradient-to-br from-[#3b1c63] via-[#241536] to-[#140c1f] border-b border-white/10">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#a855f7]/25 border border-[#d8b4fe]/40 flex items-center justify-center shrink-0">
                  <Home className="w-4.5 h-4.5 text-[#e9d5ff]" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-extrabold text-white truncate">
                    {interaction.place?.name || 'Your Compound (Home)'}
                  </h3>
                  <p className="text-[11px] text-[#e9d5ff]/80 truncate">
                    {timeText ? `${timeText} · ` : ''}Wallet {formatNaira(cash)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Leave home"
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[10.5px] text-[#d8b4fe]/75 mt-1.5">
              Cool mud-brick compound off the main road. Rest, freshen up, and plan tomorrow&apos;s hustle.
            </p>
          </div>

          <NeedsStrip needs={needs} />

          {/* Room selector tabs */}
          <div className="px-3 py-2 border-b border-white/10 flex items-center gap-1.5 overflow-x-auto bg-[#161020]">
            {HOME_ROOMS.map((room) => (
              <button
                key={room}
                type="button"
                onClick={() => setHomeRoom(room)}
                className={`px-2.5 py-1 rounded-lg text-[10.5px] font-extrabold whitespace-nowrap transition-colors ${
                  homeRoom === room
                    ? 'bg-[#c084fc] text-[#140a20]'
                    : 'bg-white/8 text-white/75 hover:bg-white/14'
                }`}
              >
                {room}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-2">
            {replyText && (
              <div className="p-2.5 rounded-xl bg-[#a855f7]/20 border border-[#c084fc]/45 text-xs text-[#f3e8ff]">
                {replyText}
              </div>
            )}

            {filteredHomeActions.map((act) => {
              const disabled = cash < act.cost;
              return (
                <button
                  key={act.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    onHomeAction(act);
                    setReplyText(act.reply);
                  }}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-colors flex items-center justify-between gap-2 ${
                    disabled
                      ? 'bg-white/5 border-white/10 text-white/40 cursor-not-allowed'
                      : act.wakeMorning
                        ? 'bg-[#581c87]/70 border-[#c084fc]/60 text-white hover:bg-[#6b21a8]/85'
                        : 'bg-white/6 border-white/14 text-white hover:bg-[#a855f7]/20'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-bold">{act.label}</span>
                      {act.room && (
                        <span className="text-[8.5px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/10 text-[#e9d5ff]/80">
                          {act.room}
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-white/72 mt-0.5">
                      +{act.energyGain}E
                      {act.hungerGain > 0 ? ` · +${act.hungerGain} Hunger` : ''}
                      {act.thirstGain > 0 ? ` · +${act.thirstGain} Thirst` : ''}
                      {act.hygieneGain > 0 ? ` · +${act.hygieneGain} Clean` : ''}
                      {act.karmaGain ? ` · +${act.karmaGain} Blessing` : ''}
                      {act.stressDelta < 0 ? ` · ${act.stressDelta} Stress` : ''}
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-extrabold shrink-0 ${
                      act.cashEarned ? 'text-[#6ee7b7]' : 'text-[#fde68a]'
                    }`}
                  >
                    {act.cashEarned
                      ? `+${formatNaira(act.cashEarned)}`
                      : act.cost === 0
                        ? 'Free'
                        : formatNaira(act.cost)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="p-3 border-t border-white/10 bg-[#0d0914]">
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 rounded-xl bg-white/12 hover:bg-white/20 text-xs font-extrabold text-white"
            >
              Step Outside to Keke
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (interaction.kind === 'MOSQUE' || interaction.kind === 'CHURCH') {
    const isMosque = interaction.kind === 'MOSQUE';
    const baseActions = isMosque ? MOSQUE_ACTIONS : CHURCH_ACTIONS;
    const filteredActions =
      worshipTab === 'HALL' ? baseActions.slice(0, 1) : baseActions.slice(1);
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/70">
        <div className="w-full max-w-md max-h-[90dvh] flex flex-col rounded-2xl bg-[#0e1118] border border-white/15 shadow-2xl overflow-hidden">
          <div
            className="px-4 py-3.5 border-b border-white/10"
            style={{
              background: isMosque
                ? 'linear-gradient(135deg, #064e3b 0%, #052e16 100%)'
                : 'linear-gradient(135deg, #075985 0%, #082f49 100%)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-black/25 border border-white/20 flex items-center justify-center shrink-0">
                  {isMosque ? (
                    <MoonStar className="w-4.5 h-4.5 text-[#6ee7b7]" />
                  ) : (
                    <Church className="w-4.5 h-4.5 text-[#7dd3fc]" />
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-extrabold text-white truncate">
                    {interaction.place?.name ||
                      (isMosque ? 'Emirate Central Mosque' : "St. George's Chapel")}
                  </h3>
                  <p className="text-[11px] text-white/75 truncate">
                    {timeText ? `${timeText} · ` : ''}Wallet {formatNaira(cash)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Leave sanctuary"
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[10.5px] text-white/80 mt-1.5">
              {isMosque
                ? 'Quiet arches, woven mats, and cool shade — restore peace between busy shifts.'
                : 'Warm hymns, fellowship benches, and calm reflection in the heart of Sabon Gari.'}
            </p>
          </div>

          <NeedsStrip needs={needs} />

          <div className="px-3 py-2 border-b border-white/10 flex items-center gap-1.5 bg-white/[0.03]">
            <button
              type="button"
              onClick={() => setWorshipTab('HALL')}
              className={`flex-1 py-1.5 rounded-lg text-[10.5px] font-extrabold transition-colors ${
                worshipTab === 'HALL'
                  ? isMosque
                    ? 'bg-[#34d399] text-[#052e16]'
                    : 'bg-[#38bdf8] text-[#082f49]'
                  : 'bg-white/8 text-white/75 hover:bg-white/14'
              }`}
            >
              {isMosque ? 'Prayer Hall' : 'Sanctuary'}
            </button>
            <button
              type="button"
              onClick={() => setWorshipTab('COMMUNITY')}
              className={`flex-1 py-1.5 rounded-lg text-[10.5px] font-extrabold transition-colors ${
                worshipTab === 'COMMUNITY'
                  ? isMosque
                    ? 'bg-[#34d399] text-[#052e16]'
                    : 'bg-[#38bdf8] text-[#082f49]'
                  : 'bg-white/8 text-white/75 hover:bg-white/14'
              }`}
            >
              {isMosque ? 'Courtyard & Elders' : 'Fellowship Hall'}
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
            {replyText && (
              <div className="p-3 rounded-xl bg-[#10b981]/18 border border-[#34d399]/40 text-xs text-[#d1fae5]">
                {replyText}
              </div>
            )}

            {filteredActions.map((act) => {
              const disabled = cash < act.cost;
              return (
                <button
                  key={act.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    onPrayer(act);
                    setReplyText(act.reply);
                  }}
                  className={`w-full text-left px-3.5 py-3 rounded-xl border transition-colors flex items-center justify-between gap-2 ${
                    disabled
                      ? 'bg-white/5 border-white/10 text-white/40 cursor-not-allowed'
                      : isMosque
                        ? 'bg-[#064e3b]/55 border-[#34d399]/35 text-white hover:bg-[#065f46]/80'
                        : 'bg-[#0c4a6e]/55 border-[#38bdf8]/35 text-white hover:bg-[#075985]/80'
                  }`}
                >
                  <div>
                    <div className="text-xs font-bold">{act.label}</div>
                    <div className="text-[10px] text-white/70 mt-0.5">
                      +{act.energyGain} Energy · +{act.moodGain} Peace · +{act.karmaGain} Karma
                    </div>
                  </div>
                  <HeartHandshake className="w-4.5 h-4.5 shrink-0 text-[#fde68a]" />
                </button>
              );
            })}
          </div>

          <div className="p-3 border-t border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 rounded-xl bg-white/12 hover:bg-white/20 text-xs font-extrabold text-white"
            >
              Step Back Outside
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (interaction.kind === 'SHOP') {
    const canBargain =
      Boolean(interaction.place?.id?.includes('kurmi')) ||
      Boolean(interaction.place?.id?.includes('sabon-gari'));

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/70">
        <div className="w-full max-w-lg rounded-2xl bg-[#11100e] border border-[#f59e0b]/40 shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col">
          <div className="px-4 py-3 bg-gradient-to-r from-[#3a260c] via-[#2a1d0c] to-[#1a130b] border-b border-white/10">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#f59e0b]/22 border border-[#fbbf24]/45 flex items-center justify-center shrink-0">
                  <ShoppingBag className="w-4.5 h-4.5 text-[#fbbf24]" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-extrabold text-white truncate">
                    {interaction.place?.name || 'Kano Market & Shop'}
                  </h3>
                  <p className="text-[11px] text-[#fde68a]/85 truncate">
                    Wallet: {formatNaira(cash)}
                    {canBargain ? ' · Bargaining open!' : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close shop"
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <NeedsStrip needs={needs} />

          {/* Category filter row */}
          <div className="px-3 py-2 border-b border-white/10 flex items-center gap-1.5 overflow-x-auto bg-[#171410]">
            {SHOP_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setShopCategory(cat)}
                className={`px-2.5 py-1 rounded-lg text-[10.5px] font-extrabold whitespace-nowrap transition-colors ${
                  shopCategory === cat
                    ? 'bg-[#fbbf24] text-[#120d0a]'
                    : 'bg-white/8 text-white/75 hover:bg-white/14'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {replyText && (
            <div className="mx-3 mt-2.5 p-2 rounded-xl bg-[#f59e0b]/18 border border-[#fbbf24]/40 text-[11px] text-[#fef08a]">
              {replyText}
            </div>
          )}

          <div className="p-3 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 flex-1">
            {filteredShopItems.map((item) => {
              const discountPct = bargainedIds[item.id] ?? 0;
              const finalPrice = Math.max(
                100,
                Math.round((item.price * (100 - discountPct)) / 100),
              );
              const affordable = cash >= finalPrice;
              const bought = boughtIds.includes(item.id);
              const alreadyBargained = item.id in bargainedIds;
              return (
                <div
                  key={item.id}
                  className="p-3 rounded-xl bg-white/[0.045] border border-white/10 flex flex-col justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white">{item.name}</span>
                      <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-[#f59e0b]/20 text-[#fde68a]">
                        {item.category}
                      </span>
                    </div>
                    <p className="text-[10px] text-white/70 mt-1 leading-snug">{item.desc}</p>
                    <p className="text-[10px] text-[#6ee7b7] mt-1 font-semibold">
                      +{item.energyGain}E · +{item.moodGain} Mood · +{item.respectGain} Resp
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {canBargain && !bought && !alreadyBargained && (
                      <button
                        type="button"
                        onClick={() => {
                          const disc = 10 + Math.floor(Math.random() * 9); // 10–18%
                          setBargainedIds((prev) => ({ ...prev, [item.id]: disc }));
                          setReplyText(
                            `“Dan Allah! For you my customer, I take ${disc}% off ${item.name}.”`,
                          );
                        }}
                        className="px-2 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-bold text-[#fde68a] border border-white/15 inline-flex items-center gap-1 shrink-0"
                      >
                        <Tag className="w-3 h-3" />
                        <span>Haggle</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!affordable}
                      onClick={() => {
                        onBuyItem({ ...item, price: finalPrice });
                        setBoughtIds((prev) => [...prev, item.id]);
                        setReplyText(
                          discountPct > 0
                            ? `Bought ${item.name} at ${discountPct}% discount — Na gode!`
                            : `Bought ${item.name} — Na gode!`,
                        );
                      }}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-extrabold transition-colors ${
                        bought
                          ? 'bg-[#059669] text-white'
                          : affordable
                            ? 'bg-[#f59e0b] hover:bg-[#fbbf24] text-[#120d0a]'
                            : 'bg-white/10 text-white/40 cursor-not-allowed'
                      }`}
                    >
                      {bought
                        ? 'Bought ✓'
                        : discountPct > 0
                          ? `Buy ${formatNaira(finalPrice)} (-${discountPct}%)`
                          : `Buy · ${formatNaira(finalPrice)}`}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-3 border-t border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 rounded-xl bg-white/12 hover:bg-white/20 text-xs font-extrabold text-white"
            >
              Finish Shopping
            </button>
          </div>
        </div>
      </div>
    );
  }

  // NPC Opinion Debate & Street Chat
  const topic = interaction.topic;
  if (!topic) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/70">
      <div className="w-full max-w-md rounded-2xl bg-[#10131a] border border-[#f59e0b]/45 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-[#272017] to-[#17171d] border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#f59e0b]/20 border border-[#fbbf24]/40 flex items-center justify-center shrink-0">
              <MessageCircle className="w-4.5 h-4.5 text-[#fbbf24]" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold text-white truncate">
                {interaction.npcName || topic.npcRole}
              </h3>
              <p className="text-[11px] text-[#fde68a] flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                {topic.tag} · Kano Street Chat
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chat"
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="p-3 rounded-xl bg-white/6 border border-white/12 text-sm text-[#f7f2e8] leading-snug">
            “{topic.prompt}”
          </div>

          {replyText ? (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-[#059669]/22 border border-[#34d399]/45 text-xs text-[#d1fae5]">
                {replyText}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 rounded-xl bg-[#f59e0b] hover:bg-[#fbbf24] text-[#120d0a] text-xs font-extrabold"
              >
                End Chat &amp; Continue
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {topic.options.map((opt, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    onAnswerOpinion(opt);
                    setReplyText(opt.reply);
                  }}
                  className="w-full text-left px-3.5 py-2.5 rounded-xl bg-white/6 hover:bg-[#f59e0b]/20 border border-white/12 hover:border-[#f59e0b]/50 transition-colors"
                >
                  <div className="text-xs font-bold text-white">{opt.label}</div>
                  <div className="text-[10px] text-[#fde68a]/85 mt-0.5 font-semibold">
                    {opt.cashDelta > 0 ? `+₦${opt.cashDelta} tip · ` : ''}
                    +{opt.respectDelta} Respect · +{opt.moodDelta} Mood
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
