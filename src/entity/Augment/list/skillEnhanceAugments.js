import { createSkillEnhanceAugment } from "../util/augmentUtils";

export const SKILL_ENHANCE_AUGMENTS = [
  // 파이어펀치 연계
  createSkillEnhanceAugment({
    id: "firePunchHeIsGod",
    name: '"파이어 펀치!" "파이어 펀치!"',
    enhanceSkillName: "파이어펀치",
    desc: "파이어펀치가 상대를 연속으로 2번 공격하게 바뀝니다. 추가로 우선도가 1 증가합니다.",
    cost: 3,
    // skillUse.js(연속 공격), speedCheck.js(priCalculate 우선도 +1)에 구현
  }),
];
