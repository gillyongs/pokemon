/**
 * [시너지 증강 공통 규칙]
 * - 시너지 증강을 3개 이상 보유 시 시너지 버프 자동 활성화
 *
 * - 증강 등장 로직
 *   -> 시너지 증강 1개 보유 시 50%, 2개 이상 보유 시 30% 확률로 같은 시너지의 미보유 증강 등장
 *   -> 시너지가 이미 활성화됐거나 슬롯이 가득 찬 경우엔 제외
 *   -> 2개의 시너지에 중복되어 속한 경우 및 서로 다른 시너지의 증강을 보유 중인 경우 모두 합집합으로 처리
 *   -> 증강 선택지에서 시너지 증강은 최대 2개 등장하며 같은 시너지 소속의 증강이 중복 등장하지는 않음
 *
 *   -> 다른 팀원이 보유한 시너지에 속한 증강은 등장하지 않음
 *   -> 단 이미 증강을 보유중인 경우엔 예외 (교차 시너지가 있어서 로직상 가능함)
 */
import { getAugmentedStat } from "../../../calc/getStat";
import { getMultiplier } from "../../../calc/rankStat";
import { Skill } from "../../Skill/Skill";
import { addBagItem, getBagItemCount } from "../../BagItem";
import { rollSoulDiceStats } from "../../../component/battleScreen/augment/select/AugmentSoulDiceView";
import { findAugmentById } from "../util/augmentRegistry";
import { hasPokemonName, isTankPokemon, isPhysicalPokemon, isSpecialPokemon, canInflictBurn, canInflictPoison, createFixedTerastalAugment, isBattlePlayerActive } from "../util/augmentUtils";

const hasActiveEnemyType = (pokemon, battle, targetType) => {
  if (!isBattlePlayerActive(pokemon, battle)) return false;
  const enemy = battle?.npc;
  if (!enemy || enemy.faint || enemy.hp <= 0) return false;
  if (typeof enemy.hasType === "function") return enemy.hasType(targetType);
  return enemy.type1 === targetType || enemy.type2 === targetType;
};

