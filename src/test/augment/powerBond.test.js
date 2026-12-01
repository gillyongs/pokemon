import { createBattle } from "../../entity/Battle";
import { AUGMENT_LIST } from "../../entity/Augment/AugmentData";
import { getAugmentedStat } from "../../calc/getStat";

test("powerBond (cost 3) doubles atk/catk and halves def/cdef", () => {
  const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
  const aug = AUGMENT_LIST.find((a) => a.id === "powerBond");
  expect(aug).toBeDefined();
  expect(aug.name).toBe("파워본드");
  expect(aug.cost).toBe(3);

  const p = battle.player;
  const baseAtk = getAugmentedStat(p, "atk", battle);
  const baseCatk = getAugmentedStat(p, "catk", battle);
  const baseDef = getAugmentedStat(p, "def", battle);
  const baseCdef = getAugmentedStat(p, "cdef", battle);
  const baseSpeed = getAugmentedStat(p, "speed", battle);

  p.applyAugment(aug, battle);

  expect(getAugmentedStat(p, "atk", battle)).toBe(Math.round(baseAtk * 2));
  expect(getAugmentedStat(p, "catk", battle)).toBe(Math.round(baseCatk * 2));
  expect(getAugmentedStat(p, "def", battle)).toBe(Math.max(1, Math.floor(baseDef / 2)));
  expect(getAugmentedStat(p, "cdef", battle)).toBe(Math.max(1, Math.floor(baseCdef / 2)));
  expect(getAugmentedStat(p, "speed", battle)).toBe(baseSpeed);
});
