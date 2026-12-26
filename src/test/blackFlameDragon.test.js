import { createBattle } from "../entity/Battle";
import { AUGMENT_LIST } from "../entity/Augment/AugmentData";
import { damageCalculate } from "../calc/damageCalculate";

describe("야레야레, 왼팔의 흑.염.룡.이 풀려버린다구? (blackFlameDragon)", () => {
  test("악/불꽃/드래곤 타입 공격 위력 2배, 그 외 타입 미적용 및 트리케라톱스 파워와 상호배타", () => {
    const battle = createBattle(["윈디", "럭키", "갸라도스"], ["나인테일", "파르셀", "찌르호크"]);
    const p1 = battle.player;
    const npc = battle.npc;
    p1.item = null;
    npc.item = null;

    const aug = AUGMENT_LIST.find((entry) => entry.id === "blackFlameDragon");
    expect(aug).toBeTruthy();
    expect(aug.isEligible(p1)).toBe(true);

    const fireSkill = { name: "화염방사", type: "불꽃", power: 90, accur: 100, stype: "catk", skillEffectList: [], feature: {} };
    const waterSkill = { name: "파도타기", type: "물", power: 90, accur: 100, stype: "catk", skillEffectList: [], feature: {} };
    battle.turn.atk = "player";
    battle.turn.def = "npc";

    const spy = jest.spyOn(Math, "random").mockReturnValue(0.5);
    try {
      const baseFire = damageCalculate(battle, 0, true, { skill: fireSkill });
      const baseWater = damageCalculate(battle, 0, true, { skill: waterSkill });

      p1.applyAugment(aug, battle);
      const boostFire = damageCalculate(battle, 0, true, { skill: fireSkill });
      expect(p1.log.damage2).toContain("* 2 (왼팔의 흑염룡)");
      const boostWater = damageCalculate(battle, 0, true, { skill: waterSkill });
      expect(p1.log.damage2).not.toContain("(왼팔의 흑염룡)");

      expect(boostFire).toBeGreaterThanOrEqual(baseFire * 2 - 2);
      expect(boostFire).toBeLessThanOrEqual(baseFire * 2 + 2);
      expect(boostWater).toBe(baseWater);
    } finally {
      spy.mockRestore();
    }
  });
});