export const SYNERGY_AUGMENTS = [
  // ===========================================================================================================================
  {
    id: "giantAbsorption",
    name: "거인의 흡수",
    desc: "매 턴 상대에게 내 최대 HP의 3%만큼 데미지를 주고 해당 수치의 절반만큼 추가 HP를 얻습니다.",
    statusModalText: function (pokemon) {
      const bonusHp = Number(pokemon?.giantBonusHp ?? this?.giantBonusHp ?? 0);
      return `${this.desc}\n(현재 추가 HP: +${bonusHp})`;
    },
    getDesc: (pokemon) => {
      const aug = pokemon?.augments?.find((a) => a.id === "giantAbsorption");
      const bonusHp = Number(pokemon?.giantBonusHp ?? aug?.giantBonusHp ?? 0);
      return `매 턴 상대에게 내 최대 HP의 3%만큼 데미지를 주고 해당 수치의 절반만큼 추가 HP를 얻습니다.\n(현재 추가 HP: +${bonusHp})`;
    },
    synergy: true,
    isRandom: false,
    weight: "-",
    onApply: function (pokemon, battle, options) {
      const bonusHp = Number(options?.giantBonusHp ?? pokemon?.giantBonusHp ?? this.giantBonusHp ?? 0);
      if (pokemon) {
        const hadPrevApplied = Number(pokemon._appliedGiantBonusHp ?? 0) > 0;
        const prevMaxHp = pokemon.maxHp;
        pokemon.giantBonusHp = bonusHp;
        this.giantBonusHp = bonusHp;
        const existingAug = pokemon.augments?.find((a) => a.id === "giantAbsorption");
        if (existingAug) {
          existingAug.giantBonusHp = bonusHp;
        }
        const newMaxHp = pokemon.maxHp;
        if (options?.isCarryover && !hadPrevApplied && bonusHp > 0 && pokemon.hp === prevMaxHp) {
          pokemon.hp = newMaxHp;
        }
        pokemon._appliedGiantBonusHp = bonusHp;
      } else {
        this.giantBonusHp = bonusHp;
      }
    },
  },
  {
    id: "thornmail",
    name: "가시갑옷",
    desc: "체력 + 150, 방어 + 75\n공격에 맞으면 적에게 자신의 방어의 10%에 해당하는 피해를 입힙니다.",
    cost: 2,
    weight: (pokemon) => (isTankPokemon(pokemon) ? 200 : 30),
    onApply: function (pokemon) {
      if (pokemon && !pokemon._thornmailHpApplied && typeof pokemon.hp === "number" && pokemon.hp > 0) {
        pokemon._thornmailHpApplied = true;
        pokemon.hp = Math.min(pokemon.maxHp, pokemon.hp + 150);
      }
    },
    // hpCalculate.js, getStat.js, onHit.js에 구현
  },
  {
    id: "warmogsArmor",
    name: "워모그의 갑옷",
    desc: "체력 + 300\n매 턴 최대 HP의 5%를 회복합니다.\n데미지를 입지 않은 턴엔 15% 회복합니다.",
    cost: 2,
    weight: (pokemon) => (isTankPokemon(pokemon) ? 200 : 30),
    onApply: function (pokemon) {
      if (pokemon && !pokemon._warmogsArmorHpApplied && typeof pokemon.hp === "number" && pokemon.hp > 0) {
        pokemon._warmogsArmorHpApplied = true;
        pokemon.hp = Math.min(pokemon.maxHp, pokemon.hp + 300);
      }
    },
    // hpCalculate.js, turnEnd.js에 구현
  },
  {
    id: "spiritVisage",
    name: "정령의 형상",
    desc: "체력 + 150, 특방 + 100\n해당 포켓몬이 받는 모든 회복 효과가 50% 증가합니다.",
    cost: 2,
    weight: (pokemon) => (isTankPokemon(pokemon) ? 200 : 30),
    onApply: function (pokemon) {
      if (pokemon && !pokemon._spiritVisageHpApplied && typeof pokemon.hp === "number" && pokemon.hp > 0) {
        pokemon._spiritVisageHpApplied = true;
        pokemon.hp = Math.min(pokemon.maxHp, pokemon.hp + 150);
      }
    },
    // hpCalculate.js, getStat.js, PokemonRecover.js에 구현
  },
  // ==================================================
  {
    id: "sunfireCape",
    name: "태양불꽃망토",
    desc: "체력 + 150, 방어 + 50\n상대방에게 접촉 공격을 받았을 때 적에게 화상을 입힙니다. 매 턴 내 최대 HP의 10%만큼 상대에게 데미지를 입힙니다.",
    cost: 2,
    onApply: function (pokemon) {
      if (pokemon && !pokemon._sunfireCapeHpApplied && typeof pokemon.hp === "number" && pokemon.hp > 0) {
        pokemon._sunfireCapeHpApplied = true;
        pokemon.hp = Math.min(pokemon.maxHp, pokemon.hp + 150);
      }
    },
    // hpCalculate.js, getStat.js, onHit.js, turnEnd.js에 구현
  },
  {
    id: "sunfireAegis",
    name: "태양불꽃방패",
    desc: "체력 + 150, 방어 + 50\n상대방에게 접촉 공격을 받았을 때 적에게 화상을 입힙니다.\n화상을 입은 상대에게 받는 데미지가 50% 감소합니다.",
    cost: 2,
    weight: (pokemon) => (isTankPokemon(pokemon) ? 200 : 30),
    onApply: function (pokemon) {
      if (pokemon && !pokemon._sunfireAegisHpApplied && typeof pokemon.hp === "number" && pokemon.hp > 0) {
        pokemon._sunfireAegisHpApplied = true;
        pokemon.hp = Math.min(pokemon.maxHp, pokemon.hp + 150);
      }
    },
    // hpCalculate.js, getStat.js, onHit.js, damageCalculate.js에 구현
  },
  // ====================================================
  // [태양 만세]
  {
    id: "praiseTheSun",
    name: "태양 만세",
    desc: "해당 포켓몬의 최대 HP가 1.5배 증가합니다.\n상대가 화상 데미지를 입었을 경우 해당 수치만큼 체력을 회복합니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
    onApply: function (pokemon) {
      if (pokemon && !pokemon._praiseTheSunHpApplied && typeof pokemon.hp === "number" && pokemon.hp > 0) {
        pokemon._praiseTheSunHpApplied = true;
        pokemon.hp = Math.min(pokemon.maxHp, Math.round(pokemon.hp * 1.5));
      }
    },
    // hpCalculate.js, turnEnd.js에 구현
  },
  {
    id: "sunBreathing",
    name: "히노카미카구라",
    desc: "상대에게 중첩하여 화상을 걸 수 있습니다.\n화상은 중첩될수록 데미지가 강해지며\n추가로 적에게 치유 감소 효과를 부여합니다.",
    cost: 1,
    unlockCondition: "상대에게 화상을 걸 수 있을 경우 등장",
    isEligible: (pokemon) => canInflictBurn(pokemon),
    // ailment.js, turnEnd.js, PokemonRecover.js에 구현
  },
  // =======================================================
  {
    id: "aThousandBlazingSuns",
    name: "타오르는 천 개의 태양",
    desc: "매 턴 필드 위 모든 포켓몬에게 화상을 입힙니다. 화상 상태인 상대에게 입히는 데미지가 2배로 증가합니다.",
    cost: 2,
    // damageCalculate.js, turnEnd.js에 구현
  },
  // ===========================================================
  // [초고열 글라디우스]
  {
    id: "superheatedGladius",
    name: "초고열 글라디우스",
    desc: "공격 전 상대에게 화상을 입힙니다.\n화상 상태인 상대에게 추가로 화상을 입힐 시 최대 HP의 10%의 데미지를 입힙니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
    // skillUse.js, ailment.js에 구현
  },
  {
    id: "salamandra",
    name: "사라만도라",
    desc: "공격 시 적에게 화상을 입힙니다.\n불꽃타입 포켓몬의 경우 공격과 특수공격이 추가로 100 증가합니다.",
    cost: 1,
    // getStat.js, SkillEffect.js에 구현
  },
  {
    id: "flamingKatana",
    name: "화염의 카타나",
    desc: `공격: +65 특공: +40 스피드: +17\n공격 시 50% 확률로 상대 또는 자신이 화상을 입습니다.`,
    cost: 1,
    // getStat.js, SkillEffect.js에 구현
  },
  // =================================================================================================================================
  {
    id: "airmanGaTaosenai",
    name: "에어맨이 쓰러지지 않아",
    desc: "기절할 데미지를 받을 때 총 20번 HP 1로 버팁니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
    statusModalText: function (pokemon) {
      const remain = Number(pokemon?.airmanRemainCount ?? this?.airmanRemainCount ?? 20);
      return `${this.desc}\n(남은 횟수 ${remain}회)`;
    },
    getDesc: (pokemon) => {
      const aug = pokemon?.augments?.find((a) => a.id === "airmanGaTaosenai");
      const remain = Number(pokemon?.airmanRemainCount ?? aug?.airmanRemainCount ?? 20);
      return `기절할 데미지를 받을 때 총 20번 HP 1로 버팁니다.\n(남은 횟수 ${remain}회)`;
    },
    onApply: function (pokemon, battle, options) {
      const remain = Number(options?.airmanRemainCount ?? pokemon?.airmanRemainCount ?? this.airmanRemainCount ?? 20);
      if (pokemon) {
        pokemon.airmanRemainCount = remain;
      }
      this.airmanRemainCount = remain;
    },
  },
  {
    id: "mandoocornEndure",
    name: "슬프게 하지 않게 하려고 버텼다!",
    statusName: function (pokemon) {
      const count = Number(pokemon?.agument?.mandoocornEndureCount || 0);
      const chance = 90 * Math.pow(0.5, count);
      const pct = Number.isInteger(chance) ? chance : Number(chance.toFixed(2));
      return `${this.name} (${pct}%)`;
    },
    desc: "기절할 공격을 받을 때 90% 확률로 HP 1로 버팁니다.\n발동할 때마다 확률이 절반으로 감소합니다.",
    cost: 1,
    // endure.js에 구현
  },
  {
    id: "nothingHappened",
    name: "아무일도 없었다...!",
    statusName: function (pokemon) {
      const used = Boolean(pokemon?.agument?.nothingHappenedUsed);
      return `${this.name} (${used ? "사용됨" : "사용 가능"})`;
    },
    desc: "기절할 데미지를 받을 때 한번 HP 1로 버팁니다.",
    cost: 1,
    // PokemonGetDamage.js에 구현
  },
  // =======================================================================
  {
    id: "butItRefused",
    name: "하지만 버텨냈다.",
    statusName: function (pokemon) {
      const used = Boolean(pokemon?.agument?.butItRefusedUsed);
      return `${this.name} (${used ? "사용됨" : "사용 가능"})`;
    },
    desc: "기절할 공격을 받을 때 한번 HP 1로 버팁니다. 해당 턴 무슨 일이 있어도 기절하지 않습니다.",
    cost: 1,
    // damage.js, PokemonGetDamage.js에 구현
  },
  // =========================================================================
  {
    id: "temmieArmor",
    name: "테미 갑빠옷!!!",
    desc: "방어와 특수방어가 200, 공격과 특수공격이 100 증가하고\n매 턴 HP를 10 회복합니다.\n전투를 넘무 쉽께 만들어 줌",
    synergy: true,
    isRandom: false,
    weight: "-",
    // getStat.js, turnEnd.js에 구현
  },
  {
    id: "strongestAttackFirst",
    name: "왜 다들 처음부터 강한 공격을 하지 않는지 모르겠다니까.",
    desc: "해당 포켓몬이 맨 처음 사용하는 공격 기술의 위력이 3배가 됩니다.",
    cost: 3,
    shortName: "와! 샌즈!",
    isEligible: (pokemon) => pokemon.hasAttackSkill(),
    // damageCalculate.js, skillUse.js에 구현
  },
  {
    id: "annoyingDog",
    name: "짜증나는 개",
    desc: "화면에 짜증나는 개가 나타납니다.\n딱히 특별한 효과는 없습니다.",
    cost: 10,
    unlockCondition: "시너지 내 다른 두 증강 보유 시 등장",
    isEligible: (pokemon) => Boolean(pokemon?.hasAugment?.("strongestAttackFirst") && pokemon?.hasAugment?.("butItRefused")),
    // BattleScreen.js에 구현
  },
  // =================================================================================================================================

  {
    id: "berserk",
    name: "버서크",
    desc: "HP가 절반 이하일때 적에게 입히는 데미지가 2배로 증가합니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
  },
  {
    id: "powerStrike",
    name: "파워 스트라이크",
    desc: "공격 후 적에게 입힌 데미지의 10%에 해당하는 추가 고정 데미지를 입힙니다.",
    cost: 1,
  },
  {
    id: "ironWall",
    name: "아이언 월",
    desc: "매 라운드가 시작될 때 해당 포켓몬에게 최대 HP가 100% 증가하는 버프를 겁니다. (현재 HP는 유지됩니다.)",
    cost: 2,
    onApply: function (pokemon, battle) {
      const buffAug = findAugmentById("ironWallBuff");
      if (buffAug) {
        pokemon?.applyAugment?.(buffAug, battle);
      }
    },
  },
  {
    id: "ironWallBuff",
    name: "아이언 월",
    desc: "최대 HP가 100% 증가합니다.",
    buf: true,
    isRandom: false,
    weight: "-",
    // hpCalculate.js에 구현
  },
  {
    id: "dragonRoar",
    name: "드래곤 로어",
    desc: "HP가 절반 이상일때 스피드가 2배 증가합니다.",
    cost: 3,
    unlockCondition: "필요스킬 : 파워 스트라이크, 아이언 월 1레벨 이상",
    isEligible: (pokemon, battle, team) => {
      if (pokemon.hasAugment?.("dragonRoar")) return false;
      const hasPowerStrike = pokemon.hasAugment?.("powerStrike");
      const hasIronWall = pokemon.hasAugment?.("ironWall");
      return Boolean(hasPowerStrike && hasIronWall);
    },
  },
  // ==============================================================================================================================

  {
    id: "mapleWarrior",
    name: "메이플 용사",
    desc: "파티 전원의 모든 능력치가 15% 증가합니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
    // getStat.js에 구현
  },
  {
    id: "sharpEyes",
    name: "샤프 아이즈",
    desc: "매 라운드가 시작될 때 파티 전원에게 급소 확률이 15%, 급소 데미지가 40% 증가하는 버프를 겁니다.",
    cost: 2,
    onApply: function (pokemon, battle) {
      applyPartyBuff(pokemon, battle, "sharpEyesBuff");
    },
  },
  {
    id: "sharpEyesBuff",
    name: "샤프 아이즈",
    desc: "급소 확률이 15%, 급소 데미지가 40% 증가합니다.",
    buf: true,
    isRandom: false,
    weight: "-",
    // criticalCalculate.js, damageCalculate.js에 구현
  },
  {
    id: "haste",
    name: "헤이스트",
    desc: "매 라운드가 시작될 때 파티 전원에게 스피드가 40 증가하는 버프를 겁니다.",
    cost: 5,
    onApply: function (pokemon, battle) {
      applyPartyBuff(pokemon, battle, "hasteBuff");
    },
  },
  {
    id: "hasteBuff",
    name: "헤이스트",
    desc: "스피드가 40 증가합니다.",
    buf: true,
    isRandom: false,
    weight: "-",
    // getStat.js에 구현
  },
  {
    id: "hyperBody",
    name: "하이퍼 바디",
    desc: "매 라운드가 시작될 때 파티 전원에게 최대 HP가 60% 증가하는 버프를 겁니다.\n(현재 체력은 유지됩니다.)",
    cost: 3,
    onApply: function (pokemon, battle) {
      applyPartyBuff(pokemon, battle, "hyperBodyBuff");
    },
  },
  {
    id: "hyperBodyBuff",
    name: "하이퍼 바디",
    desc: "최대 HP가 60% 증가합니다.",
    buf: true,
    isRandom: false,
    weight: "-",
    // hpCalculate.js에 구현
  },
  // ===============================================================================================================================

  {
    id: "echoOfHero",
    name: "영웅의 메아리",
    desc: "아군 모든 포켓몬의 공격과 특공을 40% 상승시킨다.",
    synergy: true,
    isRandom: false,
    weight: "-",
    // getStat.js에 구현
  },
  {
    id: "threeSnails",
    name: "달팽이 세마리",
    desc: "공격 후 적에게 달팽이 껍질을 던져 추가 고정 데미지를 입힙니다.",
    cost: 2,
  },
  {
    id: "nimbleMoves",
    name: "민첩한 몸놀림",
    desc: "기술 하나를 선택하여 우선도 +1을 추가합니다.",
    selDesc: function () {
      return "기술 하나를 선택하여 우선도 +1을 추가합니다.";
    },
    screenText: function (target, prevPokeName, options) {
      const skillName = options?.nimbleSkillName || options?.chosenSkillName || this?.nimbleSkillName || target?.nimbleSkillName;
      return skillName ? `[증강] ${skillName}의 우선도가 1 증가했다!` : "[증강] 선택한 기술의 우선도가 1 증가했다!";
    },
    logModalText: function (target, prevPokeName, options) {
      const skillName = options?.nimbleSkillName || options?.chosenSkillName || this?.nimbleSkillName || target?.nimbleSkillName;
      return skillName ? `${skillName}의 우선도가 1 증가했다!` : "선택한 기술의 우선도가 1 증가했다!";
    },
    statusModalText: function (pokemon, battle, options) {
      const skillName = options?.nimbleSkillName || options?.chosenSkillName || this?.nimbleSkillName || pokemon?.nimbleSkillName;
      return skillName ? `${skillName}의 우선도가 1 증가했습니다.` : "기술 하나를 선택하여 우선도 +1을 추가합니다.";
    },
    cost: 3,
    onApply: function (pokemon, battle, options) {
      if (!pokemon?.skill) return;
      const validSlots = [1, 2, 3, 4].filter((slot) => pokemon.skill[slot]);
      if (validSlots.length === 0) return;

      const skillName = options?.nimbleSkillName || options?.chosenSkillName || options?.replacedSkillName;
      const chosenSlot = Number(options?.chosenSlot || options?.replaceSlot);
      let targetSkill = null;
      if (chosenSlot && pokemon.skill[chosenSlot]) {
        targetSkill = pokemon.skill[chosenSlot];
      } else if (skillName) {
        const foundSlot = validSlots.find((s) => pokemon.skill[s]?.name === skillName);
        if (foundSlot) targetSkill = pokemon.skill[foundSlot];
      }
      if (!targetSkill) {
        const randomSlot = validSlots[Math.floor(Math.random() * validSlots.length)];
        targetSkill = pokemon.skill[randomSlot];
      }
      if (!targetSkill) return;

      pokemon.nimbleSkillName = targetSkill.name;
      this.nimbleSkillName = targetSkill.name;
      if (options && typeof options === "object") {
        options.nimbleSkillName = targetSkill.name;
      }
    },
  },
  {
    id: "recovery",
    name: "회복",
    desc: "매 턴 최대 HP의 1/5만큼 회복합니다.",
    cost: 1,
  },
  {
    id: "soulDice",
    name: "영혼의 주사위",
    desc: "주사위를 굴려 총 50의 스탯을 얻습니다.\n주사위는 계속 굴릴 수 있습니다.",
    screenText: function () {
      return "[증강] 주사위를 굴려 스탯을 얻었다!";
    },
    logModalText: function (pokemon, battle, options) {
      const stats = options?.soulDiceStats || this?.soulDiceStats || pokemon?.soulDiceStats;
      return `주사위를 굴려 스탯을 얻었습니다.\n(공격:${stats.atk} 방어:${stats.def} 특공:${stats.catk} 특방:${stats.cdef} 스피드:${stats.speed})`;
    },
    statusModalText: function (pokemon, battle, options) {
      const stats = options?.soulDiceStats || this?.soulDiceStats || pokemon?.soulDiceStats;
      return `주사위를 굴려 스탯을 얻었습니다.\n(공격:${stats.atk} 방어:${stats.def} 특공:${stats.catk} 특방:${stats.cdef} 스피드:${stats.speed})`;
    },
    cost: 1,
    weight: 60,
    onApply: function (pokemon, battle, options) {
      const stats = options?.soulDiceStats || rollSoulDiceStats();
      this.soulDiceStats = stats;
      pokemon.soulDiceStats = stats;
    },
  },
  // ================================================================================================================================

  {
    id: "dragonDie",
    name: "용용 죽겠지",
    desc: "드래곤 타입 포켓몬을 2마리 쓰러뜨릴 때마다 모든 능력치가 0.1배 상승합니다.",
    statusModalText: function (pokemon) {
      const count = Number(pokemon?.dragonKillCount ?? this?.dragonKillCount ?? 0);
      return `${this.desc}\n(현재 드래곤 처치: ${count}마리)`;
    },
    getDesc: (pokemon) => {
      const aug = pokemon?.augments?.find((a) => a.id === "dragonDie");
      const count = Number(pokemon?.dragonKillCount ?? aug?.dragonKillCount ?? 0);
      return `드래곤 타입 포켓몬을 2마리 쓰러뜨릴 때마다 모든 능력치가 0.1배 상승합니다.\n(현재 쓰러뜨린 드래곤 포켓몬: ${count}마리)`;
    },
    synergy: true,
    isRandom: false,
    weight: "-",
    onApply: function (pokemon, battle, options) {
      const count = Number(options?.dragonKillCount ?? pokemon?.dragonKillCount ?? this.dragonKillCount ?? 0);
      if (pokemon) {
        pokemon.dragonKillCount = count;
      }
      this.dragonKillCount = count;
    },
  },
  {
    id: "dragonSlayer",
    name: "드래곤 슬레이어",
    desc: "드래곤 타입 포켓몬을 쓰러뜨리면 모든 능력이 1랭크 상승합니다.",
    cost: 0,
    // damage.js에 구현
  },
  {
    id: "dragonHunter",
    name: "용 사냥꾼",
    desc: "드래곤 타입을 상대로 모든 능력치가 2배 증가합니다.",
    cost: 1,
    weight: (pokemon, battle) => (hasActiveEnemyType(pokemon, battle, "드래곤") ? 300 : 10),
    // speedCheck.js(speedCalculate), damageCalculate.js에 구현
  },
  {
    id: "dragonKiller",
    name: "용살자",
    desc: "드래곤 타입 포켓몬에게 2배 데미지를 입힙니다.",
    cost: 0,
    // damageCalculate.js에 구현
  },
  // =============================================================================================================================
  {
    id: "breakTheSky",
    name: "만일 날 방해한다면 하늘이라도 부수어버릴 것이다!",
    desc: "전기, 바위, 얼음 타입 기술을 무효로 받습니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
    // typeEffectCalculate.js, skillFailCheck.js에 구현
  },
  {
    id: "pacheonSingong",
    name: "파천신공",
    desc: "비행 타입을 상대로 모든 능력치가 2배 증가합니다.",
    cost: 1,
    weight: (pokemon, battle) => (hasActiveEnemyType(pokemon, battle, "비행") ? 300 : 10),
    // speedCheck.js(speedCalculate), damageCalculate.js에 구현
  },
  {
    id: "yeokcheonGaemyeong",
    name: "역천개명",
    desc: "비행 타입 포켓몬을 쓰러뜨리면 모든 능력이 1랭크 상승합니다.",
    cost: 0,
    // damage.js에 구현
  },
  createFixedTerastalAugment({
    id: "standOnTheSky",
    name: "내가 하늘에 서겠다.",
    teraType: "비행",
    desc: "비행 타입으로 테라스탈합니다.\n비행 타입 기술의 데미지가 2배 상승합니다.",
    unlockCondition: "테라스탈 가능 및 비행 타입 공격기 보유 시 등장",
    isEligible: (pokemon) => pokemon.getAttackSkills().some((sk) => sk.type === "비행"),
  }),
  // [1회용 강화 기술 -> special/onceSpecialAttack.js] heavenAndEarth (천상천하 유아독존)
  // =============================================================================================================================
  {
    id: "cheonmaGunrimbo",
    name: "천마 군림보",
    desc: "악 타입 기술의 우선도가 1 증가합니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
    // speedCheck.js(priCalculate)에 구현
  },
  createFixedTerastalAugment({
    id: "heavenlyDemonDescent",
    name: "천마 강림",
    teraType: "악",
    desc: "악 타입으로 테라스탈합니다.\n악 타입 기술의 데미지가 2배 상승합니다.",
    unlockCondition: "테라스탈 가능 및 악 타입 공격기 보유 시 등장",
    isEligible: (pokemon) => pokemon.getAttackSkills().some((sk) => sk.type === "악"),
  }),
  {
    id: "cheonmaSingong",
    name: "천마 신공",
    desc: "악 타입 기술의 위력이 2배 증가합니다.",
    cost: 3,
    unlockCondition: "악 타입 공격기 보유 시 등장",
    isEligible: (pokemon) => pokemon.getAttackSkills().some((sk) => sk.type === "악"),
    // damageCalculate.js에 구현
  },
  // [기술교체 증강 -> skillChangeAugments.js] cheonmaPunch (천마 펀치)
  // [1회용 강화 기술 -> special/onceSpecialAttack.js] cheonmaDeathBeam (천마 데스빔)
  // =============================================================================================================================

  {
    id: "wujuStyle",
    name: "우주류 검술",
    desc: "공격 후 적에게 30의 추가 고정 데미지를 입힙니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
  },
  {
    id: "lastManStanding",
    name: "라스트 맨 스탠딩",
    desc: "해당 포켓몬이 마지막에 홀로 남았을 경우 방어와 특수방어가 2.5배 증가합니다.",
    cost: 1,
    // damageCalculate.js에 구현
  },
  {
    id: "lastSamurai",
    name: "라스트 사무라이",
    desc: "해당 포켓몬이 마지막에 홀로 남았을 경우 공격과 특수공격이 2.5배 증가합니다.",
    cost: 2,
    // damageCalculate.js에 구현
  },
  {
    id: "lastWarrior",
    name: "최후의 전사",
    desc: "해당 포켓몬이 마지막에 홀로 남았을 경우 스피드가 2.5배 증가합니다.",
    cost: 3,
    // speedCheck.js(speedCalculate)에 구현
  },
  // ==================================================================================================================================

  {
    id: "mejaisSoulstealer",
    name: "메자이의 영혼약탈자",
    desc: "중첩당 20의 특수공격을 얻습니다. 적을 쓰러뜨릴 때마다 중첩을 하나 얻으며 해당 포켓몬이 기절할 때마다 중첩을 하나 잃습니다.",
    statusModalText: function (pokemon) {
      const stack = Number(pokemon?.mejaiStack ?? this?.mejaiStack ?? 0);
      return `${this.desc}\n(현재 스택: ${stack} / 특수공격 +${stack * 20})`;
    },
    getDesc: (pokemon) => {
      const aug = pokemon?.augments?.find((a) => a.id === "mejaisSoulstealer");
      const stack = Number(pokemon?.mejaiStack ?? aug?.mejaiStack ?? 0);
      return `중첩당 20의 특수공격을 얻습니다. 적을 쓰러뜨릴 때마다 중첩을 하나 얻으며 해당 포켓몬이 기절할 때마다 중첩을 하나 잃습니다.\n(현재 중첩: ${stack})`;
    },
    synergy: true,
    isRandom: false,
    weight: "-",
    onApply: function (pokemon, battle, options) {
      const stack = Number(options?.mejaiStack ?? pokemon?.mejaiStack ?? this.mejaiStack ?? 0);
      if (pokemon) {
        pokemon.mejaiStack = stack;
      }
      this.mejaiStack = stack;
    },
  },
  {
    id: "rabadonsDeathcap",
    name: "라바돈의 죽음모자",
    desc: "특공 + 130\n특수공격이 30% 증가합니다.",
    cost: 1,
    weight: (pokemon) => (isTankPokemon(pokemon) ? 30 : 100),
    unlockCondition: "특수형 포켓몬에게만 등장",
    isEligible: (pokemon) => isSpecialPokemon(pokemon),
    // getStat.js에 구현
  },
  {
    id: "voidStaff",
    name: "공허의 지팡이",
    desc: "특공 + 95\n상대방의 특수방어를 40% 약하게 만듭니다.",
    cost: 1,
    weight: (pokemon) => (isTankPokemon(pokemon) ? 30 : 100),
    unlockCondition: "특수형 포켓몬에게만 등장",
    isEligible: (pokemon) => isSpecialPokemon(pokemon),
    // getStat.js, damageCalculate.js에 구현
  },
  {
    id: "ludensEcho",
    name: "루덴의 메아리",
    desc: "특공 + 100\n공격 후 적에게 특수공격의 5%에 해당하는 추가 고정 데미지를 입힙니다.",
    cost: 1,
    weight: (pokemon) => (isTankPokemon(pokemon) ? 30 : 100),
    unlockCondition: "특수형 포켓몬에게만 등장",
    isEligible: (pokemon) => isSpecialPokemon(pokemon),
    // getStat.js, SkillEffect.js에 구현
  },
  // =========================================================================================================================
  {
    id: "practiceMakesCritical",
    name: "연습이 치명타를 낳는다",
    desc: "공격 시 스택이 쌓이고 스택 당 급소 확률이 1% 증가합니다.",
    statusModalText: function (pokemon) {
      const stack = Number(pokemon?.practiceCritStack ?? this?.practiceCritStack ?? 0);
      return `${this.desc}\n(현재 스택: ${stack} / 급소율 +${stack}%)`;
    },
    getDesc: (pokemon) => {
      const aug = pokemon?.augments?.find((a) => a.id === "practiceMakesCritical");
      const stack = Number(pokemon?.practiceCritStack ?? aug?.practiceCritStack ?? 0);
      return `공격 시 스택이 쌓이고 스택 당 급소 확률이 1% 증가합니다.\n(현재 중첩: ${stack} / 급소 확률 +${stack}%)`;
    },
    synergy: true,
    isRandom: false,
    weight: "-",
    onApply: function (pokemon, battle, options) {
      const stack = Number(options?.practiceCritStack ?? pokemon?.practiceCritStack ?? this.practiceCritStack ?? 0);
      if (pokemon) {
        pokemon.practiceCritStack = stack;
      }
      this.practiceCritStack = stack;
    },
  },
  {
    id: "infinityEdge",
    name: "무한의 대검",
    desc: `급소 확률이 25% 증가합니다.\n공격이 급소에 맞았을때 데미지가 30% 추가로 증가합니다.`,
    cost: 1,
    weight: (pokemon) => (isTankPokemon(pokemon) ? 30 : 100),
    // 치명타 보정은 damageCalculate.js / skillUse.js에 구현
  },
  {
    id: "bladeOfTheRuinedKing",
    name: "몰락한 왕의 검",
    desc: "공격 시 적의 현재 체력의 30%만큼 추가 데미지를 입힙니다.",
    cost: 1,
    // damageCalculate.js에 구현
  },
  {
    id: "collector",
    name: "징수의 총",
    desc: "급소 확률이 25% 증가합니다.\n공격 후 상대 포켓몬의 체력이 5% 이하일 경우 처형합니다.",
    cost: 2,
    weight: (pokemon) => (isTankPokemon(pokemon) ? 30 : 100),
    // damage.js에 구현
  },
  // ==========================================================================================================================
  {
    id: "holyElfBlessing",
    name: "홀리엘프의 축복",
    desc: "해당 포켓몬의 방어와 특수방어가 200 증가합니다.",
    cost: 8,
    // getStat.js에 구현
  },
  {
    id: "giantSoldierOfStone",
    name: "암석거인",
    desc: "모든 아군 바위, 땅타입 포켓몬의 방어와 특수방어가 200 증가합니다.",
    cost: 13,
    unlockCondition: "아군에 바위 혹은 땅 타입 포켓몬이 있을 경우 등장",
    weight: (pokemon, battle) => getTypeDefenseAugmentWeight(pokemon, battle, ["바위", "땅"]),
    // getStat.js에 구현
  },
  {
    id: "waterOmotics",
    name: "물의 조종자",
    desc: "모든 아군 물, 얼음타입 포켓몬의 방어와 특수방어가 200 증가합니다.",
    cost: 12,
    unlockCondition: "아군에 물 혹은 얼음 타입 포켓몬이 있을 경우 등장",
    weight: (pokemon, battle) => getTypeDefenseAugmentWeight(pokemon, battle, ["물", "얼음"]),
    // getStat.js에 구현
  },
  // ================================================================================================================================

  {
    id: "symphonyFor100Metronomes",
    name: "100개의 메트로놈을 위한 교향시",
    desc: "메트로놈의 스택이 초기화되지 않습니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
    statusModalText: function (pokemon) {
      const atkSkills = pokemon.getAttackSkills();
      if (atkSkills.length > 0) {
        const lines = atkSkills.map((sk) => `(${sk.name} ${Number(sk.useCount || 0)}회 사용)`);
        return `${this.desc}\n${lines.join("\n")}`;
      }
      return this.desc;
    },
  },
  {
    id: "metronome",
    name: "메트로놈",
    desc: "똑같은 기술을 연속으로 사용하면 위력이 50%씩 최대 5번 증가합니다. 그만두면 위력이 되돌아갑니다.",
    cost: 1,
    unlockCondition: "공격 기술 보유 시 등장",
    isEligible: (pokemon) => pokemon.hasAttackSkill(),
    statusModalText: function (pokemon) {
      const count = Number(pokemon?.tempStatus?.sameSkillCount || 0);
      const skillName = pokemon?.tempStatus?.sameSkillName;
      if (skillName && count > 0) {
        return `${this.desc}\n(${skillName} ${count}회 연속 사용중)`;
      }
      return this.desc;
    },
    // damageCalculate.js에 구현
  },
  {
    id: "doubleMetronome",
    name: "더블 메트로놈",
    desc: "메트로놈 증강으로 인한 기술 위력 증가가 100%가 됩니다.\n추가로 기술이 막히거나 실패하여도 메트로놈 효과가 초기화되지 않습니다.",
    cost: 1,
    unlockCondition: "메트로놈 증강 보유 시 등장",
    isEligible: (pokemon) => pokemon?.hasAugment?.("metronome") && pokemon.hasAttackSkill(),
    // damageCalculate.js, skillUse.js에 구현
  },
  {
    id: "tripleMetronome",
    name: "트리플 메트로놈",
    desc: "메트로놈 증강으로 인한 기술 위력 증가가 150%가 됩니다.",
    cost: 1,
    unlockCondition: "더블 메트로놈 증강 보유 시 등장",
    isEligible: (pokemon) => pokemon?.hasAugment?.("doubleMetronome") && pokemon.hasAttackSkill(),
    // damageCalculate.js에 구현
  },
  // ============================================================================================================================

  {
    id: "ekzahar",
    name: "빙결용윤 에크하자르",
    desc: "상대를 중첩하여 얼릴 수 있습니다. 중첩 시 지속 턴이 누적됩니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
  },
  {
    id: "brionac",
    name: "빙룡창 브류나크",
    desc: "공격 시 15% 확률로 적을 얼립니다. 얼음 또는 드래곤 타입 포켓몬일 경우 공격과 특수공격이 추가로 70 증가합니다.",
    cost: 1,
    // getStat.js, SkillEffect.js에 구현
  },
  {
    id: "gungnir",
    name: "빙룡창 궁니르",
    desc: "공격 시 50% 확률로 상대 또는 자신이 얼어붙습니다.",
    cost: 1,
    // SkillEffect.js에 구현
  },
  {
    id: "trishula",
    name: "빙룡창 트리슈라",
    desc: "공격 시 적에게 서리를 쌓아 스피드를 15% 감소시킵니다. 서리가 3번 쌓이면 얼어붙습니다.",
    cost: 1,
    // PokemonInstance.js, speedCheck.js, SkillEffect.js에 구현
  },
  // =============================================================================================================================
  {
    id: "justEasy",
    name: "그냥 쉬움",
    desc: "모든 포켓몬이 생존한 상태로 승리할 때 마다 모든 능력치가 0.5배 증가합니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
    statusModalText: function (pokemon) {
      const count = Number(pokemon?.justEasyCount ?? this?.justEasyCount ?? 0);
      return `${this.desc} (현재 ${count}회)`;
    },
    getDesc: (pokemon) => {
      const aug = pokemon?.augments?.find((a) => a.id === "justEasy");
      const count = Number(pokemon?.justEasyCount ?? aug?.justEasyCount ?? 0);
      return `모든 포켓몬이 생존한 상태로 승리할 때 마다 모든 능력치가 0.5배 증가합니다. (현재 ${count}회)`;
    },
    onApply: function (pokemon, battle, options) {
      const count = Number(options?.justEasyCount ?? pokemon?.justEasyCount ?? this.justEasyCount ?? 0);
      if (pokemon) {
        pokemon.justEasyCount = count;
      }
      this.justEasyCount = count;
    },
  },
  {
    id: "easyToDodge",
    name: "잘 보고 피하면 쉬움",
    desc: "적의 공격을 70% 확률로 회피합니다.",
    cost: 1,
    // skillCheck.js에 구현
  },
  {
    id: "easyToBlock",
    name: "잘 보고 막으면 쉬움",
    desc: "적의 공격을 70% 확률로 막습니다.",
    cost: 1,
    // skillCheck.js에 구현
  },
  {
    id: "easyToSeeThrough",
    name: "잘 보고 간파하면 쉬움",
    desc: "효과가 대단한 기술의 위력이 5배 증가합니다.",
    cost: 3,
    unlockCondition: "공격 기술 보유 시 등장",
    isEligible: (pokemon) => pokemon.hasAttackSkill(),
    // damageCalculate.js에 구현
  },
  // ==========================================================================================================================

  {
    id: "somehowWorkOut",
    name: "어떻게든 되어라!",
    desc: "어떻게든 됩니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
    // 적용 위치:
    // - skillCheck.js: 본인 기술 필중, 혼란 자해/마비 저림 무효
    // - SkillEffect.js: 기술 부가효과 100% 발동
    // - onHit.js: 피격 특성(저주받은바디, 불꽃몸, 정전기) 100% 발동
    // - criticalCalculate.js: 급소 100% 발동 (확률 > 0)
    // - damageCalculate.js: 데미지 난수 100 고정
    // - skillUse.js: 연속기(2~5타, 3연타) 최대 타수 고정
    // - speedCheck.js: 스피드 동률 시 선공
  },
  ...["smallCuteCreature", "smallCuteCreature2", "smallCuteCreature3"].map((id, idx, arr) => ({
    id,
    name: "먼가 작고 귀여운 녀석",
    desc: "먼가 작고 귀여운 녀석입니다.\n별건 없고 귀엽습니다.",
    cost: 0,
    ...(idx > 0 ? { unlockCondition: `시너지 내 다른 증강 ${idx}개 보유 시 등장` } : {}),
    isEligible: (pokemon) => (idx > 0 ? Boolean(pokemon?.hasAugment?.(arr[idx - 1])) : true),
    // BattleScreen.js, SmallCuteWalker.js에 구현
  })),
  // =================================================================================================================================

  {
    id: "gamblingAddict",
    name: "도박 중독",
    desc: "도박과 관련된 증강이 추가로 나오게 됩니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
  },
  {
    id: "lifeIsOneShot",
    name: "인생은 한방",
    desc: "공격 기술 위력이 10배로 증가하지만 50% 확률로 실패합니다.",
    cost: 0,
    // damageCalculate.js, skillCheck.js에 구현
  },
  {
    id: "allOrNothing",
    name: "모 아니면 도",
    desc: "공격과 특수공격 중 하나가 3배가 되고 다른 하나가 절반이 됩니다.",
    selDesc: function (pokemon, battle) {
      const stat = pokemon?.stat;
      if (stat && typeof stat.atk === "number" && typeof stat.catk === "number") {
        const atkRank = Number(pokemon?.tempStatus?.rank?.atk ?? 0);
        const catkRank = Number(pokemon?.tempStatus?.rank?.catk ?? 0);
        const atkVal = Math.floor(getAugmentedStat(pokemon, "atk", battle) * getMultiplier(atkRank));
        const catkVal = Math.floor(getAugmentedStat(pokemon, "catk", battle) * getMultiplier(catkRank));
        return `공격(${atkVal})과 특수공격(${catkVal}) 중 하나가 3배가 되고 다른 하나가 절반이 됩니다.`;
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
      const pick = options?.targetStat || pokemon?.augments?.find((a) => a.id === "allOrNothing")?.allOrNothingResult || this?.allOrNothingResult;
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
    desc: `n% 확률로 모든 능력치가 2배가 됩니다.\n실패하면 모든 능력치가 0.5배가 됩니다.\n코스트 1당 성공 확률이 10% 증가합니다.`,
    screenText: function (target, prevPokeName, options) {
      const result = options?.revolutionResult ?? this?.revolutionResult ?? "failure";
      return result === "success" ? `[증강] ${target.name}의 모든 능력치가 증가하였다!` : `[증강] ${target.name}의 모든 능력치가 감소하였다...`;
    },
    logModalText: function (target, prevPokeName, options) {
      const result = options?.revolutionResult ?? this?.revolutionResult ?? "failure";
      return result === "success" ? `모든 능력치가 2배 증가하였다!` : `모든 능력치가 0.5배 감소했다...`;
    },
    statusModalText: function (pokemon, battle, options) {
      const result = options?.revolutionResult ?? this?.revolutionResult ?? "failure";
      return result === "success" ? `모든 능력치가 2배 증가하였습니다.` : `모든 능력치가 0.5배 감소하였습니다.`;
    },
    cost: "?",
    onApply: function (pokemon, battle, options) {
      const rawCost = Number(options?.revolutionCost ?? this?.revolutionCost ?? 1);
      const cost = Number.isFinite(rawCost) ? Math.max(1, Math.min(10, Math.floor(rawCost))) : 1;
      const result = options?.revolutionResult ?? this?.revolutionResult;
      this.cost = cost;
      this.revolutionCost = cost;
      this.revolutionProbability = getRevolutionSuccessProbability(cost);
      this.revolutionResult = result === "success" ? "success" : "failure";
    },
  },
  // [기술교체 증강 -> skillChangeAugments.js] timeWizard (시간의 마술사)
  // ===============================================================================================================================

  {
    id: "lostTechnologyCritical",
    name: "과거의 영광 (급소)",
    desc: "과거의 급소 확률 공식을 사용합니다.\n급소 확률이 스피드 종족값에 비례합니다.",
    screenText: function (target) {
      const names = target ? target.names("는") : "포켓몬은";
      return `[증강] ${names} 과거의 급소 확률 공식을 되찾았다!`;
    },
    synergy: true,
    isRandom: false,
    weight: "-",
  },
  // [스탯 단일화 증강 -> special/statSwap.js] specialSwordAndShield (과거의 영광 (특수))
  {
    id: "lostTechnologyPsychic",
    name: "과거의 영광 (에스퍼)",
    desc: "고스트 타입 공격을 무효로 받습니다.\n추가로 강철, 악 타입과 모든 상성 계산이 1배로 적용됩니다.",
    screenText: function (target) {
      return `[증강] 에스퍼타입이 과거의 위상을 되찾았다!`;
    },
    cost: 0,
    weight: 200,
    unlockCondition: "뮤츠 전용 증강",
    isEligible: (pokemon) => hasPokemonName(pokemon, "뮤츠"),
  },
  {
    id: "lostTechnologyBlizzard",
    name: "과거의 영광 (눈보라)",
    isSkill: true,
    desc: "눈보라의 위력이 120, 명중률이 90이 됩니다. 30% 확률로 적을 얼리며 절대 녹지 않습니다.",
    screenText: function (target) {
      return `[증강] 눈보라가 과거의 위상을 되찾았다!`;
    },
    cost: 1,
    unlockCondition: "켄타로스 또는 뮤츠가 눈보라 기술 보유 시 등장",
    isEligible: (pokemon) => (hasPokemonName(pokemon, "켄타로스") || hasPokemonName(pokemon, "뮤츠")) && pokemon.hasSkill("눈보라"),
    onApply: function (pokemon, battle, options) {
      if (!pokemon?.skill) return;
      let slot = Number(options?.replaceSlot);
      if (!slot || !pokemon.skill[slot]) {
        for (let s = 1; s <= 4; s++) {
          const sk = pokemon.skill[s];
          if (sk?.name === "눈보라") {
            slot = s;
            break;
          }
        }
      }
      if (!slot) return;
      this.replacedSlot = slot;

      const upgradedBlizzard = new Skill("눈보라", "얼음", 120, 90, 5, 0, "catk", "30% 확률로 상대를 얼음 상태로 만든다.", [{ name: "freezeBug", probability: 30 }], {});
      upgradedBlizzard.skillNumber = slot;
      upgradedBlizzard.isLostTechnologyBlizzard = true;

      pokemon.skill[slot] = upgradedBlizzard;
      pokemon.pp[slot] = upgradedBlizzard.pp;
    },
  },
  {
    id: "lostTechnologyHyperBeam",
    name: "과거의 영광 (파괴광선)",
    isSkill: true,
    desc: "파괴광선으로 적을 쓰러뜨리면 반동을 받지 않습니다. 공격, 특수공격 중 더 높은 능력치를 사용합니다.추가로 데미지가 2배가 됩니다.",
    screenText: function (target) {
      return `[증강] 파괴광선이 과거의 위상을 되찾았다!`;
    },
    cost: 0,
    unlockCondition: "켄타로스 전용 증강",
    isEligible: (pokemon) => hasPokemonName(pokemon, "켄타로스") && pokemon.hasSkill("파괴광선"),
    onApply: function (pokemon, battle, options) {
      if (!pokemon?.skill) return;
      let slot = Number(options?.replaceSlot);
      if (!slot || !pokemon.skill[slot]) {
        for (let s = 1; s <= 4; s++) {
          const sk = pokemon.skill[s];
          if (sk?.name === "파괴광선") {
            slot = s;
            break;
          }
        }
      }
      if (!slot) {
        for (let s = 1; s <= 4; s++) {
          if (pokemon.skill[s]?.type === "노말") {
            slot = s;
            break;
          }
        }
      }
      if (!slot) return;
      this.replacedSlot = slot;

      const baseAtk = pokemon?.stat?.atk || 0;
      const baseCatk = pokemon?.stat?.catk || 0;
      const initialStype = baseAtk > baseCatk ? "atk" : "catk";
      const upgradedHyperBeam = new Skill("파괴광선", "노말", 150, 90, 5, 0, initialStype, "빛의 광선으로 상대를 공격한다. 적을 쓰러뜨리면 반동을 받지 않는다. 공격, 특수공격 중 더 높은 능력치를 사용한다. 추가로 데미지가 2배가 된다.", [{ name: "반동휴식" }], {});
      upgradedHyperBeam.skillNumber = slot;

      pokemon.skill[slot] = upgradedHyperBeam;
      pokemon.pp[slot] = upgradedHyperBeam.pp;
    },
  },
  // ====================================================================================================================================

  {
    id: "finalFusion",
    name: "결전융합-파이널 퓨전",
    desc: "해당 포켓몬이 상대의 공격으로 기절했을 때, 해당 포켓몬의 공격력 수치만큼 상대에게 데미지를 줍니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
  },
  {
    id: "powerBond",
    name: "파워 본드",
    desc: "모든 아군 강철 포켓몬의 공격과 특공이 2배, 방어와 특수방어가 절반이 됩니다.",
    cost: 5,
    unlockCondition: "강철 타입 포켓몬에게만 등장",
    isEligible: (pokemon) => pokemon?.type1 === "강철" || pokemon?.type2 === "강철",
    // getStat.js에 구현
  },
  {
    id: "limiterRemoval",
    name: "리미터 해제",
    desc: "해당 포켓몬의 모든 능력치가 3배가 됩니다. 상대 포켓몬을 공격한 턴 최대 HP의 45% 피해를 입습니다.",
    cost: 5,
    // getStat.js, SkillEffect.js에 구현
  },
  {
    id: "futureFusion",
    name: "미래융합－퓨처 퓨전",
    desc: "팀의 강철 또는 드래곤 타입 포켓몬의 숫자 당\n공격과 특공, 스피드가 0.5배씩 상승합니다.",
    cost: 5,
    unlockCondition: "아군에 강철 또는 드래곤 타입 포켓몬이 있을 때 등장",
    isEligible: (pokemon, battle) => {
      const team = [battle?.player, battle?.playerBench1, battle?.playerBench2].filter(Boolean);
      const list = team.length > 0 ? team : [pokemon].filter(Boolean);
      return list.some((p) => ["강철", "드래곤"].includes(p?.type1) || ["강철", "드래곤"].includes(p?.type2));
    },
    // getStat.js에 구현
  },
  // [1회용 강화 기술 -> special/onceSpecialAttack.js] gworenda (궈렌다!!!!!)
  // =================================================================================================================================

  {
    id: "mandoksingun",
    name: "만독신군",
    desc: "중독된 적에게 독이나 맹독을 입힐 경우 상대 필드를 맹독지대로 만듭니다.\n맹독지대는 매 턴 상대를 맹독 상태로 만들고 이미 중독된 상대에겐 데미지를 입힙니다.\n누적될수록 데미지가 강해집니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
    // ailment.js, turnEnd.js, FieldStatusModal.js에 구현
  },
  {
    id: "mandokbulchim",
    name: "만독불침",
    desc: "모든 상태이상으로부터 면역이 됩니다.\n모든 능력치가 1.3배 증가합니다.",
    cost: 3,
    onApply: function (pokemon) {
      if (!pokemon) return;
      pokemon.resetAilment?.();
    },
  },
  {
    id: "muhyeongjidok",
    name: "무형지독",
    desc: "공격 시 상대를 독 상태로 만듭니다.",
    cost: 3,
    // SkillEffect.js에 구현
  },
  {
    id: "godok",
    name: "고독",
    desc: "타입과 특성에 상관없이 상대를 중독시킬 수 있습니다.\n중독된 상대는 모든 능력치가 0.3배 감소합니다.",
    cost: 3,
    weight: (pokemon) => (pokemon?.type1 === "독" || pokemon?.type2 === "독" ? 100 : 50),
    unlockCondition: "상대에게 독 또는 맹독을 걸 수 있을 경우 등장",
    isEligible: (pokemon) => canInflictPoison(pokemon),
    // ailment.js, getStat.js, speedCheck.js에 구현
  },
  // [1회용 강화 기술 -> special/onceSpecialAttack.js] mancheonhwau (만천화우)
  // ====================================================================================================================================

  {
    id: "timeRewind",
    name: "시간역행",
    statusName: function (pokemon) {
      const used = Boolean(pokemon?.agument?.timeRewindUsed);
      return `${this.name} (${used ? "사용됨" : "사용 가능"})`;
    },
    desc: "상대 공격을 받고 기절했을 때 3턴 전 체력으로 한번 되돌아갑니다.\n왠진 모르겠지만 벌레타입 기술의 위력이 10% 증가합니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
    onApply: function (pokemon) {
      if (!pokemon) return;
      if (!pokemon.agument) pokemon.agument = {};
      if (pokemon.agument.timeRewindUsed === undefined) {
        pokemon.agument.timeRewindUsed = false;
      }
      if (!Array.isArray(pokemon.agument.timeRewindHpHistory)) {
        pokemon.agument.timeRewindHpHistory = [];
      }
    },
    // endure.js, damageCalculate.js, turnEnd.js에 구현
  },
  {
    id: "swiftStrike",
    name: "질풍참",
    statusName: function (pokemon) {
      const state = pokemon?.agument?.swiftStrikeTurns;
      if (state === "ready") return `${this.name} (사용 가능)`;
      if (typeof state === "number" && state > 0) return `${this.name} (${state}턴 대기)`;
      return this.name;
    },
    desc: "공격 후 적에게 70의 고정 데미지를 입힙니다. 한번 발동하면 3턴 뒤 다시 사용할 수 있습니다. 적을 처치하면 즉시 다시 사용할 수 있습니다.",
    cost: 5,
    unlockCondition: "공격 기술 보유 시 등장",
    isEligible: (pokemon) => pokemon.hasAttackSkill(),
    onApply: function (pokemon) {
      if (!pokemon) return;
      if (!pokemon.agument) pokemon.agument = {};
      pokemon.agument.swiftStrikeTurns = "ready";
    },
    // SkillEffect.js, damage.js, turnEnd.js에 구현
  },
  {
    id: "oneShotIsEnough",
    name: "한 방이면 충분해",
    desc: "HP가 최대인 상대를 한 방에 쓰러뜨리면 모든 능력이 3랭크 증가합니다.",
    cost: 3,
    noFirst: true,
    unlockCondition: "공격 기술 보유 시 등장",
    isEligible: (pokemon) => pokemon.hasAttackSkill(),
    // damage.js에 구현
  },
  // [1회용 강화 기술 -> special/onceSpecialAttack.js] ryuuYoWagaTekiWoKurae (류요 와가테키오 쿠라에!)
  // =========================================================================================================================================

  {
    id: "firePunchHeIsGod",
    name: '"파이어 펀치 그는 신이야!"',
    desc: "불꽃타입 펀치 기술의 우선도가 1 증가합니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
    // speedCheck.js(priCalculate)에 구현
  },
  // [기술교체 증강 -> skillChangeAugments.js] becomeFirePunch, iWillBecomeFirePunch, firePunchThreeTimes
  // ============================================================================

  {
    id: "noHopeLeft",
    name: "이젠 가망이 없어...",
    desc: "최대 PP가 1인 공격 기술이 PP를 소모하지 않습니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
    // skillUse.js에 구현
  },
  // [1회용 강화 기술 -> special/onceSpecialAttack.js] chaosThunderSword, manilaClam, cocytusBreath, dragonSnivel
  // ============================================================================

  {
    id: "thunderBreathing",
    name: "번개의 호흡",
    desc: "전기타입 베기 기술의 위력이 1.5배 증가합니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
    // damageCalculate.js에 구현
  },
  {
    id: "thunderclapAndFlashGodspeed",
    name: "벽력일섬 「신속」",
    desc: "전기타입 베기 기술의 우선도가 1 증가합니다.",
    cost: 3,
    unlockCondition: "벽력일섬 보유 시 등장",
    isEligible: (pokemon) => Boolean(pokemon?.hasSkill?.("벽력일섬")),
    // speedCheck.js(priCalculate)에 구현
  },
  // [기술교체 증강 -> skillChangeAugments.js] thunderclapAndFlash, thunderclapAndFlashSixfold
  // [1회용 강화 기술 -> special/onceSpecialAttack.js] honoikazuchi (화뢰신)
  // ============================================================================

  {
    id: "sunBreathingThirteenthForm",
    name: "해의 호흡 제13형",
    desc: "불꽃타입 베기 기술을 사용하거나 적에게 화상을 입힐 때마다 불꽃타입 베기 기술의 위력이 10% 증가합니다.\n그 외의 기술을 사용 시 초기화됩니다.",
    statusModalText: function (pokemon) {
      const stack = Number(pokemon?.sunThirteenthStack ?? this?.sunThirteenthStack ?? 0);
      return `${this.desc}\n(현재 스택: ${stack} / 위력 +${stack * 10}%)`;
    },
    getDesc: (pokemon) => {
      const aug = pokemon?.augments?.find((a) => a.id === "sunBreathingThirteenthForm");
      const stack = Number(pokemon?.sunThirteenthStack ?? aug?.sunThirteenthStack ?? 0);
      return `불꽃타입 베기 기술을 사용하거나 적에게 화상을 입힐 때마다 불꽃타입 베기 기술의 위력이 10% 증가합니다.\n그 외의 기술을 사용 시 초기화됩니다.\n(현재 스택: ${stack} / 위력 +${stack * 10}%)`;
    },
    synergy: true,
    isRandom: false,
    weight: "-",
    onApply: function (pokemon, battle, options) {
      const stack = Number(options?.sunThirteenthStack ?? pokemon?.sunThirteenthStack ?? this.sunThirteenthStack ?? 0);
      if (pokemon) {
        pokemon.sunThirteenthStack = stack;
      }
      this.sunThirteenthStack = stack;
    },
    // skillUse.js, ailment.js, damageCalculate.js에 구현
  },
  {
    id: "waltzFlash",
    name: "원무일섬",
    desc: "불꽃타입 베기 기술을 사용한 턴 스피드가 2배가 됩니다.",
    cost: 2,
    unlockCondition: "불꽃타입 베기 기술 보유 시 등장",
    isEligible: (pokemon) => {
      const skills = [...(pokemon?.getSkills?.() || []), ...(pokemon?.getBaseSkills?.() || [])];
      return skills.some((sk) => sk?.feature?.slice && sk?.type === "불꽃");
    },
    // speedCheck.js(speedCalculate)에 구현
  },
  // [기술교체 증강 -> skillChangeAugments.js] breathingOfTheSun (해의 호흡)
  // [교차 시너지 부품] sunBreathing (히노카미카구라)
  // [1회용 강화 기술 -> special/onceSpecialAttack.js] dragonSunHalo (햇무리의용)
  // ============================================================================

  {
    id: "funJustice",
    name: "재미있게 가는 정의",
    desc: "바위타입 기술로 적을 쓰러뜨렸을 경우, 적과 아군 포켓몬 중 하나가 추가로 기절합니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
    // damage.js에 구현
  },
  // [1회용 강화 기술 -> special/onceSpecialAttack.js] tengaiShinsei (천애진성), meteor (메테오), unstoppableForce (멈출수없는힘)
  // ============================================================================

  {
    id: "hadAGoodTime",
    name: '"후... 씨바 잘 놀다 갑니다잉."',
    desc: "잃은 체력에 비례하여 맹호표탄 데미지 증가량이 증가합니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
    // damageCalculate.js에 구현
  },
  {
    id: "worthTheBullets",
    name: '"총알값 아까울 놈들은 아닌갑네?"',
    desc: "맹호표탄 5개를 얻습니다. 적을 쓰러뜨릴 때마다 맹호표탄을 1개 얻습니다.\n상대를 공격할 때 맹호표탄을 하나 소모하여 위력을 30% 증가시킵니다.",
    statusModalText: function (pokemon, battle) {
      const count = getBagItemCount(battle, "tigerMarkBullet");
      return `${this.desc}\n(현재 보유 맹호표탄: ${count}개)`;
    },
    cost: 3,
    unlockCondition: "공격 기술 보유 시 등장",
    isEligible: (pokemon) => pokemon.hasAttackSkill(),
    onApply: function (pokemon, battle, options) {
      if (!options?.isCarryover) {
        addBagItem(battle, "tigerMarkBullet", 5);
      }
    },
    // skillUse.js, damage.js, damageCalculate.js, BagItem.js에 구현
  },
  {
    id: "huntTheTiger",
    name: '"한번 벌인 판인디, 끝은 보고 가야제."',
    desc: "지닌 맹호표탄 1개당 스피드가 3 증가합니다.\n적과의 스피드 차이에 비례하여 맹호표탄 데미지 증가량이 증가합니다.",
    cost: 3,
    unlockCondition: '"총알값 아까울 놈들은 아닌갑네?" 보유 시 등장',
    isEligible: (pokemon) => Boolean(pokemon?.hasAugment?.("worthTheBullets")),
    // getStat.js, damageCalculate.js에 구현
  },
  {
    id: "loseYourHead",
    name: '"고라고 서 있음 목 떨어진다잉!"',
    desc: "적을 쓰러뜨릴 때마다 맹호표탄을 4개 추가로 얻습니다.",
    cost: 1,
    unlockCondition: '"총알값 아까울 놈들은 아닌갑네?" 보유 시 등장',
    isEligible: (pokemon) => Boolean(pokemon?.hasAugment?.("worthTheBullets")),
    // damage.js에 구현
  },
  // [관련 즉발 증강 - 시너지 미소속]
  {
    id: "tigerMarkBulletSupply",
    name: "맹호표탄 보급",
    desc: "맹호표탄을 5개 얻습니다.",
    screenText: () => "[증강 맹호표탄 보급] 맹호표탄을 5개 획득했다!",
    logModalText: () => "맹호표탄을 5개 획득했습니다.",
    cost: "-",
    noCarryover: true,
    unlockCondition: '"총알값 아까울 놈들은 아닌갑네?" 보유 시 등장',
    weight: (pokemon, battle) => Math.max(0, 200 - 20 * getBagItemCount(battle, "tigerMarkBullet")),
    isEligible: (pokemon) => Boolean(pokemon?.hasAugment?.("worthTheBullets")),
    onApply: function (pokemon, battle) {
      addBagItem(battle, "tigerMarkBullet", 5);
    },
  },
  // [1회용 강화 기술 -> special/onceSpecialAttack.js] tigerSlash ("호랭이를 잡을라 그랬으믄! 느그도 잡아먹힐 각오를 했어야제!" / 초절맹호살격난참)
  // ============================================================================

  {
    id: "monolithFaith",
    name: "거석신앙",
    desc: "해당 포켓몬의 방어력이 15%, 바위타입 기술의 데미지가 20% 증가합니다.\n화강암 방패가 활성화된 동안엔 해당 수치의 3배로 증가합니다.",
    statusModalText: function (pokemon) {
      const active = Boolean(pokemon?.shields?.some((s) => s && s.id === "graniteShield" && Number(s.amount || 0) > 0));
      return `${this.desc}\n(현재 적용 중: 방어 +${active ? 45 : 15}%, 바위 기술 데미지 +${active ? 60 : 20}%)`;
    },
    synergy: true,
    isRandom: false,
    weight: "-",
    // getStat.js, damageCalculate.js에 구현
  },
  {
    id: "graniteShield",
    name: "화강암 방패",
    desc: "최대 HP의 70%에 해당하는 보호막을 얻습니다.\n보호막은 손상될 경우 5턴 뒤 회복됩니다.\nHP에 데미지를 입지 않은 턴은 2턴으로 간주합니다.",
    statusModalText: function (pokemon) {
      if (!pokemon) return this.desc;
      const fullAmount = Math.max(1, Math.floor((pokemon.maxHp || 1) * 0.7));
      const existing = pokemon.shields?.find((s) => s && s.id === "graniteShield");
      const curAmount = existing ? Math.floor(existing.amount || 0) : 0;
      if (curAmount >= fullAmount) {
        return `${this.desc}`;
      }
      const remain = Math.max(1, 5 - Number(pokemon.agument?.graniteShieldCharge || 0));
      return `${this.desc}\n(회복까지 ${remain}턴)`;
    },
    cost: 3,
    onApply: function (pokemon) {
      if (!pokemon || pokemon.faint) return;
      const fullAmount = Math.max(1, Math.floor((pokemon.maxHp || 1) * 0.7));
      pokemon.addShield?.({
        id: "graniteShield",
        name: "화강암 방패",
        amount: fullAmount,
        maxAmount: fullAmount,
        decayPerTurn: 0,
        damageScale: 1,
        accepts: "all",
        color: "#a8a29e",
        stripeColor: "#78716c",
      });
      if (!pokemon.agument) pokemon.agument = {};
      pokemon.agument.graniteShieldCharge = 0;
    },
    // turnEnd.js, damage.js, PokemonGetDamage.js, confuseDamage.js에 구현
  },
  {
    id: "brutalStrikes",
    name: "난폭한 일격",
    desc: "상대를 공격 시 자신의 방어력만큼 추가 데미지를 입힙니다.",
    cost: 2,
    weight: (pokemon, battle) => Math.max(0, Math.floor(getAugmentedStat(pokemon, "def", battle) || 0)),
    unlockCondition: "공격 기술 보유 시 등장",
    isEligible: (pokemon) => pokemon.hasAttackSkill(),
    // damageCalculate.js에 구현
  },
  // [기술교체 증강 -> skillChangeAugments.js] seismicShard (지진의파편)
  // [1회용 강화 기술 -> special/onceSpecialAttack.js] unstoppableForce (멈출수없는힘)
  // ============================================================================
  {
    id: "adcFound",
    name: "원딜 발견♥",
    desc: "자신의 최대 HP가 상대보다 높을 경우, 최대 HP의 차만큼 공격과 특수공격, 스피드가 증가합니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
    // getStat.js에 구현
  },
  {
    id: "doransBlade",
    name: "도란의 검",
    desc: "공격 + 100, 체력 + 100",
    cost: 2,
    unlockCondition: "물리형 포켓몬에게만 등장",
    isEligible: (pokemon) => isPhysicalPokemon(pokemon),
    onApply: function (pokemon) {
      if (pokemon && !pokemon._doransBladeHpApplied && typeof pokemon.hp === "number" && pokemon.hp > 0) {
        pokemon._doransBladeHpApplied = true;
        pokemon.hp = Math.min(pokemon.maxHp, pokemon.hp + 100);
      }
    },
    // hpCalculate.js, getStat.js에 구현
  },
  {
    id: "doransRing",
    name: "도란의 반지",
    desc: "특공 + 100, 체력 + 100",
    cost: 2,
    unlockCondition: "특수형 포켓몬에게만 등장",
    isEligible: (pokemon) => isSpecialPokemon(pokemon),
    onApply: function (pokemon) {
      if (pokemon && !pokemon._doransRingHpApplied && typeof pokemon.hp === "number" && pokemon.hp > 0) {
        pokemon._doransRingHpApplied = true;
        pokemon.hp = Math.min(pokemon.maxHp, pokemon.hp + 100);
      }
    },
    // hpCalculate.js, getStat.js에 구현
  },
  {
    id: "doransShield",
    name: "도란의 방패",
    desc: "체력 + 200",
    cost: 2,
    onApply: function (pokemon) {
      if (pokemon && !pokemon._doransShieldHpApplied && typeof pokemon.hp === "number" && pokemon.hp > 0) {
        pokemon._doransShieldHpApplied = true;
        pokemon.hp = Math.min(pokemon.maxHp, pokemon.hp + 200);
      }
    },
    // hpCalculate.js에 구현
  },
  {
    id: "doransBow",
    name: "도란의 활",
    desc: "공격 + 50, 특공 + 50, 스피드 + 50",
    cost: 3,
    // getStat.js에 구현
  },
  {
    id: "doransHelm",
    name: "도란의 투구",
    desc: "방어 + 100, 특방 + 100, 체력 + 100",
    cost: 2,
    onApply: function (pokemon) {
      if (pokemon && !pokemon._doransHelmHpApplied && typeof pokemon.hp === "number" && pokemon.hp > 0) {
        pokemon._doransHelmHpApplied = true;
        pokemon.hp = Math.min(pokemon.maxHp, pokemon.hp + 100);
      }
    },
    // hpCalculate.js, getStat.js에 구현
  },
];

// 하이퍼바디, 샤프아이즈, 헤이스트
function applyPartyBuff(pokemon, battle, buffId) {
  const buffAug = findAugmentById(buffId);
  if (!buffAug) return;
  const team = battle?.getTeam?.(pokemon) || (pokemon ? [pokemon] : []);
  team.forEach((member) => {
    member?.applyAugment?.(buffAug, battle);
  });
}

// 암석거인, 물의조종자
// 특정 타입 방어 증강 가중치 계산 (본인 해당 타입 +100, 팀원 1마리당 +50)
function getTypeDefenseAugmentWeight(pokemon, battle, targetTypes) {
  const types = Array.isArray(targetTypes) ? targetTypes : [targetTypes];
  const hasTargetType = (p) => Boolean(p && (types.includes(p.type1) || types.includes(p.type2)));
  let w = 0;
  if (hasTargetType(pokemon)) {
    w += 100;
  }
  const team = battle?.getTeam?.(pokemon) || [];
  const otherTypeCount = team.filter((p) => p !== pokemon && hasTargetType(p)).length;
  w += otherTypeCount * 50;
  return w;
}

// 실패하면 반역 성공하면 혁명 아닙니까!
export const getRevolutionSuccessProbability = (cost) => Math.min(100, Math.max(1, Math.floor(Number(cost) || 1)) * 10);

export const rollRevolutionResult = (probability, roll = Math.random()) => (roll * 100 < probability ? "success" : "failure");
