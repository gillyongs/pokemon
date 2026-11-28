import { createBattle } from "../../entity/Battle";
import { AUGMENT_LIST, AUGMENT_SYNERGY_MAP } from "../../entity/Augment/AugmentData";
import { getAugmentedStat } from "../../calc/getStat";
import { turnEnd } from "../../service/turnEnd";

test("temmieArmor synergy activates from 3 augments, boosts stats, heals 10 HP, and annoyingDog requires both prerequisites", () => {
  const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
  const p = battle.player;

  const firstStrike = AUGMENT_LIST.find((a) => a.id === "strongestAttackFirst");
  const refused = AUGMENT_LIST.find((a) => a.id === "butItRefused");
  const dog = AUGMENT_LIST.find((a) => a.id === "annoyingDog");

  expect(AUGMENT_SYNERGY_MAP.temmieArmor).toEqual(["strongestAttackFirst", "butItRefused", "annoyingDog"]);
  expect(dog.isEligible(p)).toBe(false);

  p.applyAugment(firstStrike, battle);
  expect(dog.isEligible(p)).toBe(false);

  p.applyAugment(refused, battle);
  expect(dog.isEligible(p)).toBe(true);

  const baseAtk = getAugmentedStat(p, "atk", battle);
  const baseDef = getAugmentedStat(p, "def", battle);
  const baseCatk = getAugmentedStat(p, "catk", battle);
  const baseCdef = getAugmentedStat(p, "cdef", battle);

  p.applyAugment(dog, battle);
  expect(p.hasAugment("temmieArmor")).toBe(true);

  expect(getAugmentedStat(p, "atk", battle)).toBe(baseAtk + 100);
  expect(getAugmentedStat(p, "catk", battle)).toBe(baseCatk + 100);
  expect(getAugmentedStat(p, "def", battle)).toBe(baseDef + 200);
  expect(getAugmentedStat(p, "cdef", battle)).toBe(baseCdef + 200);

  p.hp = p.maxHp - 30;
  const logs = [];
  turnEnd(battle, (_, text, id) => logs.push({ text, id }));
  expect(p.hp).toBe(p.maxHp - 20);
  expect(logs.some((l) => l.text.includes("[증강 테미 갑빠옷!!!]"))).toBe(true);
});
