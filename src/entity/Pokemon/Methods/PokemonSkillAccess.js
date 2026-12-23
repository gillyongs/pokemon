import { isAttackSkill } from "../../Skill/Skill";
import skillList from "../../Skill/skillList";

const SKILL_SLOTS = [1, 2, 3, 4];
const DEDICATED_ENHANCE_ONLY_SKILLS = new Set(["혜성의창", "벽력일섬"]);

// 포켓몬 기술 슬롯(1~4, 5: 발버둥) 조회·탐색·교체 접근자 모음
export const PokemonSkillAccess = {
  // 1회성 고위력기 오버레이가 씌워진 기술 객체인지 판별
  isOnceOverlaySkill(skill) {
    return Boolean(skill?.feature?.once && skill?.baseSkillSnapshot);
  },

  // 1~4번 슬롯 현재 기술 배열 반환 (발버둥 제외)
  getSkills() {
    const skills = this.skill;
    if (!skills) return [];
    return SKILL_SLOTS.map((slot) => skills[slot]).filter((sk) => sk && sk.name !== "발버둥");
  },

  // 특정 슬롯(1~5) 현재 기술 조회
  getSkill(slot) {
    return this.skill?.[slot] ?? null;
  },

  // 특정 슬롯(1~4) 기저 기술 조회 (1회성 고위력기 오버레이 아래 깔린 원본/영구 기술)
  getBaseSkill(slot) {
    const sk = this.getSkill(slot);
    if (!sk) return null;
    return this.isOnceOverlaySkill(sk) ? sk.baseSkillSnapshot : sk;
  },

  // 1~4번 슬롯 기저 기술 배열 반환 (발버둥 제외)
  getBaseSkills() {
    if (!this.skill) return [];
    return SKILL_SLOTS.map((slot) => this.getBaseSkill(slot)).filter((sk) => sk && sk.name !== "발버둥");
  },

  // 특정 이름의 기술 보유 여부 (현재 슬롯 및 1회성 오버레이 아래 기저 기술 포함)
  hasSkill(skillName) {
    if (!skillName) return false;
    return SKILL_SLOTS.some((slot) => {
      const sk = this.getSkill(slot);
      if (!sk || sk.name === "발버둥") return false;
      if (sk.name === skillName) return true;
      return this.isOnceOverlaySkill(sk) && sk.baseSkillSnapshot.name === skillName;
    });
  },

  // 조건(기술명 문자열 또는 판별 함수)에 맞는 첫 번째 슬롯 번호(1~4) 반환, 없으면 null
  findSkillSlot(nameOrPredicate) {
    const skills = this.skill;
    if (!skills || !nameOrPredicate) return null;
    const pred = typeof nameOrPredicate === "function" ? nameOrPredicate : (sk) => sk?.name === nameOrPredicate;
    return SKILL_SLOTS.find((slot) => pred(skills[slot], slot)) ?? null;
  },

  // 기저 기술 기준 슬롯 탐색 (1~4)
  findBaseSkillSlot(nameOrPredicate) {
    if (!this.skill || !nameOrPredicate) return null;
    const pred = typeof nameOrPredicate === "function" ? nameOrPredicate : (sk) => sk?.name === nameOrPredicate;
    return SKILL_SLOTS.find((slot) => pred(this.getBaseSkill(slot), slot)) ?? null;
  },

  // 하늘을 속박하는 쇠사슬로 인해 봉인된 슬롯인지 판별
  isChainsOfHeavenSealedSlot(slot) {
    const chainsOfHeavenSlot = Number(this.chainsOfHeavenSlot || 0);
    return Boolean(this.hasAugment?.("chainsOfHeaven") && chainsOfHeavenSlot > 0 && Number(slot) !== chainsOfHeavenSlot);
  },

  // 영구 기술 교체 증강으로 덮어씌울 수 있는 슬롯인지 판별 (증강 획득 기술 및 쇠사슬 봉인 슬롯 보호)
  isReplaceableSlot(slot) {
    if (this.isChainsOfHeavenSealedSlot(slot)) return false;
    const base = this.getBaseSkill(slot);
    return Boolean(base && base.name !== "발버둥" && !base.fromAugment);
  },

  // 영구 기술 교체 증강으로 교체 가능한 기술이 1개 이상 있는지 판별
  hasReplaceableSkill(predicate = null) {
    return SKILL_SLOTS.some((slot) => {
      if (!this.isReplaceableSlot(slot)) return false;
      const base = this.getBaseSkill(slot);
      return typeof predicate === "function" ? predicate(base, slot) : true;
    });
  },

  // 1회성 고위력기를 적용할 수 있는 슬롯인지 판별 (이미 1회성 강화 중이거나 이미 사용 완료된 슬롯, 쇠사슬 봉인 슬롯, 전용 강화 대상 기술 제외)
  canApplyOnceSpecialAttack(slot, { allowDedicatedSkill = false } = {}) {
    if (this.isChainsOfHeavenSealedSlot(slot)) return false;
    const sk = this.getSkill(slot);
    if (!sk || sk.name === "발버둥" || sk.feature?.once || sk.onceSpecialAttackAugmentId || sk.onceSpecialAttackConsumed) {
      return false;
    }
    if (!allowDedicatedSkill && DEDICATED_ENHANCE_ONLY_SKILLS.has(sk.name)) {
      return false;
    }
    return true;
  },

  // 1회성 고위력기를 적용할 수 있는 슬롯이 1개 이상 있는지 판별
  hasOnceSpecialAttackSlot() {
    return SKILL_SLOTS.some((slot) => this.canApplyOnceSpecialAttack(slot));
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
    const hasFourChances = Boolean(this.hasAugment?.("fourChances"));
    const resolvedSkill = hasFourChances ? { ...newSkill, pp: 1 } : newSkill;
    this.skill[numSlot] = { ...resolvedSkill, skillNumber: numSlot };
    if (resetPp && this.pp && resolvedSkill.pp !== undefined) {
      this.pp[numSlot] = resolvedSkill.pp;
    } else if (hasFourChances && this.pp && this.pp[numSlot] > 1) {
      this.pp[numSlot] = 1;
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

  // 영구 기술 교체 증강 전용: fromAugment: true를 부여하며, 1회성 고위력기 오버레이가 있으면 baseSkillSnapshot만 교체
  replaceBaseSkill(slot, nextSkillOrName, { overrides = null, resetPp = true } = {}) {
    const numSlot = Number(slot);
    if (!this.skill || !SKILL_SLOTS.includes(numSlot) || !nextSkillOrName) return null;
    const resolvedBase = typeof nextSkillOrName === "string" ? skillList.search(nextSkillOrName) : nextSkillOrName;
    if (!resolvedBase) return null;

    const nextSkill = {
      ...resolvedBase,
      ...(overrides || {}),
      skillNumber: numSlot,
      fromAugment: true,
    };

    const current = this.getSkill(numSlot);
    if (current?.onceSpecialAttackConsumed) {
      nextSkill.onceSpecialAttackConsumed = true;
    }
    if (this.isOnceOverlaySkill(current)) {
      this.skill[numSlot] = {
        ...current,
        baseSkillSnapshot: nextSkill,
        prevPpSnapshot: nextSkill.pp,
      };
      return nextSkill;
    }

    if (!this.setSkill(numSlot, nextSkill, { resetPp })) return null;
    return this.skill[numSlot];
  },

  // 민첩한몸놀림, 선택과집중, 제로섬게임 등으로 강화된 기술(슬롯) 여부
  isEnhancedSkill(augId, slotField, skill, fallbackNameField = null) {
    if (!skill || !this.hasAugment(augId)) return false;
    const slot = Number(skill.skillNumber || 0) || this.findSkillSlot((sk) => sk === skill) || 0;
    const targetVal = this[slotField];
    if (Array.isArray(targetVal)) {
      return slot > 0 && targetVal.map(Number).includes(slot);
    }
    const targetSlot = Number(targetVal || 0);
    if (targetSlot > 0 && slot > 0) {
      return targetSlot === slot;
    }
    if (fallbackNameField && this[fallbackNameField]) {
      return this[fallbackNameField] === skill.name;
    }
    return false;
  },
};

export default PokemonSkillAccess;
