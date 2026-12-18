import { createBattle } from "../entity/Battle";
import { AUGMENT_LIST } from "../entity/Augment/AugmentData";
import { damageCalculate } from "../calc/damageCalculate";

describe("strongestAttackFirst (왜 다들 처음부터 강한 공격을 하지 않는지 모르겠다니까.)", () => {
  const aug = AUGMENT_LIST.find((a) => a.id === "strongestAttackFirst");

  test("is eligible for any team Pokemon with an attack skill (not restricted to lead)", () => {
    const battle = createBattle(["갸라도스", "팬텀", "윈디"], ["나인테일", "파르셀", "럭키"]);
    expect(aug.isEligible(battle.player, battle, null, { isBattleStartAugment: false })).toBe(true);
    expect(aug.isEligible(battle.playerBench1, battle, null, { isBattleStartAugment: false })).toBe(true);
    expect(aug.isEligible(battle.playerBench2, battle, null, { isBattleStartAugment: true })).toBe(true);
  });

  test("applies 3x multiplier in damageCalculate only on the Pokemon's first attack skill", () => {
    const battle = createBattle(["갸라도스", "팬텀", "윈디"], ["럭키", "파르셀", "나인테일"]);
    const baseBattle = createBattle(["갸라도스", "팬텀", "윈디"], ["럭키", "파르셀", "나인테일"]);
    const p1 = battle.player;
    const baseP1 = baseBattle.player;

    p1.applyAugment(aug, battle);
    battle.turn.atk = "player";
    battle.turn.def = "npc";
    battle.turn.atkSN = 1;
    baseBattle.turn.atk = "player";
    baseBattle.turn.def = "npc";
    baseBattle.turn.atkSN = 1;

    const randSpy = jest.spyOn(Math, "random").mockReturnValue(0.5);
    try {
      // Before first attack (or during first attack turn): 3x damage
      p1.turn.isFirstAttackSkill = true;
      p1.usedFirstAttackSkill = true;
      const firstResult = damageCalculate(battle, 100);
      const normalResult = damageCalculate(baseBattle, 100);
      expect(firstResult).toBe(normalResult * 3);

      // Subsequent turns after turn reset: 1x damage
      p1.resetTurn();
      const secondResult = damageCalculate(battle, 100);
      expect(secondResult).toBe(normalResult);
    } finally {
      randSpy.mockRestore();
    }
  });
});
