import { findAugmentById } from "./augmentRegistry";

// 시너지 본체 ID -> 구성 부품 ID 목록 매핑
// 사용처: augmentRoll, PokemonAugment, battleStore, SampleInfoModal
export const AUGMENT_SYNERGY_MAP = {
  praiseTheSun: ["sunfireCape", "sunfireAegis", "aThousandBlazingSuns", "sunBreathing"],
  berserk: ["powerStrike", "ironWall", "dragonRoar"],
  mapleWarrior: ["sharpEyes", "haste", "hyperBody"],
  echoOfHero: ["threeSnails", "nimbleMoves", "recovery", "soulDice"],
  dragonDie: ["dragonSlayer", "dragonHunter", "dragonKiller"],
  breakTheSky: ["pacheonSingong", "yeokcheonGaemyeong", "heavenAndEarth", "standOnTheSky"],
  cheonmaGunrimbo: ["cheonmaPunch", "cheonmaSingong", "heavenlyDemonDescent", "cheonmaDeathBeam"],
  wujuStyle: ["lastManStanding", "lastSamurai", "lastWarrior"],
  mejaisSoulstealer: ["rabadonsDeathcap", "voidStaff", "ludensEcho"],
  practiceMakesCritical: ["infinityEdge", "bladeOfTheRuinedKing", "collector"],
  gamblingAddict: ["lifeIsOneShot", "allOrNothing", "revolution", "timeWizard"],
  giantAbsorption: ["thornmail", "warmogsArmor", "spiritVisage", "sunfireCape"],
  lostTechnologyCritical: ["specialSwordAndShield", "lostTechnologyBlizzard", "lostTechnologyPsychic", "lostTechnologyHyperBeam"],
  symphonyFor100Metronomes: ["metronome", "doubleMetronome", "tripleMetronome"],
  airmanGaTaosenai: ["mandoocornEndure", "butItRefused", "nothingHappened"],
  millenniumShield: ["holyElfBlessing", "giantSoldierOfStone", "waterOmotics"],
  superheatedGladius: ["salamandra", "flamingKatana", "aThousandBlazingSuns"],
  ekzahar: ["brionac", "gungnir", "trishula"],
  temmieArmor: ["strongestAttackFirst", "butItRefused", "annoyingDog"],
  justEasy: ["easyToDodge", "easyToBlock", "easyToSeeThrough"],
  somehowWorkOut: ["smallCuteCreature", "smallCuteCreature2", "smallCuteCreature3"],
  finalFusion: ["powerBond", "limiterRemoval", "futureFusion", "gworenda"],
  mandoksingun: ["mancheonhwau", "mandokbulchim", "muhyeongjidok", "godok"],
  timeRewind: ["swiftStrike", "oneShotIsEnough", "ryuuYoWagaTekiWoKurae"],
  firePunchHeIsGod: ["becomeFirePunch", "iWillBecomeFirePunch", "firePunchThreeTimes"],
  noHopeLeft: ["chaosThunderSword", "manilaClam", "cocytusBreath", "dragonSnivel"],
  thunderBreathing: ["thunderclapAndFlash", "thunderclapAndFlashSixfold", "thunderclapAndFlashGodspeed", "honoikazuchi"],
  sunBreathingThirteenthForm: ["breathingOfTheSun", "sunBreathing", "dragonSunHalo", "waltzFlash"],
  funJustice: ["tengaiShinsei", "meteor", "unstoppableForce"],
  hadAGoodTime: ["tigerSlash", "worthTheBullets", "huntTheTiger", "loseYourHead"],
  monolithFaith: ["graniteShield", "seismicShard", "brutalStrikes", "unstoppableForce"],
  adcFound: ["doransBlade", "doransRing", "doransShield", "doransBow", "doransHelm"],
};

// 시너지별 활성화 조건값 (기본 3)
const DEFAULT_SYNERGY_THRESHOLD = 3;
const SYNERGY_ACTIVATION_THRESHOLD = {}; // 아직 3이 아닌 시너지가 없어서 빈 값

// 시너지 활성화에 필요한 구성 증강 개수 반환 (기본 3개)
// 사용처: augmentRoll, SampleInfoModal
export const getSynergyThreshold = (synergyId) => {
  if (SYNERGY_ACTIVATION_THRESHOLD[synergyId] !== undefined) {
    return SYNERGY_ACTIVATION_THRESHOLD[synergyId];
  }
  return DEFAULT_SYNERGY_THRESHOLD;
};

