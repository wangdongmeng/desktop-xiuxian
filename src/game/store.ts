import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  ACHIEVEMENTS,
  AFFIX_POOL,
  ALL_EQUIP_SLOTS,
  BUILDINGS,
  CORE_NPCS,
  CRAFT_META,
  DAO_PATHS,
  DAO_PET_BONDS,
  DESTINY_TALENTS,
  ENCOUNTERS,
  ENDINGS,
  evaluateCaveGrid,
  FISH_CODEX,
  generateArtifact,
  getActiveSkillCombos,
  getTowerMonster,
  PET_QUIPS,
  PET_STAGE_NAMES,
  PETS,
  RARITY_META,
  REALMS,
  ROUTE_META,
  SECRET_GROUNDS,
  SKILLS,
  SLACKING_META,
  STORY_CHAIN_EVENTS,
} from './data';
import { DEMO_MAX_REALM_ID, DEMO_MAX_STAGE_INDEX, isDemoLocked, verifyActivationCode } from './demo';
import { detectDefaultLocale, Locale } from './i18n';
import { soundEngine } from './sound';
import { steamBridge } from './steam';
import {
  ArtifactItem,
  BarAnchor,
  BarScale,
  BattleEvent,
  BattleLog,
  BuildingId,
  CraftType,
  DaoPathId,
  DestinyId,
  EncounterEvent,
  EnemyAttackEvent,
  EquipSlot,
  ExploreRoute,
  GameSpeed,
  HealEvent,
  MerchantOffer,
  MonsterDef,
  NpcState,
  PetId,
  PetState,
  SkillId,
  SlackingMode,
} from './types';

interface GameState {
  // Core progression
  realmId: number;
  qi: number;
  playerHp: number;
  stones: number;
  herbs: number;
  ores: number;
  breakPills: number;
  healPills: number;
  autoHeal: boolean;
  recoverTimer: number;
  insightBonus: number;
  totalKills: number;
  forgeCount: number;

  // Cave upgrades
  arrayLevel: number;
  swordLevel: number;
  luckLevel: number;

  // Skills & Skill Tree Loadouts
  unlockedSkills: SkillId[];
  skillLevels: Record<SkillId, number>;
  skillCooldowns: Record<SkillId, number>;
  skillLoadouts: [SkillId[], SkillId[]];
  activeLoadoutIndex: 0 | 1;
  enemyDebuffs: { armorBreakTimer: number; shockTimer: number };
  taijiBuffTimer: number;
  autoCastSkills: boolean;

  // Side Crafts & Slacking Life (摸鱼生活状态)
  activeCraft: CraftType;
  craftProgress: number;
  craftLevels: Record<CraftType, number>;
  slackingMode: SlackingMode;
  cloneSlackingMode: SlackingMode | null;
  daoPath: DaoPathId | null;
  daoPathLevels: Record<DaoPathId, number>;
  pillFuryTimer: number;
  daoCastCounter: number;
  fishCodex: string[];
  sweeperPoints: number;
  petQuip: string | null;

  // Pets & Core NPCs (v0.9 Living Companions)
  ownedPets: PetId[];
  activePet: PetId | null;
  petStates: Record<PetId, PetState>;
  npcs: Record<string, NpcState>;

  // Endless Demon-Sealing Tower (无尽锁妖塔)
  towerFloor: number; // highest cleared floor
  isTowerFight: boolean;

  // Achievements (仙途成就)
  unlockedAchievements: string[];
  recentAchievement: { id: string; title: string; rewardText: string } | null;

  // Encounters
  pendingEncounter: EncounterEvent | null;
  encounterTick: number;

  // Equipment & Bag
  equipped: Record<EquipSlot, ArtifactItem | null>;
  inventory: ArtifactItem[];
  recentDrop: ArtifactItem | null;

  // Combat & Boss state
  groundId: string;
  monsterIndex: number;
  monsterHp: number;
  monsterMaxHp: number;
  monsterAtk: number;
  monsterName: string;
  monsterKind: MonsterDef['kind'];
  isBossFight: boolean;
  bossTimer: number;
  isTreasureGoblin: boolean;
  goblinTimer: number;
  bossesDefeated: string[];
  lastHitCrit: boolean;
  lastHitDamage: number;
  attackTick: number;
  enemyAttackCount: number;
  battleEvent: BattleEvent | null;
  enemyAttackEvent: EnemyAttackEvent | null;
  healEvent: HealEvent | null;

  // Sword Intent & Unrivaled Burst (人剑合一)
  swordIntent: number; // 0..100
  burstTimer: number;  // seconds remaining

  // Cave Grid (3x3), Speed, Route, Story Chain, Reincarnation (v0.8)
  gameSpeed: GameSpeed;
  exploreRoute: ExploreRoute;
  caveGrid: (BuildingId | null)[];
  storyChainStage: number; // 0..3
  reincarnations: number;
  unlockedEndings: string[];

  // Audio & Steam Demo Polish Settings (v1.2)
  muted: boolean;
  bgmVolume: number;
  sfxVolume: number;
  barOpacity: number;
  barAnchor: BarAnchor;
  barScale: BarScale;
  barDisplayIndex: number;
  barClickThrough: boolean;
  daoName: string;
  cultivatorGender: 'male' | 'female';
  locale: Locale;
  onboardingStep: number;
  fullUnlocked: boolean;
  showUnlockModal: boolean;

  // Pomodoro Focus Retreat (闭关番茄钟)
  focusActive: boolean;
  focusDurationMin: number;
  focusEndsAt: number | null;
  focusCompletedCount: number;
  focusReport: {
    minutes: number;
    qiGain: number;
    stoneGain: number;
    pillGain: number;
    totalCount: number;
  } | null;

  // Roguelike Destiny Talents & Wandering Merchant (逆天改命 & 云游黑市)
  destinies: DestinyId[];
  pendingDestinyChoices: DestinyId[];
  merchantOffer: MerchantOffer | null;
  lastPetPokeAt: number;
  autoMeltFilter: 'off' | 'common' | 'spirit';
  maxSingleHit: number;
  totalPlaySeconds: number;

  // Logs & meta
  logs: BattleLog[];
  lastSavedAt: number;
  autoNextStage: boolean;
  offlineReport: { seconds: number; qiGain: number; stoneGain: number; stories?: string[] } | null;
  defeatReport: { killer: string; qiLost: number; stonesLost: number } | null;
  stageClearReport: {
    groundId: string;
    groundName: string;
    bossName: string;
    firstClear: boolean;
    stoneGain: number;
    dropName: string;
    nextGroundId: string | null;
    nextGroundName: string | null;
    nextNeedsRealm: string | null;
  } | null;

  // Actions
  tick: () => void;
  meditateClick: () => number;
  manualSlash: () => void;
  triggerBurst: () => boolean;
  attemptBreakthrough: (usePill: boolean) => { success: boolean; message: string };
  selectGround: (groundId: string) => void;
  toggleAutoNextStage: () => void;
  dismissStageClear: () => void;
  advanceToNextStage: () => { ok: boolean; msg: string };
  startBossFight: () => void;
  startTowerFight: () => void;
  retreatBoss: () => void;
  unlockSkill: (id: SkillId) => { ok: boolean; msg: string };
  upgradeSkill: (id: SkillId) => { ok: boolean; msg: string };
  castSkill: (id: SkillId) => boolean;
  toggleEquipSkill: (id: SkillId) => { ok: boolean; msg: string };
  switchSkillLoadout: (index: 0 | 1) => void;
  toggleAutoCast: () => void;
  setActiveCraft: (craft: CraftType) => void;
  setSlackingMode: (mode: SlackingMode) => void;
  setCloneSlackingMode: (mode: SlackingMode | null) => void;
  chooseDaoPath: (path: DaoPathId) => { ok: boolean; msg: string };
  upgradeDaoPath: () => { ok: boolean; msg: string };
  setGameSpeed: (speed: GameSpeed) => void;
  setExploreRoute: (route: ExploreRoute) => void;
  buildInGrid: (cellIndex: number, buildingId: BuildingId) => { ok: boolean; msg: string };
  swapGridCells: (a: number, b: number) => void;
  reincarnate: () => { ok: boolean; msg: string };
  forgeArtifact: (targetSlot?: 'sword' | 'talisman' | 'necklace' | 'ring') => { ok: boolean; msg: string };
  tailorRobe: (targetSlot?: 'robe' | 'crown' | 'bracer' | 'pants') => { ok: boolean; msg: string };
  enhanceEquipped: (slot: EquipSlot) => { ok: boolean; msg: string };
  buyOrSelectPet: (id: PetId) => { ok: boolean; msg: string };
  petInteract: (id: PetId, action: 'pat' | 'feed') => { ok: boolean; msg: string };
  evolvePet: (id: PetId, branchId: string) => { ok: boolean; msg: string };
  chatWithNpc: (id: string) => string;
  giftNpc: (id: string) => { ok: boolean; msg: string };
  claimNpcMaxGift: (id: string) => { ok: boolean; msg: string };
  resolveEncounter: (choiceIndex: number) => string;
  equipItem: (itemId: string) => void;
  toggleLockItem: (itemId: string) => void;
  sellItem: (itemId: string) => number;
  sellByRarity: (maxRarity: 'common' | 'spirit' | 'mystic') => { count: number; gained: number };
  autoEquipBest: () => void;
  meltTrash: () => number;
  setAutoMeltFilter: (filter: 'off' | 'common' | 'spirit') => void;
  reforgeAffix: (slot: EquipSlot) => { ok: boolean; msg: string };
  upgradeCave: (type: 'array' | 'sword' | 'luck') => boolean;
  craftPill: (
    type: 'break' | 'qi' | 'heal',
    count?: number
  ) => { ok: boolean; batches: number; output: number; bonusProcs: number };
  useHealPill: () => boolean;
  toggleAutoHeal: () => void;
  toggleMute: () => void;
  setAudioVolumes: (bgm: number, sfx: number) => void;
  setBarOpacity: (opacity: number) => void;
  setBarAnchor: (anchor: BarAnchor) => void;
  setBarScale: (scale: BarScale) => void;
  setBarDisplayIndex: (index: number) => void;
  setBarClickThrough: (enabled: boolean) => void;
  setDaoName: (name: string) => void;
  setCultivatorGender: (gender: 'male' | 'female') => void;
  setLocale: (locale: Locale) => void;
  openUnlockModal: () => void;
  closeUnlockModal: () => void;
  activateFullEdition: (code: string) => { ok: boolean; msg: string };
  claimOnboardingStep: () => string;
  exportSaveString: () => string;
  importSaveString: (raw: string) => { ok: boolean; msg: string };
  dismissAchievement: () => void;
  dismissOfflineReport: () => void;
  dismissDefeatReport: () => void;
  startFocus: (minutes: number) => void;
  cancelFocus: () => void;
  checkFocusComplete: () => void;
  dismissFocusReport: () => void;
  chooseDestiny: (id: DestinyId) => { ok: boolean; msg: string };
  buyMerchantItem: (kind: 'artifact' | 'pill' | 'mat') => { ok: boolean; msg: string };
  dismissMerchant: () => void;
  pokePet: () => { ok: boolean; text: string };
  resetSave: () => void;
}

function nowTime() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
}

function makeLog(text: string, tone: BattleLog['tone'] = 'normal'): BattleLog {
  return {
    id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    text,
    tone,
    time: nowTime(),
  };
}

function makeDefaultPetStates(): Record<PetId, PetState> {
  return {
    fox: { affinity: 10, exp: 0, stage: 0, mood: '开心', activity: PETS[0].activities[0], evolutionBranch: null, memories: [] },
    turtle: { affinity: 10, exp: 0, stage: 0, mood: '平静', activity: PETS[1].activities[0], evolutionBranch: null, memories: [] },
    crane: { affinity: 10, exp: 0, stage: 0, mood: '傲娇', activity: PETS[2].activities[0], evolutionBranch: null, memories: [] },
    dragon: { affinity: 10, exp: 0, stage: 0, mood: '傲娇', activity: PETS[3].activities[0], evolutionBranch: null, memories: [] },
  };
}

function makeDefaultNpcs(): Record<string, NpcState> {
  const res: Record<string, NpcState> = {};
  CORE_NPCS.forEach((n) => {
    res[n.id] = { affinity: 10, unlockedSecret: false, memories: [`初识【${n.name}】(${n.title})`] };
  });
  return res;
}

function rollDestinyChoices(owned: DestinyId[]): DestinyId[] {
  const pool = DESTINY_TALENTS.map((d) => d.id).filter((id) => !owned.includes(id));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 3);
}

function createMerchantOffer(realmId: number, luckLevel: number): MerchantOffer {
  const artifact = generateArtifact(realmId + 1, luckLevel + 4, 'mystic');
  const artifactPrice = Math.max(120, Math.round((140 + realmId * 85) * (artifact.rarity === 'immortal' ? 1.8 : 1)));
  const pillPrice = Math.max(60, 65 + realmId * 15);
  const matPrice = Math.max(70, 75 + realmId * 20);
  return {
    id: `merch_${Date.now()}`,
    expiresAt: Date.now() + 90_000,
    artifact,
    artifactPrice,
    boughtArtifact: false,
    pillPrice,
    boughtPill: false,
    matPrice,
    boughtMat: false,
  };
}

export function getEquipSetBonus(equipped: Record<EquipSlot, ArtifactItem | null>): {
  tier: 'none' | 'spirit' | 'mystic' | 'immortal';
  pieces: number;
  name: string;
  atkPct: number;
  qiPct: number;
  critBonus: number;
  dodgeBonus: number;
} {
  const items = ALL_EQUIP_SLOTS.map((s) => equipped[s]).filter(Boolean) as ArtifactItem[];
  const countAtLeast = (minIdx: number) => {
    const order = ['common', 'spirit', 'mystic', 'immortal'];
    return items.filter((x) => order.indexOf(x.rarity) >= minIdx).length;
  };
  if (countAtLeast(3) >= 8) {
    return { tier: 'immortal', pieces: 8, name: '鸿蒙仙帝·八件圆满装', atkPct: 45, qiPct: 45, critBonus: 15, dodgeBonus: 10 };
  }
  if (countAtLeast(3) >= 4) {
    return { tier: 'immortal', pieces: 4, name: '九霄仙装·四件共鸣', atkPct: 24, qiPct: 24, critBonus: 8, dodgeBonus: 5 };
  }
  if (countAtLeast(2) >= 8) {
    return { tier: 'mystic', pieces: 8, name: '太虚玄尊·八件圆满装', atkPct: 28, qiPct: 28, critBonus: 10, dodgeBonus: 6 };
  }
  if (countAtLeast(2) >= 4) {
    return { tier: 'mystic', pieces: 4, name: '太虚玄装·四件共鸣', atkPct: 14, qiPct: 14, critBonus: 5, dodgeBonus: 3 };
  }
  if (countAtLeast(1) >= 8) {
    return { tier: 'spirit', pieces: 8, name: '青冥灵尊·八件圆满装', atkPct: 14, qiPct: 14, critBonus: 5, dodgeBonus: 3 };
  }
  if (countAtLeast(1) >= 4) {
    return { tier: 'spirit', pieces: 4, name: '青冥灵装·四件共鸣', atkPct: 7, qiPct: 7, critBonus: 2, dodgeBonus: 1 };
  }
  return { tier: 'none', pieces: 0, name: '', atkPct: 0, qiPct: 0, critBonus: 0, dodgeBonus: 0 };
}

