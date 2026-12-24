import { josa } from "josa";
import { isTeraAble, applyTerastal } from "../../Skill/Terastal";
import { allSkills } from "../../Skill/skillList";
import { getAugmentedStat } from "../../../calc/getStat";
import { hasMegaCapability } from "../../Item";

// 포켓몬 이름 확인
export const hasPokemonName = (pokemon, keyword) => Boolean(pokemon && keyword && pokemon.name.includes(keyword));

// 포켓몬 보유 여부 확인
// 교체 증강에서 이미 해당 포켓몬이 존재할 경우 제외하는 용도
export const hasPokemonOnTeam = (team, dexNo) => {
  if (!Array.isArray(team) || !dexNo) return false;
  return team.some((p) => p && p.dexNo === dexNo);
};

// 반드시 해당 특성이여야 하는 경우 (리베로, 변환자재, 불요의검, 불굴의방패)
export const hasCurrentAndOriginalAbil = (pokemon, abilName) => {
  if (!pokemon || !abilName) return false;
  return pokemon.abil.name === abilName && pokemon.originalAbil.name === abilName;
};

// 현재, 원래, 메진 특성 중 하나라도 해당되는 경우
// 어둠의자식들(쾌청관련특성), 함꼐 폭사하자 (내용물분출)
export const hasSomeAbil = (pokemon, abilName) => {
  if (pokemon?.abil?.name === abilName) return true;
  if (pokemon?.originalAbil?.name === abilName) return true;
  if (pokemon?.megaData?.abil === abilName) return true;
  return false;
};

// 현재 필드에 나와 있는 플레이어 포켓몬(battle.player)인지 확인
// 배틀, 아이템, 상점 증강에 일괄 적용
export const isBattlePlayerActive = (pokemon, battle) => {
  if (!battle?.player || !pokemon) return false;
  if (battle.player.faint || battle.player.hp <= 0) return false;
  return isSamePokemonRef(pokemon, battle.player);
};

// 함꼐 폭사하자 - 기합의띠 확인
export const hasSomeItem = (pokemon, itemName) => pokemon.item === itemName || pokemon.originalItem === itemName;

// 포켓몬 역할군 =================================================================

// 탱 관련 증강 가중치 조정에 주로 사용
export const isTankPokemon = (pokemon) => {
  const TANK_ROLES = ["막이", "물리막이", "특수막이"];
  return TANK_ROLES.includes(pokemon.role);
};

// 특정 스탯의 절반을 가중치로 반환 (HP는 maxHp, 그 외 스탯은 증강 반영 수치 기준)
export const getHalfStatWeight = (statKey) => (pokemon, battle) => {
  if (!pokemon) return 0;
  const statVal = statKey === "hp" ? (pokemon.maxHp ?? 0) : getAugmentedStat(pokemon, statKey, battle);
  return Math.max(0, Math.floor((Number(statVal) || 0) / 2));
};

// 두 스탯 차이의 절반을 가중치로 반환
export const getHalfStatDiffWeight = (statKey1, statKey2) => (pokemon, battle) => {
  if (!pokemon) return 0;
  const val1 = statKey1 === "hp" ? (pokemon.maxHp ?? 0) : getAugmentedStat(pokemon, statKey1, battle);
  const val2 = statKey2 === "hp" ? (pokemon.maxHp ?? 0) : getAugmentedStat(pokemon, statKey2, battle);
  return Math.max(0, Math.floor(Math.abs((Number(val1) || 0) - (Number(val2) || 0)) / 2));
};

// 특성 변경 증강 등장 가능 여부 (메가진화/원시회귀 가능 포켓몬 제외)
export const isAbilityChangeEligible = (pokemon) => Boolean(pokemon) && !hasMegaCapability(pokemon);

// 공겨기 판단 제외 기술들
const EXCLUDED_STAT_TYPE_SKILLS = ["지구던지기", "속임수", "바디프레스"];

// 특수 포켓몬 여부 -> 특수기가 있고 특수 노력치 준 경우
// 한카z 메진전에 cs252 줘도 물리가 더 높아서 메자이 안 떴었어 가중치로 판단하게 수정함
export const isSpecialPokemon = (pokemon) => {
  const stat = pokemon.stat;
  const atkEv = Number(pokemon?.o?.evs?.atk ?? 0);
  const catkEv = Number(pokemon?.o?.evs?.catk ?? 0);
  if (atkEv >= 150 && catkEv < 150) return false;
  if (catkEv < 150 && stat.catk < stat.atk) return false;
  return pokemon.getSkills().some((sk) => sk?.stype === "catk" && !EXCLUDED_STAT_TYPE_SKILLS.includes(sk?.name));
};

