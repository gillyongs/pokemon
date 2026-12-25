import { createBattle } from "../entity/Battle";
import { AUGMENT_LIST, getAugmentDesc, getAugmentStatusModalText } from "../entity/Augment/AugmentData";
import { damageCalculate } from "../calc/damageCalculate";
import { getAugmentedStat } from "../calc/getStat";
import { getAugmentWeight } from "../entity/Augment/util/augmentRoll";
import { attackDamage } from "../service/damage/damage";

describe("모든 기술에 대한 적응", () => {
  const adaptAug = AUGMENT_LIST.find((entry) => entry.id === "adaptToAllSkills");

  const setupBattle = () => {
    const battle = createBattle(["갸라도스", "팬텀", "윈디"], ["럭키", "파르셀", "나인테일"]);
    const attacker = battle.player;
    const defender = battle.npc;
    const attackSlots = [1, 2, 3, 4].filter((slot) => {
      const sk = attacker.skill[slot];
      return sk && (sk.stype === "atk" || sk.stype === "catk");
    });

    defender.applyAugment(adaptAug, battle);
    return { battle, attacker, defender, attackSlots };
  };

  test("remembers hit skill and reduces subsequent damage from that skill by 90%", () => {
    const { battle, attacker, defender, attackSlots } = setupBattle();
    expect(attackSlots.length).toBeGreaterThanOrEqual(2);

    const firstSlot = attackSlots[0];
    const secondSlot = attackSlots[1];
    const firstSkill = attacker.skill[firstSlot];
    const secondSkill = attacker.skill[secondSlot];
    firstSkill.power = 100;
    secondSkill.power = 100;

    const enqueue = jest.fn();
    const randomSpy = jest.spyOn(Math, "random").mockReturnValue(0.5);

    try {
      // 1차 피격: 아직 기억 전이므로 원 데미지
      attacker.turn.useSkill = firstSkill;
      attacker.turn.critical = false;
      battle.turn.atk = "player";
      battle.turn.def = "npc";
      battle.turn.atkSN = firstSlot;

      defender.hp = defender.maxHp;
      const baseDamage = damageCalculate(battle, 0);
      attackDamage(battle, enqueue, 0);

      expect(defender.adaptedSkillNames).toContain(firstSkill.name);
      expect(enqueue).toHaveBeenCalledWith(
        battle,
        expect.stringContaining("[증강 모든 기술에 대한 적응]"),
        "adapt_skill_remember",
      );

      // 2차 피격 (같은 기술): 90% 감소 (damage1 단계 0.1배 + 고정 보정 +2 반영)
      defender.hp = defender.maxHp;
      const adaptedDamage = damageCalculate(battle, 0);
      expect(adaptedDamage).toBeGreaterThan(0);
      expect(adaptedDamage).toBeLessThanOrEqual(Math.ceil(baseDamage * 0.15));

      // 다른 기술은 감소하지 않음
      attacker.turn.useSkill = secondSkill;
      battle.turn.atkSN = secondSlot;
      const unadaptedDamage = damageCalculate(battle, 0);
      const baselineWithoutAug = (() => {
        const cleanBattle = createBattle(["갸라도스", "팬텀", "윈디"], ["럭키", "파르셀", "나인테일"]);
        const cleanSk = cleanBattle.player.skill[secondSlot];
        cleanSk.power = 100;
        cleanBattle.player.turn.useSkill = cleanSk;
        cleanBattle.player.turn.critical = false;
        cleanBattle.turn.atk = "player";
        cleanBattle.turn.def = "npc";
        cleanBattle.turn.atkSN = secondSlot;
        return damageCalculate(cleanBattle, 0);
      })();
      expect(unadaptedDamage).toBe(baselineWithoutAug);
    } finally {
      randomSpy.mockRestore();
    }
  });

  test("preserves remembered skills on carryover apply and updates statusModalText", () => {
    const battle = createBattle(["갸라도스", "팬텀", "윈디"], ["럭키", "파르셀", "나인테일"]);
    const pokemon = battle.player;
    pokemon.applyAugment(adaptAug, battle, {
      adaptedSkillNames: ["화염방사", "번개"],
    });

    expect(pokemon.adaptedSkillNames).toEqual(["화염방사", "번개"]);
    expect(getAugmentStatusModalText(adaptAug, pokemon, battle)).toContain("기억한 기술: 2개");
  });
});