export function computeStats(
  state: Pick<
    GameState,
    | 'realmId'
    | 'arrayLevel'
    | 'swordLevel'
    | 'equipped'
    | 'activePet'
    | 'petStates'
    | 'npcs'
    | 'towerFloor'
    | 'slackingMode'
    | 'cloneSlackingMode'
    | 'daoPath'
    | 'fishCodex'
    | 'sweeperPoints'
    | 'caveGrid'
    | 'storyChainStage'
    | 'reincarnations'
    | 'exploreRoute'
  > & {
    focusActive?: boolean;
    destinies?: DestinyId[];
    daoPathLevels?: Record<DaoPathId, number>;
    pillFuryTimer?: number;
    healPills?: number;
    breakPills?: number;
    ownedPets?: PetId[];
    stones?: number;
  }
) {
  const realm = REALMS[state.realmId] ?? REALMS[0];
  let equipAtk = 0;
  let equipQiPct = 0;
  let equipCrit = 0;
  let equipDef = 0;
  let equipDodge = 0;
  let armorPowerSum = 0;
  const activeAffixes = new Set<string>();

  Object.values(state.equipped).forEach((item) => {
    if (item) {
      equipAtk += item.atkBonus;
      equipQiPct += item.qiRateBonus;
      equipCrit += item.critBonus;
      equipDef += item.defBonus ?? 0;
      equipDodge += item.dodgeBonus ?? 0;
      if (item.slot === 'robe' || item.slot === 'crown' || item.slot === 'bracer' || item.slot === 'pants') {
        armorPowerSum += item.power;
      }
      if (item.affix) activeAffixes.add(item.affix.id);
    }
  });

  const gridBonus = evaluateCaveGrid(state.caveGrid ?? []);
  const pet = state.activePet ? PETS.find((p) => p.id === state.activePet) : null;
  const petState = state.activePet ? state.petStates?.[state.activePet] : null;
  const petStageMult = 1 + (petState?.stage ?? 0) * 0.18;
  const petBranch =
    pet && petState?.evolutionBranch ? pet.branches.find((b) => b.id === petState.evolutionBranch) : null;
  const petMult = (state.daoPath === 'beast' ? 2 : 1) * (1 + gridBonus.petBonusPct / 100) * petStageMult;

  // Active Dao × Pet Combo Bond
  const activeBond =
    state.daoPath && state.activePet
      ? DAO_PET_BONDS.find((b) => b.daoPath === state.daoPath && b.petId === state.activePet) ?? null
      : null;

  // NPC Affinity Perks (40 / 80 / 100 Ultimate Bond)
  const npcAff = (id: string) => state.npcs?.[id]?.affinity ?? 0;
  const npcAtkPct =
    (npcAff('liu_qingshuang') >= 40 ? 12 : 0) +
    (npcAff('liu_qingshuang') >= 100 ? 20 : 0) +
    (npcAff('chen_elder') >= 80 ? 10 : 0) +
    (npcAff('chen_elder') >= 100 ? 18 : 0);
  const npcQiPct =
    (npcAff('su_linger') >= 40 ? 12 : 0) +
    (npcAff('su_linger') >= 100 ? 15 : 0) +
    (npcAff('gu_changsheng') >= 80 ? 10 : 0) +
    (npcAff('gu_changsheng') >= 100 ? 15 : 0);
  const npcCrit =
    (npcAff('liu_qingshuang') >= 80 ? 6 : 0) +
    (npcAff('liu_qingshuang') >= 100 ? 8 : 0) +
    (npcAff('qian_wanguan') >= 80 ? 5 : 0) +
    (npcAff('qian_wanguan') >= 100 ? 8 : 0);
  const npcBreak = (npcAff('chen_elder') >= 40 ? 0.06 : 0) + (npcAff('chen_elder') >= 100 ? 0.1 : 0);
  const npcHpPct = (npcAff('su_linger') >= 80 ? 15 : 0) + (npcAff('su_linger') >= 100 ? 25 : 0);
  const npcStonePct = (npcAff('qian_wanguan') >= 40 ? 18 : 0) + (npcAff('qian_wanguan') >= 100 ? 30 : 0);

  const npcSummary = {
    atkPct: npcAtkPct,
    qiPct: npcQiPct,
    crit: npcCrit,
    breakPct: Math.round(npcBreak * 100),
    hpPct: npcHpPct,
    stonePct: npcStonePct,
    maxedCount: CORE_NPCS.filter((n) => npcAff(n.id) >= 100).length,
    guAlchemyBonus: npcAff('gu_changsheng') >= 100 ? 0.25 : 0,
    suCombatHealPct: npcAff('su_linger') >= 100 ? 0.04 : 0,
    qianLuckBonus: npcAff('qian_wanguan') >= 100 ? 4 : 0,
  };

  const slackMult = state.daoPath === 'slacking' ? 1.55 : 1;
  const hasMode = (m: SlackingMode) => state.slackingMode === m || state.cloneSlackingMode === m;

  const towerMult = 1 + (state.towerFloor ?? 0) * 0.03;
  const fishBonus = (state.fishCodex?.length ?? 0) * 0.03;
  const sweeperMult = (state.sweeperPoints ?? 0) >= 100 ? 1.2 : 1;
  const storyMult = (state.storyChainStage ?? 0) >= 3 ? 1.25 : 1;
  const reincMult = 1 + (state.reincarnations ?? 0) * 0.35;
  const globalMult = towerMult * sweeperMult * storyMult * reincMult;

  const sleepBonus = hasMode('sleep') ? 0.35 * slackMult : 0;
  const spaAtkBonus = hasMode('spa') ? 0.15 * slackMult : 0;
  const spaCritBonus = hasMode('spa') ? Math.round(8 * slackMult) : 0;
  const swordPathAtk = state.daoPath === 'sword' ? 0.3 : 0;
  const swordPathCrit = state.daoPath === 'sword' ? 8 : 0;
  const bodyHpMult = state.daoPath === 'body' ? 1.6 : 1;
  const routeStoneBonus = state.exploreRoute === 'danger' ? 0.6 : 0;

  const equipSetBonus = getEquipSetBonus(state.equipped);
  const focusQiBonus = state.focusActive ? 0.25 : 0;
  const hasDest = (id: DestinyId) => (state.destinies ?? []).includes(id);
  const destQiBonus = hasDest('focus_master') ? 0.35 : 0;
  const destAtkBonus = hasDest('alchemy_god') ? 0.2 : 0;
  const destHpMult = hasDest('immortal_body') ? 1.45 : 1;

  // Dao Path Mastery (1..10) + 3/6/9 Milestones!
  const daoLv = state.daoPath ? state.daoPathLevels?.[state.daoPath] ?? 1 : 0;
  const daoMasteryPct = daoLv > 1 ? (daoLv - 1) * 0.06 : 0;
  const alchemyPillFury = state.daoPath === 'alchemy' && daoLv >= 3 && (state.pillFuryTimer ?? 0) > 0 ? 0.3 : 0;
  const alchemyPillStockAtk =
    state.daoPath === 'alchemy' && daoLv >= 6
      ? Math.min(0.6, Math.floor(((state.healPills ?? 0) + (state.breakPills ?? 0)) / 10) * 0.02)
      : 0;
  const slackingWealthAtk =
    state.daoPath === 'slacking' && daoLv >= 6
      ? Math.min(0.8, Math.floor((state.stones ?? 0) / 500) * 0.03)
      : 0;

  let benchPetAtkPct = 0;
  let benchPetQiPct = 0;
  let benchPetCrit = 0;
  if (state.daoPath === 'beast' && daoLv >= 6 && Array.isArray(state.ownedPets)) {
    state.ownedPets.forEach((pid) => {
      if (pid === state.activePet) return;
      const pDef = PETS.find((x) => x.id === pid);
      if (pDef) {
        benchPetAtkPct += pDef.atkPct * 0.4;
        benchPetQiPct += pDef.qiPct * 0.4;
        benchPetCrit += Math.round(pDef.critBonus * 0.4);
      }
    });
  }

  const robeEnhanceLv =
    (state.equipped.robe?.enhanceLevel ?? 0) +
    (state.equipped.crown?.enhanceLevel ?? 0) * 0.5 +
    (state.equipped.bracer?.enhanceLevel ?? 0) * 0.5 +
    (state.equipped.pants?.enhanceLevel ?? 0) * 0.5;
  const robeBonusHp = armorPowerSum * 1.45;
  const robeEnhanceHpMult = 1 + robeEnhanceLv * 0.08;
  const maxHp = Math.round(
    (realm.baseHp + robeBonusHp) * robeEnhanceHpMult * destHpMult * (1 + (gridBonus.hpPct + npcHpPct) / 100) * globalMult * bodyHpMult
  );
  const bodyHpToAtk = state.daoPath === 'body' && daoLv >= 6 ? Math.round(maxHp * 0.015) : 0;

  const qiPerSec = Number(
    (
      (realm.baseQiPerSec + state.arrayLevel * 3.8) *
      (1 +
        (equipQiPct +
          equipSetBonus.qiPct +
          (pet?.qiPct ?? 0) * petMult +
          benchPetQiPct +
          (petBranch?.qiPctBonus ?? 0) +
          (activeBond?.qiPct ?? 0) +
          npcQiPct +
          gridBonus.qiPct) /
          100 +
        sleepBonus +
        fishBonus +
        focusQiBonus +
        destQiBonus +
        daoMasteryPct) *
      globalMult
    ).toFixed(1)
  );
  const atk = Math.round(
    (realm.baseAtk + state.swordLevel * 6 + equipAtk + bodyHpToAtk) *
      (1 +
        (equipSetBonus.atkPct +
          (pet?.atkPct ?? 0) * petMult +
          benchPetAtkPct +
          (petBranch?.atkPctBonus ?? 0) +
          (activeBond?.atkPct ?? 0) +
          npcAtkPct +
          gridBonus.atkPct) /
          100 +
        spaAtkBonus +
        swordPathAtk +
        destAtkBonus +
        daoMasteryPct +
        alchemyPillFury +
        alchemyPillStockAtk +
        slackingWealthAtk) *
      globalMult
  );
  const critChance = Math.min(
    92,
    10 +
      equipCrit +
      equipSetBonus.critBonus +
      benchPetCrit +
      Math.round((pet?.critBonus ?? 0) * petMult) +
      (petBranch?.critBonus ?? 0) +
      (activeBond?.critBonus ?? 0) +
      npcCrit +
      gridBonus.critBonus +
      spaCritBonus +
      swordPathCrit
  );
  const petBreakBonus = (pet?.breakBonus ?? 0) * petMult + npcBreak + gridBonus.breakBonus + (hasMode('tea') ? 0.05 : 0);
  const stoneMult =
    1 +
    ((pet?.stonePct ?? 0) * petMult + npcStonePct) / 100 +
    (activeAffixes.has('greed') ? 0.28 : 0) +
    fishBonus +
    routeStoneBonus;
  const qiKillMult = activeAffixes.has('qi_siphon') ? 1.3 : 1;

  // Real Defense (Damage Reduction %) & Dodge Chance % across all 8 gear slots!
  const baseDef = 8 + state.realmId * 14;
  const robeDef = equipDef + Math.round(robeEnhanceLv * 20);
  const bodyDefMult = state.daoPath === 'body' ? 1.45 : 1;
  const destDefMult = hasDest('immortal_body') ? 1.25 : 1;
  const defense = Math.round((baseDef + robeDef) * bodyDefMult * destDefMult * (1 + gridBonus.hpPct / 100));
  const dmgReducePct = Math.min(68, Math.round((defense / (defense + 120 + state.realmId * 90)) * 100));

  const talismanDodge = state.equipped.talisman ? Math.round(state.equipped.talisman.critBonus * 0.35) : 0;
  const daoDodge = state.daoPath === 'sword' || state.daoPath === 'slacking' ? 6 : 0;
  const petDodge = pet ? 4 : 0;
  const dodgeChance = Math.min(50, 5 + equipDodge + equipSetBonus.dodgeBonus + talismanDodge + daoDodge + petDodge);

  const lifestealPct =
    (hasDest('blood_sword') ? 6 : 0) + (state.daoPath === 'body' && daoLv >= 9 ? 12 : 0);
  const thornsPct = state.daoPath === 'body' ? (daoLv >= 3 ? 65 : 35) : 0;

  return {
    realm,
    qiPerSec,
    atk,
    maxHp,
    defense,
    dmgReducePct,
    dodgeChance,
    lifestealPct,
    thornsPct,
    critChance,
    petBreakBonus,
    stoneMult,
    qiKillMult,
    towerMult,
    activeAffixes,
    gridBonus,
    activeBond,
    npcSummary,
    equipSetBonus,
  };
}

export function getUpgradeCost(type: 'array' | 'sword' | 'luck', level: number) {
  const base = type === 'luck' ? 65 : 38;
  return Math.round(base * Math.pow(1.56, level));
}

export const MAX_ENHANCE_LEVEL = 10;
export const MAX_SKILL_LEVEL = 10;
export const MAX_DAO_LEVEL = 10;

export function getDaoUpgradeCost(curLevel: number): number {
  return Math.round(90 * Math.pow(1.48, Math.max(0, curLevel - 1)));
}

export function getSkillUpgradeCost(tier: 1 | 2 | 3 | 4, curLevel: number): number {
  const base = tier === 4 ? 220 : tier === 3 ? 120 : tier === 2 ? 75 : 45;
  return Math.round(base * Math.pow(1.45, Math.max(0, curLevel - 1)));
}

export function getEnhanceCost(slot: EquipSlot, level: number) {
  if (slot === 'robe' || slot === 'crown' || slot === 'bracer' || slot === 'pants') {
    return {
      herbs: 2 + level * 2,
      ores: 0,
      stones: 45 + level * 35,
    };
  }
  return {
    herbs: 0,
    ores: 2 + level * 2,
    stones: 50 + level * 40,
  };
}

export function isGroundUnlocked(groundIndex: number, realmId: number, bossesDefeated: string[]): boolean {
  const g = SECRET_GROUNDS[groundIndex];
  if (!g) return false;
  if (groundIndex === 0) return true;
  const prev = SECRET_GROUNDS[groundIndex - 1];
  return bossesDefeated.includes(prev.id) && realmId >= g.minRealmId;
}

const initialGround = SECRET_GROUNDS[0];
const initialMonster = initialGround.monsters[0];

const INITIAL_STATE = {
  realmId: 0,
  qi: 0,
  playerHp: REALMS[0].baseHp,
  stones: 30,
  herbs: 6,
  ores: 2,
  breakPills: 1,
  healPills: 3,
  autoHeal: true,
  recoverTimer: 0,
  insightBonus: 0,
  totalKills: 0,
  forgeCount: 0,
  arrayLevel: 0,
  swordLevel: 0,
  luckLevel: 0,
  unlockedSkills: ['qinglian'] as SkillId[],
  skillLevels: {
    qinglian: 1,
    armor_break: 1,
    wanjian: 1,
    zhuxian_sword: 1,
    palm_thunder: 1,
    thunder: 1,
    thunder_prison: 1,
    chaos_tribulation: 1,
    rejuvenate: 1,
    spirit_surge: 1,
    taiji_array: 1,
    hongmeng_edict: 1,
  } as Record<SkillId, number>,
  skillCooldowns: {
    qinglian: 0,
    armor_break: 0,
    wanjian: 0,
    zhuxian_sword: 0,
    palm_thunder: 0,
    thunder: 0,
    thunder_prison: 0,
    chaos_tribulation: 0,
    rejuvenate: 0,
    spirit_surge: 0,
    taiji_array: 0,
    hongmeng_edict: 0,
  } as Record<SkillId, number>,
  skillLoadouts: [['qinglian'], ['qinglian']] as [SkillId[], SkillId[]],
  activeLoadoutIndex: 0 as 0 | 1,
  enemyDebuffs: { armorBreakTimer: 0, shockTimer: 0 },
  taijiBuffTimer: 0,
  autoCastSkills: true,
  activeCraft: 'fishing' as CraftType,
  craftProgress: 0,
  craftLevels: { fishing: 1, herbalism: 1, mining: 1 } as Record<CraftType, number>,
  slackingMode: 'sleep' as SlackingMode,
  cloneSlackingMode: null as SlackingMode | null,
  daoPath: null as DaoPathId | null,
  daoPathLevels: { sword: 1, alchemy: 1, beast: 1, body: 1, slacking: 1 } as Record<DaoPathId, number>,
  pillFuryTimer: 0,
  daoCastCounter: 0,
  fishCodex: [] as string[],
  sweeperPoints: 0,
  petQuip: null as string | null,
  ownedPets: [] as PetId[],
  activePet: null as PetId | null,
  petStates: makeDefaultPetStates(),
  npcs: makeDefaultNpcs(),
  towerFloor: 0,
  isTowerFight: false,
  unlockedAchievements: [] as string[],
  recentAchievement: null as { id: string; title: string; rewardText: string } | null,
  pendingEncounter: null as EncounterEvent | null,
  encounterTick: 0,
  equipped: {
    crown: null,
    sword: null,
    necklace: null,
    talisman: null,
    robe: null,
    bracer: null,
    pants: null,
    ring: null,
  } as Record<EquipSlot, ArtifactItem | null>,
  inventory: [] as ArtifactItem[],
  recentDrop: null as ArtifactItem | null,
  groundId: initialGround.id,
  monsterIndex: 0,
  monsterHp: initialMonster.maxHp,
  monsterMaxHp: initialMonster.maxHp,
  monsterAtk: initialMonster.atk,
  monsterName: initialMonster.name,
  monsterKind: initialMonster.kind,
  isBossFight: false,
  bossTimer: 0,
  isTreasureGoblin: false,
  goblinTimer: 0,
  bossesDefeated: [] as string[],
  lastHitCrit: false,
  lastHitDamage: 0,
  attackTick: 0,
  enemyAttackCount: 0,
  battleEvent: null as BattleEvent | null,
  enemyAttackEvent: null as EnemyAttackEvent | null,
  healEvent: null as HealEvent | null,
  swordIntent: 0,
  burstTimer: 0,
  gameSpeed: 1 as GameSpeed,
  exploreRoute: 'safe' as ExploreRoute,
  caveGrid: [null, 'herb_field', null, null, 'spirit_array', null, null, null, null] as (BuildingId | null)[],
  storyChainStage: 0,
  reincarnations: 0,
  unlockedEndings: [] as string[],
  muted: false,
  bgmVolume: 0.35,
  sfxVolume: 0.7,
  barOpacity: 0.95,
  barAnchor: 'bottom' as BarAnchor,
  barScale: 1 as BarScale,
  barDisplayIndex: 0,
  barClickThrough: false,
  daoName: '青云散人',
  cultivatorGender: 'male' as 'male' | 'female',
  locale: detectDefaultLocale(),
  onboardingStep: 0,
  fullUnlocked: false,
  showUnlockModal: false,
  focusActive: false,
  focusDurationMin: 25,
  focusEndsAt: null as number | null,
  focusCompletedCount: 0,
  focusReport: null as {
    minutes: number;
    qiGain: number;
    stoneGain: number;
    pillGain: number;
    totalCount: number;
  } | null,
  destinies: [] as DestinyId[],
  pendingDestinyChoices: [] as DestinyId[],
  merchantOffer: null as MerchantOffer | null,
  lastPetPokeAt: 0,
  autoMeltFilter: 'off' as 'off' | 'common' | 'spirit',
  maxSingleHit: 0,
  totalPlaySeconds: 0,
  logs: [makeLog('道友初入仙途，端坐青云山下吐纳灵气。', 'normal')],
  lastSavedAt: Date.now(),
  autoNextStage: false,
  offlineReport: null,
  defeatReport: null,
  stageClearReport: null,
};

function evaluateAchievements(s: GameState): Partial<GameState> | null {
  const hasImmortal =
    s.inventory.some((i) => i.rarity === 'immortal') ||
    Object.values(s.equipped).some((i) => i?.rarity === 'immortal');

  const checks: Record<string, boolean> = {
    first_kill: s.totalKills >= 1,
    kill_50: s.totalKills >= 50,
    kill_300: s.totalKills >= 300,
    realm_zhuji: s.realmId >= 3,
    realm_jindan: s.realmId >= 5,
    first_immortal: hasImmortal,
    first_boss: s.bossesDefeated.length >= 1,
    tower_5: s.towerFloor >= 5,
    tower_15: s.towerFloor >= 15,
    first_pet: s.ownedPets.length >= 1,
    fish_5: (s.fishCodex?.length ?? 0) >= 5,
    sweeper_master: (s.sweeperPoints ?? 0) >= 100,
    focus_1: (s.focusCompletedCount ?? 0) >= 1,
    enhance_5: Object.values(s.equipped).some((i) => (i?.enhanceLevel ?? 0) >= 5),
    skill_lv5: Object.values(s.skillLevels ?? {}).some((lv) => lv >= 5),
  };

  let addedStones = 0;
  let addedPills = 0;
  const newlyUnlocked: string[] = [];
  let latestPopup: GameState['recentAchievement'] = null;
  let extraLogs: BattleLog[] = [];

  ACHIEVEMENTS.forEach((ach) => {
    if (!s.unlockedAchievements.includes(ach.id) && checks[ach.id]) {
      newlyUnlocked.push(ach.id);
      steamBridge.unlockAchievement(ach.id);
      addedStones += ach.rewardStones;
      addedPills += ach.rewardPills ?? 0;
      const rewardText = `灵石+${ach.rewardStones}${ach.rewardPills ? ` 破境丹×${ach.rewardPills}` : ''}`;
      latestPopup = { id: ach.id, title: ach.title, rewardText };
      extraLogs.unshift(makeLog(`解锁仙途成就【${ach.title}】！获${rewardText}`, 'epic'));
    }
  });

  if (newlyUnlocked.length === 0) return null;
  soundEngine.playEpicLoot();
  return {
    unlockedAchievements: [...s.unlockedAchievements, ...newlyUnlocked],
    stones: s.stones + addedStones,
    breakPills: s.breakPills + addedPills,
    recentAchievement: latestPopup,
    logs: [...extraLogs, ...s.logs].slice(0, 40),
  };
}

