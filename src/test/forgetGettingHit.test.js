import { createBattle } from "../entity/Battle";
import { AUGMENT_LIST } from "../entity/Augment/AugmentData";
import { damageCalculate } from "../calc/damageCalculate";
import { attackDamage } from "../service/damage/damage";

describe("맞은 거 까먹기", () => {
  const augment = AUGMENT_LIST.find((entry) => entry.id === "forgetGettingHit");

  const createBattleWithAugment = () => {
    const battle = createBattle(["갸라도스", "팬텀", "윈디"], ["럭키", "파르셀", "나인테일"]);
    const attacker = battle.player;
    const defender = battle.npc;
    const skillSlot = [1, 2, 3, 4].find((slot) => {
      const skill = attacker.skill[slot];
      return skill && (skill.stype === "atk" || skill.stype === "catk");
    });
    const skill = attacker.skill[skillSlot];

    skill.power = 1;
    attacker.turn.useSkill = skill;
    attacker.turn.critical = false;
    battle.turn.atk = "player";
    battle.turn.def = "npc";
    battle.turn.atkSN = skillSlot;
    defender.applyAugment(augment, battle);

    return { battle, defender };
  };

  test("recovers 70% of actual HP damage received", () => {
    const { battle, defender } = createBattleWithAugment();
    const enqueue = jest.fn();
    const randomSpy = jest.spyOn(Math, "random").mockReturnValue(0.5);

    try {
      defender.hp = defender.maxHp;
      const hpBeforeHit = defender.hp;
      const damage = damageCalculate(battle, 0);
      const heal = Math.max(1, Math.floor(damage * 0.7));

      attackDamage(battle, enqueue, 0);

      expect(defender.hp).toBe(hpBeforeHit - damage + heal);
      expect(enqueue).toHaveBeenCalledWith(
        battle,
        expect.stringContaining("[증강 맞은 거 까먹기]"),
        "heal_recover",
      );
    } finally {
      randomSpy.mockRestore();
    }
  });

  test("recovers based on recentDamageGet even when a shield absorbs the hit", () => {
    const { battle, defender } = createBattleWithAugment();
    const enqueue = jest.fn();
    const randomSpy = jest.spyOn(Math, "random").mockReturnValue(0.5);

    try {
      const damage = damageCalculate(battle, 0);
      defender.addShield({ id: "testShield", amount: damage + 1 });
      defender.hp = defender.maxHp - 10;
      const hpBeforeHit = defender.hp;
      const heal = Math.max(1, Math.floor(damage * 0.7));

      attackDamage(battle, enqueue, 0);

      expect(defender.hp).toBe(hpBeforeHit + heal);
      expect(enqueue).toHaveBeenCalledWith(
        battle,
        expect.stringContaining("[증강 맞은 거 까먹기]"),
        "heal_recover",
      );
    } finally {
      randomSpy.mockRestore();
    }
  });

  test("is mutually exclusive with spirit visage in both ownership directions", () => {
    const spiritVisage = AUGMENT_LIST.find((entry) => entry.id === "spiritVisage");
    const firstBattle = createBattle(["갸라도스", "팬텀", "윈디"], ["럭키", "파르셀", "나인테일"]);
    const firstPokemon = firstBattle.player;
    const secondBattle = createBattle(["갸라도스", "팬텀", "윈디"], ["럭키", "파르셀", "나인테일"]);
    const secondPokemon = secondBattle.player;

    expect(augment.isEligible(firstPokemon, firstBattle)).toBe(true);
    firstPokemon.applyAugment(spiritVisage, firstBattle);
    expect(augment.isEligible(firstPokemon, firstBattle)).toBe(false);

    expect(spiritVisage.isEligible(secondPokemon, secondBattle)).toBe(true);
    secondPokemon.applyAugment(augment, secondBattle);
    expect(spiritVisage.isEligible(secondPokemon, secondBattle)).toBe(false);
  });

  test("is mutually exclusive with rescueHood in both ownership directions", () => {
    const rescueHood = AUGMENT_LIST.find((entry) => entry.id === "rescueHood");
    const firstBattle = createBattle(["럭키", "팬텀", "윈디"], ["갸라도스", "파르셀", "나인테일"]);
    const firstPokemon = firstBattle.player;
    const secondBattle = createBattle(["럭키", "팬텀", "윈디"], ["갸라도스", "파르셀", "나인테일"]);
    const secondPokemon = secondBattle.player;

    expect(augment.isEligible(firstPokemon, firstBattle)).toBe(true);
    firstPokemon.applyAugment(rescueHood, firstBattle);
    expect(augment.isEligible(firstPokemon, firstBattle)).toBe(false);

    expect(rescueHood.isEligible(secondPokemon, secondBattle)).toBe(true);
    secondPokemon.applyAugment(augment, secondBattle);
    expect(rescueHood.isEligible(secondPokemon, secondBattle)).toBe(false);
  });
});
