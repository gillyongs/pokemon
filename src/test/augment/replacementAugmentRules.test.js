// npm test -- src/test/augment/replacementAugmentRules.test.js
import { createBattle } from "../../entity/Battle";
import { AUGMENT_LIST, REPLACEMENT_AUGMENT_IDS, isReplacementAugment } from "../../entity/Augment/AugmentData";
import { getAugmentWeight, rollTeamAugments } from "../../entity/Augment/util/augmentRoll";

describe("replacement augment weight and battle-start-only eligibility", () => {
  test("every replacement augment uses weight 100 (0 augs), 50 (1 aug), 0 (2+ augs) without pool division", () => {
    const battle = createBattle(["팬텀", "갸라도스", "윈디"], ["나인테일", "파르셀", "럭키"]);
    const p1 = battle.player;
    const replacements = AUGMENT_LIST.filter((a) => REPLACEMENT_AUGMENT_IDS.includes(a.id));

    expect(replacements.length).toBeGreaterThan(0);

    // 0 normal augments -> weight 100
    replacements.forEach((aug) => {
      expect(getAugmentWeight(aug, p1, battle)).toBe(100);
    });

    // 1 normal augment -> weight 50
    const normal1 = AUGMENT_LIST.find((a) => a.id === "ludensEcho");
    p1.applyAugment(normal1, battle);
    replacements.forEach((aug) => {
      expect(getAugmentWeight(aug, p1, battle)).toBe(50);
    });

    // 2 normal augments -> weight 0 and ineligible
    const normal2 = AUGMENT_LIST.find((a) => a.id === "voidStaff");
    p1.applyAugment(normal2, battle);
    replacements.forEach((aug) => {
      expect(getAugmentWeight(aug, p1, battle)).toBe(0);
      expect(aug.isEligible(p1, battle, [p1, battle.playerBench1, battle.playerBench2], { isBattleStartAugment: true })).toBe(false);
    });
  });

  test("replacement augments ignore HP < 50% and only appear on battle-start augment selection", () => {
    const battle = createBattle(["팬텀", "갸라도스", "윈디"], ["나인테일", "파르셀", "럭키"]);
    const p1 = battle.player;
    const team = [p1, battle.playerBench1, battle.playerBench2];
    const roulette = AUGMENT_LIST.find((a) => a.id === "rouletteWheel");

    // Low HP (below 50%) is still eligible at battle start
    p1.hp = 1;
    expect(roulette.isEligible(p1, battle, team, { isBattleStartAugment: true })).toBe(true);

    // Mid-battle / knockout selection (isBattleStartAugment: false) blocks all replacement augments
    expect(roulette.isEligible(p1, battle, team, { isBattleStartAugment: false })).toBe(false);
    expect(roulette.isEligible(p1, battle, team, {})).toBe(false);

    const knockoutChoices = rollTeamAugments([p1], battle, { isBattleStartAugment: false, count: 50 })[p1.originalIndex];
    expect(knockoutChoices.some(isReplacementAugment)).toBe(false);
  });
});
