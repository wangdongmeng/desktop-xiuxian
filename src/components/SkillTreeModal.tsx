import React from 'react';
import { Check, Lock, Sparkles, Swords, X, Zap } from 'lucide-react';
import { getActiveSkillCombos, REALMS, SKILL_COMBOS, SKILLS } from '../game/data';
import { locRealm, locSkill, locSkillCombo } from '../game/i18n';
import { getSkillUpgradeCost, MAX_SKILL_LEVEL, useGameStore } from '../game/store';
import { SkillBranch, SkillId } from '../game/types';

interface Props {
  onClose: () => void;
  onNotify: (msg: string) => void;
}

const BRANCH_META: Record<
  SkillBranch,
  { icon: string; titleZh: string; titleEn: string; subZh: string; subEn: string; accentClass: string; borderClass: string }
> = {
  sword: {
    icon: '⚔️',
    titleZh: '剑道系',
    titleEn: 'Sword Branch',
    subZh: '单体爆发 · 攻坚妖王',
    subEn: 'Boss Burst DPS',
    accentClass: 'text-cinnabar-600',
    borderClass: 'border-cinnabar-500/40',
  },
  thunder: {
    icon: '⚡',
    titleZh: '雷法系',
    titleEn: 'Thunder Branch',
    subZh: '刷本清怪 · 爆财掉宝',
    subEn: 'Dungeon Farming',
    accentClass: 'text-purple-700',
    borderClass: 'border-purple-400/50',
  },
  mystic: {
    icon: '☯️',
    titleZh: '玄门系',
    titleEn: 'Mystic Branch',
    subZh: '回血续航 · 摸鱼增益',
    subEn: 'Sustain & Buffs',
    accentClass: 'text-jade-700',
    borderClass: 'border-jade-500/45',
  },
};

