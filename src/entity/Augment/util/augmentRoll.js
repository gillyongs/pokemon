/**
 * 증강 추첨 로직
 *
 * 1. rollTeamAugments 에서 증강 추첨 시작
 *
 * 2. 후보 풀 필터링 ( getAvailableAugmentsForPokemon )
 *    - 증강 슬롯이 가득 찬 경우 -> 즉발 증강만 허용
 *    - isRandom이 false면 추첨에 나오지 않게 막아둔 것이므로 등장하지 않는다
 *
 * 3. 선택지 슬롯 채우기 순서 (buildRolledChoices)
 *    (1) 최우선 고정 증강: 내려찍기 후속 강화
 *    (2) 슬롯 만석 -> 모루 능력치 한 칸 고정
 *        else -> 시너지 등장 보정
 *          - 시너지 증강을 1개 보유 시 50%, 2개 이상 보유 시 30% 확률로 해당 시너지의 미보유 증강 등장
 *          - 중복 시너지거나 서로 다른 시너지 증강을 지닌경우 합집합으로 적용
 *    (3) 도박 중독(gamblingAddict) 보유 포켓몬: 도박 전용 증강(isGambleAugment) 중 가중치 추첨 1장 보장
 *    (4) 남은 슬롯: 가중치 비례 랜덤 추첨 (unused 우선 -> 부족 시 already에서 추가)
 *
 * 4. 제약 조건 (createRollConstraintTracker)
 *    - 상호 배타 증강(MUTUALLY_EXCLUSIVE_MAP) 제외
 *    - 증강 분류 별 최대 1장: 교체 / 기술 / 배틀 / 도박 / 기믹 / (아이템 + 상점 합산)
 *                          시너지는 최대 2개 가능
 *
 * 5. 가중치 계산: getAugmentWeight
 *    - 기본 가중치 100 (함수형 weight/getWeight 지원)
 *    - 이전 추첨에서 선택되지 않은 증강은 횟수(battle.rejectedAugmentCounts)당 절반씩 감소
 *
 * 6. 최종 정렬: finalizeRolledChoices
 *    - 선택된 목록을 셔플한 뒤 priorityTop을 선두에 배치
 *    - 슬롯 만석(isFull)인 경우 anvilStat(모루 능력치)이 항상 0번(최상단)에 오도록 고정
 */

import { AUGMENT_LIST, AUGMENT_SYNERGY_MAP, hasGamblingAddict, MUTUALLY_EXCLUSIVE_MAP, AUGMENT_TYPE, getAugmentType, isSynergyComponentAugment, getSynergiesForAugment, isReplacementAugment, isSkillAugment, isBattleAugment, isGambleAugment, isItemAugment, isShopAugment, isGimmickAugment, getSynergyThreshold, getNextSmashDownUpgradeAugment, getBlockedAugmentIdsForPokemon, isAugmentSlotsFull } from "../AugmentData";

// 증강 추첨
// battleStore에서 호출. testMode면 selectModal 쪽에서도 씀
export function rollTeamAugments(team, battle = null, options = {}) {
  if (!Array.isArray(team)) return {};
  const count = Number(options?.count) > 0 ? Number(options.count) : 3;
  const battleTeam = battle?.getTeam?.(team[0] || "player");
  const resolvedTeam = Array.isArray(battleTeam) && battleTeam.length > 0 ? battleTeam : team;
  const choicesMap = {};
  const globalPickedIds = new Set();

  team.forEach((poke, idx) => {
    if (!poke) return;
    const key = poke.originalIndex ?? poke.id ?? idx;
    choicesMap[key] = buildRolledChoices({
      pokemon: poke,
      count,
      battle,
      team: resolvedTeam,
      options,
      globalPickedIds,
      weightContext: battle || resolvedTeam,
    });
  });

  return choicesMap;
}

