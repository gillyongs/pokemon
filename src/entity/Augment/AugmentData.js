import { isBattlePlayerActive } from "./util/augmentUtils";
import { buildMutuallyExclusiveMap, isGimmickAugment, isGimmickAugmentBlocked } from "./util/augmentRules";
import { initAugmentRegistry } from "./util/augmentRegistry";
import { BATTLE_AUGMENTS } from "./list/battleAugments";
import { BUFF_AUGMENTS, PERMANENT_BUFF_AUGMENTS, PERMANENT_CURSE_AUGMENT } from "./list/buffAugments";
import { ITEM_AUGMENTS, SHOP_AUGMENTS } from "./list/itemShopAugments";
import { REPLACEMENT_AUGMENTS, createReplacementAugment, pickUniqueReplacementCandidate } from "./list/replacementAugments";
import { BEAR_POKEMON_NAMES, BEAR_DEX_NOS, createThreeBearsAugments } from "./special/threeBears";
import { SKILL_CHANGE_AUGMENTS } from "./list/skillChangeAugments";
import { SKILL_ENHANCE_AUGMENTS } from "./list/skillEnhanceAugments";
import { SMASH_DOWN_AUGMENTS, SMASH_DOWN_UPGRADE_CHAIN, getNextSmashDownUpgradeAugment } from "./special/smashDown";
import { STAT_SWAP_AUGMENTS } from "./special/statSwap";
import { ONCE_SPECIAL_ATTACK_AUGMENTS, ONCE_SPECIAL_ATTACK_SKILL_MAP, isOnceSpecialAttackAugment, getOnceSpecialAttackSkillName, getSingleOnceSpecialAttackSkills } from "./special/onceSpecialAttack";
import { ARCANE_SWORD_AUGMENTS, getArcaneSwordFullName, hasArcaneShadeSword, getArcaneSwordData } from "./special/arcaneSword";
import { ANVIL_STAT_AUGMENTS, hasAnvilStats, getAnvilStatsStatusDesc } from "./special/anvilStat";
import { POKEMON_SKILL_AUGMENTS, POKEMON_ABIL_AUGMENTS, POKEMON_AUGMENTS } from "./list/pokemonAugments";
import { SYNERGY_AUGMENTS, getRevolutionSuccessProbability, getRevolutionMultiplier, rollRevolutionResult } from "./list/synergyAugments";
import { NORMAL_AUGMENTS } from "./list/normalAugments";
import skillList from "../Skill/skillList";

export { findAugmentById } from "./util/augmentRegistry";
export { hasPokemonName } from "./util/augmentUtils";
export { getRevolutionSuccessProbability, getRevolutionMultiplier, rollRevolutionResult };
export { SMASH_DOWN_UPGRADE_CHAIN, getNextSmashDownUpgradeAugment };
export { ONCE_SPECIAL_ATTACK_SKILL_MAP, isOnceSpecialAttackAugment, getOnceSpecialAttackSkillName, getSingleOnceSpecialAttackSkills };
export { getArcaneSwordFullName, hasArcaneShadeSword, getArcaneSwordData };
export { hasAnvilStats, getAnvilStatsStatusDesc };

export { getSynergyThreshold, AUGMENT_SYNERGY_MAP, AUGMENT_LINKAGE_MAP, SYNERGY_STACK_FIELDS, extractSynergyStacks, restoreSynergyStacks, hasAnySynergyStack, hasSynergyStackOptions, getSynergiesForAugment, getLinkagesForAugment, isSynergyComponentAugment, isLinkageAugment, isCrossSynergyAugment, getAugmentSynergyInfo, syncPokemonSynergies } from "./util/synergy";

export { BEAR_POKEMON_NAMES, BEAR_DEX_NOS };

export { AUGMENT_TYPE, getAugmentType, isPermanentAugment, isReplacementAugment, isSkillAugment, isBattleAugment, isBuffAugment, isItemAugment, isShopAugment, isExclusiveAugment, DIFFICULTY_BASE_AUGMENT_SLOTS, getMaxAugmentSlots, getNormalAugmentCount, isAugmentSlotsFull, getBlockedAugmentIdsForPokemon, getGimmickFamily, isGimmickAugment, getPokemonGimmickFamilies, hasPokemonAnyGimmick, getTeamBlockedGimmickFamilies, isGimmickAugmentBlocked } from "./util/augmentRules";

export { TOP_RIGHT_BADGE_STYLES, isUltimateSkillAugment, getAugmentTopRightBadge, getAugmentSelDesc, getAugmentDisplayName, getAugmentStatusName, attachAugmentScreenTag, getAugmentScreenText, getAugmentLogModalText, getAugmentStatusModalText, getAugmentDesc } from "./util/augmentText";

const THREE_BEARS_AUGMENTS = createThreeBearsAugments(createReplacementAugment, pickUniqueReplacementCandidate);

// 포켓몬 교체 증강 ID 목록 (createReplacementAugment로 생성된 항목에서 자동 파생)
export const REPLACEMENT_AUGMENT_IDS = [...REPLACEMENT_AUGMENTS, ...THREE_BEARS_AUGMENTS].filter((aug) => aug.isReplacement).map((aug) => aug.id);

const DEFAULT_AUGMENT_WEIGHT = 100;

// 필드 위 포켓몬에게만 등장하는 증강 분류
const ACTIVE_ONLY_CATEGORIES = ["battle", "item", "shop"];

