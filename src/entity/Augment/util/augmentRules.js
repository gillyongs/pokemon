import { isMaxMoveAugment } from "../../Skill/DymaxMove";
import { isZMoveAugment } from "../../Skill/ZMove";
import { isTeraOrbItem, isDynamaxBandItem, isZCrystalItem, hasMegaCapability } from "../../Item";
import { getAugmentList, findAugmentById, getCategorySets } from "./augmentRegistry";
import { AUGMENT_SYNERGY_MAP, getSynergiesForAugment, getLinkagesForAugment, isCrossSynergyAugment } from "./synergy";
import { isSamePokemonRef, resolveTeamMembers } from "./augmentUtils";
import { STAT_SWAP_AUGMENT_IDS } from "../special/statSwap";

// 증강 객체 또는 문자열에서 ID 추출
export const getAugmentId = (augmentOrId) => (typeof augmentOrId === "string" ? augmentOrId : augmentOrId?.id) || "";

// =================================================================================================
// 1. 증강 성격 & 영구 여부 판별
// =================================================================================================

// 증강 기본 성격 상수 (상호 배타 4종)
export const AUGMENT_TYPE = {
  NORMAL: "normal",
  SYNERGY: "synergy",
  BUFF: "buff",
  CURSE: "curse",
};

// 증강 성격 판별 (우선순위: curse > synergy > buff > normal, 유효하지 않으면 null)
export const getAugmentType = (augment) => {
  if (!augment) return null;
  const isObj = typeof augment === "object";
  const id = getAugmentId(augment);
  const found = id ? findAugmentById(id) : null;

  if ((isObj && augment.curse) || found?.curse) return AUGMENT_TYPE.CURSE;
  if ((isObj && augment.synergy) || (id && Boolean(AUGMENT_SYNERGY_MAP[id])) || found?.synergy) return AUGMENT_TYPE.SYNERGY;
  if ((isObj && augment.buf) || found?.buf) return AUGMENT_TYPE.BUFF;
  return AUGMENT_TYPE.NORMAL;
};

// 라운드 이월 대상 영구 버프/저주 여부 판별
export const isPermanentAugment = (augment) => {
  if (!augment) return false;
  const type = getAugmentType(augment);
  if (type !== AUGMENT_TYPE.BUFF && type !== AUGMENT_TYPE.CURSE) return false;
  if (typeof augment === "object" && augment.permanent) return true;
  return Boolean(findAugmentById(getAugmentId(augment))?.permanent);
};

// =================================================================================================
// 2. 카테고리 판별
// =================================================================================================

// 교체 증강 여부 판별
export const isReplacementAugment = (augmentOrId) => getCategorySets().replacementIdSet.has(getAugmentId(augmentOrId));

// 기술 관련 증강 여부 판별 (다이기술·Z기술 포함)
export const isSkillAugment = (augmentOrId) => {
  const id = getAugmentId(augmentOrId);
  if (!id) return false;
  return getCategorySets().skillIdSet.has(id) || isMaxMoveAugment(id) || isZMoveAugment(id);
};

// 배틀(필드 포켓몬 전용) 증강 여부 판별
export const isBattleAugment = (augmentOrId) => getCategorySets().battleIdSet.has(getAugmentId(augmentOrId));

// 버프 증강(buffAugments) 여부 판별
export const isBuffAugment = (augmentOrId) => getCategorySets().buffIdSet.has(getAugmentId(augmentOrId));

// 아이템 지급 증강 여부 판별
export const isItemAugment = (augmentOrId) => getCategorySets().itemIdSet.has(getAugmentId(augmentOrId));

// 상점 증강 여부 판별
export const isShopAugment = (augmentOrId) => getCategorySets().shopIdSet.has(getAugmentId(augmentOrId));

// 특정 포켓몬/특성 전용 증강 여부 판별
export const isExclusiveAugment = (augmentOrId) => getCategorySets().exclusiveIdSet.has(getAugmentId(augmentOrId));

// =================================================================================================
// 3. 증강 슬롯 제한
// =================================================================================================

export const DIFFICULTY_BASE_AUGMENT_SLOTS = {
  이지: 3,
  노말: 4,
  하드: 5,
  테스트: 5,
};

// 난이도 기본 슬롯 + 포켓몬 추가 슬롯 합산 최대 슬롯 수 계산
export const getMaxAugmentSlots = (pokemon = null, battle = null) => {
  const difficulty = battle?.difficulty || "이지";
  const baseSlots = DIFFICULTY_BASE_AUGMENT_SLOTS[difficulty] ?? 3;
  const extraSlots = Math.max(0, Number(pokemon?.extraAugmentSlots || 0));
  return baseSlots + extraSlots;
};

