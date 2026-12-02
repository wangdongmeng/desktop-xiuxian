import React, { useEffect, useState } from 'react';
import { Clock, Ghost, Heart, Maximize2, Sparkles, Volume2, VolumeX, Zap } from 'lucide-react';
import { REALMS, SLACKING_META } from '../game/data';
import { locRealm, locSlacking, t } from '../game/i18n';
import { computeStats, useGameStore } from '../game/store';
import { FloatingText } from '../game/types';
import { BattleStage } from './BattleStage';
import { CultivatorAvatar } from './CultivatorAvatar';

interface Props {
  onExpand: () => void;
}

export const DesktopBarView: React.FC<Props> = ({ onExpand }) => {
  const state = useGameStore();
  const locale = state.locale ?? 'zh';
  const { realm, qiPerSec, maxHp } = computeStats(state);
  const realmLoc = locRealm(realm, locale);
  const slackLoc = locSlacking(state.slackingMode, SLACKING_META[state.slackingMode], locale);
  const [floats, setFloats] = useState<FloatingText[]>([]);
  const [focusRemainSec, setFocusRemainSec] = useState(0);

  useEffect(() => {
    const off = window.electronAPI?.onClickThroughChanged?.((enabled) => {
      useGameStore.setState({ barClickThrough: enabled });
    });
    return () => {
      off?.();
    };
  }, []);

  useEffect(() => {
    if (!state.focusActive || !state.focusEndsAt) {
      setFocusRemainSec(0);
      return;
    }
    const sync = () => {
      const rem = Math.max(0, Math.ceil((state.focusEndsAt! - Date.now()) / 1000));
      setFocusRemainSec(rem);
      if (rem <= 0) state.checkFocusComplete();
    };
    sync();
    const iv = setInterval(sync, 1000);
    return () => clearInterval(iv);
  }, [state.focusActive, state.focusEndsAt, state.checkFocusComplete]);

  const formatClock = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const qiPct = Math.min(100, (state.qi / realm.qiRequired) * 100);
  const canBreak = state.qi >= realm.qiRequired && state.realmId < REALMS.length - 1;
  const needHeal = state.playerHp / maxHp < 0.45 && state.healPills > 0;

  const handleMeditate = () => {
    const gain = state.meditateClick();
    const id = `f_${Date.now()}_${Math.random()}`;
    setFloats((prev) => [...prev.slice(-4), { id, text: `+${gain}`, color: 'text-jade-600' }]);
    setTimeout(() => setFloats((prev) => prev.filter((f) => f.id !== id)), 850);
  };

  return (
    <div className="w-full h-full p-2 flex items-center justify-center bg-transparent">
      <div
        style={{ opacity: state.barClickThrough ? Math.min(0.68, state.barOpacity ?? 0.94) : (state.barOpacity ?? 0.94) }}
        className={`app-drag w-full h-full rounded-2xl bg-paper-50 backdrop-blur-md border shadow-2xl px-3.5 py-2 flex items-center gap-3 relative overflow-hidden transition-opacity ${
          state.barClickThrough ? 'border-jade-500/80 ring-1 ring-jade-500/40' : 'border-paper-300/95'
        }`}
      >
        <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-jade-500/60 to-transparent" />
        {state.barClickThrough && (
          <div className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 z-30 px-2 py-0.5 rounded-full bg-ink-900/80 text-paper-50 text-[9px] font-medium whitespace-nowrap">
            👻 {locale === 'zh' ? '幽灵穿透中 · 按 Cmd/Ctrl+Shift+T 恢复操作' : 'Ghost Click-Through · Cmd/Ctrl+Shift+T to unlock'}
          </div>
        )}

        {/* Left: Mini Cultivator + Qi Bar */}
        <div className="relative flex items-center gap-2 shrink-0">
          <CultivatorAvatar size="sm" isReadyBreakthrough={canBreak} onClick={handleMeditate} />
          {floats.map((f) => (
            <span
              key={f.id}
              className={`pointer-events-none absolute left-5 top-0 text-xs font-bold ${f.color} animate-float-up`}
            >
              {f.text}
            </span>
          ))}

          <div className="w-36">
            <div className="flex items-center justify-between gap-1">
              <span
                className="font-serif font-bold text-xs text-ink-900 truncate"
                title={`${state.daoName || (locale === 'zh' ? '青云散人' : 'Azure Cloud Daoist')} · ${realmLoc.name}`}
              >
                {state.daoName && (locale === 'zh' || state.daoName !== '青云散人') ? `${state.daoName}·` : ''}{realmLoc.name}
              </span>
              <span className="text-[10px] text-jade-600 font-medium whitespace-nowrap">+{qiPerSec}/s</span>
            </div>
            <div className="mt-1.5 h-2 w-full rounded-full bg-paper-200 overflow-hidden border border-paper-300/60">
              <div
                className={`h-full transition-all duration-300 ${
                  canBreak ? 'bg-cinnabar-500 animate-pulse' : 'bg-jade-500'
                }`}
                style={{ width: `${qiPct}%` }}
              />
            </div>
            <div className="mt-1 flex items-center justify-between text-[10px] text-ink-500">
              <span>
                {Math.floor(state.qi)}/{realm.qiRequired}
              </span>
              {canBreak ? (
                <button
                  type="button"
                  onClick={() => state.attemptBreakthrough(state.breakPills > 0)}
                  className="app-no-drag px-1.5 py-0.5 rounded bg-cinnabar-600 text-paper-50 font-semibold hover:bg-cinnabar-500 transition flex items-center gap-0.5 whitespace-nowrap"
                >
                  <Zap className="w-2.5 h-2.5" /> {locale === 'zh' ? '渡劫' : 'Break'}
                </button>
              ) : (
                <span className="truncate">
                  {SLACKING_META[state.slackingMode].emoji} {slackLoc.short} · {state.stones}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Center: Live Compact Ink-Wash Battle Theater */}
        <div className="flex-1 min-w-0">
          <BattleStage compact />
        </div>

        {/* Right: Quick Controls — ALWAYS keep Expand visible! */}
        <div className="flex items-center gap-1.5 shrink-0 app-no-drag">
          {(needHeal || state.pendingEncounter) && (
            <div className="flex flex-col gap-1">
              {needHeal && (
                <button
                  type="button"
                  onClick={state.useHealPill}
                  className="px-2 py-1 rounded-lg bg-cinnabar-600 hover:bg-cinnabar-500 text-paper-50 animate-pulse transition flex items-center gap-1 text-[11px] font-bold shadow-sm whitespace-nowrap"
                >
                  <Heart className="w-3 h-3 fill-current" />
                  <span>{t(locale, 'healPillBtn', { n: state.healPills })}</span>
                </button>
              )}
              {state.pendingEncounter && (
                <button
                  type="button"
                  onClick={onExpand}
                  className="px-2 py-1 rounded-lg bg-gold-600 hover:bg-gold-500 text-paper-50 animate-pulse transition flex items-center gap-1 text-[11px] font-bold shadow-sm whitespace-nowrap"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>{t(locale, 'encounterBtn')}</span>
                </button>
              )}
            </div>
          )}

          <div className="flex flex-col items-center gap-1">
            {state.focusReport ? (
              <button
                type="button"
                onClick={onExpand}
                title={locale === 'zh' ? '闭关圆满！点击展开领取顿悟大礼包' : 'Focus complete! Click to view rewards'}
                className="px-2 py-1 rounded-lg bg-gold-600 hover:bg-gold-500 text-paper-50 animate-pulse transition flex items-center gap-1 text-[11px] font-serif font-bold shadow-sm whitespace-nowrap"
              >
                <Clock className="w-3 h-3" />
                <span>{locale === 'zh' ? '破关领赏' : 'Claim'}</span>
              </button>
            ) : state.focusActive ? (
              <button
                type="button"
                onClick={state.cancelFocus}
                title={locale === 'zh' ? '正在闭关（吐纳 +25%）· 点击提前出关' : 'Focusing (+25% Qi/s) · Click to stop'}
                className="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-gold-500 text-gold-700 transition flex items-center gap-1 text-[11px] font-mono font-bold shadow-xs whitespace-nowrap"
              >
                <Clock className="w-3 h-3 text-cinnabar-600 animate-pulse" />
                <span>{formatClock(focusRemainSec)}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => state.startFocus(25)}
                title={locale === 'zh' ? '一键开启 25 分钟闭关番茄钟（吐纳 +25%，出关赠破境丹）' : 'Start 25m Pomodoro Focus (+25% Qi/s)'}
                className="px-2 py-1 rounded-lg bg-paper-100 hover:bg-jade-50 border border-paper-300 hover:border-jade-500 text-ink-700 hover:text-jade-700 transition flex items-center gap-1 text-[11px] font-medium whitespace-nowrap"
              >
                <Clock className="w-3 h-3 text-jade-600" />
                <span>{locale === 'zh' ? '闭关25m' : 'Focus 25m'}</span>
              </button>
            )}
            <div className="w-full flex items-center gap-1">
              {window.electronAPI?.setClickThrough && (
                <button
                  type="button"
                  onClick={() => state.setBarClickThrough(!state.barClickThrough)}
                  title={
                    locale === 'zh'
                      ? '开启幽灵穿透（防误触，按 Cmd/Ctrl+Shift+T 恢复）'
                      : 'Ghost Click-Through (Cmd/Ctrl+Shift+T to toggle)'
                  }
                  className={`flex-1 py-1 rounded-lg flex items-center justify-center transition ${
                    state.barClickThrough
                      ? 'bg-jade-600 text-paper-50'
                      : 'bg-paper-200/80 hover:bg-paper-300/80 text-ink-700'
                  }`}
                >
                  <Ghost className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={state.toggleMute}
                title={state.muted ? (locale === 'zh' ? '开启音效' : 'Unmute') : locale === 'zh' ? '静音' : 'Mute'}
                className="flex-1 py-1 rounded-lg bg-paper-200/80 hover:bg-paper-300/80 text-ink-700 flex items-center justify-center transition"
              >
                {state.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onExpand}
            title={t(locale, 'expandBtn')}
            className="h-full px-2.5 py-2 rounded-lg bg-ink-900 text-paper-50 hover:bg-ink-800 transition flex flex-col items-center justify-center gap-1 text-xs font-medium shadow-sm whitespace-nowrap"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>{t(locale, 'expandBtn')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
