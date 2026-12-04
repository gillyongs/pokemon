import {
  AUGMENT_LIST,
  AUGMENT_SYNERGY_MAP,
  GAMBLE_BONUS_AUGMENT_IDS,
  hasGamblingAddict,
  MUTUALLY_EXCLUSIVE_MAP,
  isNormalAugment,
  isSynergyComponentAugment,
  getSynergiesForAugment,
  isReplacementAugment,
  isSkillAugment,
  isBattleAugment,
  isGambleAugment,
  isItemAugment,
  isShopAugment,
  isGimmickAugment,
  getSynergyThreshold,
  REPLACEMENT_AUGMENT_IDS,
  getReplacementAugmentWeight,
  SMASH_DOWN_UPGRADE_CHAIN,
  getBlockedAugmentIdsForPokemon,
  isAugmentSlotsFull,
} from "../entity/Augment/AugmentData";

function createRollConstraintTracker() {
  const pickedIds = new Set();
  const excludedIds = new Set();
  const usedSynergies = new Set();
  let synergyCount = 0;
  let replacementCount = 0;
  let skillCount = 0;
  let battleCount = 0;
  let gambleCount = 0;
  let itemCount = 0;
  let shopCount = 0;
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
    if (isItemAugment(aug) && itemCount >= 1) return false;
    if (isShopAugment(aug) && shopCount >= 1) return false;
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
    if (isItemAugment(aug)) itemCount += 1;
    if (isShopAugment(aug)) shopCount += 1;
    if (isGimmickAugment(aug)) gimmickCount += 1;
  };

  const filterPool = (pool) => (Array.isArray(pool) ? pool.filter(canPick) : pool);

  return { canPick, recordPick, filterPool };
}

const isRollableAugmentType = (aug) => {
  if (!aug) return false;
  if (isNormalAugment(aug)) return true;
  return Boolean(aug.buf && aug.cost === "-" && aug.weight !== "-" && aug.isRandom !== false);
};

export function getAugmentWeight(aug, pokemon = null, battle = null, replacementPoolCount = 1) {
  if (!aug || aug.weight === "-" || !isRollableAugmentType(aug) || aug.isRandom === false) return 0;

  const applyRejectedPenalty = (baseWeight) => {
    if (!Number.isFinite(baseWeight) || baseWeight <= 0) return 0;
    const rejectedCount = battle?.rejectedAugmentCounts?.[aug.id] || 0;
    if (rejectedCount <= 0) return baseWeight;
    return baseWeight * Math.pow(0.5, rejectedCount);
  };

  // 포켓몬 교체 증강 (기기기어르, 전설의 거인, 결혼, 돌림판, 비상 등):
  // 전체 가중치 500 / (n + 1)을 현재 풀에 있는 교체 증강 개수로 균등 분배하여,
  // 교체 증강 전체의 등장 가중치가 교체 증강 개수와 무관하게 500 / (n + 1)로 일정하게 유지되도록 함
  if (REPLACEMENT_AUGMENT_IDS.includes(aug.id)) {
    const totalReplacementWeight = getReplacementAugmentWeight(pokemon);
    if (totalReplacementWeight <= 0) return 0;
    const count = replacementPoolCount > 0 ? replacementPoolCount : 1;
    return applyRejectedPenalty(totalReplacementWeight / count);
  }

  const rawWeight = typeof aug.weight === "function" ? aug.weight(pokemon, battle) : typeof aug.getWeight === "function" ? aug.getWeight(pokemon, battle) : aug.weight;
  if (rawWeight === "-" || rawWeight === false || rawWeight === null) return 0;
  if (rawWeight === undefined) return applyRejectedPenalty(100);
  const weight = Number(rawWeight);
  return Number.isFinite(weight) && weight > 0 ? applyRejectedPenalty(weight) : 0;
}

function pickWeightedIndex(pool, pokemon = null, battle = null) {
  if (!Array.isArray(pool) || pool.length === 0) return -1;
  const replacementPoolCount = pool.filter((aug) => aug && REPLACEMENT_AUGMENT_IDS.includes(aug.id)).length;
  let totalWeight = 0;
  for (const aug of pool) {
    totalWeight += getAugmentWeight(aug, pokemon, battle, replacementPoolCount);
  }
  if (totalWeight <= 0) {
    return Math.floor(Math.random() * pool.length);
  }
  let rand = Math.random() * totalWeight;
  for (let i = 0; i < pool.length; i++) {
    rand -= getAugmentWeight(pool[i], pokemon, battle, replacementPoolCount);
    if (rand < 0) {
      return i;
    }
  }
  return pool.length - 1;
}