// 포켓몬이 현재 보유 중인 일반 증강 개수 계산 (기술·전용 증강은 슬롯을 차지하지 않음)
export const getNormalAugmentCount = (pokemon = null) => {
  if (!pokemon || !Array.isArray(pokemon.augments)) return 0;
  return pokemon.augments.filter((a) => getAugmentType(a) === AUGMENT_TYPE.NORMAL && !isSkillAugment(a) && !isExclusiveAugment(a)).length;
};

// 포켓몬의 일반 증강 슬롯이 가득 찼는지 여부 판별
export const isAugmentSlotsFull = (pokemon = null, battle = null) => {
  if (!pokemon) return false;
  return getNormalAugmentCount(pokemon) >= getMaxAugmentSlots(pokemon, battle);
};

// =================================================================================================
// 4. 기믹(메가진화·Z기술·다이맥스·테라스탈) 증강 중복 차단 규칙
// =================================================================================================

// 증강이 속한 기믹 패밀리 반환 ("dynamax" | "zMove" | "terastal" | null)
export const getGimmickFamily = (augmentOrId) => {
  const id = getAugmentId(augmentOrId);
  if (!id) return null;
  if (id === "dynamax" || id === "dynamaxBand" || isMaxMoveAugment(id)) return "dynamax";
  if (isZMoveAugment(id)) return "zMove";
  if (id === "terastal" || id === "terastalOrb") return "terastal";
  const augObj = typeof augmentOrId === "object" ? augmentOrId : findAugmentById(id);
  if (augObj?.fixedTeraType) return "terastal";
  return null;
};

// 기믹 관련 증강 여부 판별
export const isGimmickAugment = (augmentOrId) => Boolean(getGimmickFamily(augmentOrId));

// 포켓몬이 보유/사용 중인 기믹 패밀리 집합 조회 (mega 포함)
export const getPokemonGimmickFamilies = (pokemon) => {
  const families = new Set();
  if (!pokemon) return families;
  const skills = pokemon.getBaseSkills ? pokemon.getBaseSkills() : pokemon.getSkills ? pokemon.getSkills() : [1, 2, 3, 4].map((n) => pokemon.skill?.[n]).filter(Boolean);

  if (hasMegaCapability(pokemon) || pokemon.uniqueKey === "0890-m" || pokemon.isEternamax || pokemon.hasAugment?.("eternamax")) {
    families.add("mega");
  }

  if (isZCrystalItem(pokemon.item) || isZCrystalItem(pokemon.originalItem) || skills.some((sk) => sk.feature?.isZMove) || (Array.isArray(pokemon.augments) && pokemon.augments.some((a) => isZMoveAugment(a)))) {
    families.add("zMove");
  }

  if (isDynamaxBandItem(pokemon.item) || isDynamaxBandItem(pokemon.originalItem) || pokemon.hasAugment?.("dynamaxBand") || pokemon.tempStatus?.dynamax > 0 || Boolean(pokemon.hasDynamaxed) || skills.some((sk) => sk.feature?.isMaxMove) || (Array.isArray(pokemon.augments) && pokemon.augments.some((a) => isMaxMoveAugment(a)))) {
    families.add("dynamax");
  }

  if (isTeraOrbItem(pokemon.item) || isTeraOrbItem(pokemon.originalItem) || pokemon.hasAugment?.("terastalOrb") || (Array.isArray(pokemon.augments) && pokemon.augments.some((a) => getGimmickFamily(a) === "terastal")) || Boolean(pokemon.isTera)) {
    families.add("terastal");
  }

  return families;
};

// 포켓몬이 어떤 기믹이든 하나 이상 보유·사용했는지 여부
export const hasPokemonAnyGimmick = (pokemon) => {
  if (!pokemon) return false;
  if (getPokemonGimmickFamilies(pokemon).size > 0) return true;
  return Boolean(pokemon.isGimmik);
};

