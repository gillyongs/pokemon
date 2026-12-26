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
import { Skill } from "../../Skill/Skill";
import { addBagItem, getBagItemCount } from "../../BagItem";
import { rollSoulDiceStats } from "../../../component/battleScreen/augment/select/AugmentSoulDiceView";
import { findAugmentById } from "../util/augmentRegistry";
import { HEAL_AUGMENT_IDS, SHIELD_AUGMENT_IDS } from "../util/augmentRules";
import { hasPokemonName, hasSomeItem, isTankPokemon, isPhysicalPokemon, isSpecialPokemon, canInflictBurn, canInflictPoison, createFixedTerastalAugment, isBattlePlayerActive, getHalfStatWeight } from "../util/augmentUtils";
import { typeCheck } from "../../../calc/typeEffectCalculate";
import { getAugmentedStat } from "../../../calc/getStat";
import { getMultiplier } from "../../../calc/rankStat";
import { speedCalculate } from "../../../calc/speedCheck";
import { getTypeSlayerSpec, getTypeSlayerStack } from "../special/typeSlayer";

const hasActiveEnemyType = (pokemon, battle, targetType) => {
  if (!isBattlePlayerActive(pokemon, battle)) return false;
  const enemy = battle?.npc;
  if (!enemy || enemy.faint || enemy.hp <= 0) return false;
  if (typeof enemy.hasType === "function") return enemy.hasType(targetType);
  return enemy.type1 === targetType || enemy.type2 === targetType;
};

const createTypeSlayerEntry = (id) => {
  const spec = getTypeSlayerSpec(id);
  return {
    id: spec.id,
    name: spec.name,
    desc: `${spec.targetType}타입 상대로 공격과 특공, 스피드가 3배가 됩니다.\n${spec.targetType} 타입 포켓몬을 쓰러뜨릴때마다 모든 능력치가 0.3배 증가합니다.`,
    statusModalText: function (pokemon) {
      const stack = getTypeSlayerStack(pokemon, spec.id);
      const bonusPct = Math.round(stack * 30);
      return stack > 0 ? `${this.desc}\n(현재 누적: ${stack}회 / 모든 능력치 +${bonusPct}%)` : this.desc;
    },
    cost: 1,
    weight: (pokemon, battle) => {
      let w = 10;
      if (pokemon?.type1 && typeCheck(spec.targetType, pokemon.type1, pokemon.type2) >= 2) {
        w += 70;
      }
      if (hasActiveEnemyType(pokemon, battle, spec.targetType)) {
        w += 70;
      }
      return w;
    },
    // typeSlayer.js, speedCheck.js, damageCalculate.js, getStat.js, onKnockout.js에 구현
  };
};