function applyDamageToCurrentTarget(
  s: GameState,
  baseDmg: number,
  baseCrit: boolean,
  skillId?: SkillId,
  isManual = false,
  comboTitle?: string,
  forceLightning = false
): Partial<GameState> {
  const { realm, atk, maxHp, stoneMult, qiKillMult, activeAffixes, npcSummary } = computeStats(s);
  const effectiveLuck = s.luckLevel + npcSummary.qianLuckBonus;
  const hasDest = (id: DestinyId) => (s.destinies ?? []).includes(id);
  const daoLv = s.daoPath ? s.daoPathLevels?.[s.daoPath] ?? 1 : 0;
  const activeLoadout = s.skillLoadouts?.[s.activeLoadoutIndex ?? 0] ?? ['qinglian'];
  const activeCombos = getActiveSkillCombos(activeLoadout);
  const hasCombo = (cid: string) => activeCombos.some((c) => c.id === cid);
  const inBurst = s.burstTimer > 0;
  const isCrit = inBurst ? true : baseCrit;

  let dmg = Math.round(baseDmg * (inBurst ? 1.45 : 1));
  if (!skillId && s.daoPath === 'sword' && daoLv >= 3) {
    dmg = Math.round(dmg * 1.25);
  }
  if (s.daoPath === 'beast' && s.activePet && daoLv >= 3) {
    dmg = Math.round(dmg * 1.2);
    if (daoLv >= 9 && Math.random() < 0.2) {
      dmg = Math.round(dmg * 2.2);
    }
  }
  if ((s.enemyDebuffs?.armorBreakTimer ?? 0) > 0) {
    dmg = Math.round(dmg * 1.35);
  }
  if ((s.taijiBuffTimer ?? 0) > 0) {
    dmg = Math.round(dmg * 1.35);
  }
  if ((s.isBossFight || s.isTowerFight) && activeAffixes.has('boss_slayer')) {
    dmg = Math.round(dmg * 1.35);
  }
  if ((s.isBossFight || s.isTowerFight) && hasDest('boss_bane')) {
    dmg = Math.round(dmg * 1.45);
  }

  let lightningProc = forceLightning;
  if (
    (activeAffixes.has('lightning_proc') && Math.random() < 0.22) ||
    (isCrit && hasDest('crit_thunder'))
  ) {
    lightningProc = true;
    dmg = Math.round(dmg * (hasDest('crit_thunder') && isCrit ? 1.55 : 1.65));
  }

  let isDouble = false;
  if (
    !isManual &&
    ((activeAffixes.has('double_strike') && Math.random() < 0.25) ||
      (hasDest('triple_sword') && Math.random() < 0.35))
  ) {
    isDouble = true;
    dmg = Math.round(dmg * 1.72);
  }

  const intentGain = Math.round((isManual ? 9 : 8) * (hasDest('focus_master') ? 1.5 : 1));
  const nextSwordIntent = inBurst ? s.swordIntent : Math.min(100, s.swordIntent + intentGain);

  let nextQi = s.qi;
  let nextStones = s.stones;
  let nextHerbs = s.herbs;
  let nextPills = s.breakPills;
  let nextInventory = s.inventory;
  let nextRecentDrop = s.recentDrop;
  let nextLogs = s.logs;
  let nextKills = s.totalKills;
  let nextMonsterHp = Math.max(0, s.monsterHp - dmg);
  let nextMonsterMaxHp = s.monsterMaxHp;
  let nextMonsterAtk = s.monsterAtk;
  let nextMonsterIndex = s.monsterIndex;
  let nextMonsterName = s.monsterName;
  let nextMonsterKind = s.monsterKind;
  let nextIsBoss = s.isBossFight;
  let nextIsTower = s.isTowerFight;
  let nextTowerFloor = s.towerFloor;
  let nextBossTimer = s.bossTimer;
  let nextIsGoblin = s.isTreasureGoblin;
  let nextGoblinTimer = s.goblinTimer;
  let nextBossesDefeated = s.bossesDefeated;
  let nextGroundId = s.groundId;
  let nextStageClearReport = s.stageClearReport;
  let nextPendingDestinies = s.pendingDestinyChoices ?? [];
  let nextMerchant = s.merchantOffer;

  let killed = false;
  let lootRarity: ArtifactItem['rarity'] | undefined;
  let lootName: string | undefined;

  soundEngine.playSwordHit(isCrit || lightningProc);

  if (nextMonsterHp <= 0) {
    killed = true;
    nextKills += 1;

    if (s.isTowerFight) {
      const clearedFloor = s.towerFloor + 1;
      const target = getTowerMonster(clearedFloor);
      const stoneGain = Math.max(1, Math.round(target.stoneReward * 0.45 * stoneMult));
      const qiGain = Math.max(1, Math.round(target.qiReward * 0.18 * qiKillMult));
      nextTowerFloor = clearedFloor;
      nextStones += stoneGain;
      nextQi = Math.min(realm.qiRequired, nextQi + qiGain);
      if (clearedFloor % 3 === 0 && nextPendingDestinies.length === 0) {
        const rolled = rollDestinyChoices(s.destinies ?? []);
        if (rolled.length > 0) nextPendingDestinies = rolled;
      }

      if (clearedFloor % 5 === 0) {
        nextPills += 1;
        const drop = generateArtifact(s.realmId + 1, effectiveLuck + 3, 'mystic');
        nextInventory = [drop, ...s.inventory].slice(0, 36);
        nextRecentDrop = drop;
        lootRarity = drop.rarity;
        lootName = drop.name;
        soundEngine.playEpicLoot();
        nextLogs = [
          makeLog(
            `通关锁妖塔第 ${clearedFloor} 层！全属性永久+3%，获破境丹×1、${RARITY_META[drop.rarity].label}【${drop.name}】！`,
            'breakthrough'
          ),
          ...nextLogs,
        ].slice(0, 40);
      } else {
        nextLogs = [
          makeLog(`破除锁妖塔第 ${clearedFloor} 层！全属性永久+3%，灵石+${stoneGain}。`, 'loot'),
          ...nextLogs,
        ].slice(0, 40);
      }

      const nextF = getTowerMonster(clearedFloor + 1);
      nextMonsterName = nextF.name;
      nextMonsterKind = nextF.kind;
      nextMonsterHp = nextF.maxHp;
      nextMonsterMaxHp = nextF.maxHp;
      nextMonsterAtk = nextF.atk;
      nextBossTimer = 25;
    } else {
      const ground = SECRET_GROUNDS.find((g) => g.id === s.groundId) ?? SECRET_GROUNDS[0];
      const target: MonsterDef = s.isBossFight
        ? ground.boss
        : ground.monsters[s.monsterIndex] ?? ground.monsters[0];

      const stoneGain = Math.max(1, Math.round(target.stoneReward * 0.45 * stoneMult));
      const qiGain = Math.max(1, Math.round(target.qiReward * 0.18 * qiKillMult));
      nextStones += stoneGain;
      nextQi = Math.min(realm.qiRequired, nextQi + qiGain);

      if (s.isBossFight) {
        nextPills += 1;
        const firstClear = !nextBossesDefeated.includes(ground.id);
        if (firstClear) {
          nextBossesDefeated = [...nextBossesDefeated, ground.id];
        }
        const drop = generateArtifact(s.realmId + 1, effectiveLuck + 3, 'mystic');
        nextInventory = [drop, ...s.inventory].slice(0, 36);
        nextRecentDrop = drop;
        lootRarity = drop.rarity;
        lootName = drop.name;
        soundEngine.playEpicLoot();
        const meta = RARITY_META[drop.rarity];

        const curIdx = SECRET_GROUNDS.findIndex((g) => g.id === ground.id);
        const nextGround = curIdx >= 0 && curIdx + 1 < SECRET_GROUNDS.length ? SECRET_GROUNDS[curIdx + 1] : null;
        const canEnterNext = Boolean(nextGround && s.realmId >= nextGround.minRealmId);

        nextIsBoss = false;
        nextBossTimer = 0;

        if (s.autoNextStage && nextGround && canEnterNext) {
          nextGroundId = nextGround.id;
          const nextFirstM = nextGround.monsters[0];
          nextMonsterIndex = 0;
          nextMonsterName = nextFirstM.name;
          nextMonsterKind = nextFirstM.kind;
          nextMonsterHp = nextFirstM.maxHp;
          nextMonsterMaxHp = nextFirstM.maxHp;
          nextMonsterAtk = nextFirstM.atk;
          nextLogs = [
            makeLog(
              `✦ 通关【${ground.name}】！获破境丹×1、${meta.label}【${drop.name}】，自动踏入下一关【${nextGround.name}】！`,
              'breakthrough'
            ),
            ...nextLogs,
          ].slice(0, 40);
        } else {
          const firstM = ground.monsters[0];
          nextMonsterIndex = 0;
          nextMonsterName = firstM.name;
          nextMonsterKind = firstM.kind;
          nextMonsterHp = firstM.maxHp;
          nextMonsterMaxHp = firstM.maxHp;
          nextMonsterAtk = firstM.atk;
          nextStageClearReport = {
            groundId: ground.id,
            groundName: ground.name,
            bossName: target.name,
            firstClear,
            stoneGain,
            dropName: `${meta.label}·${drop.name}`,
            nextGroundId: nextGround ? nextGround.id : null,
            nextGroundName: nextGround ? nextGround.name : null,
            nextNeedsRealm: nextGround && !canEnterNext ? REALMS[nextGround.minRealmId].name : null,
          };
          nextLogs = [
            makeLog(
              `✦ 通关【${ground.name}】，斩杀镇守妖王【${target.name}】！获灵石+${stoneGain}、破境丹×1、${meta.label}【${drop.name}】！`,
              'breakthrough'
            ),
            ...nextLogs,
          ].slice(0, 40);
        }
      } else if (s.isTreasureGoblin) {
        // Golden Treasure Goblin defeated — huge stone shower + guaranteed Mystic/Immortal artifact!
        const goblinStones = Math.max(45, Math.round(stoneGain * 6));
        nextStones += goblinStones;
        const drop = generateArtifact(s.realmId + 1, effectiveLuck + 4, 'mystic');
        nextInventory = [drop, ...s.inventory].slice(0, 36);
        nextRecentDrop = drop;
        lootRarity = drop.rarity;
        lootName = drop.name;
        soundEngine.playThunder(true);
        const meta = RARITY_META[drop.rarity];
        nextLogs = [
          makeLog(
            `💰 击爆【聚宝灵鼠】！金雨倾盆获灵石 +${goblinStones}，爆出${meta.label}重宝【${drop.name}】！`,
            'breakthrough'
          ),
          ...nextLogs,
        ].slice(0, 40);

        nextIsGoblin = false;
        nextGoblinTimer = 0;
        nextMonsterIndex = (s.monsterIndex + 1) % ground.monsters.length;
        const nextM = ground.monsters[nextMonsterIndex];
        nextMonsterName = nextM.name;
        nextMonsterKind = nextM.kind;
        nextMonsterHp = nextM.maxHp;
        nextMonsterMaxHp = nextM.maxHp;
        nextMonsterAtk = nextM.atk;
      } else {
        let extraText = '';
        if (skillId === 'thunder_prison' || skillId === 'chaos_tribulation') {
          const mult = skillId === 'chaos_tribulation' ? 1.0 : 0.6;
          const farmStones = Math.max(2, Math.round(stoneGain * mult));
          const farmQi = Math.max(4, Math.round(qiGain * mult));
          nextStones += farmStones;
          nextQi = Math.min(realm.qiRequired, nextQi + farmQi);
          extraText +=
            skillId === 'chaos_tribulation'
              ? `（混沌雷劫翻倍 +${farmStones}石/+${farmQi}修为）`
              : `（雷狱刷本 +${farmStones}石/+${farmQi}修为）`;
        }
        if (hasDest('golden_rain') && Math.random() < 0.25) {
          const bonusRain = stoneGain * 2;
          nextStones += bonusRain;
          extraText += `（天降横财 +${bonusRain}灵石！）`;
        }
        if (Math.random() < target.herbChance) {
          nextHerbs += 1;
          extraText += '，采得灵草×1';
        }
        const effectiveDropChance = Math.min(
          0.95,
          target.dropChance * (hasDest('treasure_hunter') ? 1.35 : 1) * (hasCombo('thunder_farm') ? 1.3 : 1)
        );
        if (Math.random() < effectiveDropChance) {
          const drop = generateArtifact(s.realmId, effectiveLuck);
          const filter = s.autoMeltFilter ?? 'off';
          const shouldAutoMelt =
            (filter === 'common' && drop.rarity === 'common') ||
            (filter === 'spirit' && (drop.rarity === 'common' || drop.rarity === 'spirit'));
          const meta = RARITY_META[drop.rarity];
          if (shouldAutoMelt) {
            const sellVal = meta.sellPrice + Math.round(drop.power * 0.05);
            nextStones += sellVal;
            nextLogs = [
              makeLog(`自动熔炼${meta.label}【${drop.name}】，化灵石 +${sellVal}。`, 'normal'),
              ...nextLogs,
            ].slice(0, 40);
          } else {
            nextInventory = [drop, ...s.inventory].slice(0, 36);
            nextRecentDrop = drop;
            lootRarity = drop.rarity;
            lootName = drop.name;
            if (drop.rarity === 'immortal' || drop.rarity === 'mystic') {
              soundEngine.playEpicLoot();
            }
            const tone = drop.rarity === 'immortal' || drop.rarity === 'mystic' ? 'epic' : 'loot';
            nextLogs = [
              makeLog(`斩杀【${target.name}】，爆出${meta.label}法宝【${drop.name}】！`, tone),
              ...nextLogs,
            ].slice(0, 40);
          }
        } else if (nextKills % 3 === 0) {
          nextLogs = [
            makeLog(`御剑斩杀【${target.name}】，获灵石+${stoneGain}、修为+${qiGain}${extraText}`, 'normal'),
            ...nextLogs,
          ].slice(0, 40);
        }

        // Chance to spawn Golden Treasure Goblin or Wandering Merchant!
        const goblinChance = hasDest('treasure_hunter') ? 0.2 : 0.1;
        if (Math.random() < goblinChance) {
          nextIsGoblin = true;
          nextGoblinTimer = 12;
          const goblinHp = Math.max(120, Math.round(atk * 14));
          nextMonsterName = '聚宝灵鼠·黄金宝箱怪';
          nextMonsterKind = 'imp';
          nextMonsterHp = goblinHp;
          nextMonsterMaxHp = goblinHp;
          nextMonsterAtk = 0;
          soundEngine.playEpicLoot();
          nextLogs = [
            makeLog('💰 秘境金光一闪！【聚宝灵鼠】现身（12 秒后逃遁，狂点斩击必爆极品重宝）！', 'epic'),
            ...nextLogs,
          ].slice(0, 40);
        } else {
          nextIsGoblin = false;
          nextGoblinTimer = 0;
          nextMonsterIndex = (s.monsterIndex + 1) % ground.monsters.length;
          const nextM = ground.monsters[nextMonsterIndex];
          nextMonsterName = nextM.name;
          nextMonsterKind = nextM.kind;
          nextMonsterHp = nextM.maxHp;
          nextMonsterMaxHp = nextM.maxHp;
          nextMonsterAtk = nextM.atk;
        }

        const merchChance = s.daoPath === 'slacking' && daoLv >= 3 ? 0.13 : 0.065;
        if (!nextMerchant && Math.random() < merchChance) {
          nextMerchant = createMerchantOffer(s.realmId, effectiveLuck);
          nextLogs = [
            makeLog('🏮 铃声清脆！【云游黑市仙商】路过洞府（停留 90 秒，特惠出售极品法宝与丹药）！', 'epic'),
            ...nextLogs,
          ].slice(0, 40);
        }
      }
    }
  }

  // Su Linger 100-affinity passive + Blood Sword destiny lifesteal
  const suHeal =
    killed && npcSummary.suCombatHealPct > 0 && s.playerHp > 0 && s.playerHp < maxHp
      ? Math.max(1, Math.round(maxHp * npcSummary.suCombatHealPct))
      : 0;
  const leechHeal =
    hasDest('blood_sword') && s.playerHp > 0 && s.playerHp < maxHp
      ? Math.max(1, Math.round(dmg * 0.06))
      : 0;
  const bodyBerserkHeal =
    s.daoPath === 'body' && daoLv >= 9 && s.playerHp > 0 && s.playerHp / maxHp < 0.6
      ? Math.max(1, Math.round(dmg * 0.12))
      : 0;
  const totalCombatHeal = suHeal + leechHeal + bodyBerserkHeal;

  return {
    qi: Number(nextQi.toFixed(1)),
    ...(totalCombatHeal > 0
      ? {
          playerHp: Math.min(maxHp, s.playerHp + totalCombatHeal),
          healEvent: { seq: (s.healEvent?.seq ?? 0) + 1, amount: totalCombatHeal },
        }
      : {}),
    stones: nextStones,
    herbs: nextHerbs,
    breakPills: nextPills,
    inventory: nextInventory,
    recentDrop: nextRecentDrop,
    logs: nextLogs,
    totalKills: nextKills,
    monsterHp: nextMonsterHp,
    monsterMaxHp: nextMonsterMaxHp,
    monsterAtk: nextMonsterAtk,
    monsterIndex: nextMonsterIndex,
    monsterName: nextMonsterName,
    monsterKind: nextMonsterKind,
    isBossFight: nextIsBoss,
    isTowerFight: nextIsTower,
    towerFloor: nextTowerFloor,
    bossTimer: nextBossTimer,
    isTreasureGoblin: nextIsGoblin,
    goblinTimer: nextGoblinTimer,
    bossesDefeated: nextBossesDefeated,
    groundId: nextGroundId,
    stageClearReport: nextStageClearReport,
    pendingDestinyChoices: nextPendingDestinies,
    merchantOffer: nextMerchant,
    ...(killed ? { enemyDebuffs: { armorBreakTimer: 0, shockTimer: 0 } } : {}),
    lastHitCrit: isCrit,
    lastHitDamage: dmg,
    maxSingleHit: Math.max(s.maxSingleHit ?? 0, dmg),
    swordIntent: nextSwordIntent,
    battleEvent: {
      seq: (s.battleEvent?.seq ?? 0) + 1,
      damage: dmg,
      isCrit,
      killed,
      skillId,
      comboTitle,
      isManual,
      isDouble,
      lightningProc,
      lootRarity,
      lootName,
    },
  };
}

