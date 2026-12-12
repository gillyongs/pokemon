/**
 * [포켓몬 교체 증강 공통 규칙]
 *   - 가중치 로직 (getReplacementAugmentWeight): 일반 증강 0개 → 100, 1개 → 50, 2개 이상 → 0
 *   - "진안상애" 또는 "무례하긴, 순애야." 보유 시 등장 차단
 *   - 배틀 시작 시 최초 증강 선택(options.isBattleStartAugment === true)에만 등장
 */
import { josa } from "josa";
import sampleList from "../../Pokemon/pokemonSampleList";
import { generatePokemonInstance } from "../../Pokemon/PokemonInstance";
import { findAugmentById } from "../util/augmentRegistry";
import { getNormalAugmentCount } from "../util/augmentRules";
import { hasPokemonOnTeam, resolveTeamMembers } from "../util/augmentUtils";

export const REPLACEMENT_AUGMENTS = [
  createReplacementAugment({
    id: "rouletteWheel",
    name: "돌려 돌려 돌림판",
    desc: "해당 포켓몬을 임의의 포켓몬과 교체합니다.",
    pickTarget: (pokemon, battle) => {
      const allItems = sampleList.items || [];
      const currentSampleName = pokemon.sampleName || pokemon.id;
      const others = allItems.filter((item) => (item.sampleName || item.id) !== currentSampleName);
      const picked = pickUniqueReplacementCandidate(others, resolveTeamMembers(pokemon, battle, null));
      return picked ? picked.sampleName || picked.id : null;
    },
  }),
  createReplacementAugment({
    id: "scout",
    name: "스카우트",
    desc: "임의의 포켓몬 10마리 중 하나를 스카우트하여 원하는 포켓몬과 교체합니다.",
    isEligible: (pokemon, battle, team) => getScoutCandidatePool(team).length >= 10,
    pickTarget: (pokemon, battle, options) => {
      const selectedSampleName = options?.selectedSampleName;
      const candidateNames = options?.scoutCandidateNames;
      if (typeof selectedSampleName !== "string" || !candidateNames?.includes(selectedSampleName)) return null;
      const sample = sampleList.getDataBySampleName(selectedSampleName);
      const team = resolveTeamMembers(pokemon, battle, null);
      if (!sample || hasPokemonOnTeam(team, sample.dexNo)) return null;
      return selectedSampleName;
    },
  }),
  createReplacementAugment({
    id: "marriedPokemon",
    name: "포켓몬과 결혼한 사람이 있었다",
    desc: "해당 포켓몬을 임의의 포켓몬과 교체합니다. 모든 능력치가 1.1배 증가하는 증강을 추가로 얻습니다.",
    isEligible: (pokemon) => !["0908", "0282", "0428", "0700"].includes(pokemon.dexNo),
    pickTarget: (pokemon, battle) => pickUniqueReplacementCandidate(["메가가디안", "님피아 (특수딜탱)", "메가이어롭", "마스카나"], resolveTeamMembers(pokemon, battle, null)),
    grantAugmentId: "lifePartner",
  }),
  createReplacementAugment({
    id: "sacrificeGod",
    name: "신을 제물로",
    desc: "해당 포켓몬을 임의의 포켓몬과 교체합니다. 모든 능력치가 1.5배 증가하는 영구적인 버프를 추가로 획득합니다.",
    isEligible: (pokemon) => Boolean(pokemon?.feature?.legendary || pokemon?.legendary),
    pickTarget: (pokemon, battle) => {
      const currentSampleName = pokemon.sampleName || pokemon.id;
      const nonLegendaries = (sampleList.items || []).filter((item) => !Boolean(item?.feature?.legendary || item?.legendary) && (item.sampleName || item.id) !== currentSampleName);
      const picked = pickUniqueReplacementCandidate(nonLegendaries, resolveTeamMembers(pokemon, battle, null));
      return picked ? picked.sampleName || picked.id : null;
    },
    grantAugmentId: "soulMinion",
  }),
  createReplacementAugment({
    id: "magikarpJump",
    name: "최강의 잉어킹",
    desc: "현재 포켓몬을 조금 많이 특별한 잉어킹과 교체합니다.",
    fixedTargetLabel: "잉어킹",
    shiftUp: true,
    imageOptions: { shiftUp: true, offsetY: -4.5, scale: 1.35 },
    isEligible: (pokemon, battle, team) => !hasPokemonOnTeam(team, "0129"),
    pickTarget: "잉어킹",
  }),
  createReplacementAugment({
    id: "blackNight",
    name: "가라르의 미래를 지키기 위해 지금부터 블랙 나이트를 일으킬 거란다!",
    shortName: "블랙 나이트",
    desc: "현재 포켓몬을 무한다이노와 교체합니다.\n무한다이맥스 증강을 추가로 획득합니다.",
    fixedTargetLabel: "무한다이노",
    shiftUp: false,
    imageOptions: { shiftUp: false, offsetY: 2.5, scale: 1.02 },
    isEligible: (pokemon, battle, team) => !hasPokemonOnTeam(team, "0890"),
    pickTarget: "무한다이노",
    grantAugmentId: "eternamax",
  }),
  createReplacementAugment({
    id: "ninjaAppeared",
    name: "그런데 그때 닌자가 나타났다",
    desc: "현재 포켓몬을 개굴닌자와 교체합니다.\n지닌 물건을 선택할 수 있습니다.",
    fixedTargetLabel: "개굴닌자",
    shiftUp: true,
    imageOptions: { shiftUp: true, offsetY: -3.5, scale: 1.15 },
    isEligible: (pokemon, battle, team) => !hasPokemonOnTeam(team, "0658"),
    pickTarget: (pokemon, battle, options) => {
      const candidateNames = ["개굴닌자", "메가개굴닌자", "지우개굴닌자"];
      return options?.selectedSampleName || candidateNames[Math.floor(Math.random() * candidateNames.length)];
    },
  }),
  createReplacementAugment({
    id: "geniusOfTransformation",
    name: "변환자재",
    desc: "현재 포켓몬을 변환자재 포켓몬 중 하나와 교체합니다.\n변환자재가 매 공격마다 발동되는 증강을 추가로 획득합니다.",
    isEligible: (pokemon, battle, team) => {
      const proteanDexes = ["0815", "0908", "0658"];
      if (proteanDexes.includes(pokemon?.dexNo)) return false;
      return !proteanDexes.every((dex) => hasPokemonOnTeam(team, dex));
    },
    pickTarget: (pokemon, battle) => pickUniqueReplacementCandidate(["에이스번", "마스카나", "개굴닌자"], resolveTeamMembers(pokemon, battle, null)),
    grantAugmentId: (newPoke) => (newPoke.abil?.name === "리베로" || newPoke.originalAbil?.name === "리베로" ? "libero" : "protean"),
  }),
];