// 단일 포켓몬의 증강 선택지 추첨
function buildRolledChoices({ pokemon, count = 3, battle = null, team = null, options = {}, globalPickedIds = null, weightContext = battle }) {
  const isFull = isAugmentSlotsFull(pokemon, battle); // 증강 다 찼는지 여부
  const available = getAvailableAugmentsForPokemon(pokemon, isFull, battle, team, options); // 증강 후보 풀
  const priorityTop = resolvePriorityTopAugment(pokemon, isFull); // 고정 증강 (내려찍기)
  const tracker = createRollConstraintTracker(); // 제약 (중복, 상호배타, 증강 분류 별 개수 제한)
  const selected = [];

  // 안쓴거
  let unused = globalPickedIds ? available.filter((a) => !globalPickedIds.has(a.id)) : [...available];
  // 쓴거
  let already = globalPickedIds ? available.filter((a) => globalPickedIds.has(a.id)) : [];

  // selected에 추가
  const pickAugment = (aug, trackGlobally = false) => {
    selected.push(aug);
    tracker.recordPick(aug);
    if (trackGlobally && globalPickedIds) {
      globalPickedIds.add(aug.id);
    }
    unused = tracker.filterPool(unused);
    already = tracker.filterPool(already);
  };

  // 최우선 증강 먼저
  if (priorityTop) {
    pickAugment(priorityTop, false);
  }

  // 증강이 다 찼으면 모루 하나 고정
  if (isFull) {
    const anvilAug = AUGMENT_LIST.find((a) => a.id === "anvilStat");
    if (anvilAug && selected.length < count && tracker.canPick(anvilAug)) {
      pickAugment(anvilAug, false);
    }
  } else {
    // 시너지, 도박 증강 보정
    const remainingPool = [...unused, ...already];
    const forced = getForcedSynergyAugment(pokemon, remainingPool, battle, team, globalPickedIds);
    if (forced && selected.length < count && tracker.canPick(forced) && remainingPool.some((a) => a.id === forced.id)) {
      pickAugment(forced, true);
    }
  }

  if (selected.length < count && hasGamblingAddict(pokemon) && !selected.some((a) => isGambleAugment(a))) {
    const gambleUnused = unused.filter((a) => isGambleAugment(a));
    const gambleAlready = already.filter((a) => isGambleAugment(a));
    if (gambleUnused.length > 0) {
      const gIdx = pickWeightedIndex(gambleUnused, pokemon, weightContext);
      pickAugment(gambleUnused[gIdx === -1 ? 0 : gIdx], true);
    } else if (gambleAlready.length > 0) {
      const gIdx = pickWeightedIndex(gambleAlready, pokemon, weightContext);
      pickAugment(gambleAlready[gIdx === -1 ? 0 : gIdx], false);
    }
  }

  while (selected.length < count && unused.length > 0) {
    const idx = pickWeightedIndex(unused, pokemon, weightContext);
    if (idx === -1) break;
    pickAugment(unused[idx], true);
  }

  while (selected.length < count && already.length > 0) {
    const idx = pickWeightedIndex(already, pokemon, weightContext);
    if (idx === -1) break;
    pickAugment(already[idx], false);
  }

  return finalizeRolledChoices(selected, count, isFull, priorityTop);
}

// ========================================================================================================

// 1회 롤 내 중복·상호배타·카테고리별 최대 등장 개수 제약 추적기
function createRollConstraintTracker() {
  const pickedIds = new Set();
  const excludedIds = new Set();
  const usedSynergies = new Set();
  let synergyCount = 0;
  let replacementCount = 0;
  let skillCount = 0;
  let battleCount = 0;
  let gambleCount = 0;
  let itemOrShopCount = 0;
  let gimmickCount = 0;

  const canPick = (aug) => {
    if (!aug || !aug.id) return false;
    if (pickedIds.has(aug.id) || excludedIds.has(aug.id)) return false;

    if (isSynergyComponentAugment(aug)) {
      if (synergyCount >= 2) return false;
      if (getSynergiesForAugment(aug.id).some((synId) => usedSynergies.has(synId))) {
        return false;
      }
    }

    if (isReplacementAugment(aug) && replacementCount >= 1) return false;
    if (isSkillAugment(aug) && skillCount >= 1) return false;
    if (isBattleAugment(aug) && battleCount >= 1) return false;
    if (isGambleAugment(aug) && gambleCount >= 1) return false;
    if ((isItemAugment(aug) || isShopAugment(aug)) && itemOrShopCount >= 1) return false;
    if (isGimmickAugment(aug) && gimmickCount >= 1) return false;

    return true;
  };

  const recordPick = (aug) => {
    if (!aug || !aug.id || pickedIds.has(aug.id)) return;
    pickedIds.add(aug.id);

    const exclusiveSet = MUTUALLY_EXCLUSIVE_MAP[aug.id];
    if (exclusiveSet) {
      exclusiveSet.forEach((id) => excludedIds.add(id));
    }

    if (isSynergyComponentAugment(aug)) {
      synergyCount += 1;
      getSynergiesForAugment(aug.id).forEach((synId) => usedSynergies.add(synId));
    }
    if (isReplacementAugment(aug)) replacementCount += 1;
    if (isSkillAugment(aug)) skillCount += 1;
    if (isBattleAugment(aug)) battleCount += 1;
    if (isGambleAugment(aug)) gambleCount += 1;
    if (isItemAugment(aug) || isShopAugment(aug)) itemOrShopCount += 1;
    if (isGimmickAugment(aug)) gimmickCount += 1;
  };

  const filterPool = (pool) => (Array.isArray(pool) ? pool.filter(canPick) : pool);

  return { canPick, recordPick, filterPool };
}

