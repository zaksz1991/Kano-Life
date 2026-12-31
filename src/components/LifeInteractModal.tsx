import React, { useState } from 'react';
import {
  Church,
  HeartHandshake,
  Home,
  MessageCircle,
  MoonStar,
  ShoppingBag,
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

interface LifeInteractModalProps {
  interaction: ActiveLifeInteraction;
  cash: number;
  onClose: () => void;
  onPrayer: (action: PrayerAction) => void;
  onBuyItem: (item: ShopItem) => void;
  onAnswerOpinion: (option: OpinionOption) => void;
  onHomeAction: (action: HomeRoutineAction) => void;
}

export const LifeInteractModal: React.FC<LifeInteractModalProps> = ({
  interaction,
  cash,
  onClose,
  onPrayer,
  onBuyItem,
  onAnswerOpinion,
  onHomeAction,
}) => {
  const [replyText, setReplyText] = useState<string | null>(null);
  const [boughtIds, setBoughtIds] = useState<string[]>([]);

  if (interaction.kind === 'HOME') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/65">
        <div className="w-full max-w-md rounded-2xl bg-[#110d17] border border-[#a855f7]/45 shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 bg-[#241536] border-b border-white/10">
            <div className="flex items-center gap-2.5 min-w-0">
              <Home className="w-5 h-5 text-[#d8b4fe] shrink-0" />
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-white truncate">
                  {interaction.place?.name || 'Your Compound (Home)'}
                </h3>
                <p className="text-[11px] text-[#e9d5ff]/80 truncate">
                  Sleep, Bathe, Drink, Eat &amp; Reset · Wallet {formatNaira(cash)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 space-y-2.5">
            {replyText && (
              <div className="p-3 rounded-xl bg-[#a855f7]/20 border border-[#c084fc]/45 text-xs text-[#f3e8ff]">
                {replyText}
              </div>
            )}

            {HOME_ACTIONS.map((act) => {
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
                        ? 'bg-[#581c87]/65 border-[#c084fc]/55 text-white hover:bg-[#6b21a8]/80'
                        : 'bg-white/6 border-white/14 text-white hover:bg-[#a855f7]/20'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold">{act.label}</div>
                    <div className="text-[10px] text-white/72">
                      +{act.energyGain}E
                      {act.hungerGain > 0 ? ` · +${act.hungerGain} Hunger` : ''}
                      {act.thirstGain > 0 ? ` · +${act.thirstGain} Thirst` : ''}
                      {act.hygieneGain > 0 ? ` · +${act.hygieneGain} Hygiene` : ''}
                      {act.stressDelta < 0 ? ` · ${act.stressDelta} Stress` : ''}
                    </div>
                  </div>
                  <span className="text-[10px] font-bold text-[#fde68a] shrink-0">
                    {act.cost === 0 ? 'Free' : formatNaira(act.cost)}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={onClose}
              className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white/90"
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
    const actions = isMosque ? MOSQUE_ACTIONS : CHURCH_ACTIONS;
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/65">
        <div className="w-full max-w-md rounded-2xl bg-[#0e1118] border border-white/15 shadow-2xl overflow-hidden">
          <div
            className="flex items-center justify-between px-4 py-3 border-b border-white/10"
            style={{ backgroundColor: isMosque ? '#052e16' : '#082f49' }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {isMosque ? (
                <MoonStar className="w-5 h-5 text-[#6ee7b7] shrink-0" />
              ) : (
                <Church className="w-5 h-5 text-[#7dd3fc] shrink-0" />
              )}
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-white truncate">
                  {interaction.place?.name || (isMosque ? 'Emirate Central Mosque' : "St. George's Chapel")}
                </h3>
                <p className="text-[11px] text-white/75 truncate">
                  {interaction.place?.subtitle || 'Enter for prayer, peace & community'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 space-y-2.5">
            {replyText && (
              <div className="p-3 rounded-xl bg-[#10b981]/15 border border-[#10b981]/35 text-xs text-[#d1fae5]">
                {replyText}
              </div>
            )}

            {actions.map((act) => {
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
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-colors flex items-center justify-between gap-2 ${
                    disabled
                      ? 'bg-white/5 border-white/10 text-white/40 cursor-not-allowed'
                      : isMosque
                        ? 'bg-[#064e3b]/55 border-[#34d399]/35 text-white hover:bg-[#065f46]/80'
                        : 'bg-[#0c4a6e]/55 border-[#38bdf8]/35 text-white hover:bg-[#075985]/80'
                  }`}
                >
                  <div>
                    <div className="text-xs font-bold">{act.label}</div>
                    <div className="text-[10px] text-white/70">
                      +{act.energyGain} Energy · +{act.moodGain} Peace · +{act.karmaGain} Karma
                    </div>
                  </div>
                  <HeartHandshake className="w-4 h-4 shrink-0 text-[#fde68a]" />
                </button>
              );
            })}

            <button
              type="button"
              onClick={onClose}
              className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white/90"
            >
              Step Back Outside
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (interaction.kind === 'SHOP') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/65">
        <div className="w-full max-w-lg rounded-2xl bg-[#11100e] border border-[#f59e0b]/35 shadow-2xl overflow-hidden max-h-[88vh] flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 bg-[#2a1d0c] border-b border-white/10">
            <div className="flex items-center gap-2.5 min-w-0">
              <ShoppingBag className="w-5 h-5 text-[#fbbf24] shrink-0" />
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-white truncate">
                  {interaction.place?.name || 'Kano Market & Shop'}
                </h3>
                <p className="text-[11px] text-[#fde68a]/85 truncate">
                  Wallet: {formatNaira(cash)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2">
            {KANO_SHOP_ITEMS.map((item) => {
              const affordable = cash >= item.price;
              const bought = boughtIds.includes(item.id);
              return (
                <div
                  key={item.id}
                  className="p-3 rounded-xl bg-white/5 border border-white/10 flex flex-col justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white">{item.name}</span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#f59e0b]/20 text-[#fde68a]">
                        {item.category}
                      </span>
                    </div>
                    <p className="text-[10px] text-white/70 mt-1">{item.desc}</p>
                    <p className="text-[10px] text-[#6ee7b7] mt-1">
                      +{item.energyGain}E · +{item.moodGain} Mood · +{item.respectGain} Resp
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!affordable}
                    onClick={() => {
                      onBuyItem(item);
                      setBoughtIds((prev) => [...prev, item.id]);
                    }}
                    className={`w-full py-1.5 rounded-lg text-xs font-extrabold transition-colors ${
                      bought
                        ? 'bg-[#059669] text-white'
                        : affordable
                          ? 'bg-[#f59e0b] hover:bg-[#fbbf24] text-[#120d0a]'
                          : 'bg-white/10 text-white/40 cursor-not-allowed'
                    }`}
                  >
                    {bought ? 'Bought ✓' : `Buy · ${formatNaira(item.price)}`}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="p-3 border-t border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white/90"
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/65">
      <div className="w-full max-w-md rounded-2xl bg-[#10131a] border border-[#f59e0b]/40 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 bg-[#1c1917] border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <MessageCircle className="w-5 h-5 text-[#fbbf24] shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold text-white truncate">
                {interaction.npcName || topic.npcRole}
              </h3>
              <p className="text-[11px] text-[#fde68a]">
                {topic.tag} · Kano Street Opinion
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="p-3 rounded-xl bg-white/5 border border-white/10 text-sm text-[#f7f2e8] leading-snug">
            “{topic.prompt}”
          </div>

          {replyText ? (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-[#059669]/20 border border-[#34d399]/40 text-xs text-[#d1fae5]">
                {replyText}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 rounded-xl bg-[#f59e0b] hover:bg-[#fbbf24] text-[#120d0a] text-xs font-extrabold"
              >
                End Chat & Continue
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
                  <div className="text-[10px] text-[#fde68a]/80 mt-0.5">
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