// 물리 포켓몬 여부
export const isPhysicalPokemon = (pokemon) => {
  const stat = pokemon.stat;
  const atkEv = Number(pokemon?.o?.evs?.atk ?? 0);
  const catkEv = Number(pokemon?.o?.evs?.catk ?? 0);
  if (catkEv >= 150 && atkEv < 150) return false;
  if (atkEv < 150 && stat.atk < stat.catk) return false;
  return pokemon.getSkills().some((sk) => {
    // 테라버스트는 물리기 판단
    const stype = sk?.name === "테라버스트" && stat.atk > stat.catk ? "atk" : sk?.stype;
    return stype === "atk" && !EXCLUDED_STAT_TYPE_SKILLS.includes(sk?.name);
  });
};

// ==========================================================
// 상태이상 부여 가능 여부

// 화상 : 할머니의 고추기름, 초고열 글라디우스
export const canInflictBurn = (pokemon) => {
  if (pokemon.abil?.name === "불꽃몸") return true;
  const burnAugments = ["superheatedGladius", "salamandra", "flamingKatana", "sunfireCape", "sunfireAegis", "aThousandBlazingSuns", "dragonSunHalo"];
  if (burnAugments.some((augment) => pokemon.hasAugment?.(augment))) {
    return true;
  }
  return pokemon.getSkills().some((sk) => Array.isArray(sk.skillEffectList) && sk.skillEffectList.some((eff) => eff.name === "화상" || eff.name === "트라이어택"));
};

// 독 : 무형지독, 만천화우, 고독
export const canInflictPoison = (pokemon) => {
  if (["독수", "포자"].includes(pokemon.abil?.name)) return true;
  const poisonAugments = ["muhyeongjidok", "mancheonhwau", "godok"];
  if (poisonAugments.some((augment) => pokemon.hasAugment?.(augment))) {
    return true;
  }
  return pokemon.getSkills().some((sk) => sk.name === "독압정" || (Array.isArray(sk.skillEffectList) && sk.skillEffectList.some((eff) => eff.name === "독" || eff.name === "맹독")));
};

// ===========================================================================================
// 기술 교체 증강 공통 생성 함수
// skillChangeAugments, pokemonAugments, special/smashDown에서 공용 사용
export const createSkillChangeAugment = ({ id, name, skillName, desc, cost = 0, weight = null, defaultSlot = 4, extraEffectDesc = null, isEligible = null, beforeReplace = null, afterReplace = null, statusModalText = null, ...rest }) => {
  const replaceSuffix = extraEffectDesc ? `\n${extraEffectDesc}` : "";
  const resolvedWeight =
    weight !== null && weight !== undefined
      ? weight
      : (pokemon) => {
          const skill = allSkills.find((s) => s && s.name === skillName);
          if (!skill || !skill.type || skill.stype === "buf" || skill.stype === "natk") return 30;
          if (pokemon?.type1 === skill.type || pokemon?.type2 === skill.type) return 80;
          return 10;
        };
  return {
    id,
    name,
    desc,
    replaceSkillName: skillName,
    screenText: function (target, prevPokeName, options) {
      const prevSkillName = options?.replacedSkillName || this?.replacedSkillName || "기존 기술";
      const names = target?.names ? target.names("는") : "포켓몬은";
      return josa(`[증강] ${names} ${prevSkillName}#{을} ${skillName}#{와} 교체했다!`);
    },
    logModalText: function (target, prevPokeName, options) {
      const prevSkillName = options?.replacedSkillName || this?.replacedSkillName || "기존 기술";
      const names = target?.names ? target.names("는") : "포켓몬은";
      if (extraEffectDesc) {
        return josa(`${prevSkillName}#{을} ${skillName}#{와} 교체했습니다.${replaceSuffix}`);
      }
      return josa(`${names} ${prevSkillName}#{을} ${skillName}#{와} 교체했다!`);
    },
    statusModalText:
      statusModalText ||
      function (pokemon, battle, options) {
        const prevSkillName = options?.replacedSkillName || this?.replacedSkillName;
        if (prevSkillName) {
          return josa(`${prevSkillName}#{을} ${skillName}#{와} 교체했습니다.${replaceSuffix}`);
        }
        return this.desc;
      },
    cost,
    weight: resolvedWeight,
    isEligible: (pokemon, battle, team) => {
      if (!pokemon?.hasReplaceableSkill?.()) return false;
      return typeof isEligible === "function" ? isEligible(pokemon, battle, team) : true;
    },
    onApply: function (pokemon, battle, options) {
      if (typeof beforeReplace === "function") {
        beforeReplace.call(this, pokemon, battle, options);
      }
      if (!pokemon?.skill) return;
      const slot = Number(options?.replaceSlot || options?.chosenSlot || this?.replacedSlot) || defaultSlot;
      const prevSkill = pokemon.getBaseSkill ? pokemon.getBaseSkill(slot) : pokemon.skill[slot];
      const prevSkillName = options?.replacedSkillName || prevSkill?.name || "기존 기술";

      this.replacedSlot = slot;
      this.replacedSkillName = prevSkillName;

      pokemon.replaceBaseSkill(slot, skillName);

      if (typeof afterReplace === "function") {
        afterReplace.call(this, pokemon, battle, options, slot, prevSkillName);
      }
    },
    ...rest,
  };
};

