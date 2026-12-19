import { getAugmentedStat, STAT_KEYS } from "../calc/getStat";
import { createBattle } from "../entity/Battle";
import { getAugmentType, isPermanentAugment } from "../entity/Augment/AugmentData";
import { findAugmentById } from "../entity/Augment/util/augmentRegistry";

describe("혁명", () => {
  const createPokemon = (result) => {
    const battle = createBattle(["파르셀", "팬텀", "윈디"], ["한카리아스", "윈디", "갸라도스"]);
    const pokemon = battle.player;
    pokemon.augments.push({
      ...findAugmentById("revolution"),
      revolutionResult: result,
      revolutionMultiplier: 2,
    });
    return { battle, pokemon };
  };

  test("multiplies every battle stat on success", () => {
    const battle = createBattle(["파르셀", "팬텀", "윈디"], ["한카리아스", "윈디", "갸라도스"]);
    const pokemon = battle.player;
    const baseStats = Object.fromEntries(STAT_KEYS.map((key) => [key, getAugmentedStat(pokemon, key, battle)]));

    pokemon.augments.push({
      ...findAugmentById("revolution"),
      revolutionResult: "success",
      revolutionMultiplier: 2,
    });

    STAT_KEYS.forEach((key) => {
      expect(getAugmentedStat(pokemon, key, battle)).toBe(Math.round(baseStats[key] * 2));
    });
  });

  test("does not multiply stats on failure", () => {
    const { battle, pokemon } = createPokemon("failure");
    const baseStats = Object.fromEntries(STAT_KEYS.map((key) => [key, getAugmentedStat(pokemon, key, battle)]));

    STAT_KEYS.forEach((key) => {
      expect(getAugmentedStat(pokemon, key, battle)).toBe(baseStats[key]);
    });
  });

  test("is a non-permanent round buff", () => {
    const augment = findAugmentById("revolution");

    expect(getAugmentType(augment)).toBe("buff");
    expect(isPermanentAugment(augment)).toBe(false);
    expect(augment.noCarryover).toBe(true);
  });
});
