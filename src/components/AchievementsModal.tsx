import React from 'react';
import { Award, CheckCircle2, Lock, X } from 'lucide-react';
import { ACHIEVEMENTS } from '../game/data';
import { locAchievement } from '../game/i18n';
import { computeStats, useGameStore } from '../game/store';

interface Props {
  onClose: () => void;
}

function formatPlayDuration(sec: number, locale: 'zh' | 'en'): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return locale === 'zh' ? `${h}时${m}分` : `${h}h ${m}m`;
  return locale === 'zh' ? `${m} 分钟` : `${m}m`;
}

export const AchievementsModal: React.FC<Props> = ({ onClose }) => {
  const state = useGameStore();
  const locale = state.locale ?? 'zh';
  const { atk, critChance } = computeStats(state);
  const unlockedSet = new Set(state.unlockedAchievements ?? []);
  const unlockedCount = ACHIEVEMENTS.filter((a) => unlockedSet.has(a.id)).length;
  const pct = Math.round((unlockedCount / Math.max(1, ACHIEVEMENTS.length)) * 100);
  const estDps = Math.round(atk * (1 + (critChance / 100) * 0.85) * 1.35);

  return (
    <div className="absolute inset-0 bg-ink-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
      <div className="w-full max-w-[660px] max-h-[88%] rounded-2xl bg-paper-50 border-2 border-gold-500/70 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-paper-300/80 bg-paper-100/85 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gold-600 text-paper-50 flex items-center justify-center shadow-xs">
              <Award className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-base text-ink-900">
                {locale === 'zh' ? '仙途成就殿 · 生涯战绩' : 'Achievements & Career Stats'}
              </h3>
              <p className="text-[10px] text-ink-500">
                {locale === 'zh'
                  ? `道号「${state.daoName || '青云散人'}」· 已解锁 ${unlockedCount} / ${ACHIEVEMENTS.length}（${pct}%）`
                  : `Unlocked ${unlockedCount} / ${ACHIEVEMENTS.length} (${pct}%) · Synced with Steamworks`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-paper-200 text-ink-600 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Career Stats Row */}
        <div className="px-5 pt-3.5 grid grid-cols-4 gap-2 shrink-0">
          <div className="p-2.5 rounded-xl bg-paper-100 border border-paper-300/80 text-center">
            <div className="text-[10px] text-ink-500">{locale === 'zh' ? '预估秒伤 DPS' : 'Est. DPS'}</div>
            <div className="font-mono font-bold text-sm text-cinnabar-600 mt-0.5">{estDps}</div>
          </div>
          <div className="p-2.5 rounded-xl bg-paper-100 border border-paper-300/80 text-center">
            <div className="text-[10px] text-ink-500">{locale === 'zh' ? '最高单次伤害' : 'Max Single Hit'}</div>
            <div className="font-mono font-bold text-sm text-gold-600 mt-0.5">{state.maxSingleHit ?? 0}</div>
          </div>
          <div className="p-2.5 rounded-xl bg-paper-100 border border-paper-300/80 text-center">
            <div className="text-[10px] text-ink-500">{locale === 'zh' ? '累计斩妖 / 闭关' : 'Kills / Focus'}</div>
            <div className="font-mono font-bold text-sm text-jade-700 mt-0.5">
              {state.totalKills} / {state.focusCompletedCount ?? 0}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-paper-100 border border-paper-300/80 text-center">
            <div className="text-[10px] text-ink-500">{locale === 'zh' ? '累计修仙时长' : 'Playtime'}</div>
            <div className="font-mono font-bold text-sm text-ink-800 mt-0.5">
              {formatPlayDuration(state.totalPlaySeconds ?? 0, locale)}
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="px-5 pt-3 shrink-0">
          <div className="h-2 w-full rounded-full bg-paper-200 overflow-hidden border border-paper-300/70">
            <div className="h-full bg-gradient-to-r from-jade-600 via-gold-500 to-cinnabar-500 transition-all duration-500" style={{ width: `${pct}%` }} />
          </div>
        </div>

        {/* Achievements List */}
        <div className="flex-1 overflow-y-auto p-5 pt-3 grid grid-cols-2 gap-2.5">
          {ACHIEVEMENTS.map((ach) => {
            const done = unlockedSet.has(ach.id);
            const achLoc = locAchievement(ach, locale);
            return (
              <div
                key={ach.id}
                className={`p-3 rounded-xl border flex items-start justify-between gap-2 transition ${
                  done
                    ? 'bg-amber-50/90 border-gold-500/70 shadow-2xs'
                    : 'bg-paper-100/70 border-paper-300/70 opacity-75'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    {done ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-jade-600 shrink-0" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-ink-400 shrink-0" />
                    )}
                    <span className={`font-serif font-bold text-xs truncate ${done ? 'text-ink-900' : 'text-ink-600'}`}>
                      {achLoc.title}
                    </span>
                  </div>
                  <p className="mt-1 text-[10px] text-ink-600 leading-snug">{achLoc.desc}</p>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-[10px] font-bold text-gold-600 whitespace-nowrap">
                    +{ach.rewardStones} {locale === 'zh' ? '石' : 'St'}
                  </div>
                  {ach.rewardPills && (
                    <div className="text-[9px] font-bold text-cinnabar-600 whitespace-nowrap">
                      {locale === 'zh' ? `破境丹×${ach.rewardPills}` : `Pill ×${ach.rewardPills}`}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