function getForcedSynergyInfo(pokemon, availablePool = null, battle = null, team = null, preferAvoidIds = null) {
  if (!pokemon) return null;

  // 이미 활성화된 시너지 제외하고, 해당 포켓몬이 1개 이상 보유하고 아직 남은 구성 증강이 있는 시너지 수집
  const activeSynergies = [];
  for (const [buffId, requiredIds] of Object.entries(AUGMENT_SYNERGY_MAP)) {
    // 영메/메용 등 팀 또는 본인이 이미 시너지 버프를 보유 중이면 제외
    if (pokemon.hasAugment?.(buffId) || pokemon.hasAugmentOnTeam?.(buffId)) {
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

  // 서로 다른 시너지의 증강을 각각 하나씩(총 2개 이상) 보유 중일 때엔 해당 로직을 적용하지 않는다
  // (단, 보유한 증강 1개가 2개의 시너지에 동시에 속하는 경우는 70% 보정 정상 작동)
  const uniqueOwnedIds = new Set(activeSynergies.flatMap((s) => s.owned));
  if (activeSynergies.length >= 2 && activeSynergies.every((s) => s.owned.length === 1) && uniqueOwnedIds.size >= 2) {
    return null;
  }

  let missingCandidates = [];
  let chance = 0;

  const synergiesWith2 = activeSynergies.filter((s) => s.owned.length === 2);
  if (synergiesWith2.length > 0) {
    // 2개를 보유한 시너지가 있다면 30% 확률 적용
    missingCandidates = Array.from(new Set(synergiesWith2.flatMap((s) => s.missing)));
    chance = 0.3;
  } else if (uniqueOwnedIds.size === 1) {
    // 시너지 증강이 하나 있을 때 (해당 증강이 여러 시너지에 속한 경우 합집합): 50% 확률
    missingCandidates = Array.from(new Set(activeSynergies.flatMap((s) => s.missing)));
    chance = 0.5;
  } else {
    return null;
  }

  if (missingCandidates.length === 0 || chance <= 0) {
    return null;
  }

  let candidates = [];
  if (Array.isArray(availablePool)) {
    candidates = availablePool.filter((a) => missingCandidates.includes(a.id));
  } else {
    const blockedIds = getBlockedAugmentIdsForPokemon(pokemon, team || battle);
    candidates = AUGMENT_LIST.filter(
      (a) =>
        missingCandidates.includes(a.id) &&
        !blockedIds.has(a.id) &&
        !pokemon.hasAugment?.(a.id) &&
        isRollableAugmentType(a) &&
        a.weight !== "-" &&
        (typeof a.isEligible !== "function" || a.isEligible(pokemon, battle, team))
    );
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

export function getForcedSynergyAugment(pokemon, availablePool = null, battle = null, team = null, preferAvoidIds = null) {
  const info = getForcedSynergyInfo(pokemon, availablePool, battle, team, preferAvoidIds);
  if (!info || Math.random() >= info.chance) {
    return null;
  }
  return info.candidates[Math.floor(Math.random() * info.candidates.length)];
}

/**
 * 특정 조건을 만족할 때 증강 선택지 최상단(0번 슬롯)에 확정 등장하는 증강 반환
 */
function getPriorityTopAugment(pokemon) {
  if (!pokemon) return null;

  // 내려찍기 보유 시 현재 강화 단계에 맞는 후속 즉발형 증강이 조건 충족 시 최상단 확정 등장
  if (pokemon.hasAugment?.("smashDown")) {
    const stage = Number(pokemon.smashDownStage || 0);
    const nextCfg = SMASH_DOWN_UPGRADE_CHAIN.find((c) => c.stage === stage + 1);
    if (nextCfg) {
      const nextAug = AUGMENT_LIST.find((a) => a.id === nextCfg.id);
      if (nextAug && (typeof nextAug.isEligible !== "function" || nextAug.isEligible(pokemon))) {
        return nextAug;
      }
    }
  }

  return null;
}

export const getForcedBeginnerAugment = getForcedSynergyAugment;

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

function resolvePriorityTopAugment(pokemon, isFull) {
  const priorityTopRaw = getPriorityTopAugment(pokemon);
  return priorityTopRaw && (!isFull || priorityTopRaw.cost === "-" || !isNormalAugment(priorityTopRaw)) ? priorityTopRaw : null;
}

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

function buildRolledChoices({ pokemon, count = 3, battle = null, team = null, options = {}, globalPickedIds = null, weightContext = battle }) {
  const isFull = isAugmentSlotsFull(pokemon, battle);
  const available = getAvailableAugmentsForPokemon(pokemon, isFull, battle, team, options);
  const priorityTop = resolvePriorityTopAugment(pokemon, isFull);
  const tracker = createRollConstraintTracker();
  const selected = [];

  let unused = globalPickedIds ? available.filter((a) => !globalPickedIds.has(a.id)) : [...available];
  let already = globalPickedIds ? available.filter((a) => globalPickedIds.has(a.id)) : [];

  const pickAugment = (aug, trackGlobally = false) => {
    selected.push(aug);
    tracker.recordPick(aug);
    if (trackGlobally && globalPickedIds) {
      globalPickedIds.add(aug.id);
    }
    unused = tracker.filterPool(unused);
    already = tracker.filterPool(already);
  };

  if (priorityTop) {
    pickAugment(priorityTop, false);
  }

  if (isFull) {
    const anvilAug = AUGMENT_LIST.find((a) => a.id === "anvilStat");
    if (anvilAug && selected.length < count && tracker.canPick(anvilAug)) {
      pickAugment(anvilAug, false);
    }
  } else {
    const remainingPool = [...unused, ...already];
    const forced = getForcedSynergyAugment(pokemon, remainingPool, battle, team, globalPickedIds);
    if (forced && selected.length < count && tracker.canPick(forced) && remainingPool.some((a) => a.id === forced.id)) {
      pickAugment(forced, true);
    }
  }

  if (selected.length < count && hasGamblingAddict(team) && !selected.some((a) => GAMBLE_BONUS_AUGMENT_IDS.includes(a.id))) {
    const gambleUnused = unused.filter((a) => GAMBLE_BONUS_AUGMENT_IDS.includes(a.id));
    const gambleAlready = already.filter((a) => GAMBLE_BONUS_AUGMENT_IDS.includes(a.id));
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

/**
 * 포켓몬이 선택 가능한 증강을 가중치 기반 무작위(중복 없이) 추첨합니다.
 * 포켓몬당 증강은 최대 3개까지 보유할 수 있습니다.
 */
export function rollAugments(pokemon, count = 3, battle = null, options = {}) {
  if (!pokemon) return [];
  const team = battle ? [battle.player, battle.playerBench1, battle.playerBench2].filter(Boolean) : [pokemon];
  return buildRolledChoices({
    pokemon,
    count,
    battle,
    team,
    options,
    globalPickedIds: null,
    weightContext: battle,
  });
}

/**
 * 팀 내 포켓몬별로 서로 다른 3개의 증강을 가중치 기반으로 추첨합니다.
 * 포켓몬마다 중복되지 않는 증강을 우선 배분하여 포켓몬 간 목록이 서로 다르게 구성됩니다.
 * @param {Array} team
 * @returns {Object} { [pokeKey]: augment[] }
 */
export function rollTeamAugments(team, battle = null, options = {}) {
  if (!Array.isArray(team)) return {};
  const choicesMap = {};
  const globalPickedIds = new Set();

  team.forEach((poke, idx) => {
    if (!poke) return;
    const key = poke.originalIndex ?? poke.id ?? idx;
    choicesMap[key] = buildRolledChoices({
      pokemon: poke,
      count: 3,
      battle,
      team,
      options,
      globalPickedIds,
      weightContext: battle || team,
    });
  });

  return choicesMap;
}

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

  const replacementPoolCount = pool.filter((aug) => aug && REPLACEMENT_AUGMENT_IDS.includes(aug.id)).length;
  let totalWeight = 0;
  const weights = pool.map((aug) => {
    const w = getAugmentWeight(aug, pokemon, battle, replacementPoolCount);
    totalWeight += w;
    return w;
  });
  if (totalWeight <= 0) return probMap;

  const forcedInfo = isFull ? null : getForcedSynergyInfo(pokemon, pool, battle, resolvedTeam, null);
  const forcedIds = new Set((forcedInfo?.candidates || []).map((a) => a.id));
  const forcedChance = forcedInfo ? forcedInfo.chance : 0;
  const pForcedEach = forcedIds.size > 0 ? forcedChance / forcedIds.size : 0;

  const hasGamble = hasGamblingAddict(resolvedTeam);
  let gambleTotalWeight = 0;
  if (hasGamble) {
    pool.forEach((aug, idx) => {
      if (GAMBLE_BONUS_AUGMENT_IDS.includes(aug.id)) {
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
    const isGambleAug = hasGambleSlot && GAMBLE_BONUS_AUGMENT_IDS.includes(aug.id);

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