const getSkillAugmentTargetSkill = (aug) => {
  if (!Array.isArray(aug?.categories) || !aug.categories.includes("skill")) return null;
  const targetName = aug.replaceSkillName || aug.enhanceSkillName;
  return targetName ? skillList.search(targetName) : null;
};

const getDefaultSkillAugmentWeight = (aug) => {
  if (Array.isArray(aug?.categories) && aug.categories.includes("exclusive")) return 10000;
  const skill = getSkillAugmentTargetSkill(aug);
  if (!skill) return DEFAULT_AUGMENT_WEIGHT;
  if (skill.stype === "buf" || skill.stype === "natk") return 50;
  const skillType = skill.type;
  return (pokemon) => (pokemon?.type1 === skillType || pokemon?.type2 === skillType ? 70 : 25);
};

export const isStatusSkillAugment = (aug) => {
  if (!aug?.replaceSkillName) return false;
  const skill = getSkillAugmentTargetSkill(aug);
  return Boolean(skill && (skill.stype === "buf" || skill.stype === "natk"));
};

// weight/color 기본값 적용 + 일반 버프에 noFirst 적용 + 돌격조끼/기믹 증강 일괄 차단 래핑
const normalizeAugment = (aug) => {
  if (!aug) return aug;
  let normalized = aug.weight === undefined ? { ...aug, weight: getDefaultSkillAugmentWeight(aug) } : aug;
  if (normalized.color === undefined) {
    normalized = { ...normalized, color: null };
  }
  if (!normalized.permanent && Array.isArray(normalized.categories) && normalized.categories.includes("buff") && !normalized.noFirst) {
    normalized = { ...normalized, noFirst: true };
  }
  const blockAssaultVest = isStatusSkillAugment(normalized);
  const blockGimmick = isGimmickAugment(normalized);
  const requiredEnhanceSkill = normalized.enhanceSkillName;
  if (!blockAssaultVest && !blockGimmick && !requiredEnhanceSkill) return normalized;
  const origIsEligible = normalized.isEligible;
  return {
    ...normalized,
    isEligible: (pokemon, battle, team, options) => {
      if (blockAssaultVest && pokemon?.item === "돌격조끼") return false;
      if (blockGimmick && isGimmickAugmentBlocked(pokemon, normalized.id, battle, team)) return false;
      if (requiredEnhanceSkill && !pokemon?.hasSkill?.(requiredEnhanceSkill)) return false;
      return typeof origIsEligible !== "function" || origIsEligible(pokemon, battle, team, options);
    },
  };
};

const tagCategories = (list, categories) =>
  list.map((aug) => {
    const mergedCategories = Array.isArray(aug.categories) ? [...new Set([...aug.categories, ...categories])] : categories;
    const tagged = { ...aug, categories: mergedCategories };
    if (!categories.some((c) => ACTIVE_ONLY_CATEGORIES.includes(c))) {
      return tagged;
    }
    const origIsEligible = aug.isEligible;
    return {
      ...tagged,
      isEligible: (pokemon, battle, team, options) => {
        if (!isBattlePlayerActive(pokemon, battle)) return false;
        return typeof origIsEligible === "function" ? origIsEligible(pokemon, battle, team, options) : true;
      },
    };
  });

// 모든 증강들을 모아 registry에 등록한다 (순환참조방지)
export const AUGMENT_LIST = [...SYNERGY_AUGMENTS, ...NORMAL_AUGMENTS, ...STAT_SWAP_AUGMENTS, ...ARCANE_SWORD_AUGMENTS, ...ANVIL_STAT_AUGMENTS, ...tagCategories(SKILL_CHANGE_AUGMENTS, ["skill"]), ...tagCategories(SKILL_ENHANCE_AUGMENTS, ["skill"]), ...tagCategories(ONCE_SPECIAL_ATTACK_AUGMENTS, ["skill"]), ...tagCategories(SMASH_DOWN_AUGMENTS, ["skill"]), ...tagCategories(POKEMON_SKILL_AUGMENTS, ["skill", "exclusive"]), ...tagCategories(POKEMON_ABIL_AUGMENTS, ["exclusive"]), ...tagCategories(POKEMON_AUGMENTS, ["exclusive"]), ...REPLACEMENT_AUGMENTS, ...THREE_BEARS_AUGMENTS, ...tagCategories(BATTLE_AUGMENTS, ["battle"]), ...tagCategories(BUFF_AUGMENTS, ["buff"]), ...tagCategories(PERMANENT_BUFF_AUGMENTS, ["buff"]), ...tagCategories([PERMANENT_CURSE_AUGMENT], ["buff"]), ...tagCategories(ITEM_AUGMENTS, ["item"]), ...tagCategories(SHOP_AUGMENTS, ["shop"])].map(normalizeAugment);

initAugmentRegistry(AUGMENT_LIST);

// 단일 고정 타입 테라스탈 증강 ID 목록 (createFixedTerastalAugment로 생성된 항목에서 자동 파생)
const FIXED_TERASTAL_AUGMENT_IDS = AUGMENT_LIST.filter((aug) => aug?.fixedTeraType).map((aug) => aug.id);

// O(1) 상호 배타 조회 맵
export const MUTUALLY_EXCLUSIVE_MAP = buildMutuallyExclusiveMap(REPLACEMENT_AUGMENT_IDS, FIXED_TERASTAL_AUGMENT_IDS);