// 팀원 보유(mega 제외) 및 이번 배틀/라운드 기믹 사용 기록 기준 차단 기믹 패밀리 집합 조회
export const getTeamBlockedGimmickFamilies = (pokemon, battle = null, team = null) => {
  const blockedFamilies = new Set();
  if (!pokemon) return blockedFamilies;

  const members = resolveTeamMembers(pokemon, battle, team);
  members.forEach((member) => {
    if (!member || isSamePokemonRef(member, pokemon)) return;
    getPokemonGimmickFamilies(member).forEach((family) => {
      if (family !== "mega") {
        blockedFamilies.add(family);
      }
    });
  });

  const battleObj = battle || (!Array.isArray(team) ? team : null);
  const side = pokemon?.team || "player";
  if (battleObj?.system?.dynamaxUsed?.[side] || battleObj?.roundGimmickAugments?.dynamax) {
    blockedFamilies.add("dynamax");
  }
  if (battleObj?.system?.zUsed?.[side]) {
    blockedFamilies.add("zMove");
  }
  if (battleObj?.system?.teraUsed?.[side] || battleObj?.roundGimmickAugments?.terastal) {
    blockedFamilies.add("terastal");
  }

  return blockedFamilies;
};

// 특정 기믹 증강이 본인/팀 기믹 제한에 걸려 차단되는지 판별
export const isGimmickAugmentBlocked = (pokemon, augOrId, battle = null, team = null) => {
  const family = getGimmickFamily(augOrId);
  if (!family || !pokemon) return false;
  if (hasPokemonAnyGimmick(pokemon)) return true;
  return getTeamBlockedGimmickFamilies(pokemon, battle, team).has(family);
};

// =================================================================================================
// 5. 포켓몬별 차단 증강 및 상호 배타 맵
// =================================================================================================

// 치유 관련 증강 (정령의 형상 가중치 상호 연동)
export const HEAL_AUGMENT_IDS = ["warmogsArmor", "healingCrown", "luckyRecovery", "recovery", "turnUpTheVolume", "temmieArmor", "forgetGettingHit", "ampItUp", "godsGrace"];

// 추가 보호막 관련 증강 (팀 내 1종만 보유 가능)
export const SHIELD_AUGMENT_IDS = ["soundBarrier", "graniteShield", "iAmYourShield", "bestDefense", "overkill", "barrier", "resonantGuard"];

// 제아봉침 관련 증강 (동시 추첨 및 중복 보유 불가)
export const JEABONGCHIM_AUGMENT_IDS = ["jeabongchim", "jeabongchim250000"];

// 기절/버티기 관련 상호 배타 증강 (동시 추첨 및 중복 보유 불가)
export const FAINT_ENDURE_AUGMENT_IDS = [
  "airmanGaTaosenai",
  "mandoocornEndure",
  "butItRefused",
  "timeRewind",
  "timeWizard",
  "funJustice",
  "obsessiveAlpha",
  "furubeYurayura",
];

// 특정 포켓몬의 추첨 풀에서 제외할 차단 증강 ID 집합 계산 (기보유·기믹·팀 중복·시너지 독점)
export const getBlockedAugmentIdsForPokemon = (pokemon, teamOrBattle = null) => {
  const blocked = new Set();
  if (!pokemon) return blocked;

  const members = Array.isArray(teamOrBattle) ? teamOrBattle.filter(Boolean) : resolveTeamMembers(pokemon, teamOrBattle, null);
  const effectiveMembers = members.length > 0 ? members : [pokemon];

  const selfHasAnyGimmick = hasPokemonAnyGimmick(pokemon);
  const teamBlockedGimmickFamilies = getTeamBlockedGimmickFamilies(pokemon, !Array.isArray(teamOrBattle) ? teamOrBattle : null, effectiveMembers);

  const selfOwnedIds = new Set();
  const selfSynergies = new Set();
  const otherOwnedIds = new Set();
  const otherBlockedSynergies = new Set();

  effectiveMembers.forEach((member) => {
    const isSelf = isSamePokemonRef(member, pokemon);
    const augs = Array.isArray(member?.augments) ? member.augments : [];
    augs.forEach((owned) => {
      const ownedId = getAugmentId(owned);
      if (!ownedId || ownedId === "anvilStat") return;
      if (isSelf) {
        selfOwnedIds.add(ownedId);
        getSynergiesForAugment(ownedId).forEach((synId) => selfSynergies.add(synId));
        getLinkagesForAugment(ownedId).forEach((linkId) => selfSynergies.add(`linkage:${linkId}`));
      } else {
        otherOwnedIds.add(ownedId);
        getSynergiesForAugment(ownedId).forEach((synId) => otherBlockedSynergies.add(synId));
        getLinkagesForAugment(ownedId).forEach((linkId) => otherBlockedSynergies.add(`linkage:${linkId}`));
      }
    });
  });

  const teamHasShieldAugment =
    SHIELD_AUGMENT_IDS.some((id) => selfOwnedIds.has(id) || otherOwnedIds.has(id)) ||
    effectiveMembers.some((member) => Array.isArray(member?.shields) && member.shields.some((s) => SHIELD_AUGMENT_IDS.includes(s?.id)));
  const teamHasJeabongchim = JEABONGCHIM_AUGMENT_IDS.some((id) => selfOwnedIds.has(id) || otherOwnedIds.has(id));
  const selfHasFaintEndure = FAINT_ENDURE_AUGMENT_IDS.some((id) => selfOwnedIds.has(id));

  getAugmentList().forEach((aug) => {
    const augId = aug?.id;
    if (!augId || augId === "anvilStat") return;

    if (teamHasShieldAugment && SHIELD_AUGMENT_IDS.includes(augId)) {
      blocked.add(augId);
      return;
    }

    if (teamHasJeabongchim && JEABONGCHIM_AUGMENT_IDS.includes(augId)) {
      blocked.add(augId);
      return;
    }

    if (selfHasFaintEndure && FAINT_ENDURE_AUGMENT_IDS.includes(augId)) {
      blocked.add(augId);
      return;
    }

    if (selfOwnedIds.has(augId)) {
      blocked.add(augId);
      return;
    }

    const gimmickFamily = getGimmickFamily(augId);
    if (gimmickFamily && (selfHasAnyGimmick || teamBlockedGimmickFamilies.has(gimmickFamily))) {
      blocked.add(augId);
      return;
    }

    const augSynergies = [
      ...getSynergiesForAugment(augId),
      ...getLinkagesForAugment(augId).map((linkId) => `linkage:${linkId}`),
    ];
    const matchesSelfSynergy = augSynergies.some((synId) => selfSynergies.has(synId));

    if (matchesSelfSynergy) {
      if (otherOwnedIds.has(augId) && !isCrossSynergyAugment(augId)) {
        blocked.add(augId);
      }
      return;
    }

    if (otherOwnedIds.has(augId) || augSynergies.some((synId) => otherBlockedSynergies.has(synId))) {
      blocked.add(augId);
    }
  });

  return blocked;
};

