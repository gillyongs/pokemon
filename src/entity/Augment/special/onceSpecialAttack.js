/**
 * [1회용 강화 기술 증강 모듈]
 * - 기술 슬롯 중 하나를 강력한 1회용 기술로 교체하고, 1회 사용 후 원래 기술/PP로 자동 복구(service/skillUse.js)
 * - ONCE_SPECIAL_ATTACK_SKILL_MAP은 ONCE_SPECIAL_ATTACK_AUGMENTS에서 자동 파생
 */
import { josa } from "josa";
import { isPhysicalPokemon, isSpecialPokemon } from "../util/augmentUtils";

// 1회용 강화 기술 증강 공통 생성기
const createOnceSpecialAttackAugment = ({ id, name, skillName, type, category = "atk", cost = 3, skillDesc = null, desc = null, isEligible: customIsEligible = null }) => {
  const categoryKor = category === "all" ? "공격기" : category === "natk" || category === "buf" ? "변화기" : category === "atk" ? "물리기" : "특수기";
  const skillDescSuffix = skillDesc ? `\n${skillDesc}` : "";
  return {
    id,
    name: name || skillName,
    replaceSkillName: skillName,
    statusName: function (pokemon) {
      const augOnPoke = pokemon?.augments?.find((a) => a && a.id === id);
      const used = Boolean(this?.onceSpecialAttackUsed || this?.tigerSlashUsed || augOnPoke?.onceSpecialAttackUsed || augOnPoke?.tigerSlashUsed);
      return `${this.name} (${used ? "사용됨" : "사용 가능"})`;
    },
    desc: desc || `해당 포켓몬의 기술 중 하나를 강력한 ${type}타입 ${categoryKor}와 교체합니다.\n한번 사용 후 원래 기술로 되돌아갑니다.${skillDescSuffix}`,
    screenText: function (target, prevPokeName, options) {
      const prevSkillName = options?.replacedSkillName || this?.replacedSkillName || "기존 기술";
      const names = target?.names ? target.names("는") : "포켓몬은";
      return josa(`[증강] ${names} ${prevSkillName}#{을} ${skillName}#{으로} 강화했다!`);
    },
    logModalText: function (target, prevPokeName, options) {
      const prevSkillName = options?.replacedSkillName || this?.replacedSkillName || "기존 기술";
      const names = target?.names ? target.names("는") : "포켓몬은";
      return josa(`${names} ${prevSkillName}#{을} ${skillName}#{으로} 강화했다!`);
    },
    statusModalText: function (pokemon, battle, options) {
      const augOnPoke = pokemon?.augments?.find((a) => a && a.id === id);
      const prevSkillName = options?.replacedSkillName || this?.replacedSkillName || augOnPoke?.replacedSkillName;
      if (prevSkillName) {
        return josa(`${prevSkillName}#{을} ${skillName}#{으로} 강화했습니다.\n한번 사용 후 원래 기술로 되돌아갑니다.${skillDescSuffix}`);
      }
      return this.desc;
    },
    cost,
    weight: (pokemon) => {
      if (pokemon?.type1 === type || pokemon?.type2 === type) return 120;
      return 80;
    },
    isEligible: (pokemon) => {
      const matchesCategory = typeof customIsEligible === "function" ? customIsEligible(pokemon) : category === "all" ? true : category === "atk" ? isPhysicalPokemon(pokemon) : isSpecialPokemon(pokemon);
      return matchesCategory && !pokemon.hasSkill(skillName) && pokemon.getSkills().length > 0;
    },
    onApply: function (pokemon, battle, options) {
      if (!pokemon?.skill || options?.onceSpecialAttackUsed || options?.tigerSlashUsed || this?.onceSpecialAttackUsed || this?.tigerSlashUsed) return;
      const slot = Number(options?.replaceSlot || options?.chosenSlot || this?.replacedSlot) || 4;
      const prevSkill = pokemon.skill[slot];
      if (!prevSkill) return;
      const prevSkillName = options?.replacedSkillName || prevSkill?.name || "기존 기술";
      const prevPp = pokemon.pp?.[slot];

      this.replacedSlot = slot;
      this.replacedSkillName = prevSkillName;
      const augOnPoke = pokemon.augments?.find((a) => a && a.id === id);
      if (augOnPoke) {
        augOnPoke.replacedSlot = slot;
        augOnPoke.replacedSkillName = prevSkillName;
      }

      pokemon.replaceSkill(slot, skillName, {
        onceSpecialAttackAugmentId: id,
        baseSkillSnapshot: { ...prevSkill },
        prevPpSnapshot: typeof prevPp === "number" ? prevPp : prevSkill.pp,
      });
    },
  };
};

