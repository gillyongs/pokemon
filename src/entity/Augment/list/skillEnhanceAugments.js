import { createSkillEnhanceAugment } from "../util/augmentUtils";

export const SKILL_ENHANCE_AUGMENTS = [
  // 파이어펀치 연계
  createSkillEnhanceAugment({
    id: "firePunchHeIsGod",
    name: '"파이어 펀치!" "파이어 펀치!"',
    enhanceSkillName: "파이어펀치",
    desc: "파이어펀치가 상대를 연속으로 2번 공격하게 바뀝니다.",
    cost: 3,
    unlockCondition: "파이어펀치 보유 시 등장",
    // skillUse.js(연속 공격)에 구현
  }),
];
