// 궈렌다!!! 등 시너지에 속한 기술 증강은 뱃지는 시너지로 나오지만 코드는 여기에 작성 (공통 함수가 여깄으므로)

import { josa } from "josa";
import { hasEligibleSkillForAnyMaxMove, isEligibleBaseSkillForAnyMaxMove, getMaxMoveConfigByType, buildMaxMoveFromSkill } from "../../Skill/DymaxMove";
import { hasEligibleSkillForAnyZMove, isEligibleBaseSkillForAnyZMove, getZMoveConfigByType, buildZMoveFromSkill } from "../../Skill/ZMove";
import { createSkillChangeAugment, getHalfStatWeight, isSpecialPokemon } from "../util/augmentUtils";

const createSkillEnhanceOnceAugment = ({ id, name, baseSkillName, upgradedSkillName, desc, cost = 2, unlockCondition }) => ({
  id,
  name,
  desc,
  unlockCondition: unlockCondition || `${baseSkillName} 증강 보유 시 등장`,
  screenText: function (target) {
    const names = target?.names ? target.names("는") : "포켓몬은";
    return josa(`[증강] ${names} ${baseSkillName}#{을} ${upgradedSkillName}#{으로} 강화했다!`);
  },
  logModalText: function (target) {
    const names = target?.names ? target.names("는") : "포켓몬은";
    return josa(`${names} ${baseSkillName}#{을} ${upgradedSkillName}#{으로} 강화했다!`);
  },
  cost,
  isEligible: (pokemon) => {
    const slot = pokemon?.findSkillSlot?.(baseSkillName);
    return Boolean(slot && pokemon?.canApplyOnceSpecialAttack?.(slot, { allowDedicatedSkill: true }));
  },
  onApply: function (pokemon, battle, options) {
    if (!pokemon?.skill || options?.onceSpecialAttackUsed || this?.onceSpecialAttackUsed) return;
    const slot = Number(options?.replaceSlot || this?.replacedSlot) || pokemon.findSkillSlot?.(baseSkillName);
    if (!slot) return;
    const prevSkill = pokemon.skill[slot];
    if (!prevSkill || prevSkill.name !== baseSkillName || !pokemon.canApplyOnceSpecialAttack?.(slot, { allowDedicatedSkill: true })) return;
    const prevPp = pokemon.pp?.[slot];

    this.replacedSlot = slot;
    this.replacedSkillName = prevSkill.name;
    const augOnPoke = pokemon.augments?.find((a) => a && a.id === id);
    if (augOnPoke) {
      augOnPoke.replacedSlot = slot;
      augOnPoke.replacedSkillName = prevSkill.name;
    }

    pokemon.replaceSkill(slot, upgradedSkillName, {
      onceSpecialAttackAugmentId: id,
      baseSkillSnapshot: { ...prevSkill },
      prevPpSnapshot: typeof prevPp === "number" ? prevPp : prevSkill.pp,
    });
  },
});

