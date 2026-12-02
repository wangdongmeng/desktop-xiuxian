import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  Backpack,
  Clock,
  Compass,
  Crown,
  FastForward,
  Flame,
  Gem,
  Hammer,
  Heart,
  Home,
  Leaf,
  Lock,
  Maximize2,
  Minimize2,
  PanelBottom,
  Pause,
  Play,
  Settings,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Unlock,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  ACHIEVEMENTS,
  ALL_EQUIP_SLOTS,
  CRAFT_META,
  DAO_PATHS,
  DESTINY_TALENTS,
  ENDINGS,
  FISH_CODEX,
  getActiveSkillCombos,
  PETS,
  RARITY_META,
  REALMS,
  ROUTE_META,
  SECRET_GROUNDS,
  SKILLS,
  SLACKING_META,
  SLOT_LABEL,
} from '../game/data';
import { DEMO_MAX_STAGE_INDEX, isDemoLocked } from '../game/demo';
import {
  locAffix,
  locArtifactName,
  locCraft,
  locDaoPath,
  locDestiny,
  locFish,
  locGround,
  locLogText,
  locOfflineStory,
  locPetQuip,
  locSkillCombo,
  locRarity,
  locRealm,
  locRoute,
  locSkill,
  locSlacking,
  locSlot,
  locToastMsg,
  t,
} from '../game/i18n';
import {
  computeStats,
  getDaoUpgradeCost,
  getEnhanceCost,
  getUpgradeCost,
  isGroundUnlocked,
  MAX_DAO_LEVEL,
  MAX_ENHANCE_LEVEL,
  useGameStore,
} from '../game/store';
import { CraftType, EquipSlot, ExploreRoute, FloatingText, GameSpeed, SlackingMode } from '../game/types';
import { AchievementsModal } from './AchievementsModal';
import { AmbientInkOverlay } from './AmbientInkOverlay';
import { BattleStage } from './BattleStage';
import { CompanionsPanel } from './CompanionsPanel';
import { CultivatorAvatar } from './CultivatorAvatar';
import { EncounterModal } from './EncounterModal';
import { IsometricCaveCanvas } from './IsometricCaveCanvas';
import { OnboardingBar } from './OnboardingBar';
import { SettingsModal } from './SettingsModal';
import { SkillTreeModal } from './SkillTreeModal';
import { StatsModal } from './StatsModal';
import { TribulationOverlay } from './TribulationOverlay';

interface Props {
  onSwitchToBar: () => void;
  onBackToTitle: () => void;
}

type TabKey = 'battle' | 'bag' | 'crafts' | 'cave' | 'pets';

