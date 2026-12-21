import { findAugmentById } from "../util/augmentRegistry";
import { isTankPokemon, isPhysicalPokemon } from "../util/augmentUtils";
import { getAugmentedStat } from "../../../calc/getStat";
import { getMultiplier } from "../../../calc/rankStat";
import { getRevolutionSuccessProbability, getRevolutionMultiplier } from "./synergyAugments";

// 버프 증강 (필드 위 포켓몬이 아니어도 등장)
export const BUFF_AUGMENTS = [
  {
    id: "nanoEnhancer",
    name: "나노강화제",
    desc: "해당 포켓몬의 HP를 250 회복시키고\n입히는 피해량을 50% 증가, 받는 피해량이 50% 감소시킵니다.",
    screenText: function (pokemon) {
      return `[증강 나노강화제] ${pokemon?.names?.("는")} 나노강화 효과를 받았다!`;
    },
    statusModalText: function () {
      return "이번 라운드 동안 입히는 피해량이 50% 증가하고 받는 피해량이 50% 감소합니다.";
    },
    cost: "-",
    buf: true,
    weight: 100,
    noCarryover: true,
    isEligible: (pokemon) => !pokemon?.hasAugment?.("nanoEnhancer"),
    onApply: function (pokemon) {
      if (!pokemon || pokemon.faint || pokemon.hp <= 0) return;
      pokemon.hp = Math.min(pokemon.maxHp, pokemon.hp + 250);
    },
  },
  {
    id: "rush",
    name: "돌진",
    desc: "몬스터의 공격과 특수공격, 스피드를 라운드 종료시까지 70% 올린다.",
    cost: "-",
    buf: true,
    noCarryover: true,
    isEligible: (pokemon) => !pokemon?.hasAugment?.("rush"),
  },
  {
    id: "fluidity",
    name: "유체화",
    desc: "이번 라운드 동안 해당 포켓몬의 스피드가 2배 증가합니다.",
    cost: "-",
    buf: true,
    noCarryover: true,
  },
  {
    id: "sandevistan",
    name: "산데비스탄",
    desc: "이번 라운드 동안 해당 포켓몬의 모든 기술의 우선도가 1 증가합니다.",
    cost: "-",
    buf: true,
    noCarryover: true,
    isEligible: (pokemon) => !pokemon?.hasAugment?.("sandevistan"),
    // speedCheck.js에 구현
  },
  {
    id: "jeabongchim250000",
    name: `"제아봉침 이십 오만배."`,
    desc: "이번 라운드 동안 해당 포켓몬의 모든 능력치가 25만배 증가합니다.",
    cost: "-",
    buf: true,
    noCarryover: true,
    weight: 10,
    isEligible: (pokemon) => !pokemon?.hasAugment?.("jeabongchim250000"),
    // getStat.js에 구현
  },
  {
    id: "growUp",
    name: "커져라!",
    desc: "이번 라운드 동안 해당 포켓몬의 HP가 2.5배가 됩니다.",
    cost: "-",
    buf: true,
    noCarryover: true,
    isEligible: (pokemon) => !pokemon?.hasAugment?.("growUp") && pokemon?.hp >= pokemon?.maxHp,
    onApply: (pokemon) => {
      if (pokemon && typeof pokemon.hp === "number") {
        pokemon.hp = Math.min(pokemon.maxHp, Math.round(pokemon.hp * 2.5));
      }
    },
  },
  {
    id: "millenniumShield",
    name: "천년 방패",
    desc: "이번 라운드 동안 해당 포켓몬의 방어와 특수방어, HP가 2배가 됩니다.",
    cost: "-",
    buf: true,
    noCarryover: true,
    isEligible: (pokemon) => !pokemon?.hasAugment?.("millenniumShield"),
    onApply: (pokemon) => {
      if (pokemon && typeof pokemon.hp === "number") {
        pokemon.hp = Math.min(pokemon.maxHp, Math.round(pokemon.hp * 2));
      }
    },
    // getStat.js / hpCalculate.js에 구현
  },
  {
    id: "axeOfDespair",
    name: "데몬의 도끼",
    desc: "장착 몬스터의 공격력을 이번 라운드 동안 1000 올린다.",
    cost: "-",
    buf: true,
    noCarryover: true,
    weight: (pokemon) => (isTankPokemon(pokemon) ? 30 : 100),
    isEligible: (pokemon) => isPhysicalPokemon(pokemon),
  },
  {
    id: "onePunchMan",
    name: "진심 펀치",
    desc: "이번 라운드 동안 공격 기술의 위력이 999배 증가합니다.",
    cost: "-",
    buf: true,
    noCarryover: true,
    weight: 10,
    // damageCalculate.js에 구현
  },
  {
    id: "allOrNothing",
    name: "모 아니면 도",
    desc: "이번 라운드 동안 공격과 특수공격 중 하나가 3배가 되고 다른 하나가 절반이 됩니다.",
    selDesc: function (pokemon, battle) {
      const stat = pokemon?.stat;
      if (stat && typeof stat.atk === "number" && typeof stat.catk === "number") {
        const atkRank = Number(pokemon?.tempStatus?.rank?.atk ?? 0);
        const catkRank = Number(pokemon?.tempStatus?.rank?.catk ?? 0);
        const atkVal = Math.floor(getAugmentedStat(pokemon, "atk", battle) * getMultiplier(atkRank));
        const catkVal = Math.floor(getAugmentedStat(pokemon, "catk", battle) * getMultiplier(catkRank));
        return `이번 라운드 동안 공격(${atkVal})과 특수공격(${catkVal}) 중 하나가 3배가 되고 다른 하나가 절반이 됩니다.`;
      }
      return this.desc;
    },
    screenText: function (target, prevPokeName, options) {
      const pick = options?.targetStat || this?.allOrNothingResult;
      return pick === "atk" ? "[증강] 공격이 3배, 특수공격이 절반이 되었다!" : "[증강] 특수공격이 3배, 공격이 절반이 되었다!";
    },
    logModalText: function (target, prevPokeName, options) {
      const pick = options?.targetStat || this?.allOrNothingResult;
      return pick === "atk" ? "공격이 3배, 특수공격이 절반이 되었다!" : "특수공격이 3배, 공격이 절반이 되었다!";
    },
    statusModalText: function (pokemon, battle, options) {
      const pick = options?.targetStat || pokemon?.augments?.find((augment) => augment.id === "allOrNothing")?.allOrNothingResult || this?.allOrNothingResult;
      const stat = pokemon?.stat;
      if (stat && typeof stat.atk === "number" && typeof stat.catk === "number") {
        const atkRank = Number(pokemon?.tempStatus?.rank?.atk ?? 0);
        const catkRank = Number(pokemon?.tempStatus?.rank?.catk ?? 0);
        const atkVal = Math.floor(getAugmentedStat(pokemon, "atk", battle) * getMultiplier(atkRank));
        const catkVal = Math.floor(getAugmentedStat(pokemon, "catk", battle) * getMultiplier(catkRank));
        if (pick === "atk") {
          return `공격(${atkVal})이 3배가 되고 특수공격(${catkVal})이 절반이 되었습니다.`;
        }
        if (pick === "catk") {
          return `특수공격(${catkVal})이 3배가 되고 공격(${atkVal})이 절반이 되었습니다.`;
        }
      }
      if (pick === "atk") {
        return "공격이 3배가 되고 특수공격이 절반이 되었습니다.";
      }
      if (pick === "catk") {
        return "특수공격이 3배가 되고 공격이 절반이 되었습니다.";
      }
      return this.desc;
    },
    cost: 3,
    buf: true,
    noCarryover: true,
    weight: (pokemon) => (isTankPokemon(pokemon) ? 30 : 100),
    onApply: function (pokemon, battle, options) {
      if (!pokemon) return;
      const pick = options?.targetStat || (Math.random() < 0.5 ? "atk" : "catk");
      this.allOrNothingResult = pick;
      pokemon.allOrNothingResult = pick;
    },
  },
  {
    id: "revolution",
    name: `실패하면 반역,\n성공하면 혁명 아닙니까!`,
    desc: `룰렛을 돌려 성공하면 이번 라운드 동안 모든 능력치가 증가합니다. 증가 수치는 성공 확률에 반비례 합니다.`,
    screenText: function (target, prevPokeName, options) {
      const result = options?.revolutionResult ?? this?.revolutionResult ?? "failure";
      const mult = Number(options?.revolutionMultiplier ?? this?.revolutionMultiplier ?? target?.revolutionMultiplier ?? 1);
      return result === "success" ? `[증강] ${target.name}의 모든 능력치가 ${mult}배 증가하였다!` : `[증강] ${target.name}의 혁명이 실패하였다...`;
    },
    logModalText: function (target, prevPokeName, options) {
      const result = options?.revolutionResult ?? this?.revolutionResult ?? "failure";
      const mult = Number(options?.revolutionMultiplier ?? this?.revolutionMultiplier ?? target?.revolutionMultiplier ?? 1);
      return result === "success" ? `모든 능력치가 ${mult}배 증가하였다!` : `아무 일도 일어나지 않았다...`;
    },
    statusModalText: function (pokemon, battle, options) {
      const result = options?.revolutionResult ?? this?.revolutionResult ?? "failure";
      const mult = Number(options?.revolutionMultiplier ?? this?.revolutionMultiplier ?? pokemon?.revolutionMultiplier ?? 1);
      return result === "success" ? `모든 능력치가 ${mult}배 증가하였습니다.` : `실패하여 아무 변화가 없습니다.`;
    },
    cost: 2,
    buf: true,
    noCarryover: true,
    onApply: function (pokemon, battle, options) {
      const rawProb = options?.revolutionProbability ?? this?.revolutionProbability ?? (options?.revolutionCost ? getRevolutionSuccessProbability(options.revolutionCost) : 100);
      const probability = Math.max(10, Math.min(100, Math.round(Number(rawProb) / 10) * 10 || 10));
      const multiplier = Number(options?.revolutionMultiplier ?? this?.revolutionMultiplier ?? getRevolutionMultiplier(probability));
      const result = options?.revolutionResult ?? this?.revolutionResult;
      const resolvedResult = result === "success" ? "success" : "failure";
      this.revolutionProbability = probability;
      this.revolutionMultiplier = multiplier;
      this.revolutionResult = resolvedResult;
      if (pokemon) {
        pokemon.revolutionProbability = probability;
        pokemon.revolutionMultiplier = multiplier;
        pokemon.revolutionResult = resolvedResult;
      }
    },
  },
  {
    id: "montyHall",
    name: "몬티 홀 문제",
    desc: "3개의 문 중 하나를 선택합니다. 선택 시 한 번 바꿀 기회를 얻습니다. 올바른 문을 고르면 이번 라운드 동안 모든 능력치가 2배 증가합니다.",
    cost: "-",
    noCarryover: true,
    isEligible: (pokemon) => {
      if (!pokemon) return false;
      return !pokemon.hasAugment?.("montyHallResult") && !pokemon.hasAugment?.("montyHallSuccess") && !pokemon.hasAugment?.("montyHallFail") && !pokemon.hasAugment?.("montyHall");
    },
    screenText: function (target, prevPokeName, options) {
      const targetName = typeof target?.names === "function" ? target.names("는") : `${target?.name || "포켓몬"}은`;
      if (options?.isSuccess) {
        return `[증강] ${targetName} 정답을 맞춰 이번 라운드 동안 모든 능력치가 2배 증가했다!`;
      }
      return `[증강] ${targetName} 정답을 맞추는데 실패했다...`;
    },
    logModalText: function (target, prevPokeName, options) {
      if (options?.isSuccess) {
        return "정답을 맞춰 이번 라운드 동안 모든 능력치가 2배 증가했습니다.";
      }
      return "정답을 맞추지 못해 아무런 효과를 얻지 못했습니다.";
    },
    onApply: function (pokemon, battle, options) {
      if (!pokemon || !options?.isSuccess) return;
      pokemon.applyAugment({ id: "montyHallResult", montyHallCorrect: true }, battle);
    },
  },
  {
    id: "pokemonQuiz",
    name: "포켓몬 퀴즈",
    desc: "퀴즈를 맞추면 이번 라운드 동안 모든 능력치가 2배 증가합니다.",
    cost: "-",
    noCarryover: true,
    isEligible: (pokemon) => {
      if (!pokemon) return false;
      const hasExpertOrQuiz =
        typeof pokemon.hasAugment === "function"
          ? pokemon.hasAugment("pokemonQuizExpert") || pokemon.hasAugment("pokemonQuiz")
          : (pokemon.augments || []).some((augment) => {
              const id = typeof augment === "string" ? augment : augment?.id;
              return id === "pokemonQuizExpert" || id === "pokemonQuiz";
            });
      return !hasExpertOrQuiz;
    },
    screenText: function (target, prevPokeName, options) {
      const targetName = typeof target?.names === "function" ? target.names("는") : `${target?.name || "포켓몬"}은`;
      if (options?.isCorrect) {
        return ["정답!", `[증강] ${targetName} 퀴즈를 맞춰 이번 라운드 동안 모든 능력치가 2배 증가하였다!`];
      }
      return ["오답!", `[증강] ${targetName}퀴즈를 틀려 아무런 효과도 얻지 못했다...`];
    },
    logModalText: function (target, prevPokeName, options) {
      if (options?.isCorrect) {
        return "퀴즈를 맞추고 이번 라운드 동안 모든 능력치가 2배 증가하는 버프를 획득했습니다.";
      }
      return "퀴즈를 맞추지 못해 효과를 얻지 못했습니다.";
    },
    onApply: function (pokemon, battle, options) {
      if (!pokemon || !options?.isCorrect) return;
      pokemon.applyAugment({ id: "pokemonQuizExpert", pokemonQuizCorrect: true }, battle);
    },
  },
  {
    id: "pokemonQuizExpert",
    name: "포켓몬 퀴즈",
    desc: function () {
      if (this.pokemonQuizCorrect === false) {
        return "아무런 효과가 없습니다.";
      } else {
        return "이번 라운드 동안 모든 능력치가 2배 증가합니다.";
      }
    },
    buf: true,
    noCarryover: true,
    isRandom: false,
    weight: "-",
  },
  {
    id: "montyHallResult",
    name: "몬티 홀",
    desc: function () {
      if (this.montyHallCorrect === false) {
        return "아무런 효과가 없습니다.";
      } else {
        return "이번 라운드 동안 모든 능력치가 2배 증가합니다.";
      }
    },
    buf: true,
    noCarryover: true,
    isRandom: false,
    weight: "-",
  },
];

