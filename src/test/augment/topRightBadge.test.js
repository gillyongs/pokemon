import {
  AUGMENT_LIST,
  isSkillAugment,
  isGambleAugment,
  isBattleAugment,
  getAugmentTopRightBadge,
} from "../../entity/Augment/AugmentData";

const findAugment = (id) => {
  const aug = AUGMENT_LIST.find((item) => item.id === id);
  expect(aug).toBeDefined();
  return aug;
};

describe("top-right badge classification for skill, max, and Z-move augments", () => {
  test("classifies pure skill-changing augments with orange 기술 badge", () => {
    const pureSkillIds = [
      "changeSkill",
      "hiddenPower",
      "sanctuary",
      "smashDown",
      "hardSmashDown",
      "tigerSlash",
      "nameIsSalamence",
      "danceOfGarchomp",
      "giveMeKnockOff",
      "manilaClam",
    ];

    pureSkillIds.forEach((id) => {
      const aug = findAugment(id);
      expect(isSkillAugment(aug)).toBe(true);
      expect(getAugmentTopRightBadge(aug)).toEqual({
        label: "기술",
        variant: "orange",
      });
    });
  });

  test("prioritizes 시너지 badge over 기술 when a skill augment is also a synergy component", () => {
    const synergySkillIds = [
      "mancheonhwau",
      "gworenda",
      "lostTechnologyBlizzard",
      "lostTechnologyHyperBeam",
    ];

    synergySkillIds.forEach((id) => {
      const aug = findAugment(id);
      expect(isSkillAugment(aug)).toBe(true);
      expect(getAugmentTopRightBadge(aug)).toEqual({
        label: "시너지",
        variant: "blue",
      });
      expect(
        getAugmentTopRightBadge(aug, { includeSynergyComponent: false })
      ).toEqual({
        label: "기술",
        variant: "orange",
      });
    });
  });

  test("classifies max-move and Z-move augments with orange 다이기술 and Z기술 badges", () => {
    const maxMove = findAugment("maxFlare");
    expect(isSkillAugment(maxMove)).toBe(true);
    expect(getAugmentTopRightBadge(maxMove)).toEqual({
      label: "다이기술",
      variant: "orange",
    });

    const zMove = findAugment("breakneckBlitz");
    expect(isSkillAugment(zMove)).toBe(true);
    expect(getAugmentTopRightBadge(zMove)).toEqual({
      label: "Z기술",
      variant: "orange",
    });
  });

  test("preserves synergy, replacement, and null badge behavior for other augments", () => {
    const synergyAug = findAugment("mandoksingun");
    expect(getAugmentTopRightBadge(synergyAug)).toEqual({
      label: "시너지",
      variant: "yellow",
    });

    const replacementAug = findAugment("scout");
    expect(getAugmentTopRightBadge(replacementAug)).toEqual({
      label: "교체",
      variant: "purple",
    });

    const synergyComponentOnly = findAugment("ludensEcho");
    expect(isSkillAugment(synergyComponentOnly)).toBe(false);
    expect(getAugmentTopRightBadge(synergyComponentOnly)).toEqual({
      label: "시너지",
      variant: "blue",
    });
    expect(
      getAugmentTopRightBadge(synergyComponentOnly, {
        includeSynergyComponent: false,
      })
    ).toBeNull();

    const normalAug = findAugment("choiceAndFocus");
    expect(isSkillAugment(normalAug)).toBe(false);
    expect(isGambleAugment(normalAug)).toBe(false);
    expect(isBattleAugment(normalAug)).toBe(false);
    expect(getAugmentTopRightBadge(normalAug)).toBeNull();
  });

  test("classifies gamble augments with 도박 or 도박+배틀 badges", () => {
    const dualGambleBattleIds = ["russianRoulette", "oddEven"];
    dualGambleBattleIds.forEach((id) => {
      const aug = findAugment(id);
      expect(isGambleAugment(aug)).toBe(true);
      expect(isBattleAugment(aug)).toBe(true);
      expect(getAugmentTopRightBadge(aug)).toEqual({
        label: "도박",
        variant: "lime",
      });
    });

    const badgeAug = findAugment("highRiskHighReturn");
    expect(isGambleAugment(badgeAug)).toBe(true);
    expect(isBattleAugment(badgeAug)).toBe(false);
    expect(getAugmentTopRightBadge(badgeAug)).toEqual({
      label: "도박",
      variant: "lime",
    });
  });

  test("classifies item augments with 아이템 badge and battle augments with 배틀 badge", () => {
    ["revivePiece", "maxRevive", "fullRestore"].forEach((id) => {
      const aug = findAugment(id);
      expect(isBattleAugment(aug)).toBe(false);
      expect(getAugmentTopRightBadge(aug)).toEqual({
        label: "아이템",
        variant: "pink",
      });
    });

    const battleIds = [
      "tailwind",
      "stealthRock",
      "stickyWeb",
      "intimidate",
      "soundBarrier",
      "furubeYurayura",
      "heroesNeverDie",
      "nanoEnhancer",
      "youArePoweredUp",
      "rush",
      "growUp",
      "dynamax",
      "terastal",
      "nigerundayo",
    ];
    battleIds.forEach((id) => {
      const aug = findAugment(id);
      expect(isBattleAugment(aug)).toBe(true);
      expect(isGambleAugment(aug)).toBe(false);
      expect(getAugmentTopRightBadge(aug)).toEqual({
        label: "배틀",
        variant: "green",
      });
    });
  });
});
