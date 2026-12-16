import { josa } from "josa";
import { createSkillChangeAugment } from "../util/augmentUtils";

// 6단계 강화 체인
export const SMASH_DOWN_UPGRADE_CHAIN = [
  { id: "hardSmashDown", name: "쎄게내려찍기", stage: 1 },
  { id: "superHardSmashDown", name: "존나쎄게내려찍기", stage: 2 },
  { id: "reallySuperHardSmashDown", name: "진짜존나쎄게내려찍기", stage: 3 },
  { id: "fuckingReallySuperHardSmashDown", name: "씨발진짜존나쎄게내려찍기", stage: 4 },
  { id: "megaFuckingReallySuperHardSmashDown", name: "개씨발진짜존나쎄게내려찍기", stage: 5 },
  { id: "fullPowerSmashDown", name: "개씨발진짜존나쎄게전력으로내려찍기", stage: 6 },
];

function applySmashDownPower(pokemon, stage) {
  if (!pokemon?.skill) return;
  const newPower = 50 * Math.pow(2, stage);
  const upgradeTarget = (sk) => {
    const originText = sk.originText || "상대를 힘껏 내려찍어 공격한다. 공격과 특수공격 중 높은 쪽을 사용한다.";
    const stypeKor = sk.stype === "catk" ? "특수" : "물리";
    return {
      ...sk,
      power: newPower,
      text: `위력 ${newPower} / 명중 ${sk.accur} / ${stypeKor}${originText ? ` / ${originText}` : ""}`,
    };
  };
  [1, 2, 3, 4].forEach((slot) => {
    const sk = pokemon.skill[slot];
    if (!sk) return;
    if (sk.name === "내려찍기") {
      pokemon.skill[slot] = upgradeTarget(sk);
    } else if (pokemon.isOnceOverlaySkill?.(sk) && sk.baseSkillSnapshot?.name === "내려찍기") {
      pokemon.skill[slot] = {
        ...sk,
        baseSkillSnapshot: upgradeTarget(sk.baseSkillSnapshot),
      };
    }
  });
}

// 내려찍기 보유 시 현재 강화 단계에 맞는 다음 강화 증강 반환 (최상단 확정 등장용)
export function getNextSmashDownUpgradeAugment(pokemon, augmentList) {
  if (!pokemon?.hasAugment?.("smashDown") || !Array.isArray(augmentList)) return null;
  const stage = Number(pokemon.smashDownStage || 0);
  const nextCfg = SMASH_DOWN_UPGRADE_CHAIN.find((c) => c.stage === stage + 1);
  if (!nextCfg) return null;
  const nextAug = augmentList.find((a) => a.id === nextCfg.id);
  if (nextAug && (typeof nextAug.isEligible !== "function" || nextAug.isEligible(pokemon))) {
    return nextAug;
  }
  return null;
}

function createSmashDownUpgradeAugment({ id, name, stage }) {
  return {
    id,
    name,
    smashDownUpgradeStage: stage,
    desc: "내려찍기의 위력이 2배가 됩니다.",
    screenText: function (target) {
      const names = target?.names ? target.names("는") : "포켓몬은";
      return `[증강] ${names} 내려찍기를 더욱 강하게 연마했다!`;
    },
    logModalText: function (target) {
      const names = target?.names ? target.names("는") : "포켓몬은";
      return `${names} 내려찍기의 위력이 2배로 증가했다!`;
    },
    cost: "-",
    weight: "-",
    isRandom: false,
    isEligible: (pokemon) => Boolean(pokemon?.hasAugment?.("smashDown") && Number(pokemon?.smashDownStage || 0) === stage - 1),
    onApply: function (pokemon) {
      if (!pokemon) return;
      const nextStage = Math.max(Number(pokemon.smashDownStage || 0), stage);
      pokemon.smashDownStage = nextStage;
      const baseAug = pokemon.augments?.find((a) => a && a.id === "smashDown");
      if (baseAug) {
        baseAug.smashDownStage = nextStage;
        baseAug.name = name;
      }
      applySmashDownPower(pokemon, nextStage);
    },
  };
}

export const SMASH_DOWN_AUGMENTS = [
  createSkillChangeAugment({
    id: "smashDown",
    name: "내려찍기",
    skillName: "내려찍기",
    desc: "해당 포켓몬의 기술 중 하나를 내려찍기와 교체합니다.\n내려찍기의 위력을 2배로 만드는 증강이 추가로 6번에 걸쳐서 등장합니다.",
    statusModalText: function (pokemon, battle, options) {
      const prevSkillName = options?.replacedSkillName || this?.replacedSkillName;
      const names = pokemon?.names ? pokemon.names("는") : "포켓몬은";
      if (prevSkillName) {
        return josa(`${names} ${prevSkillName}#{을} 내려찍기로 교체했습니다.`);
      }
      return this.desc;
    },
    cost: 1,
    noFirst: true,
    isEligible: (pokemon) => !pokemon.hasSkill("내려찍기") && pokemon.getSkills().length > 0,
    afterReplace: function (pokemon, battle, options, slot, prevSkillName) {
      const stage = Number(options?.smashDownStage ?? pokemon.smashDownStage ?? this?.smashDownStage ?? 0);
      const stageName = SMASH_DOWN_UPGRADE_CHAIN.find((c) => c.stage === stage)?.name || "내려찍기";
      this.smashDownStage = stage;
      pokemon.smashDownStage = stage;
      const augOnPoke = pokemon.augments?.find((a) => a && a.id === "smashDown");
      if (augOnPoke) {
        augOnPoke.replacedSlot = slot;
        augOnPoke.replacedSkillName = prevSkillName;
        augOnPoke.smashDownStage = stage;
        augOnPoke.name = stageName;
      }
      if (stage > 0) {
        applySmashDownPower(pokemon, stage);
      }
    },
  }),
  ...SMASH_DOWN_UPGRADE_CHAIN.map(createSmashDownUpgradeAugment),
];