// =============================================================================

// 라운드 간 누적 보존되는 시너지 스택 필드 목록 (내부 전용)
export const SYNERGY_STACK_FIELDS = [
  { synergyId: "dragonDie", key: "dragonKillCount", defaultValue: 0 },
  { synergyId: "mejaisSoulstealer", key: "mejaiStack", defaultValue: 0 },
  { synergyId: "practiceMakesCritical", key: "practiceCritStack", defaultValue: 0 },
  { synergyId: "giantAbsorption", key: "giantBonusHp", defaultValue: 0 },
  { synergyId: "airmanGaTaosenai", key: "airmanRemainCount", defaultValue: 20, restoreMode: "assign" },
  { synergyId: "justEasy", key: "justEasyCount", defaultValue: 0 },
  { synergyId: "sunBreathingThirteenthForm", key: "sunThirteenthStack", defaultValue: 0 },
];

// [시너지: 해의 호흡 제13형] 스택 증감 / 초기화 헬퍼
export const addSunThirteenthStack = (pokemon, delta = 1) => {
  if (!pokemon?.hasAugment?.("sunBreathingThirteenthForm") || !delta) return;
  const aug = pokemon.augments?.find((a) => a && a.id === "sunBreathingThirteenthForm");
  const nextStack = Math.max(0, Number(pokemon.sunThirteenthStack ?? aug?.sunThirteenthStack ?? 0) + delta);
  pokemon.sunThirteenthStack = nextStack;
  if (aug) aug.sunThirteenthStack = nextStack;
};

export const resetSunThirteenthStack = (pokemon) => {
  if (!pokemon?.hasAugment?.("sunBreathingThirteenthForm")) return;
  const aug = pokemon.augments?.find((a) => a && a.id === "sunBreathingThirteenthForm");
  pokemon.sunThirteenthStack = 0;
  if (aug) aug.sunThirteenthStack = 0;
};

// 증강/포켓몬 객체에서 시너지 누적 스택 6종 값 추출
// 사용처: AugmentCarryoverModal, battleStore
export const extractSynergyStacks = (source, fallback = null, { withDefaults = true } = {}) => {
  const result = {};
  SYNERGY_STACK_FIELDS.forEach(({ key, defaultValue }) => {
    const val = source?.[key] ?? fallback?.[key];
    result[key] = withDefaults ? (val ?? defaultValue) : val;
  });
  return result;
};

// 이월 데이터(savedAug)의 시너지 누적 스택을 포켓몬 객체에 선복원
// 사용처: battleStore
export const restoreSynergyStacks = (pokemon, savedAug) => {
  if (!pokemon || !savedAug) return;
  SYNERGY_STACK_FIELDS.forEach(({ key, restoreMode }) => {
    if (savedAug[key] === undefined) return;
    if (restoreMode === "assign") {
      pokemon[key] = Number(savedAug[key]);
    } else {
      pokemon[key] = Math.max(Number(pokemon[key] || 0), Number(savedAug[key] || 0));
    }
  });
};

// 포켓몬에 기본값과 다른 시너지 누적 스택이 하나라도 있는지 확인
// 사용처: AugmentCarryoverModal, battleStore
export const hasAnySynergyStack = (pokemon) => {
  if (!pokemon) return false;
  return SYNERGY_STACK_FIELDS.some(({ key, defaultValue }) => pokemon[key] !== undefined && pokemon[key] !== defaultValue);
};

// applyAugment options에 시너지 스택 복원 값이 포함되어 있는지 확인
// 사용처: PokemonAugment
export const hasSynergyStackOptions = (options) => {
  if (!options) return false;
  return SYNERGY_STACK_FIELDS.some(({ key }) => options[key] !== undefined);
};

// 특정 증강 ID가 속한 모든 시너지 ID 목록 반환 (시너지 본체 + 구성 부품)
// 사용처: augmentRules, augmentRoll
export const getSynergiesForAugment = (augId) => {
  if (!augId) return [];
  const synergies = [];
  for (const [buffId, requiredIds] of Object.entries(AUGMENT_SYNERGY_MAP)) {
    if (buffId === augId || (Array.isArray(requiredIds) && requiredIds.includes(augId))) {
      synergies.push(buffId);
    }
  }
  return synergies;
};

// 내부 헬퍼: 시너지 본체 증강 여부 (구성품/교차 판별에서 본체 제외용)
const isSynergyBody = (augment) => {
  if (!augment) return false;
  if (typeof augment === "object" && augment.synergy) return true;
  const id = typeof augment === "string" ? augment : augment.id;
  return Boolean(id && AUGMENT_SYNERGY_MAP[id]);
};