// 랜덤 추첨 풀에 포함 가능한 증강 타입 여부 판정
const isRollableAugmentType = (aug) => {
  if (!aug) return false;
  if (getAugmentType(aug) === AUGMENT_TYPE.NORMAL) return true;
  return Boolean(aug.buf && aug.cost === "-" && aug.weight !== "-" && aug.isRandom !== false);
};

// 후보 풀에서 가중치 비례 랜덤으로 인덱스 1개 추첨
function pickWeightedIndex(pool, pokemon = null, battle = null) {
  if (!Array.isArray(pool) || pool.length === 0) return -1;
  let totalWeight = 0;
  for (const aug of pool) {
    totalWeight += getAugmentWeight(aug, pokemon, battle);
  }
  if (totalWeight <= 0) {
    return Math.floor(Math.random() * pool.length);
  }
  let rand = Math.random() * totalWeight;
  for (let i = 0; i < pool.length; i++) {
    rand -= getAugmentWeight(pool[i], pokemon, battle);
    if (rand < 0) {
      return i;
    }
  }
  return pool.length - 1;
}

// 시너지 보정 대상 후보 합집합과 등장 확률(1개 50%, 2개 이상 30%) 계산
function getForcedSynergyInfo(pokemon, availablePool = null, battle = null, team = null, preferAvoidIds = null) {
  if (!pokemon) return null;
  if (isAugmentSlotsFull(pokemon, battle)) return null;

  // 이미 시너지가 하나라도 활성화된 포켓몬은 시너지 등장 보정 제외
  const hasActivatedSynergy = Object.keys(AUGMENT_SYNERGY_MAP).some((buffId) => pokemon.hasAugment?.(buffId));
  if (hasActivatedSynergy) {
    return null;
  }

  // 해당 포켓몬이 1개 이상 보유하고 아직 남은 구성 증강이 있는 시너지 수집
  const activeSynergies = [];
  for (const [buffId, requiredIds] of Object.entries(AUGMENT_SYNERGY_MAP)) {
    // 영메/메용 등 팀이 이미 시너지 버프를 보유 중이면 제외
    if (battle?.hasAugmentOnTeam?.(pokemon, buffId)) {
      continue;
    }
    const threshold = typeof getSynergyThreshold === "function" ? getSynergyThreshold(buffId, requiredIds) : requiredIds.length;
    const owned = requiredIds.filter((id) => pokemon.hasAugment?.(id));
    const missing = requiredIds.filter((id) => !pokemon.hasAugment?.(id));

    // 이미 임계치 이상 보유했거나 남은 증강이 없으면 제외
    if (owned.length >= threshold || missing.length === 0) {
      continue;
    }

    if (owned.length > 0) {
      activeSynergies.push({
        buffId,
        requiredIds,
        owned,
        missing,
      });
    }
  }

  if (activeSynergies.length === 0) {
    return null;
  }

  // 보유 시너지 구성 증강 수 기준: 1개 -> 50%, 2개 이상 -> 30%
  // 교차 시너지(1개가 복수 시너지 소속) 및 서로 다른 시너지 보유 모두 미보유 부품 합집합으로 처리
  const uniqueOwnedIds = new Set(activeSynergies.flatMap((s) => s.owned));
  if (uniqueOwnedIds.size === 0) {
    return null;
  }

  const missingCandidates = Array.from(new Set(activeSynergies.flatMap((s) => s.missing)));
  const chance = uniqueOwnedIds.size === 1 ? 0.5 : 0.3;

  if (missingCandidates.length === 0 || chance <= 0) {
    return null;
  }

  let candidates = [];
  if (Array.isArray(availablePool)) {
    candidates = availablePool.filter((a) => missingCandidates.includes(a.id));
  } else {
    const blockedIds = getBlockedAugmentIdsForPokemon(pokemon, team || battle);
    candidates = AUGMENT_LIST.filter((a) => missingCandidates.includes(a.id) && !blockedIds.has(a.id) && !pokemon.hasAugment?.(a.id) && isRollableAugmentType(a) && a.weight !== "-" && (typeof a.isEligible !== "function" || a.isEligible(pokemon, battle, team)));
  }

  if (candidates.length === 0) {
    return null;
  }

  if (preferAvoidIds && preferAvoidIds.size > 0) {
    const preferred = candidates.filter((a) => !preferAvoidIds.has(a.id));
    if (preferred.length > 0) {
      candidates = preferred;
    }
  }

  return { candidates, chance };
}