describe("시들어버린 꽃의 마지막 미련", () => {
  const flowerAug = AUGMENT_LIST.find((entry) => entry.id === "witheredFlowerRegret");

  test("computes weight as owned augment count * 20", () => {
    const battle = createBattle(["갸라도스", "팬텀", "윈디"], ["럭키", "파르셀", "나인테일"]);
    const pokemon = battle.player;

    expect(getAugmentWeight(flowerAug, pokemon, battle)).toBe(0);

    const sampleAugs = ["doransBlade", "doransRing", "doransShield"].map((id) => AUGMENT_LIST.find((a) => a.id === id));
    sampleAugs.forEach((a) => pokemon.applyAugment(a, battle));

    expect(pokemon.augments.length).toBe(3);
    expect(getAugmentWeight(flowerAug, pokemon, battle)).toBe(60);
  });

  test("has no stat effect in the picked round and increases all stats by 90% per lost augment next round", () => {
    const battle = createBattle(["갸라도스", "팬텀", "윈디"], ["럭키", "파르셀", "나인테일"]);
    const pokemon = battle.player;
    const baseStats = {
      atk: getAugmentedStat(pokemon, "atk", battle),
      def: getAugmentedStat(pokemon, "def", battle),
      catk: getAugmentedStat(pokemon, "catk", battle),
      cdef: getAugmentedStat(pokemon, "cdef", battle),
      speed: getAugmentedStat(pokemon, "speed", battle),
    };

    // 1. 선택한 라운드: 아무 효과 없음 & 기존 설명 유지
    pokemon.applyAugment(flowerAug, battle);
    expect(getAugmentedStat(pokemon, "atk", battle)).toBe(baseStats.atk);
    expect(getAugmentedStat(pokemon, "def", battle)).toBe(baseStats.def);
    expect(getAugmentedStat(pokemon, "catk", battle)).toBe(baseStats.catk);
    expect(getAugmentedStat(pokemon, "cdef", battle)).toBe(baseStats.cdef);
    expect(getAugmentedStat(pokemon, "speed", battle)).toBe(baseStats.speed);
    expect(getAugmentDesc(flowerAug, pokemon)).toContain("다음 라운드 해당 포켓몬은 지닌 모든 증강을 잃습니다.");
    expect(getAugmentStatusModalText(flowerAug, pokemon, battle)).toContain("잃은 증강 하나 당 모든 능력치가 90% 상승합니다.");

    // 2. 다음 라운드(증강 3개 소실 -> 270% 증가)
    const nextBattle = createBattle(["갸라도스", "팬텀", "윈디"], ["럭키", "파르셀", "나인테일"]);
    const nextPokemon = nextBattle.player;
    nextPokemon.applyAugment(flowerAug, nextBattle, {
      witheredFlowerActivated: true,
      witheredFlowerBonusPct: 270,
      isCarryover: true,
    });

    expect(getAugmentedStat(nextPokemon, "atk", nextBattle)).toBe(Math.round(baseStats.atk * 3.7));
    expect(getAugmentedStat(nextPokemon, "def", nextBattle)).toBe(Math.round(baseStats.def * 3.7));
    expect(getAugmentedStat(nextPokemon, "catk", nextBattle)).toBe(Math.round(baseStats.catk * 3.7));
    expect(getAugmentedStat(nextPokemon, "cdef", nextBattle)).toBe(Math.round(baseStats.cdef * 3.7));
    expect(getAugmentedStat(nextPokemon, "speed", nextBattle)).toBe(Math.round(baseStats.speed * 3.7));
    expect(getAugmentDesc(flowerAug, nextPokemon)).toBe("해당 포켓몬의 모든 능력치가 270% 증가합니다.");
    expect(getAugmentStatusModalText(flowerAug, nextPokemon, nextBattle)).toBe("해당 포켓몬의 모든 능력치가 270% 증가합니다.");
  });
});