export const NAIL_PUNCH_OPTIONS = [
  { hits: 1, pp: 12 },
  { hits: 2, pp: 6 },
  { hits: 3, pp: 4 },
  { hits: 4, pp: 3 },
  { hits: 6, pp: 2 },
  { hits: 12, pp: 1 },
];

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
    desc: "기술 중 하나를 원하는 타입의 잠재파워와 교체합니다.\n위력 140의 공격기로 공격과 특수공격 중 높은 쪽을 사용합니다.",
    selDesc: function () {
      return "기술 중 하나를 원하는 타입의 잠재파워와 교체합니다.\n위력 140의 공격기로 공격과 특수공격 중 높은 쪽을 사용합니다.";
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
    weight: 100,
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
      pokemon.replaceBaseSkill(slot, "잠재파워", {
        overrides: {
          type: chosenType,
          power: 140,
          text: "원하는 타입의 공격기. 공격과 특수공격 중 높은 쪽을 사용한다.",
          originText: "원하는 타입의 공격기. 공격과 특수공격 중 높은 쪽을 사용한다.",
          feature: { adaptiveAtk: true },
        },
      });
    },
  },

  // =====================================================================
  // 기타 기술들
  createSkillChangeAugment({
    id: "sanctuary",
    name: "생츄어리",
    skillName: "생츄어리",
    desc: "기술 중 하나를 생츄어리와 교체합니다. 생츄어리는 적의 HP를 1로 만들지만 다음턴 움직일 수 없습니다.",
    cost: 1,
    isEligible: (pokemon) => !pokemon.hasSkill("생츄어리"),
  }),

  createSkillChangeAugment({
    id: "timeWizard",
    name: "시간의 마술사",
    skillName: "타임룰렛",
    desc: "기술 중 하나를 타임룰렛과 교체합니다. 타임룰렛 사용 시 필드의 두 포켓몬 중 하나가 기절합니다. (우선도 +10)",
    cost: 2,
    isEligible: (pokemon) => !pokemon.hasSkill("타임룰렛"),
  }),

  createSkillChangeAugment({
    id: "sunBreathingThirteenthForm",
    name: "해의 호흡 제 13형",
    skillName: "원무",
    desc: "해당 포켓몬의 기술 중 하나를 위력 100의 불꽃타입 공격기와 교체합니다.\n해당 기술을 연속하여 사용할 때마다 위력이 30 증가합니다. 다른 기술을 사용하면 초기화됩니다.",
    cost: 2,
    isEligible: (pokemon) => !pokemon.hasSkill("원무"),
  }),

  createSkillChangeAugment({
    id: "kamehameha",
    name: "카메하메파",
    skillName: "에네르기파",
    desc: "해당 포켓몬의 기술 중 하나를 에네르기파와 교체합니다.\n위력 300, 우선도 1의 노말타입 공격기로 다음 턴 움직일 수 없습니다. 해당 기술로 적을 쓰러뜨리면 반동을 받지 않습니다.",
    cost: 2,
    unlockCondition: "파괴광선을 지니고 있지 않을 때 등장",
    isEligible: (pokemon) => !pokemon.hasSkill("에네르기파") && !pokemon.hasSkill("파괴광선"),
  }),

  createSkillChangeAugment({
    id: "rudePureLove",
    name: "무례하긴, 순애야.",
    skillName: "순애포",
    desc: "해당 포켓몬의 기술 중 하나를 순애포와 교체합니다.\n해당 포켓몬과 라운드를 승리할 때마다 위력이 50 증가합니다.",
    cost: 2,
    unlockCondition: "진안상애 증강을 지니고 있을 때 등장",
    isEligible: (pokemon) => Boolean(pokemon?.hasAugment?.("jinanSangae")) && !pokemon.hasSkill("순애포"),
    statusModalText: function (pokemon, battle, options) {
      const prevSkillName = options?.replacedSkillName || this?.replacedSkillName;
      const winCount = Number(pokemon?.rudePureLoveWinCount ?? this?.rudePureLoveWinCount ?? 0);
      const powerText = ` (현재 승리 ${winCount}회, 위력 ${50 + winCount * 50})`;
      if (prevSkillName) {
        return josa(`${prevSkillName}#{을} 순애포와 교체했습니다.\n라운드를 승리할 때마다 위력이 50 증가합니다.\n${powerText}`);
      }
      return `${this.desc}${powerText}`;
    },
    afterReplace: function (pokemon, battle, options) {
      if (!pokemon) return;
      if (options?.rudePureLoveWinCount !== undefined) {
        pokemon.rudePureLoveWinCount = Math.max(Number(pokemon.rudePureLoveWinCount || 0), Number(options.rudePureLoveWinCount || 0));
      } else if (pokemon.rudePureLoveWinCount === undefined) {
        pokemon.rudePureLoveWinCount = 0;
      }
    },
  }),

  createSkillChangeAugment({
    id: "seismicShard",
    name: "지진의파편",
    skillName: "지진의파편",
    desc: "기술 중 하나를 지진의파편과 교체합니다.\n위력 100의 바위타입 기술로 3턴간 상대방을 30% 둔화시키고 그만큼 자신의 스피드가 증가합니다.",
    cost: 3,
    unlockCondition: "지진의파편 미보유 및 교체 가능한 기술 보유 시 등장",
    isEligible: (pokemon) => !pokemon.hasSkill("지진의파편"),
  }),
  createSkillChangeAugment({
    id: "darkMatter",
    name: "암흑 물질",
    skillName: "암흑물질",
    desc: "기술 중 하나를 위력 150의 악타입 특수기와 교체합니다.\n극악무도 중첩이 10 이상이면 우선도가 1 증가합니다.",
    cost: 3,
    unlockCondition: "극악무도 증강 보유 시 등장",
    isEligible: (pokemon) => isSpecialPokemon(pokemon) && Boolean(pokemon?.hasAugment?.("phenomenalEvil")) && !pokemon.hasSkill("암흑물질"),
  }),
  createSkillChangeAugment({
    id: "infectedCleaver",
    name: "오염된 대형 식칼",
    skillName: "오염된대형식칼",
    desc: "해당 포켓몬의 기술 중 하나를 오염된대형식칼과 교체합니다.\n상대 최대 HP의 35%만큼 추가 데미지를 입힙니다.",
    cost: 3,
    weight: getHalfStatWeight("hp"),
    unlockCondition: "오염된대형식칼 미보유 및 교체 가능한 기술 보유 시 등장",
    isEligible: (pokemon) => !pokemon.hasSkill("오염된대형식칼"),
  }),

  // =================================================================================
  // 벽력일섬 연계
  createSkillChangeAugment({
    id: "thunderclapAndFlash",
    name: "벽력일섬",
    skillName: "벽력일섬",
    desc: "해당 포켓몬의 기술 중 하나를 위력 100의 전기타입 공격기와 교체합니다. (우선도 +1)\n공격과 특수공격 중 높은 쪽을 사용합니다.",
    cost: 1,
    unlockCondition: "벽력일섬 미보유 및 교체 가능한 기술 보유 시 등장",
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
      return Boolean(slot && pokemon?.canApplyOnceSpecialAttack?.(slot, { allowDedicatedSkill: true }));
    },
    onApply: function (pokemon, battle, options) {
      if (!pokemon?.skill || options?.onceSpecialAttackUsed || this?.onceSpecialAttackUsed) return;
      const slot = Number(options?.replaceSlot || this?.replacedSlot) || pokemon.findSkillSlot?.("벽력일섬");
      if (!slot) return;
      const prevSkill = pokemon.skill[slot];
      if (!prevSkill || prevSkill.name !== "벽력일섬" || !pokemon.canApplyOnceSpecialAttack?.(slot, { allowDedicatedSkill: true })) return;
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
    desc: "기술 중 하나를 천마펀치와 교체합니다.\n위력 150의 악타입 공격기이며, 공격과 특수공격 중 높은 쪽을 사용합니다.",
    cost: 1,
    unlockCondition: "천마펀치 미보유 및 교체 가능한 기술 보유 시 등장",
    isEligible: (pokemon) => !pokemon.hasSkill("천마펀치"),
  }),

  // =================================================================================
  // 파이어펀치 연계
  createSkillChangeAugment({
    id: "becomeFirePunch",
    name: '"파이어 펀치가 되어줘"',
    skillName: "파이어펀치",
    desc: "해당 포켓몬의 기술 중 하나를 위력 150의 불꽃타입 펀치기술과 교체합니다.",
    cost: 3,
    unlockCondition: "파이어펀치 미보유 및 교체 가능한 기술 보유 시 등장",
    isEligible: (pokemon) => !pokemon.hasSkill("파이어펀치"),
  }),

  createSkillChangeAugment({
    id: "concussionPunch",
    name: "뇌진탕 펀치",
    skillName: "뇌진탕펀치",
    desc: "기술 중 하나를 뇌진탕 펀치와 교체합니다.\n위력 70의 얼음타입 기술로 상대를 공격하여 뇌진탕 상태로 만들고 다른 포켓몬과 교체합니다. 뇌진탕 상태가 된 적은 모든 능력치가 30% 감소합니다.",
    cost: 2,
    weight: (pokemon) => {
      let w = 40;
      if (pokemon?.type1 === "얼음" || pokemon?.type2 === "얼음") w += 30;
      const skills = pokemon?.getSkills?.() || [];
      if (skills.some((sk) => sk?.feature?.uturn)) w += 30;
      if (pokemon?.role === "기점잡이") w += 100;
      return w;
    },
    isEligible: (pokemon) => !pokemon.hasSkill("뇌진탕펀치"),
  }),

  createSkillChangeAugment({
    id: "unbreakableShield",
    name: "불굴의 방패",
    skillName: "불굴의방패",
    desc: "해당 포켓몬의 기술 중 하나를 불굴의방패와 교체합니다.\n상대의 공격을 막고, 공격을 막는데 성공하면 벽을 세워 5턴 동안 상대 기술의 위력을 50% 감소시킵니다.",
    cost: 2,
    weight: (pokemon) => {
      let w = 30;
      const skills = pokemon?.getSkills?.() || [];
      if (skills.some((sk) => sk?.feature?.protect)) w += 100;
      if (pokemon?.role === "기점잡이") w += 100;
      return w;
    },
    isEligible: (pokemon) => !pokemon.hasSkill("불굴의방패"),
  }),

  createSkillChangeAugment({
    id: "drainShield",
    name: "드레인 실드",
    skillName: "드레인실드",
    desc: "해당 포켓몬의 기술 중 하나를 드레인실드와 교체합니다.\n상대의 공격의 데미지 만큼 HP를 회복합니다.",
    cost: 2,
    weight: (pokemon, battle) => {
      let w = getHalfStatWeight("hp")(pokemon, battle);
      const skills = pokemon?.getSkills?.() || [];
      if (skills.some((sk) => sk?.feature?.protect)) w += 50;
      return w;
    },
    isEligible: (pokemon) => !pokemon.hasSkill("드레인실드"),
  }),

  // =================================================================================
  // 창과 방패 시너지 (혜성의 창 -> 거대 유성 / 방패돌격 -> 필멸자의 일격)
  createSkillChangeAugment({
    id: "cometSpear",
    name: "혜성의 창",
    skillName: "혜성의창",
    desc: "해당 포켓몬의 기술 중 하나를 위력 200의 강철타입 공격기와 교체합니다. (우선도 -1)",
    cost: 2,
    isEligible: (pokemon) => !pokemon.hasSkill("혜성의창") && !pokemon.hasSkill("거대유성"),
  }),
  createSkillEnhanceOnceAugment({
    id: "grandStarfall",
    name: "거대 유성",
    baseSkillName: "혜성의창",
    upgradedSkillName: "거대유성",
    desc: "혜성의창이 강화되어 위력이 500이 됩니다.\n한번 사용 후 원래 상태로 되돌아갑니다.",
    cost: 2,
    unlockCondition: "혜성의 창 증강 보유 시 등장",
  }),
  createSkillChangeAugment({
    id: "shieldAssault",
    name: "방패돌격",
    skillName: "방패돌격",
    desc: "해당 포켓몬의 기술 중 하나를 방패돌격과 교체합니다.\n상대의 공격을 막고, 공격을 막는 데 성공하면 상대 최대 HP의 1/5만큼 데미지를 입힙니다.",
    cost: 2,
    weight: (pokemon, battle) => {
      let w = getHalfStatWeight("hp")(pokemon, battle);
      const skills = pokemon?.getSkills?.() || [];
      if (skills.some((sk) => sk?.feature?.protect)) w += 50;
      return w;
    },
    isEligible: (pokemon) => !pokemon.hasSkill("방패돌격"),
  }),

  createSkillChangeAugment({
    id: "nailPunch",
    name: "대못펀치",
    skillName: "대못펀치",
    desc: "해당 포켓몬의 기술 중 하나를 대못펀치와 교체합니다.\n위력 120의 격투타입 연속기이며 공격 횟수에 반비례하여 PP가 정해집니다.",
    cost: 2,
    isEligible: (pokemon) => !pokemon.hasSkill("대못펀치"),
    afterReplace: function (pokemon, battle, options, slot) {
      const requestedHits = Number(options?.nailPunchHits ?? this?.nailPunchHits ?? 1);
      const found = NAIL_PUNCH_OPTIONS.find((opt) => opt.hits === requestedHits) || NAIL_PUNCH_OPTIONS[0];
      this.nailPunchHits = found.hits;
      this.nailPunchPp = found.pp;
      if (options && typeof options === "object") {
        options.nailPunchHits = found.hits;
        options.nailPunchPp = found.pp;
      }
      const augOnPoke = pokemon?.augments?.find((a) => a && a.id === "nailPunch");
      if (augOnPoke) {
        augOnPoke.nailPunchHits = found.hits;
        augOnPoke.nailPunchPp = found.pp;
      }
      const hitText = found.hits === 1 ? "공격과 특수공격 중 높은 쪽으로 공격한다." : `공격과 특수공격 중 높은 쪽으로 ${found.hits}회 연속 공격한다.`;
      pokemon.replaceBaseSkill(slot, "대못펀치", {
        overrides: {
          pp: found.pp,
          text: hitText,
          originText: hitText,
          feature: {
            touch: true,
            punch: true,
            adaptiveAtk: true,
            fromAugment: true,
            ...(found.hits > 1 ? { serial: found.hits } : {}),
          },
        },
      });
    },
  }),

  // 다이기술 (통합 증강: 다이맥스어택)
  {
    id: "dynamaxAttack",
    name: "다이맥스어택",
    desc: "해당 포켓몬의 공격기 중 하나를 선택하여 다이맥스 기술로 강화합니다.",
    weight: 100,
    cost: 5,
    unlockCondition: "다이맥스 기술로 강화 가능한 공격기 보유 및 다른 기믹 미보유 시 등장",
    isEligible: (pokemon) => hasEligibleSkillForAnyMaxMove(pokemon),
    screenText: function (target, prevPokeName, options) {
      const augOnPoke = target?.augments?.find((a) => a.id === "dynamaxAttack");
      const prevSkillName = options?.replacedSkillName || this?.replacedSkillName || augOnPoke?.replacedSkillName || "기존 기술";
      const newMoveName = options?.newMoveName || this?.newMoveName || augOnPoke?.newMoveName || "다이맥스 기술";
      const names = target?.names ? target.names("는") : "포켓몬은";
      return josa(`[증강] ${names} ${prevSkillName}#{을} ${newMoveName}#{으로} 변경했다!`);
    },
    logModalText: function (target, prevPokeName, options) {
      const augOnPoke = target?.augments?.find((a) => a.id === "dynamaxAttack");
      const prevSkillName = options?.replacedSkillName || this?.replacedSkillName || augOnPoke?.replacedSkillName || "기존 기술";
      const newMoveName = options?.newMoveName || this?.newMoveName || augOnPoke?.newMoveName || "다이맥스 기술";
      const names = target?.names ? target.names("는") : "포켓몬은";
      return josa(`${names} ${prevSkillName}#{을} ${newMoveName}#{으로} 변경했다!`);
    },
    statusModalText: function (pokemon, battle, options) {
      const augOnPoke = pokemon?.augments?.find((a) => a.id === "dynamaxAttack");
      const prevSkillName = options?.replacedSkillName || this?.replacedSkillName || augOnPoke?.replacedSkillName;
      const newMoveName = options?.newMoveName || this?.newMoveName || augOnPoke?.newMoveName;
      if (prevSkillName && newMoveName) return josa(`${prevSkillName}#{을} ${newMoveName}#{으로} 변경했습니다.`);
      return `${this.desc}`;
    },
    onApply: function (pokemon, battle, options) {
      if (!pokemon?.skill) return;
      let slot = Number(options?.replaceSlot || options?.chosenSlot || this?.replacedSlot);
      const targetPrevName = options?.replacedSkillName || this?.replacedSkillName;

      if ((!slot || !pokemon.getBaseSkill(slot)) && targetPrevName) {
        slot = pokemon.findBaseSkillSlot((sk) => sk?.name === targetPrevName || sk?.originalName === targetPrevName);
      }
      if (!slot || !pokemon.getBaseSkill(slot)) {
        slot = pokemon.findBaseSkillSlot((sk) => isEligibleBaseSkillForAnyMaxMove(sk));
      }
      if (!slot || !pokemon.getBaseSkill(slot)) return;

      const prevSkill = pokemon.getBaseSkill(slot);
      const config = getMaxMoveConfigByType(prevSkill?.type);
      if (!config) return;

      const rawPrevName = (targetPrevName && targetPrevName !== config.moveName ? targetPrevName : null) || prevSkill?.baseSkillSnapshot?.name || (prevSkill?.originalName && prevSkill.originalName !== config.moveName ? prevSkill.originalName : null) || (prevSkill?.name && prevSkill.name !== config.moveName ? prevSkill.name : null) || "기존 기술";
      const maxMoveSkill = buildMaxMoveFromSkill(prevSkill, config, slot);

      this.replacedSlot = slot;
      this.replacedSkillName = rawPrevName;
      this.newMoveName = config.moveName;
      const augOnPoke = pokemon.augments?.find((a) => a && a.id === "dynamaxAttack");
      if (augOnPoke) {
        augOnPoke.replacedSlot = slot;
        augOnPoke.replacedSkillName = rawPrevName;
        augOnPoke.newMoveName = config.moveName;
      }
      if (options && typeof options === "object") {
        options.replaceSlot = slot;
        options.replacedSkillName = rawPrevName;
        options.newMoveName = config.moveName;
      }

      pokemon.isGimmik = true;
      pokemon.replaceBaseSkill(slot, maxMoveSkill, { resetPp: true });
    },
  },

  // z기술 (통합 증강: Z어택)
  {
    id: "zAttack",
    name: "Z어택",
    desc: "해당 포켓몬의 공격기 중 하나를 선택하여 Z기술로 강화합니다.",
    weight: 100,
    cost: 3,
    unlockCondition: "Z기술로 강화 가능한 공격기 보유 및 다른 기믹 미보유 시 등장",
    isEligible: (pokemon) => hasEligibleSkillForAnyZMove(pokemon),
    screenText: function (target, prevPokeName, options) {
      const augOnPoke = target?.augments?.find((a) => a.id === "zAttack");
      const prevSkillName = options?.replacedSkillName || this?.replacedSkillName || augOnPoke?.replacedSkillName || "기존 기술";
      const newMoveName = options?.newMoveName || this?.newMoveName || augOnPoke?.newMoveName || "Z기술";
      const names = target?.names ? target.names("는") : "포켓몬은";
      return josa(`[증강] ${names} ${prevSkillName}#{을} ${newMoveName}#{으로} 변경했다!`);
    },
    logModalText: function (target, prevPokeName, options) {
      const augOnPoke = target?.augments?.find((a) => a.id === "zAttack");
      const prevSkillName = options?.replacedSkillName || this?.replacedSkillName || augOnPoke?.replacedSkillName || "기존 기술";
      const newMoveName = options?.newMoveName || this?.newMoveName || augOnPoke?.newMoveName || "Z기술";
      const names = target?.names ? target.names("는") : "포켓몬은";
      return josa(`${names} ${prevSkillName}#{을} ${newMoveName}#{으로} 변경했다!`);
    },
    statusModalText: function (pokemon, battle, options) {
      const augOnPoke = pokemon?.augments?.find((a) => a.id === "zAttack");
      const prevSkillName = options?.replacedSkillName || this?.replacedSkillName || augOnPoke?.replacedSkillName;
      const newMoveName = options?.newMoveName || this?.newMoveName || augOnPoke?.newMoveName;
      if (prevSkillName && newMoveName) return josa(`${prevSkillName}#{을} ${newMoveName}#{으로} 변경했습니다.`);
      return `${this.desc}`;
    },
    onApply: function (pokemon, battle, options) {
      if (!pokemon?.skill) return;
      let slot = Number(options?.replaceSlot || options?.chosenSlot || this?.replacedSlot);
      const targetPrevName = options?.replacedSkillName || this?.replacedSkillName;

      if ((!slot || !pokemon.getBaseSkill(slot)) && targetPrevName) {
        slot = pokemon.findBaseSkillSlot((sk) => sk?.name === targetPrevName || sk?.originalName === targetPrevName);
      }
      if (!slot || !pokemon.getBaseSkill(slot)) {
        slot = pokemon.findBaseSkillSlot((sk) => isEligibleBaseSkillForAnyZMove(sk));
      }
      if (!slot || !pokemon.getBaseSkill(slot)) return;

      const prevSkill = pokemon.getBaseSkill(slot);
      const config = getZMoveConfigByType(prevSkill?.type);
      if (!config) return;

      const rawPrevName = (targetPrevName && targetPrevName !== config.moveName ? targetPrevName : null) || prevSkill?.baseSkillSnapshot?.name || (prevSkill?.originalName && prevSkill.originalName !== config.moveName ? prevSkill.originalName : null) || (prevSkill?.name && prevSkill.name !== config.moveName ? prevSkill.name : null) || "기존 기술";
      const zMoveSkill = buildZMoveFromSkill(prevSkill, config, slot);

      this.replacedSlot = slot;
      this.replacedSkillName = rawPrevName;
      this.newMoveName = config.moveName;
      const augOnPoke = pokemon.augments?.find((a) => a && a.id === "zAttack");
      if (augOnPoke) {
        augOnPoke.replacedSlot = slot;
        augOnPoke.replacedSkillName = rawPrevName;
        augOnPoke.newMoveName = config.moveName;
      }
      if (options && typeof options === "object") {
        options.replaceSlot = slot;
        options.replacedSkillName = rawPrevName;
        options.newMoveName = config.moveName;
      }

      pokemon.isGimmik = true;
      pokemon.replaceBaseSkill(slot, zMoveSkill, { resetPp: true });
    },
  },

  {
    id: "hotteokFire",
    name: "이따 5시에 호떡집에 불이 날거에요",
    desc: "해당 포켓몬의 기술 중 하나를 위력 500의 미래예지와 교체합니다. 기술을 사용한 2턴 뒤 상대에게 데미지를 줍니다.\n(이미 미래예지를 보유한 경우 위력이 500으로 강화됩니다.)",
    selDesc: function (pokemon) {
      if (pokemon?.hasSkill?.("미래예지")) {
        return "미래예지의 위력이 500으로 강화됩니다.";
      }
      return "해당 포켓몬의 기술 중 하나를 위력 500의 미래예지와 교체합니다. 기술을 사용한 2턴 뒤 상대에게 데미지를 줍니다.";
    },
    replaceSkillName: "미래예지",
    cost: 3,
    weight: (pokemon) => {
      const baseWeight = pokemon?.type1 === "에스퍼" || pokemon?.type2 === "에스퍼" ? 80 : 25;
      return pokemon?.hasSkill?.("미래예지") ? baseWeight * 2 : baseWeight;
    },
    isEligible: (pokemon) => Boolean(pokemon?.hasSkill?.("미래예지") || pokemon?.hasReplaceableSkill?.()),
    screenText: function (target, prevPokeName, options) {
      const names = target?.names ? target.names("는") : "포켓몬은";
      if (options?.enhancedOnly || this?.enhancedOnly) {
        return `[증강] ${target.name}의 미래예지가 강화되었다!`;
      }
      const prevSkillName = options?.replacedSkillName || this?.replacedSkillName || "기존 기술";
      return josa(`[증강] ${names} ${prevSkillName}#{을} 위력 500의 미래예지와 교체했다!`);
    },
    logModalText: function (target, prevPokeName, options) {
      const names = target?.names ? target.names("는") : "포켓몬은";
      if (options?.enhancedOnly || this?.enhancedOnly) {
        return `${target.name}의 미래예지가 강화되었다!`;
      }
      const prevSkillName = options?.replacedSkillName || this?.replacedSkillName || "기존 기술";
      return josa(`${names} ${prevSkillName}#{을} 강화된 미래예지와 교체했다!`);
    },
    statusModalText: function (pokemon, battle, options) {
      if (options?.enhancedOnly || this?.enhancedOnly) {
        return "미래예지의 위력이 500으로 강화되었습니다.";
      }
      const prevSkillName = options?.replacedSkillName || this?.replacedSkillName;
      if (prevSkillName) {
        return josa(`${prevSkillName}#{을} 강화된 미래예지와 교체했습니다.`);
      }
      return this.desc;
    },
    onApply: function (pokemon, battle, options) {
      if (!pokemon?.skill) return;
      const existingSlot = pokemon.findSkillSlot?.("미래예지");
      if (existingSlot) {
        this.enhancedOnly = true;
        if (options && typeof options === "object") options.enhancedOnly = true;
        pokemon.replaceBaseSkill(existingSlot, "미래호떡", { overrides: { name: "미래예지" }, resetPp: false });
        const augOnPoke = pokemon.augments?.find((a) => a && a.id === "hotteokFire");
        if (augOnPoke) augOnPoke.enhancedOnly = true;
        return;
      }

      const slot = Number(options?.replaceSlot || options?.chosenSlot || this?.replacedSlot) || 4;
      const prevSkill = pokemon.getBaseSkill ? pokemon.getBaseSkill(slot) : pokemon.skill[slot];
      const prevSkillName = options?.replacedSkillName || prevSkill?.name || "기존 기술";

      this.replacedSlot = slot;
      this.replacedSkillName = prevSkillName;
      this.enhancedOnly = false;
      pokemon.replaceBaseSkill(slot, "미래호떡", { overrides: { name: "미래예지" } });
    },
  },
];
