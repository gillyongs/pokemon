import { getAugmentedStat } from "../calc/getStat";
import { createBattle } from "../entity/Battle";
import { AUGMENT_LIST, getAugmentType, isPermanentAugment } from "../entity/Augment/AugmentData";
import { NORMAL_AUGMENTS } from "../entity/Augment/list/normalAugments";
import { getSwordEnhanceBonusAtk, getSwordEnhanceProb } from "../entity/Augment/special/swordEnhance";
import { findAugmentById } from "../entity/Augment/util/augmentRegistry";

describe("검 강화하기", () => {
  test("is registered as a normal augment", () => {
    const augment = AUGMENT_LIST.find((entry) => entry.id === "swordEnhance");

    expect(NORMAL_AUGMENTS.some((entry) => entry.id === "swordEnhance")).toBe(true);
    expect(getAugmentType(augment)).toBe("normal");
    expect(isPermanentAugment(augment)).toBe(false);
  });

  test.each([
    [0, 100],
    [1, 200],
    [5, 600],
  ])("gives %s-level sword bonus %s", (level, bonus) => {
    expect(getSwordEnhanceBonusAtk(level)).toBe(bonus);
  });

  test.each([
    [0, 95],
    [1, 90],
    [2, 85],
    [3, 80],
    [19, 1],
  ])("uses a %s-level enhancement probability of %s%%", (level, probability) => {
    expect(getSwordEnhanceProb(level)).toBe(probability);
  });

  test("adds the configured bonus to attack and special attack", () => {
    const battle = createBattle(["파르셀", "팬텀", "윈디"], ["한카리아스", "윈디", "갸라도스"]);
    const pokemon = battle.player;
    const baseAttack = getAugmentedStat(pokemon, "atk", battle);
    const baseSpecialAttack = getAugmentedStat(pokemon, "catk", battle);

    pokemon.augments.push({
      ...findAugmentById("swordEnhance"),
      swordLevel: 2,
      swordBonusAtk: 300,
    });

    expect(getAugmentedStat(pokemon, "atk", battle)).toBe(baseAttack + 300);
    expect(getAugmentedStat(pokemon, "catk", battle)).toBe(baseSpecialAttack + 300);
  });
});
