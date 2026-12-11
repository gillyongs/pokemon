import { createBattle } from "../../entity/Battle";
import { AUGMENT_LIST, getAugmentTopRightBadge, AUGMENT_TYPE, getAugmentType } from "../../entity/Augment/AugmentData";
import { attackDamage } from "../../service/damage/damage";
import { turnEnd } from "../../service/turnEnd";
import { damageCalculate } from "../../calc/damageCalculate";

const findAugment = (id) => AUGMENT_LIST.find((a) => a.id === id);

describe("timeRewind (시간역행 synergy)", () => {
  test("activates automatically from swiftStrike + oneShotIsEnough + ryuuYoWagaTekiWoKurae and has 시너지 badge", () => {
    const battle = createBattle(["뮤츠", "갸라도스", "럭키"], ["팬텀", "파르셀", "나인테일"]);
    const p = battle.player;

    p.applyAugment(findAugment("swiftStrike"), battle);
    p.applyAugment(findAugment("oneShotIsEnough"), battle);
    expect(p.hasAugment("timeRewind")).toBe(false);

    p.applyAugment(findAugment("ryuuYoWagaTekiWoKurae"), battle, { replaceSlot: 1 });
    expect(p.hasAugment("timeRewind")).toBe(true);
    expect(p.agument.timeRewindUsed).toBe(false);

    const syn = findAugment("timeRewind");
    expect(getAugmentType(syn)).toBe(AUGMENT_TYPE.SYNERGY);
    expect(getAugmentTopRightBadge(syn)).toEqual({ label: "시너지", variant: "yellow" });
    expect(getAugmentTopRightBadge(findAugment("swiftStrike"))).toEqual({ label: "시너지", variant: "blue" });
    expect(getAugmentTopRightBadge(findAugment("oneShotIsEnough"))).toEqual({ label: "시너지", variant: "blue" });
  });

  test("revives at full HP if knocked out before 3 turns, and only triggers once", () => {
    const battle = createBattle(["뮤츠", "갸라도스", "럭키"], ["팬텀", "파르셀", "나인테일"]);
    const def = battle.player;
    const atk = battle.npc;
    def.item = "없음";
    def.abil = { name: "부유", feature: {} };
    def.applyAugment(findAugment("timeRewind"), battle);

    // Less than 3 turns elapsed, currently injured
    def.hp = Math.max(10, def.maxHp - 100);

    const lethalSkill = { name: "섀도볼", type: "고스트", stype: "catk", power: 9999, accuracy: 100, pp: 15, feature: {}, skillEffectList: [] };
    atk.skill[1] = lethalSkill;
    atk.turn.useSkill = lethalSkill;
    battle.turn.atk = "npc";
    battle.turn.def = "player";
    battle.turn.atkSN = 1;

    const frames = [];
    attackDamage(battle, (bt, text) => frames.push({ text, hp: bt.player.hp }));

    expect(frames.length).toBeGreaterThanOrEqual(2);
    expect(frames[0].hp).toBe(0);
    const rewindFrame = frames.find((f) => f.text.includes("[시너지 시간역행]"));
    expect(rewindFrame).toBeDefined();
    expect(rewindFrame.hp).toBe(def.maxHp);
    expect(def.faint).toBeNull();
    expect(def.hp).toBe(def.maxHp);
    expect(def.agument.timeRewindUsed).toBe(true);

    // Second lethal hit -> actually faints
    attackDamage(battle, () => {});
    expect(def.faint).toBe(true);
    expect(def.hp).toBe(0);
  });

  test("rewinds to HP from 3 turns ago once 3+ turns have elapsed", () => {
    const battle = createBattle(["해피너스", "갸라도스", "럭키"], ["뮤츠", "파르셀", "나인테일"]);
    const def = battle.player;
    const atk = battle.npc;
    def.item = "없음";
    atk.item = "없음";
    def.abil = { name: "자연회복", feature: {} };
    def.o.hp = 500;
    def.hp = 500;
    def.applyAugment(findAugment("timeRewind"), battle);

    // Turn 1 end: HP = 420
    def.hp = 420;
    turnEnd(battle, () => {});
    // Turn 2 end: HP = 350
    def.hp = 350;
    turnEnd(battle, () => {});
    // Turn 3 end: HP = 260 -> now 3 turns elapsed; 3 turns ago (Turn 1 end) was 420
    def.hp = 260;
    turnEnd(battle, () => {});

    expect(def.agument.timeRewindTurns).toBe(3);
    expect(def.agument.timeRewindHp).toBe(420);

    // Turn 4: takes lethal hit -> rewinds to 420
    const lethalSkill = { name: "사이코브레이크", type: "에스퍼", stype: "catk", power: 9999, accuracy: 100, pp: 10, feature: {}, skillEffectList: [] };
    atk.skill[1] = lethalSkill;
    atk.turn.useSkill = lethalSkill;
    battle.turn.atk = "npc";
    battle.turn.def = "player";
    battle.turn.atkSN = 1;

    attackDamage(battle, () => {});
    expect(def.faint).toBeNull();
    expect(def.hp).toBe(420);
    expect(def.agument.timeRewindUsed).toBe(true);
  });

  test("boosts bug-type skill power/damage by 10%", () => {
    const battle = createBattle(["핫삼", "갸라도스", "럭키"], ["해피너스", "파르셀", "나인테일"]);
    const atk = battle.player;
    atk.item = "없음";
    battle.npc.item = "없음";
    const bugSkill = { name: "시저크로스", type: "벌레", stype: "atk", power: 80, accuracy: 100, pp: 15, feature: {}, skillEffectList: [] };
    atk.skill[1] = bugSkill;
    battle.turn.atk = "player";
    battle.turn.def = "npc";
    battle.turn.atkSN = 1;

    const spy = jest.spyOn(Math, "random").mockReturnValue(0.99);
    try {
      const baseDmg = damageCalculate(battle, null, true);
      atk.applyAugment(findAugment("timeRewind"), battle);
      const boostedDmg = damageCalculate(battle, null, true);

      expect(boostedDmg).toBe(Math.floor(baseDmg * 1.1));
      expect(atk.log.damage2).toContain("시간역행");
    } finally {
      spy.mockRestore();
    }
  });
});
