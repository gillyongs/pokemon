/**
 * [일반 증강 (etc) 공통 규칙]
 * - 별도 카테고리 태그 없음 (AugmentSelectModal의 '필터: etc'에 표시, 기본 weight 미지정 시 100 자동 부여)
 * - 개별 특이사항:
 *   - anvilStat(모루 능력치): 일반 증강 슬롯이 꽉 찼을 때(isAugmentSlotsFull)만 등장하며
 *     0번 슬롯 최상단 확정 + 본인/팀 중복 차단 예외(중복 획득 가능)
 *   - revivePiece / maxRevive: 상호 배타 그룹(동시 등장 불가), 기절한 포켓몬에게만 등장
 *   - terastalOrb / dynamaxBand: 일반 파일에 속하지만 기믹 증강 규칙 + terastal/dynamax와 4종 상호 배타 그룹 적용
 *   - lifePartner / soulMinion: 교체 증강 보너스 전용 (isRandom: false, weight: "-")
 */
import { abilObject, noRandomAbil } from "../../Ability";
import { josa } from "josa";
import { isDynamaxAble } from "../../Skill/DymaxMove";
import { isTeraAble } from "../../Skill/Terastal";
import { findAugmentById } from "../util/augmentRegistry";
import { hasPokemonName, hasSomeAbil, hasSomeItem, isTankPokemon, isPhysicalPokemon, isSpecialPokemon, canInflictBurn, getHalfStatWeight, isAbilityChangeEligible } from "../util/augmentUtils";
import { getAugmentedStat } from "../../../calc/getStat";
import { isAdaptiveAtkSkill } from "../../../calc/damageCalculate";
import { TYPE_CHART, ALL_POKEMON_TYPES } from "../../TypeData";
import { typeCheck } from "../../../calc/typeEffectCalculate";
import { SWORD_ENHANCE_AUGMENTS } from "../special/swordEnhance";

const pickRandomPokemonTypes = (count = 5, excludeTypes = []) => {
  const excluded = new Set(Array.isArray(excludeTypes) ? excludeTypes : []);
  const pool = ALL_POKEMON_TYPES.filter((t) => !excluded.has(t));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
};

const createRandomTypeAffinityAugment = ({ id, name, desc, statusPrefix, upgradedStatusPrefix, cost = 2, baseCount = 7 }) => ({
  id,
  name,
  desc,
  cost,
  isEligible: (pokemon) => !pokemon?.hasAugment?.(id),
  statusModalText: function (pokemon, battle, options) {
    const augOnPoke = pokemon?.augments?.find((a) => a && a.id === id);
    const types = options?.selectedTypes || this?.selectedTypes || augOnPoke?.selectedTypes;
    const isUpgraded = Boolean(options?.upgraded ?? this?.upgraded ?? augOnPoke?.upgraded);
    const prefix = isUpgraded && upgradedStatusPrefix ? upgradedStatusPrefix : statusPrefix;
    if (Array.isArray(types) && types.length > 0) {
      const typeText = types.length >= ALL_POKEMON_TYPES.length ? "모든 타입" : types.join(", ");
      return `${prefix}\n(${typeText})`;
    }
    return this.desc;
  },
  onApply: function (pokemon, battle, options) {
    const augOnPoke = pokemon?.augments?.find((a) => a && a.id === id);
    const existing = options?.selectedTypes || this?.selectedTypes || augOnPoke?.selectedTypes;
    const chosen = Array.isArray(existing) && existing.length > 0 ? [...existing] : pickRandomPokemonTypes(baseCount);
    this.selectedTypes = chosen;
    if (augOnPoke) {
      augOnPoke.selectedTypes = chosen;
    }
    if (options && typeof options === "object") {
      options.selectedTypes = chosen;
    }
  },
  // damageCalculate.js에 구현
});

const createUpgradedRandomTypeAffinityAugment = ({ id, baseId, baseName, name, desc, screenPrefix, upgradeCount = 7, unlockCondition }) => ({
  id,
  name,
  desc,
  cost: "-",
  unlockCondition: unlockCondition || (baseName ? `${baseName} 증강 보유시 등장` : undefined),
  isEligible: (pokemon) => {
    const baseAug = pokemon?.augments?.find((a) => a && a.id === baseId);
    return Boolean(baseAug && !baseAug.upgraded);
  },
  logModalText: function (target, prevPokeName, options) {
    const added = Array.isArray(options?.addedTypes) ? options.addedTypes : [];
    const typeText = added.length > 0 ? ` (${added.join(", ")})` : "";
    return `${screenPrefix}`;
  },
  onApply: function (pokemon, battle, options) {
    const baseAug = pokemon?.augments?.find((a) => a && a.id === baseId);
    if (!baseAug) return;
    const existing = Array.isArray(baseAug.selectedTypes) ? baseAug.selectedTypes : [];
    const added = upgradeCount > 0 ? pickRandomPokemonTypes(upgradeCount, existing) : [];
    const merged = [...existing, ...added];
    baseAug.selectedTypes = merged;
    baseAug.upgraded = true;
    if (options && typeof options === "object") {
      options.addedTypes = added;
      options.selectedTypes = merged;
    }
  },
});

export const JEABONGCHIM_LEVELS = [
  { multiplier: 1.5, recoilPct: 10 },
  { multiplier: 2, recoilPct: 20 },
  { multiplier: 3, recoilPct: 30 },
  { multiplier: 5, recoilPct: 50 },
  { multiplier: 6, recoilPct: 90 },
  { multiplier: 10, recoilPct: 100 },
];

