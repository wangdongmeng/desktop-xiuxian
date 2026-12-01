import React, { useState } from 'react';
import { Shield, Sparkles, Swords, Wind, X } from 'lucide-react';
import { DAO_PATHS, DESTINY_TALENTS, getActiveSkillCombos, RARITY_META, SLOT_LABEL } from '../game/data';
import { locAffix, locArtifactName, locRarity, locRealm, locSlot } from '../game/i18n';
import { computeStats, getEnhanceCost, MAX_ENHANCE_LEVEL, useGameStore } from '../game/store';
import { EquipSlot, Rarity } from '../game/types';

interface Props {
  onClose: () => void;
  onNotify?: (msg: string) => void;
}

const SLOT_EMOJI: Record<EquipSlot, string> = {
  crown: '👑',
  sword: '⚔️',
  necklace: '📿',
  talisman: '🧿',
  robe: '👘',
  bracer: '🛡️',
  pants: '👖',
  ring: '💍',
};

const MALE_SPRITES: Record<Rarity, string> = {
  common: './sprites/cultivator_common.jpg',
  spirit: './sprites/cultivator_spirit.jpg',
  mystic: './sprites/cultivator_mystic.jpg',
  immortal: './sprites/cultivator_immortal.jpg',
};

const FEMALE_SPRITES: Record<Rarity, string> = {
  common: './sprites/cultivator_female_common.jpg',
  spirit: './sprites/cultivator_female_spirit.jpg',
  mystic: './sprites/cultivator_female_mystic.jpg',
  immortal: './sprites/cultivator_female_immortal.jpg',
};

