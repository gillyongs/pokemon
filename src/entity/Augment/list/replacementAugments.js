/**
 * [포켓몬 교체 증강 공통 규칙]
 *   - 가중치 로직 (getReplacementAugmentWeight): 일반 증강 0개 → 100, 1개 → 50, 2개 이상 → 0
 *   - "진안상애" 또는 "무례하긴, 순애야." 보유 시 등장 차단
 *   - 배틀 시작 시 최초 증강 선택(options.isBattleStartAugment === true)에만 등장
 */
import { josa } from "josa";
import sampleList from "../../Pokemon/pokemonSampleList";
import { findAugmentById } from "../augmentRegistry";
import { isSynergyAugmentId } from "../augmentSynergyData";
import { getScoutCandidatePool } from "../scoutCandidates";
import { hasPokemonOnTeam, resolveTeamMembers } from "../augmentHelpers";
import { isBearPokemon, replacePokemon, syncTeamBearBuffs } from "../teamBuffSync";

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
    id: "threeBears",
    name: "곰은 사람을 찢어",
    desc: "현재 포켓몬을 곰 포켓몬 중 한마리와 교체합니다. 곰 포켓몬의 수에 따라 능력치가 증가하는 증강을 추가로 획득합니다.",
    isEligible: (pokemon) => !isBearPokemon(pokemon),
    pickTarget: (pokemon, battle) => {
      const candidates = [
        { sampleName: "다투곰", dexNo: "0901" },
        { sampleName: "달투곰", dexNo: "0901" },
        { sampleName: "악라오스", dexNo: "0892" },
        { sampleName: "물라오스", dexNo: "0892" },
        { sampleName: "툰베어", dexNo: "0614" },
        { sampleName: "이븐곰", dexNo: "0760" },
      ];
      const otherTeammates = resolveTeamMembers(pokemon, battle, null).filter((p) => p !== pokemon);
      const picked = pickUniqueReplacementCandidate(candidates, otherTeammates);
      return picked ? picked.sampleName : null;
    },
    grantAugmentId: "threeBearsHouse",
    afterReplace: (newPoke, battle) => {
      syncTeamBearBuffs(battle);
    },
  }),
  {
    id: "threeBearsHouse",
    name: "곰 세마리가 한 집에 있어",
    desc: "팀의 곰 포켓몬 수에 따라 모든 능력치가 증가합니다.",
    screenText: function (target) {
      return `[증강] ${target ? target.names("는") : "포켓몬은"} 팀의 곰 포켓몬 수에 따라 모든 능력치가 증가했다!`;
    },
    statusModalText: function (pokemon, battle) {
      const b = battle || (typeof window !== "undefined" && window.__battle) || null;
      const side = pokemon?.team === "npc" ? "npc" : "player";
      const team = b ? (side === "npc" ? [b.npc, b.npcBench1, b.npcBench2] : [b.player, b.playerBench1, b.playerBench2]).filter(Boolean) : [];
      const count = team.length > 0 ? Math.min(3, Math.max(1, team.filter(isBearPokemon).length)) : this?.bearCount || 1;
      const multMap = { 1: "1.1", 2: "1.3", 3: "1.5" };
      const mult = multMap[count] || (this?.mult ? String(this.mult) : "1.1");
      return `팀에 곰 포켓몬이 ${count}마리 있어 능력치가 ${mult}배 상승합니다.`;
    },
    getDesc: (pokemon, battle, options = null) => {
      if (options?.showCurrentStats) {
        const b = battle || (typeof window !== "undefined" && window.__battle) || null;
        const side = pokemon?.team === "npc" ? "npc" : "player";
        const team = b ? (side === "npc" ? [b.npc, b.npcBench1, b.npcBench2] : [b.player, b.playerBench1, b.playerBench2]).filter(Boolean) : [];
        const count = team.length > 0 ? Math.min(3, Math.max(1, team.filter(isBearPokemon).length)) : 1;
        const multMap = { 1: "1.1", 2: "1.3", 3: "1.5" };
        const mult = multMap[count] || "1.1";
        return `팀에 곰 포켓몬이 ${count}마리 있어 능력치가 ${mult}배 상승합니다.`;
      }
      return "팀의 곰 포켓몬 수에 따라 모든 능력치가 증가합니다.";
    },
    cost: 0,
    weight: (pokemon, battle) => {
      const side = pokemon?.team === "npc" ? "npc" : "player";
      const team = battle ? (side === "npc" ? [battle.npc, battle.npcBench1, battle.npcBench2] : [battle.player, battle.playerBench1, battle.playerBench2]).filter(Boolean) : [];
      const bearCount = team.filter(isBearPokemon).length;
      if (bearCount <= 1) return 100;
      if (bearCount === 2) return 300;
      return 500;
    },
    isEligible: (pokemon) => {
      if (!isBearPokemon(pokemon)) return false;
      const augs = pokemon?.augments || [];
      if (pokemon?.hasAugment?.("threeBearsHouse") || augs.some((a) => (typeof a === "string" ? a === "threeBearsHouse" : a?.id === "threeBearsHouse"))) {
        return false;
      }
      return true;
    },
    onApply: function (pokemon, battle) {
      if (!pokemon) return;
      const side = pokemon?.team === "npc" ? "npc" : "player";
      const team = battle ? (side === "npc" ? [battle.npc, battle.npcBench1, battle.npcBench2] : [battle.player, battle.playerBench1, battle.playerBench2]).filter(Boolean) : [];
      const bearCount = team.filter(isBearPokemon).length || 1;
      const mult = bearCount >= 3 ? 1.5 : bearCount === 2 ? 1.3 : 1.1;

      const houseAug = (pokemon.augments || []).find((a) => (typeof a === "string" ? a === "threeBearsHouse" : a?.id === "threeBearsHouse"));
      if (houseAug && typeof houseAug === "object") {
        houseAug.bearCount = bearCount;
        houseAug.mult = mult;
      }

      syncTeamBearBuffs(battle);
    },
  },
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
  const count = Array.isArray(pokemon?.augments)
    ? pokemon.augments.filter((a) => {
        if (!a) return false;
        const id = typeof a === "string" ? a : a.id;
        return !a.buf && !a.curse && !a.synergy && !isSynergyAugmentId(id);
      }).length
    : 0;
  if (count === 0) return 100;
  if (count === 1) return 50;
  return 0;
}

// 팀 중복을 피해 후보 풀에서 교체할 포켓몬 1마리 추첨
function pickUniqueReplacementCandidate(candidates, team, { getDexNo } = {}) {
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
function createReplacementAugment({ id, name, desc, weight = (pokemon) => getReplacementAugmentWeight(pokemon), fixedTargetLabel = null, isEligible = null, pickTarget, grantAugmentId = null, afterReplace = null, ...rest }) {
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