// --- 내부 헬퍼 함수 ---

// 교체 증강 가중치: 일반 증강 0개 -> 100, 1개 -> 50, 2개 이상 -> 0 (진안상애/무례하긴 순애야 보유 시 0)
function getReplacementAugmentWeight(pokemon) {
  if (pokemon?.hasAugment?.("jinanSangae") || pokemon?.hasAugment?.("rudePureLove")) return 0;
  const count = getNormalAugmentCount(pokemon);
  if (count === 0) return 100;
  if (count === 1) return 50;
  return 0;
}

// 팀 중복을 피해 후보 풀에서 교체할 포켓몬 1마리 추첨
export function pickUniqueReplacementCandidate(candidates, team, { getDexNo } = {}) {
  if (!Array.isArray(candidates) || candidates.length === 0) return null;
  const resolveDex =
    typeof getDexNo === "function"
      ? getDexNo
      : (entry) => {
          if (typeof entry === "string") return sampleList.getDataBySampleName(entry)?.dexNo;
          return entry?.dexNo;
        };
  const available = candidates.filter((entry) => !hasPokemonOnTeam(team, resolveDex(entry)));
  const pool = available.length > 0 ? available : candidates;
  return pool[Math.floor(Math.random() * pool.length)];
}

// 포켓몬 교체 증강 공통 생성기
export function createReplacementAugment({ id, name, desc, weight = (pokemon) => getReplacementAugmentWeight(pokemon), fixedTargetLabel = null, isEligible = null, pickTarget, grantAugmentId = null, afterReplace = null, ...rest }) {
  return {
    id,
    name,
    desc,
    isReplacement: true,
    screenText: function (target, prevPokeName) {
      const fromName = prevPokeName || "포켓몬";
      const toName = fixedTargetLabel || target?.name || "";
      return josa(`[증강] ${fromName}#{이} ${toName}#{으로} 교체되었다!`);
    },
    logModalText: function (target, prevPokeName) {
      const fromName = prevPokeName || "포켓몬";
      const toName = fixedTargetLabel || target?.name || "";
      return josa(`${fromName}#{이} ${toName}#{으로} 교체되었다!`);
    },
    cost: "-",
    weight,
    isEligible: (pokemon, battle, team, options) => {
      if (!options?.isBattleStartAugment) return false;
      if (getReplacementAugmentWeight(pokemon) <= 0) return false;
      return typeof isEligible === "function" ? isEligible(pokemon, battle, team, options) : true;
    },
    onApply: function (pokemon, battle, options) {
      const pickedTarget = typeof pickTarget === "function" ? pickTarget.call(this, pokemon, battle, options) : pickTarget;
      if (!pickedTarget) return;
      const newPoke = replacePokemon(pokemon, pickedTarget, battle, { resetAugments: true });
      if (!newPoke) return;

      const resolvedGrantId = typeof grantAugmentId === "function" ? grantAugmentId(newPoke, battle, options) : grantAugmentId;
      if (resolvedGrantId) {
        const grantAug = findAugmentById(resolvedGrantId);
        if (grantAug) {
          if (typeof newPoke.applyAugment === "function") {
            const grantOptions = options ? { ...options, replaceSlot: undefined } : undefined;
            newPoke.applyAugment(grantAug, battle, grantOptions);
          } else {
            if (!newPoke.augments) newPoke.augments = [];
            if (!newPoke.augments.some((a) => (typeof a === "string" ? a === resolvedGrantId : a?.id === resolvedGrantId))) {
              newPoke.augments.push({ ...grantAug });
              if (typeof grantAug.onApply === "function") grantAug.onApply(newPoke, battle, options);
            }
          }
        }
      }

      if (typeof afterReplace === "function") {
        afterReplace.call(this, newPoke, battle, options);
      }
    },
    ...rest,
  };
}