export const SYNERGY_AUGMENTS = [
  // ===========================================================================================================================
  {
    id: "giantAbsorption",
    name: "거인의 흡수",
    desc: "HP + 100\n상대를 공격 시 내 최대 HP의 5%만큼 추가 피해를 입히고 그 데미지의 절반만큼 내 최대 HP가 증가합니다.\n한 포켓몬당 한 번만 적용됩니다.",
    statusModalText: function (pokemon) {
      const bonusHp = Number(pokemon?.giantBonusHp ?? this?.giantBonusHp ?? 0);
      return `${this.desc}\n(현재 누적 추가 HP: +${bonusHp})`;
    },
    getDesc: (pokemon) => {
      const aug = pokemon?.augments?.find((a) => a.id === "giantAbsorption");
      const bonusHp = Number(pokemon?.giantBonusHp ?? aug?.giantBonusHp ?? 0);
      return `HP + 100\n상대를 공격 시 내 최대 HP의 5%만큼 추가 피해를 입히고 그 데미지의 절반만큼 내 최대 HP가 증가합니다.\n한 포켓몬당 한 번만 적용됩니다.\n(현재 누적 추가 HP: +${bonusHp})`;
    },
    cost: 2,
    weight: getHalfStatWeight("hp"),
    onApply: function (pokemon, battle, options) {
      const bonusHp = Number(options?.giantBonusHp ?? pokemon?.giantBonusHp ?? this.giantBonusHp ?? 0);
      if (pokemon) {
        pokemon.giantBonusHp = bonusHp;
        this.giantBonusHp = bonusHp;
        const existingAug = pokemon.augments?.find((a) => a.id === "giantAbsorption");
        if (existingAug) {
          existingAug.giantBonusHp = bonusHp;
        }
        const newMaxHp = pokemon.maxHp;
        if (options?.isCarryover && typeof pokemon.hp === "number" && pokemon.hp > 0) {
          pokemon._giantAbsorptionHpApplied = true;
          pokemon.hp = newMaxHp;
        } else if (!pokemon._giantAbsorptionHpApplied && typeof pokemon.hp === "number" && pokemon.hp > 0) {
          pokemon._giantAbsorptionHpApplied = true;
          pokemon.hp = Math.min(newMaxHp, pokemon.hp + 100);
        }
        pokemon._appliedGiantBonusHp = bonusHp;
      } else {
        this.giantBonusHp = bonusHp;
      }
    },
    // hpCalculate.js, SkillEffect.js에 구현
  },
  {
    id: "thornmail",
    name: "가시갑옷",
    desc: function (pokemon, battle) {
      if (!pokemon) return "HP + 100, 방어 + 75\n공격에 맞으면 적에게 자신의 방어 수치의 절반만큼 피해를 입힙니다.";
      const defense = Math.floor(getAugmentedStat(pokemon, "def", battle) * getMultiplier(pokemon?.tempStatus?.rank?.def ?? 0));
      const damage = Math.max(1, Math.floor(defense * 0.5));
      return `HP + 100, 방어 + 75\n공격에 맞으면 적에게 자신의 방어 수치의 절반(${damage})만큼 피해를 입힙니다.`;
    },
    cost: 2,
    weight: getHalfStatWeight("def"),
    onApply: function (pokemon) {
      if (pokemon && !pokemon._thornmailHpApplied && typeof pokemon.hp === "number" && pokemon.hp > 0) {
        pokemon._thornmailHpApplied = true;
        pokemon.hp = Math.min(pokemon.maxHp, pokemon.hp + 100);
      }
    },
    // hpCalculate.js, getStat.js, onHit.js에 구현
  },
  {
    id: "warmogsArmor",
    name: "워모그의 갑옷",
    desc: "HP + 150\n매 턴 최대 HP의 5%를 회복합니다.\n데미지를 입지 않은 턴엔 15% 회복합니다.",
    cost: 2,
    weight: (pokemon) => (isTankPokemon(pokemon) ? 200 : 30),
    onApply: function (pokemon) {
      if (pokemon && !pokemon._warmogsArmorHpApplied && typeof pokemon.hp === "number" && pokemon.hp > 0) {
        pokemon._warmogsArmorHpApplied = true;
        pokemon.hp = Math.min(pokemon.maxHp, pokemon.hp + 150);
      }
    },
    // hpCalculate.js, turnEnd.js에 구현
  },
  {
    id: "spiritVisage",
    name: "정령의 형상",
    desc: "HP + 150, 특방 + 100\n해당 포켓몬이 받는 모든 회복 및 보호막 효과가 50% 증가합니다.",
    cost: 2,
    isEligible: (pokemon, battle) => !(battle?.hasAugmentOnTeam?.(pokemon, "iAmYourShield") || pokemon?.hasAugment?.("iAmYourShield") || pokemon?.hasAugment?.("forgetGettingHit") || pokemon?.hasAugment?.("rescueHood")),
    weight: (pokemon) => {
      const halfHealSkills = ["HP회복", "알낳기", "게으름피우기", "아침햇살", "달빛", "광합성", "날개쉬기", "희망사항"];
      const hasHalfHeal = pokemon?.getSkills?.().some((sk) => sk && halfHealSkills.includes(sk.name));
      const baseWeight = hasHalfHeal ? 150 : 10;
      const healAugCount = HEAL_AUGMENT_IDS.filter((id) => pokemon?.hasAugment?.(id)).length;
      const shieldAugCount = SHIELD_AUGMENT_IDS.filter((id) => pokemon?.hasAugment?.(id)).length;
      return baseWeight + (healAugCount + shieldAugCount) * 50;
    },
    onApply: function (pokemon) {
      if (pokemon && !pokemon._spiritVisageHpApplied && typeof pokemon.hp === "number" && pokemon.hp > 0) {
        pokemon._spiritVisageHpApplied = true;
        pokemon.hp = Math.min(pokemon.maxHp, pokemon.hp + 150);
      }
    },
    // hpCalculate.js, getStat.js, PokemonRecover.js에 구현
  },
  {
    id: "rescueHood",
    name: "레스큐후드",
    desc: "해당 포켓몬이 자신 및 아군에게 부여하는 보호막 및 회복 효과가 2배가 됩니다.",
    cost: 2,
    isEligible: (pokemon) => !pokemon?.hasAugment?.("rescueHood") && !pokemon?.hasAugment?.("spiritVisage"),
    weight: (pokemon) => {
      const halfHealSkills = ["HP회복", "알낳기", "게으름피우기", "아침햇살", "달빛", "광합성", "날개쉬기", "희망사항"];
      const hasHalfHeal = pokemon?.getSkills?.().some((sk) => sk && halfHealSkills.includes(sk.name));
      const extraSupportIds = ["resonantGuard", "iAmYourShield", "ampItUp"];
      const healAugCount = HEAL_AUGMENT_IDS.filter((id) => pokemon?.hasAugment?.(id)).length;
      const shieldAugCount = SHIELD_AUGMENT_IDS.filter((id) => pokemon?.hasAugment?.(id)).length;
      const extraSupportCount = extraSupportIds.filter((id) => pokemon?.hasAugment?.(id)).length;
      return (hasHalfHeal ? 30 : 0) + (healAugCount + shieldAugCount) * 50 + extraSupportCount * 50;
    },
  },
  // ==================================================
  {
    id: "sunfireCape",
    name: "태양불꽃망토",
    desc: "HP + 250\n피격 시 상대방에게 화상을 입힙니다.\n매 턴 내 최대 HP의 10%만큼 상대에게 데미지를 입힙니다. 화상 상태인 상대에겐 데미지가 2배가 됩니다.",
    cost: 2,
    weight: getHalfStatWeight("hp"),
    onApply: function (pokemon) {
      if (pokemon && !pokemon._sunfireCapeHpApplied && typeof pokemon.hp === "number" && pokemon.hp > 0) {
        pokemon._sunfireCapeHpApplied = true;
        pokemon.hp = Math.min(pokemon.maxHp, pokemon.hp + 250);
      }
    },
    // hpCalculate.js, onHit.js, turnEnd.js에 구현
  },
  {
    id: "sunfireAegis",
    name: "태양불꽃방패",
    desc: "HP + 100, 방어 + 100\n피격 시 상대방에게 화상을 입힙니다.\n화상을 입은 상대에게 받는 데미지가 50% 감소합니다.",
    cost: 2,
    weight: getHalfStatWeight("hp"),
    onApply: function (pokemon) {
      if (pokemon && !pokemon._sunfireAegisHpApplied && typeof pokemon.hp === "number" && pokemon.hp > 0) {
        pokemon._sunfireAegisHpApplied = true;
        pokemon.hp = Math.min(pokemon.maxHp, pokemon.hp + 100);
      }
    },
    // hpCalculate.js, getStat.js, onHit.js, damageCalculate.js에 구현
  },
  // =======================================================
  {
    id: "aThousandBlazingSuns",
    name: "타오르는 천 개의 태양",
    desc: "공격 시 상대에게 화상을 입힙니다.\n화상을 입은 적에게 모든 공격이 급소에 적중하고 데미지가 50% 증가합니다.",
    cost: 2,
    // SkillEffect.js, skillUse.js, damageCalculate.js에 구현
  },
  // ===========================================================
  // [초고열 글라디우스]
  {
    id: "superheatedGladius",
    name: "초고열 글라디우스",
    desc: "화상 상태인 상대에게 추가로 화상을 입힐 시 최대 HP의 10%만큼 데미지를 입힙니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
    // ailment.js에 구현
  },
  {
    id: "salamandra",
    name: "사라만도라",
    desc: "공격 시 상대에게 화상을 입힙니다.\n상대에게 화상을 입히면 공격과 특수공격이 1랭크 상승합니다.",
    cost: 1,
    // SkillEffect.js, ailment.js에 구현
  },
  {
    id: "flamingKatana",
    name: "화염의 카타나",
    desc: "공격 시 상대에게 화상을 입힙니다.\n상대에게 화상을 입히면 스피드가 1랭크 상승합니다.",
    cost: 1,
    // SkillEffect.js, ailment.js에 구현
  },
  // =================================================================================================================================
  {
    id: "mandoocornEndure",
    name: "슬프게 하지 않게 하려고 버텼다!",
    desc: "기절할 공격을 받을 때 70% 확률로 HP 1로 버팁니다.",
    cost: 1,
    // endure.js에 구현
  },
  // =======================================================================
  {
    id: "butItRefused",
    name: "하지만 버텨냈다.",
    statusName: function (pokemon) {
      const used = Boolean(pokemon?.agument?.butItRefusedUsed);
      return `${this.name} (${used ? "사용됨" : "사용 가능"})`;
    },
    desc: "기절할 데미지를 받을 때 한번 HP 1로 버팁니다. 해당 턴 무슨 일이 있어도 기절하지 않습니다.",
    cost: 1,
    isEligible: (pokemon) => !pokemon?.hasAugment?.("obsessiveAlpha"),
    // damage.js, PokemonGetDamage.js에 구현
  },
  // =========================================================================
  {
    id: "strongestAttackFirst",
    name: "왜 다들 처음부터 강한 공격을 하지 않는지 모르겠다니까.",
    desc: "해당 포켓몬이 맨 처음 사용하는 공격 기술의 위력이 3배가 됩니다.",
    cost: 3,
    shortName: "와! 샌즈!",
    isEligible: (pokemon) => pokemon.hasAttackSkill(),
    // damageCalculate.js, skillUse.js에 구현
  },
  // =================================================================================================================================

  {
    id: "ironWall",
    name: "아이언 월",
    desc: "매 라운드가 시작될 때 해당 포켓몬에게 최대 HP, 방어, 특수방어가 100% 증가하는 버프를 겁니다. (현재 HP는 유지됩니다.)",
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
    desc: "최대 HP, 방어, 특수방어가 100% 증가합니다.",
    buf: true,
    isRandom: false,
    weight: "-",
    // hpCalculate.js, getStat.js에 구현
  },
  {
    id: "dragonRoar",
    name: "드래곤 로어",
    desc: "HP가 절반 이상일 때 모든 능력치가 2배가 됩니다.",
    cost: 3,
    unlockCondition: "필요 스킬 : 아이언 월 1레벨 이상",
    isEligible: (pokemon) => Boolean(pokemon?.hasAugment?.("ironWall")),
    // getStat.js에 구현
  },
  {
    id: "beholder",
    name: "비홀더스 힐링",
    desc: "매 턴 최대 HP의 40%만큼 회복합니다.\n최대 HP의 절반 이상으로는 회복할 수 없습니다.",
    cost: 2,
    weight: getHalfStatWeight("hp"),
    // turnEnd.js에 구현
  },
  {
    id: "berserk",
    name: "버서크",
    desc: "HP가 절반 이하일 때 기술의 위력이 3배가 됩니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
    // damageCalculate.js에 구현
  },
  // ==============================================================================================================================

  {
    id: "mapleWarrior",
    name: "메이플 용사",
    desc: "매 라운드가 시작될 때 파티 전원에게 모든 능력치가 30% 증가하는 버프를 겁니다.",
    cost: 3,
    onApply: function (pokemon, battle) {
      applyPartyBuff(pokemon, battle, "mapleWarriorBuff");
    },
  },
  {
    id: "mapleWarriorBuff",
    name: "메이플 용사",
    desc: "모든 능력치가 30% 증가합니다.",
    buf: true,
    isRandom: false,
    weight: "-",
    // getStat.js에 구현
  },
  {
    id: "sharpEyes",
    name: "샤프 아이즈",
    desc: "매 라운드가 시작될 때 파티 전원에게 급소 확률이 25%, 급소 데미지가 50% 증가하는 버프를 겁니다.",
    cost: 2,
    onApply: function (pokemon, battle) {
      applyPartyBuff(pokemon, battle, "sharpEyesBuff");
    },
  },
  {
    id: "sharpEyesBuff",
    name: "샤프 아이즈",
    desc: "급소 확률이 25%, 급소 데미지가 50% 증가합니다.",
    buf: true,
    isRandom: false,
    weight: "-",
    // criticalCalculate.js, damageCalculate.js에 구현
  },
  {
    id: "haste",
    name: "헤이스트",
    desc: "매 라운드가 시작될 때 파티 전원에게 스피드가 1.3배 증가하는 버프를 겁니다.",
    cost: 5,
    onApply: function (pokemon, battle) {
      applyPartyBuff(pokemon, battle, "hasteBuff");
    },
  },
  {
    id: "hasteBuff",
    name: "헤이스트",
    desc: "스피드가 1.3배 증가합니다.",
    buf: true,
    isRandom: false,
    weight: "-",
    // getStat.js에 구현
  },
  {
    id: "hyperBody",
    name: "하이퍼 바디",
    desc: "매 라운드가 시작될 때 파티 전원에게 최대 HP가 60% 증가하는 버프를 겁니다.\n(현재 HP는 유지됩니다.)",
    cost: 3,
    noFirst: true,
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
    desc: "아군 모든 포켓몬의 공격과 특공을 40% 상승시킵니다.",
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
    desc: "기술 슬롯 하나 선택합니다.\n해당 슬롯의 기술의 우선도가 1 증가합니다.",

    screenText: function (target, prevPokeName, options) {
      const slot = Number(options?.nimbleSlot ?? this?.nimbleSlot ?? target?.nimbleSlot ?? 0);
      return slot > 0 ? `[증강] ${slot}번 기술 슬롯의 우선도가 1 증가했다!` : "[증강] 선택한 기술 슬롯의 우선도가 1 증가했다!";
    },
    logModalText: function (target, prevPokeName, options) {
      const slot = Number(options?.nimbleSlot ?? this?.nimbleSlot ?? target?.nimbleSlot ?? 0);
      return slot > 0 ? `${slot}번 기술 슬롯의 우선도가 1 증가했다!` : "선택한 기술 슬롯의 우선도가 1 증가했다!";
    },
    statusModalText: function (pokemon, battle, options) {
      const slot = Number(options?.nimbleSlot ?? this?.nimbleSlot ?? pokemon?.nimbleSlot ?? 0);
      return slot > 0 ? `${slot}번 기술 슬롯의 우선도가 1 증가했습니다.` : "기술 슬롯 하나를 선택하여 우선도 +1을 추가합니다.";
    },
    cost: 3,
    onApply: function (pokemon, battle, options) {
      if (!pokemon?.skill) return;
      const validSlots = [1, 2, 3, 4].filter((slot) => pokemon.skill[slot]);
      if (validSlots.length === 0) return;

      const skillName = options?.nimbleSkillName || options?.chosenSkillName || options?.replacedSkillName;
      let targetSlot = Number(options?.nimbleSlot || options?.chosenSlot || options?.replaceSlot);
      if ((!targetSlot || !pokemon.skill[targetSlot]) && skillName) {
        targetSlot = validSlots.find((s) => pokemon.skill[s]?.name === skillName) || 0;
      }
      if (!targetSlot || !pokemon.skill[targetSlot]) {
        targetSlot = validSlots[Math.floor(Math.random() * validSlots.length)];
      }
      const targetSkill = pokemon.skill[targetSlot];
      if (!targetSkill) return;

      pokemon.nimbleSlot = targetSlot;
      pokemon.nimbleSkillName = targetSkill.name;
      this.nimbleSlot = targetSlot;
      this.nimbleSkillName = targetSkill.name;
      if (options && typeof options === "object") {
        options.nimbleSlot = targetSlot;
        options.nimbleSkillName = targetSkill.name;
      }
    },
  },
  {
    id: "recovery",
    name: "회복",
    desc: "매 턴 최대 HP의 1/5만큼 회복합니다.",
    cost: 1,
    weight: getHalfStatWeight("hp"),
  },
  {
    id: "soulDice",
    name: "영혼의 주사위",
    desc: "주사위를 굴려 총 300의 스탯을 얻습니다.\n주사위는 계속 굴릴 수 있습니다.",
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

  createTypeSlayerEntry("dragonSlayer"),
  // =============================================================================================================================
  {
    id: "breakTheSky",
    name: "만일 날 방해한다면 하늘이라도 부수어버릴 것이다!",
    desc: "전기, 바위, 얼음타입 기술을 무효로 받습니다.",
    cost: 2,
    weight: (pokemon) => {
      let w = 10;
      if (!pokemon?.type1) return w;
      ["전기", "바위", "얼음"].forEach((t) => {
        const mult = typeCheck(t, pokemon.type1, pokemon.type2);
        if (mult >= 4) w += 100;
        else if (mult >= 2) w += 40;
        else if (mult === 0) w -= 100;
        else if (mult < 1) w -= 40;
      });
      return Math.max(1, w);
    },
    // typeEffectCalculate.js, skillFailCheck.js에 구현
  },
  createTypeSlayerEntry("yeokcheonGaemyeong"),
  createTypeSlayerEntry("crowbar"),
  createFixedTerastalAugment({
    id: "standOnTheSky",
    name: "내가 하늘에 서겠다.",
    teraType: "비행",
    desc: "비행타입으로 테라스탈합니다.\n모든 비행타입 기술의 데미지가 2배 상승합니다.",
    unlockCondition: "테라스탈 가능 및 비행타입 공격기 보유 시 등장",
    isEligible: (pokemon) => pokemon.getAttackSkills().some((sk) => sk.type === "비행"),
  }),
  createFixedTerastalAugment({
    id: "mythicalBeastAmber",
    name: "볼륨을 높여라! 생전 장례식이다!",
    teraType: "전기",
    desc: "전기타입으로 테라스탈합니다.\n모든 전기타입 기술의 데미지가 2배 상승합니다.",
    unlockCondition: "테라스탈 가능 및 전기타입 공격기 보유 시 등장",
    isEligible: (pokemon) => pokemon.getAttackSkills().some((sk) => sk.type === "전기"),
  }),
  createFixedTerastalAugment({
    id: "siljangGwonbeop",
    name: "실장권법",
    teraType: "격투",
    desc: "격투타입으로 테라스탈합니다.\n모든 격투타입 기술의 데미지가 2배 상승합니다.",
    unlockCondition: "테라스탈 가능 및 격투타입 공격기 보유 시 등장",
    isEligible: (pokemon) => pokemon.getAttackSkills().some((sk) => sk.type === "격투"),
  }),
  {
    id: "heavenAndEarth",
    name: "천상천하 유아독존",
    desc: "해당 포켓몬의 모든 능력치가 5배 증가합니다. 그 외 아군 포켓몬의 모든 능력치가 절반으로 감소합니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
    // getStat.js에 구현
  },
  // =============================================================================================================================
  {
    id: "cheonmaGunrimbo",
    name: "천마 군림보",
    desc: "악타입 기술의 우선도가 1 증가합니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
    // speedCheck.js(priCalculate)에 구현
  },
  createFixedTerastalAugment({
    id: "heavenlyDemonDescent",
    name: "천마 강림",
    teraType: "악",
    desc: "악타입으로 테라스탈합니다.\n모든 악타입 기술의 데미지가 2배 상승합니다.",
    unlockCondition: "테라스탈 가능 및 악타입 공격기 보유 시 등장",
    isEligible: (pokemon) => pokemon.getAttackSkills().some((sk) => sk.type === "악"),
  }),
  {
    id: "cheonmaSingong",
    name: "천마 신공",
    desc: "악타입 기술을 선택한 턴 모든 능력치가 2배가 됩니다.",
    cost: 3,
    unlockCondition: "악타입 기술 보유 시 등장",
    isEligible: (pokemon) => Boolean(pokemon?.getSkills?.().some((sk) => sk?.type === "악")),
    // getStat.js에 구현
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
    desc: "중첩당 100의 특수공격을 얻습니다.\n적을 쓰러뜨릴 때마다 중첩을 하나 얻으며 해당 포켓몬이 기절하면 중첩을 3개 잃습니다.",
    statusModalText: function (pokemon) {
      const stack = Number(pokemon?.mejaiStack ?? this?.mejaiStack ?? 0);
      return `${this.desc}\n(현재 중첩: ${stack} / 특수공격 +${stack * 100})`;
    },
    getDesc: (pokemon) => {
      const aug = pokemon?.augments?.find((a) => a.id === "mejaisSoulstealer");
      const stack = Number(pokemon?.mejaiStack ?? aug?.mejaiStack ?? 0);
      return `중첩당 100의 특수공격을 얻습니다.\n적을 쓰러뜨릴 때마다 중첩을 하나 얻으며 해당 포켓몬이 기절하면 중첩을 3개 잃습니다.\n(현재 중첩: ${stack} / 특수공격 +${stack * 100})`;
    },
    cost: 2,
    noFirst: true,
    weight: (pokemon) => (isTankPokemon(pokemon) ? 30 : 100),
    unlockCondition: "특수형 포켓몬에게만 등장",
    isEligible: (pokemon) => isSpecialPokemon(pokemon),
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
    desc: "공격 시 중첩이 쌓이고 중첩당 급소 확률이 10% 증가합니다.\n공격이 급소에 적중하면 스피드가 1랭크 올라갑니다.",
    statusModalText: function (pokemon) {
      const stack = Number(pokemon?.practiceCritStack ?? this?.practiceCritStack ?? 0);
      return `${this.desc}\n(현재 중첩: ${stack} / 급소 확률 +${stack * 10}%)`;
    },
    getDesc: (pokemon) => {
      const aug = pokemon?.augments?.find((a) => a.id === "practiceMakesCritical");
      const stack = Number(pokemon?.practiceCritStack ?? aug?.practiceCritStack ?? 0);
      return `공격 시 중첩이 쌓이고 중첩당 급소 확률이 10% 증가합니다.\n공격이 급소에 적중하면 스피드가 1랭크 올라갑니다.\n(현재 중첩: ${stack} / 급소 확률 +${stack * 10}%)`;
    },
    cost: 2,
    noFirst: true,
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
    desc: `급소 확률이 50% 증가합니다.\n공격이 급소에 맞았을때 데미지가 30% 추가로 증가합니다.`,
    cost: 1,
    weight: (pokemon) => (isTankPokemon(pokemon) ? 30 : 100),
    // 치명타 보정은 damageCalculate.js / skillUse.js에 구현
  },
  {
    id: "bladeOfTheRuinedKing",
    name: "몰락한 왕의 검",
    desc: "공격 시 적의 현재 HP의 30%만큼 추가 데미지를 입힙니다.",
    cost: 1,
    // damageCalculate.js에 구현
  },
  {
    id: "collector",
    name: "징수의 총",
    desc: "급소 확률이 50% 증가합니다.\n공격 후 상대 포켓몬의 HP가 5% 이하일 경우 처형합니다.",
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
    unlockCondition: "바위 혹은 땅타입 포켓몬에게만 등장",
    isEligible: (pokemon) => ["바위", "땅"].includes(pokemon?.type1) || ["바위", "땅"].includes(pokemon?.type2),
    weight: (pokemon, battle) => getTypeDefenseAugmentWeight(pokemon, battle, ["바위", "땅"]),
    // getStat.js에 구현
  },
  {
    id: "waterOmotics",
    name: "물의 조종자",
    desc: "모든 아군 물, 얼음타입 포켓몬의 방어와 특수방어가 200 증가합니다.",
    cost: 12,
    unlockCondition: "물 혹은 얼음타입 포켓몬에게만 등장",
    isEligible: (pokemon) => ["물", "얼음"].includes(pokemon?.type1) || ["물", "얼음"].includes(pokemon?.type2),
    weight: (pokemon, battle) => getTypeDefenseAugmentWeight(pokemon, battle, ["물", "얼음"]),
    // getStat.js에 구현
  },
  // ================================================================================================================================

  {
    id: "metronome",
    name: "메트로놈",
    desc: "똑같은 기술을 연속으로 사용하면 위력이 100%씩 최대 5번 증가합니다. 기술이 실패하거나 다른 기술을 사용하면 초기화됩니다.",
    cost: 1,
    unlockCondition: "공격 기술 보유 시 등장",
    isEligible: (pokemon) => pokemon.hasAttackSkill(),
    onApply: function (pokemon, battle, options) {
      if (!pokemon) return;
      pokemon.metronomeTier = Math.max(Number(pokemon.metronomeTier || 1), Number(options?.metronomeTier ?? this?.metronomeTier ?? 1));
    },
    statusModalText: function (pokemon) {
      const tier = Number(pokemon?.metronomeTier ?? this?.metronomeTier ?? 1);
      if (tier >= 3) {
        const baseDesc = "각 기술을 사용할 때마다 위력이 300%씩 최대 5번 증가합니다.";
        const atkSkills = pokemon.getAttackSkills();
        if (atkSkills.length > 0) {
          const lines = atkSkills.map((sk) => `(${sk.name} ${Number(sk.useCount || 0)}회 사용)`);
          return `${baseDesc}\n${lines.join("\n")}`;
        }
        return baseDesc;
      }
      const baseDesc = tier === 2 ? "똑같은 기술을 연속으로 사용하면 위력이 200%씩 최대 5번 증가합니다. 다른 기술을 사용하면 초기화됩니다." : this.desc;
      const count = Number(pokemon?.tempStatus?.sameSkillCount || 0);
      const skillName = pokemon?.tempStatus?.sameSkillName;
      if (skillName && count > 0) {
        return `${baseDesc}\n(${skillName} ${count}회 연속 사용중)`;
      }
      return baseDesc;
    },
    // damageCalculate.js에 구현
  },
  {
    id: "doubleMetronome",
    name: "더블 메트로놈",
    desc: "메트로놈 증강의 기술 위력 증가가 200%가 됩니다. 추가로 기술이 막히거나 실패하여도 메트로놈 효과가 초기화되지 않습니다.",
    cost: "-",
    unlockCondition: "메트로놈 증강 보유 시 등장",
    isEligible: (pokemon) => Boolean(pokemon?.hasAugment?.("metronome")) && Number(pokemon?.metronomeTier || 1) < 2 && pokemon.hasAttackSkill(),
    onApply: function (pokemon) {
      if (!pokemon) return;
      pokemon.metronomeTier = Math.max(Number(pokemon.metronomeTier || 1), 2);
      const metAug = pokemon.augments?.find((a) => a.id === "metronome");
      if (metAug) metAug.metronomeTier = pokemon.metronomeTier;
    },
    // damageCalculate.js, skillUse.js에 구현
  },
  {
    id: "tripleMetronome",
    name: "트리플 메트로놈",
    desc: "메트로놈 증강의 기술 위력 증가가 300%가 됩니다. 추가로 메트로놈의 스택이 초기화되지 않습니다.",
    cost: "-",
    unlockCondition: "더블 메트로놈 획득 시 등장",
    isEligible: (pokemon) => Boolean(pokemon?.hasAugment?.("metronome")) && Number(pokemon?.metronomeTier || 1) === 2 && pokemon.hasAttackSkill(),
    onApply: function (pokemon) {
      if (!pokemon) return;
      pokemon.metronomeTier = Math.max(Number(pokemon.metronomeTier || 1), 3);
      const metAug = pokemon.augments?.find((a) => a.id === "metronome");
      if (metAug) metAug.metronomeTier = pokemon.metronomeTier;
    },
    // damageCalculate.js, PokemonInstanceAccess.js에 구현
  },
  // ============================================================================================================================

  {
    id: "ekzahar",
    name: "빙결용운 에크하자르",
    desc: "상대를 얼어붙게 만들면 상대 필드를 서리지대로 만듭니다.\n서리지대에선 얼음타입이 아닌 포켓몬의 스피드가 90% 감소하고 얼어붙을 확률이 30% 증가합니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
    // ailment.js, getStat.js, SkillEffect.js, UserField.js, FieldStatusModal.js에 구현
  },
  {
    id: "brionac",
    name: "빙룡창 브류나크",
    desc: "공격 시 50% 확률로 상대를 얼립니다.\n상대를 얼어붙게 만들면 모든 능력이 1랭크 올라갑니다.",
    cost: 1,
    // SkillEffect.js, ailment.js에 구현
  },
  {
    id: "gungnir",
    name: "빙룡창 궁니르",
    desc: "공격 시 30% 확률로 상대를 얼립니다.\n상대를 중첩하여 얼릴 수 있게 되며 중첩 시 지속 턴이 누적되어 증가합니다.",
    cost: 1,
    // SkillEffect.js, ailment.js에 구현
  },
  {
    id: "trishula",
    name: "빙룡창 트리슈라",
    desc: "적을 공격할 때마다 서리를 쌓아 모든 능력치를 30% 감소시킵니다. 서리가 3번 쌓이면 스택이 초기화되고 3턴간 얼어붙습니다.",
    cost: 1,
    // PokemonInstance.js, getStat.js, SkillEffect.js에 구현
  },
  // =============================================================================================================================
  {
    id: "justEasy",
    name: "그냥 쉬움",
    desc: "모든 포켓몬이 생존한 상태로 승리할 때마다 해당 포켓몬의 능력치가 100% 증가합니다.",
    cost: 3,
    noFirst: true,
    statusModalText: function (pokemon) {
      const count = Number(pokemon?.justEasyCount ?? 0);
      return `${this.desc} (현재 ${count}회, 능력치 +${count * 100}%)`;
    },
    onApply: function (pokemon, battle, options) {
      if (!pokemon) return;
      pokemon.justEasyCount = Number(options?.justEasyCount ?? this.justEasyCount ?? pokemon.justEasyCount ?? 0);
      delete this.justEasyCount;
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
    cost: 5,
    // 적용 위치:
    // - skillCheck.js: 본인 기술 필중, 혼란 자해/마비 저림 무효
    // - SkillEffect.js: 기술 부가효과 100% 발동
    // - onHit.js: 피격 특성(저주받은바디, 불꽃몸, 정전기) 100% 발동
    // - criticalCalculate.js: 급소 100% 발동 (확률 > 0)
    // - damageCalculate.js: 데미지 난수 100 고정
    // - skillUse.js: 연속기(2~5타, 3연타) 최대 타수 고정
    // - speedCheck.js: 스피드 동률 시 선공
    // - BattleScreen.js, SmallCuteWalker.js: 먼작귀 3종 이미지 표시
  },
  // =================================================================================================================================

  {
    id: "lifeIsOneShot",
    name: "인생은 한 방",
    desc: "공격 기술 위력이 10배로 증가하지만 50% 확률로 실패합니다.",
    cost: 0,
    weight: (pokemon) => (hasSomeItem(pokemon, "기합의띠") ? 1 : 100),
    // damageCalculate.js, skillCheck.js에 구현
  },
  // [기술교체 증강 -> skillChangeAugments.js] timeWizard (시간의 마술사)
  // ===============================================================================================================================

  // [전용 증강 -> list/pokemonAugments.js] lostTechnologyCritical (과거의 영광 (급소)), lostTechnologySpecial (과거의 영광 (특수))
  {
    id: "lostTechnologyPsychic",
    name: "에스퍼타입을 다시 위대하게",
    desc: "고스트타입 공격을 무효로 받습니다.\n추가로 강철, 악타입과 모든 상성 계산이 1배로 적용됩니다.",
    screenText: function (target) {
      return `[증강] 에스퍼타입이 과거의 위상을 되찾았다!`;
    },
    cost: 0,
    unlockCondition: "에스퍼타입 포켓몬에게만 등장",
    isEligible: (pokemon) => pokemon?.type1 === "에스퍼" || pokemon?.type2 === "에스퍼",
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
    isRandom: false,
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
    desc: "파괴광선의 위력이 2배, 우선도가 1 증가하고 공격과 특수공격 중 더 높은 쪽을 사용합니다.\n파괴광선으로 적을 쓰러뜨리면 반동을 받지 않습니다.",
    screenText: function (target) {
      return `[증강] 파괴광선이 과거의 위상을 되찾았다!`;
    },
    cost: 0,
    isRandom: false,
    unlockCondition: "파괴광선 보유 시 등장",
    isEligible: (pokemon) => Boolean(pokemon?.hasSkill?.("파괴광선")),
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
      const upgradedHyperBeam = new Skill("파괴광선", "노말", 150, 90, 5, 0, initialStype, "빛의 광선으로 상대를 공격한다. 적을 쓰러뜨리면 반동을 받지 않는다. 공격과 특수공격 중 더 높은 쪽을 사용하며 위력이 2배, 우선도가 1 증가한다.", [{ name: "반동휴식" }], {});
      upgradedHyperBeam.skillNumber = slot;

      pokemon.skill[slot] = upgradedHyperBeam;
      pokemon.pp[slot] = upgradedHyperBeam.pp;
    },
  },
  // ====================================================================================================================================

  {
    id: "powerBond",
    name: "파워 본드",
    desc: "모든 아군 강철 포켓몬의 공격과 특공, 스피드가 3배, 방어와 특수방어가 절반이 됩니다.",
    cost: 5,
    unlockCondition: "강철타입 포켓몬에게만 등장",
    weight: (pokemon, battle) => {
      const team = pokemon?.team === "npc" ? [battle?.npc, battle?.npcBench1, battle?.npcBench2].filter(Boolean) : [battle?.player, battle?.playerBench1, battle?.playerBench2].filter(Boolean);
      const list = team.length > 0 ? team : [pokemon].filter(Boolean);
      const steelCount = list.filter((p) => p?.type1 === "강철" || p?.type2 === "강철").length;
      return 10 + steelCount * 50;
    },
    isEligible: (pokemon) => pokemon?.type1 === "강철" || pokemon?.type2 === "강철",
    // getStat.js에 구현
  },
  {
    id: "limiterRemoval",
    name: "리미터 해제",
    desc: "해당 포켓몬의 공격과 특공, 스피드가 3배가 됩니다. 상대 포켓몬을 공격한 턴 최대 HP의 45% 피해를 입습니다.",
    cost: 5,
    // getStat.js, SkillEffect.js에 구현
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
    id: "mortalWill",
    name: "창과 방패",
    desc: (pokemon) => {
      const spearOwned = [];
      if (pokemon?.hasAugment?.("cometSpear")) spearOwned.push("혜성의창");
      if (pokemon?.hasAugment?.("grandStarfall")) spearOwned.push("거대유성");
      const shieldOwned = [];
      if (pokemon?.hasAugment?.("shieldAssault")) shieldOwned.push("방패돌격");
      if (pokemon?.hasAugment?.("mortalStrike")) shieldOwned.push("필멸자의일격");

      const spearText = pokemon ? spearOwned.join(", ") : "혜성의창, 거대유성";
      const shieldText = pokemon ? shieldOwned.join(", ") : "방패돌격, 필멸자의일격";
      return `창 기술(${spearText}) 사용 시 공격과 특공이 2배가 되고 방어와 특방이 0.7배가 됩니다.\n방패 기술(${shieldText}) 사용 시 방어와 특방이 2배가 되고 공격과 특공이 0.7배가 됩니다.`;
    },
    statusName: function (pokemon) {
      const mode = pokemon?.tempStatus?.spearAndShieldMode;
      if (mode === "spear") return "창과 방패 (창의 태세)";
      if (mode === "shield") return "창과 방패 (방패의 태세)";
      return this.name;
    },
    statusModalText: function (pokemon) {
      const baseDesc = typeof this.desc === "function" ? this.desc(pokemon) : this.desc;
      const mode = pokemon?.tempStatus?.spearAndShieldMode;
      const modeLabel = mode === "spear" ? "창의 태세 (공격·특공 2배 / 방어·특방 0.7배)" : mode === "shield" ? "방패의 태세 (방어·특방 2배 / 공격·특공 0.7배)" : "미발동";
      return `${baseDesc}`;
    },
    synergy: true,
    isRandom: false,
    weight: "-",
    // skillUse.js, getStat.js에 구현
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
    desc: "공격 시 상대를 독 상태로 만듭니다.\n타입과 특성에 상관없이 상대를 중독시킬 수 있게 되며 중독된 상대는 모든 능력치가 30% 감소합니다.",
    cost: 3,
    // SkillEffect.js, ailment.js, getStat.js, FieldStatusModal.js에 구현
  },
  {
    id: "godok",
    name: "고독",
    desc: "공격 시 상대를 독 상태로 만듭니다.\n중독된 포켓몬을 상대로 모든 능력치가 1.5배로 증가합니다.",
    cost: 3,
    weight: (pokemon) => (pokemon?.type1 === "독" || pokemon?.type2 === "독" ? 100 : 50),
    // SkillEffect.js, damageCalculate.js, speedCheck.js에 구현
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
    desc: "상대 공격을 받고 기절했을 때 3턴 전 HP로 한번 되돌아갑니다.",
    cost: 3,
    noFirst: true,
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
    // endure.js, turnEnd.js에 구현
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
    desc: "공격 후 적에게 120의 고정 데미지를 입힙니다. 한번 발동하면 3턴 뒤 다시 사용할 수 있습니다. 적을 처치하면 즉시 다시 사용할 수 있습니다.",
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
    weight: (pokemon) => (hasSomeItem(pokemon, "기합의띠") ? 1 : 100),
    unlockCondition: "공격 기술 보유 시 등장",
    isEligible: (pokemon) => pokemon.hasAttackSkill(),
    // damage.js에 구현
  },
  {
    id: "oneShotToHeaven",
    name: "한 방에 주님 곁으로",
    desc: "해당 포켓몬의 첫번째 공격이 강화되어 우선도가 3 증가합니다. 해당 공격으로 상대를 쓰러뜨리면 다시 활성화됩니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
    // speedCheck.js, skillUse.js, onKnockout.js에 구현
  },
  // [1회용 강화 기술 -> special/onceSpecialAttack.js] ryuuYoWagaTekiWoKurae (류요 와가테키오 쿠라에!)
  // =========================================================================================================================================
  // 파이어펀치 연계 (becomeFirePunch는 skillChangeAugments.js, firePunchHeIsGod는 skillEnhanceAugments.js)
  {
    id: "firePunchIsGod",
    name: "파이어 펀치 그는 신이야",
    desc: "불꽃타입 기술의 우선도가 1 증가합니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
    // speedCheck.js에 구현
  },
  {
    id: "iWillBecomeFirePunch",
    name: '"내가 파이어펀치가 될게"',
    desc: "해당 포켓몬이 화상 상태가 되고 절대 풀리지 않습니다.\n근성을 보여 공격과 특수공격이 2배가 됩니다.",
    cost: 2,
    weight: 50,
    isEligible: (pokemon) => !pokemon?.hasAugment?.("iWillBecomeFirePunch"),
    onApply: function (pokemon) {
      if (pokemon?.ailment) {
        pokemon.ailment.burn = pokemon.ailment.burn || 1;
      }
    },
    // getStat.js, damageCalculate.js, PokemonInstance.js, BagItem.js, switch.js, SkillEffect.js에 구현
  },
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

  // [기술교체 증강 -> skillChangeAugments.js] thunderclapAndFlash, thunderclapAndFlashSixfold
  // [1회용 강화 기술 -> special/onceSpecialAttack.js] honoikazuchi (화뢰신)
  // ============================================================================

  {
    id: "funJustice",
    name: "재미있게 가는 정의",
    desc: "바위타입 기술의 위력이 2배 증가하고 우선도가 1 증가합니다.\n바위타입 기술로 적을 쓰러뜨렸을 경우, 적과 아군 포켓몬 중 하나가 추가로 기절합니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
    // damageCalculate.js, speedCheck.js, onKnockout.js에 구현
  },
  {
    id: "rememberPunishment",
    name: "회개 해야지?",
    desc: "HP가 절반 이하가 되면 즉시 최대로 회복합니다.\n해당 효과가 발동될 때마다 이번 라운드에 못 박히는 슬롯 개수가 1개, 못 데미지가 10%씩 증가합니다.",
    cost: 2,
    unlockCondition: "신의 안배? 뭐, 그런 거야. 보유 시 등장",
    isEligible: (pokemon) => Boolean(pokemon?.hasAugment?.("godsProvidence")) && !pokemon?.hasAugment?.("rememberPunishment"),
    // PokemonGetDamage.js, normalAugments.js, skillUse.js에 구현
  },
  // [1회용 강화 기술 -> special/onceSpecialAttack.js] tengaiShinsei (천애진성), unstoppableForce (멈출수없는힘)
  // ============================================================================

  {
    id: "worthTheBullets",
    name: "총알값 아까울 놈들은 아닌갑네?",
    desc: "맹호표탄을 10개 얻습니다. 적을 쓰러뜨릴 때마다 맹호표탄을 추가로 3개 얻습니다.\n상대를 공격할 때마다 맹호표탄을 하나 소모하여 위력을 100% 증가시킵니다.",
    statusModalText: function (pokemon, battle) {
      const count = getBagItemCount(battle, "tigerMarkBullet");
      return `${this.desc}\n(현재 보유 맹호표탄: ${count}개)`;
    },
    cost: 3,
    unlockCondition: "공격 기술 보유 시 등장",
    isEligible: (pokemon) => pokemon.hasAttackSkill(),
    onApply: function (pokemon, battle, options) {
      if (!options?.isCarryover) {
        addBagItem(battle, "tigerMarkBullet", 10);
      }
    },
    // skillUse.js, damage.js, damageCalculate.js, BagItem.js에 구현
  },
  {
    id: "tigerSlash",
    name: "호랭이를 잡을라 그랬으믄 느그도 잡아먹힐 각오를 했어야제!",
    desc: "적을 쓰러뜨릴 때마다 맹호표탄을 4개 추가로 얻습니다.\n지닌 맹호표탄 1개당 스피드가 3 증가합니다.\n적과의 스피드 차이에 비례하여 맹호표탄 데미지 증가량이 증가합니다.",
    cost: "-",
    buf: true,
    permanent: true,
    unlockCondition: "총알값 아까울 놈들은 아닌갑네? 보유 시 등장",
    isEligible: (pokemon) => Boolean(pokemon?.hasAugment?.("worthTheBullets")) && !pokemon?.hasAugment?.("tigerSlash"),
    // getStat.js, damage.js, damageCalculate.js에 구현
  },
  // [관련 즉발 증강 - 연계 미소속]
  {
    id: "tigerMarkBulletSupply",
    name: "맹호표탄 보급",
    desc: "맹호표탄을 10개 얻습니다.",
    screenText: () => "[증강 맹호표탄 보급] 맹호표탄을 10개 획득했다!",
    logModalText: () => "맹호표탄을 10개 획득했습니다.",
    cost: "-",
    noCarryover: true,
    unlockCondition: "총알값 아까울 놈들은 아닌갑네? 보유 시 등장",
    weight: (pokemon, battle) => Math.max(0, 2000 - 20 * getBagItemCount(battle, "tigerMarkBullet")),
    isEligible: (pokemon) => Boolean(pokemon?.hasAugment?.("worthTheBullets")),
    onApply: function (pokemon, battle) {
      addBagItem(battle, "tigerMarkBullet", 10);
    },
  },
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
    weight: getHalfStatWeight("hp"),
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
    desc: function (pokemon, battle) {
      if (!pokemon) return "상대를 공격 시 자신의 방어력의 절반만큼 추가 데미지를 입힙니다.";
      const halfDefense = Math.floor(getAugmentedStat(pokemon, "def", battle) * getMultiplier(pokemon?.tempStatus?.rank?.def ?? 0) * 0.5);
      return `상대를 공격 시 자신의 방어력의 절반(${halfDefense})만큼 추가 데미지를 입힙니다.`;
    },
    cost: 2,
    weight: getHalfStatWeight("def"),
    unlockCondition: "공격 기술 보유 시 등장",
    isEligible: (pokemon) => pokemon.hasAttackSkill(),
    // damageCalculate.js에 구현
  },
  {
    id: "speedIsWeight",
    name: "속도는 곧 무게",
    desc: function (pokemon, battle) {
      if (!pokemon) return "상대를 공격 시 자신의 스피드의 절반만큼 추가 데미지를 입힙니다.";
      const halfSpeed = Math.floor(speedCalculate(pokemon, null, battle || {}) * 0.5);
      return `상대를 공격 시 자신의 스피드의 절반(${halfSpeed})만큼 추가 데미지를 입힙니다.`;
    },
    cost: 2,
    weight: getHalfStatWeight("speed"),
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
    cost: 2,
    weight: getHalfStatWeight("hp"),
    // getStat.js에 구현
  },
  {
    id: "doransBlade",
    name: "도란의 검",
    desc: "공격 + 100, HP + 100",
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
    desc: "특공 + 100, HP + 100",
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
    desc: "HP + 100, 방어 + 100, 특방 + 100",
    cost: 2,
    onApply: function (pokemon) {
      if (pokemon && !pokemon._doransShieldHpApplied && typeof pokemon.hp === "number" && pokemon.hp > 0) {
        pokemon._doransShieldHpApplied = true;
        pokemon.hp = Math.min(pokemon.maxHp, pokemon.hp + 100);
      }
    },
    // hpCalculate.js, getStat.js에 구현
  },
  // ============================================================================
  {
    id: "eventHorizon",
    name: "사건의 지평선",
    desc: "해당 포켓몬이 상대를 쓰러뜨리면 상대 필드를 사건의 지평선 상태로 만듭니다.\n교체되어 나온 상대 포켓몬의 스피드를 2랭크 떨어뜨립니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
    unlockCondition: "특수형 포켓몬에게만 등장",
    isEligible: (pokemon) => isSpecialPokemon(pokemon),
    // onKnockout.js, field.js에 구현
  },
  {
    id: "phenomenalEvil",
    name: "극악무도",
    desc: "해당 포켓몬이 상대를 공격할 때마다 중첩을 1 얻습니다.\n상대를 쓰러뜨리면 추가로 중첩을 5 얻습니다.\n중첩 1당 특수공격이 10 증가합니다.",
    statusModalText: function (pokemon) {
      const stack = Number(pokemon?.phenomenalEvilStack ?? this?.phenomenalEvilStack ?? 0);
      return `${this.desc}\n(현재 중첩: ${stack} / 특수공격 +${stack * 10})`;
    },
    cost: 3,
    unlockCondition: "특수형 포켓몬에게만 등장",
    isEligible: (pokemon) => isSpecialPokemon(pokemon),
    // onHit.js, onKnockout.js, getStat.js에 구현
  },
  // ============================================================================
  {
    id: "mundoGoesWhereHePleases",
    name: "문도! 가고싶은대로 간다!",
    desc: "해당 포켓몬이 상태이상에 걸릴 때마다 이를 제거하고 최대 HP의 15%만큼 회복합니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
    onApply: function (pokemon) {
      if (!pokemon) return;
      pokemon.resetAilment?.();
    },
    // ailment.js에 구현
  },
  {
    id: "sadism",
    name: "사디즘",
    desc: function (pokemon) {
      if (!pokemon) return "상대를 공격 시 자신의 최대 HP의 절반만큼 추가 데미지를 입힙니다.";
      const halfMaxHp = Math.floor((pokemon.maxHp || 0) * 0.5);
      return `상대를 공격 시 자신의 최대 HP의 절반(${halfMaxHp})만큼 추가 데미지를 입힙니다.`;
    },
    cost: 2,
    weight: getHalfStatWeight("hp"),
    unlockCondition: "공격 기술 보유 시 등장",
    isEligible: (pokemon) => pokemon.hasAttackSkill(),
    // damageCalculate.js에 구현
  },
  {
    id: "masochism",
    name: "마조히즘",
    desc: function (pokemon) {
      if (!pokemon) return "상대를 공격 시 자신의 잃은 HP만큼 추가 데미지를 입힙니다.";
      const missingHp = Math.max(0, Math.floor((pokemon.maxHp || 0) - (pokemon.hp || 0)));
      return `상대를 공격 시 자신의 잃은 HP(${missingHp})만큼 추가 데미지를 입힙니다.`;
    },
    cost: 2,
    weight: getHalfStatWeight("hp"),
    unlockCondition: "공격 기술 보유 시 등장",
    isEligible: (pokemon) => pokemon.hasAttackSkill(),
    // damageCalculate.js에 구현
  },
  // ============================================================================
  {
    id: "warpath",
    name: "출정",
    desc: "해당 포켓몬의 스피드가 랭크업할 때, 공격과 특수공격도 같이 랭크업합니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
    // PokemonRank.js에 구현
  },
  {
    id: "nightHarvester",
    name: "밤의 수확자",
    desc: function (pokemon, battle) {
      if (!pokemon) return "상대를 공격 시 자신의 스피드의 20%만큼 추가 데미지를 입힙니다.\n상대를 공격한 턴 스피드가 1랭크 증가합니다.";
      const speedBonus = Math.floor(speedCalculate(pokemon, null, battle || {}) * 0.2);
      return `상대를 공격 시 자신의 스피드의 20%(${speedBonus})만큼 추가 데미지를 입힙니다.\n상대를 공격한 턴 스피드가 1랭크 증가합니다.`;
    },
    cost: 2,
    unlockCondition: "공격 기술 보유 시 등장",
    isEligible: (pokemon) => pokemon.hasAttackSkill(),
    // damageCalculate.js, SkillEffect.js에 구현
  },
  {
    id: "devastatingCharge",
    name: "파멸의 돌격",
    desc: "매 턴 스피드가 1랭크 증가합니다.\n스피드가 3랭크 이상일 때 공격 시 스피드가 3랭크 감소하고 상대를 강제로 교체시킵니다.",
    statusModalText: function (pokemon) {
      const speedRank = Number(pokemon?.tempStatus?.rank?.speed ?? 0);
      return `${this.desc}\n(현재 스피드 랭크업: ${speedRank}랭크)`;
    },
    cost: 3,
    unlockCondition: "공격 기술 보유 시 등장",
    isEligible: (pokemon) => pokemon.hasAttackSkill(),
    // turnEnd.js, SkillEffect.js에 구현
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
export const REVOLUTION_MULTIPLIER_TABLE = {
  100: 1.1,
  90: 1.3,
  80: 1.6,
  70: 2.0,
  60: 2.5,
  50: 3.0,
  40: 3.8,
  30: 5.0,
  20: 7.0,
  10: 10.0,
};

export const getRevolutionMultiplier = (probability) => {
  const clamped = Math.max(10, Math.min(100, Math.round((Number(probability) || 10) / 10) * 10));
  return REVOLUTION_MULTIPLIER_TABLE[clamped] ?? 1.1;
};

export const getRevolutionSuccessProbability = (cost) => Math.min(100, Math.max(1, Math.floor(Number(cost) || 1)) * 10);

export const rollRevolutionResult = (probability, roll = Math.random()) => (roll * 100 < probability ? "success" : "failure");