// ===========================================================================================
// 기술 강화 증강 공통 생성 함수
export const createSkillEnhanceAugment = ({ id, name, enhanceSkillName, desc, cost = 3, weight = 100, isEligible = null, ...rest }) => ({
  id,
  name,
  enhanceSkillName,
  desc,
  cost,
  weight,
  isEligible: (pokemon, battle, team, options) => {
    if (!enhanceSkillName || !pokemon?.hasSkill?.(enhanceSkillName)) return false;
    return typeof isEligible === "function" ? isEligible(pokemon, battle, team, options) : true;
  },
  ...rest,
});

// ===========================================================================================
// 단일 고정 타입 테라스탈 증강 공통 생성기 (내가 하늘에 서겠다., 천마 강림 등)
export const createFixedTerastalAugment = ({ id, name, teraType, cost = 1, desc = null, unlockCondition = "테라스탈이 가능한 포켓몬에게만 등장", isEligible: customIsEligible = null, ...rest }) => ({
  id,
  name,
  fixedTeraType: teraType,
  desc: desc || `${teraType}타입으로 테라스탈합니다.`,
  weight: (pokemon) => {
    let w = 10;
    const skills = pokemon?.getSkills?.() || [];
    if (skills.some((sk) => sk?.type === teraType)) {
      w += 30;
    }
    if (pokemon?.type1 === teraType || pokemon?.type2 === teraType) {
      w += 60;
    }
    return w;
  },
  screenText: function (target) {
    const names = target?.names ? target.names("는") : "포켓몬은";
    return `[증강] ${names} ${teraType}타입으로 테라스탈했다!`;
  },
  logModalText: function (target) {
    const names = target?.names ? target.names("는") : "포켓몬은";
    return `${names} ${teraType}타입으로 테라스탈했다!`;
  },
  cost,
  unlockCondition,
  isEligible: (pokemon, battle, team) => isTeraAble(pokemon, battle) && (typeof customIsEligible !== "function" || customIsEligible(pokemon, battle, team)),
  onApply: function (pokemon, battle) {
    applyTerastal(pokemon, teraType, battle);
    if (battle) {
      if (!battle.roundGimmickAugments) {
        battle.roundGimmickAugments = { terastal: false, dynamax: false };
      }
      battle.roundGimmickAugments.terastal = true;
    }
  },
  ...rest,
});

// =============================================================

// 팀 순회하면서 기믹 사용 확인같은거 하는데 씀

export const resolveTeamMembers = (pokemon, battle, team) => {
  if (Array.isArray(team) && team.length > 0) return team.filter(Boolean);
  if (battle?.getTeam) return battle.getTeam(pokemon);
  return pokemon ? [pokemon] : [];
};

/**
 * 프렌드실드 증강 보유 시 공격을 대신 맞을 생존 벤치 아군(남은 HP 최대)을 반환한다.
 */
export const resolveFriendShieldTarget = (battle, defSide, { ignoreTurnGuard = false } = {}) => {
  if (!battle || !defSide) return null;
  const originalDef = battle[defSide];
  if (!originalDef || originalDef.faint || !originalDef.hasAugment?.("friendShield")) return null;
  if (!ignoreTurnGuard && (originalDef.turn?.protect || originalDef.turn?.maxGuard)) return null;

  const benchKeys = defSide === "player" ? ["playerBench1", "playerBench2"] : ["npcBench1", "npcBench2"];
  let bestBenchKey = null;
  let bestTarget = null;
  for (const key of benchKeys) {
    const ally = battle[key];
    if (!ally || ally.faint || ally.hp <= 0 || ally === originalDef) continue;
    if (!bestTarget || (ally.hp || 0) > (bestTarget.hp || 0)) {
      bestBenchKey = key;
      bestTarget = ally;
    }
  }

  return bestBenchKey && bestTarget ? { defSide, benchKey: bestBenchKey, originalDef, targetBench: bestTarget } : null;
};

export const isSamePokemonRef = (a, b) => {
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.id && b.id && a.id === b.id) return true;
  if (a.originalIndex !== undefined && b.originalIndex !== undefined && a.originalIndex === b.originalIndex) return true;
  return false;
};