// 증강에서 포켓몬을 다른 포켓몬으로 교체/변경하는 공통 함수
function replacePokemon(pokemon, newPokemonOrId, battle, options = {}) {
  if (!pokemon) return null;
  const newPoke = typeof newPokemonOrId === "string" ? generatePokemonInstance(newPokemonOrId, pokemon.team || "player") : newPokemonOrId;
  if (!newPoke) return pokemon;
  newPoke.originalIndex = pokemon.originalIndex !== undefined ? pokemon.originalIndex : 0;
  newPoke.isFirst = Boolean(pokemon.isFirst);

  const shouldResetAugments = options?.resetAugments !== false;
  if (shouldResetAugments) {
    newPoke.augments = [];
  } else {
    const excludeId = options?.excludeAugmentId;
    newPoke.augments = (pokemon.augments || []).filter((a) => a && (excludeId ? a.id !== excludeId : true) && a.cost !== "-");
  }

  Object.keys(pokemon).forEach((key) => {
    if (!Object.prototype.hasOwnProperty.call(newPoke, key)) {
      delete pokemon[key];
    }
  });

  Object.setPrototypeOf(pokemon, Object.getPrototypeOf(newPoke));
  Object.assign(pokemon, newPoke);
  pokemon.augments = newPoke.augments;
  pokemon.img_id = newPoke.img_id || null;
  pokemon.isMega = false;
  delete pokemon.isEternamax;

  if (battle) {
    const targetIdx = pokemon.originalIndex;
    const isNpc = pokemon.team === "npc";
    if (!isNpc) {
      if (battle.player === pokemon || (targetIdx !== undefined && battle.player?.originalIndex === targetIdx)) {
        battle.player = pokemon;
      } else if (battle.playerBench1 === pokemon || (targetIdx !== undefined && battle.playerBench1?.originalIndex === targetIdx)) {
        battle.playerBench1 = pokemon;
      } else if (battle.playerBench2 === pokemon || (targetIdx !== undefined && battle.playerBench2?.originalIndex === targetIdx)) {
        battle.playerBench2 = pokemon;
      }
    } else {
      if (battle.npc === pokemon || (targetIdx !== undefined && battle.npc?.originalIndex === targetIdx)) {
        battle.npc = pokemon;
      } else if (battle.npcBench1 === pokemon || (targetIdx !== undefined && battle.npcBench1?.originalIndex === targetIdx)) {
        battle.npcBench1 = pokemon;
      } else if (battle.npcBench2 === pokemon || (targetIdx !== undefined && battle.npcBench2?.originalIndex === targetIdx)) {
        battle.npcBench2 = pokemon;
      }
    }
  }

  return pokemon;
}

// 스카우트 증강 후보 풀 조회 (현재 팀 도감번호 및 중복 제외)
export const getScoutCandidatePool = (team = []) => {
  const teamDexNos = new Set((Array.isArray(team) ? team : []).map((pokemon) => pokemon?.dexNo).filter(Boolean));
  const seenDexNos = new Set();

  return (sampleList.items || []).filter((sample) => {
    if (!sample?.dexNo || teamDexNos.has(sample.dexNo) || seenDexNos.has(sample.dexNo)) return false;
    seenDexNos.add(sample.dexNo);
    return true;
  });
};

// 스카우트 증강 선택지 추첨 (기본 10마리, 10% 확률로 초전설 1마리 포함)
export const drawScoutCandidates = (team = [], count = 10) => {
  const pool = getScoutCandidatePool(team);
  const legendaryCandidates = pool.filter((candidate) => candidate.feature?.legendary);
  const regularCandidates = pool.filter((candidate) => !candidate.feature?.legendary);
  const includeLegendary = legendaryCandidates.length > 0 && Math.random() < 0.1;
  const selected = [...regularCandidates];

  for (let index = selected.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [selected[index], selected[randomIndex]] = [selected[randomIndex], selected[index]];
  }

  const candidates = selected.slice(0, count - (includeLegendary ? 1 : 0));
  if (includeLegendary && candidates.length < count) {
    const randomIndex = Math.floor(Math.random() * legendaryCandidates.length);
    candidates.push(legendaryCandidates[randomIndex]);
  }

  for (let index = candidates.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [candidates[index], candidates[randomIndex]] = [candidates[randomIndex], candidates[index]];
  }

  return candidates;
};
