// '도박 중독' 시너지를 보유한 경우 도박 증강 1개가 확정 등장
//  필드 위 포켓몬에게만 등장
import { josa } from "josa";
import { STAT_LABELS } from "../../../calc/getStat";
import { findAugmentById } from "../augmentRegistry";
import { hasGamblingAddict } from "../augmentHelpers";

export const GAMBLE_AUGMENTS = [
  {
    id: "russianRoulette",
    name: "러시안룰렛",
    desc: "현재 필드에 나와있는 두 포켓몬 중 하나가 기절합니다.",
    screenText: function (target, prevPokeName, options) {
      const faintedName = options?.resolvedFaintTargetName || options?.faintedPokemonName;
      return faintedName ? josa(`[증강] 러시안룰렛의 총구는 ${faintedName}#{를} 향했다!`) : "[증강] 러시안룰렛의 총구가 멈췄다!";
    },
    logModalText: function (target, prevPokeName, options) {
      const faintedName = options?.resolvedFaintTargetName || options?.faintedPokemonName;
      return faintedName ? josa(`필드의 두 포켓몬 중 ${faintedName}#{이} 기절했습니다.`) : this.desc;
    },
    statusModalText: function (pokemon, battle, options) {
      const faintedName = options?.resolvedFaintTargetName || options?.faintedPokemonName;
      return faintedName ? josa(`필드의 두 포켓몬 중 ${faintedName}#{이} 기절했습니다.`) : this.desc;
    },
    cost: "-",
    isEligible: (pokemon, battle) => hasGamblingAddict(pokemon) && Boolean(battle?.npc && !battle.npc.faint && battle.npc.hp > 0),
    onApply: function (pokemon, battle, options) {
      if (!battle) return;
      const side = options?.faintTarget === "player" || options?.faintTarget === "npc" ? options.faintTarget : Math.random() < 0.5 ? "player" : "npc";
      const faintPoke = side === "npc" ? battle.npc : battle.player;
      if (faintPoke) {
        faintPoke.hp = 0;
        if (!options?.deferFaint) {
          faintPoke.handleFaint?.(battle, options?.enqueue || (() => {}));
        }
      }
      if (options && typeof options === "object") {
        options.resolvedFaintSide = side;
        options.resolvedFaintTarget = faintPoke;
        options.resolvedFaintTargetName = faintPoke?.name || "";
      }
    },
  },
  {
    id: "oddEven",
    name: "홀짝",
    desc: "랜덤한 수치의 랭크업을 얻습니다.",
    logModalText: function (target, prevPokeName, options) {
      const statKey = options?.resolvedStat || options?.statKey;
      const delta = options?.resolvedDelta ?? options?.delta;
      const statLabel = STAT_LABELS[statKey];
      if (statLabel && typeof delta === "number" && !Number.isNaN(delta)) {
        const signed = delta > 0 ? `+${delta}` : `${delta}`;
        return `랜덤한 수치의 랭크업을 얻습니다. (${statLabel} ${signed})`;
      }
      return this.desc;
    },
    statusModalText: function (pokemon, battle, options) {
      const statKey = options?.resolvedStat || options?.statKey;
      const delta = options?.resolvedDelta ?? options?.delta;
      const statLabel = STAT_LABELS[statKey];
      if (statLabel && typeof delta === "number" && !Number.isNaN(delta)) {
        const signed = delta > 0 ? `+${delta}` : `${delta}`;
        return `랜덤한 수치의 랭크업을 얻습니다. (${statLabel} ${signed})`;
      }
      return this.desc;
    },
    cost: "-",
    isEligible: (pokemon) => hasGamblingAddict(pokemon),
    onApply: function (pokemon, battle, options) {
      if (!pokemon) return;
      const statPool = ["atk", "catk", "cdef", "def", "speed"];
      const deltaPool = [-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6];
      const chosenStat = statPool.includes(options?.statKey) ? options.statKey : statPool[Math.floor(Math.random() * statPool.length)];
      let chosenDelta = Number(options?.delta);
      if (!deltaPool.includes(chosenDelta)) {
        chosenDelta = deltaPool[Math.floor(Math.random() * deltaPool.length)];
      }
      pokemon.rankUp?.(battle, options?.enqueue || (() => {}), chosenStat, chosenDelta, null, false);
      if (options && typeof options === "object") {
        options.resolvedStat = chosenStat;
        options.resolvedDelta = chosenDelta;
      }
    },
  },
  {
    id: "highRiskHighReturn",
    name: "하이리스크 하이리턴",
    desc: "모든 공격의 데미지가 3배가 되는 영구 버프 또는 절반이 되는 영구 디버프를 얻습니다.",
    screenText: function (target, prevPokeName, options) {
      const res = options?.resolvedHighRiskResult || options?.highRiskResult;
      const names = target ? target.names("는") : "포켓몬은";
      if (res === "buff") return `[증강] ${names} "하이 리턴" 영구 버프를 얻었다!`;
      if (res === "curse") return `[증강] ${names} "하이 리스크" 영구 디버프를 얻었다!`;
      return `[증강] ${names} "하이리스크 하이리턴" 효과를 얻었다!`;
    },
    logModalText: function (target, prevPokeName, options) {
      const res = options?.resolvedHighRiskResult || options?.highRiskResult;
      if (res === "buff") return "모든 공격의 데미지가 3배가 됩니다.";
      if (res === "curse") return "모든 공격의 데미지가 절반이 됩니다.";
      return this.desc;
    },
    statusModalText: function (pokemon, battle, options) {
      const res = options?.resolvedHighRiskResult || options?.highRiskResult;
      if (res === "buff") return "모든 공격의 데미지가 3배가 됩니다.";
      if (res === "curse") return "모든 공격의 데미지가 절반이 됩니다.";
      return this.desc;
    },
    cost: "-",
    isEligible: (pokemon) => hasGamblingAddict(pokemon) && !pokemon.hasAugment?.("highRiskBuff") && !pokemon.hasAugment?.("highRiskCurse"),
    onApply: function (pokemon, battle, options) {
      if (!pokemon) return;
      const pickedResult = options?.highRiskResult === "buff" || options?.highRiskResult === "curse" ? options.highRiskResult : Math.random() < 0.5 ? "buff" : "curse";
      const grantedId = pickedResult === "buff" ? "highRiskBuff" : "highRiskCurse";
      const grantedAug = findAugmentById(grantedId);
      if (grantedAug) {
        pokemon.applyAugment(grantedAug, battle, options);
      }
      if (options && typeof options === "object") {
        options.resolvedHighRiskResult = pickedResult;
        options.resolvedGrantedId = grantedId;
        options.resolvedGrantedAug = grantedAug;
      }
    },
  },
];

export const GAMBLE_EFFECT_AUGMENTS = [
  {
    id: "highRiskBuff",
    name: "하이 리턴",
    desc: "모든 공격의 데미지가 3배가 됩니다.",
    buf: true,
    permanent: true,
    isRandom: false,
    weight: "-",
  },
  {
    id: "highRiskCurse",
    name: "하이 리스크",
    desc: "모든 공격의 데미지가 절반이 됩니다.",
    curse: true,
    permanent: true,
    isRandom: false,
    weight: "-",
  },
];