export const NORMAL_AUGMENTS = [
  {
    id: "restAndStrike",
    name: "쉬었다 때리기",
    statusName: function (pokemon) {
      return pokemon?.tempStatus?.restAndStrikeReady ? `${this.name} (준비됨)` : this.name;
    },
    desc: "이번 턴 상대를 공격하지 않았을 경우 다음 턴 공격의 데미지가 2.5배가 됩니다.",
    cost: 3,
    unlockCondition: "공격기와 변화기 모두 보유 시 등장",
    isEligible: (pokemon) => pokemon?.hasAttackSkill?.() && pokemon?.getSkills?.().some((sk) => sk && sk.stype !== "atk" && sk.stype !== "catk"),
    // damageCalculate.js, turnEnd.js에 구현
  },
  {
    id: "doubleUpChance",
    name: "더블 업 찬스!",
    desc: "기술이 빗나가거나 방어에 막혔을 경우 다시 한번 공격을 실행합니다.\n해당 공격의 데미지는 10배가 됩니다.",
    cost: 0,
    noFirst: true,
    isEligible: (pokemon) => pokemon.hasAttackSkill(),
    // skillCheck.js, damageCalculate.js에 구현
  },
  {
    id: "childrenOfDarkness",
    name: "어둠의 자식들",
    desc: "모든 능력치가 1.5배 상승합니다.\n날씨가 쾌청상태일 경우 모든 능력치가 절반으로 감소합니다.",
    cost: 3,
    isEligible: (pokemon) => !["가뭄", "진홍빛고동", "끝의대지", "엽록소", "선파워", "선가드", "리프가드", "수확", "플라워기프트", "고대활성"].some((abil) => hasSomeAbil(pokemon, abil)),
    // getStat.js에 구현
  },
  {
    id: "fatalStrike",
    name: "치명적인 일격",
    desc: "급소 확률이 10%로 고정됩니다.\n사용한 기술이 급소에 맞았을 경우, 해당 기술은 영구적으로 급소에 적중합니다.",
    cost: 1,
    noFirst: true,
    isEligible: (pokemon) => pokemon.hasAttackSkill() && !pokemon?.hasAugment?.("critical"),
    onApply: (pokemon, battle, options) => {
      const names = options?.fatalStrikeSkillNames;
      if (!pokemon || !Array.isArray(names) || names.length === 0) return;
      Object.values(pokemon.skill || {}).forEach((s) => {
        if (s && names.includes(s.name)) {
          s.fatalStrike = true;
        }
      });
      const existingAug = pokemon.augments?.find((a) => a.id === "fatalStrike");
      if (existingAug) {
        existingAug.fatalStrikeSkillNames = [...names];
      }
    },
    // criticalCalculate.js, skillUse.js 및 damageCalculate.js에 구현
  },
  {
    id: "focusOne",
    name: "한놈만",
    desc: "맨 처음 공격한 상대에게 3배의 데미지를 입힙니다. 그 외에 상대에겐 0.8배의 데미지를 입힙니다.",
    cost: 3,
    isEligible: (pokemon) => pokemon.hasAttackSkill(),
    statusModalText: function (pokemon) {
      const targetName = pokemon.focusOneTarget;
      if (targetName) {
        return `${this.desc}\n(현재 타깃 대상: ${targetName})`;
      }
      return this.desc;
    },
    // damageCalculate.js 및 skillUse.js에 구현
  },
  {
    id: "noUnfairMiss",
    name: "억까 방지",
    desc: "일격기가 아닌 모든 기술이 절대 빗나가지 않습니다.",
    cost: 0,
    weight: (pokemon) => {
      const skills = pokemon?.getSkills?.() || [];
      const totalGain = skills.reduce((sum, sk) => {
        if (typeof sk?.accur === "number" && sk.accur < 100 && !sk?.feature?.oneShot) {
          return sum + (100 - sk.accur);
        }
        return sum;
      }, 0);
      return totalGain * 2;
    },
    // 일격기가 아니면서 명중률이 100 미만인 기술이 존재할 때만 등장
    isEligible: (pokemon) => pokemon.getSkills().some((sk) => typeof sk?.accur === "number" && sk.accur < 100 && !sk?.feature?.oneShot),
    // accuracyCalculate.js에 구현
  },
  {
    id: "letsExplodeTogether",
    name: "함께 폭사하자",
    desc: "상대의 공격으로 기절했을 때, 공격받기 전 남은 HP만큼 상대에게 데미지를 줍니다",
    cost: 1,
    weight: (pokemon) => {
      let weight = 100;
      const skills = pokemon?.getSkills ? pokemon.getSkills() : Object.values(pokemon?.skill || {});
      skills.forEach((sk) => {
        if (!sk) return;
        if (sk?.feature?.once) {
          weight -= 20;
        } else if (isAdaptiveAtkSkill(sk, pokemon)) {
          weight -= 50;
        }
      });
      return Math.max(0, weight);
    },
    isEligible: (pokemon) => !hasSomeAbil(pokemon, "내용물분출") && !hasSomeItem(pokemon, "기합의띠"),
    // damage.js에 구현
  },
  {
    id: "choiceAndFocus",
    name: "선택과 집중",
    desc: "기술 슬롯을 하나 선택합니다.\n해당 슬롯의 기술 위력이 3배가 됩니다.\n다른 기술의 위력은 0.7배로 감소합니다.",
    cost: 3,
    isEligible: (pokemon) => pokemon.hasAttackSkill(),
    screenText: function (target, prevPokeName, options) {
      const slot = Number(options?.choiceAndFocusSlot ?? options?.chosenSlot ?? this?.choiceAndFocusSlot ?? this?.chosenSlot ?? target?.choiceAndFocusSlot ?? 0);
      return slot > 0 ? `[증강] ${slot}번 기술 슬롯의 위력이 증가하였다!` : "[증강] 선택한 기술 슬롯의 위력이 증가하였다!";
    },
    logModalText: function (target, prevPokeName, options) {
      const slot = Number(options?.choiceAndFocusSlot ?? options?.chosenSlot ?? this?.choiceAndFocusSlot ?? this?.chosenSlot ?? target?.choiceAndFocusSlot ?? 0);
      return slot > 0 ? `${slot}번 기술 슬롯의 위력이 증가하였다!` : "선택한 기술 슬롯의 위력이 증가하였다!";
    },
    statusModalText: function (pokemon, battle, options) {
      const slot = Number(options?.choiceAndFocusSlot ?? options?.chosenSlot ?? this?.choiceAndFocusSlot ?? this?.chosenSlot ?? pokemon?.choiceAndFocusSlot ?? 0);
      return slot > 0 ? `${slot}번 기술 슬롯의 위력이 3배로 증가하였습니다.\n다른 슬롯의 위력은 0.7배로 감소합니다.` : "선택한 기술 슬롯의 위력이 3배가 됩니다.\n다른 슬롯의 위력은 0.7배로 감소합니다.";
    },
    onApply: function (pokemon, battle, options) {
      if (!pokemon?.skill) return;
      const chosenSkillName = options?.chosenSkillName || options?.choiceAndFocusSkillName || options?.replacedSkillName;
      let slot = Number(options?.choiceAndFocusSlot || options?.chosenSlot || options?.replaceSlot);
      if ((!slot || !pokemon.skill[slot]) && chosenSkillName) {
        slot = [1, 2, 3, 4].find((s) => pokemon.skill[s]?.name === chosenSkillName);
      }
      if (!slot || !pokemon.skill[slot]) {
        slot = [1, 2, 3, 4].find((s) => pokemon.skill[s] && (pokemon.skill[s].stype === "atk" || pokemon.skill[s].stype === "catk"));
      }
      const targetSkill = pokemon.skill[slot];
      const finalSkillName = targetSkill?.name || chosenSkillName || "공격기";
      this.chosenSkillName = finalSkillName;
      this.chosenSlot = slot;
      this.choiceAndFocusSlot = slot;
      pokemon.choiceAndFocusSkillName = finalSkillName;
      pokemon.choiceAndFocusSlot = slot;
      if (options && typeof options === "object") {
        options.chosenSkillName = finalSkillName;
        options.chosenSlot = slot;
        options.choiceAndFocusSlot = slot;
      }
    },
  },
  {
    id: "choiceDance",
    name: "구애의 춤",
    desc: "해당 포켓몬의 모든 능력치가 2배 상승하지만\n똑같은 기술밖에 사용할 수 없습니다.",
    cost: 3,
    weight: (pokemon) => 100 + (pokemon.item?.startsWith("구애") ? 100 : 0) + (pokemon.abil?.name === "무아지경" ? 100 : 0) + (pokemon.hasAugment?.("unboundChoice") ? 100 : 0),
    isEligible: (pokemon) => pokemon.hasAttackSkill(),
    // getStat.js, skillUse.js, skillDisableCheck.js에 구현
  },
  {
    id: "chainsOfHeaven",
    name: "신을 속박하는 하늘의 쇠사슬",
    desc: "기술 슬롯 하나를 선택합니다.\n선택한 슬롯의 기술 위력이 10배가 됩니다.\n다른 슬롯은 봉인되어 사용할 수 없습니다.",
    cost: 3,
    isEligible: (pokemon) => pokemon.hasAttackSkill(),
    screenText: function (target, prevPokeName, options) {
      const slot = Number(options?.chainsOfHeavenSlot ?? options?.chosenSlot ?? this?.chainsOfHeavenSlot ?? target?.chainsOfHeavenSlot ?? 0);
      return slot > 0 ? `[증강] ${slot}번 기술 슬롯의 위력이 증가하였다!` : "[증강] 선택한 기술 슬롯 외 다른 기술이 쇠사슬에 봉인되었다!";
    },
    logModalText: function (target, prevPokeName, options) {
      const slot = Number(options?.chainsOfHeavenSlot ?? options?.chosenSlot ?? this?.chainsOfHeavenSlot ?? target?.chainsOfHeavenSlot ?? 0);
      return slot > 0 ? `${slot}번 외 다른 기술 슬롯이 봉인되었습니다.` : "선택한 기술 슬롯 외 다른 기술이 쇠사슬에 봉인되었습니다.";
    },
    statusModalText: function (pokemon, battle, options) {
      const slot = Number(options?.chainsOfHeavenSlot ?? options?.chosenSlot ?? this?.chainsOfHeavenSlot ?? pokemon?.chainsOfHeavenSlot ?? 0);
      return slot > 0 ? `${slot}번 슬롯의 기술의 위력이 10배가 됩니다.\n나머지 슬롯은 봉인되어 사용할 수 없습니다.` : "기술 슬롯 하나를 선택합니다.\n선택한 기술의 위력이 10배가 되고, 나머지 세 슬롯은 봉인됩니다.";
    },
    onApply: function (pokemon, battle, options) {
      if (!pokemon?.skill) return;
      const selectedSkillName = options?.chosenSkillName || options?.chainsOfHeavenSkillName || options?.replacedSkillName;
      let slot = Number(options?.chainsOfHeavenSlot || options?.chosenSlot || options?.replaceSlot);
      const isAttack = (skill) => skill?.stype === "atk" || skill?.stype === "catk";
      if ((!slot || !isAttack(pokemon.skill[slot])) && selectedSkillName) {
        slot = [1, 2, 3, 4].find((s) => pokemon.skill[s]?.name === selectedSkillName && isAttack(pokemon.skill[s]));
      }
      if (!slot || !isAttack(pokemon.skill[slot])) {
        slot = [1, 2, 3, 4].find((s) => isAttack(pokemon.skill[s]));
      }
      if (!slot) return;

      const finalSkillName = pokemon.skill[slot].name;
      this.chosenSkillName = finalSkillName;
      this.chosenSlot = slot;
      this.chainsOfHeavenSkillName = finalSkillName;
      this.chainsOfHeavenSlot = slot;
      pokemon.chainsOfHeavenSkillName = finalSkillName;
      pokemon.chainsOfHeavenSlot = slot;
      if (options && typeof options === "object") {
        options.chosenSkillName = finalSkillName;
        options.chosenSlot = slot;
        options.chainsOfHeavenSkillName = finalSkillName;
        options.chainsOfHeavenSlot = slot;
      }
    },
  },
  {
    id: "zeroSumGame",
    name: "제로섬게임",
    desc: "기술 슬롯 2개가 강화되어 해당 슬롯의 기술의 우선도가 1 증가합니다.\n다른 슬롯 2개의 기술은 우선도가 1 감소합니다.",
    cost: 0,
    isEligible: (pokemon) => !pokemon?.hasAugment?.("zeroSumGame"),
    screenText: function (target, prevPokeName, options) {
      const buffSlots = options?.zeroSumBuffSlots || this?.zeroSumBuffSlots || target?.zeroSumBuffSlots;
      const nerfSlots = options?.zeroSumNerfSlots || this?.zeroSumNerfSlots || target?.zeroSumNerfSlots;
      if (Array.isArray(buffSlots) && buffSlots.length > 0 && Array.isArray(nerfSlots) && nerfSlots.length > 0) {
        return `[증강] ${buffSlots.join(", ")}번 슬롯의 우선도가 1 증가, ${nerfSlots.join(", ")}번 슬롯의 우선도가 1 감소했다!`;
      }
      return "[증강] 제로섬게임의 효과가 적용되었다!";
    },
    logModalText: function (target, prevPokeName, options) {
      const buffSlots = options?.zeroSumBuffSlots || this?.zeroSumBuffSlots || target?.zeroSumBuffSlots;
      const nerfSlots = options?.zeroSumNerfSlots || this?.zeroSumNerfSlots || target?.zeroSumNerfSlots;
      if (Array.isArray(buffSlots) && buffSlots.length > 0 && Array.isArray(nerfSlots) && nerfSlots.length > 0) {
        return `${buffSlots.join(", ")}번 슬롯의 우선도가 1 증가, ${nerfSlots.join(", ")}번 슬롯의 우선도가 1 감소했다!`;
      }
      return "기술 슬롯 2개의 우선도가 1 증가하고, 다른 슬롯 2개의 우선도가 1 감소했다!";
    },
    statusModalText: function (pokemon, battle, options) {
      const buffSlots = options?.zeroSumBuffSlots || this?.zeroSumBuffSlots || pokemon?.zeroSumBuffSlots;
      const nerfSlots = options?.zeroSumNerfSlots || this?.zeroSumNerfSlots || pokemon?.zeroSumNerfSlots;
      if (Array.isArray(buffSlots) && buffSlots.length > 0 && Array.isArray(nerfSlots) && nerfSlots.length > 0) {
        return `${buffSlots.join(", ")}번 슬롯 기술의 우선도가 1 증가합니다.\n${nerfSlots.join(", ")}번 슬롯 기술의 우선도는 1 감소합니다.`;
      }
      return "기술 슬롯 2개가 강화되어 해당 슬롯의 기술의 우선도가 1 증가합니다.\n다른 슬롯 2개의 기술은 우선도가 1 감소합니다.";
    },
    onApply: function (pokemon, battle, options) {
      if (!pokemon?.skill) return;
      let buffSlots = Array.isArray(options?.zeroSumBuffSlots) && options.zeroSumBuffSlots.length === 2 ? options.zeroSumBuffSlots.map(Number) : null;
      let nerfSlots = Array.isArray(options?.zeroSumNerfSlots) && options.zeroSumNerfSlots.length === 2 ? options.zeroSumNerfSlots.map(Number) : null;

      if (!buffSlots || !nerfSlots) {
        const shuffled = [1, 2, 3, 4].sort(() => Math.random() - 0.5);
        buffSlots = shuffled.slice(0, 2).sort((a, b) => a - b);
        nerfSlots = shuffled.slice(2, 4).sort((a, b) => a - b);
      }

      this.zeroSumBuffSlots = buffSlots;
      this.zeroSumNerfSlots = nerfSlots;
      pokemon.zeroSumBuffSlots = buffSlots;
      pokemon.zeroSumNerfSlots = nerfSlots;
      if (options && typeof options === "object") {
        options.zeroSumBuffSlots = buffSlots;
        options.zeroSumNerfSlots = nerfSlots;
      }
    },
  },
  {
    id: "allInDefense",
    name: "아픈 건 싫으니까 방어력에 올인하려고 합니다.",
    desc: "공격과 특수공격, 스피드가 0.1배가 됩니다.\n방어와 특수방어가 5배가 됩니다.",
    cost: 2,
    isEligible: (pokemon) => isTankPokemon(pokemon),
    // getStat.js에 구현
  },
  {
    id: "afterYou",
    name: "뒷일은 부탁합니다.",
    desc: "해당 포켓몬이 기절하여 쓰러졌을 경우, 교체로 나온 다음 포켓몬의 모든 능력이 1랭크 상승합니다.",
    cost: 1,
    // switch.js에 구현
  },
  {
    id: "believeInMyself",
    name: "나를 믿는 내가 최강이다!",
    desc: "남은 아군 포켓몬 수가 상대보다 적을 때, 해당 포켓몬의 모든 능력치가 2.5배로 증가합니다.",
    cost: 0,
    // damageCalculate.js, speedCheck.js에 구현
  },
  {
    id: "palermoDuel",
    name: "일대일 결투에선, 팔레르모를 익힌 제가 유리합니다.",
    desc: "아군과 상대 모두 포켓몬이 하나씩만 남은 경우, 해당 포켓몬의 모든 능력치가 3배 증가합니다.",
    cost: 3,
    noFirst: true,
    // Battle.js, damageCalculate.js, speedCheck.js에 구현
  },
  {
    id: "backAlleyRules",
    name: "뒷골목의 규칙",
    desc: "적에게 공격을 받을 시 반격하여 상대 현재 HP의 10% 피해를 입힙니다.\n살아있는 아군 수에 비례하여 반격 데미지가 증가합니다.",
    cost: 3,
    weight: getHalfStatWeight("hp"),
    // onHit.js에 구현
  },
  {
    id: "forgetGettingHit",
    name: "맞은 거 까먹기",
    desc: "상대에게 공격을 받으면 해당 데미지의 70%만큼 회복합니다.",
    cost: 2,
    noFirst: true,
    isEligible: (pokemon) => !pokemon?.hasAugment?.("spiritVisage"),
    // onHit.js에 구현
  },
  {
    id: "strongerAlone",
    name: "참고로, 난 혼자인 편이 더 강하다고?",
    desc: "해당 포켓몬이 마지막에 홀로 남았을 경우 모든 능력치가 2배로 증가합니다.\n그 외의 경우 모든 능력치가 10% 감소합니다.",
    cost: 3,
    // damageCalculate.js, speedCheck.js에 구현
  },
  {
    id: "overkill",
    name: "오버킬",
    desc: "적을 공격해 쓰러뜨렸을 때, 상대의 남은 HP를 초과해 입힌 피해량만큼 보호막을 얻습니다.",
    cost: 5,
    noFirst: true,
    unlockCondition: "공격 기술 보유 시 등장",
    isEligible: (pokemon) => pokemon.hasAttackSkill(),
    // damage.js에 구현
  },
  {
    id: "limbusPreview1",
    name: "림버스 증강 1",
    desc: "아이콘 확인용 림버스 증강 1입니다.",
    cost: 1,
    isRandom: false,
    weight: "-",
  },
  {
    id: "limbusPreview2",
    name: "림버스 증강 2",
    desc: "아이콘 확인용 림버스 증강 2입니다.",
    cost: 1,
    isRandom: false,
    weight: "-",
  },
  {
    id: "limbusPreview3",
    name: "림버스 증강 3",
    desc: "아이콘 확인용 림버스 증강 3입니다.",
    cost: 1,
    isRandom: false,
    weight: "-",
  },
  {
    id: "limbusPreview4",
    name: "림버스 증강 4",
    desc: "아이콘 확인용 림버스 증강 4입니다.",
    cost: 1,
    isRandom: false,
    weight: "-",
  },
  {
    id: "unboundChoice",
    name: "구애받지않는",
    desc: "기술 고정 효과를 받지 않습니다.",
    cost: 1,
    weight: 300,
    isEligible: (pokemon) => Boolean((pokemon?.item && pokemon.item.startsWith("구애")) || pokemon?.abil?.name === "무아지경"),
    onApply: (pokemon) => {
      if (pokemon?.tempStatus) {
        pokemon.tempStatus.onlySkill = null;
      }
    },
    // skillUse에서 스킬 고정 안되게, skillButton에서 사용할수 없다 안나오게 구현
  },
  {
    id: "grandmasChiliOil",
    name: "할머니의 고추기름",
    desc: "화상을 입힐 확률이 5배 증가합니다.\n추가로 화상 데미지가 5배 증가합니다.",
    cost: 3,
    weight: (pokemon) => {
      let w = 0;
      const skills = pokemon?.getSkills?.() || [];
      skills.forEach((sk) => {
        if (!Array.isArray(sk?.skillEffectList)) return;
        sk.skillEffectList.forEach((eff) => {
          if (eff?.name === "화상") {
            w += Number(eff.probability) || 0;
          } else if (eff?.name === "트라이어택") {
            w += Math.floor((Number(eff.probability) || 0) / 3);
          }
        });
      });
      if (pokemon?.abil?.name === "불꽃몸") {
        w += 30;
      }
      const guaranteedBurnAugments = ["superheatedGladius", "salamandra", "flamingKatana", "aThousandBlazingSuns", "sunfireCape", "sunfireAegis", "dragonSunHalo"];
      if (guaranteedBurnAugments.some((augId) => pokemon?.hasAugment?.(augId))) {
        w += 200;
      }
      return w;
    },
    // 적에게 화상을 입힐 수 있을때만 등장
    isEligible: (pokemon) => canInflictBurn(pokemon),
  },
  {
    id: "powerOfKing",
    name: "그 힘이야말로 왕인 까닭이다",
    desc: "쓰러뜨릴 상대 수를 지정합니다.\n지정한 마릿수만큼 적을 쓰러뜨리면 그에 비례해 공격과 특수공격이 증가합니다.",
    logModalText: function (target, prevPokeName, options) {
      const targetKills = Number(options?.kingTargetKills ?? this?.kingTargetKills ?? target?.kingTargetKills ?? 1);
      return `쓰러뜨릴 목표를 ${targetKills}마리로 지정했습니다. 달성 시 공격과 특공 ${targetKills * 100} 증가합니다.`;
    },
    statusModalText: function (pokemon, battle, options) {
      const aug = pokemon?.augments?.find((a) => a && a.id === "powerOfKing");
      const targetKills = Number(options?.kingTargetKills ?? aug?.kingTargetKills ?? this?.kingTargetKills ?? pokemon?.kingTargetKills ?? 1);
      const currentKills = Number(options?.kingCurrentKills ?? aug?.kingCurrentKills ?? this?.kingCurrentKills ?? pokemon?.kingCurrentKills ?? 0);
      return currentKills >= targetKills ? `공격과 특수공격이 ${targetKills * 100} 증가합니다.` : `현재 처치 수: ${currentKills} / ${targetKills}\n(달성 시 공격 및 특수공격 +${targetKills * 100})`;
    },
    cost: 2,
    noFirst: true,
    onApply: function (pokemon, battle, options) {
      if (!pokemon) return;
      const targetKills = Math.max(1, Math.min(10, Number(options?.kingTargetKills ?? this?.kingTargetKills ?? 1)));
      const currentKills = Math.max(0, Number(options?.kingCurrentKills ?? this?.kingCurrentKills ?? 0));
      const bonus = targetKills * 100;
      this.kingTargetKills = targetKills;
      this.kingCurrentKills = currentKills;
      this.kingStatBonus = bonus;
      pokemon.kingTargetKills = targetKills;
      pokemon.kingCurrentKills = currentKills;
      pokemon.kingStatBonus = bonus;
    },
  },
  {
    id: "nullifyGetto",
    name: "이 공격 무효일세",
    desc: "해당 포켓몬에게 무효 타입을 하나 추가합니다.",
    screenText: function (target, prevPokeName, options) {
      const nullType = options?.selectedType || this?.selectedType || target?._nullifyType || "";
      const names = target ? target.names("는") : "포켓몬은";
      return `[증강] ${names} ${nullType}타입 무효 효과를 얻었다!`;
    },
    logModalText: function (target, prevPokeName, options) {
      const nullType = options?.selectedType || this?.selectedType || target?._nullifyType || "";
      const names = target ? target.names("는") : "포켓몬은";
      return `${names} ${nullType}타입 무효 효과를 얻었다!`;
    },
    statusModalText: function (pokemon) {
      const chosen = this?.selectedType || pokemon?._nullifyType || pokemon?.augments?.find((a) => a.id === "nullifyGetto")?.selectedType;
      return `${chosen}타입 무효 효과를 획득하였습니다.`;
    },
    cost: 1,
    noFirst: true,
    weight: (pokemon) => {
      if (!pokemon?.type1 || !pokemon?.type2) return 50;
      const has4x = Object.keys(TYPE_CHART).some((atkType) => typeCheck(atkType, pokemon.type1, pokemon.type2) >= 4);
      return has4x ? 200 : 50;
    },
    onApply: function (pokemon, battle, options) {
      this.selectedType = options?.selectedType;
    },
    // typeEffectCalculate.js에 구현
  },
  // [전용 증강 -> list/pokemonAugments.js] abilityInversion (특성의 역전)
  {
    id: "lifePartner",
    name: "인생의 동반자",
    desc: "모든 능력치가 1.1배 증가합니다.",
    cost: 0,
    isRandom: false,
    weight: "-",
    isEligible: () => false,
  },
  {
    id: "soulMinion",
    name: "영혼의 심복",
    desc: "모든 능력치가 1.5배 증가합니다.",
    buf: true,
    permanent: true,
    isRandom: false,
    weight: "-",
    isEligible: () => false,
  },
  // [전용 증강 -> list/pokemonAugments.js] eviolite (진화의 휘석)
  {
    id: "landClaim",
    isEligible: () => false,
    name: "땅따먹기",
    desc: "해당 포켓몬이 땅타입 기술을 무효화 가능한 횟수 당 피격 데미지가 20% 감소합니다.\n비행 테라스탈 상태면 추가로 20% 감소합니다.",
    cost: 0,
    isRandom: false,
    weight: "-",
    shiftUp: true,
    imageOptions: { shiftUp: true, offsetY: -3.5, scale: 1.15 },
  },
  {
    id: "luckyRecovery",
    name: "운 좋은 회복",
    desc: "상대 포켓몬을 공격한 턴 50% 확률로 최대 HP의 50%를 회복합니다.",
    cost: 1,
  },
  {
    id: "rampagingPower",
    name: "폭주하는 힘",
    desc: "적을 쓰러뜨릴 때마다 모든 능력이 2랭크 증가합니다.",
    cost: 1,
    noFirst: true,
  },
  {
    id: "armorBreak",
    name: "방어구 부수기",
    desc: "적을 공격하여 데미지를 줄때마다 적의 방어와 특수방어를 15% 깎습니다.\n최대 3번 중첩됩니다.",
    cost: 0,
    weight: 300,
    isEligible: (pokemon) => Boolean(pokemon?.getSkills?.().some((sk) => Boolean(sk?.feature?.serial))),
  },
  {
    id: "readyToDie",
    name: "레디 투 다이",
    desc: "해당 포켓몬을 향한 모든 기술이 필중이 되고 피격 데미지가 2배로 증가합니다.\n적에게 입히는 데미지가 3배로 증가합니다.",
    cost: 0,
  },
  {
    id: "hugePower",
    name: "천하장사",
    desc: "현재 포켓몬의 특성을 천하장사로 변경합니다.\n(물리기술의 위력이 2배가 됩니다.)",
    cost: 3,
    isEligible: (pokemon) => isAbilityChangeEligible(pokemon) && pokemon?.abil?.name !== "천하장사" && isPhysicalPokemon(pokemon),
    onApply: (pokemon) => {
      pokemon.changeAbil("천하장사");
    },
  },
  {
    id: "randomAbility",
    name: "특성 야바위",
    desc: "현재 포켓몬의 특성을 랜덤으로 변경합니다.",
    selDesc: function () {
      return "현재 포켓몬의 특성을 무작위 특성으로 변경합니다.";
    },
    screenText: function (target, prevPokeName, options) {
      const abilName = options?.pickedAbility || this?.pickedAbility || target?.pickedAbility || target?.abil?.name || target?.abil;
      const pokeName = target?.name || "포켓몬";
      return abilName ? josa(`[증강] ${pokeName}의 특성이 ${abilName}#{으로} 바뀌었다!`) : `[증강] ${pokeName}의 특성이 바뀌었다!`;
    },
    logModalText: function (target, prevPokeName, options) {
      const abilName = options?.pickedAbility || this?.pickedAbility || target?.pickedAbility || target?.abil?.name || target?.abil;
      const pokeName = target?.name || "포켓몬";
      return abilName ? josa(`${pokeName}의 특성이 ${abilName}#{으로} 바뀌었다!`) : "현재 포켓몬의 특성을 무작위 특성으로 변경합니다.";
    },
    statusModalText: function (pokemon) {
      const abilName = this?.pickedAbility || pokemon?.pickedAbility || pokemon?.abil?.name || pokemon?.abil;
      return abilName ? `특성이 ${abilName}으로 변경되었습니다.` : "현재 포켓몬의 특성을 무작위 특성으로 변경합니다.";
    },
    cost: 0,
    isRandom: false,
    isEligible: (pokemon) => isAbilityChangeEligible(pokemon),
    onApply: function (pokemon, battle, options) {
      const picked =
        options?.pickedAbility ||
        (() => {
          const pool = Object.keys(abilObject).filter((a) => !noRandomAbil.includes(a) && a !== (pokemon?.abil?.name || pokemon?.abil));
          return pool[Math.floor(Math.random() * pool.length)];
        })();
      pokemon.changeAbil(picked);
      this.pickedAbility = picked;
    },
  },
  {
    id: "terastalOrb",
    name: "테라스탈오브",
    desc: "해당 포켓몬의 지닌 물건을 테라스탈오브와 교체합니다. 원하는 타입으로 테라스탈 할 수 있습니다.",
    screenText: function (target, prevPokeName, options) {
      return josa(`[증강] ${target.names("는")} 지닌 물건을 테라스탈오브와 교체했다!`);
    },
    logModalText: function (target, prevPokeName, options) {
      const augOnPoke = target?.augments?.find((a) => a.id === "terastalOrb");
      const chosenType = options?.selectedType || this?.selectedType || augOnPoke?.selectedType || target?.teraType || "노말";
      const names = target?.names ? target.names("는") : "포켓몬은";
      return `${names} 지닌 물건을 ${chosenType}타입 테라스탈오브와 교체했다!`;
    },
    statusModalText: function (pokemon, battle, options) {
      const augOnPoke = pokemon?.augments?.find((a) => a.id === "terastalOrb");
      const chosenType = options?.selectedType || this?.selectedType || augOnPoke?.selectedType || pokemon?.teraType;
      if (chosenType) {
        return `지닌 물건을 테라스탈오브와 교체합니다. 배틀 중 1번 ${chosenType}타입으로 테라스탈 할 수 있습니다.`;
      }
      return this.desc;
    },
    cost: 3,
    isEligible: (pokemon, battle) => isTeraAble(pokemon, battle),
    onApply: function (pokemon, battle, options) {
      const chosenType = options?.selectedType || this?.selectedType || pokemon?.teraType || pokemon?.type1 || "노말";
      this.selectedType = chosenType;
      const augOnPoke = pokemon?.augments?.find((a) => a && a.id === "terastalOrb");
      if (augOnPoke) {
        augOnPoke.selectedType = chosenType;
      }
      if (options && typeof options === "object") {
        options.selectedType = chosenType;
      }
      if (pokemon) {
        pokemon.teraType = chosenType;
        pokemon.item = "테라스탈오브";
      }
      if (battle) {
        if (!battle.roundGimmickAugments) {
          battle.roundGimmickAugments = { terastal: false, dynamax: false };
        }
        battle.roundGimmickAugments.terastal = true;
      }
    },
  },
  {
    id: "dynamaxBand",
    name: "다이버섯",
    desc: "해당 포켓몬의 지닌 물건을 다이버섯과 교체합니다.\n배틀 중 한번 다이맥스 할 수 있습니다.",
    screenText: function (target) {
      const names = target?.names ? target.names("는") : "포켓몬은";
      return josa(`[증강] ${names} 지닌 물건을 다이버섯#{으로} 교체했다!`);
    },
    logModalText: function (target) {
      const names = target?.names ? target.names("는") : "포켓몬은";
      return josa(`${names} 지닌 물건을 다이버섯#{으로} 교체했다!`);
    },
    cost: 5,
    isEligible: (pokemon, battle) => isDynamaxAble(pokemon, battle),
    onApply: function (pokemon, battle) {
      if (pokemon) {
        pokemon.item = "다이버섯";
      }
      if (battle) {
        if (!battle.roundGimmickAugments) {
          battle.roundGimmickAugments = { terastal: false, dynamax: false };
        }
        battle.roundGimmickAugments.dynamax = true;
      }
    },
  },
  {
    id: "ampItUp",
    name: "오우, 제대로 놀아보자!",
    desc: "해당 포켓몬이 필드 위에 있을 경우 매 턴 모든 아군 포켓몬의 HP를 50 회복시킵니다.\n해당 포켓몬이 교체 대기중일 경우 모든 아군 포켓몬의 스피드가 30% 증가합니다.",
    cost: 2,
    // turnEnd.js, getStat.js에 구현
  },
  {
    id: "dieStanding",
    name: "엎드려 살지 마라, 일어나 죽는 거다.",
    desc: "모든 능력치가 2배 증가합니다.\n해당 포켓몬은 교체할 수 없습니다.",
    cost: 2,
    // getStat.js, Bottom-Switch.js, npc.js, SkillEffect.js, skillFailCheck.js, battleAugments.js에 구현
  },
  {
    id: "tooSlow",
    name: "느려.",
    desc: "해당 포켓몬이 상대보다 빠를 경우, 두 포켓몬의 스피드 차이만큼 회피율이 올라갑니다.",
    cost: 1,
    // skillCheck.js에 구현
  },
  {
    id: "avoidantPerson",
    name: "회피형 인간",
    desc: "해당 포켓몬의 스피드가 100 증가합니다.\n상대 포켓몬보다 빠를 경우 70% 확률로 상대의 공격을 회피합니다.\n엘든링을 잘함.",
    cost: 3,
    // getStat.js, skillCheck.js에 구현
  },
  {
    id: "toothFairy",
    name: "이빨요정",
    desc: "한번의 공격으로 적의 HP를 70% 이상 깎으면 이빨을 1개 획득합니다.\n이빨 1개당 모든 능력치가 10% 상승합니다.",
    statusModalText: function (pokemon) {
      const stack = Number(pokemon?.toothFairyStack ?? this?.toothFairyStack ?? 0);
      return `${this.desc}\n(현재 이빨: ${stack}개 / 모든 능력치 +${stack * 10}%)`;
    },
    cost: 2,
    noFirst: true,
    onApply: function (pokemon, battle, options) {
      const stack = Number(options?.toothFairyStack ?? pokemon?.toothFairyStack ?? this.toothFairyStack ?? 0);
      if (pokemon) {
        pokemon.toothFairyStack = stack;
      }
      this.toothFairyStack = stack;
    },
    // damage.js, getStat.js에 구현
  },
  {
    id: "godsGrace",
    name: "신의 은총",
    desc: "상대 포켓몬을 쓰러뜨리면 모든 아군 포켓몬의 HP를 500 회복시킵니다.",
    cost: 2,
    noFirst: true,
    // onKnockout.js에 구현
  },
  {
    id: "jeabongchim",
    name: "제아봉침",
    desc: "해당 포켓몬의 공격과 특수공격, 스피드가 선택한 배율만큼 증가합니다.\n상대를 공격 시 증가한 능력치에 비례한 데미지를 입습니다.",
    screenText: function (target, prevPokeName, options) {
      const mult = Number(options?.jeabongchimMultiplier ?? this?.jeabongchimMultiplier ?? target?.jeabongchimMultiplier ?? 3);
      return `[증강 제아봉침] ${target?.name || "포켓몬"}의 공격, 특수공격, 스피드가 ${mult}배 증가했다!`;
    },
    logModalText: function (target, prevPokeName, options) {
      const mult = Number(options?.jeabongchimMultiplier ?? this?.jeabongchimMultiplier ?? target?.jeabongchimMultiplier ?? 3);
      return `${target?.name || "포켓몬"}의 공격, 특수공격, 스피드가 ${mult}배 증가했다!`;
    },
    statusModalText: function (pokemon, battle, options) {
      const mult = Number(options?.jeabongchimMultiplier ?? this?.jeabongchimMultiplier ?? pokemon?.jeabongchimMultiplier ?? 0);
      const pct = Number(options?.jeabongchimRecoilPct ?? this?.jeabongchimRecoilPct ?? pokemon?.jeabongchimRecoilPct ?? 0);
      if (mult > 0 && pct > 0) {
        return `공격과 특수공격, 스피드가 ${mult}배 증가합니다.\n상대를 공격 시 최대 HP의 ${pct}% 데미지를 입습니다.`;
      }
      return this.desc;
    },
    cost: 2,
    onApply: function (pokemon, battle, options) {
      const mult = Number(options?.jeabongchimMultiplier ?? this?.jeabongchimMultiplier ?? pokemon?.jeabongchimMultiplier ?? 3);
      const found = JEABONGCHIM_LEVELS.find((lv) => lv.multiplier === mult) || JEABONGCHIM_LEVELS[2];
      this.jeabongchimMultiplier = found.multiplier;
      this.jeabongchimRecoilPct = found.recoilPct;
      if (pokemon) {
        pokemon.jeabongchimMultiplier = found.multiplier;
        pokemon.jeabongchimRecoilPct = found.recoilPct;
      }
      if (options && typeof options === "object") {
        options.jeabongchimMultiplier = found.multiplier;
        options.jeabongchimRecoilPct = found.recoilPct;
      }
    },
    // getStat.js, SkillEffect.js에 구현
  },
  {
    id: "allOut",
    name: "총공세",
    desc: "해당 포켓몬의 방어와 특수방어가 1.5배 증가합니다.\n공격기를 사용하면 총공세 상태가 되어 방어와 특수방어가 70% 감소하고 적에게 입히는 데미지가 2배 증가합니다.",
    statusName: function (pokemon) {
      return pokemon?.tempStatus?.allOutActive ? `${this.name} (발동중)` : this.name;
    },
    cost: 3,
    isEligible: (pokemon) => !pokemon?.hasAugment?.("ksante") && !pokemon?.hasAugment?.("allOut"),
    // getStat.js, damageCalculate.js, skillUse.js에 구현
  },
  {
    id: "iAmYourShield",
    name: "내가 그대들의 방패라네!",
    desc: "매 라운드 시작 시 700의 보호막을 얻습니다.\n해당 보호막은 모든 아군이 공유합니다.",
    cost: 2,
    noFirst: true,
    isEligible: (pokemon, battle) => !(battle?.hasAugmentOnTeam?.(pokemon, "spiritVisage") || pokemon?.hasAugment?.("spiritVisage")),
    onApply: function (pokemon, battle) {
      if (!pokemon || !battle) return;
      const allies = battle.getTeam ? battle.getTeam(pokemon) : [pokemon];
      const targets = allies.filter((ally) => ally && !ally.faint);
      if (targets.length === 0) return;
      const rescueMult = pokemon.hasAugment?.("rescueHood") ? 2 : 1;
      const shieldAmount = 700 * rescueMult;
      const sharedShield = {
        id: "iAmYourShield",
        name: "내가 그대들의 방패라네!",
        amount: shieldAmount,
        maxAmount: shieldAmount,
        decayPerTurn: 0,
        damageScale: 1,
        accepts: "all",
      };
      targets.forEach((ally) => {
        if (!ally.shields) ally.shields = [];
        const existingIdx = ally.shields.findIndex((s) => s && s.id === "iAmYourShield");
        if (existingIdx !== -1) {
          ally.shields[existingIdx] = sharedShield;
        } else {
          ally.shields.push(sharedShield);
        }
      });
    },
    // PokemonGetDamage.js에 구현
  },
  {
    id: "godsProvidence",
    name: "신의 안배? 뭐, 그런 거야.",
    desc: "모든 기술의 위력이 3배 증가하고 우선도가 1 증가합니다.\n매 턴 임의의 기술 슬롯 2개에 못이 박히며, 해당 슬롯의 기술 사용 시 최대 HP의 70%의 데미지를 입습니다.",
    cost: 2,
    unlockCondition: "공격 기술 2개 이상 보유 시 등장",
    weight: (pokemon) => {
      const attackCount = pokemon?.getAttackSkills?.()?.length ?? 0;
      return Math.max(0, (attackCount - 1) * 50);
    },
    isEligible: (pokemon) => !pokemon?.hasAugment?.("godsProvidence"),
    statusModalText: function (pokemon) {
      const slots = pokemon?.godsProvidenceNailSlots;
      if (Array.isArray(slots) && slots.length > 0) {
        return `${this.desc}\n(현재 못 박힌 슬롯: ${slots.join(", ")}번)`;
      }
      return this.desc;
    },
    onApply: function (pokemon) {
      rollGodsProvidenceNailSlots(pokemon);
    },
    // damageCalculate.js, speedCheck.js, skillUse.js, turnEnd.js, SkillButton.js에 구현
  },
  {
    id: "godfrey",
    name: "첫 왕 고드프리",
    desc: "해당 포켓몬의 모든 능력치가 1.5배 증가합니다.\nHP가 절반 이하면 방어와 특수방어가 절반이 되고 공격과 특수공격, 스피드가 2배가 됩니다.",
    statusName: function (pokemon) {
      if (pokemon && pokemon.maxHp > 0 && pokemon.hp <= pokemon.maxHp / 2) {
        return "위대한 전사 호라 루";
      }
      return this.name;
    },
    cost: 3,
    isEligible: (pokemon) => !pokemon?.hasAugment?.("godfrey"),
    // getStat.js, augmentImageIcons.js에 구현
  },
  {
    id: "soConfused",
    name: "혼란하다 혼란해!",
    desc: "해당 포켓몬이 혼란 상태가 되고 절대 풀리지 않습니다.\n공격과 특공, 스피드가 5배 증가합니다.",
    screenText: function (target) {
      return `[증강 혼란하다 혼란해!] 혼란하다 혼란해!`;
    },
    cost: 2,
    isEligible: (pokemon) => !pokemon?.hasAugment?.("soConfused"),
    onApply: function (pokemon) {
      if (pokemon?.tempStatus) {
        pokemon.tempStatus.confuse = 999;
      }
    },
    // getStat.js, skillCheck.js, PokemonInstance.js, BagItem.js에 구현
  },
  {
    id: "seeIn3D",
    name: "난 3d로 본다",
    desc: "효과가 별로인 기술의 위력이 3배가 됩니다.\n효과가 매우 별로인 기술의 위력이 6배가 됩니다.",
    cost: 2,
    isEligible: (pokemon) => !pokemon?.hasAugment?.("seeIn3D"),
    // damageCalculate.js에 구현
  },
  {
    id: "bambooSpear",
    name: "너도 한 방 나도 한 방",
    desc: "상대에게 입히는 데미지와 받는 데미지가 10배가 됩니다.",
    cost: 3,
    weight: (pokemon) => (hasSomeItem(pokemon, "기합의띠") ? 1 : 100),
    isEligible: (pokemon) => !pokemon?.hasAugment?.("bambooSpear"),
    // damageCalculate.js에 구현
  },
  {
    id: "friendShield",
    name: "프렌드실드",
    desc: "해당 포켓몬을 향한 공격이 남은 HP가 가장 많은 다른 아군 포켓몬에게로 향합니다.",
    cost: 2,
    noFirst: true,
    unlockCondition: "생존한 다른 아군 포켓몬이 있을 때 등장",
    isEligible: (pokemon, battle, team) => {
      if (pokemon?.hasAugment?.("friendShield")) return false;
      const members = Array.isArray(team) && team.length > 0 ? team : [battle?.player, battle?.playerBench1, battle?.playerBench2].filter(Boolean);
      return members.some((p) => p && p !== pokemon && !p.faint && p.hp > 0);
    },
    // skillUse.js에 구현
  },
  {
    id: "particleBarrier",
    name: "입자 방벽",
    desc: "적으로부터 받는 공격의 데미지가 50% 감소합니다. 감소시킨 데미지만큼 해당 라운드 동안 공격과 특수공격이 증가합니다.",
    statusModalText: function (pokemon) {
      const bonus = Number(pokemon?.agument?.particleBarrierBonus || 0);
      return `${this.desc}\n(현재 누적 수치: +${bonus})`;
    },
    cost: 3,
    weight: getHalfStatWeight("hp"),
    isEligible: (pokemon) => !pokemon?.hasAugment?.("particleBarrier"),
    // damage.js, getStat.js에 구현
  },
  {
    id: "burstAndDie",
    name: "그곳이 터져 죽습니다.",
    desc: "적으로부터 받는 공격의 데미지가 70% 감소합니다. 급소에 적중할 경우 데미지가 7배로 증폭됩니다.",
    cost: 2,
    weight: getHalfStatWeight("hp"),
    isEligible: (pokemon) => !pokemon?.hasAugment?.("burstAndDie"),
    // damageCalculate.js에 구현
  },
  {
    id: "triceratopsPower",
    name: "트리케라톱스 파워",
    desc: "드래곤 또는 격투 타입 기술의 위력이 2배가 됩니다.",
    cost: 3,
    weight: (pokemon) => {
      const skills = pokemon?.getAttackSkills?.() || [];
      const matchingSkills = skills.filter((sk) => sk?.type === "드래곤" || sk?.type === "격투").length;
      let w = matchingSkills * 50;
      if (pokemon?.type1 === "드래곤" || pokemon?.type2 === "드래곤") w += 50;
      if (pokemon?.type1 === "격투" || pokemon?.type2 === "격투") w += 50;
      return w;
    },
    isEligible: (pokemon) => !pokemon?.hasAugment?.("triceratopsPower") && Boolean(pokemon?.getAttackSkills?.().some((sk) => sk?.type === "드래곤" || sk?.type === "격투")),
    // damageCalculate.js에 구현
  },
  {
    id: "blackFlameDragon",
    name: "야레야레, 왼팔의 흑.염.룡.이 풀려버린다구?",
    desc: "악, 불꽃, 드래곤 타입 기술의 위력이 2배 증가합니다.",
    cost: 3,
    weight: (pokemon) => {
      const targetTypes = ["악", "불꽃", "드래곤"];
      const skills = pokemon?.getAttackSkills?.() || [];
      const matchingSkills = skills.filter((sk) => targetTypes.includes(sk?.type)).length;
      let w = matchingSkills * 50;
      if (targetTypes.includes(pokemon?.type1)) w += 50;
      if (targetTypes.includes(pokemon?.type2)) w += 50;
      return w;
    },
    isEligible: (pokemon) => !pokemon?.hasAugment?.("blackFlameDragon") && Boolean(pokemon?.getAttackSkills?.().some((sk) => sk?.type === "악" || sk?.type === "불꽃" || sk?.type === "드래곤")),
    // damageCalculate.js에 구현
  },
  {
    id: "seoncheonJingi",
    name: "선천진기",
    desc: "해당 포켓몬의 모든 능력치가 2.5배가 되는 대신 상대를 공격한 매 턴 최대 HP가 10% 감소합니다. 더 이상 깎을 HP가 없으면 비활성화됩니다.",
    statusModalText: function (pokemon) {
      const seoncheonAug = Array.isArray(pokemon?.augments) ? pokemon.augments.find((a) => a && a.id === "seoncheonJingi") : null;
      const count = Number(seoncheonAug?.seoncheonJingiCount || 0);
      return `${this.desc}\n(현재 발동 횟수: ${count}회)`;
    },
    cost: 3,
    noCarryover: true,
    // hpCalculate.js, getStat.js, SkillEffect.js에 구현
  },
  {
    id: "chargeCharm",
    name: "충전참",
    desc: "해당 포켓몬이 교체로 들어가거나 기술을 사용할 때마다 에너지를 100 충전합니다.\n상대를 공격 시 모든 에너지를 소모하고 해당 수치만큼 공격 기술의 위력이 증가합니다.",
    statusModalText: function (pokemon) {
      const charmAug = Array.isArray(pokemon?.augments) ? pokemon.augments.find((a) => a && a.id === "chargeCharm") : null;
      const energy = Number(charmAug?.chargeEnergy || 0);
      return `${this.desc}\n(현재 에너지 충전량: ${energy})`;
    },
    cost: 2,
    isEligible: (pokemon) => Boolean(pokemon?.hasAttackSkill?.()) && !pokemon?.hasAugment?.("chargeCharm"),
  },
  {
    id: "punchingNobita",
    name: "때리는 형태의...",
    desc: "생존한 아군 포켓몬 하나 당 공격과 특수공격이 0.5배 상승합니다. 아군 포켓몬의 HP가 절반 이하일 경우 2배로 적용합니다.",
    statusModalText: function (pokemon, battle) {
      const team = battle?.getTeam?.(pokemon) || [];
      let bonusMult = 0;
      for (const ally of team) {
        if (!ally || ally === pokemon || ally.faint || ally.hp <= 0) continue;
        const isHalfOrLess = (ally.hp || 0) <= Math.floor((ally.maxHp || 1) / 2);
        bonusMult += isHalfOrLess ? 1 : 0.5;
      }
      const totalMult = 1 + bonusMult;
      return `${this.desc}\n(현재 배율: ${totalMult}배)`;
    },
    cost: 3,
    isEligible: (pokemon, battle, team) => {
      if (pokemon?.hasAugment?.("punchingNobita")) return false;
      const members = Array.isArray(team) && team.length > 0 ? team : battle?.getTeam?.(pokemon) || [];
      return members.some((p) => p && p !== pokemon && !p.faint && p.hp > 0);
    },
    // getStat.js에 구현
  },
  {
    id: "bestDefense",
    name: "최선의 방어는...",
    desc: "상대에게 입힌 데미지만큼 보호막을 얻습니다.\n적에게 공격을 받으면 남은 수치와 상관없이 보호막이 제거됩니다.",
    cost: 2,
    isEligible: (pokemon) => !pokemon?.hasAugment?.("bestDefense"),
    // damage.js, PokemonGetDamage.js, augmentRules.js에 구현
  },
  {
    id: "resonantGuard",
    name: "공격가드",
    statusName: function (pokemon) {
      const aug = Array.isArray(pokemon?.augments) ? pokemon.augments.find((a) => a && a.id === "resonantGuard") : null;
      const used = Boolean(aug?.resonantGuardUsed ?? pokemon?.agument?.resonantGuardUsed);
      return used ? `${this.name} (발동됨)` : this.name;
    },
    desc: "해당 포켓몬이 맨 처음 상대에게 데미지를 입힌 턴에, 해당 수치 만큼 아군 전원에게 보호막을 부여합니다.",
    cost: 2,
    isEligible: (pokemon) => Boolean(pokemon?.hasAttackSkill?.()) && !pokemon?.hasAugment?.("resonantGuard"),
    // SkillEffect.js, damage.js, augmentRules.js에 구현
  },
  {
    id: "skyscraper",
    name: "히어로의 무대",
    desc: (pokemon) => {
      const isPhys = pokemon ? isPhysicalPokemon(pokemon) : false;
      const isSpec = pokemon ? isSpecialPokemon(pokemon) : false;
      const statLabel = isSpec && !isPhys ? "특수공격" : isPhys && !isSpec ? "공격력" : (pokemon?.stat?.catk ?? 0) > (pokemon?.stat?.atk ?? 0) ? "특수공격" : "공격력";
      return `해당 몬스터의 ${statLabel}은, 자신의 ${statLabel}보다 높은 ${statLabel}을 가지는 몬스터에게 공격하는 데미지 계산시에만 1000 올린다.`;
    },
    cost: 2,
    unlockCondition: "물리형 또는 특수형 포켓몬에게만 등장",
    isEligible: (pokemon) => (isPhysicalPokemon(pokemon) || isSpecialPokemon(pokemon)) && !pokemon?.hasAugment?.("skyscraper"),
    // damageCalculate.js에 구현
  },
  {
    id: "graduationDuel",
    name: "그때와 똑같네요.",
    desc: "상대를 쓰러뜨렸을 경우 해당 포켓몬의 원래 공격력만큼 상대의 다른 포켓몬에게 데미지를 줍니다.",
    cost: 2,
    noFirst: true,
    unlockCondition: "히어로의 무대 보유 시 등장",
    isEligible: (pokemon) => Boolean(pokemon?.hasAugment?.("skyscraper")) && !pokemon?.hasAugment?.("graduationDuel"),
    // onKnockout.js에 구현
  },
  {
    id: "zanhwataedo",
    name: "잔화태도",
    desc: "해당 포켓몬이 필드에 있는 동안 모든 물타입 공격이 무효가 됩니다.\n불꽃타입 기술의 위력이 15배 증가하지만 사용 시 최대 HP의 70% 데미지를 입고 모든 포켓몬이 화상 상태가 됩니다.",
    cost: 3,
    weight: (pokemon) => 50 + (pokemon?.type1 === "불꽃" || pokemon?.type2 === "불꽃" ? 100 : 0),
    unlockCondition: "불꽃타입 공격기 보유 시 등장",
    isEligible: (pokemon) => Boolean(pokemon?.getAttackSkills?.().some((sk) => sk?.type === "불꽃")) && !pokemon?.hasAugment?.("zanhwataedo"),
    // skillFailCheck.js, typeEffectCalculate.js, damageCalculate.js, skillUse.js에 구현
  },
  {
    id: "fourChances",
    name: "4번의 기회",
    desc: "해당 포켓몬이 사용하는 모든 기술의 PP가 1이 됩니다.\n해당 기술의 위력이 4배로 증가합니다.",
    cost: 3,
    onApply: function (pokemon) {
      if (!pokemon?.skill) return;
      [1, 2, 3, 4].forEach((slot) => {
        const sk = pokemon.skill[slot];
        if (!sk) return;
        pokemon.skill[slot] = {
          ...sk,
          pp: 1,
          ...(sk.baseSkillSnapshot ? { baseSkillSnapshot: { ...sk.baseSkillSnapshot, pp: 1 } } : {}),
        };
        if (pokemon.pp && pokemon.pp[slot] !== undefined) {
          pokemon.pp[slot] = pokemon.pp[slot] > 0 ? 1 : 0;
        }
      });
    },
    // PokemonSkillAccess.js, damageCalculate.js에 구현
  },
  {
    id: "obsessiveAlpha",
    name: "집착광공",
    desc: "처음 마주친 포켓몬에게 입히는 데미지가 10배가 됩니다. 해당 포켓몬을 쓰러뜨리면 같이 기절합니다.",
    cost: 3,
    isEligible: (pokemon) => !pokemon?.hasAugment?.("butItRefused"),
    onApply: function (pokemon, battle) {
      if (!pokemon || !battle || pokemon.obsessiveTarget) return;
      const opponent = battle.player === pokemon ? battle.npc : battle.npc === pokemon ? battle.player : null;
      if (opponent && !opponent.faint && opponent.baseName) {
        pokemon.obsessiveTarget = opponent.baseName;
      }
    },
    statusModalText: function (pokemon) {
      const targetName = pokemon?.obsessiveTarget;
      if (targetName) {
        return `${this.desc}\n(현재 집착 대상: ${targetName})`;
      }
      return this.desc;
    },
    // switch.js, battleStart.js, damageCalculate.js, speedCheck.js, onKnockout.js에 구현
  },
  {
    id: "bringItOn",
    name: "다 쳐내줄게 얼마든지",
    desc: "해당 포켓몬의 모든 능력치가 0.1배 증가합니다.\n생존한 상대 포켓몬 하나 당 0.3배 추가로 증가합니다.",
    cost: 2,
    isEligible: (pokemon) => !pokemon?.hasAugment?.("bringItOn"),
    // getStat.js에 구현
  },
  {
    id: "driveLens",
    name: "드라이브렌즈",
    desc: "상대 팀의 포켓몬을 KO 시키면 중첩을 2개 얻습니다. 어시스트하면 중첩을 1개 얻습니다.\n누적된 중첩 당 특수공격이 15% 증가합니다.",
    statusModalText: function (pokemon) {
      const stack = Number(pokemon?.driveLensStack ?? this?.driveLensStack ?? 0);
      return `${this.desc}\n(현재 특수공격 +${stack * 15}%)`;
    },
    getDesc: (pokemon) => {
      const aug = pokemon?.augments?.find((a) => a.id === "driveLens");
      const stack = Number(pokemon?.driveLensStack ?? aug?.driveLensStack ?? 0);
      return `상대 팀의 포켓몬을 KO 시키면 중첩을 2개 얻습니다. 어시스트하면 중첩을 1개 얻습니다.\n누적된 중첩당 특수공격이 15% 증가합니다.\n(현재 특수공격 +${stack * 15}%)`;
    },
    cost: 2,
    noFirst: true,
    weight: (pokemon) => (isTankPokemon(pokemon) ? 30 : 100),
    unlockCondition: "특수형 포켓몬에게만 등장",
    isEligible: (pokemon) => isSpecialPokemon(pokemon) && !pokemon?.hasAugment?.("driveLens"),
    onApply: function (pokemon, battle, options) {
      const stack = Number(options?.driveLensStack ?? pokemon?.driveLensStack ?? this.driveLensStack ?? 0);
      if (pokemon) pokemon.driveLensStack = stack;
      this.driveLensStack = stack;
    },
  },
  {
    id: "accelList",
    name: "액샐리스트",
    desc: "상대 팀의 포켓몬을 KO 시키면 중첩을 2개 얻습니다. 어시스트하면 중첩을 1개 얻습니다.\n누적된 중첩 당 공격이 15% 증가합니다.",
    statusModalText: function (pokemon) {
      const stack = Number(pokemon?.accelListStack ?? this?.accelListStack ?? 0);
      return `${this.desc}\n(현재 공격 +${stack * 15}%)`;
    },
    getDesc: (pokemon) => {
      const aug = pokemon?.augments?.find((a) => a.id === "accelList");
      const stack = Number(pokemon?.accelListStack ?? aug?.accelListStack ?? 0);
      return `상대 팀의 포켓몬을 KO 시키면 중첩을 2개 얻습니다. 어시스트하면 중첩을 1개 얻습니다.\n중첩당 공격이 15% 증가합니다.\n(현재 공격 +${stack * 15}%)`;
    },
    cost: 2,
    noFirst: true,
    weight: (pokemon) => (isTankPokemon(pokemon) ? 30 : 100),
    unlockCondition: "물리형 포켓몬에게만 등장",
    isEligible: (pokemon) => isPhysicalPokemon(pokemon) && !pokemon?.hasAugment?.("accelList"),
    onApply: function (pokemon, battle, options) {
      const stack = Number(options?.accelListStack ?? pokemon?.accelListStack ?? this.accelListStack ?? 0);
      if (pokemon) pokemon.accelListStack = stack;
      this.accelListStack = stack;
    },
  },
  {
    id: "aeosCookie",
    name: "에오스비스킷",
    desc: "적을 쓰러뜨릴 때마다 최대 HP가 영구적으로 100 증가합니다. 최대 6번 증가합니다.",
    statusModalText: function (pokemon) {
      const stack = Math.min(6, Number(pokemon?.aeosCookieStack ?? this?.aeosCookieStack ?? 0));
      return `${this.desc}\n(현재 HP 증가량: ${stack * 100})`;
    },
    cost: 2,
    noFirst: true,
    isEligible: (pokemon) => !pokemon?.hasAugment?.("aeosCookie"),
    onApply: function (pokemon, battle, options) {
      const stack = Math.min(6, Number(options?.aeosCookieStack ?? pokemon?.aeosCookieStack ?? this.aeosCookieStack ?? 0));
      if (pokemon) {
        pokemon.aeosCookieStack = stack;
        if (options?.isCarryover && typeof pokemon.hp === "number" && pokemon.hp > 0) {
          pokemon.hp = pokemon.maxHp;
        }
      }
      this.aeosCookieStack = stack;
    },
  },
  {
    id: "attackWeight",
    name: "맹공덤벨",
    desc: "적을 쓰러뜨릴 때마다 공격이 영구적으로 50 증가합니다.",
    statusModalText: function (pokemon) {
      const stack = Number(pokemon?.attackWeightStack ?? this?.attackWeightStack ?? 0);
      return `${this.desc}\n(현재 공격 +${stack * 50})`;
    },
    getDesc: (pokemon) => {
      const aug = pokemon?.augments?.find((a) => a.id === "attackWeight");
      const stack = Number(pokemon?.attackWeightStack ?? aug?.attackWeightStack ?? 0);
      return `적을 쓰러뜨릴 때마다 공격이 영구적으로 50 증가합니다.\n(현재 공격 +${stack * 50})`;
    },
    cost: 2,
    noFirst: true,
    weight: (pokemon) => (isTankPokemon(pokemon) ? 30 : 100),
    unlockCondition: "물리형 포켓몬에게만 등장",
    isEligible: (pokemon) => isPhysicalPokemon(pokemon) && !pokemon?.hasAugment?.("attackWeight"),
    onApply: function (pokemon, battle, options) {
      const stack = Number(options?.attackWeightStack ?? pokemon?.attackWeightStack ?? this.attackWeightStack ?? 0);
      if (pokemon) pokemon.attackWeightStack = stack;
      this.attackWeightStack = stack;
    },
  },
  {
    id: "spAtkSpecs",
    name: "진격안경",
    desc: "적을 쓰러뜨릴 때마다 특수공격이 영구적으로 50 증가합니다.",
    statusModalText: function (pokemon) {
      const stack = Number(pokemon?.spAtkSpecsStack ?? this?.spAtkSpecsStack ?? 0);
      return `${this.desc}\n(현재 특수공격 +${stack * 50})`;
    },
    getDesc: (pokemon) => {
      const aug = pokemon?.augments?.find((a) => a.id === "spAtkSpecs");
      const stack = Number(pokemon?.spAtkSpecsStack ?? aug?.spAtkSpecsStack ?? 0);
      return `적을 쓰러뜨릴 때마다 특수공격이 영구적으로 50 증가합니다.\n(현재 특수공격 +${stack * 50})`;
    },
    cost: 2,
    noFirst: true,
    weight: (pokemon) => (isTankPokemon(pokemon) ? 30 : 100),
    unlockCondition: "특수형 포켓몬에게만 등장",
    isEligible: (pokemon) => isSpecialPokemon(pokemon) && !pokemon?.hasAugment?.("spAtkSpecs"),
    onApply: function (pokemon, battle, options) {
      const stack = Number(options?.spAtkSpecsStack ?? pokemon?.spAtkSpecsStack ?? this.spAtkSpecsStack ?? 0);
      if (pokemon) pokemon.spAtkSpecsStack = stack;
      this.spAtkSpecsStack = stack;
    },
  },
  {
    id: "tenacityBelt",
    name: "악착벨트",
    noFirst: true,
    desc: "상대의 공격을 맞을 때마다 방어와 특수방어가 영구적으로 10 증가합니다.",
    statusModalText: function (pokemon) {
      const stack = Number(pokemon?.tenacityBeltStack ?? this?.tenacityBeltStack ?? 0);
      return `${this.desc}\n(현재 증가량: ${stack * 10})`;
    },
    getDesc: (pokemon) => {
      const aug = pokemon?.augments?.find((a) => a.id === "tenacityBelt");
      const stack = Number(pokemon?.tenacityBeltStack ?? aug?.tenacityBeltStack ?? 0);
      return `상대의 공격을 맞을 때마다 방어와 특수방어가 영구적으로 10 증가합니다. (중첩은 다음 라운드로 유지)\n(현재 중첩: ${stack} / 방어·특수방어 +${stack * 10})`;
    },
    cost: 2,
    weight: (pokemon) => (isTankPokemon(pokemon) ? 150 : 60),
    isEligible: (pokemon) => !pokemon?.hasAugment?.("tenacityBelt"),
    onApply: function (pokemon, battle, options) {
      const stack = Number(options?.tenacityBeltStack ?? pokemon?.tenacityBeltStack ?? this.tenacityBeltStack ?? 0);
      if (pokemon) pokemon.tenacityBeltStack = stack;
      this.tenacityBeltStack = stack;
    },
  },
  {
    id: "healingCrown",
    name: "치유왕관",
    desc: "HP + 100\n적에게 입힌 공격 데미지의 70%만큼 HP를 회복합니다.",
    cost: 2,
    isEligible: (pokemon) => !pokemon?.hasAugment?.("healingCrown"),
    onApply: function (pokemon, battle, options) {
      if (!pokemon || typeof pokemon.hp !== "number" || pokemon.hp <= 0) return;
      if (options?.isCarryover) {
        pokemon.hp = pokemon.maxHp;
      } else if (!pokemon._healingCrownHpApplied) {
        pokemon._healingCrownHpApplied = true;
        pokemon.hp = Math.min(pokemon.maxHp, pokemon.hp + 100);
      }
    },
  },
  {
    id: "slickSpoon",
    name: "틈새포착스푼",
    desc: "상대방의 특수방어를 70% 무시한다.",
    cost: 2,
    weight: (pokemon) => (isTankPokemon(pokemon) ? 30 : 100),
    unlockCondition: "특수형 포켓몬에게만 등장",
    isEligible: (pokemon) => isSpecialPokemon(pokemon) && !pokemon?.hasAugment?.("slickSpoon"),
    // damageCalculate.js에 구현
  },
  {
    id: "rapidFireScarf",
    name: "연타스카프",
    desc: "기술 슬롯을 하나 강화합니다.\n해당 슬롯의 기술을 사용할 때마다 해당 슬롯 기술의 우선도가 0.1 증가합니다.",
    statusModalText: function (pokemon) {
      const slot = Number(pokemon?.rapidFireScarfSlot ?? this?.rapidFireScarfSlot ?? 0);
      const stack = Number(pokemon?.rapidFireScarfStack ?? this?.rapidFireScarfStack ?? 0);
      const bonus = Number((stack * 0.1).toFixed(1));
      return slot > 0 ? `${slot}번 기술 슬롯을 사용할 때마다 우선도가 0.1 증가합니다.\n(현재 우선도 +${bonus})` : this.desc;
    },
    getDesc: (pokemon) => {
      const aug = pokemon?.augments?.find((a) => a.id === "rapidFireScarf");
      const slot = Number(pokemon?.rapidFireScarfSlot ?? aug?.rapidFireScarfSlot ?? 0);
      const stack = Number(pokemon?.rapidFireScarfStack ?? aug?.rapidFireScarfStack ?? 0);
      const bonus = Number((stack * 0.1).toFixed(1));
      return slot > 0 ? `기술 슬롯을 하나 강화합니다.\n해당 슬롯의 기술을 사용할 때마다 해당 슬롯 기술의 우선도가 0.1 증가합니다.\n(${slot}번 슬롯 / 현재 우선도 +${bonus})` : "기술 슬롯을 하나 강화합니다.\n해당 슬롯의 기술을 사용할 때마다 해당 슬롯 기술의 우선도가 0.1 증가합니다.";
    },
    cost: 2,
    isEligible: (pokemon) => !pokemon?.hasAugment?.("rapidFireScarf"),
    onApply: function (pokemon, battle, options) {
      if (!pokemon?.skill) return;
      const validSlots = [1, 2, 3, 4].filter((slot) => pokemon.skill[slot]);
      if (validSlots.length === 0) return;

      const skillName = options?.rapidFireScarfSkillName || options?.chosenSkillName || options?.replacedSkillName;
      let targetSlot = Number(options?.rapidFireScarfSlot || options?.chosenSlot || options?.replaceSlot);
      if ((!targetSlot || !pokemon.skill[targetSlot]) && skillName) {
        targetSlot = validSlots.find((s) => pokemon.skill[s]?.name === skillName) || 0;
      }
      if (!targetSlot || !pokemon.skill[targetSlot]) {
        targetSlot = validSlots[Math.floor(Math.random() * validSlots.length)];
      }
      const targetSkill = pokemon.skill[targetSlot];
      if (!targetSkill) return;

      const stack = Number(options?.rapidFireScarfStack ?? pokemon?.rapidFireScarfStack ?? this.rapidFireScarfStack ?? 0);
      pokemon.rapidFireScarfSlot = targetSlot;
      pokemon.rapidFireScarfSkillName = targetSkill.name;
      pokemon.rapidFireScarfStack = stack;
      this.rapidFireScarfSlot = targetSlot;
      this.rapidFireScarfSkillName = targetSkill.name;
      this.rapidFireScarfStack = stack;
      if (options && typeof options === "object") {
        options.rapidFireScarfSlot = targetSlot;
        options.rapidFireScarfSkillName = targetSkill.name;
      }
    },
  },
  {
    id: "temmieArmor",
    name: "테미 갑빠옷!!!",
    desc: "방어와 특수방어가 200, 공격과 특수공격이 100 증가하고 매 턴 HP를 100 회복합니다.\n전투를 넘무 쉽께 만들어 줌",
    cost: 2,
    isEligible: (pokemon) => !pokemon?.hasAugment?.("temmieArmor"),
    // getStat.js, turnEnd.js에 구현
  },
  {
    id: "airmanGaTaosenai",
    name: "에어맨이 쓰러지지 않아",
    desc: "기절할 데미지를 받을 때 100% 확률로 HP 1로 버팁니다.\n발동할 때마다 확률이 절반으로 감소합니다.",
    cost: 2,
    isEligible: (pokemon) => !pokemon?.hasAugment?.("airmanGaTaosenai"),
    statusModalText: function (pokemon) {
      const chance = Number(pokemon?.airmanEndureChance ?? this?.airmanEndureChance ?? 100);
      return `${this.desc}\n(현재 확률: ${chance}%)`;
    },
    getDesc: (pokemon) => {
      const aug = pokemon?.augments?.find((a) => a.id === "airmanGaTaosenai");
      const chance = Number(pokemon?.airmanEndureChance ?? aug?.airmanEndureChance ?? 100);
      return `기절할 데미지를 받을 때 100% 확률로 HP 1로 버팁니다.\n발동할 때마다 확률이 절반으로 감소합니다.\n(현재 버티기 확률: ${chance}%)`;
    },
    onApply: function (pokemon) {
      if (pokemon) {
        pokemon.airmanEndureChance = 100;
      }
      this.airmanEndureChance = 100;
    },
  },
  {
    id: "jinanSangae",
    name: "진안상애",
    desc: "해당 포켓몬의 모든 능력치가 1.5배 상승합니다.\n해당 포켓몬은 엔트리에서 교체할 수 없습니다.",
    cost: 2,
    unlockCondition: "트레이드 모드 및 팀 내 미보유 시 등장",
    isEligible: (pokemon, battle) => {
      if (battle?.teamOption !== "트레이드") return false;
      return !battle.hasAugmentOnTeam?.(pokemon, "jinanSangae");
    },
  },
  createRandomTypeAffinityAugment({
    id: "veryStrong",
    name: "엄청 강하다",
    desc: "랜덤한 7개의 타입에 엄청 강해집니다.\n해당 타입 포켓몬에게 입는 데미지가 절반으로 감소하고 입히는 데미지가 2배가 됩니다.",
    statusPrefix: "다음 타입 포켓몬에게 입는 데미지가 절반으로 감소하고 입히는 데미지가 2배가 됩니다.",
    upgradedStatusPrefix: "다음 타입 포켓몬에게 입는 데미지가 1/3로 감소하고 입히는 데미지가 3배가 됩니다.",
    cost: 2,
    baseCount: 7,
  }),
  createRandomTypeAffinityAugment({
    id: "veryTough",
    name: "맷집이 좋다",
    desc: "랜덤한 7개의 타입에 맷집이 좋아집니다.\n해당 타입 포켓몬에게 받는 데미지가 1/4로 감소합니다.",
    statusPrefix: "다음 타입 포켓몬에게 받는 데미지가 1/4로 감소합니다.",
    upgradedStatusPrefix: "다음 타입 포켓몬에게 받는 데미지가 1/6로 감소합니다.",
    cost: 2,
    baseCount: 7,
  }),
  createRandomTypeAffinityAugment({
    id: "superDamage",
    name: "초 데미지",
    desc: "랜덤한 7개의 타입에 초 데미지를 입힙니다.\n해당 타입 포켓몬에게 입히는 데미지가 4배가 됩니다.",
    statusPrefix: "다음 타입 포켓몬에게 입히는 데미지가 4배가 됩니다.",
    upgradedStatusPrefix: "다음 타입 포켓몬에게 입히는 데미지가 6배가 됩니다.",
    cost: 2,
    baseCount: 7,
  }),
  createUpgradedRandomTypeAffinityAugment({
    id: "reallyStrong",
    baseId: "veryStrong",
    baseName: "엄청 강하다",
    name: "정말 강하다",
    desc: "엄청 강하다가 강화되어 해당 타입 포켓몬에게 입는 데미지가 1/3으로 감소하고 입히는 데미지가 3배가 됩니다.",
    screenPrefix: "정말 강해졌다!",
    upgradeCount: 0,
  }),
  createUpgradedRandomTypeAffinityAugment({
    id: "ultraTough",
    baseId: "veryTough",
    baseName: "맷집이 좋다",
    name: "초 맷집이 좋다",
    desc: "맷집이 좋다가 강화되어 해당 타입 포켓몬에게 받는 데미지가 1/6으로 감소합니다.",
    screenPrefix: "초 맷집이 좋아졌다!",
    upgradeCount: 0,
  }),
  createUpgradedRandomTypeAffinityAugment({
    id: "extremeDamage",
    baseId: "superDamage",
    baseName: "초 데미지",
    name: "극 데미지",
    desc: "초 데미지가 강화되어 해당 타입 포켓몬에게 입히는 데미지가 6배가 됩니다.",
    screenPrefix: "극 데미지를 입히게 되었다!",
    upgradeCount: 0,
  }),
  {
    id: "attackDown",
    name: "공격력 다운",
    desc: "공격 시 상대 포켓몬의 공격과 특수공격을 75% 감소시킵니다.",
    cost: 2,
    isEligible: (pokemon) => !pokemon?.hasAugment?.("attackDown"),
  },
  {
    id: "speedDown",
    name: "움직임을 느리게 한다",
    desc: "공격 시 상대 포켓몬의 스피드를 75% 감소시킵니다.",
    cost: 2,
    isEligible: (pokemon) => !pokemon?.hasAugment?.("speedDown"),
  },
  createRandomTypeAffinityAugment({
    id: "flinchStop",
    name: "움직임을 멈춘다",
    desc: "랜덤한 7개의 타입을 지정합니다.\n해당 타입의 포켓몬을 공격 시 95% 확률로 풀죽게 만듭니다.",
    statusPrefix: "다음 타입의 포켓몬을 공격 시 95% 확률로 풀죽게 만듭니다.",
    cost: 2,
    baseCount: 7,
  }),
  createRandomTypeAffinityAugment({
    id: "blowAway",
    name: "날려버린다",
    desc: "랜덤한 7개의 타입을 지정합니다.\n해당 타입의 포켓몬을 공격 시 70% 확률로 강제로 교체시킵니다.",
    statusPrefix: "다음 타입의 포켓몬을 공격 시 70% 확률로 강제로 교체시킵니다.",
    cost: 2,
    baseCount: 7,
  }),
  createRandomTypeAffinityAugment({
    id: "attackTargetLimit",
    name: "공격 타겟 한정",
    desc: "랜덤한 7개의 타입을 지정합니다.\n해당 타입 포켓몬에게 모든 능력치가 3배가 되는 대신 해당 타입이 아닌 포켓몬을 대상으로 하는 모든 기술이 실패합니다.",
    statusPrefix: "다음 타입 포켓몬에게 모든 능력치가 3배가 되는 대신 해당 타입이 아닌 포켓몬을 대상으로 하는 모든 기술이 실패합니다.",
    cost: 2,
    baseCount: 7,
  }),
  {
    id: "koMoneyUp",
    name: "격파시 머니 UP",
    desc: "해당 포켓몬이 상대 포켓몬을 쓰러뜨리면 소지금을 1000원 얻습니다.",
    cost: 2,
    noFirst: true,
    isEligible: (pokemon) => !pokemon?.hasAugment?.("koMoneyUp"),
  },
  {
    id: "barrierBreaker",
    name: "베리어 브레이커",
    desc: "공격 시 상대 포켓몬의 방어를 75% 감소시킵니다.",
    cost: 2,
    unlockCondition: "물리형 포켓몬에게만 등장",
    isEligible: (pokemon) => isPhysicalPokemon(pokemon) && !pokemon?.hasAugment?.("barrierBreaker"),
  },
  {
    id: "shieldBreaker",
    name: "실드 브레이커",
    desc: "공격 시 상대 포켓몬의 특수방어를 75% 감소시킵니다.",
    cost: 2,
    unlockCondition: "특수형 포켓몬에게만 등장",
    isEligible: (pokemon) => isSpecialPokemon(pokemon) && !pokemon?.hasAugment?.("shieldBreaker"),
  },
  {
    id: "allOutStrike",
    name: "혼신의 일격",
    desc: "상대 포켓몬을 공격 시 30% 확률로 데미지가 3배가 됩니다. 잃은 체력 2%당 발동 확률이 1% 증가합니다.",
    cost: 2,
    isEligible: (pokemon) => !pokemon?.hasAugment?.("allOutStrike"),
  },
  {
    id: "critical",
    name: "크리티컬",
    desc: "급소 적중 확률이 70%로 고정됩니다.",
    cost: 2,
    isEligible: (pokemon) => pokemon.hasAttackSkill() && !pokemon?.hasAugment?.("fatalStrike") && !pokemon?.hasAugment?.("critical"),
  },
  {
    id: "injungYeopo",
    name: "인중여포",
    desc: "모든 능력치가 1.5배 증가합니다.",
    cost: 3,
    isEligible: (pokemon) => !pokemon?.hasAugment?.("injungYeopo"),
    // getStat.js에 구현
  },
  {
    id: "excessiveDedication",
    name: "도를 넘는 전념",
    desc: "공격과 특수공격 중 낮은 쪽이 500 상승합니다.",
    selDesc: (pokemon, battle) => {
      if (!pokemon) return "공격과 특수공격 중 낮은 쪽이 500 상승합니다.";
      const atkVal = Math.floor(getAugmentedStat(pokemon, "atk", battle));
      const catkVal = Math.floor(getAugmentedStat(pokemon, "catk", battle));
      return `공격(${atkVal})과 특수공격(${catkVal})중 낮은쪽이 500 상승합니다.`;
    },
    logModalText: function (target, prevPokeName, options) {
      const targetStat = options?.targetStat || this?.targetStat || target?.excessiveDedicationStat || "catk";
      return targetStat === "atk" ? "공격이 500 증가했다." : "특수공격이 500 증가했다.";
    },
    statusModalText: function (pokemon, battle, options) {
      const targetStat = options?.targetStat || this?.targetStat || pokemon?.excessiveDedicationStat || "catk";
      return targetStat === "atk" ? "공격이 500 증가합니다." : "특수공격이 500 증가합니다.";
    },
    cost: 1,
    weight: (pokemon) => {
      let weight = 100;
      const skills = pokemon?.getSkills ? pokemon.getSkills() : Object.values(pokemon?.skill || {});
      skills.forEach((sk) => {
        if (!sk) return;
        if (sk?.feature?.once) {
          weight -= 20;
        } else if (isAdaptiveAtkSkill(sk, pokemon)) {
          weight -= 50;
        }
      });
      return Math.max(0, weight);
    },
    isEligible: (pokemon) => Boolean(pokemon && (isPhysicalPokemon(pokemon) || isSpecialPokemon(pokemon)) && !pokemon?.hasAugment?.("excessiveDedication") && !pokemon?.hasAugment?.("hhgghgg") && !pokemon?.hasAugment?.("specialSwordAndShield") && !pokemon?.hasAugment?.("swordAndShield")),
    onApply: function (pokemon, battle, options) {
      const atkVal = getAugmentedStat(pokemon, "atk", battle);
      const catkVal = getAugmentedStat(pokemon, "catk", battle);
      const targetStat = options?.targetStat || (atkVal <= catkVal ? "atk" : "catk");
      this.targetStat = targetStat;
      if (pokemon) {
        pokemon.excessiveDedicationStat = targetStat;
      }
      if (options && typeof options === "object") {
        options.targetStat = targetStat;
      }
    },
  },
  {
    id: "adaptToAllSkills",
    name: "모든 기술에 대한 적응",
    desc: "상대방에게 공격받은 기술을 전부 기억합니다.\n기억한 기술로 인해 받는 데미지가 90% 감소합니다.",
    statusModalText: function (pokemon) {
      const count = Array.isArray(pokemon?.adaptedSkillNames) ? pokemon.adaptedSkillNames.length : 0;
      return `${this.desc}\n(기억한 기술: ${count}개)`;
    },
    cost: 3,
    onApply: function (pokemon, battle, options) {
      if (!pokemon) return;
      const names = Array.isArray(options?.adaptedSkillNames) ? options.adaptedSkillNames : Array.isArray(pokemon.adaptedSkillNames) ? pokemon.adaptedSkillNames : [];
      const merged = Array.from(new Set(names.filter(Boolean)));
      pokemon.adaptedSkillNames = merged;
      const existingAug = pokemon.augments?.find((a) => a.id === "adaptToAllSkills");
      if (existingAug) {
        existingAug.adaptedSkillNames = [...merged];
      }
    },
    // onHit.js, damageCalculate.js, AugmentStatusModal.js에 구현
  },
  {
    id: "witheredFlowerRegret",
    name: "시들어버린 꽃의 마지막 미련",
    desc: function (pokemon) {
      const aug = pokemon?.augments?.find((a) => a.id === "witheredFlowerRegret");
      const activated = Boolean(pokemon?.witheredFlowerActivated ?? aug?.witheredFlowerActivated);
      const bonusPct = Number(pokemon?.witheredFlowerBonusPct ?? aug?.witheredFlowerBonusPct ?? 0);
      if (activated) {
        return `해당 포켓몬의 모든 능력치가 ${bonusPct}% 증가합니다.`;
      }
      return "다음 라운드 해당 포켓몬은 지닌 모든 증강을 잃습니다.\n잃은 증강 하나 당 모든 능력치가 90% 상승합니다.";
    },
    statusModalText: function (pokemon) {
      const aug = pokemon?.augments?.find((a) => a.id === "witheredFlowerRegret");
      const activated = Boolean(pokemon?.witheredFlowerActivated ?? aug?.witheredFlowerActivated);
      const bonusPct = Number(pokemon?.witheredFlowerBonusPct ?? aug?.witheredFlowerBonusPct ?? 0);
      if (activated) {
        return `해당 포켓몬의 모든 능력치가 ${bonusPct}% 증가합니다.`;
      }
      return "다음 라운드 해당 포켓몬은 지닌 모든 증강을 잃습니다.\n잃은 증강 하나 당 모든 능력치가 90% 상승합니다.";
    },
    cost: 2,
    weight: (pokemon) => (Array.isArray(pokemon?.augments) ? pokemon.augments.length : 0) * 20,
    onApply: function (pokemon, battle, options) {
      if (!pokemon) return;
      const activated = Boolean(options?.witheredFlowerActivated ?? pokemon.witheredFlowerActivated);
      const bonusPct = Number(options?.witheredFlowerBonusPct ?? pokemon.witheredFlowerBonusPct ?? 0);
      pokemon.witheredFlowerActivated = activated;
      pokemon.witheredFlowerBonusPct = bonusPct;
      const existingAug = pokemon.augments?.find((a) => a.id === "witheredFlowerRegret");
      if (existingAug) {
        existingAug.witheredFlowerActivated = activated;
        existingAug.witheredFlowerBonusPct = bonusPct;
      }
    },
    // getStat.js, AugmentCarryoverModal.js, battleStore.js에 구현
  },
  ...SWORD_ENHANCE_AUGMENTS,
  {
    id: "tempAugmentPreview",
    name: "임시 증강",
    desc: "아이콘 확인용 임시 증강입니다.",
    cost: 0,
    isRandom: false,
    weight: "-",
  },
];

export const rollGodsProvidenceNailSlots = (pokemon) => {
  if (!pokemon) return [];
  const availableSlots = [1, 2, 3, 4].filter((slot) => Boolean(pokemon?.skill?.[slot]));
  const pool = availableSlots.length >= 2 ? availableSlots : [1, 2, 3, 4];
  const targetCount = Math.min(pool.length, 2 + Number(pokemon?.agument?.punishmentStack || 0));
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  const picked = shuffled.slice(0, targetCount).sort((a, b) => a - b);
  pokemon.godsProvidenceNailSlots = picked;
  return picked;
};
