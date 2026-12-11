import { createBattle } from "../../entity/Battle";
import {
  AUGMENT_LIST,
  isSynergyComponentAugment,
  getSynergiesForAugment,
  isReplacementAugment,
  isSkillAugment,
  isBattleAugment,
  isGambleAugment,
  isItemAugment,
  isShopAugment,
  isGimmickAugment,
  AUGMENT_TYPE,
  getAugmentType,
  isPermanentAugment,
} from "../../entity/Augment/AugmentData";
import { rollTeamAugments } from "../../entity/Augment/util/augmentRoll";

const assertChoiceConstraints = (choices) => {
  const seenSynergies = new Set();
  let synergyCount = 0;
  let replacementCount = 0;
  let skillCount = 0;
  let battleCount = 0;
  let gambleCount = 0;
  let itemCount = 0;
  let shopCount = 0;
  let gimmickCount = 0;

  choices.forEach((aug) => {
    if (isSynergyComponentAugment(aug)) {
      synergyCount += 1;
      const syns = getSynergiesForAugment(aug.id);
      syns.forEach((synId) => {
        expect(seenSynergies.has(synId)).toBe(false);
        seenSynergies.add(synId);
      });
    }
    if (isReplacementAugment(aug)) replacementCount += 1;
    if (isSkillAugment(aug)) skillCount += 1;
    if (isBattleAugment(aug)) battleCount += 1;
    if (isGambleAugment(aug)) gambleCount += 1;
    if (isItemAugment(aug)) itemCount += 1;
    if (isShopAugment(aug)) shopCount += 1;
    if (isGimmickAugment(aug)) gimmickCount += 1;
  });

  expect(synergyCount).toBeLessThanOrEqual(2);
  expect(replacementCount).toBeLessThanOrEqual(1);
  expect(skillCount).toBeLessThanOrEqual(1);
  expect(battleCount).toBeLessThanOrEqual(1);
  expect(gambleCount).toBeLessThanOrEqual(1);
  expect(itemCount + shopCount).toBeLessThanOrEqual(1);
  expect(gimmickCount).toBeLessThanOrEqual(1);
};

describe("augment roll synergy and category limits", () => {
  test("never selects two augments from the same synergy and caps synergy, replacement, skill, and battle counts", () => {
    const battle = createBattle(["갸라도스", "팬텀", "윈디"], ["나인테일", "파르셀", "럭키"]);
    battle.playerMoney = 5000;
    const p1 = battle.player;

    // Give a synergy augment to trigger forced synergy roll logic too
    const ludens = AUGMENT_LIST.find((a) => a.id === "ludensEcho");
    p1.applyAugment(ludens, battle);

    // High count stress check: guarantees all limits hold even if pool could otherwise keep drawing
    const wideChoices = rollTeamAugments([p1], battle, { count: 30 })[p1.originalIndex];
    assertChoiceConstraints(wideChoices);

    for (let i = 0; i < 60; i++) {
      const choices = rollTeamAugments([p1], battle)[p1.originalIndex];
      expect(choices.length).toBe(3);
      assertChoiceConstraints(choices);
    }
  });

  test("enforces per-pokemon limits across rollTeamAugments", () => {
    const battle = createBattle(["갸라도스", "팬텀", "윈디"], ["나인테일", "파르셀", "럭키"]);
    const team = [battle.player, battle.playerBench1, battle.playerBench2];

    for (let i = 0; i < 40; i++) {
      const choicesMap = rollTeamAugments(team, battle);
      Object.values(choicesMap).forEach((choices) => {
        expect(choices.length).toBe(3);
        assertChoiceConstraints(choices);
      });
    }
  });

  test("counts priorityTop skill upgrade toward max 1 skill augment limit", () => {
    const battle = createBattle(["갸라도스", "팬텀", "윈디"], ["나인테일", "파르셀", "럭키"]);
    const p1 = battle.player;
    const smashDown = AUGMENT_LIST.find((a) => a.id === "smashDown");
    p1.applyAugment(smashDown, battle, { replaceSlot: 1 });

    const choices = rollTeamAugments([p1], battle, { count: 20 })[p1.originalIndex];
    expect(choices[0].id).toBe("hardSmashDown");
    assertChoiceConstraints(choices);
    expect(choices.filter(isSkillAugment)).toHaveLength(1);
  });

  test("enforces max 1 battle and replacement augment even when augment slots are full", () => {
    const battle = createBattle(["갸라도스", "팬텀", "윈디"], ["나인테일", "파르셀", "럭키"]);
    battle.playerMoney = 5000;
    const p1 = battle.player;
    const normals = AUGMENT_LIST.filter(
      (a) => a.cost !== "-" && a.weight !== "-" && !a.buf && !a.curse && !a.synergy
    ).slice(0, 3);
    normals.forEach((aug) => p1.applyAugment(aug, battle));

    const choices = rollTeamAugments([p1], battle, { count: 10 })[p1.originalIndex];
    expect(choices[0].id).toBe("anvilStat");
    assertChoiceConstraints(choices);

    const teamMap = rollTeamAugments([p1, battle.playerBench1, battle.playerBench2], battle);
    Object.values(teamMap).forEach((pokeChoices) => {
      assertChoiceConstraints(pokeChoices);
    });
  });

  test("gamble augments only roll for active pokemon holding gamblingAddict, and highRisk effects are permanent", () => {
    const battle = createBattle(["갸라도스", "팬텀", "윈디"], ["나인테일", "파르셀", "럭키"]);
    const [p1, p2] = [battle.player, battle.playerBench1];

    const highRiskHighReturn = AUGMENT_LIST.find((a) => a.id === "highRiskHighReturn");
    expect(isBattleAugment(highRiskHighReturn)).toBe(true);
    expect(isGambleAugment(highRiskHighReturn)).toBe(true);
    expect(getAugmentType("highRiskBuff")).toBe(AUGMENT_TYPE.BUFF);
    expect(isPermanentAugment("highRiskBuff")).toBe(true);
    expect(getAugmentType("highRiskCurse")).toBe(AUGMENT_TYPE.CURSE);
    expect(isPermanentAugment("highRiskCurse")).toBe(true);

    // Give gamblingAddict to p1 (active) only
    p1.applyAugment(AUGMENT_LIST.find((a) => a.id === "gamblingAddict"), battle);
    expect(highRiskHighReturn.isEligible(p1, battle, [p1, p2])).toBe(true);
    expect(highRiskHighReturn.isEligible(p2, battle, [p1, p2])).toBe(false);

    // Bench pokemon holding gamblingAddict should NOT get gamble augments (active-only)
    p2.applyAugment(AUGMENT_LIST.find((a) => a.id === "gamblingAddict"), battle);
    expect(highRiskHighReturn.isEligible(p2, battle, [p1, p2])).toBe(false);

    const teamMap = rollTeamAugments([p1, p2, battle.playerBench2], battle);
    const p1Key = p1.originalIndex ?? p1.id ?? 0;
    const p2Key = p2.originalIndex ?? p2.id ?? 1;
    const p3Key = battle.playerBench2.originalIndex ?? battle.playerBench2.id ?? 2;

    expect(teamMap[p1Key].some(isGambleAugment)).toBe(true);
    expect(teamMap[p2Key].some(isGambleAugment)).toBe(false);
    expect(teamMap[p3Key].some(isGambleAugment)).toBe(false);
  });
});