export const useGameStore = create<GameState>()(
  persist(
    (set, get) => ({
      ...INITIAL_STATE,

      tick: () => {
        const s = get();
        const { realm, qiPerSec, atk, critChance } = computeStats(s);
        const dt = 0.5;

        let nextQi = Math.min(realm.qiRequired, s.qi + qiPerSec * dt);
        let nextStones = s.stones;
        let nextHerbs = s.herbs;
        let nextOres = s.ores;
        let nextInventory = s.inventory;
        let nextRecentDrop = s.recentDrop;
        let nextLogs = s.logs;

        // 1. Reduce skill cooldowns (喝茶悟道 + 洞府藏经阁/悟道台共鸣加快)
        const { gridBonus } = computeStats(s);
        const hasTea = s.slackingMode === 'tea' || s.cloneSlackingMode === 'tea';
        const cdStep = dt * (hasTea ? 1.4 : 1) * gridBonus.cdMult;
        const nextCooldowns = { ...INITIAL_STATE.skillCooldowns };
        SKILLS.forEach((sk) => {
          nextCooldowns[sk.id] = Math.max(0, Number(((s.skillCooldowns[sk.id] ?? 0) - cdStep).toFixed(1)));
        });

        // 2. Side Craft + Slacking Life Mode triggers every 5s
        let nextCraftProgress = s.craftProgress + 10;
        const nextCraftLevels = { ...s.craftLevels };
        let nextFishCodex = s.fishCodex ?? [];
        let nextSweeper = s.sweeperPoints ?? 0;
        const slackMult = s.daoPath === 'slacking' ? 1.55 : 1;
        const activeModes: SlackingMode[] = [s.slackingMode];
        if (s.realmId >= 7 && s.cloneSlackingMode) activeModes.push(s.cloneSlackingMode);

        if (nextCraftProgress >= 100) {
          nextCraftProgress = 0;
          if (gridBonus.extraHerbTick > 0) {
            nextHerbs += gridBonus.extraHerbTick;
          }
          const lv = s.craftLevels[s.activeCraft] ?? 1;
          if (s.activeCraft === 'fishing') {
            nextStones += Math.max(2, Math.round((4 + s.realmId * 3) * (1 + lv * 0.08)));
          } else if (s.activeCraft === 'herbalism') {
            nextHerbs += 1 + (Math.random() < 0.2 ? 1 : 0);
          } else if (s.activeCraft === 'mining') {
            nextOres += 1 + (Math.random() < 0.25 ? 1 : 0);
            nextStones += 2 + s.realmId * 2;
          }
          if (Math.random() < 0.15) {
            nextCraftLevels[s.activeCraft] = lv + 1;
          }

          // Apply Slacking Life Mode special procs!
          activeModes.forEach((mode) => {
            if (mode === 'sleep' && Math.random() < 0.22 * slackMult) {
              const dreamQi = Math.round(qiPerSec * 12 * slackMult);
              nextQi = Math.min(realm.qiRequired, nextQi + dreamQi);
              nextLogs = [makeLog(`💤【梦境悟道】睡梦中得见古仙演化剑意，修为 +${dreamQi}！`, 'loot'), ...nextLogs].slice(0, 40);
            } else if (mode === 'fishing') {
              const roll = Math.random();
              const pool =
                roll < 0.06 * slackMult
                  ? FISH_CODEX.filter((f) => f.rarity === 'immortal')
                  : roll < 0.24 * slackMult
                    ? FISH_CODEX.filter((f) => f.rarity === 'mystic')
                    : roll < 0.6
                      ? FISH_CODEX.filter((f) => f.rarity === 'spirit')
                      : FISH_CODEX.filter((f) => f.rarity === 'common');
              const caught = pool[Math.floor(Math.random() * pool.length)] ?? FISH_CODEX[0];
              nextStones += Math.max(2, Math.round(caught.stoneValue * 0.45 * slackMult));
              if (!nextFishCodex.includes(caught.id)) {
                nextFishCodex = [...nextFishCodex, caught.id];
                soundEngine.playEpicLoot();
                nextLogs = [
                  makeLog(`🎣【灵溪垂钓】首次钓起【${caught.name}】，点亮垂钓图鉴（全灵石/修为+3%）！`, 'epic'),
                  ...nextLogs,
                ].slice(0, 40);
              } else if (caught.rarity === 'immortal' || caught.rarity === 'mystic') {
                nextLogs = [
                  makeLog(`🎣【灵溪垂钓】钓获奇珍【${caught.name}】，售得灵石 +${Math.round(caught.stoneValue * slackMult)}！`, 'loot'),
                  ...nextLogs,
                ].slice(0, 40);
              }
            } else if (mode === 'sweep') {
              const prev = nextSweeper;
              nextSweeper = Math.min(100, nextSweeper + Math.round(6 * slackMult));
              nextOres += 1;
              if (prev < 100 && nextSweeper >= 100) {
                soundEngine.playThunder(true);
                nextLogs = [
                  makeLog(`🧹【扫地老仙传承觉醒】经年扫地悟透大道，攻击与吐纳永久 +20%！`, 'breakthrough'),
                  ...nextLogs,
                ].slice(0, 40);
              }
            }
          });
        }

        // 3. Random Encounter + Story Chain check
        let nextEncounter = s.pendingEncounter;
        const hasDaydream = activeModes.includes('daydream');
        const routeMystery = s.exploreRoute === 'mystery' ? 1.5 : 1;
        const encStep = (hasDaydream ? 2.2 : 1) * (s.daoPath === 'slacking' ? 1.35 : 1) * routeMystery;
        let nextEncounterTick = s.encounterTick + encStep;
        if (!nextEncounter && nextEncounterTick >= 72) {
          nextEncounterTick = 0;
          if ((s.storyChainStage ?? 0) < 3 && Math.random() < 0.42) {
            nextEncounter = STORY_CHAIN_EVENTS[s.storyChainStage ?? 0];
          } else {
            nextEncounter = ENCOUNTERS[Math.floor(Math.random() * ENCOUNTERS.length)];
          }
        }

        // 3b. Pet Personality Quip & Autonomous Activity every ~18s (36 ticks)
        let nextPetQuip = s.petQuip;
        let nextPetStates = s.petStates;
        if (s.activePet && (s.attackTick + 1) % 36 === 0) {
          const quips = PET_QUIPS[s.activePet];
          nextPetQuip = quips[Math.floor(Math.random() * quips.length)];
          const petDef = PETS.find((p) => p.id === s.activePet);
          if (petDef && s.petStates?.[s.activePet]) {
            const act = petDef.activities[Math.floor(Math.random() * petDef.activities.length)];
            nextPetStates = {
              ...s.petStates,
              [s.activePet]: { ...s.petStates[s.activePet], activity: act },
            };
          }
        }

        // 4. Boss / Tower / Golden Goblin countdown & Merchant expiration check
        let nextBossTimer = s.bossTimer;
        let nextGoblinTimer = s.goblinTimer ?? 0;
        let bossTimedOutPatch: Partial<GameState> = {};
        if (s.isBossFight || s.isTowerFight) {
          nextBossTimer = Math.max(0, Number((s.bossTimer - dt).toFixed(1)));
          if (nextBossTimer <= 0) {
            const ground = SECRET_GROUNDS.find((g) => g.id === s.groundId) ?? SECRET_GROUNDS[0];
            const firstM = ground.monsters[0];
            bossTimedOutPatch = {
              isBossFight: false,
              isTowerFight: false,
              bossTimer: 0,
              monsterIndex: 0,
              monsterName: firstM.name,
              monsterKind: firstM.kind,
              monsterHp: firstM.maxHp,
              monsterMaxHp: firstM.maxHp,
              logs: [
                makeLog(s.isTowerFight ? `锁妖塔闯关超时，已退回秘境蓄力！` : `挑战妖王超时，暂且退回外围蓄力！`, 'warn'),
                ...nextLogs,
              ].slice(0, 40),
            };
          }
        } else if (s.isTreasureGoblin) {
          nextGoblinTimer = Math.max(0, Number(((s.goblinTimer ?? 0) - dt).toFixed(1)));
          if (nextGoblinTimer <= 0) {
            const ground = SECRET_GROUNDS.find((g) => g.id === s.groundId) ?? SECRET_GROUNDS[0];
            const nextM = ground.monsters[s.monsterIndex % ground.monsters.length] ?? ground.monsters[0];
            bossTimedOutPatch = {
              isTreasureGoblin: false,
              goblinTimer: 0,
              monsterName: nextM.name,
              monsterKind: nextM.kind,
              monsterHp: nextM.maxHp,
              monsterMaxHp: nextM.maxHp,
              monsterAtk: nextM.atk,
              logs: [makeLog('💨 【聚宝灵鼠】化作一道金烟钻入地底逃遁了！', 'warn'), ...nextLogs].slice(0, 40),
            };
          }
        }

        const nextMerchant =
          s.merchantOffer && Date.now() > s.merchantOffer.expiresAt ? null : s.merchantOffer;

        const nextBurstTimer = Math.max(0, Number((s.burstTimer - dt).toFixed(1)));
        const nextTaijiTimer = Math.max(0, Number(((s.taijiBuffTimer ?? 0) - dt).toFixed(1)));
        const nextPillFuryTimer = Math.max(0, Number(((s.pillFuryTimer ?? 0) - dt).toFixed(1)));
        const nextEnemyDebuffs = {
          armorBreakTimer: Math.max(0, Number(((s.enemyDebuffs?.armorBreakTimer ?? 0) - dt).toFixed(1))),
          shockTimer: Math.max(0, Number(((s.enemyDebuffs?.shockTimer ?? 0) - dt).toFixed(1))),
        };
        const { maxHp } = computeStats(s);
        let nextRecover = Math.max(0, Number((s.recoverTimer - dt).toFixed(1)));
        let nextPlayerHp = Math.min(maxHp, s.playerHp);

        // Recovering from serious injury (no free passive combat regen — must use Spa, Alchemy Dao, or Heal Pills!)
        const hasSpa = activeModes.includes('spa');
        if (s.recoverTimer > 0 && nextRecover <= 0) {
          nextPlayerHp = Math.round(maxHp * 0.55);
          nextLogs = [makeLog('重伤调息完毕，勉强稳住气血重返战局。', 'loot'), ...nextLogs].slice(0, 40);
        } else if (nextRecover <= 0) {
          const regenPct = (hasSpa ? 0.03 : 0) + (s.daoPath === 'alchemy' ? 0.012 : 0);
          if (regenPct > 0) {
            nextPlayerHp = Math.min(maxHp, Math.round(nextPlayerHp + maxHp * regenPct));
          }
        }

        set({
          qi: Number(nextQi.toFixed(1)),
          playerHp: nextPlayerHp,
          recoverTimer: nextRecover,
          stones: nextStones,
          herbs: nextHerbs,
          ores: nextOres,
          inventory: nextInventory,
          recentDrop: nextRecentDrop,
          logs: nextLogs,
          skillCooldowns: nextCooldowns,
          craftProgress: nextCraftProgress,
          craftLevels: nextCraftLevels,
          fishCodex: nextFishCodex,
          sweeperPoints: nextSweeper,
          petQuip: nextPetQuip,
          petStates: nextPetStates,
          pendingEncounter: nextEncounter,
          encounterTick: nextEncounterTick,
          bossTimer: nextBossTimer,
          goblinTimer: nextGoblinTimer,
          merchantOffer: nextMerchant,
          burstTimer: nextBurstTimer,
          taijiBuffTimer: nextTaijiTimer,
          pillFuryTimer: nextPillFuryTimer,
          enemyDebuffs: nextEnemyDebuffs,
          attackTick: s.attackTick + 1,
          totalPlaySeconds: Number(((s.totalPlaySeconds ?? 0) + dt).toFixed(1)),
          lastSavedAt: Date.now(),
          ...bossTimedOutPatch,
        });

        // 5. Player combat (only if not recovering from injury)
        const updated = get();
        if (updated.recoverTimer <= 0) {
          const shouldAutoStrike = updated.burstTimer > 0 || updated.attackTick % 2 === 0;
          const equippedBar = updated.skillLoadouts?.[updated.activeLoadoutIndex ?? 0] ?? ['qinglian'];
          if (updated.autoCastSkills) {
            const readySkill = equippedBar.find(
              (id) => updated.unlockedSkills.includes(id) && (updated.skillCooldowns[id] ?? 0) <= 0
            );
            if (readySkill) {
              get().castSkill(readySkill);
            } else if (shouldAutoStrike) {
              const isCrit = Math.random() * 100 < critChance;
              const dmg = Math.round(atk * (isCrit ? 1.85 : 1) * (0.92 + Math.random() * 0.16));
              set(applyDamageToCurrentTarget(updated, dmg, isCrit));
            }
          } else if (shouldAutoStrike) {
            const isCrit = Math.random() * 100 < critChance;
            const dmg = Math.round(atk * (isCrit ? 1.85 : 1) * (0.92 + Math.random() * 0.16));
            set(applyDamageToCurrentTarget(updated, dmg, isCrit));
          }

          // 5b. Enemy Counterattack every 3 ticks (1.5s) with real Dodge & Defense!
          const afterPlayer = get();
          if (afterPlayer.attackTick % 3 === 0 && afterPlayer.monsterHp > 0 && afterPlayer.monsterAtk > 0) {
            const curStats = computeStats(afterPlayer);
            const nextEnemyCount = afterPlayer.enemyAttackCount + 1;
            const isBossOrTower = afterPlayer.isBossFight || afterPlayer.isTowerFight;
            const isHeavy = isBossOrTower && nextEnemyCount % 3 === 0;

            // Dodge roll (身法闪避!)
            if (!isHeavy && Math.random() * 100 < curStats.dodgeChance) {
              set({
                enemyAttackCount: nextEnemyCount,
                logs: [
                  makeLog(`💨 身法飘逸，灵巧闪避了【${afterPlayer.monsterName}】的扑击！`, 'normal'),
                  ...afterPlayer.logs,
                ].slice(0, 40),
              });
            } else {
              const routeDmgMult =
                afterPlayer.exploreRoute === 'safe' ? 0.75 : afterPlayer.exploreRoute === 'danger' ? 1.35 : 1;
              const destDmgMult = (afterPlayer.destinies ?? []).includes('immortal_body') ? 0.8 : 1;
              const defReduceMult = 1 - curStats.dmgReducePct / 100;
              const rawDmg = Math.max(
                1,
                Math.round(
                  afterPlayer.monsterAtk *
                    routeDmgMult *
                    destDmgMult *
                    defReduceMult *
                    (isHeavy ? 2.15 : 1) *
                    (0.88 + Math.random() * 0.24)
                )
              );
              let hpAfterHit = Math.max(0, afterPlayer.playerHp - rawDmg);

            // Auto-heal check before death if enabled
            let usedAutoPill = false;
            let pillsLeft = afterPlayer.healPills;
            let nextHealEv = afterPlayer.healEvent;
            let extraLogs = afterPlayer.logs;

            if (afterPlayer.autoHeal && pillsLeft > 0 && hpAfterHit > 0 && hpAfterHit / curStats.maxHp < 0.42) {
              const healAmt = Math.round(curStats.maxHp * 0.55);
              hpAfterHit = Math.min(curStats.maxHp, hpAfterHit + healAmt);
              pillsLeft -= 1;
              usedAutoPill = true;
              soundEngine.playMeditate();
              nextHealEv = { seq: (afterPlayer.healEvent?.seq ?? 0) + 1, amount: healAmt };
              extraLogs = [makeLog(`危急时刻自动吞服【回春丹】，回复气血 +${healAmt}！`, 'loot'), ...extraLogs].slice(
                0,
                40
              );
            }

            const enemyEv = {
              seq: (afterPlayer.enemyAttackEvent?.seq ?? 0) + 1,
              damage: rawDmg,
              isHeavy,
            };

            if (hpAfterHit <= 0) {
              soundEngine.playThunder(false);
              const qiLost = Math.round(afterPlayer.qi * 0.12);
              const stonesLost = Math.min(300, Math.round(afterPlayer.stones * 0.05));
              const nextQiAfterLoss = Math.max(0, Number((afterPlayer.qi - qiLost).toFixed(1)));
              const nextStonesAfterLoss = Math.max(0, afterPlayer.stones - stonesLost);
              const defeatReport = { killer: afterPlayer.monsterName, qiLost, stonesLost };

              if (isBossOrTower) {
                const ground = SECRET_GROUNDS.find((g) => g.id === afterPlayer.groundId) ?? SECRET_GROUNDS[0];
                const firstM = ground.monsters[0];
                set({
                  qi: nextQiAfterLoss,
                  stones: nextStonesAfterLoss,
                  playerHp: 0,
                  recoverTimer: 10,
                  isBossFight: false,
                  isTowerFight: false,
                  bossTimer: 0,
                  monsterIndex: 0,
                  monsterName: firstM.name,
                  monsterKind: firstM.kind,
                  monsterHp: firstM.maxHp,
                  monsterMaxHp: firstM.maxHp,
                  monsterAtk: firstM.atk,
                  enemyAttackCount: 0,
                  enemyAttackEvent: enemyEv,
                  defeatReport,
                  logs: [
                    makeLog(
                      `【身受重伤】不敌【${afterPlayer.monsterName}】惨遭击溃！损失修为 -${qiLost}、灵石 -${stonesLost}，需调息 10 秒或急服回春丹！`,
                      'warn'
                    ),
                    ...extraLogs,
                  ].slice(0, 40),
                });
              } else {
                set({
                  qi: nextQiAfterLoss,
                  stones: nextStonesAfterLoss,
                  playerHp: 0,
                  recoverTimer: 10,
                  enemyAttackCount: nextEnemyCount,
                  enemyAttackEvent: enemyEv,
                  defeatReport,
                  logs: [
                    makeLog(
                      `【身受重伤】遭【${afterPlayer.monsterName}】重创昏迷！散失修为 -${qiLost}、灵石 -${stonesLost}，需调息 10 秒或服丹急救！`,
                      'warn'
                    ),
                    ...extraLogs,
                  ].slice(0, 40),
                });
              }
            } else {
              if (isHeavy) soundEngine.playSwordHit(true);
              const thornsDmg =
                curStats.thornsPct > 0 ? Math.max(1, Math.round(rawDmg * (curStats.thornsPct / 100))) : 0;
              set({
                playerHp: hpAfterHit,
                ...(thornsDmg > 0 ? { monsterHp: Math.max(1, afterPlayer.monsterHp - thornsDmg) } : {}),
                healPills: pillsLeft,
                healEvent: usedAutoPill ? nextHealEv : afterPlayer.healEvent,
                enemyAttackCount: nextEnemyCount,
                enemyAttackEvent: enemyEv,
                logs: isHeavy
                  ? [makeLog(`【${afterPlayer.monsterName}】施展狂暴重击，气血 -${rawDmg}！`, 'warn'), ...extraLogs].slice(
                      0,
                      40
                    )
                  : extraLogs,
              });
            }
            }
          }
        }

        // 6. Check Pomodoro Focus Retreat completion & achievements
        get().checkFocusComplete();
        const achPatch = evaluateAchievements(get());
        if (achPatch) set(achPatch);
      },

      meditateClick: () => {
        const s = get();
        const { realm, qiPerSec } = computeStats(s);
        const gain = Math.max(2, Math.round(qiPerSec * 0.55));
        const nextQi = Math.min(realm.qiRequired, s.qi + gain);
        soundEngine.playMeditate();
        set({ qi: Number(nextQi.toFixed(1)) });
        return gain;
      },

      manualSlash: () => {
        const s = get();
        if (s.recoverTimer > 0) return;
        const { atk, critChance } = computeStats(s);
        const isCrit = Math.random() * 100 < critChance;
        const dmg = Math.max(4, Math.round(atk * 0.65 * (isCrit ? 1.7 : 1)));
        set(applyDamageToCurrentTarget(s, dmg, isCrit, undefined, true));
        const achPatch = evaluateAchievements(get());
        if (achPatch) set(achPatch);
      },

      triggerBurst: () => {
        const s = get();
        if (s.swordIntent < 100 || s.burstTimer > 0) return false;
        const swordLv = s.daoPath === 'sword' ? s.daoPathLevels?.sword ?? 1 : 0;
        const dur = swordLv >= 6 ? 15 : 10;
        soundEngine.playThunder(true);
        set({
          swordIntent: 0,
          burstTimer: dur,
          logs: [makeLog(`【人剑合一·无双爆发】剑意冲霄！${dur} 秒内攻速翻倍、剑剑暴击！`, 'breakthrough'), ...s.logs].slice(
            0,
            40
          ),
        });
        return true;
      },

      attemptBreakthrough: (usePill) => {
        const s = get();
        const { realm, petBreakBonus } = computeStats(s);
        if (!realm || s.realmId >= REALMS.length - 1) {
          return { success: false, message: '道友已登临大乘飞升之境！' };
        }
        if (isDemoLocked(s.fullUnlocked) && s.realmId >= DEMO_MAX_REALM_ID) {
          set({ showUnlockModal: true });
          return { success: false, message: '试玩版最高可修至【炼气圆满】，输入仙缘激活码即可保留存档解锁完整版！' };
        }
        if (s.qi < realm.qiRequired) {
          return { success: false, message: '修为尚未圆满，请继续吐纳。' };
        }

        const pillBonus = usePill && s.breakPills > 0 ? 0.22 : 0;
        const nextPills = pillBonus > 0 ? s.breakPills - 1 : s.breakPills;
        const rate = Math.min(0.99, realm.breakthroughRate + s.insightBonus + pillBonus + petBreakBonus);
        const success = Math.random() < rate;

        soundEngine.playThunder(success);

        if (success) {
          const nextRealm = REALMS[s.realmId + 1];
          const msg = `天劫散尽，道友成功踏入【${nextRealm.name}】！气血全满、战力大增！`;
          const newStats = computeStats({ ...s, realmId: s.realmId + 1 });
          const nextDestChoices =
            (s.pendingDestinyChoices?.length ?? 0) > 0
              ? s.pendingDestinyChoices
              : rollDestinyChoices(s.destinies ?? []);
          set({
            realmId: s.realmId + 1,
            qi: 0,
            playerHp: newStats.maxHp,
            recoverTimer: 0,
            breakPills: nextPills,
            insightBonus: 0,
            pendingDestinyChoices: nextDestChoices,
            logs: [makeLog(msg, 'breakthrough'), ...s.logs].slice(0, 40),
          });
          const achPatch = evaluateAchievements(get());
          if (achPatch) set(achPatch);
          return { success: true, message: msg };
        } else {
          const msg = `渡劫受阻，护体灵气震散少许，但道心愈坚（下次成功率 +8%）。`;
          set({
            qi: Math.round(realm.qiRequired * 0.72),
            breakPills: nextPills,
            insightBonus: Math.min(0.4, s.insightBonus + 0.08),
            logs: [makeLog(msg, 'warn'), ...s.logs].slice(0, 40),
          });
          return { success: false, message: msg };
        }
      },

      selectGround: (groundId) => {
        const idx = SECRET_GROUNDS.findIndex((g) => g.id === groundId);
        if (idx === -1) return;
        const ground = SECRET_GROUNDS[idx];
        const s = get();
        if (isDemoLocked(s.fullUnlocked) && idx > DEMO_MAX_STAGE_INDEX) {
          set({ showUnlockModal: true });
          return;
        }
        if (!isGroundUnlocked(idx, s.realmId, s.bossesDefeated)) return;
        const firstM = ground.monsters[0];
        soundEngine.playClick();
        set({
          groundId: ground.id,
          isBossFight: false,
          isTowerFight: false,
          bossTimer: 0,
          monsterIndex: 0,
          monsterName: firstM.name,
          monsterKind: firstM.kind,
          monsterHp: firstM.maxHp,
          monsterMaxHp: firstM.maxHp,
          monsterAtk: firstM.atk,
          enemyAttackCount: 0,
          stageClearReport: null,
          logs: [makeLog(`御剑前往【${ground.name}】历练斩妖。`, 'normal'), ...s.logs].slice(0, 40),
        });
      },

      toggleAutoNextStage: () => {
        soundEngine.playClick();
        set((s) => ({ autoNextStage: !s.autoNextStage }));
      },

      dismissStageClear: () => {
        soundEngine.playClick();
        set({ stageClearReport: null });
      },

      advanceToNextStage: () => {
        const s = get();
        const report = s.stageClearReport;
        if (!report?.nextGroundId) {
          set({ stageClearReport: null });
          return { ok: false, msg: '已至最后一重秘境！' };
        }
        const nextIdx = SECRET_GROUNDS.findIndex((g) => g.id === report.nextGroundId);
        if (nextIdx === -1) return { ok: false, msg: '未找到下一关卡' };
        if (isDemoLocked(s.fullUnlocked) && nextIdx > DEMO_MAX_STAGE_INDEX) {
          set({ stageClearReport: null, showUnlockModal: true });
          return { ok: false, msg: '试玩版前 3 关已全部通关！输入激活码解锁全部 50 关！' };
        }
        const nextGround = SECRET_GROUNDS[nextIdx];
        if (!isGroundUnlocked(nextIdx, s.realmId, s.bossesDefeated)) {
          return { ok: false, msg: `需先突破至【${REALMS[nextGround.minRealmId].name}】方可踏入下一关！` };
        }
        const firstM = nextGround.monsters[0];
        soundEngine.playClick();
        set({
          groundId: nextGround.id,
          isBossFight: false,
          isTowerFight: false,
          bossTimer: 0,
          monsterIndex: 0,
          monsterName: firstM.name,
          monsterKind: firstM.kind,
          monsterHp: firstM.maxHp,
          monsterMaxHp: firstM.maxHp,
          monsterAtk: firstM.atk,
          enemyAttackCount: 0,
          stageClearReport: null,
          logs: [makeLog(`✦ 破阵前行！御剑踏入下一关【${nextGround.name}】！`, 'epic'), ...s.logs].slice(0, 40),
        });
        return { ok: true, msg: `已踏入下一关【${nextGround.name}】！` };
      },

      startBossFight: () => {
        const s = get();
        const ground = SECRET_GROUNDS.find((g) => g.id === s.groundId) ?? SECRET_GROUNDS[0];
        const boss = ground.boss;
        soundEngine.playThunder(false);
        set({
          isBossFight: true,
          isTowerFight: false,
          bossTimer: 45,
          monsterName: boss.name,
          monsterKind: boss.kind,
          monsterHp: boss.maxHp,
          monsterMaxHp: boss.maxHp,
          monsterAtk: boss.atk,
          enemyAttackCount: 0,
          logs: [makeLog(`风云变色！直面镇守妖王【${boss.name}】（注意及时吞服回春丹）！`, 'breakthrough'), ...s.logs].slice(
            0,
            40
          ),
        });
      },

      startTowerFight: () => {
        const s = get();
        const nextFloor = s.towerFloor + 1;
        const m = getTowerMonster(nextFloor);
        soundEngine.playThunder(false);
        set({
          isBossFight: false,
          isTowerFight: true,
          bossTimer: 30,
          monsterName: m.name,
          monsterKind: m.kind,
          monsterHp: m.maxHp,
          monsterMaxHp: m.maxHp,
          monsterAtk: m.atk,
          enemyAttackCount: 0,
          logs: [makeLog(`踏入无尽锁妖塔第 ${nextFloor} 层，迎战【${m.name}】！`, 'breakthrough'), ...s.logs].slice(
            0,
            40
          ),
        });
      },

      retreatBoss: () => {
        const s = get();
        const ground = SECRET_GROUNDS.find((g) => g.id === s.groundId) ?? SECRET_GROUNDS[0];
        const firstM = ground.monsters[0];
        soundEngine.playClick();
        set({
          isBossFight: false,
          isTowerFight: false,
          bossTimer: 0,
          monsterIndex: 0,
          monsterName: firstM.name,
          monsterKind: firstM.kind,
          monsterHp: firstM.maxHp,
          monsterMaxHp: firstM.maxHp,
          monsterAtk: firstM.atk,
          enemyAttackCount: 0,
        });
      },

      unlockSkill: (id) => {
        const s = get();
        if (s.unlockedSkills.includes(id)) return { ok: false, msg: '已习得该神通' };
        const def = SKILLS.find((sk) => sk.id === id);
        if (!def) return { ok: false, msg: '未知神通' };
        if (def.prereq && !s.unlockedSkills.includes(def.prereq)) {
          const preName = SKILLS.find((sk) => sk.id === def.prereq)?.name ?? '前置神通';
          return { ok: false, msg: `需先习得前置神通【${preName}】` };
        }
        if (s.realmId < def.minRealmId) {
          return { ok: false, msg: `需先突破至【${REALMS[def.minRealmId].name}】` };
        }
        if (s.stones < def.unlockCost) return { ok: false, msg: `灵石不足（需 ${def.unlockCost} 灵石）` };

        soundEngine.playEpicLoot();
        const idx = s.activeLoadoutIndex ?? 0;
        const curLoadouts: [SkillId[], SkillId[]] = [
          [...(s.skillLoadouts?.[0] ?? ['qinglian'])],
          [...(s.skillLoadouts?.[1] ?? ['qinglian'])],
        ];
        if (curLoadouts[idx].length < 4 && !curLoadouts[idx].includes(id)) {
          curLoadouts[idx].push(id);
        }
        set({
          stones: s.stones - def.unlockCost,
          unlockedSkills: [...s.unlockedSkills, id],
          skillLoadouts: curLoadouts,
          logs: [makeLog(`参悟神通树成功，习得【${def.name}】！`, 'epic'), ...s.logs].slice(0, 40),
        });
        const achPatch = evaluateAchievements(get());
        if (achPatch) set(achPatch);
        return { ok: true, msg: `成功习得【${def.name}】！` };
      },

      toggleEquipSkill: (id) => {
        const s = get();
        if (!s.unlockedSkills.includes(id)) return { ok: false, msg: '尚未解锁该神通' };
        const idx = s.activeLoadoutIndex ?? 0;
        const curLoadouts: [SkillId[], SkillId[]] = [
          [...(s.skillLoadouts?.[0] ?? ['qinglian'])],
          [...(s.skillLoadouts?.[1] ?? ['qinglian'])],
        ];
        const bar = curLoadouts[idx];
        if (bar.includes(id)) {
          if (bar.length <= 1) return { ok: false, msg: '至少需保留 1 个出战神通' };
          curLoadouts[idx] = bar.filter((x) => x !== id);
          soundEngine.playClick();
          set({ skillLoadouts: curLoadouts });
          return { ok: true, msg: '已卸下该神通' };
        }
        if (bar.length >= 4) {
          return { ok: false, msg: '出战槽位已满（最多 4 个），请先卸下一个神通' };
        }
        curLoadouts[idx] = [...bar, id];
        soundEngine.playClick();
        set({ skillLoadouts: curLoadouts });
        const def = SKILLS.find((sk) => sk.id === id);
        return { ok: true, msg: `已装配【${def?.name ?? id}】至当前套路！` };
      },

      switchSkillLoadout: (index) => {
        soundEngine.playClick();
        set({ activeLoadoutIndex: index });
      },

      upgradeSkill: (id) => {
        const s = get();
        if (!s.unlockedSkills.includes(id)) return { ok: false, msg: '尚未习得该神通' };
        const def = SKILLS.find((sk) => sk.id === id);
        if (!def) return { ok: false, msg: '未知神通' };
        const curLv = s.skillLevels?.[id] ?? 1;
        if (curLv >= MAX_SKILL_LEVEL) {
          return { ok: false, msg: `【${def.name}】已修至圆满 ${MAX_SKILL_LEVEL} 重！` };
        }
        const cost = getSkillUpgradeCost(def.tier, curLv);
        if (s.stones < cost) {
          return { ok: false, msg: `灵石不足（升级需 ${cost} 灵石）` };
        }
        const nextLv = curLv + 1;
        soundEngine.playEpicLoot();
        set({
          stones: s.stones - cost,
          skillLevels: { ...INITIAL_STATE.skillLevels, ...s.skillLevels, [id]: nextLv },
          logs: [
            makeLog(`✦ 神通精进！【${def.name}】突破至第 ${nextLv} 重，威力大增且冷却缩短！`, 'epic'),
            ...s.logs,
          ].slice(0, 40),
        });
        return { ok: true, msg: `【${def.name}】升至 ${nextLv} 重！` };
      },

      castSkill: (id) => {
        const s = get();
        if (!s.unlockedSkills.includes(id) || (s.skillCooldowns[id] ?? 0) > 0) return false;
        const def = SKILLS.find((sk) => sk.id === id);
        if (!def) return false;

        const { realm, qiPerSec, atk, maxHp, critChance } = computeStats(s);
        const skLv = s.skillLevels?.[id] ?? 1;
        const lvBonusSteps = Math.max(0, skLv - 1);
        const dmgScale = 1 + lvBonusSteps * 0.18;
        const activeBar = s.skillLoadouts?.[s.activeLoadoutIndex ?? 0] ?? ['qinglian'];
        const activeCombos = getActiveSkillCombos(activeBar);
        const hasCombo = (cid: string) => activeCombos.some((c) => c.id === cid);

        let cdScale = (s.destinies ?? []).includes('fast_cd') ? 0.7 : 1;
        if (def.branch === 'thunder' && hasCombo('thunder_farm')) {
          cdScale *= 0.8;
        }
        const swordDaoLv = s.daoPath === 'sword' ? s.daoPathLevels?.sword ?? 1 : 0;
        if (def.branch === 'sword' && swordDaoLv >= 3) {
          cdScale *= 0.82;
        }
        const lvCdMult = Math.max(0.7, 1 - lvBonusSteps * 0.03);
        const nextCd = {
          ...s.skillCooldowns,
          [id]: Number((def.cooldownSec * cdScale * lvCdMult).toFixed(1)),
        };

        // 0. Ultimate Mystic Edict (鸿蒙仙帝诀: Heal + Qi Burst + 100% Sword Intent + Taiji Buff!)
        if (id === 'hongmeng_edict') {
          const healAmt = Math.max(20, Math.round(maxHp * Math.min(1, (def.healPct ?? 0.55) + lvBonusSteps * 0.04)));
          const qiGain = Math.round(qiPerSec * (def.qiBurstSec ?? 40) * (1 + lvBonusSteps * 0.2));
          soundEngine.playThunder(true);
          set({
            skillCooldowns: nextCd,
            playerHp: Math.min(maxHp, s.playerHp + healAmt),
            qi: Math.min(realm.qiRequired, s.qi + qiGain),
            swordIntent: 100,
            taijiBuffTimer: (def.buffDurationSec ?? 12) + Math.floor(lvBonusSteps / 2),
            healEvent: { seq: (s.healEvent?.seq ?? 0) + 1, amount: healAmt },
            logs: [
              makeLog(
                `👑 【玄门终极·鸿蒙仙帝诀·${skLv}重】气血 +${healAmt}、修为 +${qiGain}、剑意圆满(100%)！`,
                'breakthrough'
              ),
              ...s.logs,
            ].slice(0, 40),
          });
          return true;
        }

        // 1. Heal skill (青木回春术)
        if (def.healPct) {
          const healAmt = Math.max(10, Math.round(maxHp * Math.min(0.85, def.healPct + lvBonusSteps * 0.04)));
          soundEngine.playMeditate();
          set({
            skillCooldowns: nextCd,
            playerHp: Math.min(maxHp, s.playerHp + healAmt),
            healEvent: { seq: (s.healEvent?.seq ?? 0) + 1, amount: healAmt },
            logs: [makeLog(`施展【${def.name}·${skLv}重】，草木生机回复气血 +${healAmt}！`, 'loot'), ...s.logs].slice(0, 40),
          });
          return true;
        }

        // 2. Qi burst skill (小周天吐纳 + 生生不息 combo!)
        if (def.qiBurstSec) {
          const gain = Math.round(qiPerSec * def.qiBurstSec * (1 + lvBonusSteps * 0.2));
          soundEngine.playMeditate();
          const comboEndless = hasCombo('endless_life');
          const bonusHeal = comboEndless ? Math.round(maxHp * 0.15) : 0;
          set({
            skillCooldowns: nextCd,
            qi: Math.min(realm.qiRequired, s.qi + gain),
            ...(comboEndless
              ? {
                  playerHp: Math.min(maxHp, s.playerHp + bonusHeal),
                  swordIntent: Math.min(100, s.swordIntent + 18),
                  healEvent: { seq: (s.healEvent?.seq ?? 0) + 1, amount: bonusHeal },
                }
              : {}),
            logs: [
              makeLog(
                comboEndless
                  ? `✦ 【生生不息合击】施展【${def.name}·${skLv}重】，修为 +${gain}、回血 +${bonusHeal}、剑意 +18%！`
                  : `施展【${def.name}·${skLv}重】，周天灵气暴涨 +${gain}！`,
                comboEndless ? 'epic' : 'loot'
              ),
              ...s.logs,
            ].slice(0, 40),
          });
          return true;
        }

        // 3. Buff skill (太极乾坤阵)
        if (def.buffDurationSec) {
          const dur = def.buffDurationSec + Math.floor(lvBonusSteps / 2);
          soundEngine.playThunder(true);
          const reducedCd: Record<SkillId, number> = { ...nextCd };
          (Object.keys(reducedCd) as SkillId[]).forEach((k) => {
            if (k !== id) reducedCd[k] = Math.max(0, Number(((reducedCd[k] ?? 0) - 3).toFixed(1)));
          });
          set({
            skillCooldowns: reducedCd,
            taijiBuffTimer: dur,
            logs: [makeLog(`☯️ 展开【${def.name}·${skLv}重】，${dur} 秒内全伤害 +35%，其余神通冷却 -3 秒！`, 'epic'), ...s.logs].slice(
              0,
              40
            ),
          });
          return true;
        }

        // 4. Attack Skills + Active Combo Triggers!
        let dmgMult = def.dmgMult * dmgScale;
        let comboTitle: string | undefined;
        let forceLightning = def.branch === 'thunder';
        const nextDebuffs = { ...(s.enemyDebuffs ?? { armorBreakTimer: 0, shockTimer: 0 }) };

        if ((id === 'qinglian' || id === 'wanjian') && nextDebuffs.shockTimer > 0 && hasCombo('thunder_sword')) {
          dmgMult *= 1.8;
          forceLightning = true;
          comboTitle = '⚡⚔️ 雷剑合鸣 · 天雷御剑斩';
          nextDebuffs.shockTimer = 0;
        }
        if ((id === 'wanjian' || id === 'zhuxian_sword') && nextDebuffs.armorBreakTimer > 0 && hasCombo('break_wanjian')) {
          dmgMult *= 1.5;
          comboTitle = '⚔️💥 破甲诛仙 · 一剑破万法';
          nextDebuffs.armorBreakTimer = 0;
        }
        if ((id === 'zhuxian_sword' || id === 'chaos_tribulation') && hasCombo('ultimate_cataclysm')) {
          dmgMult *= 1.65;
          forceLightning = true;
          comboTitle = '🔥⚡ 混沌诛仙灭世劫';
        }

        if (def.appliesArmorBreak) nextDebuffs.armorBreakTimer = 6;
        if (def.appliesShock) nextDebuffs.shockTimer = 6;

        const isCrit = def.guaranteedCrit || Boolean(comboTitle) ? true : Math.random() * 100 < critChance;
        let nextDaoCast = (s.daoCastCounter ?? 0) + 1;
        if (swordDaoLv >= 9 && nextDaoCast >= 3) {
          nextDaoCast = 0;
          dmgMult += 2.2;
          comboTitle = comboTitle ?? '⚔️ 万剑朝宗 · 剑修免费剑雨追击';
        }
        const dmg = Math.round(atk * dmgMult * (isCrit ? 1.45 : 1));
        const patch = applyDamageToCurrentTarget(s, dmg, isCrit, id, false, comboTitle, forceLightning);
        const comboLog = comboTitle
          ? [makeLog(`✦ 触发神通合击【${comboTitle}】，爆出 ${dmg} 毁灭伤害！`, 'breakthrough'), ...(patch.logs ?? s.logs)].slice(0, 40)
          : patch.logs ?? s.logs;
        set({
          ...patch,
          logs: comboLog,
          daoCastCounter: nextDaoCast,
          enemyDebuffs: patch.enemyDebuffs ?? nextDebuffs,
          skillCooldowns: nextCd,
        });
        return true;
      },

      toggleAutoCast: () => {
        soundEngine.playClick();
        set((s) => ({ autoCastSkills: !s.autoCastSkills }));
      },

      setActiveCraft: (craft) => {
        soundEngine.playClick();
        set({
          activeCraft: craft,
          craftProgress: 0,
          logs: [makeLog(`切换副业挂机为【${CRAFT_META[craft].name}】。`, 'normal'), ...get().logs].slice(0, 40),
        });
      },

      setSlackingMode: (mode) => {
        soundEngine.playClick();
        set({
          slackingMode: mode,
          logs: [makeLog(`切换摸鱼姿态为【${SLACKING_META[mode].emoji} ${SLACKING_META[mode].name}】。`, 'normal'), ...get().logs].slice(
            0,
            40
          ),
        });
      },

      setCloneSlackingMode: (mode) => {
        const s = get();
        if (s.realmId < 7) return;
        soundEngine.playClick();
        set({
          cloneSlackingMode: mode,
          logs: [
            makeLog(
              mode ? `派遣【元婴分身】后台执行【${SLACKING_META[mode].name}】！` : '收回元婴分身。',
              'loot'
            ),
            ...s.logs,
          ].slice(0, 40),
        });
      },

      chooseDaoPath: (path) => {
        const s = get();
        if (s.realmId < 1) return { ok: false, msg: '需先突破至【炼气初期】方可择定本命大道！' };
        if (s.daoPath === path) return { ok: false, msg: '当前已是该流派' };
        const cost = s.daoPath ? 100 : 0;
        if (s.stones < cost) return { ok: false, msg: `改换流派需消耗 ${cost} 灵石` };
        const def = DAO_PATHS.find((p) => p.id === path);
        soundEngine.playEpicLoot();
        set({
          daoPath: path,
          stones: s.stones - cost,
          logs: [makeLog(`立下道心！踏入【${def?.name}】一脉（${def?.tag}）！`, 'breakthrough'), ...s.logs].slice(0, 40),
        });
        return { ok: true, msg: `已踏入【${def?.name}】一脉！` };
      },

      upgradeDaoPath: () => {
        const s = get();
        if (!s.daoPath) return { ok: false, msg: '请先择定本命大道流派！' };
        const def = DAO_PATHS.find((p) => p.id === s.daoPath);
        const curLv = s.daoPathLevels?.[s.daoPath] ?? 1;
        if (curLv >= MAX_DAO_LEVEL) {
          return { ok: false, msg: `【${def?.name}】已修至大道圆满 ${MAX_DAO_LEVEL} 重！` };
        }
        const cost = getDaoUpgradeCost(curLv);
        if (s.stones < cost) {
          return { ok: false, msg: `灵石不足（参悟进阶需 ${cost} 灵石）` };
        }
        const nextLv = curLv + 1;
        const milestone = def?.milestones.find((m) => m.lv === nextLv);
        soundEngine.playThunder(true);
        set({
          stones: s.stones - cost,
          daoPathLevels: { ...INITIAL_STATE.daoPathLevels, ...s.daoPathLevels, [s.daoPath]: nextLv },
          logs: [
            makeLog(
              milestone
                ? `✦ 【${def?.name}】突破至 ${nextLv} 重！觉醒流派绝技「${milestone.title}」：${milestone.desc}`
                : `✦ 参悟大道！【${def?.name}】升至第 ${nextLv} 重（攻/灵永久 +6%）！`,
              milestone ? 'breakthrough' : 'epic'
            ),
            ...s.logs,
          ].slice(0, 40),
        });
        return {
          ok: true,
          msg: milestone
            ? `✦ 觉醒 ${nextLv} 重绝技【${milestone.title}】！`
            : `【${def?.name}】升至第 ${nextLv} 重！`,
        };
      },

      setGameSpeed: (speed) => {
        soundEngine.playClick();
        set({ gameSpeed: speed });
      },

      setExploreRoute: (route) => {
        soundEngine.playClick();
        set({
          exploreRoute: route,
          logs: [makeLog(`切换秘境路线为【${ROUTE_META[route].emoji} ${ROUTE_META[route].name}】。`, 'normal'), ...get().logs].slice(
            0,
            40
          ),
        });
      },

      buildInGrid: (cellIndex, buildingId) => {
        const s = get();
        if (cellIndex < 0 || cellIndex >= 9) return { ok: false, msg: '无效地块' };
        if (s.caveGrid.includes(buildingId)) return { ok: false, msg: '洞府中已建有该建筑，可直接点击互换位置调整共鸣！' };
        const def = BUILDINGS.find((b) => b.id === buildingId);
        if (!def) return { ok: false, msg: '未知建筑' };
        if (s.stones < def.cost) return { ok: false, msg: `灵石不足（需 ${def.cost} 灵石）` };
        const nextGrid = [...s.caveGrid];
        nextGrid[cellIndex] = buildingId;
        soundEngine.playEpicLoot();
        set({
          stones: s.stones - def.cost,
          caveGrid: nextGrid,
          logs: [makeLog(`在洞府落成【${def.emoji} ${def.name}】！相邻摆放可激活共鸣。`, 'loot'), ...s.logs].slice(0, 40),
        });
        return { ok: true, msg: `成功建造【${def.name}】！` };
      },

      swapGridCells: (a, b) => {
        const s = get();
        if (a === b || a < 0 || b < 0 || a >= 9 || b >= 9) return;
        const nextGrid = [...s.caveGrid];
        const tmp = nextGrid[a];
        nextGrid[a] = nextGrid[b];
        nextGrid[b] = tmp;
        soundEngine.playClick();
        set({ caveGrid: nextGrid });
      },

      reincarnate: () => {
        const s = get();
        if (s.realmId < 5) {
          return { ok: false, msg: '需至少达到【金丹初期】方可开启兵解转世！' };
        }
        const endingId = s.daoPath ?? 'slacking';
        const endingDef = ENDINGS.find((e) => e.id === endingId) ?? ENDINGS[4];
        const nextEndings = s.unlockedEndings.includes(endingId)
          ? s.unlockedEndings
          : [...s.unlockedEndings, endingId];
        const nextReinc = s.reincarnations + 1;
        soundEngine.playThunder(true);

        // Preserve meta progression (Pets, Fish Codex, Achievements, Story Chain, Cave Grid, Endings)
        set({
          ...INITIAL_STATE,
          reincarnations: nextReinc,
          unlockedEndings: nextEndings,
          ownedPets: s.ownedPets,
          activePet: s.activePet,
          fishCodex: s.fishCodex,
          sweeperPoints: s.sweeperPoints,
          storyChainStage: s.storyChainStage,
          unlockedAchievements: s.unlockedAchievements,
          caveGrid: s.caveGrid,
          muted: s.muted,
          stones: 60 + nextReinc * 40,
          logs: [
            makeLog(
              `✦ 达成结局【${endingDef.title}】！开启第 ${nextReinc + 1} 世轮回，前世因果永久加持 +${nextReinc * 35}%！`,
              'breakthrough'
            ),
          ],
          lastSavedAt: Date.now(),
        });
        return { ok: true, msg: `达成【${endingDef.title}】，已携前世因果开启第 ${nextReinc + 1} 世！` };
      },

      forgeArtifact: (targetSlot = 'sword') => {
        const s = get();
        const isOrnament = targetSlot === 'talisman' || targetSlot === 'necklace' || targetSlot === 'ring';
        const oreNeed = isOrnament ? 4 : 5;
        const herbNeed = isOrnament ? 2 : 0;
        if (s.ores < oreNeed || s.herbs < herbNeed || s.stones < 60) {
          return {
            ok: false,
            msg:
              herbNeed > 0
                ? `祭炼需消耗 玄铁矿×${oreNeed}、灵草×${herbNeed} 与 灵石×60`
                : `锻造需消耗 玄铁矿×${oreNeed} 与 灵石×60`,
          };
        }
        const item = generateArtifact(s.realmId + 1, s.luckLevel + 2, 'spirit', targetSlot);
        soundEngine.playEpicLoot();
        const meta = RARITY_META[item.rarity];
        set({
          ores: s.ores - oreNeed,
          herbs: s.herbs - herbNeed,
          stones: s.stones - 60,
          forgeCount: s.forgeCount + 1,
          inventory: [item, ...s.inventory].slice(0, 36),
          recentDrop: item,
          logs: [makeLog(`炉火纯青！锻造出${meta.label}【${item.name}】！`, 'epic'), ...s.logs].slice(0, 40),
        });
        const achPatch = evaluateAchievements(get());
        if (achPatch) set(achPatch);
        return { ok: true, msg: `锻造成功：${meta.label}·${item.name}！` };
      },

      tailorRobe: (targetSlot = 'robe') => {
        const s = get();
        if (s.herbs < 5 || s.stones < 60) {
          return { ok: false, msg: '裁缝织造需消耗 灵草×5 与 灵石×60' };
        }
        const item = generateArtifact(s.realmId + 1, s.luckLevel + 2, 'spirit', targetSlot);
        soundEngine.playEpicLoot();
        const meta = RARITY_META[item.rarity];
        set({
          herbs: s.herbs - 5,
          stones: s.stones - 60,
          forgeCount: s.forgeCount + 1,
          inventory: [item, ...s.inventory].slice(0, 36),
          recentDrop: item,
          logs: [makeLog(`巧手天衣！以灵草抽丝织成${meta.label}【${item.name}】！`, 'epic'), ...s.logs].slice(0, 40),
        });
        const achPatch = evaluateAchievements(get());
        if (achPatch) set(achPatch);
        return { ok: true, msg: `织造成功：${meta.label}·${item.name}！` };
      },

      enhanceEquipped: (slot) => {
        const s = get();
        const item = s.equipped[slot];
        if (!item) {
          return { ok: false, msg: '该部位尚未穿戴装备，请先在行囊中装备！' };
        }
        const curLv = item.enhanceLevel ?? 0;
        if (curLv >= MAX_ENHANCE_LEVEL) {
          return { ok: false, msg: `【${item.name}】已强化至满级 +${MAX_ENHANCE_LEVEL}！` };
        }
        const cost = getEnhanceCost(slot, curLv);
        if (s.herbs < cost.herbs || s.ores < cost.ores || s.stones < cost.stones) {
          const parts: string[] = [];
          if (cost.herbs > 0) parts.push(`灵草×${cost.herbs}`);
          if (cost.ores > 0) parts.push(`玄铁×${cost.ores}`);
          parts.push(`灵石×${cost.stones}`);
          return { ok: false, msg: `材料不足，强化需消耗 ${parts.join(' + ')}` };
        }

        const isArmor = slot === 'robe' || slot === 'crown' || slot === 'bracer' || slot === 'pants';
        const nextLv = curLv + 1;
        const atkGain =
          slot === 'sword' || slot === 'ring'
            ? Math.max(4, Math.round(item.atkBonus * 0.16))
            : Math.max(1, Math.round(item.atkBonus * 0.1));
        const defGain = isArmor
          ? Math.max(4, Math.round((item.defBonus ?? 8) * 0.18))
          : Math.max(1, Math.round((item.defBonus ?? 3) * 0.1));
        const qiGain =
          slot === 'robe' || slot === 'crown' || slot === 'necklace'
            ? Math.max(2, Math.round(item.qiRateBonus * 0.12))
            : Math.max(1, Math.round(item.qiRateBonus * 0.08));
        const critGain =
          slot === 'talisman' || slot === 'necklace' || slot === 'ring'
            ? 2
            : slot === 'sword' && nextLv % 2 === 0
              ? 1
              : 0;
        const dodgeGain = (slot === 'pants' || slot === 'talisman') && nextLv % 2 === 0 ? 1 : 0;

        const nextItem: ArtifactItem = {
          ...item,
          enhanceLevel: nextLv,
          atkBonus: item.atkBonus + atkGain,
          defBonus: (item.defBonus ?? 0) + defGain,
          qiRateBonus: item.qiRateBonus + qiGain,
          critBonus: item.critBonus + critGain,
          dodgeBonus: (item.dodgeBonus ?? 0) + dodgeGain,
          power: item.power + Math.round(atkGain * 2 + defGain * 1.6 + qiGain * 3 + critGain * 5 + dodgeGain * 8),
        };

        soundEngine.playEpicLoot();
        const actionName = isArmor ? '仙衣织绣强化' : '灵火淬锋强化';
        set({
          herbs: s.herbs - cost.herbs,
          ores: s.ores - cost.ores,
          stones: s.stones - cost.stones,
          equipped: {
            ...s.equipped,
            [slot]: nextItem,
          },
          logs: [
            makeLog(
              `✦ ${actionName}成功！【${nextItem.name}】升至 +${nextLv}（攻+${atkGain} 防+${defGain}${dodgeGain > 0 ? ` 闪+${dodgeGain}%` : ''}）！`,
              'epic'
            ),
            ...s.logs,
          ].slice(0, 40),
        });
        return { ok: true, msg: `【${nextItem.name}】成功强化至 +${nextLv}！` };
      },

      buyOrSelectPet: (id) => {
        const s = get();
        const pet = PETS.find((p) => p.id === id);
        if (!pet) return { ok: false, msg: '未知灵宠' };
        if (s.ownedPets.includes(id)) {
          soundEngine.playClick();
          set({ activePet: id });
          return { ok: true, msg: `已唤出【${pet.name}】随行出战！` };
        }
        if (s.stones < pet.costStones) {
          return { ok: false, msg: `灵石不足（需 ${pet.costStones} 灵石）` };
        }
        soundEngine.playEpicLoot();
        const curPs = s.petStates?.[id] ?? makeDefaultPetStates()[id];
        set({
          stones: s.stones - pet.costStones,
          ownedPets: [...s.ownedPets, id],
          activePet: id,
          petStates: {
            ...s.petStates,
            [id]: {
              ...curPs,
              memories: [`${nowTime()} 与道友初次缔结灵契，搬入洞府`, ...curPs.memories].slice(0, 10),
            },
          },
          logs: [makeLog(`缔结灵契！神兽【${pet.name}】从此随行左右！`, 'epic'), ...s.logs].slice(0, 40),
        });
        const achPatch = evaluateAchievements(get());
        if (achPatch) set(achPatch);
        return { ok: true, msg: `成功契约【${pet.name}】并已上阵！` };
      },

      petInteract: (id, action) => {
        const s = get();
        if (!s.ownedPets.includes(id)) return { ok: false, msg: '尚未契约该灵宠' };
        const pet = PETS.find((p) => p.id === id);
        if (!pet) return { ok: false, msg: '未知灵宠' };
        const ps = s.petStates?.[id] ?? makeDefaultPetStates()[id];

        if (action === 'feed' && s.herbs < 2) {
          return { ok: false, msg: '投喂灵果需消耗 灵草×2' };
        }

        const expGain = action === 'feed' ? 22 : 8;
        const affGain = action === 'feed' ? 10 : 4;
        const nextExp = ps.exp + expGain;
        const thresholds = [30, 80, 150, 260];
        let nextStage = ps.stage;
        while (nextStage < 4 && nextExp >= thresholds[nextStage]) {
          nextStage += 1;
        }
        const leveledUp = nextStage > ps.stage;
        const memories = [...ps.memories];
        if (leveledUp) {
          memories.unshift(`${nowTime()} 突破成长，迈入【${PET_STAGE_NAMES[nextStage]}】！`);
          soundEngine.playEpicLoot();
        } else if (memories.length < 3) {
          memories.unshift(
            action === 'feed' ? `${nowTime()} 开心地吃下了主人投喂的灵草` : `${nowTime()} 被主人温柔抚摸，蹭了蹭掌心`
          );
          soundEngine.playMeditate();
        } else {
          soundEngine.playMeditate();
        }

        set({
          herbs: action === 'feed' ? s.herbs - 2 : s.herbs,
          petStates: {
            ...s.petStates,
            [id]: {
              ...ps,
              affinity: Math.min(100, ps.affinity + affGain),
              exp: nextExp,
              stage: nextStage,
              mood: action === 'feed' ? '满足' : '开心',
              memories: memories.slice(0, 10),
            },
          },
        });
        return {
          ok: true,
          msg: leveledUp
            ? `✦ 【${pet.name}】进阶至【${PET_STAGE_NAMES[nextStage]}】！`
            : action === 'feed'
              ? `投喂成功！【${pet.name}】满足极了（成长 +${expGain}）`
              : `抚摸【${pet.name}】，亲密度 +${affGain}！`,
        };
      },

      evolvePet: (id, branchId) => {
        const s = get();
        const pet = PETS.find((p) => p.id === id);
        const ps = s.petStates?.[id];
        if (!pet || !ps || ps.stage < 2) {
          return { ok: false, msg: '灵宠需达到【成熟期】方可选择血脉觉醒分支！' };
        }
        const branch = pet.branches.find((b) => b.id === branchId);
        if (!branch) return { ok: false, msg: '未知进化分支' };
        soundEngine.playThunder(true);
        set({
          petStates: {
            ...s.petStates,
            [id]: {
              ...ps,
              evolutionBranch: branch.id,
              mood: '悟道',
              memories: [`${nowTime()} 血脉觉醒，化形为【${branch.name}】！`, ...ps.memories].slice(0, 10),
            },
          },
          logs: [makeLog(`✦ 灵宠【${pet.name}】血脉觉醒为【${branch.name}】（${branch.bonusDesc}）！`, 'breakthrough'), ...s.logs].slice(
            0,
            40
          ),
        });
        return { ok: true, msg: `血脉觉醒成功：【${branch.name}】！` };
      },

      chatWithNpc: (id) => {
        const s = get();
        const def = CORE_NPCS.find((n) => n.id === id);
        if (!def) return '';
        const st = s.npcs?.[id] ?? { affinity: 10, unlockedSecret: false, memories: [] };
        const nextAff = Math.min(100, st.affinity + 4);
        const justMaxed = st.affinity < 100 && nextAff >= 100;
        const secretNow = nextAff >= 80;
        const line =
          nextAff >= 100 && Math.random() < 0.6
            ? def.maxDialogue
            : def.dialogues[Math.floor(Math.random() * def.dialogues.length)];
        if (justMaxed) {
          soundEngine.playThunder(true);
        } else {
          soundEngine.playClick();
        }
        const memories = justMaxed
          ? [`${nowTime()} 好感圆满！缔结【${def.maxTitle}】！`, ...st.memories].slice(0, 8)
          : st.memories;
        set({
          npcs: {
            ...s.npcs,
            [id]: {
              ...st,
              affinity: nextAff,
              unlockedSecret: st.unlockedSecret || secretNow,
              memories,
            },
          },
          ...(justMaxed
            ? {
                logs: [
                  makeLog(
                    `✦ 与【${def.name}】好感圆满（100/100），缔结【${def.maxTitle}】！请前往领取至交信物【${def.keepsakeName}】！`,
                    'breakthrough'
                  ),
                  ...s.logs,
                ].slice(0, 40),
              }
            : {}),
        });
        return justMaxed
          ? `✦ 与【${def.name}】好感圆满！${def.name}：“${def.maxDialogue}”`
          : `${def.name}：“${line}”`;
      },

      giftNpc: (id) => {
        const s = get();
        const def = CORE_NPCS.find((n) => n.id === id);
        if (!def) return { ok: false, msg: '未知人物' };
        const st = s.npcs?.[id] ?? { affinity: 10, unlockedSecret: false, memories: [] };
        if (st.affinity >= 100) {
          return { ok: false, msg: `与【${def.name}】已结生死至交（满好感），无需再破费灵石！` };
        }
        if (s.stones < 25) return { ok: false, msg: '备礼拜访需消耗 25 灵石' };
        const nextAff = Math.min(100, st.affinity + 18);
        const justUnlockedSecret = !st.unlockedSecret && nextAff >= 80;
        const justMaxed = st.affinity < 100 && nextAff >= 100;
        if (justMaxed) {
          soundEngine.playThunder(true);
        } else {
          soundEngine.playEpicLoot();
        }

        const memories = [...st.memories];
        if (justMaxed) {
          memories.unshift(`${nowTime()} 好感圆满，与你缔结【${def.maxTitle}】！`);
        } else if (justUnlockedSecret) {
          memories.unshift(`${nowTime()} 敞开心扉，向你吐露了隐藏多年的秘密`);
        } else {
          memories.unshift(`${nowTime()} 收到你的厚礼，好感大增`);
        }

        // Bonus small return gift from Gu Changsheng!
        const extraHeal = id === 'gu_changsheng' && nextAff >= 40 ? 1 : 0;

        set({
          stones: s.stones - 25,
          healPills: s.healPills + extraHeal,
          npcs: {
            ...s.npcs,
            [id]: {
              ...st,
              affinity: nextAff,
              unlockedSecret: st.unlockedSecret || justUnlockedSecret,
              memories: memories.slice(0, 8),
            },
          },
          logs: [
            makeLog(
              justMaxed
                ? `✦ 与【${def.name}】好感圆满（100/100），缔结【${def.maxTitle}】！可领取至交信物【${def.keepsakeName}】！`
                : justUnlockedSecret
                  ? `【${def.name}】好感达到 80，向你吐露了隐藏秘密！`
                  : `赠礼【${def.name}】，好感度升至 ${nextAff}${extraHeal ? '（回赠回春丹×1）' : ''}。`,
              justMaxed ? 'breakthrough' : justUnlockedSecret ? 'epic' : 'loot'
            ),
            ...s.logs,
          ].slice(0, 40),
        });
        return {
          ok: true,
          msg: justMaxed
            ? `✦ 与【${def.name}】好感圆满！缔结【${def.maxTitle}】，快领取专属信物吧！`
            : justUnlockedSecret
              ? `✦ 解锁【${def.name}】隐藏秘密！`
              : `【${def.name}】十分欣喜，好感度 +18${extraHeal ? '，顺手回赠回春丹×1' : ''}！`,
        };
      },

      claimNpcMaxGift: (id) => {
        const s = get();
        const def = CORE_NPCS.find((n) => n.id === id);
        if (!def) return { ok: false, msg: '未知人物' };
        const st = s.npcs?.[id];
        if (!st || st.affinity < 100) return { ok: false, msg: '需好感度达到 100 方可领取至交信物' };
        if (st.claimedMaxGift) return { ok: false, msg: `已珍藏【${def.keepsakeName}】` };

        soundEngine.playThunder(true);
        const patch: Partial<GameState> = {};
        let rewardText = def.keepsakeRewardDesc;

        if (id === 'gu_changsheng') {
          patch.breakPills = s.breakPills + 2;
          patch.healPills = s.healPills + 5;
        } else if (id === 'liu_qingshuang') {
          const { npcSummary } = computeStats(s);
          const item = generateArtifact(s.realmId + 1, s.luckLevel + npcSummary.qianLuckBonus + 8, 'immortal');
          patch.inventory = [item, ...s.inventory].slice(0, 36);
          patch.recentDrop = item;
          patch.breakPills = s.breakPills + 1;
          rewardText = `仙品法宝【${item.name}】+ 破境丹×1`;
        } else if (id === 'chen_elder') {
          patch.sweeperPoints = Math.min(100, s.sweeperPoints + 50);
          patch.breakPills = s.breakPills + 2;
        } else if (id === 'su_linger') {
          patch.herbs = s.herbs + 40;
          patch.healPills = s.healPills + 4;
        } else if (id === 'qian_wanguan') {
          patch.stones = s.stones + 800;
          patch.ores = s.ores + 30;
        }

        set({
          ...patch,
          npcs: {
            ...s.npcs,
            [id]: {
              ...st,
              claimedMaxGift: true,
              memories: [`${nowTime()} 获赠至交信物【${def.keepsakeName}】（${rewardText}）`, ...st.memories].slice(0, 8),
            },
          },
          logs: [
            makeLog(
              `✦ 缔结【${def.maxTitle}】！获【${def.name}】赠予至交信物【${def.keepsakeName}】：${rewardText}！`,
              'breakthrough'
            ),
            ...s.logs,
          ].slice(0, 40),
        });
        const achPatch = evaluateAchievements(get());
        if (achPatch) set(achPatch);

        return { ok: true, msg: `✦ 获赠【${def.keepsakeName}】：${rewardText}！` };
      },

      resolveEncounter: (choiceIndex) => {
        const s = get();
        const ev = s.pendingEncounter;
        if (!ev) return '';
        const choice = ev.choices[choiceIndex] ?? ev.choices[0];
        const { realm, qiPerSec } = computeStats(s);
        const tierMult = ev.tier === 'legendary' ? 2.2 : ev.tier === 'rare' ? 1.45 : 1;

        let resultMsg = '';
        const patch: Partial<GameState> = { pendingEncounter: null, encounterTick: 0 };

        if (choice.outcomeType === 'qi') {
          const gain = Math.round(qiPerSec * 38 * tierMult);
          patch.qi = Math.min(realm.qiRequired, s.qi + gain);
          resultMsg = `顿悟大道，修为暴涨 +${gain}！`;
          soundEngine.playMeditate();
        } else if (choice.outcomeType === 'stones') {
          const gain = Math.round((80 + s.realmId * 60) * tierMult);
          patch.stones = s.stones + gain;
          resultMsg = `满载而归，获灵石 +${gain}！`;
          soundEngine.playClick();
        } else if (choice.outcomeType === 'herb_ore') {
          patch.herbs = s.herbs + Math.round(4 * tierMult);
          patch.ores = s.ores + Math.round(4 * tierMult);
          resultMsg = `采得灵草×${Math.round(4 * tierMult)}、玄铁矿×${Math.round(4 * tierMult)}！`;
          soundEngine.playClick();
        } else if (choice.outcomeType === 'pill') {
          patch.breakPills = s.breakPills + 1;
          patch.healPills = s.healPills + 2;
          resultMsg = `收获【破境丹】×1 与【回春丹】×2！`;
          soundEngine.playEpicLoot();
        } else if (choice.outcomeType === 'heal_pills') {
          patch.healPills = s.healPills + 4;
          resultMsg = `获赠疗伤圣药【回春丹】×4！`;
          soundEngine.playMeditate();
        } else if (choice.outcomeType === 'fish_rare') {
          const rarePool = FISH_CODEX.filter((f) => f.rarity === 'mystic' || f.rarity === 'immortal');
          const caught = rarePool[Math.floor(Math.random() * rarePool.length)] ?? FISH_CODEX[FISH_CODEX.length - 1];
          patch.stones = s.stones + caught.stoneValue;
          if (!(s.fishCodex ?? []).includes(caught.id)) {
            patch.fishCodex = [...(s.fishCodex ?? []), caught.id];
          }
          resultMsg = `用旧竹竿一杆钓起稀世奇珍【${caught.name}】，图鉴已点亮！`;
          soundEngine.playEpicLoot();
        } else if (choice.outcomeType === 'sweeper_legacy') {
          patch.sweeperPoints = Math.min(100, (s.sweeperPoints ?? 0) + 35);
          resultMsg = `得古仙指点，后山扫地传承进度 +35%！`;
          soundEngine.playEpicLoot();
        } else if (choice.outcomeType === 'story_chain_next') {
          const nextStage = Math.min(3, (s.storyChainStage ?? 0) + 1);
          patch.storyChainStage = nextStage;
          if (nextStage >= 3) {
            const drop = generateArtifact(s.realmId + 2, s.luckLevel + 5, 'immortal');
            patch.inventory = [drop, ...s.inventory].slice(0, 36);
            patch.recentDrop = drop;
            resultMsg = `【古盒残卷传承圆满】全属性永久 +25%，并获仙品重宝【${drop.name}】！`;
            soundEngine.playThunder(true);
          } else {
            resultMsg = `【古盒残卷】传承推进至 ${nextStage}/3 幕！静待下一幕机缘。`;
            soundEngine.playEpicLoot();
          }
        } else {
          const minR = ev.tier === 'legendary' ? 'mystic' : 'spirit';
          const drop = generateArtifact(s.realmId + 1, s.luckLevel + 2, minR);
          patch.inventory = [drop, ...s.inventory].slice(0, 36);
          patch.recentDrop = drop;
          resultMsg = `得${RARITY_META[drop.rarity].label}法宝【${drop.name}】！`;
          soundEngine.playEpicLoot();
        }

        patch.logs = [makeLog(`【奇遇·${ev.title}】${resultMsg}`, 'epic'), ...s.logs].slice(0, 40);
        set(patch);
        const achPatch = evaluateAchievements(get());
        if (achPatch) set(achPatch);
        return resultMsg;
      },

      equipItem: (itemId) => {
        const s = get();
        const item = s.inventory.find((i) => i.id === itemId);
        if (!item) return;
        const current = s.equipped[item.slot];
        const nextInv = s.inventory.filter((i) => i.id !== itemId);
        if (current) nextInv.unshift(current);
        soundEngine.playClick();
        set({
          equipped: { ...s.equipped, [item.slot]: item },
          inventory: nextInv,
        });
      },

      toggleLockItem: (itemId) => {
        const s = get();
        soundEngine.playClick();
        set({
          inventory: s.inventory.map((i) => (i.id === itemId ? { ...i, locked: !i.locked } : i)),
        });
      },

      sellItem: (itemId) => {
        const s = get();
        const item = s.inventory.find((i) => i.id === itemId);
        if (!item || item.locked) return 0;
        const price = RARITY_META[item.rarity].sellPrice + Math.round(item.power * 0.05);
        soundEngine.playClick();
        set({
          inventory: s.inventory.filter((i) => i.id !== itemId),
          stones: s.stones + price,
          logs: [makeLog(`坊市售出【${item.name}】，获灵石 +${price}。`, 'loot'), ...s.logs].slice(0, 40),
        });
        return price;
      },

      sellByRarity: (maxRarity) => {
        const s = get();
        const order = ['common', 'spirit', 'mystic', 'immortal'];
        const maxIdx = order.indexOf(maxRarity);
        let gained = 0;
        let count = 0;
        const kept: ArtifactItem[] = [];
        s.inventory.forEach((item) => {
          if (!item.locked && order.indexOf(item.rarity) <= maxIdx) {
            gained += RARITY_META[item.rarity].sellPrice + Math.round(item.power * 0.05);
            count += 1;
          } else {
            kept.push(item);
          }
        });
        if (count > 0) {
          soundEngine.playClick();
          set({
            inventory: kept,
            stones: s.stones + gained,
            logs: [makeLog(`批量售出 ${count} 件闲置法宝，获灵石 +${gained}！`, 'loot'), ...s.logs].slice(0, 40),
          });
        }
        return { count, gained };
      },

      autoEquipBest: () => {
        const s = get();
        const nextEquipped = { ...s.equipped };
        let nextInv = [...s.inventory];

        ALL_EQUIP_SLOTS.forEach((slot) => {
          const candidates = nextInv.filter((i) => i.slot === slot);
          if (candidates.length === 0) return;
          candidates.sort((a, b) => b.power - a.power);
          const best = candidates[0];
          const cur = nextEquipped[slot];
          if (!cur || best.power > cur.power) {
            nextInv = nextInv.filter((i) => i.id !== best.id);
            if (cur) nextInv.push(cur);
            nextEquipped[slot] = best;
          }
        });

        soundEngine.playClick();
        set({ equipped: nextEquipped, inventory: nextInv });
      },

      meltTrash: () => {
        const s = get();
        let gained = 0;
        const kept: ArtifactItem[] = [];
        s.inventory.forEach((item) => {
          if (item.rarity === 'immortal' || item.locked) {
            kept.push(item);
          } else {
            gained += RARITY_META[item.rarity].sellPrice;
          }
        });
        if (gained > 0) {
          soundEngine.playClick();
          set({
            inventory: kept,
            stones: s.stones + gained,
            logs: [makeLog(`熔炼闲置法宝，提炼灵石 +${gained}。`, 'loot'), ...s.logs].slice(0, 40),
          });
        }
        return gained;
      },

      setAutoMeltFilter: (filter) => {
        soundEngine.playClick();
        set({ autoMeltFilter: filter });
      },

      reforgeAffix: (slot) => {
        const s = get();
        const item = s.equipped[slot];
        if (!item) return { ok: false, msg: '该槽位尚未穿戴法宝' };
        if (s.ores < 3 || s.stones < 80) {
          return { ok: false, msg: '洗炼词条需消耗 玄铁矿×3 与 灵石×80' };
        }
        const candidates = AFFIX_POOL.filter((a) => a.id !== item.affix?.id);
        const picked = candidates[Math.floor(Math.random() * candidates.length)] ?? AFFIX_POOL[0];
        const nextItem: ArtifactItem = {
          ...item,
          affix: picked,
          power: item.affix ? item.power : item.power + 45,
        };
        soundEngine.playEpicLoot();
        set({
          ores: s.ores - 3,
          stones: s.stones - 80,
          equipped: { ...s.equipped, [slot]: nextItem },
          logs: [
            makeLog(`🎲 洗炼成功！【${nextItem.name}】觉醒新词条「${picked.name}」（${picked.desc}）！`, 'epic'),
            ...s.logs,
          ].slice(0, 40),
        });
        return { ok: true, msg: `洗炼成功：【${nextItem.name}】→ 词条「${picked.name}」！` };
      },

      upgradeCave: (type) => {
        const s = get();
        const level = type === 'array' ? s.arrayLevel : type === 'sword' ? s.swordLevel : s.luckLevel;
        const cost = getUpgradeCost(type, level);
        if (s.stones < cost) return false;
        soundEngine.playMeditate();
        const patch =
          type === 'array'
            ? { arrayLevel: s.arrayLevel + 1 }
            : type === 'sword'
              ? { swordLevel: s.swordLevel + 1 }
              : { luckLevel: s.luckLevel + 1 };
        const label = type === 'array' ? '聚灵阵' : type === 'sword' ? '剑意淬炼' : '灵眼寻宝';
        set({
          ...patch,
          stones: s.stones - cost,
          logs: [makeLog(`消耗灵石 ${cost}，【${label}】升至 ${level + 1} 重。`, 'normal'), ...s.logs].slice(0, 40),
        });
        return true;
      },

      craftPill: (type, count = 1) => {
        const s = get();
        const { realm, qiPerSec, gridBonus, npcSummary } = computeStats(s);
        const bonusChance = Math.min(
          0.95,
          gridBonus.bonusAlchemyChance +
            npcSummary.guAlchemyBonus +
            ((s.destinies ?? []).includes('alchemy_god') ? 0.25 : 0)
        );
        const daoMult = s.daoPath === 'alchemy' ? 2 : 1;

        const herbPerBatch = type === 'break' ? 5 : type === 'heal' ? 2 : 3;
        const stonePerBatch = type === 'break' ? 40 : 0;

        const maxByHerbs = Math.floor(s.herbs / herbPerBatch);
        const maxByStones = stonePerBatch > 0 ? Math.floor(s.stones / stonePerBatch) : Infinity;
        const maxAffordable = Math.min(maxByHerbs, maxByStones);
        const reqBatches = Math.max(1, Math.floor(count));
        const batches = Math.min(reqBatches, maxAffordable);

        if (batches <= 0) {
          return { ok: false, batches: 0, output: 0, bonusProcs: 0 };
        }

        let totalUnits = 0;
        let bonusProcs = 0;
        for (let i = 0; i < batches; i++) {
          const proc = Math.random() < bonusChance ? 2 : 1;
          if (proc > 1) bonusProcs += 1;
          totalUnits += daoMult * proc;
        }

        const herbCost = herbPerBatch * batches;
        const stoneCost = stonePerBatch * batches;
        const procTag =
          bonusProcs > 0
            ? batches > 1
              ? `（${bonusProcs} 炉丹火双成！）`
              : '（丹火双成！）'
            : '';

        if (type === 'break') {
          const output = totalUnits;
          soundEngine.playEpicLoot();
          set({
            herbs: s.herbs - herbCost,
            stones: s.stones - stoneCost,
            breakPills: s.breakPills + output,
            logs: [
              makeLog(`丹炉清香四溢，开炉 ${batches} 次炼成【破境丹】×${output}${procTag}`, 'loot'),
              ...s.logs,
            ].slice(0, 40),
          });
          return { ok: true, batches, output, bonusProcs };
        } else if (type === 'heal') {
          const output = 3 * totalUnits;
          soundEngine.playMeditate();
          set({
            herbs: s.herbs - herbCost,
            healPills: s.healPills + output,
            logs: [
              makeLog(`丹香袅袅，开炉 ${batches} 次炼成【回春丹】×${output}${procTag}`, 'loot'),
              ...s.logs,
            ].slice(0, 40),
          });
          return { ok: true, batches, output, bonusProcs };
        } else {
          const qiGain = Math.round(qiPerSec * 45 * totalUnits);
          soundEngine.playMeditate();
          set({
            herbs: s.herbs - herbCost,
            qi: Math.min(realm.qiRequired, s.qi + qiGain),
            logs: [
              makeLog(`炼服【凝气丹】×${batches} 炉，周天运转，修为精进 +${qiGain}${procTag}`, 'loot'),
              ...s.logs,
            ].slice(0, 40),
          });
          return { ok: true, batches, output: qiGain, bonusProcs };
        }
      },

      useHealPill: () => {
        const s = get();
        const { maxHp } = computeStats(s);
        if (s.healPills <= 0 || s.playerHp >= maxHp) return false;
        const healAmt = Math.round(maxHp * 0.55);
        const alchemyLv = s.daoPath === 'alchemy' ? s.daoPathLevels?.alchemy ?? 1 : 0;
        const triggerFury = alchemyLv >= 3;
        soundEngine.playMeditate();
        set({
          healPills: s.healPills - 1,
          playerHp: Math.min(maxHp, s.playerHp + healAmt),
          recoverTimer: 0,
          defeatReport: null,
          ...(triggerFury ? { pillFuryTimer: 8 } : {}),
          healEvent: { seq: (s.healEvent?.seq ?? 0) + 1, amount: healAmt },
          logs: [
            makeLog(
              triggerFury
                ? `吞服【回春丹】，回复气血 +${healAmt}，触发丹修【药威】8秒攻击 +30%！`
                : `吞服【回春丹】，生机涌动，回复气血 +${healAmt}！`,
              'loot'
            ),
            ...s.logs,
          ].slice(0, 40),
        });
        return true;
      },

      toggleAutoHeal: () => {
        soundEngine.playClick();
        set((s) => ({ autoHeal: !s.autoHeal }));
      },

      toggleMute: () => {
        const next = !get().muted;
        soundEngine.setMuted(next);
        if (!next && get().bgmVolume > 0.01) soundEngine.startBgm();
        set({ muted: next });
      },

      setAudioVolumes: (bgm, sfx) => {
        soundEngine.setVolumes(bgm, sfx);
        set({ bgmVolume: bgm, sfxVolume: sfx });
      },

      setBarOpacity: (opacity) => {
        set({ barOpacity: Math.max(0.55, Math.min(1, opacity)) });
      },

      setBarAnchor: (anchor) => {
        soundEngine.playClick();
        set({ barAnchor: anchor });
        window.electronAPI?.setBarOptions?.({ anchor }).catch(() => {});
      },

      setBarScale: (scale) => {
        soundEngine.playClick();
        set({ barScale: scale });
        window.electronAPI?.setBarOptions?.({ scale }).catch(() => {});
      },

      setBarDisplayIndex: (index) => {
        soundEngine.playClick();
        set({ barDisplayIndex: index });
        window.electronAPI?.setBarOptions?.({ displayIndex: index }).catch(() => {});
      },

      setBarClickThrough: (enabled) => {
        set({ barClickThrough: enabled });
        window.electronAPI?.setClickThrough?.(enabled).catch(() => {});
      },

      setDaoName: (name) => {
        const cleaned = name.trim().slice(0, 12) || '青云散人';
        soundEngine.playClick();
        set({ daoName: cleaned });
      },

      setCultivatorGender: (gender) => {
        soundEngine.playClick();
        set({ cultivatorGender: gender });
      },

      setLocale: (locale) => {
        soundEngine.playClick();
        set({ locale });
      },

      openUnlockModal: () => {
        soundEngine.playClick();
        set({ showUnlockModal: true });
      },

      closeUnlockModal: () => {
        soundEngine.playClick();
        set({ showUnlockModal: false });
      },

      activateFullEdition: (code) => {
        if (!verifyActivationCode(code)) {
          return { ok: false, msg: '激活码无效，请核对后重试（支持区分大小写忽略）' };
        }
        soundEngine.playThunder(true);
        const s = get();
        set({
          fullUnlocked: true,
          showUnlockModal: false,
          logs: [
            makeLog('✦ 仙缘圆满！《桌面修仙录》完整版已永久激活，50 重秘境与 14 重境界全面开启！', 'breakthrough'),
            ...s.logs,
          ].slice(0, 40),
        });
        return { ok: true, msg: '✦ 完整版激活成功！已保留全部修为存档，尽情破境飞升吧！' };
      },

      claimOnboardingStep: () => {
        const s = get();
        const step = s.onboardingStep;
        if (step === 0) {
          soundEngine.playEpicLoot();
          set({ stones: s.stones + 40, onboardingStep: 1 });
          return '新手指引(1/5)完成：获灵石 +40！';
        }
        if (step === 1) {
          soundEngine.playEpicLoot();
          set({ healPills: s.healPills + 2, onboardingStep: 2 });
          return '新手指引(2/5)完成：获回春丹 ×2！';
        }
        if (step === 2) {
          soundEngine.playEpicLoot();
          set({ stones: s.stones + 80, onboardingStep: 3 });
          return '新手指引(3/5)完成：获灵石 +80！';
        }
        if (step === 3) {
          soundEngine.playEpicLoot();
          set({ breakPills: s.breakPills + 1, onboardingStep: 4 });
          return '新手指引(4/5)完成：获破境丹 ×1！';
        }
        if (step === 4) {
          soundEngine.playThunder(true);
          set({ stones: s.stones + 120, onboardingStep: 5 });
          return '✦ 新手指引全部完成！获灵石 +120，仙途海阔凭鱼跃！';
        }
        return '';
      },

      exportSaveString: () => {
        const raw = localStorage.getItem('desktop-xiuxian-save-v1') ?? '{}';
        return btoa(unescape(encodeURIComponent(raw)));
      },

      importSaveString: (encoded) => {
        try {
          const decoded = decodeURIComponent(escape(atob(encoded)));
          const parsed = JSON.parse(decoded);
          if (!parsed || !parsed.state) {
            return { ok: false, msg: '存档码格式无效' };
          }
          localStorage.setItem('desktop-xiuxian-save-v1', decoded);
          set({ ...INITIAL_STATE, ...parsed.state, lastSavedAt: Date.now() });
          return { ok: true, msg: '存档导入成功！已恢复仙途进度！' };
        } catch {
          return { ok: false, msg: '存档码解析失败，请确认完整复制' };
        }
      },

      dismissAchievement: () => set({ recentAchievement: null }),

      dismissOfflineReport: () => set({ offlineReport: null }),

      dismissDefeatReport: () => set({ defeatReport: null }),

      startFocus: (minutes) => {
        const mins = Math.max(1, Math.min(120, Math.round(minutes)));
        const s = get();
        soundEngine.playMeditate();
        set({
          focusActive: true,
          focusDurationMin: mins,
          focusEndsAt: Date.now() + mins * 60_000,
          focusReport: null,
          logs: [
            makeLog(`⏳ 开启【闭关专注 · ${mins} 分钟】，期间吐纳 +25%，出关必获大道顿悟！`, 'loot'),
            ...s.logs,
          ].slice(0, 40),
        });
      },

      cancelFocus: () => {
        const s = get();
        if (!s.focusActive) return;
        soundEngine.playClick();
        set({
          focusActive: false,
          focusEndsAt: null,
          logs: [makeLog('提前结束闭关，重归红尘。', 'normal'), ...s.logs].slice(0, 40),
        });
      },

      checkFocusComplete: () => {
        const s = get();
        if (!s.focusActive || !s.focusEndsAt || Date.now() < s.focusEndsAt) return;
        const { realm, qiPerSec } = computeStats(s);
        const mins = s.focusDurationMin || 25;
        const slackLv9 = s.daoPath === 'slacking' && (s.daoPathLevels?.slacking ?? 1) >= 9 ? 1.5 : 1;
        const qiGain = Math.round(qiPerSec * mins * 24 * slackLv9);
        const stoneGain = Math.round((45 + s.realmId * 30) * (mins / 15) * slackLv9);
        const pillGain = mins >= 45 ? 2 : mins >= 25 ? 1 : 0;
        const nextTotal = (s.focusCompletedCount ?? 0) + 1;

        soundEngine.playThunder(true);
        set({
          focusActive: false,
          focusEndsAt: null,
          focusCompletedCount: nextTotal,
          qi: Math.min(realm.qiRequired, s.qi + qiGain),
          stones: s.stones + stoneGain,
          breakPills: s.breakPills + pillGain,
          focusReport: {
            minutes: mins,
            qiGain,
            stoneGain,
            pillGain,
            totalCount: nextTotal,
          },
          logs: [
            makeLog(
              `✦ 闭关 ${mins} 分钟圆满破关！大道顿悟修为 +${qiGain}、灵石 +${stoneGain}${pillGain > 0 ? `、破境丹 ×${pillGain}` : ''}！`,
              'breakthrough'
            ),
            ...s.logs,
          ].slice(0, 40),
        });
      },

      dismissFocusReport: () => set({ focusReport: null }),

      chooseDestiny: (id) => {
        const s = get();
        const def = DESTINY_TALENTS.find((d) => d.id === id);
        if (!def) return { ok: false, msg: '未知天命词条' };
        if ((s.destinies ?? []).includes(id)) {
          set({ pendingDestinyChoices: [] });
          return { ok: false, msg: '已领悟该逆天改命' };
        }
        soundEngine.playThunder(true);
        const nextDestinies = [...(s.destinies ?? []), id];
        set({
          destinies: nextDestinies,
          pendingDestinyChoices: [],
          logs: [makeLog(`✦ 逆天改命成功！觉醒本命天道【${def.name}】（${def.desc}）！`, 'breakthrough'), ...s.logs].slice(
            0,
            40
          ),
        });
        return { ok: true, msg: `✦ 觉醒逆天改命【${def.name}】！` };
      },

      buyMerchantItem: (kind) => {
        const s = get();
        const offer = s.merchantOffer;
        if (!offer || Date.now() > offer.expiresAt) {
          set({ merchantOffer: null });
          return { ok: false, msg: '云游仙商已经驾云离去了！' };
        }
        if (kind === 'artifact') {
          if (offer.boughtArtifact) return { ok: false, msg: '该法宝已售罄' };
          if (s.stones < offer.artifactPrice) return { ok: false, msg: `灵石不足（需 ${offer.artifactPrice} 灵石）` };
          soundEngine.playEpicLoot();
          set({
            stones: s.stones - offer.artifactPrice,
            inventory: [offer.artifact, ...s.inventory].slice(0, 36),
            recentDrop: offer.artifact,
            merchantOffer: { ...offer, boughtArtifact: true },
            logs: [
              makeLog(`🏮 在云游黑市购得${RARITY_META[offer.artifact.rarity].label}法宝【${offer.artifact.name}】！`, 'epic'),
              ...s.logs,
            ].slice(0, 40),
          });
          return { ok: true, msg: `购得【${offer.artifact.name}】并收入行囊！` };
        }
        if (kind === 'pill') {
          if (offer.boughtPill) return { ok: false, msg: '特惠丹药已售罄' };
          if (s.stones < offer.pillPrice) return { ok: false, msg: `灵石不足（需 ${offer.pillPrice} 灵石）` };
          soundEngine.playMeditate();
          set({
            stones: s.stones - offer.pillPrice,
            breakPills: s.breakPills + 2,
            merchantOffer: { ...offer, boughtPill: true },
            logs: [makeLog(`🏮 在云游黑市半价购得【破境丹 ×2】！`, 'loot'), ...s.logs].slice(0, 40),
          });
          return { ok: true, msg: '购得特惠破境丹 ×2！' };
        }
        if (offer.boughtMat) return { ok: false, msg: '灵材礼包已售罄' };
        if (s.stones < offer.matPrice) return { ok: false, msg: `灵石不足（需 ${offer.matPrice} 灵石）` };
        soundEngine.playClick();
        set({
          stones: s.stones - offer.matPrice,
          herbs: s.herbs + 15,
          ores: s.ores + 12,
          merchantOffer: { ...offer, boughtMat: true },
          logs: [makeLog(`🏮 在云游黑市购得灵材大礼包（灵草×15 + 玄铁×12）！`, 'loot'), ...s.logs].slice(0, 40),
        });
        return { ok: true, msg: '购得灵草×15 + 玄铁×12！' };
      },

      dismissMerchant: () => set({ merchantOffer: null }),

      pokePet: () => {
        const s = get();
        if (!s.activePet) return { ok: false, text: '' };
        const now = Date.now();
        if (now - (s.lastPetPokeAt ?? 0) < 4000) {
          return { ok: false, text: '灵宠正在享受抚摸中~' };
        }
        const { realm, qiPerSec } = computeStats(s);
        const stoneBonus = Math.max(3, Math.round(4 + s.realmId * 3));
        const qiBonus = Math.max(5, Math.round(qiPerSec * 3));
        const quips = PET_QUIPS[s.activePet];
        const quip = quips[Math.floor(Math.random() * quips.length)] ?? '蹭蹭主人~';
        soundEngine.playMeditate();
        set({
          lastPetPokeAt: now,
          stones: s.stones + stoneBonus,
          qi: Math.min(realm.qiRequired, s.qi + qiBonus),
          petQuip: quip,
        });
        return { ok: true, text: `+${stoneBonus} 灵石 · +${qiBonus} 修为` };
      },

      resetSave: () => set({ ...INITIAL_STATE, lastSavedAt: Date.now() }),
    }),
    {
      name: 'desktop-xiuxian-save-v1',
      partialize: (state) => {
        const { battleEvent, enemyAttackEvent, healEvent, recentAchievement, defeatReport, barClickThrough, ...rest } = state;
        void barClickThrough;
        return rest;
      },
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        if (!state.equipped) {
          state.equipped = { ...INITIAL_STATE.equipped };
        } else {
          state.equipped = { ...INITIAL_STATE.equipped, ...state.equipped };
        }
        if (typeof state.playerHp !== 'number') state.playerHp = REALMS[state.realmId ?? 0]?.baseHp ?? 120;
        if (typeof state.healPills !== 'number') state.healPills = 3;
        if (typeof state.autoHeal !== 'boolean') state.autoHeal = false;
        if (typeof state.recoverTimer !== 'number') state.recoverTimer = 0;
        if (typeof state.monsterAtk !== 'number') state.monsterAtk = 8;
        if (typeof state.enemyAttackCount !== 'number') state.enemyAttackCount = 0;
        if (typeof state.ores !== 'number') state.ores = 2;
        if (typeof state.forgeCount !== 'number') state.forgeCount = 0;
        if (!Array.isArray(state.unlockedSkills)) state.unlockedSkills = ['qinglian'];
        if (!state.skillLevels) {
          state.skillLevels = { ...INITIAL_STATE.skillLevels };
        } else {
          state.skillLevels = { ...INITIAL_STATE.skillLevels, ...state.skillLevels };
        }
        if (!state.skillCooldowns) {
          state.skillCooldowns = { ...INITIAL_STATE.skillCooldowns };
        } else {
          state.skillCooldowns = { ...INITIAL_STATE.skillCooldowns, ...state.skillCooldowns };
        }
        if (!Array.isArray(state.skillLoadouts) || state.skillLoadouts.length !== 2) {
          const fallback = state.unlockedSkills.slice(0, 4);
          state.skillLoadouts = [fallback.length > 0 ? fallback : ['qinglian'], fallback.length > 0 ? [...fallback] : ['qinglian']];
        }
        if (state.activeLoadoutIndex !== 0 && state.activeLoadoutIndex !== 1) state.activeLoadoutIndex = 0;
        if (!state.enemyDebuffs) state.enemyDebuffs = { armorBreakTimer: 0, shockTimer: 0 };
        if (typeof state.taijiBuffTimer !== 'number') state.taijiBuffTimer = 0;
        if (typeof state.autoCastSkills !== 'boolean') state.autoCastSkills = true;
        if (!state.activeCraft) state.activeCraft = 'fishing';
        if (typeof state.craftProgress !== 'number') state.craftProgress = 0;
        if (!state.craftLevels) state.craftLevels = { fishing: 1, herbalism: 1, mining: 1 };
        if (!Array.isArray(state.ownedPets)) state.ownedPets = [];
        if (state.activePet === undefined) state.activePet = null;
        if (typeof state.towerFloor !== 'number') state.towerFloor = 0;
        if (typeof state.isTowerFight !== 'boolean') state.isTowerFight = false;
        if (!Array.isArray(state.unlockedAchievements)) state.unlockedAchievements = [];
        if (!Array.isArray(state.bossesDefeated)) state.bossesDefeated = [];
        if (typeof state.isBossFight !== 'boolean') state.isBossFight = false;
        if (typeof state.bossTimer !== 'number') state.bossTimer = 0;
        if (typeof state.encounterTick !== 'number') state.encounterTick = 0;
        if (typeof state.swordIntent !== 'number') state.swordIntent = 0;
        if (typeof state.burstTimer !== 'number') state.burstTimer = 0;
        if (!state.slackingMode) state.slackingMode = 'sleep';
        if (state.cloneSlackingMode === undefined) state.cloneSlackingMode = null;
        if (state.daoPath === undefined) state.daoPath = null;
        if (!state.daoPathLevels) {
          state.daoPathLevels = { ...INITIAL_STATE.daoPathLevels };
        } else {
          state.daoPathLevels = { ...INITIAL_STATE.daoPathLevels, ...state.daoPathLevels };
        }
        if (typeof state.pillFuryTimer !== 'number') state.pillFuryTimer = 0;
        if (typeof state.daoCastCounter !== 'number') state.daoCastCounter = 0;
        if (!Array.isArray(state.fishCodex)) state.fishCodex = [];
        if (typeof state.sweeperPoints !== 'number') state.sweeperPoints = 0;
        if (state.petQuip === undefined) state.petQuip = null;
        if (typeof state.gameSpeed !== 'number') state.gameSpeed = 1;
        if (!state.exploreRoute) state.exploreRoute = 'safe';
        if (!Array.isArray(state.caveGrid) || state.caveGrid.length !== 9) {
          state.caveGrid = [null, 'herb_field', null, null, 'spirit_array', null, null, null, null];
        }
        if (typeof state.storyChainStage !== 'number') state.storyChainStage = 0;
        if (typeof state.reincarnations !== 'number') state.reincarnations = 0;
        if (!Array.isArray(state.unlockedEndings)) state.unlockedEndings = [];
        if (!state.petStates) state.petStates = makeDefaultPetStates();
        if (!state.npcs) state.npcs = makeDefaultNpcs();
        if (typeof state.bgmVolume !== 'number') state.bgmVolume = 0.35;
        if (typeof state.sfxVolume !== 'number') state.sfxVolume = 0.7;
        if (typeof state.barOpacity !== 'number') state.barOpacity = 0.94;
        if (!state.barAnchor) state.barAnchor = 'bottom';
        if (![0.85, 1, 1.15].includes(state.barScale)) state.barScale = 1;
        if (typeof state.barDisplayIndex !== 'number') state.barDisplayIndex = 0;
        state.barClickThrough = false;
        if (typeof state.daoName !== 'string' || !state.daoName.trim()) state.daoName = '青云散人';
        if (state.cultivatorGender !== 'male' && state.cultivatorGender !== 'female') state.cultivatorGender = 'male';
        if (!Array.isArray(state.destinies)) state.destinies = [];
        if (!Array.isArray(state.pendingDestinyChoices)) state.pendingDestinyChoices = [];
        if (state.merchantOffer === undefined) state.merchantOffer = null;
        if (typeof state.isTreasureGoblin !== 'boolean') state.isTreasureGoblin = false;
        if (typeof state.goblinTimer !== 'number') state.goblinTimer = 0;
        if (typeof state.lastPetPokeAt !== 'number') state.lastPetPokeAt = 0;
        if (!state.autoMeltFilter) state.autoMeltFilter = 'off';
        if (typeof state.maxSingleHit !== 'number') state.maxSingleHit = 0;
        if (typeof state.totalPlaySeconds !== 'number') state.totalPlaySeconds = 0;
        if (typeof state.onboardingStep !== 'number') state.onboardingStep = 0;
        if (typeof state.focusActive !== 'boolean') state.focusActive = false;
        if (typeof state.focusDurationMin !== 'number') state.focusDurationMin = 25;
        if (typeof state.focusCompletedCount !== 'number') state.focusCompletedCount = 0;
        if (state.focusEndsAt === undefined) state.focusEndsAt = null;
        if (state.focusReport === undefined) state.focusReport = null;
        if (!SECRET_GROUNDS.some((g) => g.id === state.groundId)) state.groundId = SECRET_GROUNDS[0].id;

        soundEngine.setMuted(Boolean(state.muted));
        soundEngine.setVolumes(state.bgmVolume, state.sfxVolume);
        const elapsedSec = Math.floor((Date.now() - state.lastSavedAt) / 1000);
        if (elapsedSec >= 30) {
          const capped = Math.min(elapsedSec, 24 * 3600);
          const { realm, qiPerSec } = computeStats(state);
          const qiGain = Math.round(qiPerSec * capped * 0.5);
          const stoneGain = Math.round(capped * 0.4 * (1 + state.realmId * 0.5));
          state.qi = Math.min(realm.qiRequired, state.qi + qiGain);
          state.stones += stoneGain;
          const stories = [
            '顾长生在你闭关期间又把丹房熏黑了，不好意思地留了些灵石赔罪。',
            '柳清霜师姐路过你的洞府，见你气息沉稳，轻轻点了点头。',
            state.activePet
              ? `随行灵宠【${PETS.find((p) => p.id === state.activePet)?.name}】在灵田边打了个大盹，心情极好。`
              : '陈老头在山门前扫完落叶，顺手帮你挡下了路过的闹事小妖。',
          ];
          state.offlineReport = { seconds: capped, qiGain, stoneGain, stories };
          state.lastSavedAt = Date.now();
        }
      },
    }
  )
);
