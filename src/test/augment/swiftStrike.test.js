import { createBattle } from "../../entity/Battle";
import { AUGMENT_LIST, getAugmentStatusModalText } from "../../entity/Augment/AugmentData";
import skillEffectSearch from "../../entity/Skill/SkillEffect";
import { attackDamage } from "../../service/damage/damage";
import { turnEnd } from "../../service/turnEnd";

describe("swiftStrike (질풍참)", () => {
  test("has expected metadata and initializes swiftStrikeTurns to ready on apply", () => {
    const aug = AUGMENT_LIST.find((a) => a.id === "swiftStrike");
    expect(aug).toBeDefined();
    expect(aug.name).toBe("질풍참");
    expect(aug.cost).toBe(5);

    const battle = createBattle(["뮤츠", "갸라도스", "럭키"], ["팬텀", "파르셀", "나인테일"]);
    const p = battle.player;
    expect(p.augment.swiftStrikeTurns).toBeNull();

    p.applyAugment(aug, battle);
    expect(p.agument.swiftStrikeTurns).toBe("ready");
    expect(p.augment.swiftStrikeTurns).toBe("ready");
    expect(p.swiftStrikeTurns).toBe("ready");
    expect(getAugmentStatusModalText(p.augments.find((a) => a.id === "swiftStrike"), p, battle)).toContain("사용 가능");
  });

  test("deals 70 fixed damage when ready, enters 3-turn cooldown, and ticks down 3 -> 2 -> 1 -> ready at turnEnd", () => {
    const aug = AUGMENT_LIST.find((a) => a.id === "swiftStrike");
    const battle = createBattle(["뮤츠", "갸라도스", "럭키"], ["팬텀", "파르셀", "나인테일"]);
    const atk = battle.player;
    const def = battle.npc;
    def.item = "없음";
    atk.item = "없음";
    atk.applyAugment(aug, battle);

    const skill = { name: "몸통박치기", type: "노말", stype: "atk", power: 40, accuracy: 100, pp: 35, feature: {}, skillEffectList: [] };
    atk.skill[1] = skill;
    atk.turn.useSkill = skill;
    battle.turn.atk = "player";
    battle.turn.def = "npc";
    battle.turn.atkSN = 1;

    const commonEffect = skillEffectSearch("공통");
    const hpBefore = def.hp;
    const logs = [];
    commonEffect(battle, (_bt, text) => logs.push(text));

    expect(hpBefore - def.hp).toBe(70);
    expect(atk.agument.swiftStrikeTurns).toBe(3);
    expect(logs.some((t) => t.includes("[증강 질풍참]"))).toBe(true);

    // While on cooldown, attacking does not deal extra 70 damage
    const hpDuringCd = def.hp;
    commonEffect(battle, () => {});
    expect(def.hp).toBe(hpDuringCd);

    // Turn 1 end: 3 -> 2
    turnEnd(battle, () => {});
    expect(atk.agument.swiftStrikeTurns).toBe(2);

    // Turn 2 end: 2 -> 1
    turnEnd(battle, () => {});
    expect(atk.agument.swiftStrikeTurns).toBe(1);

    // Turn 3 end: 1 -> ready
    turnEnd(battle, () => {});
    expect(atk.agument.swiftStrikeTurns).toBe("ready");
  });

  test("resets cooldown to ready when knocking out an enemy via attackDamage or via swiftStrike itself", () => {
    const aug = AUGMENT_LIST.find((a) => a.id === "swiftStrike");
    const battle = createBattle(["뮤츠", "갸라도스", "럭키"], ["팬텀", "파르셀", "나인테일"]);
    const atk = battle.player;
    const def = battle.npc;
    def.item = "없음";
    def.abil = { name: "부유", feature: {} };
    atk.applyAugment(aug, battle);

    // Simulate on cooldown (2 turns left) and kill enemy via attackDamage
    atk.agument.swiftStrikeTurns = 2;
    const lethalSkill = { name: "사이코브레이크", type: "에스퍼", stype: "catk", power: 9999, accuracy: 100, pp: 10, feature: {}, skillEffectList: [] };
    atk.skill[1] = lethalSkill;
    atk.turn.useSkill = lethalSkill;
    battle.turn.atk = "player";
    battle.turn.def = "npc";
    battle.turn.atkSN = 1;

    attackDamage(battle, () => {});
    expect(def.faint).toBe(true);
    expect(atk.agument.swiftStrikeTurns).toBe("ready");

    // Also test reset if swiftStrike's own 70 fixed damage finishes off the enemy
    const battle2 = createBattle(["뮤츠", "갸라도스", "럭키"], ["팬텀", "파르셀", "나인테일"]);
    const atk2 = battle2.player;
    const def2 = battle2.npc;
    def2.item = "없음";
    def2.hp = 50;
    atk2.applyAugment(aug, battle2);
    atk2.turn.useSkill = lethalSkill;
    battle2.turn.atk = "player";
    battle2.turn.def = "npc";

    skillEffectSearch("공통")(battle2, () => {});
    expect(def2.faint).toBe(true);
    expect(atk2.agument.swiftStrikeTurns).toBe("ready");
  });
});