// 시너지를 구성하는 부품 증강 여부 판별 (본체 제외)
// 사용처: augmentRules, augmentRoll, AugmentSelectModal, AugmentPokemonPreviewModal, LogModal, SampleInfoModal
export const isSynergyComponentAugment = (augment) => {
  if (!augment) return false;
  const id = typeof augment === "string" ? augment : augment.id;
  if (!id) return false;
  if (isSynergyBody(augment)) return false;
  for (const requiredIds of Object.values(AUGMENT_SYNERGY_MAP)) {
    if (Array.isArray(requiredIds) && requiredIds.includes(id)) return true;
  }
  return false;
};

// 2개 이상의 시너지에 동시에 속하는 교차 시너지 부품 여부 판별
// 사용처: augmentRules
export const isCrossSynergyAugment = (augId) => {
  if (!augId || isSynergyBody(augId)) return false;
  return getSynergiesForAugment(augId).length >= 2;
};

// UI 툴팁/상세 표시용 시너지 정보(이름·설명·구성 증강 목록·임계치) 조회
// 사용처: AugmentSelectModal, AugmentStatusModal
export const getAugmentSynergyInfo = (augId) => {
  if (!augId) return null;
  const matches = [];
  for (const [buffId, requiredIds] of Object.entries(AUGMENT_SYNERGY_MAP)) {
    if (buffId === augId || requiredIds.includes(augId)) {
      const buffAugment = findAugmentById(buffId);
      const requiredAugments = requiredIds.map((id) => findAugmentById(id)).filter(Boolean);
      const threshold = getSynergyThreshold(buffId, requiredIds);
      matches.push({
        buffId,
        buffAugment,
        requiredIds,
        requiredAugments,
        threshold,
        title: buffAugment?.name || "시너지",
        desc: buffAugment?.desc || "",
        isBuffItself: buffId === augId,
      });
    }
  }
  if (matches.length === 0) return null;
  return {
    ...matches[0],
    synergies: matches,
  };
};

// 포켓몬의 보유 구성 증강 기준으로 시너지 자동 활성화 / 비활성화 동기화
// 사용처: PokemonAugment
export const syncPokemonSynergies = (pokemon, battle) => {
  if (!pokemon) return;

  Object.entries(AUGMENT_SYNERGY_MAP).forEach(([synergyId, requiredIds]) => {
    const existingAug = (pokemon.augments || []).find((a) => (typeof a === "string" ? a === synergyId : a.id === synergyId));
    if (existingAug?.isForced) {
      // testMode 등에서 직접 선택된 시너지는 조건 없이 무조건 활성화 유지
      return;
    }

    const threshold = getSynergyThreshold(synergyId, requiredIds);
    const ownedCount = requiredIds.filter((reqId) => pokemon.hasAugment(reqId)).length;
    const hasAllConditions = ownedCount >= threshold;
    const hasSynergyNow = Boolean(existingAug);

    if (hasAllConditions) {
      if (!hasSynergyNow) {
        const synergyAug = findAugmentById(synergyId);
        if (synergyAug) {
          const augObj = { ...synergyAug, id: synergyId, synergy: true };
          delete augObj.buf;
          delete augObj.curse;
          if (augObj.acquiredOrder === undefined) {
            pokemon._augmentCounter = (pokemon._augmentCounter || 0) + 1;
            augObj.acquiredOrder = pokemon._augmentCounter;
          }
          const stackField = SYNERGY_STACK_FIELDS.find((f) => f.synergyId === synergyId);
          if (stackField) {
            augObj[stackField.key] = Number(pokemon[stackField.key] ?? stackField.defaultValue);
          }
          if (!pokemon.augments) pokemon.augments = [];
          pokemon.augments.push(augObj);
          if (typeof augObj.onApply === "function") {
            augObj.onApply(pokemon, battle, {
              isHiddenGrant: true,
              isCarryover: true,
              ...extractSynergyStacks(pokemon),
            });
          }
        }
      }
    } else if (hasSynergyNow) {
      // 활성화 조건 불만족: 기존에 활성화되어 있었다면 비활성화 (제거만 하고 스택/중첩은 유지)
      pokemon.augments = (pokemon.augments || []).filter((a) => (typeof a === "string" ? a !== synergyId : a.id !== synergyId));
    }
  });
};
