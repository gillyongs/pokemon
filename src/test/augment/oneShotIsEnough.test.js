import { createBattle } from "../../entity/Battle";
import { AUGMENT_LIST } from "../../entity/Augment/AugmentData";
import { attackDamage } from "../../service/damage/damage";

describe("oneShotIsEnough (한 방이면 충분해)", () => {
  test("has expected metadata (cost 2)", () => {
    const aug = AUGMENT_LIST.find((a) => a.id === "oneShotIsEnough");
    expect(aug).toBeDefined();
    expect(aug.name).toBe("한 방이면 충분해");
    expect(aug.cost).toBe(2);
    expect(aug.weight).toBe(100);
  });

  test("raises atk, catk, and speed by 1 rank when knocking out a full-HP enemy in one hit", () => {
    const battle = createBattle(["뮤츠", "갸라도스", "럭키"], ["팬텀", "파르셀", "나인테일"]);
    const atk = battle.player;
    const def = battle.npc;
    def.item = "없음";
    def.abil = { name: "부유", feature: {} };

    const aug = AUGMENT_LIST.find((a) => a.id === "oneShotIsEnough");
    atk.applyAugment(aug, battle);

    // Give a lethal attack skill
    const lethalSkill = {
      name: "사이코브레이크",
      type: "에스퍼",
      stype: "catk",
      power: 9999,
      accuracy: 100,
      pp: 10,
      feature: {},
      skillEffectList: [],
    };
    atk.skill[1] = lethalSkill;
    atk.turn.useSkill = lethalSkill;
    battle.turn.atk = "player";
    battle.turn.def = "npc";
    battle.turn.atkSN = 1;

    expect(def.hp).toBe(def.maxHp);

    const logs = [];
    attackDamage(battle, (_bt, text) => logs.push(text));

    expect(def.faint).toBe(true);
    expect(atk.tempStatus.rank.atk).toBe(1);
    expect(atk.tempStatus.rank.catk).toBe(1);
    expect(atk.tempStatus.rank.speed).toBe(1);
    expect(atk.tempStatus.rank.def).toBe(0);
    expect(atk.tempStatus.rank.cdef).toBe(0);
    expect(logs.some((t) => t.includes("[증강 한 방이면 충분해]"))).toBe(true);
  });

  test("does not trigger if enemy was already below max HP", () => {
    const battle = createBattle(["뮤츠", "갸라도스", "럭키"], ["팬텀", "파르셀", "나인테일"]);
    const atk = battle.player;
    const def = battle.npc;
    def.item = "없음";
    def.abil = { name: "부유", feature: {} };
    def.hp = def.maxHp - 1;

    const aug = AUGMENT_LIST.find((a) => a.id === "oneShotIsEnough");
    atk.applyAugment(aug, battle);

    const lethalSkill = {
      name: "사이코브레이크",
      type: "에스퍼",
      stype: "catk",
      power: 9999,
      accuracy: 100,
      pp: 10,
      feature: {},
      skillEffectList: [],
    };
    atk.skill[1] = lethalSkill;
    atk.turn.useSkill = lethalSkill;
    battle.turn.atk = "player";
    battle.turn.def = "npc";
    battle.turn.atkSN = 1;

    const logs = [];
    attackDamage(battle, (_bt, text) => logs.push(text));

    expect(def.faint).toBe(true);
    expect(atk.tempStatus.rank.atk).toBe(0);
    expect(atk.tempStatus.rank.catk).toBe(0);
    expect(atk.tempStatus.rank.speed).toBe(0);
    expect(logs.some((t) => t.includes("[증강 한 방이면 충분해]"))).toBe(false);
  });
});
