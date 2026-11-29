import { createBattle } from "../../entity/Battle";
import { AUGMENT_LIST } from "../../entity/Augment/AugmentData";
import { getAugmentedStat } from "../../calc/getStat";

test("childrenOfDarkness boosts all stats by 1.5x normally and halves them in Sunny weather", () => {
  const battle = createBattle(["에이스번", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
  const aug = AUGMENT_LIST.find((a) => a.id === "childrenOfDarkness");
  expect(aug).toBeDefined();
  expect(aug.cost).toBe(3);

  const statKeys = ["atk", "def", "catk", "cdef", "speed"];
  const baseStats = Object.fromEntries(statKeys.map((k) => [k, getAugmentedStat(battle.player, k, battle)]));

  battle.player.applyAugment(aug, battle);

  // 일반 날씨: 모든 능력치 1.5배
  statKeys.forEach((k) => {
    expect(getAugmentedStat(battle.player, k, battle)).toBe(Math.round(baseStats[k] * 1.5));
  });

  // 쾌청 날씨: 모든 능력치 0.5배
  battle.field.weather.setWeatherOnBattle(battle, () => {}, battle.player, "쾌청", "");
  expect(battle.isSunny).toBe(true);
  statKeys.forEach((k) => {
    expect(getAugmentedStat(battle.player, k, battle)).toBe(Math.round(baseStats[k] * 0.5));
  });

  expect(aug.isEligible({ abil: { name: "가뭄" } })).toBe(false);
  expect(aug.isEligible({ abil: { name: "엽록소" } })).toBe(false);
  expect(aug.isEligible({ abil: { name: "선파워" } })).toBe(false);
  expect(aug.isEligible({ abil: { name: "선가드" } })).toBe(false);
  expect(aug.isEligible({ abil: { name: "맹화" } })).toBe(true);
});