// 1회 추첨에 동시 등장 불가한 상호 배타 증강 그룹을 O(1) 조회 맵으로 생성
export const buildMutuallyExclusiveMap = (replacementIds, fixedTeraIds = []) => {
  const groups = [[...replacementIds], [...STAT_SWAP_AUGMENT_IDS], [...SHIELD_AUGMENT_IDS], [...JEABONGCHIM_AUGMENT_IDS], [...FAINT_ENDURE_AUGMENT_IDS], ["forgetGettingHit", "spiritVisage"], ["rescueHood", "spiritVisage"], ["fatalStrike", "critical"], ["ksante", "allOut"], ["hhgghgg", "excessiveDedication"], ["terastal", "terastalOrb", ...fixedTeraIds, "dynamax", "dynamaxBand"], ["nanoEnhancer", "youArePoweredUp"], ["easyToDodge", "easyToBlock", "easyToSeeThrough", "justEasy"]];

  return groups.reduce((acc, group) => {
    group.forEach((id) => {
      if (!acc[id]) acc[id] = new Set();
      group.forEach((otherId) => {
        if (id !== otherId) acc[id].add(otherId);
      });
    });
    return acc;
  }, {});
};

export const POKEMON_UNITE_AUGMENT_IDS = [
  "aeosCookie",
  "attackWeight",
  "spAtkSpecs",
  "healingCrown",
  "rapidFireScarf",
  "slickSpoon",
  "chargeCharm",
  "accelList",
  "driveLens",
  "tenacityBelt",
  "rescueHood",
  "resonantGuard",
];

// 특정 증강 ID 풀에서 해당 포켓몬이 실제로 획득 가능한 증강 목록만 필터링
export const getEligibleAugmentsFromPool = (poolIds = [], pokemon = null, battle = null, team = null) => {
  if (!Array.isArray(poolIds) || poolIds.length === 0 || !pokemon) return [];
  const augMap = new Map(getAugmentList().map((a) => [a.id, a]));
  const resolvedTeam = Array.isArray(team) && team.length > 0 ? team : battle ? [battle.player, battle.playerBench1, battle.playerBench2].filter(Boolean) : [pokemon];
  const blocked = getBlockedAugmentIdsForPokemon(pokemon, battle || resolvedTeam);
  return poolIds
    .map((id) => augMap.get(id))
    .filter((aug) => {
      if (!aug) return false;
      if (blocked.has(aug.id)) return false;
      if (typeof aug.isEligible === "function" && !aug.isEligible(pokemon, battle, resolvedTeam)) return false;
      return true;
    });
};
