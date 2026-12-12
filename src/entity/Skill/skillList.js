import { atkSkills } from "./skillList/atk.js";
import { catkSkills } from "./skillList/catk.js";
import { natkSkills } from "./skillList/natk.js";
import { bufSkills } from "./skillList/buf.js";

export const allSkills = [...atkSkills, ...catkSkills, ...natkSkills, ...bufSkills];

const SYSTEM_EXCLUDED_SKILL_NAMES = new Set(["발버둥", "임시스킬"]);

// 전체 기술 검색용 목록 반환 (시스템 기술·강화판(+)·증강 전용/1회용/기믹 기술 제외)
export const getAllSkillSearch = () =>
  allSkills.filter(
    (skill) =>
      skill &&
      skill.name &&
      !SYSTEM_EXCLUDED_SKILL_NAMES.has(skill.name) &&
      !skill.name.endsWith("+") &&
      !skill.feature?.onlyAugment && //증강으로만 획득 가능
      !skill.feature?.once && // 단발성 강화 기술
      !skill.feature?.isMaxMove && // 다이기술
      !skill.feature?.isZMove // z기술
  );

// 싱글턴 객체
class SkillList {
  constructor() {
    this.items = allSkills;
  }
  search(name) {
    const item = this.items.find((item) => item.name === name) || this.items.find((item) => item.name === "임시스킬");
    if (item.name.endsWith("+")) {
      return { ...item, name: item.name.slice(0, -1) };
    }
    return item;
  }
}

const skillList = new SkillList();
export default skillList;