export const ONCE_SPECIAL_ATTACK_AUGMENTS = [
  // 단발 화력 기술
  createOnceSpecialAttackAugment({ id: "tigerSlash", skillName: "초절맹호살격난참", type: "격투", category: "atk", cost: 3 }),
  createOnceSpecialAttackAugment({ id: "dragonSnivel", skillName: "용의콧물", type: "드래곤", category: "catk", cost: 3 }),
  createOnceSpecialAttackAugment({ id: "unlimitedVoid", skillName: "무량공처", type: "에스퍼", category: "catk", cost: 3 }),
  createOnceSpecialAttackAugment({ id: "hinokamiKagura", skillName: "히노카미카구라", type: "불꽃", category: "atk", cost: 3 }),
  createOnceSpecialAttackAugment({ id: "thunderBagua", skillName: "뇌명팔괘", type: "드래곤", category: "atk", cost: 3 }),
  createOnceSpecialAttackAugment({ id: "worldCuttingSlash", skillName: "세계를가르는참격", type: "격투", category: "catk", cost: 3 }),
  createOnceSpecialAttackAugment({ id: "domainExpansion", skillName: "영역전개", type: "에스퍼", category: "atk", cost: 3 }),
  createOnceSpecialAttackAugment({ id: "idleTransfiguration", skillName: "무위전변", type: "고스트", category: "atk", cost: 3 }),
  createOnceSpecialAttackAugment({ id: "honoikazuchi", name: "화뢰신", skillName: "화뢰신", type: "전기", category: "atk", cost: 3 }),
  createOnceSpecialAttackAugment({ id: "chaosThunderSword", skillName: "카오스번개검", type: "전기", category: "catk", cost: 3 }),
  createOnceSpecialAttackAugment({ id: "justiceRainsFromAbove", name: "하늘에서 정의가 빗발친다!", skillName: "포화", type: "불꽃", category: "catk", cost: 3 }),

  // 단발 화력 기술 (시너지 소속)
  createOnceSpecialAttackAugment({
    id: "heavenAndEarth",
    name: "천상천하 유아독존",
    skillName: "천상천하유아독존",
    type: "얼음",
    category: "all",
    cost: 3,
    isEligible: () => true,
  }),

  // 연속기 (시너지 소속)
  createOnceSpecialAttackAugment({ id: "mancheonhwau", skillName: "만천화우", type: "독", category: "all", cost: 3, isEligible: () => true }),
  createOnceSpecialAttackAugment({ id: "gworenda", name: "궈렌다!!!!!", skillName: "궈렌다", type: "강철", category: "all", cost: 5, isEligible: () => true }),

  // 변화기 (시너지 소속)
  createOnceSpecialAttackAugment({
    id: "ryuuYoWagaTekiWoKurae",
    name: "류요 와가테키오 쿠라에!",
    skillName: "용의일격",
    type: "드래곤",
    category: "buf",
    cost: 7,
    skillDesc: "상대 필드에 용의 영혼을 소환하여 11턴 동안 66의 고정 데미지를 입힙니다.",
    isEligible: () => true,
  }),
];

// 1회용 강화 기술 증강 ID -> 기술명 매핑 (ONCE_SPECIAL_ATTACK_AUGMENTS에서 자동 파생)
export const ONCE_SPECIAL_ATTACK_SKILL_MAP = Object.fromEntries(ONCE_SPECIAL_ATTACK_AUGMENTS.map((aug) => [aug.id, aug.replaceSkillName]));

export const isOnceSpecialAttackAugment = (augId) => Boolean(augId && ONCE_SPECIAL_ATTACK_SKILL_MAP[augId]);
export const getOnceSpecialAttackSkillName = (augId) => ONCE_SPECIAL_ATTACK_SKILL_MAP[augId] || null;
