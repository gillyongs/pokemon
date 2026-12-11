import { isAttackSkill } from "../../Skill/Skill";
import skillList from "../../Skill/skillList";

const SKILL_SLOTS = [1, 2, 3, 4];

// 포켓몬 기술 슬롯(1~4, 5: 발버둥) 조회·탐색·교체 접근자 모음
export const PokemonSkillAccess = {
  // 1~4번 슬롯 기술 배열 반환 (발버둥 제외)
  getSkills() {
    const skills = this.skill;
    if (!skills) return [];
    return SKILL_SLOTS.map((slot) => skills[slot]).filter((sk) => sk && sk.name !== "발버둥");
  },

  // 특정 슬롯(1~5) 기술 조회
  getSkill(slot) {
    return this.skill?.[slot] ?? null;
  },

  // 특정 이름의 기술 보유 여부 (1~4번 슬롯)
  hasSkill(skillName) {
    if (!skillName) return false;
    return this.getSkills().some((sk) => sk.name === skillName);
  },

  // 조건(기술명 문자열 또는 판별 함수)에 맞는 첫 번째 슬롯 번호(1~4) 반환, 없으면 null
  findSkillSlot(nameOrPredicate) {
    const skills = this.skill;
    if (!skills || !nameOrPredicate) return null;
    const pred = typeof nameOrPredicate === "function" ? nameOrPredicate : (sk) => sk?.name === nameOrPredicate;
    return SKILL_SLOTS.find((slot) => pred(skills[slot], slot)) ?? null;
  },

  // 공격기(물리/특수) 목록 반환
  getAttackSkills() {
    return this.getSkills().filter(isAttackSkill);
  },

  // 공격기 보유 여부
  hasAttackSkill() {
    return this.getSkills().some(isAttackSkill);
  },

  // 특정 슬롯(1~4) 기술 교체 (skillNumber 자동 동기화, 필요 시 PP도 함께 갱신)
  setSkill(slot, newSkill, { resetPp = false } = {}) {
    const numSlot = Number(slot);
    if (!this.skill || !SKILL_SLOTS.includes(numSlot) || !newSkill) return false;
    this.skill[numSlot] = { ...newSkill, skillNumber: numSlot };
    if (resetPp && this.pp && newSkill.pp !== undefined) {
      this.pp[numSlot] = newSkill.pp;
    }
    return true;
  },

  // 기술명으로 skillList에서 검색해 특정 슬롯(1~4) 기술 교체 및 PP 초기화
  replaceSkill(slot, newSkillName, overrides = null) {
    if (!this.skill || !newSkillName) return null;
    const baseSkill = skillList.search(newSkillName);
    if (!baseSkill) return null;
    const nextSkill = {
      ...baseSkill,
      ...(overrides || {}),
      skillNumber: Number(slot),
    };
    if (!this.setSkill(slot, nextSkill, { resetPp: true })) return null;
    return this.skill[Number(slot)];
  },

  // 민첩한몸놀림, 선택과집중 등으로 강화된 기술 여부
  isEnhancedSkill(augId, field, skill) {
    return Boolean(skill?.name && this.hasAugment(augId) && this[field] === skill.name);
  },
};

export default PokemonSkillAccess;
