import { createBattle } from "../../entity/Battle";
import { AUGMENT_LIST } from "../../entity/Augment/AugmentData";
import { getAugmentedStat } from "../../calc/getStat";

test("waterOmotics (cost 7) buffs Water/Ice, giantSoldierOfStone (cost 7) buffs Rock/Ground, holyElfBlessing is unique per team", () => {
  const waterOmotics = AUGMENT_LIST.find((a) => a.id === "waterOmotics");
  const giantSoldierOfStone = AUGMENT_LIST.find((a) => a.id === "giantSoldierOfStone");
  const holyElfBlessing = AUGMENT_LIST.find((a) => a.id === "holyElfBlessing");

  expect(waterOmotics.cost).toBe(7);
  expect(giantSoldierOfStone.cost).toBe(7);
  expect(holyElfBlessing.cost).toBe(5);

  // waterOmotics: 갸라도스(물/비행), 얼음단일타입(얼음), 윈디(불꽃)
  const b1 = createBattle(["갸라도스", "팬텀", "윈디"], ["나인테일", "파르셀", "팬텀"]);
  const [gyarados, icePoke, arcanine] = [b1.player, b1.playerBench1, b1.playerBench2];
  icePoke.type1 = "얼음";
  icePoke.type2 = null;
  const baseDefIce = getAugmentedStat(icePoke, "def", b1);
  const baseDefArcanine = getAugmentedStat(arcanine, "def", b1);

  expect(waterOmotics.weight(icePoke, b1)).toBeGreaterThan(0);
  gyarados.applyAugment(waterOmotics, b1);

  expect(getAugmentedStat(icePoke, "def", b1)).toBe(baseDefIce + 200);
  expect(getAugmentedStat(arcanine, "def", b1)).toBe(baseDefArcanine);

  // giantSoldierOfStone: 바위단일타입(바위), 한카리아스(드래곤/땅), 윈디(불꽃)
  const b2 = createBattle(["갸라도스", "한카리아스", "윈디"], ["나인테일", "파르셀", "팬텀"]);
  const [rockPoke, garchomp, arcanine2] = [b2.player, b2.playerBench1, b2.playerBench2];
  rockPoke.type1 = "바위";
  rockPoke.type2 = null;
  const baseDefGarchomp = getAugmentedStat(garchomp, "def", b2);
  const baseDefArcanine2 = getAugmentedStat(arcanine2, "def", b2);

  expect(giantSoldierOfStone.weight(garchomp, b2)).toBeGreaterThan(0);
  rockPoke.applyAugment(giantSoldierOfStone, b2);

  expect(getAugmentedStat(garchomp, "def", b2)).toBe(baseDefGarchomp + 200);
  expect(getAugmentedStat(arcanine2, "def", b2)).toBe(baseDefArcanine2);

  // holyElfBlessing: 팀 내 보유 시 다른 팀원에게도 미등장
  expect(holyElfBlessing.isEligible(rockPoke, b2)).toBe(true);
  expect(holyElfBlessing.isEligible(garchomp, b2)).toBe(true);
  rockPoke.applyAugment(holyElfBlessing, b2);
  expect(holyElfBlessing.isEligible(rockPoke, b2)).toBe(false);
  expect(holyElfBlessing.isEligible(garchomp, b2)).toBe(false);
  expect(holyElfBlessing.isEligible(arcanine2, b2)).toBe(false);
});
