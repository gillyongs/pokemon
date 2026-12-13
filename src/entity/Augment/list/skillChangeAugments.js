// 궈렌다!!! 등 시너지에 속한 기술 증강은 뱃지는 시너지로 나오지만 코드는 여기에 작성 (공통 함수가 여깄으므로)

import { josa } from "josa";
import { createMaxMoveAugments } from "../../Skill/DymaxMove";
import { createZMoveAugments } from "../../Skill/ZMove";
import { isSpecialPokemon, createSkillChangeAugment } from "../util/augmentUtils";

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
    isEligible: (pokemon) => Boolean(pokemon?.hasReplaceableSkill?.()),
    onApply: function (pokemon, battle, options) {
      if (!pokemon?.skill) return;
      const slot = Number(options?.replaceSlot) || 1;
      const prevSkill = pokemon.getBaseSkill ? pokemon.getBaseSkill(slot) : pokemon.skill[slot];
      const prevSkillName = options?.replacedSkillName || prevSkill?.name || "기존 기술";
      const selectedSkillName = options?.selectedSkillName;
      if (!selectedSkillName) return;

      this.replacedSlot = slot;
      this.replacedSkillName = prevSkillName;
      this.selectedSkillName = selectedSkillName;
      pokemon.replaceBaseSkill(slot, selectedSkillName);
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
    isEligible: (pokemon) => Boolean(pokemon?.hasReplaceableSkill?.()),
    onApply: function (pokemon, battle, options) {
      if (!pokemon?.skill) return;
      const slot = Number(options?.replaceSlot) || 4;
      const chosenType = options?.selectedType || "노말";
      const prevSkill = pokemon.getBaseSkill ? pokemon.getBaseSkill(slot) : pokemon.skill[slot];
      const prevSkillName = options?.replacedSkillName || prevSkill?.name || "기존 기술";

      this.replacedSlot = slot;
      this.selectedType = chosenType;
      this.replacedSkillName = prevSkillName;
      pokemon.replaceBaseSkill(slot, "잠재파워", { overrides: { type: chosenType } });
    },
  },

  // =====================================================================
  // 기타 기술들
  createSkillChangeAugment({
    id: "sanctuary",
    name: "생츄어리",
    skillName: "생츄어리",
    desc: "기술 중 하나를 생츄어리와 교체합니다. 생츄어리는 적의 체력을 1로 만들지만 다음턴 움직일 수 없습니다.",
    cost: 1,
    isEligible: (pokemon) => !pokemon.hasSkill("생츄어리"),
  }),

  createSkillChangeAugment({
    id: "timeWizard",
    name: "시간의 마술사",
    skillName: "타임룰렛",
    desc: "기술 중 하나를 타임룰렛과 교체합니다. 타임룰렛 사용 시 필드의 두 포켓몬 중 하나가 기절합니다.",
    cost: 2,
    isEligible: (pokemon) => !pokemon.hasSkill("타임룰렛"),
  }),

  createSkillChangeAugment({
    id: "reverseCursedTechnique",
    name: "반전술식",
    skillName: "반전술식",
    desc: "기술 중 하나를 반전술식과 교체합니다.\n체력을 반전시켜 최대 HP에서 현재 HP를 뺀 수치가 됩니다. 현재 체력이 절반 이상이면 실패합니다.",
    cost: 1,
    isEligible: (pokemon) => !pokemon.hasSkill("반전술식"),
  }),

  createSkillChangeAugment({
    id: "breathingOfTheSun",
    name: "해의 호흡",
    skillName: "원무",
    desc: "기술 중 하나를 원무와 교체합니다.\n위력 100의 불꽃 타입 베기 기술이며, 공격과 특수공격 중 높은 쪽을 사용합니다. 기술을 사용할 때마다 위력이 10 증가합니다.",
    cost: 2,
    isEligible: (pokemon) => !pokemon.hasSkill("원무"),
  }),

  createSkillChangeAugment({
    id: "seismicShard",
    name: "지진의파편",
    skillName: "지진의파편",
    desc: "기술 중 하나를 지진의파편과 교체합니다.\n위력 100의 바위타입 기술로 3턴간 상대방을 30% 둔화시키고 그만큼 자신의 스피드가 증가합니다.",
    cost: 3,
    isEligible: (pokemon) => !pokemon.hasSkill("지진의파편"),
  }),

  // =================================================================================
  // 번개의 호흡 시너지
  createSkillChangeAugment({
    id: "thunderclapAndFlash",
    name: "벽력일섬",
    skillName: "벽력일섬",
    desc: "기술 중 하나를 벽력일섬과 교체합니다.\n위력 100의 전기 타입 베기 기술이며, 공격과 특수공격 중 높은 쪽을 사용합니다.",
    cost: 1,
    isEligible: (pokemon) => !pokemon.hasSkill("벽력일섬"),
  }),

  {
    id: "thunderclapAndFlashSixfold",
    name: "벽력일섬 「육연」",
    unlockCondition: "벽력일섬 보유 시 등장",
    desc: "벽력일섬이 강화되어 적을 6번 연속 공격합니다.\n한번 사용 후 원래 상태로 되돌아갑니다.",
    screenText: function (target) {
      const names = target?.names ? target.names("는") : "포켓몬은";
      return `[증강] ${names} 벽력일섬을 벽력일섬「육연」으로 강화했다!`;
    },
    logModalText: function (target) {
      const names = target?.names ? target.names("는") : "포켓몬은";
      return `${names} 벽력일섬을 벽력일섬「육연」으로 강화했다!`;
    },
    cost: 2,
    isEligible: (pokemon) => {
      const slot = pokemon?.findSkillSlot?.("벽력일섬");
      return Boolean(slot && pokemon?.canApplyOnceSpecialAttack?.(slot));
    },
    onApply: function (pokemon, battle, options) {
      if (!pokemon?.skill || options?.onceSpecialAttackUsed || this?.onceSpecialAttackUsed) return;
      const slot = Number(options?.replaceSlot || this?.replacedSlot) || pokemon.findSkillSlot?.("벽력일섬");
      if (!slot) return;
      const prevSkill = pokemon.skill[slot];
      if (!prevSkill || prevSkill.name !== "벽력일섬" || !pokemon.canApplyOnceSpecialAttack?.(slot)) return;
      const prevPp = pokemon.pp?.[slot];

      this.replacedSlot = slot;
      this.replacedSkillName = prevSkill.name;
      const augOnPoke = pokemon.augments?.find((a) => a && a.id === "thunderclapAndFlashSixfold");
      if (augOnPoke) {
        augOnPoke.replacedSlot = slot;
        augOnPoke.replacedSkillName = prevSkill.name;
      }

      pokemon.replaceSkill(slot, "벽력일섬「육연」", {
        onceSpecialAttackAugmentId: "thunderclapAndFlashSixfold",
        baseSkillSnapshot: { ...prevSkill },
        prevPpSnapshot: typeof prevPp === "number" ? prevPp : prevSkill.pp,
      });
    },
  },

  // =================================================================================
  // 천마 군림보 시너지
  createSkillChangeAugment({
    id: "cheonmaPunch",
    name: "천마 펀치",
    skillName: "천마펀치",
    desc: "기술 중 하나를 천마펀치와 교체합니다.\n위력 100의 악 타입 공격기이며, 공격과 특수공격 중 높은 쪽을 사용합니다.",
    cost: 1,
    isEligible: (pokemon) => !pokemon.hasSkill("천마펀치"),
  }),

  // =================================================================================
  // 파이어펀치 시너지
  createSkillChangeAugment({
    id: "becomeFirePunch",
    name: '"파이어 펀치가 되어줘"',
    skillName: "파이어펀치",
    desc: "기술 중 하나를 파이어펀치와 교체합니다.\n불꽃타입 펀치 기술의 위력이 2배가 됩니다.",
    extraEffectDesc: "불꽃타입 펀치 기술의 위력이 2배 증가합니다.",
    cost: 3,
  }),
  createSkillChangeAugment({
    id: "iWillBecomeFirePunch",
    name: '"내가 파이어펀치가 될게"',
    skillName: "파이어펀치",
    desc: "기술 중 하나를 파이어펀치와 교체합니다.\n화상 상태가 되며 절대 낫지 않습니다.\n근성을 보여 펀치 기술의 위력이 2배가 되고 불꽃타입 기술이 적에게 화상을 입힙니다.",
    extraEffectDesc: "화상을 입는 대신 펀치 기술의 위력이 2배, 불꽃타입 기술이 적에게 화상을 입힙니다.",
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
    cost: 3,
  }),

  // 다이기술
  ...createMaxMoveAugments(),

  // z기술
  ...createZMoveAugments(),
];