export const FullView: React.FC<Props> = ({ onSwitchToBar, onBackToTitle }) => {
  const state = useGameStore();
  const locale = state.locale ?? 'zh';
  const { realm, qiPerSec, atk, maxHp, critChance, petBreakBonus, equipSetBonus } = computeStats(state);
  const realmLoc = locRealm(realm, locale);
  const lowHp = state.playerHp / maxHp < 0.45;

  const [tab, setTab] = useState<TabKey>('battle');
  const tabBodyRef = useRef<HTMLDivElement | null>(null);
  const [usePill, setUsePill] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [floats, setFloats] = useState<FloatingText[]>([]);
  const [showEncounter, setShowEncounter] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showFocusModal, setShowFocusModal] = useState(false);
  const [showMerchantModal, setShowMerchantModal] = useState(false);
  const [showSkillTree, setShowSkillTree] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [showStatsModal, setShowStatsModal] = useState(false);
  const [editingDaoName, setEditingDaoName] = useState(false);
  const [daoNameDraft, setDaoNameDraft] = useState('');
  const [focusRemainSec, setFocusRemainSec] = useState(0);
  const [activationInput, setActivationInput] = useState('');
  const [craftQtyMode, setCraftQtyMode] = useState<'1' | '5' | '10' | 'max' | 'custom'>('1');
  const [craftCustomQty, setCraftCustomQty] = useState<number>(1);
  const demoMode = isDemoLocked(state.fullUnlocked);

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

  useEffect(() => {
    tabBodyRef.current?.scrollTo({ top: 0 });
  }, [tab]);
  const [tribulation, setTribulation] = useState<{
    active: boolean;
    result: 'none' | 'success' | 'fail';
    targetRealmId: number;
  }>({
    active: false,
    result: 'none',
    targetRealmId: 0,
  });

  useEffect(() => {
    if (!state.recentAchievement) return;
    const t = setTimeout(() => state.dismissAchievement(), 4200);
    return () => clearTimeout(t);
  }, [state.recentAchievement, state.dismissAchievement]);

  const qiPct = Math.min(100, (state.qi / realm.qiRequired) * 100);
  const canBreak = state.qi >= realm.qiRequired && state.realmId < REALMS.length - 1;
  const breakRate = Math.min(
    99,
    Math.round(
      (realm.breakthroughRate + state.insightBonus + petBreakBonus + (usePill && state.breakPills > 0 ? 0.22 : 0)) *
        100
    )
  );

  const showToast = (msg: string) => {
    setToast(locToastMsg(msg, locale));
    setTimeout(() => setToast(null), 2600);
  };

  const handleMeditate = () => {
    const gain = state.meditateClick();
    const id = `f_${Date.now()}_${Math.random()}`;
    setFloats((prev) => [...prev.slice(-5), { id, text: `+${gain} ${locale === 'zh' ? '灵气' : 'Qi'}`, color: 'text-jade-600' }]);
    setTimeout(() => setFloats((prev) => prev.filter((f) => f.id !== id)), 850);
  };

  const handleBreakthrough = () => {
    const nextTarget = Math.min(REALMS.length - 1, state.realmId + 1);
    const res = state.attemptBreakthrough(usePill);
    setTribulation({ active: true, result: res.success ? 'success' : 'fail', targetRealmId: nextTarget });
  };

  const handleMelt = () => {
    const gained = state.meltTrash();
    showToast(
      gained > 0
        ? locale === 'zh'
          ? `熔炼闲置法宝，获灵石 +${gained}`
          : `Smelted idle gear: Stones +${gained}`
        : locale === 'zh'
          ? '暂无可熔炼的凡/灵/玄品法宝'
          : 'No unlocked Common/Spirit/Mystic gear to smelt'
    );
  };

  const currentGround = SECRET_GROUNDS.find((g) => g.id === state.groundId) ?? SECRET_GROUNDS[0];

  return (
    <div className="w-full h-full p-2 bg-transparent">
      <div
        className="w-full h-full rounded-2xl overflow-hidden border border-paper-300 shadow-2xl flex flex-col relative bg-paper-100"
        style={{
          backgroundImage: `linear-gradient(to bottom, rgba(251,249,245,0.74), rgba(245,240,230,0.9)), url('./ink-bg.jpg')`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        <AmbientInkOverlay />
        <TribulationOverlay
          active={tribulation.active}
          result={tribulation.result}
          targetRealmId={tribulation.targetRealmId}
          activePet={state.activePet}
          onClose={() => setTribulation({ active: false, result: 'none', targetRealmId: state.realmId })}
        />

        {/* Top Title & Resource Bar */}
        <header className="app-drag h-14 px-4 flex items-center justify-between gap-2 border-b border-paper-300/80 bg-paper-50/85 backdrop-blur-sm shrink-0">
          <div className="flex items-center gap-2 shrink-0" title={t(locale, 'bossKeyHint')}>
            <div className="w-7 h-7 rounded bg-cinnabar-600 text-paper-50 font-serif font-bold text-sm flex items-center justify-center shadow-sm shrink-0">
              仙
            </div>
            <div className="whitespace-nowrap">
              <h1 className="font-serif font-bold text-base tracking-wider text-ink-900 leading-tight">
                {t(locale, 'gameTitle')}
              </h1>
              <p className="text-[10px] text-ink-500">
                {t(locale, 'lifeSubtitle', { n: state.reincarnations + 1 })}
              </p>
            </div>
          </div>

          {/* Resources */}
          <div className="flex items-center gap-1.5 text-xs font-medium shrink-0">
            <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-paper-100/90 border border-paper-300/70 whitespace-nowrap" title={locale === 'zh' ? '灵石' : 'Spirit Stones'}>
              <Gem className="w-3.5 h-3.5 text-gold-600 shrink-0" />
              <span className="font-bold text-gold-600">{state.stones}</span>
            </div>
            <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-paper-100/90 border border-paper-300/70 whitespace-nowrap" title={locale === 'zh' ? '灵草' : 'Spirit Herbs'}>
              <Leaf className="w-3.5 h-3.5 text-jade-600 shrink-0" />
              <span className="font-bold text-jade-600">{state.herbs}</span>
            </div>
            <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-paper-100/90 border border-paper-300/70 whitespace-nowrap" title={locale === 'zh' ? '玄铁矿' : 'Iron Ore'}>
              <Hammer className="w-3.5 h-3.5 text-ink-700 shrink-0" />
              <span className="font-bold text-ink-800">{state.ores}</span>
            </div>
            <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-paper-100/90 border border-paper-300/70 whitespace-nowrap" title={locale === 'zh' ? '破境丹' : 'Breakthrough Pills'}>
              <Flame className="w-3.5 h-3.5 text-cinnabar-600 shrink-0" />
              <span className="font-bold text-cinnabar-600">{state.breakPills}</span>
            </div>
          </div>

          {/* Window Actions + Game Speed Controls */}
          <div className="flex items-center gap-1.5 app-no-drag shrink-0">
            <div className="flex items-center rounded-lg bg-paper-200/80 border border-paper-300/80 p-0.5 shrink-0">
              {([0, 1, 2] as GameSpeed[]).map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => state.setGameSpeed(spd)}
                  title={
                    locale === 'zh'
                      ? spd === 0
                        ? '暂停'
                        : spd === 1
                          ? '1倍速'
                          : '2倍加速'
                      : spd === 0
                        ? 'Pause'
                        : spd === 1
                          ? '1× Speed'
                          : '2× Speed'
                  }
                  className={`px-1.5 py-1 rounded-md text-[10px] font-bold flex items-center gap-0.5 whitespace-nowrap transition ${
                    state.gameSpeed === spd
                      ? 'bg-ink-900 text-paper-50 shadow-xs'
                      : 'text-ink-600 hover:text-ink-900'
                  }`}
                >
                  {spd === 0 ? <Pause className="w-3 h-3" /> : spd === 1 ? <Play className="w-3 h-3" /> : <FastForward className="w-3 h-3" />}
                  {spd > 0 && <span>{spd}x</span>}
                </button>
              ))}
            </div>

            {demoMode && (
              <button
                type="button"
                onClick={state.openUnlockModal}
                className="px-2.5 py-1.5 rounded-lg bg-gold-600 hover:bg-gold-500 text-paper-50 text-xs font-bold flex items-center gap-1 whitespace-nowrap shrink-0 shadow-sm transition"
                title={locale === 'zh' ? '输入激活码保留存档解锁完整版' : 'Enter code to unlock Full Edition'}
              >
                <Unlock className="w-3.5 h-3.5 shrink-0" />
                <span>{locale === 'zh' ? '试玩版·激活' : 'Demo · Unlock'}</span>
              </button>
            )}
            {state.merchantOffer && (
              <button
                type="button"
                onClick={() => setShowMerchantModal(true)}
                className="px-2.5 py-1.5 rounded-lg bg-cinnabar-600 hover:bg-cinnabar-500 text-paper-50 text-xs font-bold flex items-center gap-1 whitespace-nowrap shrink-0 animate-pulse shadow-sm"
              >
                <span>🏮 {locale === 'zh' ? '云游黑市' : 'Merchant'}</span>
              </button>
            )}
            {state.pendingEncounter && (
              <button
                type="button"
                onClick={() => setShowEncounter(true)}
                className="px-2.5 py-1.5 rounded-lg bg-gold-600 hover:bg-gold-500 text-paper-50 text-xs font-bold flex items-center gap-1 whitespace-nowrap shrink-0 animate-pulse shadow-sm"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>{t(locale, 'encounterBtn')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowFocusModal(true)}
              title={
                locale === 'zh'
                  ? '闭关番茄钟：专注工作/学习，期间吐纳 +25%，出关获大顿悟！'
                  : 'Pomodoro Focus Retreat: +25% Qi/s & huge rewards on completion!'
              }
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 whitespace-nowrap shrink-0 shadow-xs border transition ${
                state.focusActive
                  ? 'bg-amber-50 border-gold-500 text-gold-700 font-mono font-bold'
                  : 'bg-paper-100 hover:bg-paper-200 border-paper-300 text-ink-800'
              }`}
            >
              <Clock className={`w-3.5 h-3.5 shrink-0 ${state.focusActive ? 'text-cinnabar-600 animate-pulse' : 'text-jade-600'}`} />
              <span>
                {state.focusActive
                  ? formatClock(focusRemainSec)
                  : locale === 'zh'
                    ? '闭关'
                    : 'Focus'}
              </span>
            </button>
            <button
              type="button"
              onClick={onSwitchToBar}
              className="px-2.5 py-1.5 rounded-lg bg-jade-600 hover:bg-jade-500 text-paper-50 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-sm transition"
            >
              <PanelBottom className="w-3.5 h-3.5 shrink-0" />
              <span>{t(locale, 'barModeBtn')}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAchievements(true)}
              className="p-1.5 rounded-lg hover:bg-paper-200 text-gold-600 transition relative"
              title={
                locale === 'zh'
                  ? `仙途成就殿与战绩统计（${state.unlockedAchievements.length}/${ACHIEVEMENTS.length}）`
                  : `Achievements (${state.unlockedAchievements.length}/${ACHIEVEMENTS.length})`
              }
            >
              <Award className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="p-1.5 rounded-lg hover:bg-paper-200 text-ink-700 transition"
              title={locale === 'zh' ? '游戏设置、摸鱼条透明度与存档管理' : 'Settings, Bar Opacity & Save Management'}
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={state.toggleMute}
              className="p-1.5 rounded-lg hover:bg-paper-200 text-ink-700 transition"
              title={state.muted ? (locale === 'zh' ? '开启音效' : 'Unmute') : locale === 'zh' ? '静音' : 'Mute'}
            >
              {state.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onBackToTitle}
              className="p-1.5 rounded-lg hover:bg-paper-200 text-ink-700 transition"
              title={locale === 'zh' ? '返回水墨封面' : 'Back to Title Screen'}
            >
              <Home className="w-4 h-4" />
            </button>
            {window.electronAPI?.isElectron && (
              <>
                <button
                  type="button"
                  onClick={() => window.electronAPI?.minimize()}
                  className="p-1.5 rounded-lg hover:bg-paper-200 text-ink-700 transition"
                  title={locale === 'zh' ? '最小化' : 'Minimize'}
                >
                  <Minimize2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => window.electronAPI?.toggleMaximize?.()}
                  className="p-1.5 rounded-lg hover:bg-paper-200 text-ink-700 transition"
                  title={locale === 'zh' ? '放大 / 还原窗口（也可拖拽窗口边缘自由缩放）' : 'Maximize / Restore Window'}
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => window.electronAPI?.close()}
                  className="p-1.5 rounded-lg hover:bg-cinnabar-100 hover:text-cinnabar-600 text-ink-700 transition"
                  title={locale === 'zh' ? '退出' : 'Quit'}
                >
                  <X className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </header>

        {/* Main Content */}
        <div className="flex-1 min-h-0 p-4 grid grid-cols-12 gap-4">
          {/* Left Column: Cultivation & Stats */}
          <aside className="col-span-4 min-h-0 overflow-y-auto rounded-xl bg-paper-50/90 backdrop-blur-sm border border-paper-300/80 p-3.5 flex flex-col justify-between gap-2 shadow-sm">
            <div className="flex flex-col items-center">
              {/* Custom Daoist Nameplate & Quick Gender Switch */}
              <div className="mb-1 flex items-center justify-center gap-1.5 w-full">
                {editingDaoName ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      state.setDaoName(daoNameDraft);
                      setEditingDaoName(false);
                    }}
                    className="flex items-center gap-1"
                  >
                    <input
                      type="text"
                      maxLength={12}
                      autoFocus
                      value={daoNameDraft}
                      onChange={(e) => setDaoNameDraft(e.target.value)}
                      onBlur={() => {
                        if (daoNameDraft.trim()) state.setDaoName(daoNameDraft);
                        setEditingDaoName(false);
                      }}
                      className="w-28 px-2 py-0.5 rounded-md border border-jade-600 bg-paper-50 text-xs font-serif font-bold text-ink-900 text-center focus:outline-none"
                    />
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setDaoNameDraft(
                        locale === 'zh'
                          ? state.daoName || '青云散人'
                          : state.daoName && state.daoName !== '青云散人'
                            ? state.daoName
                            : 'Azure Daoist'
                      );
                      setEditingDaoName(true);
                    }}
                    title={locale === 'zh' ? '点击修改自定义道号' : 'Click to edit Daoist Title'}
                    className="px-2 py-0.5 rounded-md hover:bg-paper-200/80 text-xs font-serif font-bold text-ink-800 flex items-center gap-1 transition"
                  >
                    <span>
                      {locale === 'zh'
                        ? `「${state.daoName || '青云散人'}」`
                        : `[${state.daoName && state.daoName !== '青云散人' ? state.daoName : 'Azure Daoist'}]`}
                    </span>
                    <span className="text-[10px] text-ink-400">✎</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    state.setCultivatorGender(state.cultivatorGender === 'female' ? 'male' : 'female')
                  }
                  title={locale === 'zh' ? '一键切换男修 / 女修水墨立绘' : 'Switch Male / Female Cultivator'}
                  className="px-1.5 py-0.5 rounded-md bg-paper-200/80 hover:bg-paper-300/80 border border-paper-300 text-[10px] font-serif text-ink-700 transition whitespace-nowrap"
                >
                  {state.cultivatorGender === 'female'
                    ? locale === 'zh'
                      ? '女修'
                      : '♀'
                    : locale === 'zh'
                      ? '男修'
                      : '♂'}
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <div className="px-2.5 py-0.5 rounded-full bg-paper-200/80 border border-paper-300 text-[11px] font-serif text-ink-700">
                  {realmLoc.stage}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setTab('cave');
                    setTimeout(() => {
                      document.getElementById('dao-paths-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }, 60);
                  }}
                  title={locale === 'zh' ? '点击前往【洞府 · 五大本命流派】修炼进阶' : 'Open Dao Paths & Mastery'}
                  className="px-2 py-0.5 rounded-full bg-gold-100 hover:bg-gold-200/90 border border-gold-500/60 text-[10px] font-serif font-bold text-gold-700 transition cursor-pointer"
                >
                  {state.daoPath
                    ? `${locDaoPath(DAO_PATHS.find((p) => p.id === state.daoPath) ?? DAO_PATHS[0], locale).name} · ${state.daoPathLevels?.[state.daoPath] ?? 1}重`
                    : locale === 'zh'
                      ? '择定流派 →'
                      : 'Choose Path →'}
                </button>
              </div>
              <h2 className="mt-1 font-serif text-2xl font-bold text-ink-900 tracking-wide">{realmLoc.name}</h2>

              {/* Pet Personality Quip Speech Bubble */}
              {state.petQuip && state.activePet && (
                <div className="mt-1 px-2.5 py-1 rounded-xl bg-paper-100 border border-paper-300 text-[10px] text-ink-700 font-serif text-center max-w-[230px] shadow-xs">
                  💬 {locPetQuip(state.petQuip, locale)}
                </div>
              )}

              <div className="relative my-1.5 flex items-center justify-center">
                <CultivatorAvatar size="lg" isReadyBreakthrough={canBreak} onClick={handleMeditate} />
                {floats.map((f) => (
                  <span
                    key={f.id}
                    className={`pointer-events-none absolute top-4 font-serif font-bold text-sm ${f.color} animate-float-up`}
                  >
                    {f.text}
                  </span>
                ))}
              </div>
              <p className="text-[11px] text-ink-500">
                {t(locale, 'curMode')}{SLACKING_META[state.slackingMode].emoji}{' '}
                {locSlacking(state.slackingMode, SLACKING_META[state.slackingMode], locale).name}
                {state.realmId >= 7 && state.cloneSlackingMode
                  ? `${t(locale, 'cloneTag')}${SLACKING_META[state.cloneSlackingMode].emoji}`
                  : ''}
              </p>

              {/* Active Destiny Talents Badges */}
              {(state.destinies?.length ?? 0) > 0 && (
                <div className="mt-1.5 flex flex-wrap justify-center gap-1 max-w-full max-h-11 overflow-y-auto px-0.5">
                  {state.destinies.map((dId) => {
                    const def = DESTINY_TALENTS.find((d) => d.id === dId);
                    if (!def) return null;
                    return (
                      <span
                        key={dId}
                        title={`${def.name}（${def.tag}）：${def.desc}`}
                        className={`px-1.5 py-0.5 rounded border text-[9px] font-serif font-bold cursor-help ${
                          def.tier === 'legendary'
                            ? 'bg-amber-50 border-gold-500/70 text-gold-700'
                            : 'bg-jade-50 border-jade-500/60 text-jade-700'
                        }`}
                      >
                        ✦ {def.name}
                      </span>
                    );
                  })}
                </div>
              )}

              {/* Qi Progress */}
              <div className="w-full mt-3">
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-ink-700 font-medium">{t(locale, 'curQi')}</span>
                  <span className="text-ink-500">
                    {Math.floor(state.qi)} / {realm.qiRequired}
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-paper-200 overflow-hidden border border-paper-300/70">
                  <div
                    className={`h-full transition-all duration-300 ${
                      canBreak ? 'bg-cinnabar-500' : 'bg-jade-500'
                    }`}
                    style={{ width: `${qiPct}%` }}
                  />
                </div>
              </div>

              {/* Breakthrough Controls */}
              <div className="w-full mt-3 space-y-2">
                <button
                  type="button"
                  disabled={!canBreak}
                  onClick={handleBreakthrough}
                  className={`w-full py-2.5 rounded-xl font-serif font-bold text-sm flex items-center justify-center gap-1.5 transition shadow-sm ${
                    canBreak
                      ? 'bg-cinnabar-600 hover:bg-cinnabar-500 text-paper-50 cursor-pointer'
                      : 'bg-paper-200 text-ink-500 cursor-not-allowed'
                  }`}
                >
                  <Zap className="w-4 h-4" />
                  <span>
                    {state.realmId >= REALMS.length - 1
                      ? t(locale, 'breakMax')
                      : canBreak
                        ? t(locale, 'breakReady', { rate: breakRate })
                        : t(locale, 'breakNotReady')}
                  </span>
                </button>

                <label className="flex items-center justify-between gap-1 text-xs text-ink-700 px-1 cursor-pointer">
                  <span className="flex items-center gap-1.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={usePill}
                      onChange={(e) => setUsePill(e.target.checked)}
                      className="accent-cinnabar-600 shrink-0"
                    />
                    <span className="truncate">{t(locale, 'useBreakPill')}</span>
                  </span>
                  <span className="text-ink-500 whitespace-nowrap shrink-0">{t(locale, 'leftCount', { n: state.breakPills })}</span>
                </label>
              </div>
            </div>

            {/* Stats Summary (Click to open full Defense / Dodge / Combat Stats Sheet!) */}
            <div className="pt-2 border-t border-paper-300/70 space-y-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowStatsModal(true)}
                title={locale === 'zh' ? '点击查看防御减伤、身法闪避、吸血反伤等完整属性' : 'Click for full Defense, Dodge & Combat Stats'}
                className="w-full grid grid-cols-3 gap-1.5 text-center group cursor-pointer"
              >
                <div className="p-1.5 rounded-lg bg-paper-100/90 group-hover:bg-paper-200/80 transition">
                  <div className="text-[10px] text-ink-500 whitespace-nowrap">{t(locale, 'statQi')}</div>
                  <div className="font-bold text-xs text-jade-600 whitespace-nowrap">+{qiPerSec}</div>
                </div>
                <div className="p-1.5 rounded-lg bg-paper-100/90 group-hover:bg-paper-200/80 transition">
                  <div className="text-[10px] text-ink-500 whitespace-nowrap">{t(locale, 'statAtk')}</div>
                  <div className="font-bold text-xs text-cinnabar-600 whitespace-nowrap">{atk}</div>
                </div>
                <div className="p-1.5 rounded-lg bg-paper-100/90 group-hover:bg-paper-200/80 transition">
                  <div className="text-[10px] text-ink-500 whitespace-nowrap">{t(locale, 'statCrit')}</div>
                  <div className="font-bold text-xs text-gold-600 whitespace-nowrap">{critChance}%</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setShowStatsModal(true)}
                className="w-full py-1 rounded-lg bg-paper-100/80 hover:bg-paper-200/90 border border-paper-300/70 text-[10px] font-serif font-medium text-ink-600 hover:text-ink-900 transition"
              >
                📜 {locale === 'zh' ? '查看防御 / 闪避 / 完整属性详录 ↗' : 'View Defense, Dodge & Full Stats ↗'}
              </button>
            </div>
          </aside>

          {/* Right Column: Tabs */}
          <main className="col-span-8 rounded-xl bg-paper-50/90 backdrop-blur-sm border border-paper-300/80 flex flex-col min-h-0 shadow-sm overflow-hidden">
            {/* Tab Bar */}
            <div className="flex items-center justify-between px-3 pt-2.5 border-b border-paper-300/70 shrink-0">
              <div className="flex gap-0.5">
                {[
                  { key: 'battle' as TabKey, label: t(locale, 'tabBattle'), icon: Swords },
                  { key: 'bag' as TabKey, label: t(locale, 'tabBag', { n: state.inventory.length }), icon: Backpack },
                  { key: 'crafts' as TabKey, label: t(locale, 'tabCrafts'), icon: Compass },
                  { key: 'cave' as TabKey, label: t(locale, 'tabCave'), icon: Flame },
                  { key: 'pets' as TabKey, label: t(locale, 'tabPets'), icon: Award },
                ].map(({ key, label, icon: Icon }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTab(key)}
                    className={`px-2 py-2 text-xs font-serif font-bold border-b-2 transition flex items-center gap-1 whitespace-nowrap shrink-0 ${
                      tab === key
                        ? 'border-cinnabar-600 text-ink-900'
                        : 'border-transparent text-ink-500 hover:text-ink-800'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    {label}
                  </button>
                ))}
              </div>
              {state.recoverTimer > 0 && tab !== 'battle' && (
                <button
                  type="button"
                  onClick={() => setTab('battle')}
                  className="mb-1.5 px-2 py-0.5 rounded-full bg-cinnabar-100 border border-cinnabar-500/40 text-[10px] text-cinnabar-600 font-bold whitespace-nowrap shrink-0 animate-pulse"
                >
                  {t(locale, 'recoveringBadge', { s: Math.ceil(state.recoverTimer) })}
                </button>
              )}
            </div>

            {/* Tab Body */}
            <div ref={tabBodyRef} className="flex-1 min-h-0 p-4 overflow-y-auto space-y-3">
              <OnboardingBar onNotify={showToast} />
              {tab === 'battle' && (
                <div className="space-y-3">
                  {/* Live 60fps Canvas Battle Stage */}
                  <BattleStage />

                  {/* Sword Intent Combo & Unrivaled Burst Bar */}
                  <div className="flex items-center gap-3 px-3 py-2 rounded-xl bg-paper-100/90 border border-paper-300/80">
                    <div className="flex-1">
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className="font-serif font-bold text-ink-800">
                          {t(locale, 'swordIntentLabel')}
                        </span>
                        <span className="font-mono text-gold-600 font-bold whitespace-nowrap">
                          {state.burstTimer > 0 ? t(locale, 'burstActive', { s: Math.ceil(state.burstTimer) }) : `${state.swordIntent}%`}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-paper-200 overflow-hidden">
                        <div
                          className={`h-full transition-all duration-200 ${
                            state.burstTimer > 0
                              ? 'bg-gradient-to-r from-cinnabar-500 via-gold-500 to-cinnabar-500 animate-pulse'
                              : state.swordIntent >= 100
                                ? 'bg-gold-500 animate-pulse'
                                : 'bg-jade-500'
                          }`}
                          style={{
                            width: `${state.burstTimer > 0 ? (state.burstTimer / 10) * 100 : state.swordIntent}%`,
                          }}
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={state.healPills <= 0 || state.playerHp >= maxHp}
                      onClick={() => {
                        if (state.useHealPill()) showToast(locale === 'zh' ? '吞服回春丹，气血大复！' : 'Used Heal Pill — HP restored!');
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-serif font-bold shrink-0 flex items-center gap-1 transition ${
                        lowHp && state.healPills > 0
                          ? 'bg-cinnabar-600 hover:bg-cinnabar-500 text-paper-50 animate-pulse shadow-sm'
                          : state.healPills > 0 && state.playerHp < maxHp
                            ? 'bg-jade-600 hover:bg-jade-500 text-paper-50'
                            : 'bg-paper-200 text-ink-500 cursor-not-allowed'
                      }`}
                      title={
                        locale === 'zh'
                          ? '瞬回 55% 最大气血（在洞府丹房可用灵草炼制）'
                          : 'Instantly restores 55% Max HP (Brew in Cave Alchemy)'
                      }
                    >
                      <Heart className="w-3.5 h-3.5 fill-current" />
                      <span>{t(locale, 'healPillBtn', { n: state.healPills })}</span>
                    </button>
                    <label className="text-[10px] text-ink-600 flex items-center gap-1 shrink-0 cursor-pointer whitespace-nowrap" title="Auto-use Heal Pill below 42% HP">
                      <input
                        type="checkbox"
                        checked={state.autoHeal}
                        onChange={state.toggleAutoHeal}
                        className="accent-jade-600"
                      />
                      {t(locale, 'autoHeal')}
                    </label>
                    <button
                      type="button"
                      disabled={state.swordIntent < 100 || state.burstTimer > 0}
                      onClick={() => {
                        if (state.triggerBurst()) showToast(locale === 'zh' ? '人剑合一！10 秒攻速翻倍、剑剑暴击！' : 'Unrivaled Burst! 2x Speed & 100% Crit for 10s!');
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-serif font-bold shrink-0 whitespace-nowrap transition ${
                        state.burstTimer > 0
                          ? 'bg-gold-500 text-paper-50 animate-pulse'
                          : state.swordIntent >= 100
                            ? 'bg-cinnabar-600 hover:bg-cinnabar-500 text-paper-50 shadow-sm cursor-pointer animate-bounce'
                            : 'bg-paper-200 text-ink-500 cursor-not-allowed'
                      }`}
                    >
                      {state.burstTimer > 0 ? t(locale, 'burstBtnActive') : t(locale, 'burstBtn')}
                    </button>
                  </div>

                  {/* Skills Loadout, Tree & Guardian Boss Row */}
                  <div className="rounded-xl bg-paper-100/90 border border-paper-300/80 p-3">
                    <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-serif font-bold text-xs text-ink-800">{t(locale, 'skillsTitle')}</span>
                        <label className="text-[11px] text-ink-500 flex items-center gap-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={state.autoCastSkills}
                            onChange={state.toggleAutoCast}
                            className="accent-jade-600"
                          />
                          {t(locale, 'autoCast')}
                        </label>
                        {/* Preset 1 / 2 Quick Toggle */}
                        <div className="flex rounded-md bg-paper-200/90 border border-paper-300 p-0.5 text-[10px]">
                          {([0, 1] as const).map((idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => state.switchSkillLoadout(idx)}
                              className={`px-1.5 py-0.5 rounded font-serif font-bold transition whitespace-nowrap ${
                                (state.activeLoadoutIndex ?? 0) === idx
                                  ? 'bg-ink-900 text-paper-50'
                                  : 'text-ink-600 hover:text-ink-900'
                              }`}
                            >
                              {idx === 0
                                ? locale === 'zh'
                                  ? '刷本'
                                  : 'Farm'
                                : locale === 'zh'
                                  ? '妖王'
                                  : 'Boss'}
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowSkillTree(true)}
                          className="px-2 py-0.5 rounded-md bg-jade-600 hover:bg-jade-500 text-paper-50 text-[10px] font-serif font-bold whitespace-nowrap transition shadow-2xs"
                        >
                          🌳 {locale === 'zh' ? '神通树/配招' : 'Skill Tree'}
                        </button>
                      </div>

                      {state.isBossFight || state.isTowerFight ? (
                        <button
                          type="button"
                          onClick={state.retreatBoss}
                          className="px-2.5 py-1 rounded-lg bg-paper-200 hover:bg-paper-300 text-ink-800 text-[11px] font-medium"
                        >
                          {t(locale, 'retreatBtn')}
                        </button>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={state.startTowerFight}
                            className="px-2.5 py-1 rounded-lg bg-gold-600 hover:bg-gold-500 text-paper-50 text-[11px] font-bold flex items-center gap-1 shadow-sm whitespace-nowrap transition"
                            title={`Floor ${state.towerFloor} (+${state.towerFloor * 3}% All Stats)`}
                          >
                            <Crown className="w-3 h-3" />
                            <span>{t(locale, 'towerBtn', { n: state.towerFloor + 1 })}</span>
                          </button>
                          <button
                            type="button"
                            onClick={state.startBossFight}
                            className="px-2.5 py-1 rounded-lg bg-cinnabar-600 hover:bg-cinnabar-500 text-paper-50 text-[11px] font-bold flex items-center gap-1 shadow-sm whitespace-nowrap transition"
                          >
                            <Skull className="w-3 h-3" />
                            <span>
                              {t(locale, 'bossBtn', {
                                name:
                                  locale === 'zh'
                                    ? currentGround.boss.name.replace('【妖王】', '').replace('【魔皇】', '')
                                    : `S${SECRET_GROUNDS.indexOf(currentGround) + 1}`,
                              })}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>

                    {(() => {
                      const activeBar = state.skillLoadouts?.[state.activeLoadoutIndex ?? 0] ?? ['qinglian'];
                      const activeCombos = getActiveSkillCombos(activeBar);
                      return (
                        <>
                          <div className="grid grid-cols-4 gap-2">
                            {[0, 1, 2, 3].map((slotIdx) => {
                              const skId = activeBar[slotIdx];
                              const sk = skId ? SKILLS.find((x) => x.id === skId) : null;
                              if (!sk) {
                                return (
                                  <button
                                    key={`empty_${slotIdx}`}
                                    type="button"
                                    onClick={() => setShowSkillTree(true)}
                                    className="p-2 rounded-lg border border-dashed border-paper-300 bg-paper-200/40 hover:border-jade-500 hover:bg-paper-100 text-center transition"
                                  >
                                    <div className="text-xs font-serif text-ink-400">
                                      + {locale === 'zh' ? '配置神通' : 'Equip'}
                                    </div>
                                    <div className="text-[9px] text-ink-400 mt-0.5">
                                      {locale === 'zh' ? '打开神通树' : 'Open Tree'}
                                    </div>
                                  </button>
                                );
                              }
                              const skLoc = locSkill(sk, locale);
                              const skLv = state.skillLevels?.[sk.id] ?? 1;
                              const cd = state.skillCooldowns[sk.id] ?? 0;
                              const ready = cd <= 0;
                              return (
                                <button
                                  key={sk.id}
                                  type="button"
                                  title={`${skLoc.desc}${
                                    skLv > 1
                                      ? locale === 'zh'
                                        ? `（第 ${skLv} 重：威力 +${(skLv - 1) * 18}%）`
                                        : ` (Lv.${skLv}: Power +${(skLv - 1) * 18}%)`
                                      : ''
                                  }`}
                                  onClick={() => state.castSkill(sk.id)}
                                  className={`p-2 rounded-lg border text-left transition relative overflow-hidden ${
                                    ready
                                      ? sk.isUltimate
                                        ? 'bg-amber-50 border-cinnabar-500 hover:bg-amber-100/80 shadow-xs'
                                        : 'bg-paper-50 border-jade-600/70 hover:bg-jade-100/50 shadow-xs'
                                      : 'bg-paper-200/60 border-paper-300/70 text-ink-500'
                                  }`}
                                >
                                  <div className="flex items-center justify-between text-xs font-serif font-bold text-ink-900 gap-1">
                                    <span className="truncate">{skLoc.name}</span>
                                    {cd > 0 ? (
                                      <span className="text-[10px] font-mono text-cinnabar-600 shrink-0">
                                        {Math.ceil(cd)}s
                                      </span>
                                    ) : (
                                      <span className="text-[9px] font-mono text-jade-700 shrink-0">
                                        {locale === 'zh' ? `${skLv}重` : `Lv.${skLv}`}
                                      </span>
                                    )}
                                  </div>
                                  <div className="mt-0.5 text-[10px] text-ink-500 truncate">
                                    {ready ? (locale === 'zh' ? sk.roleTag : t(locale, 'skillClick')) : t(locale, 'skillCd')}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                          {(activeCombos.length > 0 ||
                            (state.enemyDebuffs?.armorBreakTimer ?? 0) > 0 ||
                            (state.enemyDebuffs?.shockTimer ?? 0) > 0 ||
                            (state.taijiBuffTimer ?? 0) > 0) && (
                            <div className="mt-2 flex items-center gap-1.5 flex-wrap text-[10px]">
                              {activeCombos.map((rawC) => {
                                const c = locSkillCombo(rawC, locale);
                                return (
                                  <span
                                    key={c.id}
                                    title={c.desc}
                                    className="px-1.5 py-0.5 rounded bg-amber-50 border border-gold-500/60 text-gold-700 font-serif font-bold cursor-help"
                                  >
                                    {locale === 'zh' ? `✦ 合击·${c.name}` : `✦ Combo · ${c.name}`}
                                  </span>
                                );
                              })}
                              {(state.enemyDebuffs?.armorBreakTimer ?? 0) > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-cinnabar-100 text-cinnabar-600 font-bold">
                                  {locale === 'zh' ? '破甲' : 'Armor Break'} {Math.ceil(state.enemyDebuffs.armorBreakTimer)}s
                                </span>
                              )}
                              {(state.enemyDebuffs?.shockTimer ?? 0) > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-700 font-bold">
                                  {locale === 'zh' ? '感电' : 'Shock'} {Math.ceil(state.enemyDebuffs.shockTimer)}s
                                </span>
                              )}
                              {(state.taijiBuffTimer ?? 0) > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-gold-100 text-gold-700 font-bold">
                                  {locale === 'zh' ? '乾坤阵+35%' : 'Taiji +35%'} {Math.ceil(state.taijiBuffTimer)}s
                                </span>
                              )}
                            </div>
                          )}
                        </>
                      );
                    })()}
                  </div>

                  {/* Secret Grounds Selector + 3 Explore Routes */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-serif font-bold text-ink-700 whitespace-nowrap">{t(locale, 'routeLabel')}</span>
                    <div className="flex items-center gap-1.5 flex-1">
                      {(['safe', 'danger', 'mystery'] as ExploreRoute[]).map((rk) => {
                        const rm = ROUTE_META[rk];
                        const rLoc = locRoute(rk, rm, locale);
                        const active = state.exploreRoute === rk;
                        return (
                          <button
                            key={rk}
                            type="button"
                            onClick={() => state.setExploreRoute(rk)}
                            title={rLoc.desc}
                            className={`flex-1 py-1 px-2 rounded-lg border text-[10px] font-medium whitespace-nowrap transition ${
                              active
                                ? 'bg-ink-900 text-paper-50 border-ink-900 shadow-xs'
                                : 'bg-paper-100/80 text-ink-700 border-paper-300 hover:border-jade-600'
                            }`}
                          >
                            {rm.emoji} {rLoc.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px] text-ink-600">
                    <span className="font-serif font-bold whitespace-nowrap">
                      {t(locale, 'stagesTitle', { n: state.bossesDefeated.length, total: SECRET_GROUNDS.length })}
                    </span>
                    <div className="flex items-center gap-2.5">
                      <label className="text-[10px] text-ink-600 flex items-center gap-1 cursor-pointer whitespace-nowrap">
                        <input
                          type="checkbox"
                          checked={state.autoNextStage}
                          onChange={state.toggleAutoNextStage}
                          className="accent-jade-600"
                        />
                        {t(locale, 'autoNextStage')}
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          const unlockedList = SECRET_GROUNDS.filter((_, idx) =>
                            isGroundUnlocked(idx, state.realmId, state.bossesDefeated)
                          );
                          const latest = unlockedList[unlockedList.length - 1];
                          if (latest) {
                            state.selectGround(latest.id);
                            showToast(locale === 'zh' ? `已御剑直飞最高解锁关卡：${latest.name}` : `Jumped to highest stage!`);
                          }
                        }}
                        className="text-[10px] text-jade-600 hover:underline font-medium whitespace-nowrap"
                      >
                        {t(locale, 'jumpHighest')}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-0.5">
                    {SECRET_GROUNDS.map((g, idx) => {
                      const gLoc = locGround(g, idx, locale);
                      const prevCleared = idx === 0 || state.bossesDefeated.includes(SECRET_GROUNDS[idx - 1].id);
                      const realmOk = state.realmId >= g.minRealmId;
                      const unlocked = prevCleared && realmOk;
                      const active = state.groundId === g.id;
                      const cleared = state.bossesDefeated.includes(g.id);
                      const statusLabel = unlocked
                        ? active
                          ? t(locale, 'stageActive')
                          : cleared
                            ? t(locale, 'stageCleared')
                            : t(locale, 'stageGo')
                        : !prevCleared
                          ? t(locale, 'stageNeedPrev')
                          : t(locale, 'stageNeedRealm', { realm: locRealm(REALMS[g.minRealmId], locale).name });
                      return (
                        <button
                          key={g.id}
                          type="button"
                          disabled={!unlocked}
                          onClick={() => state.selectGround(g.id)}
                          className={`text-left p-2.5 rounded-xl border transition ${
                            active
                              ? 'bg-jade-100/75 border-jade-600 shadow-sm'
                              : unlocked
                                ? 'bg-paper-100/70 border-paper-300/80 hover:border-jade-500/50'
                                : 'bg-paper-200/50 border-paper-300/50 opacity-55 cursor-not-allowed'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-serif font-bold text-xs text-ink-900 truncate">
                              {gLoc.name} {cleared && <span className="text-gold-600">★</span>}
                            </span>
                            <span
                              className={`text-[10px] whitespace-nowrap shrink-0 ${
                                !unlocked
                                  ? 'text-ink-500'
                                  : active
                                    ? 'text-jade-600 font-bold'
                                    : cleared
                                      ? 'text-gold-600 font-medium'
                                      : 'text-ink-600'
                              }`}
                            >
                              {statusLabel}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[10px] text-ink-500 line-clamp-1">{gLoc.desc}</p>
                        </button>
                      );
                    })}
                  </div>

                  {/* Logs */}
                  <div className="rounded-xl bg-paper-100/80 border border-paper-300/70 p-2.5">
                    <div className="space-y-1 max-h-24 overflow-y-auto pr-1 text-[11px]">
                      {state.logs.map((log) => (
                        <div key={log.id} className="flex gap-2">
                          <span className="text-ink-500 font-mono text-[10px] shrink-0">{log.time}</span>
                          <span
                            className={
                              log.tone === 'epic'
                                ? 'text-gold-600 font-semibold'
                                : log.tone === 'breakthrough'
                                  ? 'text-cinnabar-600 font-bold'
                                  : log.tone === 'loot'
                                    ? 'text-jade-600 font-medium'
                                    : log.tone === 'warn'
                                      ? 'text-cinnabar-500'
                                      : 'text-ink-700'
                            }
                          >
                            {locLogText(log.text, locale)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {tab === 'bag' && (
                <div className="space-y-4">
                  {/* 4/8-Piece Rarity Set Resonance Banner + Paper-Doll Quick Button */}
                  <div
                    className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-xs flex-wrap ${
                      equipSetBonus.tier !== 'none'
                        ? 'bg-amber-50/90 border-gold-500/70 text-gold-700'
                        : 'bg-paper-100/80 border-paper-300/70 text-ink-500'
                    }`}
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-serif font-bold">
                        {equipSetBonus.tier !== 'none'
                          ? locale === 'zh'
                            ? `✦ 套装共鸣：【${equipSetBonus.name}】`
                            : `✦ Gear Set Active: [${equipSetBonus.tier.toUpperCase()} Set]`
                          : locale === 'zh'
                            ? '✦ 八格仙装共鸣：穿齐 4件 / 8件 灵/玄/仙品激活套装加成'
                            : '✦ Set Bonus: Equip 4 / 8 Spirit+ items'}
                      </span>
                      {equipSetBonus.tier !== 'none' && (
                        <span className="text-[11px] font-bold text-cinnabar-600 whitespace-nowrap">
                          {locale === 'zh'
                            ? `攻/灵+${equipSetBonus.atkPct}% · 暴+${equipSetBonus.critBonus}% · 闪+${equipSetBonus.dodgeBonus}%`
                            : `ATK/Qi +${equipSetBonus.atkPct}% · Crit +${equipSetBonus.critBonus}% · Dodge +${equipSetBonus.dodgeBonus}%`}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowStatsModal(true)}
                      className="px-2.5 py-1 rounded-lg bg-ink-900 hover:bg-ink-800 text-paper-50 text-[11px] font-serif font-bold whitespace-nowrap transition"
                    >
                      🧘 {locale === 'zh' ? '人形装备与属性视图' : 'Paper-Doll View'}
                    </button>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    {ALL_EQUIP_SLOTS.map((slot) => {
                      const item = state.equipped[slot];
                      const meta = item ? RARITY_META[item.rarity] : null;
                      const slotEmoji: Record<EquipSlot, string> = {
                        crown: '👑',
                        sword: '⚔️',
                        necklace: '📿',
                        talisman: '🧿',
                        robe: '👘',
                        bracer: '🛡️',
                        pants: '👖',
                        ring: '💍',
                      };
                      return (
                        <div
                          key={slot}
                          className={`p-2.5 rounded-xl border ${
                            meta ? `${meta.bgClass} ${meta.borderClass}` : 'bg-paper-100/70 border-paper-300/70'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px] text-ink-500">
                            <span className="flex items-center gap-1 whitespace-nowrap">
                              <span>{slotEmoji[slot]}</span> {locSlot(slot, SLOT_LABEL[slot], locale)}
                            </span>
                            {meta && (
                              <span className={`font-bold whitespace-nowrap ${meta.colorClass}`}>
                                {locRarity(item!.rarity, meta.label, locale)}
                              </span>
                            )}
                          </div>
                          {item ? (
                            <div className="mt-1">
                              <div className={`font-serif font-bold text-xs flex items-center gap-1 ${meta?.colorClass}`}>
                                <span className="truncate">{locArtifactName(item.name, locale)}</span>
                                {(item.enhanceLevel ?? 0) > 0 && (
                                  <span className="px-1 rounded bg-gold-600 text-paper-50 text-[9px] font-mono shrink-0">
                                    +{item.enhanceLevel}
                                  </span>
                                )}
                              </div>
                              <div className="mt-1 text-[10px] text-ink-700 flex flex-wrap gap-x-1.5 gap-y-0.5">
                                <span>{locale === 'zh' ? '攻' : 'ATK'}+{item.atkBonus}</span>
                                {(item.defBonus ?? 0) > 0 && <span className="text-jade-700">{locale === 'zh' ? '防' : 'DEF'}+{item.defBonus}</span>}
                                <span>{locale === 'zh' ? '灵' : 'Qi'}+{item.qiRateBonus}%</span>
                                <span>{locale === 'zh' ? '暴' : 'Crit'}+{item.critBonus}%</span>
                                {(item.dodgeBonus ?? 0) > 0 && <span className="text-sky-700">{locale === 'zh' ? '闪' : 'Dodge'}+{item.dodgeBonus}%</span>}
                              </div>
                              {item.affix && (
                                <div
                                  className="mt-1 inline-block px-1.5 py-0.2 rounded bg-ink-900/90 text-gold-100 text-[9px] font-medium"
                                  title={locAffix(item.affix, locale).desc}
                                >
                                  ★ {locAffix(item.affix, locale).name}
                                </div>
                              )}
                              <div className="mt-1.5 pt-1 border-t border-paper-300/60 flex gap-1">
                                <button
                                  type="button"
                                  disabled={state.ores < 3 || state.stones < 80}
                                  onClick={() => showToast(state.reforgeAffix(slot).msg)}
                                  title={locale === 'zh' ? '消耗 玄铁×3 + 灵石×80 洗炼词条' : 'Reforge affix (3 Ore + 80 Stones)'}
                                  className={`flex-1 py-0.5 rounded text-[9px] font-serif font-bold transition ${
                                    state.ores >= 3 && state.stones >= 80
                                      ? 'bg-paper-50 hover:bg-gold-100 border border-gold-500/60 text-gold-700'
                                      : 'bg-paper-200/70 text-ink-400 cursor-not-allowed'
                                  }`}
                                >
                                  {locale === 'zh' ? '🎲 洗炼' : '🎲 Reforge'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => showToast(state.enhanceEquipped(slot).msg)}
                                  title={locale === 'zh' ? '强化当前部位装备' : 'Enhance equipped item'}
                                  className="flex-1 py-0.5 rounded text-[9px] font-serif font-bold bg-paper-50 hover:bg-cinnabar-100 border border-cinnabar-500/50 text-cinnabar-600 transition"
                                >
                                  {locale === 'zh' ? '✦ 强化' : '✦ Enhance'}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="mt-2.5 text-[11px] text-ink-400">{t(locale, 'notEquipped')}</div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs text-ink-500">{t(locale, 'bagCount', { n: state.inventory.length })}</span>
                      {/* Auto-Melt Filter */}
                      <div className="flex items-center gap-1 text-[10px] bg-paper-200/70 px-1.5 py-0.5 rounded-lg border border-paper-300">
                        <span className="text-ink-600 font-medium">
                          {locale === 'zh' ? '自动熔炼:' : 'Auto-Melt:'}
                        </span>
                        {(
                          [
                            { k: 'off', zh: '关', en: 'Off' },
                            { k: 'common', zh: '凡品', en: 'Common' },
                            { k: 'spirit', zh: '≤灵品', en: '≤Spirit' },
                          ] as const
                        ).map((f) => (
                          <button
                            key={f.k}
                            type="button"
                            onClick={() => state.setAutoMeltFilter(f.k)}
                            className={`px-1.5 py-0.5 rounded font-bold transition ${
                              (state.autoMeltFilter ?? 'off') === f.k
                                ? 'bg-ink-900 text-paper-50'
                                : 'text-ink-600 hover:text-ink-900'
                            }`}
                          >
                            {locale === 'zh' ? f.zh : f.en}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => {
                          state.autoEquipBest();
                          showToast(locale === 'zh' ? '已自动换上最强法宝' : 'Auto-equipped strongest gear!');
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-jade-600 hover:bg-jade-500 text-paper-50 text-xs font-medium whitespace-nowrap transition"
                      >
                        {t(locale, 'autoEquipBtn')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const r = state.sellByRarity('common');
                          showToast(r.count > 0 ? `Sold ${r.count} (+${r.gained})` : locale === 'zh' ? '暂无凡品可售' : 'No Common gear to sell');
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-paper-200 hover:bg-paper-300 text-ink-800 text-xs font-medium whitespace-nowrap transition"
                      >
                        {t(locale, 'sellCommonBtn')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const r = state.sellByRarity('spirit');
                          showToast(r.count > 0 ? `Sold ${r.count} (+${r.gained})` : locale === 'zh' ? '暂无凡/灵品可售' : 'No ≤Spirit gear to sell');
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-paper-200 hover:bg-paper-300 text-ink-800 text-xs font-medium whitespace-nowrap transition"
                      >
                        {t(locale, 'sellSpiritBtn')}
                      </button>
                      <button
                        type="button"
                        onClick={handleMelt}
                        className="px-2.5 py-1.5 rounded-lg bg-gold-100 hover:bg-gold-500/30 text-gold-600 border border-gold-500/40 text-xs font-medium whitespace-nowrap transition"
                      >
                        {t(locale, 'sellAllTrashBtn')}
                      </button>
                    </div>
                  </div>

                  {state.inventory.length === 0 ? (
                    <div className="py-10 text-center text-xs text-ink-500">
                      {t(locale, 'bagEmpty')}
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2.5">
                      {state.inventory.map((item) => {
                        const meta = RARITY_META[item.rarity];
                        const sellPrice = meta.sellPrice + Math.round(item.power * 0.05);
                        return (
                          <div
                            key={item.id}
                            className={`text-left p-2.5 rounded-xl border ${meta.bgClass} ${meta.borderClass} flex flex-col justify-between gap-1.5`}
                          >
                            <div>
                              <div className="flex items-center justify-between text-[11px]">
                                <span className={`font-bold ${meta.colorClass}`}>{locRarity(item.rarity, meta.label, locale)}</span>
                                <div className="flex items-center gap-1.5">
                                  <span className="text-ink-500">{locSlot(item.slot, SLOT_LABEL[item.slot], locale)}</span>
                                  <button
                                    type="button"
                                    onClick={() => state.toggleLockItem(item.id)}
                                    title={item.locked ? 'Locked' : 'Lock'}
                                    className={`p-0.5 rounded transition ${
                                      item.locked
                                        ? 'text-gold-600 bg-gold-100/80'
                                        : 'text-ink-400 hover:text-ink-700'
                                    }`}
                                  >
                                    {item.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                                  </button>
                                </div>
                              </div>
                              <div className="mt-0.5 font-serif font-bold text-sm text-ink-900 flex items-center gap-1">
                                <span className="truncate">{locArtifactName(item.name, locale)}</span>
                                {(item.enhanceLevel ?? 0) > 0 && (
                                  <span className="px-1 rounded bg-gold-600 text-paper-50 text-[9px] font-mono shrink-0">
                                    +{item.enhanceLevel}
                                  </span>
                                )}
                              </div>
                              <div className="mt-1 text-[11px] text-ink-700 flex flex-wrap gap-x-1.5 gap-y-0.5">
                                <span className="whitespace-nowrap">{locale === 'zh' ? '攻' : 'ATK'}+{item.atkBonus}</span>
                                {(item.defBonus ?? 0) > 0 && (
                                  <span className="whitespace-nowrap text-jade-700">{locale === 'zh' ? '防' : 'DEF'}+{item.defBonus}</span>
                                )}
                                <span className="whitespace-nowrap">{locale === 'zh' ? '灵' : 'Qi'}+{item.qiRateBonus}%</span>
                                <span className="whitespace-nowrap">{locale === 'zh' ? '暴' : 'Crit'}+{item.critBonus}%</span>
                                {(item.dodgeBonus ?? 0) > 0 && (
                                  <span className="whitespace-nowrap text-sky-700">{locale === 'zh' ? '闪' : 'Dod'}+{item.dodgeBonus}%</span>
                                )}
                              </div>
                              {item.affix && (
                                <div
                                  className="mt-0.5 text-[10px] text-cinnabar-600 font-semibold truncate"
                                  title={locAffix(item.affix, locale).desc}
                                >
                                  ★ {locAffix(item.affix, locale).name}：{locAffix(item.affix, locale).desc}
                                </div>
                              )}
                            </div>
                            <div className="flex gap-1.5 pt-1 border-t border-paper-300/60">
                              <button
                                type="button"
                                onClick={() => state.equipItem(item.id)}
                                className="flex-1 py-1 rounded-lg bg-ink-900 hover:bg-ink-800 text-paper-50 text-[10px] font-medium whitespace-nowrap transition"
                              >
                                {t(locale, 'equipBtn')}
                              </button>
                              <button
                                type="button"
                                disabled={item.locked}
                                onClick={() => {
                                  const p = state.sellItem(item.id);
                                  if (p > 0) showToast(locale === 'zh' ? `售出【${item.name}】，灵石 +${p}` : `Sold for +${p} Stones`);
                                }}
                                className={`px-2 py-1 rounded-lg border text-[10px] font-bold whitespace-nowrap transition ${
                                  item.locked
                                    ? 'bg-paper-200/70 border-paper-300 text-ink-400 cursor-not-allowed'
                                    : 'bg-paper-50 hover:bg-gold-100 border-paper-300 text-gold-600'
                                }`}
                              >
                                {item.locked ? t(locale, 'lockedLabel') : t(locale, 'sellPriceBtn', { p: sellPrice })}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {tab === 'crafts' && (
                <div className="space-y-4">
                  {/* 6 Slacking Life Modes */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-serif font-bold text-sm text-ink-900">
                        {t(locale, 'slackingHeader')}
                      </h3>
                      <span className="text-[11px] text-jade-600 font-medium">
                        {state.realmId >= 7 ? t(locale, 'cloneUnlocked') : t(locale, 'cloneLocked')}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {(Object.keys(SLACKING_META) as SlackingMode[]).map((mKey) => {
                        const m = SLACKING_META[mKey];
                        const mLoc = locSlacking(mKey, m, locale);
                        const active = state.slackingMode === mKey;
                        const isClone = state.cloneSlackingMode === mKey;
                        return (
                          <div
                            key={mKey}
                            className={`p-2.5 rounded-xl border transition ${
                              active
                                ? 'bg-jade-100/80 border-jade-600 shadow-sm'
                                : isClone
                                  ? 'bg-gold-100/75 border-gold-500'
                                  : 'bg-paper-100/85 border-paper-300/80'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-serif font-bold text-xs text-ink-900">
                                {m.emoji} {mLoc.name}
                              </span>
                              <div className="flex gap-1">
                                <button
                                  type="button"
                                  onClick={() => state.setSlackingMode(mKey)}
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-medium whitespace-nowrap ${
                                    active
                                      ? 'bg-jade-600 text-paper-50'
                                      : 'bg-paper-200 hover:bg-paper-300 text-ink-800'
                                  }`}
                                >
                                  {active ? t(locale, 'bodyActive') : t(locale, 'switchBtn')}
                                </button>
                                {state.realmId >= 7 && (
                                  <button
                                    type="button"
                                    onClick={() => state.setCloneSlackingMode(isClone ? null : mKey)}
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-medium whitespace-nowrap ${
                                      isClone
                                        ? 'bg-gold-600 text-paper-50'
                                        : 'bg-paper-200 hover:bg-gold-100 text-ink-700'
                                    }`}
                                  >
                                    {isClone ? t(locale, 'cloneActive') : t(locale, 'cloneBtn')}
                                  </button>
                                )}
                              </div>
                            </div>
                            <p className="mt-1 text-[10px] text-ink-600 leading-snug">{mLoc.desc}</p>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Sweeper Legacy + Fish Codex */}
                  <div className="grid grid-cols-12 gap-3">
                    <div className="col-span-5 p-3 rounded-xl bg-paper-100/90 border border-paper-300/80">
                      <div className="flex items-center justify-between text-xs font-serif font-bold text-ink-900">
                        <span>{t(locale, 'sweeperTitle')}</span>
                        <span className="text-gold-600">{state.sweeperPoints}%</span>
                      </div>
                      <div className="mt-2 h-2 w-full rounded-full bg-paper-200 overflow-hidden">
                        <div
                          className="h-full bg-gold-500 transition-all duration-300"
                          style={{ width: `${state.sweeperPoints}%` }}
                        />
                      </div>
                      <p className="mt-1.5 text-[10px] text-ink-500">
                        {state.sweeperPoints >= 100 ? t(locale, 'sweeperDone') : t(locale, 'sweeperDesc')}
                      </p>

                      {/* Side Craft Compact Switch */}
                      <div className="mt-2.5 pt-2 border-t border-paper-300/60 space-y-1.5">
                        <div className="text-[10px] text-ink-600 font-medium">{t(locale, 'bgGather')}</div>
                        <div className="grid grid-cols-3 gap-1">
                          {(['fishing', 'herbalism', 'mining'] as CraftType[]).map((cKey) => (
                            <button
                              key={cKey}
                              type="button"
                              onClick={() => state.setActiveCraft(cKey)}
                              className={`py-1 px-1.5 rounded text-[10px] font-medium whitespace-nowrap text-center transition ${
                                state.activeCraft === cKey
                                  ? 'bg-ink-900 text-paper-50'
                                  : 'bg-paper-200 text-ink-700 hover:bg-paper-300'
                              }`}
                            >
                              {locCraft(cKey, CRAFT_META[cKey].title, locale)}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="col-span-7 p-3 rounded-xl bg-paper-100/90 border border-paper-300/80">
                      <div className="flex items-center justify-between text-xs font-serif font-bold text-ink-900 mb-1.5">
                        <span>{t(locale, 'fishCodexTitle', { n: state.fishCodex.length, total: FISH_CODEX.length })}</span>
                        <span className="text-[10px] text-jade-600">{t(locale, 'fishBonus', { n: state.fishCodex.length * 3 })}</span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {FISH_CODEX.map((f) => {
                          const fLoc = locFish(f.id, f.name, f.desc, locale);
                          const got = state.fishCodex.includes(f.id);
                          const meta = RARITY_META[f.rarity];
                          return (
                            <div
                              key={f.id}
                              title={got ? fLoc.desc : locale === 'zh' ? '切换【灵溪垂钓】有几率钓得' : 'Switch to Jade Fishing to catch'}
                              className={`px-2 py-1 rounded-lg border text-[10px] truncate ${
                                got
                                  ? `${meta.bgClass} ${meta.borderClass} ${meta.colorClass} font-bold`
                                  : 'bg-paper-200/50 border-paper-300/50 text-ink-500'
                              }`}
                            >
                              {got ? fLoc.name : '???'}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Diversified Artifact Forge & Celestial Tailor Workshop */}
                  <div className="grid grid-cols-12 gap-3">
                    {/* Left: Artifact Forge (Sword & Talisman + Weapon Enhancement) */}
                    <div className="col-span-6 p-3.5 rounded-xl bg-paper-100/90 border border-paper-300/80 flex flex-col justify-between gap-2.5">
                      <div>
                        <div className="flex items-center justify-between">
                          <h3 className="font-serif font-bold text-sm text-ink-900 flex items-center gap-1.5">
                            <Hammer className="w-4 h-4 text-gold-600" />
                            {locale === 'zh' ? '炼器炉 · 兵刃护符' : 'Artifact Forge · Weapons'}
                          </h3>
                          <span className="text-[10px] text-ink-500">
                            {locale === 'zh' ? `玄铁 ${state.ores}` : `Ores ${state.ores}`}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[10px] text-ink-500">
                          {locale === 'zh'
                            ? '定向锻造灵品以上飞剑/护符，并可消耗玄铁对穿戴兵刃淬锋强化。'
                            : 'Forge Spirit+ Swords/Talismans & temper equipped weapons with Ores.'}
                        </p>

                        <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                          {(
                            [
                              { slot: 'sword', icon: '⚔️', zh: '锻造飞剑', en: 'Forge Sword', costZh: '铁×5 · 石×60', costEn: '5 Ore · 60 St', ok: state.ores >= 5 && state.stones >= 60 },
                              { slot: 'talisman', icon: '🧿', zh: '祭炼玉符', en: 'Forge Charm', costZh: '铁×4 草×2 石×60', costEn: '4O · 2H · 60S', ok: state.ores >= 4 && state.herbs >= 2 && state.stones >= 60 },
                              { slot: 'necklace', icon: '📿', zh: '祭炼项链', en: 'Forge Necklace', costZh: '铁×4 草×2 石×60', costEn: '4O · 2H · 60S', ok: state.ores >= 4 && state.herbs >= 2 && state.stones >= 60 },
                              { slot: 'ring', icon: '💍', zh: '祭炼灵戒', en: 'Forge Ring', costZh: '铁×4 草×2 石×60', costEn: '4O · 2H · 60S', ok: state.ores >= 4 && state.herbs >= 2 && state.stones >= 60 },
                            ] as const
                          ).map((f) => (
                            <button
                              key={f.slot}
                              type="button"
                              disabled={!f.ok}
                              onClick={() => showToast(state.forgeArtifact(f.slot).msg)}
                              className={`p-1.5 rounded-lg text-left border transition ${
                                f.ok
                                  ? f.slot === 'sword'
                                    ? 'bg-gold-600 hover:bg-gold-500 text-paper-50 border-gold-600 shadow-xs'
                                    : 'bg-ink-900 hover:bg-ink-800 text-paper-50 border-ink-900 shadow-xs'
                                  : 'bg-paper-200 text-ink-500 border-paper-300 cursor-not-allowed'
                              }`}
                            >
                              <div className="text-[11px] font-serif font-bold">
                                {f.icon} {locale === 'zh' ? f.zh : f.en}
                              </div>
                              <div className="text-[9px] opacity-85">{locale === 'zh' ? f.costZh : f.costEn}</div>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Weapon & Talisman Enhancement Row */}
                      <div className="pt-2 border-t border-paper-300/70 grid grid-cols-2 gap-2">
                        {(['sword', 'talisman'] as const).map((slot) => {
                          const eq = state.equipped[slot];
                          const lv = eq?.enhanceLevel ?? 0;
                          const isMax = lv >= MAX_ENHANCE_LEVEL;
                          const cost = getEnhanceCost(slot, lv);
                          const canAfford = Boolean(eq && !isMax && state.ores >= cost.ores && state.stones >= cost.stones);
                          return (
                            <button
                              key={slot}
                              type="button"
                              disabled={!canAfford}
                              onClick={() => showToast(state.enhanceEquipped(slot).msg)}
                              className={`p-2 rounded-lg border text-left transition ${
                                canAfford
                                  ? 'bg-paper-50 hover:bg-gold-100/70 border-gold-500/60 text-ink-900'
                                  : 'bg-paper-200/60 border-paper-300/70 text-ink-500 cursor-not-allowed'
                              }`}
                            >
                              <div className="flex items-center justify-between text-[11px] font-serif font-bold">
                                <span>
                                  {slot === 'sword'
                                    ? locale === 'zh'
                                      ? '🔥 飞剑淬锋'
                                      : 'Temper Sword'
                                    : locale === 'zh'
                                      ? '✨ 护符注灵'
                                      : 'Infuse Charm'}
                                </span>
                                {eq && (
                                  <span className="text-[10px] font-mono text-gold-600">
                                    +{lv}/{MAX_ENHANCE_LEVEL}
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-ink-500 mt-0.5 truncate">
                                {!eq
                                  ? locale === 'zh'
                                    ? '未穿戴'
                                    : 'Unequipped'
                                  : isMax
                                    ? locale === 'zh'
                                      ? '已满级'
                                      : 'Maxed'
                                    : locale === 'zh'
                                      ? `铁×${cost.ores} · 石×${cost.stones}`
                                      : `${cost.ores} Ore · ${cost.stones} St`}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Right: Celestial Tailor (Robe Tailoring & Robe Enhancement) */}
                    <div className="col-span-6 p-3.5 rounded-xl bg-paper-100/90 border border-jade-500/40 flex flex-col justify-between gap-2.5">
                      <div>
                        <div className="flex items-center justify-between">
                          <h3 className="font-serif font-bold text-sm text-ink-900 flex items-center gap-1.5">
                            <Shield className="w-4 h-4 text-jade-600" />
                            {locale === 'zh' ? '仙衣裁缝坊 · 法衣强化' : 'Celestial Tailor · Robes'}
                          </h3>
                          <span className="text-[10px] text-jade-600 font-medium">
                            {locale === 'zh' ? `灵草 ${state.herbs}` : `Herbs ${state.herbs}`}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[10px] text-ink-500">
                          {locale === 'zh'
                            ? '灵草抽丝织造道袍（换装即时改变水墨立绘），织绣强化大幅提升吐纳与气血上限！'
                            : 'Weave Spirit+ Robes (updates portrait live) & stitch-enhance for Qi & Max HP!'}
                        </p>

                        <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                          {(
                            [
                              { slot: 'robe', icon: '👘', zh: '织造道袍', en: 'Weave Robe' },
                              { slot: 'crown', icon: '👑', zh: '织造道冠', en: 'Weave Crown' },
                              { slot: 'bracer', icon: '🛡️', zh: '织造护腕', en: 'Weave Bracer' },
                              { slot: 'pants', icon: '👖', zh: '织造下装', en: 'Weave Greaves' },
                            ] as const
                          ).map((a) => {
                            const ok = state.herbs >= 5 && state.stones >= 60;
                            return (
                              <button
                                key={a.slot}
                                type="button"
                                disabled={!ok}
                                onClick={() => showToast(state.tailorRobe(a.slot).msg)}
                                className={`p-1.5 rounded-lg text-left border transition ${
                                  ok
                                    ? 'bg-jade-600 hover:bg-jade-500 text-paper-50 border-jade-600 shadow-xs'
                                    : 'bg-paper-200 text-ink-500 border-paper-300 cursor-not-allowed'
                                }`}
                              >
                                <div className="text-[11px] font-serif font-bold">
                                  {a.icon} {locale === 'zh' ? a.zh : a.en}
                                </div>
                                <div className="text-[9px] opacity-90">
                                  {locale === 'zh' ? '灵草×5 · 灵石×60' : '5 Herbs · 60 St'}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Equipped Robe Dedicated Enhancement Panel */}
                      {(() => {
                        const eqRobe = state.equipped.robe;
                        const lv = eqRobe?.enhanceLevel ?? 0;
                        const isMax = lv >= MAX_ENHANCE_LEVEL;
                        const cost = getEnhanceCost('robe', lv);
                        const canEnhanceRobe = Boolean(
                          eqRobe && !isMax && state.herbs >= cost.herbs && state.stones >= cost.stones
                        );
                        return (
                          <div className="pt-2 border-t border-paper-300/70 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-[11px] font-serif font-bold text-ink-900 truncate">
                                🪡 {locale === 'zh' ? '法衣织绣强化' : 'Robe Enhancement'}
                                {eqRobe && (
                                  <span className="ml-1 text-jade-600 font-mono">
                                    +{lv}/{MAX_ENHANCE_LEVEL}
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-ink-500 truncate">
                                {!eqRobe
                                  ? locale === 'zh'
                                    ? '请先织造并装备一件法衣'
                                    : 'Tailor & equip a robe first'
                                  : isMax
                                    ? locale === 'zh'
                                      ? `【${eqRobe.name}】气血上限 +${lv * 8}%（已圆满）`
                                      : `Maxed! HP +${lv * 8}%`
                                    : locale === 'zh'
                                      ? `${eqRobe.name} · 每级气血+8% / 吐纳↑`
                                      : `${locArtifactName(eqRobe.name, locale)} · +8% HP/Lv`}
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={!canEnhanceRobe}
                              onClick={() => showToast(state.enhanceEquipped('robe').msg)}
                              className={`px-3 py-1.5 rounded-lg text-[11px] font-serif font-bold shrink-0 whitespace-nowrap transition ${
                                canEnhanceRobe
                                  ? 'bg-cinnabar-600 hover:bg-cinnabar-500 text-paper-50 shadow-xs'
                                  : 'bg-paper-200 text-ink-500 cursor-not-allowed'
                              }`}
                            >
                              {isMax
                                ? locale === 'zh'
                                  ? '已满级'
                                  : 'Maxed'
                                : locale === 'zh'
                                  ? `强化（草×${cost.herbs} 石×${cost.stones}）`
                                  : `Upgrade (${cost.herbs}H ${cost.stones}S)`}
                            </button>
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              )}

              {tab === 'cave' && (
                <div className="space-y-4">
                  {/* 60fps 2.5D Isometric Living Cave Sanctuary with Day/Night Cycle */}
                  <IsometricCaveCanvas onNotify={showToast} />

                  {/* 5 Dao Paths Selection (3-col readable cards, full desc) */}
                  <div id="dao-paths-section" className="p-3.5 rounded-xl bg-paper-100/90 border border-paper-300/80">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <h3 className="font-serif font-bold text-sm text-ink-900">{t(locale, 'daoPathsTitle')}</h3>
                      <span className="text-[11px] text-ink-500 whitespace-nowrap">
                        {state.realmId < 1
                          ? t(locale, 'daoLockedHint')
                          : state.daoPath
                            ? t(locale, 'daoSwitchHint')
                            : t(locale, 'daoFreeHint')}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {DAO_PATHS.map((p) => {
                        const pLoc = locDaoPath(p, locale);
                        const active = state.daoPath === p.id;
                        const locked = state.realmId < 1;
                        const pLv = state.daoPathLevels?.[p.id] ?? 1;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              const res = state.chooseDaoPath(p.id);
                              showToast(res.msg);
                            }}
                            title={pLoc.desc}
                            className={`p-2.5 rounded-xl border text-left transition ${
                              active
                                ? 'bg-gold-100/90 border-gold-600 shadow-sm'
                                : locked
                                  ? 'bg-paper-200/50 border-paper-300/70 opacity-75 hover:border-paper-300'
                                  : 'bg-paper-50/90 border-paper-300/80 hover:border-jade-500'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-serif font-bold text-xs text-ink-900 whitespace-nowrap">
                                {pLoc.name}
                              </span>
                              <span className="text-[10px] text-cinnabar-600 font-medium whitespace-nowrap">
                                {active
                                  ? locale === 'zh'
                                    ? `${pLv}重 · 当前`
                                    : `Lv.${pLv} · Active`
                                  : pLv > 1
                                    ? locale === 'zh'
                                      ? `${pLv}重`
                                      : `Lv.${pLv}`
                                    : pLoc.tag}
                              </span>
                            </div>
                            <p className="mt-1 text-[10px] text-ink-600 leading-snug">{pLoc.desc}</p>
                          </button>
                        );
                      })}
                    </div>

                    {/* Active Dao Path Mastery Development Panel (1-10 + 3/6/9 Milestones!) */}
                    {state.daoPath &&
                      (() => {
                        const rawActiveDao = DAO_PATHS.find((p) => p.id === state.daoPath);
                        if (!rawActiveDao) return null;
                        const activeDao = locDaoPath(rawActiveDao, locale);
                        const curLv = state.daoPathLevels?.[activeDao.id] ?? 1;
                        const isMax = curLv >= MAX_DAO_LEVEL;
                        const upCost = getDaoUpgradeCost(curLv);
                        const canUp = !isMax && state.stones >= upCost;
                        return (
                          <div className="mt-3 pt-3 border-t border-paper-300/80 space-y-2.5">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <div>
                                <div className="font-serif font-bold text-xs text-ink-900 flex items-center gap-1.5">
                                  <span>
                                    {locale === 'zh'
                                      ? `✦ 本命流派修炼：【${activeDao.name}】`
                                      : `✦ Dao Path Mastery: [${activeDao.name}]`}
                                  </span>
                                  <span className="px-1.5 py-0.2 rounded bg-gold-600 text-paper-50 font-mono text-[10px]">
                                    {locale === 'zh' ? `第 ${curLv} / ${MAX_DAO_LEVEL} 重` : `Lv.${curLv} / ${MAX_DAO_LEVEL}`}
                                  </span>
                                  {curLv > 1 && (
                                    <span className="text-[10px] text-jade-700 font-bold">
                                      {locale === 'zh'
                                        ? `大道精通：攻/灵 +${(curLv - 1) * 6}%`
                                        : `Mastery: ATK/Qi +${(curLv - 1) * 6}%`}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] text-ink-500 mt-0.5">{activeDao.synergyTip}</div>
                              </div>
                              <button
                                type="button"
                                disabled={!canUp}
                                onClick={() => showToast(state.upgradeDaoPath().msg)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-serif font-bold shrink-0 whitespace-nowrap transition ${
                                  isMax
                                    ? 'bg-paper-200 text-gold-600 cursor-default'
                                    : canUp
                                      ? 'bg-cinnabar-600 hover:bg-cinnabar-500 text-paper-50 shadow-xs'
                                      : 'bg-paper-200 text-ink-500 cursor-not-allowed'
                                }`}
                              >
                                {isMax
                                  ? locale === 'zh'
                                    ? '大道圆满'
                                    : 'Max Mastery'
                                  : locale === 'zh'
                                    ? `参悟进阶 (${upCost} 灵石)`
                                    : `Ascend (${upCost} St)`}
                              </button>
                            </div>

                            <div className="grid grid-cols-3 gap-2">
                              {activeDao.milestones.map((m) => {
                                const unlocked = curLv >= m.lv;
                                return (
                                  <div
                                    key={m.lv}
                                    className={`p-2 rounded-lg border text-[10px] transition ${
                                      unlocked
                                        ? 'bg-amber-50/90 border-gold-500/80 shadow-2xs'
                                        : 'bg-paper-50/70 border-paper-300/70 opacity-75'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-1">
                                      <span className={`font-serif font-bold ${unlocked ? 'text-cinnabar-600' : 'text-ink-600'}`}>
                                        {unlocked ? '✦ ' : ''}{m.title}
                                      </span>
                                      <span
                                        className={`px-1 rounded text-[9px] font-mono font-bold ${
                                          unlocked ? 'bg-jade-600 text-paper-50' : 'bg-paper-200 text-ink-500'
                                        }`}
                                      >
                                        {locale === 'zh'
                                          ? `${m.lv}重${unlocked ? '已成' : '解锁'}`
                                          : `Lv.${m.lv}${unlocked ? ' ✓' : ''}`}
                                      </span>
                                    </div>
                                    <p className="mt-1 text-ink-700 leading-snug">{m.desc}</p>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })()}
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      {
                        type: 'array' as const,
                        name: locale === 'zh' ? '聚灵阵' : 'Spirit Array',
                        level: state.arrayLevel,
                        desc: locale === 'zh' ? '每重提升基础吐纳 +3.8/秒' : '+3.8 Base Qi/s per level',
                      },
                      {
                        type: 'sword' as const,
                        name: locale === 'zh' ? '剑意淬炼' : 'Sword Temper',
                        level: state.swordLevel,
                        desc: locale === 'zh' ? '每重提升御剑攻击 +6' : '+6 Base Sword ATK per level',
                      },
                      {
                        type: 'luck' as const,
                        name: locale === 'zh' ? '灵眼寻宝' : 'Treasure Eye',
                        level: state.luckLevel,
                        desc: locale === 'zh' ? '大幅提升玄品/仙品掉率' : 'Boosts Mystic & Immortal drop rate',
                      },
                    ].map((u) => {
                      const cost = getUpgradeCost(u.type, u.level);
                      const affordable = state.stones >= cost;
                      return (
                        <div
                          key={u.type}
                          className="p-3.5 rounded-xl bg-paper-100/90 border border-paper-300/80 flex flex-col justify-between"
                        >
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="font-serif font-bold text-sm text-ink-900">{u.name}</span>
                              <span className="text-xs font-bold text-jade-600">
                                {locale === 'zh' ? `${u.level} 重` : `Lv.${u.level}`}
                              </span>
                            </div>
                            <p className="mt-1.5 text-[11px] text-ink-500">{u.desc}</p>
                          </div>
                          <button
                            type="button"
                            disabled={!affordable}
                            onClick={() => state.upgradeCave(u.type)}
                            className={`mt-3 w-full py-1.5 rounded-lg text-xs font-medium transition ${
                              affordable
                                ? 'bg-ink-900 hover:bg-ink-800 text-paper-50'
                                : 'bg-paper-200 text-ink-500 cursor-not-allowed'
                            }`}
                          >
                            {t(locale, 'upgradeBtn', { cost })}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <div className="p-4 rounded-xl bg-paper-100/90 border border-paper-300/80">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <h3 className="font-serif font-bold text-sm text-ink-900 flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-cinnabar-600" /> {t(locale, 'alchemyTitle')}
                      </h3>
                      <div className="flex items-center gap-1 text-[11px]">
                        <span className="text-ink-500 mr-0.5">
                          {locale === 'zh' ? '炼制炉数：' : 'Batch:'}
                        </span>
                        {(['1', '5', '10', 'max'] as const).map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => {
                              setCraftQtyMode(mode);
                              if (mode !== 'max') setCraftCustomQty(Number(mode));
                            }}
                            className={`px-2 py-0.5 rounded-md border font-medium transition ${
                              craftQtyMode === mode
                                ? 'bg-ink-900 text-paper-50 border-ink-900'
                                : 'bg-paper-50 text-ink-700 border-paper-300 hover:bg-paper-200'
                            }`}
                          >
                            {mode === 'max' ? (locale === 'zh' ? '最大' : 'Max') : `×${mode}`}
                          </button>
                        ))}
                        <input
                          type="number"
                          min={1}
                          max={999}
                          value={craftCustomQty}
                          onChange={(e) => {
                            const v = Math.max(1, Math.min(999, Math.floor(Number(e.target.value) || 1)));
                            setCraftCustomQty(v);
                            setCraftQtyMode('custom');
                          }}
                          title={locale === 'zh' ? '自定义炼制炉数（1~999）' : 'Custom batch count (1-999)'}
                          className={`w-12 px-1.5 py-0.5 rounded-md border text-center font-mono text-[11px] bg-paper-50 focus:outline-none ${
                            craftQtyMode === 'custom'
                              ? 'border-cinnabar-600 text-cinnabar-600 font-bold'
                              : 'border-paper-300 text-ink-700'
                          }`}
                        />
                      </div>
                    </div>

                    {(() => {
                      const resolveBatches = (maxAff: number) => {
                        if (craftQtyMode === 'max') return maxAff;
                        const target = craftQtyMode === 'custom' ? craftCustomQty : Number(craftQtyMode);
                        return target;
                      };
                      const maxHeal = Math.floor(state.herbs / 2);
                      const healBatches = resolveBatches(maxHeal);
                      const canCraftHeal = maxHeal > 0 && (craftQtyMode === 'max' || maxHeal >= healBatches);
                      const healCostHerbs = Math.max(1, healBatches) * 2;

                      const maxBreak = Math.min(Math.floor(state.herbs / 5), Math.floor(state.stones / 40));
                      const breakBatches = resolveBatches(maxBreak);
                      const canCraftBreak = maxBreak > 0 && (craftQtyMode === 'max' || maxBreak >= breakBatches);
                      const breakCostHerbs = Math.max(1, breakBatches) * 5;
                      const breakCostStones = Math.max(1, breakBatches) * 40;

                      const maxQi = Math.floor(state.herbs / 3);
                      const qiBatches = resolveBatches(maxQi);
                      const canCraftQi = maxQi > 0 && (craftQtyMode === 'max' || maxQi >= qiBatches);
                      const qiCostHerbs = Math.max(1, qiBatches) * 3;

                      return (
                        <div className="mt-3 grid grid-cols-3 gap-2.5">
                          <div className="p-3 rounded-lg bg-paper-50 border border-paper-300/70 flex flex-col justify-between gap-2">
                            <div>
                              <div className="font-serif font-bold text-sm text-jade-600 whitespace-nowrap">
                                {t(locale, 'craftHealTitle')}
                              </div>
                              <div className="text-[11px] text-ink-500 whitespace-nowrap">{t(locale, 'craftHealDesc')}</div>
                              <div className="text-[11px] text-ink-500 mt-0.5 whitespace-nowrap">
                                {locale === 'zh'
                                  ? `耗 灵草×${healCostHerbs}（现有 ${state.healPills}）`
                                  : `Cost ${healCostHerbs} Herbs (Own ${state.healPills})`}
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={!canCraftHeal}
                              onClick={() => {
                                const res = state.craftPill('heal', craftQtyMode === 'max' ? maxHeal : healBatches);
                                if (res.ok) {
                                  showToast(
                                    locale === 'zh'
                                      ? `开炉 ${res.batches} 次，炼成回春丹 ×${res.output}${res.bonusProcs > 0 ? `（${res.bonusProcs}炉双成）` : ''}`
                                      : `Brewed ${res.batches}× → Heal Pill ×${res.output}`
                                  );
                                }
                              }}
                              className={`w-full py-1.5 rounded-lg text-xs font-medium transition ${
                                canCraftHeal
                                  ? 'bg-jade-600 hover:bg-jade-500 text-paper-50'
                                  : 'bg-paper-200 text-ink-500 cursor-not-allowed'
                              }`}
                            >
                              {craftQtyMode === 'max'
                                ? locale === 'zh'
                                  ? `最大炼制（${maxHeal}炉）`
                                  : `Brew Max (${maxHeal})`
                                : locale === 'zh'
                                  ? `炼制 ×${healBatches}`
                                  : `Brew ×${healBatches}`}
                            </button>
                          </div>

                          <div className="p-3 rounded-lg bg-paper-50 border border-paper-300/70 flex flex-col justify-between gap-2">
                            <div>
                              <div className="font-serif font-bold text-sm text-cinnabar-600 whitespace-nowrap">
                                {t(locale, 'craftBreakTitle')}
                              </div>
                              <div className="text-[11px] text-ink-500 whitespace-nowrap">{t(locale, 'craftBreakDesc')}</div>
                              <div className="text-[11px] text-ink-500 mt-0.5 whitespace-nowrap">
                                {locale === 'zh'
                                  ? `耗 灵草×${breakCostHerbs} + 灵石×${breakCostStones}`
                                  : `Cost ${breakCostHerbs} Herbs + ${breakCostStones} Stones`}
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={!canCraftBreak}
                              onClick={() => {
                                const res = state.craftPill('break', craftQtyMode === 'max' ? maxBreak : breakBatches);
                                if (res.ok) {
                                  showToast(
                                    locale === 'zh'
                                      ? `开炉 ${res.batches} 次，炼成破境丹 ×${res.output}${res.bonusProcs > 0 ? `（${res.bonusProcs}炉双成）` : ''}`
                                      : `Brewed ${res.batches}× → Break Pill ×${res.output}`
                                  );
                                }
                              }}
                              className={`w-full py-1.5 rounded-lg text-xs font-medium transition ${
                                canCraftBreak
                                  ? 'bg-cinnabar-600 hover:bg-cinnabar-500 text-paper-50'
                                  : 'bg-paper-200 text-ink-500 cursor-not-allowed'
                              }`}
                            >
                              {craftQtyMode === 'max'
                                ? locale === 'zh'
                                  ? `最大炼制（${maxBreak}炉）`
                                  : `Brew Max (${maxBreak})`
                                : locale === 'zh'
                                  ? `炼制 ×${breakBatches}`
                                  : `Brew ×${breakBatches}`}
                            </button>
                          </div>

                          <div className="p-3 rounded-lg bg-paper-50 border border-paper-300/70 flex flex-col justify-between gap-2">
                            <div>
                              <div className="font-serif font-bold text-sm text-gold-600 whitespace-nowrap">
                                {t(locale, 'craftQiTitle')}
                              </div>
                              <div className="text-[11px] text-ink-500 whitespace-nowrap">{t(locale, 'craftQiDesc')}</div>
                              <div className="text-[11px] text-ink-500 mt-0.5 whitespace-nowrap">
                                {locale === 'zh' ? `耗 灵草×${qiCostHerbs}` : `Cost ${qiCostHerbs} Herbs`}
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={!canCraftQi}
                              onClick={() => {
                                const res = state.craftPill('qi', craftQtyMode === 'max' ? maxQi : qiBatches);
                                if (res.ok) {
                                  showToast(
                                    locale === 'zh'
                                      ? `炼服凝气丹 ${res.batches} 炉，修为 +${res.output}${res.bonusProcs > 0 ? `（${res.bonusProcs}炉双成）` : ''}`
                                      : `Brewed ${res.batches}× Qi Elixir (+${res.output} Qi)`
                                  );
                                }
                              }}
                              className={`w-full py-1.5 rounded-lg text-xs font-medium transition ${
                                canCraftQi
                                  ? 'bg-gold-600 hover:bg-gold-500 text-paper-50'
                                  : 'bg-paper-200 text-ink-500 cursor-not-allowed'
                              }`}
                            >
                              {craftQtyMode === 'max'
                                ? locale === 'zh'
                                  ? `最大炼服（${maxQi}炉）`
                                  : `Brew Max (${maxQi})`
                                : locale === 'zh'
                                  ? `炼服 ×${qiBatches}`
                                  : `Brew ×${qiBatches}`}
                            </button>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              )}

              {tab === 'pets' && <CompanionsPanel onNotify={showToast} />}
            </div>
          </main>
        </div>

        {/* Steam-style Achievement Unlocked Banner (Top-Right, never blocks bottom controls) */}
        {state.recentAchievement && (
          <button
            type="button"
            onClick={state.dismissAchievement}
            className="absolute top-16 right-5 z-50 px-4 py-3 rounded-xl bg-ink-900/95 border border-gold-500 text-left shadow-2xl flex items-center gap-3 hover:bg-ink-800 transition"
          >
            <div className="w-8 h-8 rounded-lg bg-gold-600 text-paper-50 flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] text-gold-500 font-bold tracking-wider">{t(locale, 'achUnlocked')}</div>
              <div className="font-serif font-bold text-sm text-paper-50">{state.recentAchievement.title}</div>
              <div className="text-[11px] text-paper-200">{state.recentAchievement.rewardText}</div>
            </div>
          </button>
        )}

        {/* Toast Notification (Top-Center, pointer-events-none so it never blocks clicks) */}
        {toast && (
          <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 px-4 py-2 rounded-full bg-ink-900/90 text-paper-50 text-xs font-medium shadow-lg z-50 whitespace-nowrap">
            {toast}
          </div>
        )}

        {/* Free Trial -> Full Edition Activation Modal */}
        {state.showUnlockModal && (
          <div className="absolute inset-0 bg-ink-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <div className="w-96 rounded-2xl bg-paper-50 border-2 border-gold-500 p-5 shadow-2xl text-center space-y-3">
              <div className="inline-block px-3 py-0.5 rounded-full bg-gold-100 text-gold-600 text-xs font-serif font-bold border border-gold-500/50">
                {locale === 'zh' ? '✦ 免费试玩版 · 仙缘解锁' : '✦ Free Trial · Unlock Full Edition'}
              </div>
              <h3 className="font-serif font-bold text-lg text-ink-900">
                {locale === 'zh' ? '解锁《桌面修仙录》完整版' : 'Unlock Desktop Xiuxian Full'}
              </h3>
              <p className="text-xs text-ink-600 leading-relaxed">
                {locale === 'zh'
                  ? `试玩版可免费畅玩前 ${DEMO_MAX_STAGE_INDEX + 1} 关秘境妖王并修至炼气圆满。输入仙缘激活码即可保留全部修为存档，永久解锁：`
                  : `Free Trial includes Stages 1–${DEMO_MAX_STAGE_INDEX + 1} & up to Qi Refining Peak. Enter your code to keep your save & unlock:`}
              </p>
              <div className="p-3 rounded-xl bg-paper-100/90 border border-paper-300/80 text-left text-[11px] text-ink-700 space-y-1">
                <div>✓ {locale === 'zh' ? '全部 50 重秘境关卡与 3 大水墨镇守妖王' : 'All 50 Secret Grounds & Guardian Bosses'}</div>
                <div>✓ {locale === 'zh' ? '筑基 → 金丹 → 元婴 → 九天仙帝 14 重完整境界' : 'All 14 Cultivation Realms up to Celestial Emperor'}</div>
                <div>✓ {locale === 'zh' ? '无尽锁妖塔、元婴分身双线摸鱼与轮回五大结局' : 'Endless Demon Tower, Nascent Clones & 5 Endings'}</div>
              </div>
              <div className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={activationInput}
                  onChange={(e) => setActivationInput(e.target.value)}
                  placeholder={locale === 'zh' ? '输入仙缘激活码（如 XIUXIAN-...）' : 'Enter activation code...'}
                  className="flex-1 px-3 py-2 rounded-xl bg-paper-100 border border-paper-300 text-xs text-ink-900 font-mono uppercase focus:outline-none focus:border-gold-600"
                />
                <button
                  type="button"
                  onClick={() => {
                    const res = state.activateFullEdition(activationInput);
                    showToast(res.msg);
                    if (res.ok) setActivationInput('');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-cinnabar-600 hover:bg-cinnabar-500 text-paper-50 text-xs font-serif font-bold whitespace-nowrap shadow-sm transition"
                >
                  {locale === 'zh' ? '立即激活' : 'Activate'}
                </button>
              </div>
              <div className="flex items-center justify-between pt-1 text-[11px] text-ink-500">
                <span>{locale === 'zh' ? '爱发电搜【桌面修仙录】获取激活码' : 'Support on Afdian / Steam for code'}</span>
                <button
                  type="button"
                  onClick={state.closeUnlockModal}
                  className="text-ink-700 hover:text-ink-900 font-medium underline"
                >
                  {locale === 'zh' ? '继续试玩' : 'Keep Playing'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Stage Clear Celebration Modal */}
        {state.stageClearReport && (
          <div className="absolute inset-0 bg-ink-900/55 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <div className="w-96 rounded-2xl bg-paper-50 border-2 border-gold-500 p-5 shadow-2xl text-center">
              <div className="inline-block px-3 py-0.5 rounded-full bg-gold-100 text-gold-600 text-xs font-serif font-bold border border-gold-500/50">
                {state.stageClearReport.firstClear ? t(locale, 'stageClearFirst') : t(locale, 'stageClearAgain')}
              </div>
              <h3 className="mt-2 font-serif font-bold text-xl text-ink-900">
                {t(locale, 'stageClearTitle', { name: state.stageClearReport.groundName })}
              </h3>
              <p className="mt-1 text-xs text-ink-600">
                {locale === 'zh'
                  ? `镇守妖王【${state.stageClearReport.bossName}】伏诛！`
                  : `Guardian Boss [${state.stageClearReport.bossName}] defeated!`}
              </p>

              <div className="mt-3 p-3 rounded-xl bg-paper-100/90 border border-paper-300/80 text-xs space-y-1">
                <div className="text-gold-600 font-bold">
                  {locale === 'zh'
                    ? `战利品：灵石 +${state.stageClearReport.stoneGain} · 破境丹 ×1`
                    : `Loot: Stones +${state.stageClearReport.stoneGain} · Breakthrough Pill ×1`}
                </div>
                <div className="text-jade-600 font-medium">
                  {locale === 'zh'
                    ? `斩获法宝：【${state.stageClearReport.dropName}】`
                    : `Artifact: [${locArtifactName(state.stageClearReport.dropName, locale)}]`}
                </div>
              </div>

              {state.stageClearReport.nextGroundId ? (
                state.stageClearReport.nextNeedsRealm ? (
                  <div className="mt-3 px-3 py-2 rounded-xl bg-paper-200/70 border border-paper-300 text-[11px] text-ink-700">
                    {locale === 'zh' ? (
                      <>
                        已解锁前置！下一关【{state.stageClearReport.nextGroundName}】需突破至
                        <span className="font-bold text-cinnabar-600">【{state.stageClearReport.nextNeedsRealm}】</span>
                        方可踏入。
                      </>
                    ) : (
                      <>
                        Prerequisite cleared! Reach{' '}
                        <span className="font-bold text-cinnabar-600">[{state.stageClearReport.nextNeedsRealm}]</span> to enter next stage.
                      </>
                    )}
                  </div>
                ) : (
                  <div className="mt-3 px-3 py-2 rounded-xl bg-jade-100/70 border border-jade-500/40 text-[11px] text-jade-600 font-medium">
                    {locale === 'zh'
                      ? `下一关【${state.stageClearReport.nextGroundName}】已开启，可继续破阵前行！`
                      : `Next stage unlocked! Ready to advance!`}
                  </div>
                )
              ) : (
                <div className="mt-3 px-3 py-2 rounded-xl bg-gold-100/80 border border-gold-500/50 text-[11px] text-gold-600 font-bold">
                  {locale === 'zh'
                    ? '✦ 恭喜道友！五十重秘境已全部破尽，威震诸天！'
                    : '✦ All 50 Secret Grounds conquered! You reign supreme!'}
                </div>
              )}

              <div className="mt-4 flex gap-2">
                {state.stageClearReport.nextGroundId && !state.stageClearReport.nextNeedsRealm && (
                  <button
                    type="button"
                    onClick={() => {
                      const res = state.advanceToNextStage();
                      if (res.msg) showToast(res.msg);
                    }}
                    className="flex-1 py-2 px-3 rounded-xl bg-cinnabar-600 hover:bg-cinnabar-500 text-paper-50 text-xs font-serif font-bold whitespace-nowrap shadow-sm transition"
                  >
                    {t(locale, 'stageClearNextBtn')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={state.dismissStageClear}
                  className="flex-1 py-2 px-3 rounded-xl bg-ink-900 hover:bg-ink-800 text-paper-50 text-xs font-medium whitespace-nowrap transition"
                >
                  {state.stageClearReport.nextGroundId ? t(locale, 'stageClearStayBtn') : t(locale, 'stageClearDoneBtn')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Serious Injury / Defeat Modal (Only interrupts when actively on Battle tab) */}
        {state.defeatReport && tab === 'battle' && (
          <div className="absolute inset-0 bg-ink-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <div className="w-96 rounded-2xl bg-paper-50 border-2 border-cinnabar-600 p-5 shadow-2xl text-center">
              <div className="inline-block px-2.5 py-0.5 rounded bg-cinnabar-100 text-cinnabar-600 text-xs font-serif font-bold border border-cinnabar-500/40">
                {t(locale, 'defeatBadge')}
              </div>
              <h3 className="mt-2 font-serif font-bold text-lg text-ink-900">
                {locale === 'zh'
                  ? `不敌【${state.defeatReport.killer}】`
                  : 'Overwhelmed in Battle'}
              </h3>
              <p className="mt-2 text-xs text-ink-700 leading-relaxed">
                {locale === 'zh'
                  ? '道友气血耗尽重伤倒地，护体灵气溃散：'
                  : 'Your HP fell to zero and protective Qi dispersed:'}
              </p>
              <div className="mt-3 p-3 rounded-xl bg-cinnabar-100/60 border border-cinnabar-500/30 text-xs space-y-1">
                <div className="text-cinnabar-600 font-bold">
                  {locale === 'zh' ? '散失修为：' : 'Qi Lost: '}-{state.defeatReport.qiLost}
                </div>
                <div className="text-cinnabar-600 font-bold">
                  {locale === 'zh' ? '遗落灵石：' : 'Stones Lost: '}-{state.defeatReport.stonesLost}
                </div>
                {state.recoverTimer > 0 && (
                  <div className="text-ink-700 pt-1">
                    {locale === 'zh' ? '原地调息剩余：' : 'Recovery Time: '}
                    <span className="font-mono font-bold">{Math.ceil(state.recoverTimer)}s</span>
                  </div>
                )}
              </div>
              <div className="mt-4 flex gap-2">
                {state.healPills > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      state.useHealPill();
                      showToast(locale === 'zh' ? '急服回春丹，立刻起身再战！' : 'Used Heal Pill — back in battle!');
                    }}
                    className="flex-1 py-2 px-3 rounded-xl bg-jade-600 hover:bg-jade-500 text-paper-50 text-xs font-bold whitespace-nowrap transition"
                  >
                    {t(locale, 'defeatHealBtn', { n: state.healPills })}
                  </button>
                )}
                <button
                  type="button"
                  onClick={state.dismissDefeatReport}
                  className="flex-1 py-2 px-3 rounded-xl bg-ink-900 hover:bg-ink-800 text-paper-50 text-xs font-medium whitespace-nowrap transition"
                >
                  {t(locale, 'defeatWaitBtn')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Pomodoro Focus Retreat Modal */}
        {showFocusModal && (
          <div className="absolute inset-0 bg-ink-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <div className="w-[410px] rounded-2xl bg-paper-50 border-2 border-jade-600/70 p-5 shadow-2xl">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-jade-600 text-paper-50 flex items-center justify-center">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-serif font-bold text-base text-ink-900">
                      {locale === 'zh' ? '闭关番茄钟 · 专注修仙' : 'Pomodoro Focus Retreat'}
                    </h3>
                    <p className="text-[10px] text-ink-500">
                      {locale === 'zh'
                        ? `闭关期间吐纳 +25% · 累计圆满闭关 ${state.focusCompletedCount ?? 0} 次`
                        : `+25% Qi/s while focusing · Completed ${state.focusCompletedCount ?? 0}×`}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowFocusModal(false)}
                  className="p-1 rounded-lg hover:bg-paper-200 text-ink-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {state.focusActive ? (
                <div className="mt-4 text-center space-y-3">
                  <div className="p-4 rounded-xl bg-paper-100 border border-jade-500/40">
                    <div className="text-[11px] font-serif text-jade-700 font-bold">
                      {locale === 'zh'
                        ? `正在静心闭关（${state.focusDurationMin} 分钟）· 吐纳 +25% 生效中`
                        : `In Deep Focus (${state.focusDurationMin}m) · +25% Qi/s Active`}
                    </div>
                    <div className="mt-1 font-mono font-bold text-4xl tracking-wider text-ink-900">
                      {formatClock(focusRemainSec)}
                    </div>
                    <div className="mt-3 h-2 w-full rounded-full bg-paper-200 overflow-hidden">
                      <div
                        className="h-full bg-jade-600 transition-all duration-500"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.max(
                              2,
                              ((state.focusDurationMin * 60 - focusRemainSec) /
                                Math.max(1, state.focusDurationMin * 60)) *
                                100
                            )
                          )}%`,
                        }}
                      />
                    </div>
                    <p className="mt-2 text-[11px] text-ink-500">
                      {locale === 'zh'
                        ? '现在可切到【桌面条】安心办公或学习，倒计时结束自动破关领赏！'
                        : 'Switch to Desktop Bar and focus on work — rewards trigger automatically!'}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowFocusModal(false);
                        onSwitchToBar();
                      }}
                      className="flex-1 py-2 rounded-xl bg-jade-600 hover:bg-jade-500 text-paper-50 text-xs font-serif font-bold transition"
                    >
                      {locale === 'zh' ? '缩至桌面条静心闭关' : 'Minimize to Desktop Bar'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        state.cancelFocus();
                        setShowFocusModal(false);
                        showToast(locale === 'zh' ? '已提前出关' : 'Focus retreat ended early');
                      }}
                      className="px-3.5 py-2 rounded-xl bg-paper-200 hover:bg-paper-300 text-ink-700 text-xs font-medium transition"
                    >
                      {locale === 'zh' ? '提前出关' : 'End Early'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    {[
                      { min: 15, tagZh: '短憩调息', tagEn: 'Quick Sprint', pills: 0 },
                      { min: 25, tagZh: '标准番茄 · 推荐', tagEn: 'Classic Pomodoro', pills: 1 },
                      { min: 45, tagZh: '深度闭关', tagEn: 'Deep Work', pills: 2 },
                      { min: 60, tagZh: '大道长修', tagEn: 'Long Session', pills: 2 },
                    ].map((opt) => {
                      const estQi = Math.round(qiPerSec * 1.25 * opt.min * 24);
                      const estStones = Math.round((45 + state.realmId * 30) * (opt.min / 15));
                      return (
                        <button
                          key={opt.min}
                          type="button"
                          onClick={() => {
                            state.startFocus(opt.min);
                            setShowFocusModal(false);
                            showToast(
                              locale === 'zh'
                                ? `已开启 ${opt.min} 分钟闭关专注，吐纳 +25%！`
                                : `Started ${opt.min}m Focus Retreat (+25% Qi/s)!`
                            );
                          }}
                          className={`p-3 rounded-xl border text-left transition ${
                            opt.min === 25
                              ? 'bg-jade-50/90 border-jade-500 hover:bg-jade-100/80 shadow-xs'
                              : 'bg-paper-100/90 border-paper-300 hover:border-jade-500'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-serif font-bold text-sm text-ink-900">
                              {opt.min} {locale === 'zh' ? '分钟' : 'min'}
                            </span>
                            <span className="text-[10px] font-medium text-jade-700">
                              {locale === 'zh' ? opt.tagZh : opt.tagEn}
                            </span>
                          </div>
                          <div className="mt-1.5 text-[10px] text-ink-600 space-y-0.5">
                            <div>
                              {locale === 'zh' ? `出关修为 +${estQi} · 灵石 +${estStones}` : `+${estQi} Qi · +${estStones} Stones`}
                            </div>
                            {opt.pills > 0 && (
                              <div className="text-cinnabar-600 font-bold">
                                ✦ {locale === 'zh' ? `额外赠破境丹 ×${opt.pills}` : `Bonus Break Pill ×${opt.pills}`}
                              </div>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Pomodoro Focus Completion Celebration Modal */}
        {state.focusReport && (
          <div className="absolute inset-0 bg-ink-900/55 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <div className="w-96 rounded-2xl bg-paper-50 border-2 border-gold-500 p-5 shadow-2xl text-center">
              <div className="inline-block px-2.5 py-0.5 rounded bg-gold-100 text-gold-700 text-xs font-serif font-bold border border-gold-500/40">
                ✦ {locale === 'zh' ? '破关而出 · 大道顿悟' : 'Focus Complete · Enlightenment'}
              </div>
              <h3 className="mt-2 font-serif font-bold text-lg text-ink-900">
                {locale === 'zh'
                  ? `专注闭关 ${state.focusReport.minutes} 分钟圆满！`
                  : `${state.focusReport.minutes}m Focus Retreat Complete!`}
              </h3>
              <p className="mt-1 text-xs text-ink-600">
                {locale === 'zh'
                  ? `道心澄明，心无旁骛（累计圆满闭关第 ${state.focusReport.totalCount} 次）`
                  : `Mind clear and focused (Total retreats completed: ${state.focusReport.totalCount})`}
              </p>
              <div className="mt-3 p-3 rounded-xl bg-paper-100 border border-paper-300/80 text-xs space-y-1.5">
                <div className="text-jade-600 font-bold text-sm">
                  {locale === 'zh' ? '顿悟修为' : 'Enlightenment Qi'} +{state.focusReport.qiGain}
                </div>
                <div className="text-gold-600 font-bold">
                  {locale === 'zh' ? '灵石赏赐' : 'Spirit Stones'} +{state.focusReport.stoneGain}
                </div>
                {state.focusReport.pillGain > 0 && (
                  <div className="text-cinnabar-600 font-bold">
                    ✦ {locale === 'zh' ? `破境丹 ×${state.focusReport.pillGain}` : `Breakthrough Pill ×${state.focusReport.pillGain}`}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={state.dismissFocusReport}
                className="mt-4 w-full py-2 rounded-xl bg-ink-900 hover:bg-ink-800 text-paper-50 text-xs font-serif font-bold transition"
              >
                {locale === 'zh' ? '收下顿悟，继续仙途' : 'Claim Enlightenment'}
              </button>
            </div>
          </div>
        )}

        {/* Roguelike Destiny 3-Choice Modal (逆天改命) */}
        {(state.pendingDestinyChoices?.length ?? 0) > 0 && !tribulation.active && (
          <div className="absolute inset-0 bg-ink-900/65 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <div className="w-[540px] max-w-full rounded-2xl bg-paper-50 border-2 border-gold-500 p-5 shadow-2xl">
              <div className="text-center">
                <div className="inline-block px-3 py-0.5 rounded-full bg-gold-100 border border-gold-500/50 text-xs font-serif font-bold text-gold-700">
                  ✦ {locale === 'zh' ? '逆天改命 · 天道赐福' : 'Heavenly Destiny · Choose 1 of 3'}
                </div>
                <h3 className="mt-1.5 font-serif font-bold text-lg text-ink-900">
                  {locale === 'zh' ? '择一永久本命神通，铸就专属流派' : 'Select a Permanent Build-Defining Talent'}
                </h3>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3">
                {state.pendingDestinyChoices.map((dId) => {
                  const rawDef = DESTINY_TALENTS.find((d) => d.id === dId);
                  if (!rawDef) return null;
                  const def = locDestiny(rawDef, locale);
                  const isLeg = def.tier === 'legendary';
                  return (
                    <button
                      key={dId}
                      type="button"
                      onClick={() => {
                        const res = state.chooseDestiny(dId);
                        if (res.msg) showToast(res.msg);
                      }}
                      className={`p-3.5 rounded-xl border-2 text-left flex flex-col justify-between gap-2 transition hover:-translate-y-0.5 shadow-sm ${
                        isLeg
                          ? 'bg-amber-50/90 border-gold-500 hover:bg-amber-100/90'
                          : 'bg-paper-100/95 border-jade-500/70 hover:bg-jade-50/90'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              isLeg ? 'bg-gold-600 text-paper-50' : 'bg-jade-600 text-paper-50'
                            }`}
                          >
                            {def.tag}
                          </span>
                          <span className="text-[10px] text-ink-500">
                            {isLeg ? (locale === 'zh' ? '仙品天命' : 'Legendary') : locale === 'zh' ? '玄品天命' : 'Rare'}
                          </span>
                        </div>
                        <div className="mt-2 font-serif font-bold text-sm text-ink-900">{def.name}</div>
                        <p className="mt-1 text-[11px] text-ink-700 leading-relaxed">{def.desc}</p>
                      </div>
                      <div className="pt-2 border-t border-paper-300/70 text-center text-xs font-serif font-bold text-cinnabar-600">
                        {locale === 'zh' ? '择此天命 →' : 'Choose →'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Wandering Black-Market Merchant Modal (云游黑市) */}
        {showMerchantModal && state.merchantOffer && (
          <div className="absolute inset-0 bg-ink-900/55 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <div className="w-[460px] max-w-full rounded-2xl bg-paper-50 border-2 border-cinnabar-600/80 p-5 shadow-2xl space-y-3">
              <div className="flex items-center justify-between border-b border-paper-300/70 pb-2.5">
                <div>
                  <h3 className="font-serif font-bold text-base text-ink-900">
                    🏮 {locale === 'zh' ? '云游黑市 · 限时仙商' : 'Wandering Mystic Merchant'}
                  </h3>
                  <p className="text-[11px] text-ink-500">
                    {locale === 'zh'
                      ? `当前灵石：${state.stones} · 仙商停留片刻即驾云离去`
                      : `Your Stones: ${state.stones} · Limited-time rare offers`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowMerchantModal(false)}
                  className="p-1 rounded-lg hover:bg-paper-200 text-ink-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2.5">
                {/* 1. Rare/Immortal Artifact */}
                <div className="p-3 rounded-xl bg-amber-50/80 border border-gold-500/60 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-serif font-bold text-gold-700">
                      [{locRarity(state.merchantOffer.artifact.rarity, RARITY_META[state.merchantOffer.artifact.rarity].label, locale)}]{' '}
                      {locArtifactName(state.merchantOffer.artifact.name, locale)}
                    </div>
                    <div className="text-[11px] text-ink-600 mt-0.5">
                      {locale === 'zh' ? '攻' : 'ATK'}+{state.merchantOffer.artifact.atkBonus} · {locale === 'zh' ? '灵' : 'Qi'}+{state.merchantOffer.artifact.qiRateBonus}% · {locale === 'zh' ? '暴' : 'Crit'}+{state.merchantOffer.artifact.critBonus}%
                      {state.merchantOffer.artifact.affix ? ` · ★${locAffix(state.merchantOffer.artifact.affix, locale).name}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={state.merchantOffer.boughtArtifact || state.stones < state.merchantOffer.artifactPrice}
                    onClick={() => showToast(state.buyMerchantItem('artifact').msg)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 whitespace-nowrap transition ${
                      state.merchantOffer.boughtArtifact
                        ? 'bg-paper-200 text-ink-400 cursor-not-allowed'
                        : state.stones >= state.merchantOffer.artifactPrice
                          ? 'bg-gold-600 hover:bg-gold-500 text-paper-50'
                          : 'bg-paper-200 text-ink-500 cursor-not-allowed'
                    }`}
                  >
                    {state.merchantOffer.boughtArtifact
                      ? locale === 'zh'
                        ? '已售罄'
                        : 'Sold Out'
                      : locale === 'zh'
                        ? `${state.merchantOffer.artifactPrice} 灵石`
                        : `${state.merchantOffer.artifactPrice} St`}
                  </button>
                </div>

                {/* 2. Discounted Breakthrough Pills x2 */}
                <div className="p-3 rounded-xl bg-paper-100 border border-paper-300 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-serif font-bold text-cinnabar-600">
                      🔥 {locale === 'zh' ? '特惠破境丹 ×2（半价秘藏）' : 'Discounted Break Pills ×2'}
                    </div>
                    <div className="text-[11px] text-ink-500 mt-0.5">
                      {locale === 'zh' ? '渡劫成功率 +22%，紧缺硬通货' : '+22% Breakthrough rate each'}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={state.merchantOffer.boughtPill || state.stones < state.merchantOffer.pillPrice}
                    onClick={() => showToast(state.buyMerchantItem('pill').msg)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 whitespace-nowrap transition ${
                      state.merchantOffer.boughtPill
                        ? 'bg-paper-200 text-ink-400 cursor-not-allowed'
                        : state.stones >= state.merchantOffer.pillPrice
                          ? 'bg-cinnabar-600 hover:bg-cinnabar-500 text-paper-50'
                          : 'bg-paper-200 text-ink-500 cursor-not-allowed'
                    }`}
                  >
                    {state.merchantOffer.boughtPill
                      ? locale === 'zh'
                        ? '已售罄'
                        : 'Sold Out'
                      : locale === 'zh'
                        ? `${state.merchantOffer.pillPrice} 灵石`
                        : `${state.merchantOffer.pillPrice} St`}
                  </button>
                </div>

                {/* 3. Herbs + Ores Bundle */}
                <div className="p-3 rounded-xl bg-paper-100 border border-paper-300 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-serif font-bold text-jade-700">
                      🌿 {locale === 'zh' ? '秘境灵材大礼包（灵草×15 + 玄铁×12）' : 'Material Pack (15 Herbs + 12 Ores)'}
                    </div>
                    <div className="text-[11px] text-ink-500 mt-0.5">
                      {locale === 'zh' ? '炼丹、裁缝织衣、强化神兵一步到位' : 'Great for batch alchemy & gear enhancement'}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={state.merchantOffer.boughtMat || state.stones < state.merchantOffer.matPrice}
                    onClick={() => showToast(state.buyMerchantItem('mat').msg)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 whitespace-nowrap transition ${
                      state.merchantOffer.boughtMat
                        ? 'bg-paper-200 text-ink-400 cursor-not-allowed'
                        : state.stones >= state.merchantOffer.matPrice
                          ? 'bg-jade-600 hover:bg-jade-500 text-paper-50'
                          : 'bg-paper-200 text-ink-500 cursor-not-allowed'
                    }`}
                  >
                    {state.merchantOffer.boughtMat
                      ? locale === 'zh'
                        ? '已售罄'
                        : 'Sold Out'
                      : locale === 'zh'
                        ? `${state.merchantOffer.matPrice} 灵石`
                        : `${state.merchantOffer.matPrice} St`}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Skill Tree & Combo Loadout Modal */}
        {showSkillTree && (
          <SkillTreeModal onClose={() => setShowSkillTree(false)} onNotify={showToast} />
        )}

        {/* Achievements & Career Stats Modal */}
        {showAchievements && (
          <AchievementsModal onClose={() => setShowAchievements(false)} />
        )}

        {/* Full Character Stats Modal (Paper-Doll 8-Slot Gear, Defense, Dodge, ATK) */}
        {showStatsModal && (
          <StatsModal onClose={() => setShowStatsModal(false)} onNotify={showToast} />
        )}

        {/* Settings & Save Modal */}
        {showSettings && (
          <SettingsModal onClose={() => setShowSettings(false)} onNotify={showToast} />
        )}

        {/* Encounter Modal */}
        {showEncounter && state.pendingEncounter && (
          <EncounterModal
            encounter={state.pendingEncounter}
            onChoose={(idx) => {
              const msg = state.resolveEncounter(idx);
              setShowEncounter(false);
              if (msg) showToast(msg);
            }}
            onClose={() => setShowEncounter(false)}
          />
        )}

        {/* Offline Earnings & Warm Sect Journal Modal */}
        {state.offlineReport && (
          <div className="absolute inset-0 bg-ink-900/45 backdrop-blur-xs flex items-center justify-center z-50">
            <div className="w-96 rounded-2xl bg-paper-50 border-2 border-gold-500/60 p-5 shadow-2xl text-center">
              <h3 className="font-serif font-bold text-lg text-ink-900">{t(locale, 'offlineTitle')}</h3>
              <p className="mt-1.5 text-xs text-ink-700">
                {locale === 'zh'
                  ? `道友离线闭关 ${Math.floor(state.offlineReport.seconds / 60)} 分钟，洞府生机勃勃：`
                  : `You cultivated offline for ${Math.floor(state.offlineReport.seconds / 60)} min while your sanctuary thrived:`}
              </p>
              <div className="mt-3 p-3 rounded-xl bg-paper-100 text-sm flex justify-center gap-6">
                <div className="text-jade-600 font-bold">
                  {locale === 'zh' ? '修为' : 'Qi'} +{state.offlineReport.qiGain}
                </div>
                <div className="text-gold-600 font-bold">
                  {locale === 'zh' ? '灵石' : 'Stones'} +{state.offlineReport.stoneGain}
                </div>
              </div>
              {state.offlineReport.stories && state.offlineReport.stories.length > 0 && (
                <div className="mt-3 p-3 rounded-xl bg-paper-100/80 border border-paper-300/70 text-left space-y-1.5 text-[11px] text-ink-700 font-serif">
                  {state.offlineReport.stories.map((line, i) => (
                    <div key={i}>· {locOfflineStory(line, locale)}</div>
                  ))}
                </div>
              )}
              <button
                type="button"
                onClick={state.dismissOfflineReport}
                className="mt-4 w-full py-2 rounded-xl bg-ink-900 text-paper-50 text-xs font-medium hover:bg-ink-800"
              >
                {t(locale, 'offlineClaim')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
