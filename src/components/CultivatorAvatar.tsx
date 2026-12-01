import React, { useEffect, useState } from 'react';
import { RARITY_META } from '../game/data';
import { locAffix, locArtifactName, locRarity } from '../game/i18n';
import { useGameStore } from '../game/store';
import { ArtifactItem, Rarity } from '../game/types';

interface Props {
  size?: 'sm' | 'lg';
  isReadyBreakthrough?: boolean;
  onClick?: () => void;
}

const MALE_ROBE_SPRITE_MAP: Record<Rarity, string> = {
  common: './sprites/cultivator_common.jpg',
  spirit: './sprites/cultivator_spirit.jpg',
  mystic: './sprites/cultivator_mystic.jpg',
  immortal: './sprites/cultivator_immortal.jpg',
};

const FEMALE_ROBE_SPRITE_MAP: Record<Rarity, string> = {
  common: './sprites/cultivator_female_common.jpg',
  spirit: './sprites/cultivator_female_spirit.jpg',
  mystic: './sprites/cultivator_female_mystic.jpg',
  immortal: './sprites/cultivator_female_immortal.jpg',
};
const FEMALE_FALLBACK_SPRITE = './sprites/cultivator_female_mystic.jpg';

const RARITY_PALETTE: Record<
  Rarity,
  {
    primary: string;
    secondary: string;
    glow: string;
    pillClass: string;
  }
> = {
  common: {
    primary: '#57534e',
    secondary: '#d6d3d1',
    glow: 'rgba(120, 113, 108, 0.28)',
    pillClass: 'bg-paper-100/95 border-paper-300 text-ink-700',
  },
  spirit: {
    primary: '#2e6f5e',
    secondary: '#6ee7b7',
    glow: 'rgba(46, 111, 94, 0.36)',
    pillClass: 'bg-jade-50/95 border-jade-400/70 text-jade-700',
  },
  mystic: {
    primary: '#7c3aed',
    secondary: '#c4b5fd',
    glow: 'rgba(124, 58, 237, 0.4)',
    pillClass: 'bg-purple-50/95 border-purple-400/70 text-purple-700',
  },
  immortal: {
    primary: '#d97706',
    secondary: '#fef08a',
    glow: 'rgba(234, 179, 8, 0.5)',
    pillClass: 'bg-amber-50/95 border-amber-400/80 text-amber-700',
  },
};

function formatItemTooltip(item: ArtifactItem | null, slotLabel: string, locale: 'zh' | 'en'): string {
  if (!item) {
    return locale === 'zh' ? `${slotLabel}：未穿戴（前往行囊法宝装备）` : `${slotLabel}: Empty (Equip in Bag)`;
  }
  const name = locArtifactName(item.name, locale);
  const lvTag = (item.enhanceLevel ?? 0) > 0 ? ` +${item.enhanceLevel}` : '';
  const rarity = locRarity(item.rarity, RARITY_META[item.rarity].label, locale);
  const stats: string[] = [];
  if (item.atkBonus > 0) stats.push(locale === 'zh' ? `攻击 +${item.atkBonus}` : `ATK +${item.atkBonus}`);
  if (item.qiRateBonus > 0) stats.push(locale === 'zh' ? `灵气 +${item.qiRateBonus}%` : `Qi +${item.qiRateBonus}%`);
  if (item.critBonus > 0) stats.push(locale === 'zh' ? `会心 +${item.critBonus}%` : `Crit +${item.critBonus}%`);
  if (item.slot === 'robe' && (item.enhanceLevel ?? 0) > 0) {
    stats.push(locale === 'zh' ? `气血上限 +${(item.enhanceLevel ?? 0) * 8}%` : `Max HP +${(item.enhanceLevel ?? 0) * 8}%`);
  }
  const affixLoc = item.affix ? locAffix(item.affix, locale) : null;
  const affixText = affixLoc ? `\n✦ ${affixLoc.name}：${affixLoc.desc}` : '';
  return `[${rarity}] ${name}${lvTag}\n${stats.join(' · ')}${affixText}`;
}