export const PERMANENT_BUFF_AUGMENTS = [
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
    buf: true,
    permanent: true,
    weight: (pokemon) => 1 + (Array.isArray(pokemon?.augments) ? pokemon.augments.length : 0) * 30,
    isEligible: (pokemon) => !pokemon.hasAugment?.("highRiskBuff") && !pokemon.hasAugment?.("highRiskCurse"),
    onApply: function (pokemon, battle, options) {
      if (!pokemon) return;
      const pickedResult = options?.highRiskResult === "buff" || options?.highRiskResult === "curse" ? options.highRiskResult : Math.random() < 0.5 ? "buff" : "curse";
      const grantedId = pickedResult === "buff" ? "highRiskBuff" : "highRiskCurse";
      const grantedAug = findAugmentById(grantedId);
      if (grantedAug) {
        pokemon.applyAugment(grantedAug, battle, options);
      }
      options.resolvedHighRiskResult = pickedResult;
      options.resolvedGrantedId = grantedId;
      options.resolvedGrantedAug = grantedAug;
    },
  },
  {
    id: "rudePureLove",
    name: "무례하긴, 순애야.",
    desc: "모든 능력치가 1.3배 증가하는 영구적인 버프를 얻습니다. 해당 포켓몬은 엔트리에서 교체할 수 없습니다.",
    cost: "-",
    buf: true,
    permanent: true,
    weight: (pokemon) => 310 - 150 * (Array.isArray(pokemon?.augments) ? pokemon.augments.length : 0),
    isEligible: (pokemon, battle) => {
      if (battle?.teamOption !== "트레이드") return false;
      return !battle.hasAugmentOnTeam?.(pokemon, "jinanSangae");
    },
    onApply: function (pokemon, battle, options) {
      if (!pokemon) return;
      const buffAug = findAugmentById("jinanSangae");
      pokemon.applyAugment(buffAug, battle, options);
    },
  },
  {
    id: "jinanSangae",
    name: "진안상애",
    desc: "모든 능력치가 1.3배 증가합니다.\n해당 포켓몬은 엔트리에서 교체할 수 없습니다.",
    buf: true,
    permanent: true,
    isRandom: false,
    weight: "-",
    isEligible: () => false,
  },
  {
    id: "highRiskBuff",
    name: "하이 리턴",
    desc: "모든 공격의 데미지가 3배가 됩니다.",
    buf: true,
    permanent: true,
    isRandom: false,
    weight: "-",
  },
];

export const PERMANENT_CURSE_AUGMENT = {
  id: "highRiskCurse",
  name: "하이 리스크",
  desc: "모든 공격의 데미지가 절반이 됩니다.",
  curse: true,
  permanent: true,
  isRandom: false,
  weight: "-",
};
