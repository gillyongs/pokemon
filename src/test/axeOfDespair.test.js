// npm test -- --watchAll=false src/test/axeOfDespair.test.js
import { createBattle } from "../entity/Battle";
import { getAugmentedStat } from "../calc/getStat";
import { getAugmentType, isPermanentAugment } from "../entity/Augment/AugmentData";
import { findAugmentById } from "../entity/Augment/util/augmentRegistry";

describe("데몬의 도끼", () => {
  test("provides +1000 attack for the current round without permanent carryover", () => {
    const battle = createBattle(["파르셀", "팬텀", "윈디"], ["한카리아스", "윈디", "갸라도스"]);
    const pokemon = battle.player;
    const augment = findAugmentById("axeOfDespair");
    const baseAttack = getAugmentedStat(pokemon, "atk", battle);
    pokemon.augments.push(augment);

    expect(augment.desc).toContain("이번 라운드 동안 1000");
    expect(augment.noCarryover).toBe(true);
    expect(getAugmentType(augment)).toBe("buff");
    expect(isPermanentAugment(augment)).toBe(false);
    expect(getAugmentedStat(pokemon, "atk", battle)).toBe(baseAttack + 1000);
  });
});