export const StatsModal: React.FC<Props> = ({ onClose, onNotify }) => {
  const state = useGameStore();
  const locale = state.locale ?? 'zh';
  const [selectedSlot, setSelectedSlot] = useState<EquipSlot>('robe');

  const stats = computeStats(state);
  const realmLoc = locRealm(stats.realm, locale);
  const estDps = Math.round(stats.atk * (1 + (stats.critChance / 100) * 0.85) * 1.35);
  const activeBar = state.skillLoadouts?.[state.activeLoadoutIndex ?? 0] ?? ['qinglian'];
  const activeCombos = getActiveSkillCombos(activeBar);
  const daoDef = state.daoPath ? DAO_PATHS.find((p) => p.id === state.daoPath) : null;
  const daoLv = state.daoPath ? state.daoPathLevels?.[state.daoPath] ?? 1 : 0;

  const robeRarity: Rarity = state.equipped.robe?.rarity ?? 'common';
  const portraitSrc =
    state.cultivatorGender === 'female' ? FEMALE_SPRITES[robeRarity] : MALE_SPRITES[robeRarity];

  const notify = (msg: string) => {
    if (onNotify) onNotify(msg);
  };

  const renderSlotBox = (slot: EquipSlot) => {
    const item = state.equipped[slot];
    const meta = item ? RARITY_META[item.rarity] : null;
    const isSel = selectedSlot === slot;
    return (
      <button
        key={slot}
        type="button"
        onClick={() => setSelectedSlot(slot)}
        className={`w-full px-2 py-1.5 rounded-xl border text-left transition cursor-pointer ${
          isSel ? 'ring-2 ring-cinnabar-500/80 shadow-sm ' : ''
        }${
          meta
            ? `${meta.bgClass} ${meta.borderClass}`
            : 'bg-paper-100/80 border-dashed border-paper-300 hover:border-jade-500'
        }`}
      >
        <div className="flex items-center justify-between gap-1 text-[10px]">
          <span className="font-medium text-ink-600 whitespace-nowrap">
            {SLOT_EMOJI[slot]} {locSlot(slot, SLOT_LABEL[slot], locale)}
          </span>
          {item && (item.enhanceLevel ?? 0) > 0 && (
            <span className="px-1 rounded bg-gold-600 text-paper-50 font-mono text-[9px] font-bold">
              +{item.enhanceLevel}
            </span>
          )}
        </div>
        <div
          className={`mt-0.5 text-[11px] font-serif font-bold truncate ${
            meta ? meta.colorClass : 'text-ink-400 font-normal'
          }`}
        >
          {item ? locArtifactName(item.name, locale) : locale === 'zh' ? '未穿戴' : 'Empty'}
        </div>
      </button>
    );
  };

  const selItem = state.equipped[selectedSlot];
  const selLv = selItem?.enhanceLevel ?? 0;
  const selIsMax = selLv >= MAX_ENHANCE_LEVEL;
  const selCost = getEnhanceCost(selectedSlot, selLv);
  const canEnhanceSel = Boolean(
    selItem &&
      !selIsMax &&
      state.herbs >= selCost.herbs &&
      state.ores >= selCost.ores &&
      state.stones >= selCost.stones
  );

  return (
    <div className="absolute inset-0 bg-ink-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-3">
      <div className="w-full max-w-[820px] max-h-[92%] rounded-2xl bg-paper-50 border-2 border-paper-300 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3 border-b border-paper-300/80 bg-paper-100/85 flex items-center justify-between gap-2 shrink-0">
          <div>
            <h3 className="font-serif font-bold text-base text-ink-900">
              🧘 {locale === 'zh' ? `八格仙装与属性详录 · 「${state.daoName || '青云散人'}」` : `8-Slot Gear & Stats · ${state.daoName || 'Cultivator'}`}
            </h3>
            <p className="text-[11px] text-ink-500">
              {realmLoc.name}
              {daoDef ? ` · ${daoDef.name} ${daoLv}重` : ''} · 灵石 {state.stones} · 灵草 {state.herbs} · 玄铁 {state.ores}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-paper-200 text-ink-600 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body: Left Paper-Doll 8-Slot Figure, Right Live Stats Breakdown */}
        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-12 gap-4">
          {/* Left: Paper-Doll 8-Slot Equipment Figure */}
          <div className="col-span-7 flex flex-col justify-between gap-3">
            <div className="p-3.5 rounded-xl bg-paper-100/75 border border-paper-300/80">
              {/* Top: Crown */}
              <div className="w-36 mx-auto mb-2.5">{renderSlotBox('crown')}</div>

              {/* Middle: Left 3 Slots | Center Cultivator Figure | Right 3 Slots */}
              <div className="grid grid-cols-12 items-center gap-2">
                <div className="col-span-4 space-y-2">
                  {renderSlotBox('sword')}
                  {renderSlotBox('necklace')}
                  {renderSlotBox('talisman')}
                </div>

                <div className="col-span-4 flex flex-col items-center justify-center relative py-2">
                  <div className="w-32 h-32 rounded-full bg-paper-50/90 border border-gold-500/40 shadow-inner flex items-center justify-center overflow-hidden">
                    <img
                      src={portraitSrc}
                      alt="Cultivator"
                      draggable={false}
                      className="w-[90%] h-[90%] object-contain mix-blend-multiply select-none"
                    />
                  </div>
                  <div className="mt-1.5 text-[10px] font-serif font-bold text-ink-700 text-center">
                    {state.daoName || '青云散人'}
                  </div>
                </div>

                <div className="col-span-4 space-y-2">
                  {renderSlotBox('robe')}
                  {renderSlotBox('bracer')}
                  {renderSlotBox('pants')}
                </div>
              </div>

              {/* Bottom: Ring */}
              <div className="w-36 mx-auto mt-2.5">{renderSlotBox('ring')}</div>
            </div>

            {/* Selected Slot Inspector & Quick Enhance / Reforge */}
            <div className="p-3 rounded-xl bg-paper-100/90 border border-paper-300/80">
              {selItem ? (
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className={`font-serif font-bold text-xs ${RARITY_META[selItem.rarity].colorClass}`}>
                        [{locRarity(selItem.rarity, RARITY_META[selItem.rarity].label, locale)}]{' '}
                        {locArtifactName(selItem.name, locale)}
                        {selLv > 0 ? ` +${selLv}` : ''}
                      </span>
                    </div>
                    <div className="mt-1 text-[10px] text-ink-700 flex flex-wrap gap-x-2 gap-y-0.5">
                      <span>攻+{selItem.atkBonus}</span>
                      {(selItem.defBonus ?? 0) > 0 && <span className="text-jade-700 font-bold">防+{selItem.defBonus}</span>}
                      <span>灵+{selItem.qiRateBonus}%</span>
                      <span>暴+{selItem.critBonus}%</span>
                      {(selItem.dodgeBonus ?? 0) > 0 && <span className="text-sky-700 font-bold">闪+{selItem.dodgeBonus}%</span>}
                    </div>
                    {selItem.affix && (
                      <div className="mt-0.5 text-[10px] text-cinnabar-600 font-medium">
                        ★ {locAffix(selItem.affix, locale).name}：{locAffix(selItem.affix, locale).desc}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={!canEnhanceSel}
                      onClick={() => notify(state.enhanceEquipped(selectedSlot).msg)}
                      className={`px-2.5 py-1.5 rounded-lg text-[10px] font-serif font-bold whitespace-nowrap transition ${
                        canEnhanceSel
                          ? 'bg-cinnabar-600 hover:bg-cinnabar-500 text-paper-50'
                          : 'bg-paper-200 text-ink-500 cursor-not-allowed'
                      }`}
                    >
                      {selIsMax
                        ? '已满级'
                        : `强化(${selCost.herbs > 0 ? `草${selCost.herbs}` : `铁${selCost.ores}`}·石${selCost.stones})`}
                    </button>
                    <button
                      type="button"
                      disabled={state.ores < 3 || state.stones < 80}
                      onClick={() => notify(state.reforgeAffix(selectedSlot).msg)}
                      className={`px-2.5 py-1.5 rounded-lg text-[10px] font-serif font-bold whitespace-nowrap transition ${
                        state.ores >= 3 && state.stones >= 80
                          ? 'bg-gold-600 hover:bg-gold-500 text-paper-50'
                          : 'bg-paper-200 text-ink-500 cursor-not-allowed'
                      }`}
                    >
                      🎲 洗炼(3铁·80石)
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-xs text-ink-500 text-center py-1">
                  {SLOT_EMOJI[selectedSlot]} 【{SLOT_LABEL[selectedSlot]}】暂未穿戴装备，可前往秘境刷宝或在「历练副业」的炼器炉/裁缝坊定向打造！
                </div>
              )}
            </div>
          </div>

          {/* Right: Live Defense / Dodge / Combat Attributes */}
          <div className="col-span-5 space-y-3">
            <div>
              <div className="text-xs font-serif font-bold text-ink-800 mb-2 flex items-center gap-1.5">
                <Swords className="w-3.5 h-3.5 text-cinnabar-600" />
                {locale === 'zh' ? '核心战斗属性' : 'Combat Attributes'}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="p-2.5 rounded-xl bg-paper-100 border border-paper-300/80">
                  <div className="text-[10px] text-ink-500">御剑攻击</div>
                  <div className="font-mono font-bold text-base text-cinnabar-600">{stats.atk}</div>
                  <div className="text-[9px] text-ink-500">预估秒伤 {estDps}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-paper-100 border border-paper-300/80">
                  <div className="text-[10px] text-ink-500 flex items-center gap-1">
                    <Shield className="w-3 h-3 text-jade-600" /> 护体防御
                  </div>
                  <div className="font-mono font-bold text-base text-jade-700">{stats.defense}</div>
                  <div className="text-[9px] text-jade-600 font-medium">实时减伤 {stats.dmgReducePct}%</div>
                </div>
                <div className="p-2.5 rounded-xl bg-paper-100 border border-paper-300/80">
                  <div className="text-[10px] text-ink-500 flex items-center gap-1">
                    <Wind className="w-3 h-3 text-sky-600" /> 身法闪避
                  </div>
                  <div className="font-mono font-bold text-base text-sky-700">{stats.dodgeChance}%</div>
                  <div className="text-[9px] text-ink-500">下装/玉符提升</div>
                </div>
                <div className="p-2.5 rounded-xl bg-paper-100 border border-paper-300/80">
                  <div className="text-[10px] text-ink-500">气血上限</div>
                  <div className="font-mono font-bold text-sm text-ink-900 mt-0.5">
                    {state.playerHp}/{stats.maxHp}
                  </div>
                  <div className="text-[9px] text-ink-500">吸血 {stats.lifestealPct}% · 反伤 {stats.thornsPct}%</div>
                </div>
                <div className="p-2.5 rounded-xl bg-paper-100 border border-paper-300/80">
                  <div className="text-[10px] text-ink-500">天雷会心（暴击）</div>
                  <div className="font-mono font-bold text-sm text-gold-600">{stats.critChance}%</div>
                </div>
                <div className="p-2.5 rounded-xl bg-paper-100 border border-paper-300/80">
                  <div className="text-[10px] text-ink-500">吐纳修为 / 灵石</div>
                  <div className="font-mono font-bold text-xs text-jade-700">
                    +{stats.qiPerSec}/s · {Math.round(stats.stoneMult * 100)}%
                  </div>
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-paper-100/80 border border-paper-300/70 space-y-1.5 text-[11px]">
              <div className="font-serif font-bold text-ink-800 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-gold-600" /> 当前套装与羁绊
              </div>
              <div className="text-ink-600">
                · 套装共鸣：
                <span className="font-bold text-gold-700">
                  {stats.equipSetBonus.tier !== 'none'
                    ? `${stats.equipSetBonus.name} (攻/灵+${stats.equipSetBonus.atkPct}% 暴+${stats.equipSetBonus.critBonus}% 闪+${stats.equipSetBonus.dodgeBonus}%)`
                    : '穿齐 4件 / 8件 灵/玄/仙品激活'}
                </span>
              </div>
              <div className="text-ink-600">
                · 神通合击：
                <span className="font-bold text-cinnabar-600">
                  {activeCombos.length > 0 ? activeCombos.map((c) => c.name).join('、') : '暂无'}
                </span>
              </div>
              <div className="text-ink-600">
                · 逆天改命（{state.destinies?.length ?? 0}/{DESTINY_TALENTS.length}）：
                <span className="font-bold text-jade-700">
                  {(state.destinies?.length ?? 0) > 0
                    ? state.destinies.map((id) => DESTINY_TALENTS.find((d) => d.id === id)?.name ?? id).join('、')
                    : '暂无'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