export const CultivatorAvatar: React.FC<Props> = ({
  size = 'lg',
  isReadyBreakthrough = false,
  onClick,
}) => {
  const realmId = useGameStore((s) => s.realmId);
  const equipped = useGameStore((s) => s.equipped);
  const activePet = useGameStore((s) => s.activePet);
  const pokePet = useGameStore((s) => s.pokePet);
  const cultivatorGender = useGameStore((s) => s.cultivatorGender ?? 'male');
  const locale = useGameStore((s) => s.locale ?? 'zh');
  const [petBounce, setPetBounce] = useState(false);
  const [petFloatText, setPetFloatText] = useState<string | null>(null);

  const robe = equipped.robe;
  const sword = equipped.sword;
  const talisman = equipped.talisman;

  const robeRarity: Rarity = robe?.rarity ?? 'common';
  const targetSprite =
    cultivatorGender === 'female' ? FEMALE_ROBE_SPRITE_MAP[robeRarity] : MALE_ROBE_SPRITE_MAP[robeRarity];
  const [imgSrc, setImgSrc] = useState(targetSprite);

  useEffect(() => {
    setImgSrc(targetSprite);
  }, [targetSprite]);

  const robePalette = RARITY_PALETTE[robeRarity];
  const swordPalette = sword ? RARITY_PALETTE[sword.rarity] : null;
  const talismanPalette = talisman ? RARITY_PALETTE[talisman.rarity] : null;

  const isZhuji = realmId >= 3;
  const isJindan = realmId >= 5;
  const isYuanying = realmId >= 7;
  const isHuashen = realmId >= 8;
  const isImmortal = realmId >= 12;

  const dim = size === 'sm' ? 'w-16 h-16' : 'w-36 h-36';

  const avatarButton = (
    <button
      type="button"
      onClick={onClick}
      title={locale === 'zh' ? '点击手动吐纳灵气' : 'Click to Meditate for Qi'}
      className={`relative ${dim} flex items-center justify-center cursor-pointer group focus:outline-none app-no-drag`}
    >
      {/* Realm / Robe Back Aura Glow */}
      <div
        className="absolute inset-2 rounded-full pointer-events-none transition-all duration-500"
        style={{
          background: isReadyBreakthrough
            ? 'radial-gradient(circle, rgba(185,53,43,0.28) 0%, rgba(185,53,43,0) 70%)'
            : `radial-gradient(circle, ${robePalette.glow} 0%, rgba(255,255,255,0) 72%)`,
        }}
      />

      {/* Rotating Bagua / Daoist Formation Ring */}
      <svg
        viewBox="0 0 180 180"
        className={`absolute inset-0 w-full h-full animate-spin-slow pointer-events-none transition-opacity ${
          isReadyBreakthrough ? 'opacity-95' : isJindan || robeRarity === 'immortal' ? 'opacity-80' : 'opacity-50 group-hover:opacity-80'
        }`}
      >
        <circle
          cx="90"
          cy="90"
          r="82"
          fill="none"
          stroke={isReadyBreakthrough ? '#b91c1c' : isImmortal || robeRarity === 'immortal' ? '#d97706' : robePalette.primary}
          strokeWidth={isJindan ? '1.6' : '1.1'}
          strokeDasharray={isJindan ? '12 7 3 7' : '7 7'}
          opacity="0.7"
        />
        <circle
          cx="90"
          cy="90"
          r="70"
          fill="none"
          stroke={isReadyBreakthrough ? '#d97706' : robePalette.primary}
          strokeWidth="0.9"
          strokeDasharray="2 6"
          opacity="0.55"
        />
        {(isHuashen || robeRarity === 'immortal') && (
          <polygon
            points="90,14 144,36 166,90 144,144 90,166 36,144 14,90 36,36"
            fill="none"
            stroke="#eab308"
            strokeWidth="0.9"
            opacity="0.45"
          />
        )}
      </svg>

      {/* Spirit Lotus / Qi Pedestal beneath seated cultivator */}
      {size === 'lg' && (
        <svg viewBox="0 0 180 180" className="absolute inset-0 w-full h-full pointer-events-none">
          <defs>
            <radialGradient id="lotusPedestal" cx="50%" cy="50%" r="50%">
              <stop
                offset="0%"
                stopColor={isImmortal || robeRarity === 'immortal' ? '#fde047' : isJindan ? '#f59e0b' : isZhuji ? '#34d399' : '#c6b89e'}
                stopOpacity="0.45"
              />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </radialGradient>
          </defs>
          <ellipse cx="90" cy="152" rx="56" ry="14" fill="url(#lotusPedestal)" />
          {isZhuji && (
            <path
              d="M44 152 Q67 140 90 154 Q113 140 136 152 Q113 161 90 157 Q67 161 44 152 Z"
              fill={isJindan ? '#eab308' : '#2e6f5e'}
              opacity="0.28"
            />
          )}
        </svg>
      )}

      {/* Main Ink-Wash Cultivator Portrait (dynamically swaps with equipped Robe tier & gender!) */}
      <img
        src={imgSrc}
        onError={() => {
          if (cultivatorGender === 'female' && imgSrc !== FEMALE_FALLBACK_SPRITE) {
            setImgSrc(FEMALE_FALLBACK_SPRITE);
          }
        }}
        alt={robe ? locArtifactName(robe.name, locale) : 'Cultivator'}
        draggable={false}
        className={`relative z-10 ${
          size === 'sm' ? 'w-[92%] h-[92%]' : 'w-[86%] h-[86%]'
        } object-contain mix-blend-multiply select-none animate-float-slow transition-transform duration-200 group-hover:scale-[1.03] active:scale-95`}
      />

      {/* Equipped Talisman / Treasure Floating on Left Side */}
      {talisman && talismanPalette && (
        <svg
          viewBox="0 0 180 180"
          className="absolute inset-0 z-20 w-full h-full pointer-events-none animate-float-slow"
          style={{ animationDelay: '-1.4s' }}
        >
          <defs>
            <radialGradient id="talismanGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={talismanPalette.secondary} stopOpacity="0.75" />
              <stop offset="100%" stopColor={talismanPalette.primary} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="28" cy="76" r={talisman.rarity === 'immortal' ? 19 : 14} fill="url(#talismanGlow)" />

          {talisman.rarity === 'common' && (
            /* Classic Yellow Taoist Paper Talisman */
            <g transform="translate(28,76) rotate(-10)">
              <rect x="-6.5" y="-11" width="13" height="22" rx="1.5" fill="#fef3c7" stroke="#b45309" strokeWidth="1.2" />
              <path d="M-3 -6 L3 -6 M0 -6 L0 5 M-3 -1 L3 -1 M-2.5 4 L2.5 7" stroke="#b91c1c" strokeWidth="1.3" strokeLinecap="round" fill="none" />
            </g>
          )}

          {talisman.rarity === 'spirit' && (
            /* Carved Jade Spirit Pendant with Tassel */
            <g transform="translate(28,76)">
              <circle cx="0" cy="-2" r="8.5" fill="#d1fae5" stroke="#047857" strokeWidth="1.6" />
              <circle cx="0" cy="-2" r="3" fill="none" stroke="#059669" strokeWidth="1.2" />
              <path d="M0 6.5 L0 13 M-2.5 11 L0 14 L2.5 11" stroke="#b91c1c" strokeWidth="1.3" strokeLinecap="round" fill="none" />
            </g>
          )}

          {talisman.rarity === 'mystic' && (
            /* Rotating Mystic Bagua Mirror */
            <g transform="translate(28,76)">
              <polygon
                points="0,-11 8,-8 11,0 8,8 0,11 -8,8 -11,0 -8,-8"
                fill="#ede9fe"
                stroke="#6d28d9"
                strokeWidth="1.6"
              />
              <circle cx="0" cy="0" r="5" fill="#7c3aed" opacity="0.85" />
              <circle cx="0" cy="0" r="2.2" fill="#f5f3ff" />
            </g>
          )}

          {talisman.rarity === 'immortal' && (
            /* Radiant Immortal Qinkun Pearl / Seal */
            <g transform="translate(28,76)">
              <circle cx="0" cy="0" r="12" fill="none" stroke="#f59e0b" strokeWidth="1.2" strokeDasharray="3 3" />
              <circle cx="0" cy="0" r="7.5" fill="#fef08a" stroke="#b45309" strokeWidth="1.5" />
              <path d="M-4 0 L0 -4.5 L4 0 L0 4.5 Z" fill="#d97706" />
            </g>
          )}
        </svg>
      )}

      {/* Equipped Flying Sword Floating on Right Side (with rarity blade + affix VFX!) */}
      {sword && swordPalette && (
        <svg viewBox="0 0 180 180" className="absolute inset-0 z-20 w-full h-full pointer-events-none">
          <defs>
            <linearGradient id="swordBladeGrad" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={swordPalette.primary} />
              <stop offset="60%" stopColor={swordPalette.secondary} />
              <stop offset="100%" stopColor="#ffffff" />
            </linearGradient>
            <filter id="swordAura" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="2.2" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <g className="animate-sword" style={{ transformOrigin: '146px 76px' }}>
            {/* Double-strike affix: phantom twin blade */}
            {sword.affix?.id === 'double_strike' && (
              <g transform="translate(-8, 6)" opacity="0.45">
                <polygon points="164,26 154,38 134,86 139,88 159,40" fill={swordPalette.secondary} />
              </g>
            )}

            {/* Sword Aura Glow for Spirit+ */}
            {sword.rarity !== 'common' && (
              <line
                x1="135"
                y1="92"
                x2="162"
                y2="28"
                stroke={swordPalette.primary}
                strokeWidth={sword.rarity === 'immortal' ? 7 : 5}
                strokeLinecap="round"
                opacity="0.32"
                filter="url(#swordAura)"
              />
            )}

            {/* Sharp Tapered Flying Sword Blade */}
            <polygon
              points="164,24 155,37 135,86 141,89 161,40"
              fill="url(#swordBladeGrad)"
              stroke={swordPalette.primary}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Blade Center Ridge */}
            <line x1="139" y1="84" x2="161" y2="30" stroke="#ffffff" strokeWidth="1.1" strokeLinecap="round" opacity="0.9" />

            {/* Ornate Handguard */}
            <path
              d="M128 84 Q138 89 147 93"
              stroke={sword.rarity === 'immortal' ? '#eab308' : '#8c6239'}
              strokeWidth="3.6"
              strokeLinecap="round"
              fill="none"
            />
            <circle cx="137.5" cy="88.5" r="2.2" fill={swordPalette.secondary} stroke={swordPalette.primary} strokeWidth="0.9" />

            {/* Grip & Pommel */}
            <line x1="136.5" y1="90" x2="131" y2="102" stroke="#44403c" strokeWidth="2.6" strokeLinecap="round" />
            <circle cx="130" cy="104" r="2.4" fill={sword.rarity === 'immortal' ? '#f59e0b' : '#b91c1c'} />
            {/* Flowing Silk Tassel */}
            <path
              d="M129.5 106 Q126 113 131 118"
              stroke={sword.rarity === 'immortal' ? '#f59e0b' : '#b91c1c'}
              strokeWidth="1.5"
              strokeLinecap="round"
              fill="none"
            />

            {/* Affix-specific visual sparks */}
            {sword.affix?.id === 'lightning_proc' && (
              <polyline
                points="142,76 149,68 145,59 156,48 152,39 161,29"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            {sword.affix?.id === 'boss_slayer' && (
              <path
                d="M162,25 Q169,20 165,13 Q160,18 157,24"
                fill="#ef4444"
                opacity="0.85"
              />
            )}
            {sword.affix?.id === 'qi_siphon' && (
              <circle cx="148" cy="58" r="10" fill="none" stroke="#34d399" strokeWidth="1.1" strokeDasharray="3 3" />
            )}
            {sword.affix?.id === 'greed' && (
              <g fill="#facc15">
                <circle cx="152" cy="44" r="2" />
                <circle cx="143" cy="64" r="1.6" />
                <circle cx="159" cy="34" r="1.4" />
              </g>
            )}
          </g>
        </svg>
      )}

      {/* Yuanying+ Nascent Soul Spirit Light */}
      {isYuanying && size === 'lg' && (
        <div
          className="pointer-events-none absolute top-3 left-5 z-20 w-4 h-4 rounded-full animate-pulse"
          style={{
            background: 'radial-gradient(circle, #fef08a 0%, #f59e0b 65%, transparent 100%)',
            boxShadow: '0 0 10px rgba(250, 204, 21, 0.75)',
          }}
        />
      )}
    </button>
  );

  if (size === 'sm') {
    return avatarButton;
  }

  // Compact paper-doll equipped gear strip under the portrait (FullView only)
  const slots: { key: 'sword' | 'robe' | 'talisman'; icon: string; item: ArtifactItem | null; emptyZh: string; emptyEn: string; labelZh: string; labelEn: string }[] = [
    { key: 'sword', icon: '⚔️', item: sword, emptyZh: '未佩剑', emptyEn: 'No Sword', labelZh: '飞剑', labelEn: 'Sword' },
    { key: 'robe', icon: '👘', item: robe, emptyZh: '素布袍', emptyEn: 'Linen', labelZh: '法衣', labelEn: 'Robe' },
    { key: 'talisman', icon: '🧿', item: talisman, emptyZh: '未佩符', emptyEn: 'No Charm', labelZh: '护符', labelEn: 'Talisman' },
  ];

  const PET_BADGE_META: Record<string, { emoji: string; nameZh: string; nameEn: string }> = {
    fox: { emoji: '🦊', nameZh: '青丘灵狐', nameEn: 'Spirit Fox' },
    turtle: { emoji: '🐢', nameZh: '玄水灵龟', nameEn: 'Jade Turtle' },
    crane: { emoji: '🦢', nameZh: '紫电灵鹤', nameEn: 'Thunder Crane' },
    dragon: { emoji: '🐉', nameZh: '太初金龙', nameEn: 'Golden Dragon' },
  };

  const handlePokePet = (e: React.MouseEvent) => {
    e.stopPropagation();
    const res = pokePet();
    setPetBounce(true);
    setTimeout(() => setPetBounce(false), 500);
    if (res.text) {
      setPetFloatText(res.ok ? `♥ ${res.text}` : res.text);
      setTimeout(() => setPetFloatText(null), 1600);
    }
  };

  return (
    <div className="flex flex-col items-center relative">
      <div className="relative">
        {avatarButton}
        {/* Interactive Living Pet Companion beside Cultivator's feet! */}
        {activePet && PET_BADGE_META[activePet] && (
          <div className="absolute bottom-1 -right-2 z-30">
            <button
              type="button"
              onClick={handlePokePet}
              title={
                locale === 'zh'
                  ? `戳一戳【${PET_BADGE_META[activePet].nameZh}】互动撒娇，顺手捡灵石与修为！`
                  : `Poke ${PET_BADGE_META[activePet].nameEn} for bonus Stones & Qi!`
              }
              className={`w-9 h-9 rounded-full bg-paper-50/95 border-2 border-gold-500/70 shadow-md flex items-center justify-center text-lg hover:scale-110 active:scale-90 transition cursor-pointer ${
                petBounce ? '-translate-y-2 scale-115' : 'animate-float-slow'
              }`}
            >
              <span>{PET_BADGE_META[activePet].emoji}</span>
            </button>
            {petFloatText && (
              <div className="pointer-events-none absolute -top-7 right-0 px-2 py-0.5 rounded-full bg-ink-900/90 text-gold-100 text-[9px] font-bold whitespace-nowrap shadow-md animate-float-up">
                {petFloatText}
              </div>
            )}
          </div>
        )}
      </div>
      <div className="mt-0.5 flex items-center justify-center gap-1 max-w-[260px] flex-wrap">
        {slots.map((slot) => {
          const pal = slot.item ? RARITY_PALETTE[slot.item.rarity] : null;
          const displayName = slot.item
            ? locArtifactName(slot.item.name, locale)
            : locale === 'zh'
            ? slot.emptyZh
            : slot.emptyEn;
          const shortName = displayName.length > 5 ? `${displayName.slice(0, 5)}…` : displayName;
          return (
            <span
              key={slot.key}
              title={formatItemTooltip(slot.item, locale === 'zh' ? slot.labelZh : slot.labelEn, locale)}
              className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md border text-[9px] font-serif leading-none shadow-2xs transition cursor-help ${
                pal ? pal.pillClass : 'bg-paper-100/70 border-paper-300/70 text-ink-400'
              }`}
            >
              <span>{slot.icon}</span>
              <span className="font-medium whitespace-nowrap">
                {shortName}
                {(slot.item?.enhanceLevel ?? 0) > 0 ? `+${slot.item!.enhanceLevel}` : ''}
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
};
