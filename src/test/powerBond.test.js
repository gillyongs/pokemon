import { getAugmentedStat } from "../calc/getStat";
import { createBattle } from "../entity/Battle";
import { AUGMENT_LIST } from "../entity/Augment/AugmentData";

const powerBond = AUGMENT_LIST.find((augment) => augment.id === "powerBond");

describe("파워 본드", () => {
  test.each([
    [3, "atk"],
    [3, "catk"],
    [3, "speed"],
  ])("applies a %sx multiplier to %s for Steel Pokemon", (multiplier, statKey) => {
    const battle = createBattle(["파르셀", "팬텀", "윈디"], ["한카리아스", "윈디", "갸라도스"]);
    const pokemon = battle.player;
    pokemon.type1 = "강철";
    const baseStat = getAugmentedStat(pokemon, statKey, battle);

    pokemon.augments.push(powerBond);

    expect(getAugmentedStat(pokemon, statKey, battle)).toBe(Math.round(baseStat * multiplier));
  });

  test.each(["def", "cdef"])("halves %s for Steel Pokemon", (statKey) => {
    const battle = createBattle(["파르셀", "팬텀", "윈디"], ["한카리아스", "윈디", "갸라도스"]);
    const pokemon = battle.player;
    pokemon.type1 = "강철";
    const baseStat = getAugmentedStat(pokemon, statKey, battle);

    pokemon.augments.push(powerBond);

    expect(getAugmentedStat(pokemon, statKey, battle)).toBe(Math.max(1, Math.floor(baseStat / 2)));
  });

  test("does not boost non-Steel Pokemon", () => {
    const battle = createBattle(["파르셀", "팬텀", "윈디"], ["한카리아스", "윈디", "갸라도스"]);
    const pokemon = battle.player;
    const baseStats = ["atk", "catk", "speed"].map((statKey) => getAugmentedStat(pokemon, statKey, battle));
    pokemon.augments.push(powerBond);

    ["atk", "catk", "speed"].forEach((statKey, index) => {
      expect(getAugmentedStat(pokemon, statKey, battle)).toBe(baseStats[index]);
    });
  });
});