export const SkillTreeModal: React.FC<Props> = ({ onClose, onNotify }) => {
  const state = useGameStore();
  const locale = state.locale ?? 'zh';
  const activeIdx = state.activeLoadoutIndex ?? 0;
  const activeBar: SkillId[] = state.skillLoadouts?.[activeIdx] ?? ['qinglian'];
  const activeCombos = getActiveSkillCombos(activeBar);

  const branches: SkillBranch[] = ['sword', 'thunder', 'mystic'];

  return (
    <div className="absolute inset-0 bg-ink-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-3">
      <div className="w-full max-w-[820px] max-h-[92%] rounded-2xl bg-paper-50 border-2 border-paper-300 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3 border-b border-paper-300/80 bg-paper-100/80 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-ink-900 text-gold-100 flex items-center justify-center">
              <Swords className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-base text-ink-900">
                {locale === 'zh' ? '仙道神通树 · 自由配招与合击' : 'Immortal Skill Tree & Combos'}
              </h3>
              <p className="text-[10px] text-ink-500">
                {locale === 'zh'
                  ? `当前灵石 ${state.stones} · 每套可装配最多 4 个主动神通，搭配特定技能自动触发合击！`
                  : `Stones: ${state.stones} · Equip up to 4 skills per preset to activate Skill Combos!`}
              </p>
            </div>
          </div>

          {/* Preset Loadout Switcher */}
          <div className="flex items-center gap-2">
            <div className="flex rounded-lg bg-paper-200/90 border border-paper-300 p-0.5">
              {(
                [
                  { idx: 0 as const, zh: '套路一 · 刷本挂机', en: 'Preset 1 · Farm' },
                  { idx: 1 as const, zh: '套路二 · 攻坚妖王', en: 'Preset 2 · Boss' },
                ] as const
              ).map((p) => (
                <button
                  key={p.idx}
                  type="button"
                  onClick={() => state.switchSkillLoadout(p.idx)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-serif font-bold transition whitespace-nowrap ${
                    activeIdx === p.idx
                      ? 'bg-ink-900 text-paper-50 shadow-xs'
                      : 'text-ink-600 hover:text-ink-900'
                  }`}
                >
                  {locale === 'zh' ? p.zh : p.en}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-paper-200 text-ink-600 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body: 3-Branch Skill Tree */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div className="grid grid-cols-3 gap-3">
            {branches.map((branch) => {
              const meta = BRANCH_META[branch];
              const nodes = SKILLS.filter((sk) => sk.branch === branch).sort((a, b) => a.tier - b.tier);
              return (
                <div
                  key={branch}
                  className={`rounded-xl bg-paper-100/75 border ${meta.borderClass} p-3 flex flex-col`}
                >
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-paper-300/60">
                    <span className={`font-serif font-bold text-sm ${meta.accentClass}`}>
                      {meta.icon} {locale === 'zh' ? meta.titleZh : meta.titleEn}
                    </span>
                    <span className="text-[10px] text-ink-500">
                      {locale === 'zh' ? meta.subZh : meta.subEn}
                    </span>
                  </div>

                  <div className="flex flex-col items-center">
                    {nodes.map((sk, idx) => {
                      const unlocked = state.unlockedSkills.includes(sk.id);
                      const skLv = state.skillLevels?.[sk.id] ?? 1;
                      const isMaxLv = skLv >= MAX_SKILL_LEVEL;
                      const upgradeCost = getSkillUpgradeCost(sk.tier, skLv);
                      const canUpgrade = unlocked && !isMaxLv && state.stones >= upgradeCost;
                      const effCd = Number((sk.cooldownSec * Math.max(0.7, 1 - (skLv - 1) * 0.03)).toFixed(1));
                      const equippedIdx = activeBar.indexOf(sk.id);
                      const isEquipped = equippedIdx !== -1;
                      const prereqOk = !sk.prereq || state.unlockedSkills.includes(sk.prereq);
                      const realmOk = state.realmId >= sk.minRealmId;
                      const canUnlock = !unlocked && prereqOk && realmOk && state.stones >= sk.unlockCost;
                      const skLoc = locSkill(sk, locale);
                      const prereqDef = sk.prereq ? SKILLS.find((x) => x.id === sk.prereq) : null;
                      const prereqName = prereqDef ? locSkill(prereqDef, locale).name : null;

                      return (
                        <React.Fragment key={sk.id}>
                          {idx > 0 && (
                            <div className="h-4 flex flex-col items-center justify-center">
                              <div
                                className={`w-0.5 h-full ${
                                  prereqOk ? 'bg-jade-500' : 'bg-paper-300'
                                }`}
                              />
                            </div>
                          )}
                          <div
                            className={`w-full p-2.5 rounded-xl border transition ${
                              sk.isUltimate
                                ? isEquipped
                                  ? 'bg-amber-50 border-cinnabar-600 ring-1 ring-gold-500/70 shadow-sm'
                                  : unlocked
                                    ? 'bg-amber-50/70 border-gold-500/80 hover:border-cinnabar-500'
                                    : 'bg-paper-200/60 border-gold-500/40 opacity-90'
                                : isEquipped
                                  ? 'bg-amber-50/95 border-gold-500 shadow-xs'
                                  : unlocked
                                    ? 'bg-paper-50 border-paper-300 hover:border-jade-500'
                                    : 'bg-paper-200/50 border-paper-300/60 opacity-85'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <div className="flex items-center gap-1 min-w-0">
                                <span
                                  className={`text-[10px] font-mono px-1 rounded shrink-0 ${
                                    sk.isUltimate
                                      ? 'bg-cinnabar-600 text-paper-50 font-bold'
                                      : 'bg-paper-200 text-ink-600'
                                  }`}
                                >
                                  {sk.isUltimate ? (locale === 'zh' ? '终极' : 'ULT') : `T${sk.tier}`}
                                </span>
                                <span className="font-serif font-bold text-xs text-ink-900 truncate">
                                  {skLoc.name}
                                </span>
                              </div>
                              <span className="text-[10px] font-mono text-ink-500 shrink-0">
                                {unlocked ? `${locale === 'zh' ? `${skLv}重` : `Lv.${skLv}`} · ${effCd}s` : `${sk.cooldownSec}s`}
                              </span>
                            </div>

                            <div className="mt-1 flex items-center gap-1 flex-wrap">
                              {locale === 'zh' && (
                                <span className="text-[9px] px-1.5 py-0.2 rounded bg-paper-200/80 text-ink-700 font-medium">
                                  {sk.roleTag}
                                </span>
                              )}
                              {unlocked && skLv > 1 && (
                                <span className="text-[9px] px-1.5 py-0.2 rounded bg-jade-100 text-jade-700 font-bold">
                                  {locale === 'zh' ? `威力 +${(skLv - 1) * 18}%` : `Power +${(skLv - 1) * 18}%`}
                                </span>
                              )}
                              {sk.farmBonus && (
                                <span className="text-[9px] px-1.5 py-0.2 rounded bg-gold-100 text-gold-700 font-bold">
                                  {locale === 'zh' ? '刷本加成' : 'Farm Bonus'}
                                </span>
                              )}
                            </div>

                            <p className="mt-1 text-[10px] text-ink-600 leading-snug">{skLoc.desc}</p>

                            <div className="mt-2">
                              {unlocked ? (
                                <div className="flex gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const res = state.toggleEquipSkill(sk.id);
                                      if (!res.ok) onNotify(res.msg);
                                    }}
                                    className={`flex-1 py-1 px-1.5 rounded-lg text-[10px] font-serif font-bold flex items-center justify-center gap-0.5 transition whitespace-nowrap ${
                                      isEquipped
                                        ? 'bg-gold-600 hover:bg-gold-500 text-paper-50'
                                        : 'bg-ink-900 hover:bg-ink-800 text-paper-50'
                                    }`}
                                  >
                                    {isEquipped ? (
                                      <>
                                        <Check className="w-3 h-3 shrink-0" />
                                        <span>{locale === 'zh' ? `槽${equippedIdx + 1}` : `#${equippedIdx + 1}`}</span>
                                      </>
                                    ) : (
                                      <span>{locale === 'zh' ? '上阵' : 'Equip'}</span>
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={!canUpgrade}
                                    onClick={() => onNotify(state.upgradeSkill(sk.id).msg)}
                                    title={
                                      isMaxLv
                                        ? locale === 'zh'
                                          ? '已修至满重'
                                          : 'Max Tier Reached'
                                        : locale === 'zh'
                                          ? `消耗 ${upgradeCost} 灵石升至 ${skLv + 1} 重（威力 +18%，冷却 -3%）`
                                          : `Spend ${upgradeCost} Stones to reach Lv.${skLv + 1} (Power +18%, CD -3%)`
                                    }
                                    className={`flex-1 py-1 px-1.5 rounded-lg text-[10px] font-bold transition whitespace-nowrap ${
                                      isMaxLv
                                        ? 'bg-paper-200 text-gold-600 cursor-default'
                                        : canUpgrade
                                          ? 'bg-jade-600 hover:bg-jade-500 text-paper-50'
                                          : 'bg-paper-200 text-ink-500 cursor-not-allowed'
                                    }`}
                                  >
                                    {isMaxLv
                                      ? locale === 'zh'
                                        ? '已满重'
                                        : 'Max'
                                      : locale === 'zh'
                                        ? `升级(${upgradeCost})`
                                        : `Up(${upgradeCost})`}
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={!canUnlock}
                                  onClick={() => {
                                    const res = state.unlockSkill(sk.id);
                                    onNotify(res.msg);
                                  }}
                                  className={`w-full py-1 rounded-lg text-[10px] font-medium flex items-center justify-center gap-1 transition ${
                                    canUnlock
                                      ? 'bg-jade-600 hover:bg-jade-500 text-paper-50 font-bold'
                                      : 'bg-paper-200 text-ink-500 cursor-not-allowed'
                                  }`}
                                >
                                  {!prereqOk ? (
                                    <>
                                      <Lock className="w-3 h-3" />
                                      <span>{locale === 'zh' ? `需先解锁【${prereqName}】` : `Requires [${prereqName}]`}</span>
                                    </>
                                  ) : !realmOk ? (
                                    <>
                                      <Lock className="w-3 h-3" />
                                      <span>{locale === 'zh' ? `需 ${locRealm(REALMS[sk.minRealmId], locale).name}` : `Req. ${locRealm(REALMS[sk.minRealmId], locale).name}`}</span>
                                    </>
                                  ) : (
                                    <>
                                      <Zap className="w-3 h-3" />
                                      <span>{locale === 'zh' ? `消耗 ${sk.unlockCost} 灵石领悟` : `Unlock (${sk.unlockCost})`}</span>
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          </div>
                        </React.Fragment>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Skill Combos / Synergy Panel */}
          <div className="p-3 rounded-xl bg-paper-100/90 border border-gold-500/40">
            <div className="flex items-center justify-between mb-2">
              <span className="font-serif font-bold text-xs text-ink-900 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-gold-600" />
                {locale === 'zh'
                  ? `神通合击组合（当前已激活 ${activeCombos.length} / ${SKILL_COMBOS.length}）`
                  : `Skill Combos (Active ${activeCombos.length}/${SKILL_COMBOS.length})`}
              </span>
              <span className="text-[10px] text-ink-500">
                {locale === 'zh'
                  ? `当前出战槽：${activeBar.length} / 4`
                  : `Equipped: ${activeBar.length} / 4`}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {SKILL_COMBOS.map((rawCombo) => {
                const combo = locSkillCombo(rawCombo, locale);
                const isActive = activeCombos.some((c) => c.id === combo.id);
                const reqNames = combo.requires
                  .map((id) => {
                    const sDef = SKILLS.find((s) => s.id === id);
                    return sDef ? locSkill(sDef, locale).name : id;
                  })
                  .join(' + ');
                return (
                  <div
                    key={combo.id}
                    className={`p-2 rounded-lg border text-[11px] transition ${
                      isActive
                        ? 'bg-amber-50 border-gold-500 shadow-2xs'
                        : 'bg-paper-50/70 border-paper-300/70 opacity-75'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className={`font-serif font-bold ${isActive ? 'text-cinnabar-600' : 'text-ink-700'}`}>
                        {isActive ? '✦ ' : ''}
                        {locale === 'zh' ? `【${combo.name}】· ${combo.triggerName}` : `[${combo.name}] · ${combo.triggerName}`}
                      </span>
                      <span
                        className={`text-[9px] px-1.5 py-0.5 rounded font-bold shrink-0 ${
                          isActive ? 'bg-gold-600 text-paper-50' : 'bg-paper-200 text-ink-500'
                        }`}
                      >
                        {isActive ? (locale === 'zh' ? '已激活' : 'Active') : combo.tag}
                      </span>
                    </div>
                    <div className="text-[10px] text-ink-500 mt-0.5">
                      {locale === 'zh' ? `需同时上阵：${reqNames}` : `Requires: ${reqNames}`}
                    </div>
                    <div className="text-[10px] text-ink-700 mt-0.5 leading-snug">{combo.desc}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
