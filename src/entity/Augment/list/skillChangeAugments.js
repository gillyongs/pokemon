// 궈렌다!!! 등 시너지에 속한 기술 증강은 뱃지는 시너지로 나오지만 코드는 여기에 작성 (공통 함수가 여깄으므로)

import { josa } from "josa";
import { createMaxMoveAugments } from "../../Skill/DymaxMove";
import { createZMoveAugments } from "../../Skill/ZMove";
import { withGimmickEligibility } from "../augmentGimmick";
import { hasSkill, isSpecialPokemon } from "../augmentHelpers";
import { renamePokemonSkill, replacePokemonSkillSlot, createSkillChangeAugment, createOnceUpgradeAugment } from "../specialMechanics";

export const SKILL_CHANGE_AUGMENTS = [
  // 전용 ui 존재 ==============================================================================
  {
    id: "changeSkill",
    name: "기술 바꾸기",
    desc: "원하는 기술을 하나 선택하여 교체합니다.",
    screenText: function (target, prevPokeName, options) {
      const prevSkillName = options?.replacedSkillName || this?.replacedSkillName || "기존 기술";
      const newSkillName = options?.selectedSkillName || this?.selectedSkillName || "새 기술";
      const names = target?.names ? target.names("는") : "포켓몬은";
      return josa(`[증강] ${names} ${prevSkillName}#{을} ${newSkillName}#{와} 교체했다!`);
    },
    logModalText: function (target, prevPokeName, options) {
      const prevSkillName = options?.replacedSkillName || this?.replacedSkillName || "기존 기술";
      const newSkillName = options?.selectedSkillName || this?.selectedSkillName || "새 기술";
      const names = target?.names ? target.names("는") : "포켓몬은";
      return josa(`${names} ${prevSkillName}#{을} ${newSkillName}#{와} 교체했다!`);
    },
    statusModalText: function (pokemon, battle, options) {
      const prevSkillName = options?.replacedSkillName || this?.replacedSkillName;
      const newSkillName = options?.selectedSkillName || this?.selectedSkillName;
      if (prevSkillName && newSkillName) {
        return josa(`${prevSkillName}#{을} ${newSkillName}#{와} 교체했습니다.`);
      }
      return this.desc;
    },
    cost: 3,
    isEligible: (pokemon) => [1, 2, 3, 4].some((slot) => Boolean(pokemon?.skill?.[slot])),
    onApply: function (pokemon, battle, options) {
      if (!pokemon?.skill) return;
      const slot = Number(options?.replaceSlot) || 1;
      const prevSkill = pokemon.skill[slot];
      const prevSkillName = options?.replacedSkillName || prevSkill?.name || "기존 기술";
      const selectedSkillName = options?.selectedSkillName;
      if (!selectedSkillName) return;

      this.replacedSlot = slot;
      this.replacedSkillName = prevSkillName;
      this.selectedSkillName = selectedSkillName;
      replacePokemonSkillSlot(pokemon, slot, selectedSkillName);
    },
  },

  {
    id: "hiddenPower",
    name: "잠재파워",
    desc: "기술 중 하나를 원하는 타입의 잠재파워로 교체합니다.",
    selDesc: function () {
      return "기술 중 하나를 원하는 타입의 잠재파워로 교체합니다.";
    },
    screenText: function (target, prevPokeName, options) {
      const augOnPoke = target?.augments?.find((a) => a.id === "hiddenPower");
      const chosenType = options?.selectedType || this?.selectedType || augOnPoke?.selectedType || "노말";
      const prevSkillName = options?.replacedSkillName || this?.replacedSkillName || augOnPoke?.replacedSkillName || "기존 기술";
      const names = target?.names ? target.names("는") : "포켓몬은";
      return josa(`[증강] ${names} ${prevSkillName}#{을} ${chosenType}타입 잠재파워와 교체했다!`);
    },
    logModalText: function (target, prevPokeName, options) {
      const augOnPoke = target?.augments?.find((a) => a.id === "hiddenPower");
      const chosenType = options?.selectedType || this?.selectedType || augOnPoke?.selectedType || "노말";
      const prevSkillName = options?.replacedSkillName || this?.replacedSkillName || augOnPoke?.replacedSkillName || "기존 기술";
      const names = target?.names ? target.names("는") : "포켓몬은";
      return josa(`${names} ${prevSkillName}#{을} ${chosenType}타입 잠재파워와 교체했다!`);
    },
    statusModalText: function (pokemon, battle, options) {
      const augOnPoke = pokemon?.augments?.find((a) => a.id === "hiddenPower");
      const chosenType = options?.selectedType || this?.selectedType || augOnPoke?.selectedType || "노말";
      const prevSkillName = options?.replacedSkillName || this?.replacedSkillName || augOnPoke?.replacedSkillName;
      if (prevSkillName) {
        return josa(`${prevSkillName}#{을} ${chosenType}타입 잠재파워와 교체했습니다.`);
      }
      return this.desc;
    },
    cost: 0,
    weight: (pokemon) => (isSpecialPokemon(pokemon) ? 100 : 50),
    onApply: function (pokemon, battle, options) {
      if (!pokemon?.skill) return;
      const slot = Number(options?.replaceSlot) || 4;
      const chosenType = options?.selectedType || "노말";
      const prevSkill = pokemon.skill[slot];
      const prevSkillName = options?.replacedSkillName || prevSkill?.name || "기존 기술";

      this.replacedSlot = slot;
      this.selectedType = chosenType;
      this.replacedSkillName = prevSkillName;
      replacePokemonSkillSlot(pokemon, slot, "잠재파워", { type: chosenType });
    },
  },

  // =====================================================================
  // 기타 기술들
  createSkillChangeAugment({
    id: "sanctuary",
    name: "생츄어리",
    skillName: "생츄어리",
    desc: "기술 중 하나를 생츄어리와 교체합니다. 생츄어리는 적의 체력을 1로 만들지만 다음턴 움직일 수 없습니다.",
    cost: 0,
    isEligible: (pokemon) => !hasSkill(pokemon, "생츄어리"),
  }),

  createSkillChangeAugment({
    id: "timeWizard",
    name: "시간의 마술사",
    skillName: "타임룰렛",
    desc: "기술 중 하나를 타임룰렛과 교체합니다. 타임룰렛 사용 시 필드의 두 포켓몬 중 하나가 기절합니다.",
    cost: 5,
    isEligible: (pokemon) => !hasSkill(pokemon, "타임룰렛"),
  }),

  createOnceUpgradeAugment({
    id: "ryuuYoWagaTekiWoKurae",
    name: "류요 와가테키오 쿠라에!",
    skillName: "용의일격",
    type: "드래곤",
    category: "buf",
    cost: 7,
    skillDesc: "상대 필드에 용의 영혼을 소환하여 11턴 동안 66의 고정 데미지를 입힌다.",
    isEligible: () => true,
  }),

  // =================================================================================
  // 파이어펀치 시너지
  createSkillChangeAugment({
    id: "becomeFirePunch",
    name: '"파이어 펀치가 되어줘"',
    skillName: "파이어펀치",
    desc: "기술 중 하나를 파이어펀치와 교체합니다.\n불꽃타입 펀치 기술의 위력이 2배가 됩니다.",
    extraEffectDesc: "불꽃타입 펀치 기술의 위력이 2배 증가합니다.",
    saveReplacedSkillData: true,
    cost: 3,
  }),
  createSkillChangeAugment({
    id: "iWillBecomeFirePunch",
    name: '"내가 파이어펀치가 될게"',
    skillName: "파이어펀치",
    desc: "기술 중 하나를 파이어펀치와 교체합니다.\n화상 상태가 되며 절대 낫지 않습니다.\n근성을 보여 펀치 기술의 위력이 2배가 되고 불꽃타입 기술이 적에게 화상을 입힙니다.",
    extraEffectDesc: "화상을 입는 대신 펀치 기술의 위력이 2배, 불꽃타입 기술이 적에게 화상을 입힙니다.",
    saveReplacedSkillData: true,
    cost: 3,
    beforeReplace: function (pokemon) {
      if (!pokemon) return;
      if (!pokemon.ailment) pokemon.ailment = {};
      pokemon.ailment.burn = pokemon.ailment.burn || 1;
    },
  }),
  createSkillChangeAugment({
    id: "firePunchThreeTimes",
    name: '"파이어 펀치!" "파이어 펀치!"',
    skillName: "파이어펀치",
    desc: "기술 중 하나를 파이어펀치와 교체합니다.\n불꽃타입 펀치 기술이 연속으로 2번 공격하게 바뀝니다.",
    extraEffectDesc: "불꽃타입 펀치 기술이 적을 2번 연속 공격합니다.",
    saveReplacedSkillData: true,
    cost: 3,
  }),

  // ====================================================================================================
  // 단발 화력 기술
  createOnceUpgradeAugment({ id: "tigerSlash", skillName: "초절맹호살격난참", type: "격투", category: "atk", cost: 3 }),
  createOnceUpgradeAugment({ id: "dragonSnivel", skillName: "용의콧물", type: "드래곤", category: "catk", cost: 3 }),
  createOnceUpgradeAugment({ id: "heavenAndEarth", skillName: "천상천하유아독존", type: "비행", category: "catk", cost: 3 }),
  createOnceUpgradeAugment({ id: "unlimitedVoid", skillName: "무량공처", type: "에스퍼", category: "catk", cost: 3 }),
  createOnceUpgradeAugment({ id: "hinokamiKagura", skillName: "히노카미카구라", type: "불꽃", category: "atk", cost: 3 }),
  createOnceUpgradeAugment({ id: "thunderBagua", skillName: "뇌명팔괘", type: "드래곤", category: "atk", cost: 3 }),
  createOnceUpgradeAugment({ id: "worldCuttingSlash", skillName: "세계를가르는참격", type: "격투", category: "catk", cost: 3 }),
  createOnceUpgradeAugment({ id: "domainExpansion", skillName: "영역전개", type: "에스퍼", category: "atk", cost: 3 }),
  createOnceUpgradeAugment({ id: "honoikazuchi", name: "화뢰신", skillName: "화뢰신", type: "전기", category: "atk", cost: 3 }),
  createOnceUpgradeAugment({ id: "chaosThunderSword", skillName: "카오스번개검", type: "전기", category: "catk", cost: 3 }),
  createOnceUpgradeAugment({ id: "justiceRainsFromAbove", name: "하늘에서 정의가 빗발친다!", skillName: "포화", type: "불꽃", category: "catk", cost: 3 }),

  // 연속기
  createOnceUpgradeAugment({ id: "mancheonhwau", skillName: "만천화우", type: "독", category: "all", cost: 3, isEligible: () => true }),
  createOnceUpgradeAugment({ id: "gworenda", name: "궈렌다!!!!!", skillName: "궈렌다", type: "강철", category: "all", cost: 5, isEligible: () => true }),

  // 다이기술
  ...withGimmickEligibility(createMaxMoveAugments(renamePokemonSkill)),

  // z기술
  ...withGimmickEligibility(createZMoveAugments(renamePokemonSkill)),
];