// 시너지 보정 확률을 굴려 미보유 시너지 구성 증강 1개 반환
function getForcedSynergyAugment(pokemon, availablePool = null, battle = null, team = null, preferAvoidIds = null) {
  const info = getForcedSynergyInfo(pokemon, availablePool, battle, team, preferAvoidIds);
  if (!info || Math.random() >= info.chance) {
    return null;
  }
  return info.candidates[Math.floor(Math.random() * info.candidates.length)];
}

// 최상단(0번 슬롯) 확정 등장 대상 증강 조회 (내려찍기 후속 강화 등)
function getPriorityTopAugment(pokemon) {
  if (!pokemon) return null;
  return getNextSmashDownUpgradeAugment(pokemon, AUGMENT_LIST);
}

// 해당 포켓몬이 현재 뽑을 수 있는 증강 후보 풀 필터링
function getAvailableAugmentsForPokemon(pokemon, isFull, battle, team, options) {
  const blockedIds = getBlockedAugmentIdsForPokemon(pokemon, team);
  return AUGMENT_LIST.filter((aug) => {
    if (isFull && aug.cost !== "-") return false;
    if (!isRollableAugmentType(aug) || aug.isRandom === false || aug.weight === "-" || getAugmentWeight(aug, pokemon, battle) <= 0) return false;
    if (blockedIds.has(aug.id) || pokemon.hasAugment?.(aug.id)) return false;
    if (typeof aug.isEligible === "function" && !aug.isEligible(pokemon, battle, team, options)) return false;
    return true;
  });
}

// 슬롯이 가득 찬 경우까지 고려해 최상단 확정 증강 적용 여부 결정
function resolvePriorityTopAugment(pokemon, isFull) {
  const priorityTopRaw = getPriorityTopAugment(pokemon);
  return priorityTopRaw && (!isFull || priorityTopRaw.cost === "-" || getAugmentType(priorityTopRaw) !== AUGMENT_TYPE.NORMAL) ? priorityTopRaw : null;
}

// 추첨된 선택지 셔플 후 최상단 고정 증강(priorityTop / 모루 능력치) 배치
function finalizeRolledChoices(selected, count, isFull, priorityTop) {
  for (let i = selected.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [selected[i], selected[j]] = [selected[j], selected[i]];
  }

  if (priorityTop) {
    const pIdx = selected.findIndex((a) => a.id === priorityTop.id);
    if (pIdx > 0) {
      const [pAug] = selected.splice(pIdx, 1);
      selected.unshift(pAug);
    } else if (pIdx === -1) {
      if (selected.length >= count) selected.pop();
      selected.unshift(priorityTop);
    }
  }

  if (isFull) {
    const anvilIdx = selected.findIndex((a) => a.id === "anvilStat");
    if (anvilIdx > 0) {
      const [anvil] = selected.splice(anvilIdx, 1);
      selected.unshift(anvil);
    } else if (anvilIdx === -1) {
      const anvilAug = AUGMENT_LIST.find((a) => a.id === "anvilStat");
      if (anvilAug) {
        if (selected.length >= count) selected.pop();
        selected.unshift(anvilAug);
      }
    }
  }

  return selected;
}

// ======================================================================================================

