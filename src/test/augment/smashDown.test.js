import { createBattle } from "../../entity/Battle";
import { AUGMENT_LIST, SMASH_DOWN_UPGRADE_CHAIN, getAugmentDisplayName, getAugmentStatusModalText } from "../../entity/Augment/AugmentData";
import { rollTeamAugments } from "../../entity/Augment/util/augmentRoll";

test("smashDown augment chain replaces skill and guarantees all 6 upgrade stages (50 to 3200)", () => {
  const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
  const physical = battle.player;
  const specialBattle = createBattle(["팬텀", "갸라도스", "럭키"], ["윈디", "파르셀", "나인테일"]);
  const special = specialBattle.player;

  const smashDown = AUGMENT_LIST.find((a) => a.id === "smashDown");
  expect(smashDown).toBeDefined();
  expect(smashDown.cost).toBe(1);
  expect(SMASH_DOWN_UPGRADE_CHAIN).toHaveLength(6);

  expect(smashDown.isEligible(physical)).toBe(true);
  expect(smashDown.isEligible(special)).toBe(false);

  const replacedName = physical.skill[1].name;
  physical.applyAugment(smashDown, battle, { replaceSlot: 1 });
  expect(physical.skill[1].name).toBe("내려찍기");
  expect(physical.skill[1].type).toBe("노말");
  expect(physical.skill[1].stype).toBe("atk");
  expect(physical.skill[1].power).toBe(50);
  expect(physical.smashDownStage).toBe(0);

  const ownedAug = physical.augments.find((a) => a.id === "smashDown");
  expect(getAugmentDisplayName(ownedAug)).toBe("내려찍기");
  expect(getAugmentStatusModalText(ownedAug, physical, battle)).toContain(`${replacedName}`);
  expect(getAugmentStatusModalText(ownedAug, physical, battle)).toContain("내려찍기로 교체했습니다.");

  const expectedPowers = [100, 200, 400, 800, 1600, 3200];
  SMASH_DOWN_UPGRADE_CHAIN.forEach((cfg, idx) => {
    const roll = rollTeamAugments([physical], battle)[physical.originalIndex];
    expect(roll[0].id).toBe(cfg.id);
    const upgradeAug = AUGMENT_LIST.find((a) => a.id === cfg.id);
    expect(upgradeAug).toBeDefined();
    expect(upgradeAug.cost).toBe("-");
    physical.applyAugment(upgradeAug, battle);
    expect(physical.skill[1].power).toBe(expectedPowers[idx]);
    expect(physical.smashDownStage).toBe(cfg.stage);
    expect(getAugmentDisplayName(ownedAug)).toBe(cfg.name);
  });

  const finalRoll = rollTeamAugments([physical], battle)[physical.originalIndex];
  expect(finalRoll.some((a) => SMASH_DOWN_UPGRADE_CHAIN.some((c) => c.id === a.id))).toBe(false);

  // 다음 라운드 이월 시 smashDownStage 유지 확인
  const nextBattle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
  const nextPhysical = nextBattle.player;
  nextPhysical.applyAugment(smashDown, nextBattle, {
    replaceSlot: 1,
    replacedSkillName: replacedName,
    smashDownStage: 1,
    isCarryover: true,
  });
  expect(nextPhysical.smashDownStage).toBe(1);
  expect(nextPhysical.skill[1].power).toBe(100);
  const carriedAug = nextPhysical.augments.find((a) => a.id === "smashDown");
  expect(getAugmentDisplayName(carriedAug)).toBe("쎄게내려찍기");
  expect(rollTeamAugments([nextPhysical], nextBattle)[nextPhysical.originalIndex][0].id).toBe("superHardSmashDown");
});