// 증강 가중치 계산
// testMode에서 출력을 위해 selectModal에서도 호출
export function getAugmentWeight(aug, pokemon = null, battle = null) {
  if (!aug || aug.weight === "-" || !isRollableAugmentType(aug) || aug.isRandom === false) return 0;

  const applyRejectedPenalty = (baseWeight) => {
    if (!Number.isFinite(baseWeight) || baseWeight <= 0) return 0;
    const rejectedCount = battle?.rejectedAugmentCounts?.[aug.id] || 0;
    if (rejectedCount <= 0) return baseWeight;
    return baseWeight * Math.pow(0.5, rejectedCount);
  };

  const rawWeight = typeof aug.weight === "function" ? aug.weight(pokemon, battle) : typeof aug.getWeight === "function" ? aug.getWeight(pokemon, battle) : aug.weight;
  if (rawWeight === "-" || rawWeight === false || rawWeight === null) return 0;
  if (rawWeight === undefined) return applyRejectedPenalty(100);
  const weight = Number(rawWeight);
  return Number.isFinite(weight) && weight > 0 ? applyRejectedPenalty(weight) : 0;
}

// testMode 증강별 등장 확률(%) 계산
export function getAugmentProbabilityMap(pokemon, battle = null, team = null, options = {}) {
  const probMap = {};
  if (!pokemon) return probMap;
  const count = 3;
  const resolvedTeam = Array.isArray(team) && team.length > 0 ? team : battle ? [battle.player, battle.playerBench1, battle.playerBench2].filter(Boolean) : [pokemon];
  const isFull = isAugmentSlotsFull(pokemon, battle);
  const pool = getAvailableAugmentsForPokemon(pokemon, isFull, battle, resolvedTeam, options);
  const priorityTop = resolvePriorityTopAugment(pokemon, isFull);

  let baseSlots = count;
  if (priorityTop?.id) {
    probMap[priorityTop.id] = 100;
    baseSlots = Math.max(0, baseSlots - 1);
  }
  if (isFull && baseSlots > 0) {
    probMap.anvilStat = 100;
    baseSlots = Math.max(0, baseSlots - 1);
  }

  if (pool.length === 0 || baseSlots <= 0) return probMap;

  let totalWeight = 0;
  const weights = pool.map((aug) => {
    const w = getAugmentWeight(aug, pokemon, battle);
    totalWeight += w;
    return w;
  });
  if (totalWeight <= 0) return probMap;

  const forcedInfo = isFull ? null : getForcedSynergyInfo(pokemon, pool, battle, resolvedTeam, null);
  const forcedIds = new Set((forcedInfo?.candidates || []).map((a) => a.id));
  const forcedChance = forcedInfo ? forcedInfo.chance : 0;
  const pForcedEach = forcedIds.size > 0 ? forcedChance / forcedIds.size : 0;

  const hasGamble = hasGamblingAddict(pokemon);
  let gambleTotalWeight = 0;
  if (hasGamble) {
    pool.forEach((aug, idx) => {
      if (isGambleAugment(aug)) {
        gambleTotalWeight += weights[idx];
      }
    });
  }
  const hasGambleSlot = hasGamble && gambleTotalWeight > 0;

  const probInNormalDraws = (w, draws) => {
    if (draws <= 0 || w <= 0 || totalWeight <= 0) return 0;
    const share = Math.min(1, w / totalWeight);
    return 1 - Math.pow(1 - share, draws);
  };

  pool.forEach((aug, idx) => {
    if (!aug?.id || probMap[aug.id] !== undefined) return;
    const w = weights[idx];
    const isGambleAug = hasGambleSlot && isGambleAugment(aug);

    const calcForNormalSlots = (slotsAvailable) => {
      if (slotsAvailable <= 0) return 0;
      if (hasGambleSlot) {
        const pGamble = isGambleAug ? w / gambleTotalWeight : 0;
        const pRem = probInNormalDraws(w, Math.max(0, slotsAvailable - 1));
        return pGamble + (1 - pGamble) * pRem;
      }
      return probInNormalDraws(w, slotsAvailable);
    };

    let prob = 0;
    if (forcedInfo) {
      if (forcedIds.has(aug.id)) {
        prob = pForcedEach + (1 - forcedChance) * calcForNormalSlots(baseSlots);
      } else {
        prob = forcedChance * calcForNormalSlots(Math.max(0, baseSlots - 1)) + (1 - forcedChance) * calcForNormalSlots(baseSlots);
      }
    } else {
      prob = calcForNormalSlots(baseSlots);
    }

    probMap[aug.id] = Math.min(100, Math.max(0, prob * 100));
  });

  return probMap;
}
