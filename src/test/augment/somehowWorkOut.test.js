import { createBattle } from "../../entity/Battle";
import { AUGMENT_LIST, AUGMENT_SYNERGY_MAP, getBlockedAugmentIdsForPokemon } from "../../entity/Augment/AugmentData";
import { random, isEffectMiss, hasSomehowWorkOut } from "../../util/randomCheck";
import { criticalCalculate } from "../../calc/criticalCalculate";
import { speedCheck } from "../../calc/speedCheck";

test("somehowWorkOut synergy activates from 3 smallCuteCreature augments on one Pokemon and blocks teammates", () => {
  expect(AUGMENT_SYNERGY_MAP.somehowWorkOut).toEqual(["smallCuteCreature", "smallCuteCreature2", "smallCuteCreature3"]);

  const battle = createBattle(["갸라도스", "팬텀", "윈디"], ["나인테일", "파르셀", "윈디"]);
  const [p1, p2, p3] = [battle.player, battle.playerBench1, battle.playerBench2];
  const npc = battle.npc;

  const aug1 = AUGMENT_LIST.find((a) => a.id === "smallCuteCreature");
  const aug2 = AUGMENT_LIST.find((a) => a.id === "smallCuteCreature2");
  const aug3 = AUGMENT_LIST.find((a) => a.id === "smallCuteCreature3");

  // 순차 해금 조건: 동일 포켓몬(p1) 기준 1 -> 2 -> 3
  expect(aug1.isEligible(p1, battle)).toBe(true);
  expect(aug2.isEligible(p1, battle)).toBe(false);
  expect(aug3.isEligible(p1, battle)).toBe(false);

  p1.applyAugment(aug1, battle);
  expect(getBlockedAugmentIdsForPokemon(p2, battle).has("smallCuteCreature")).toBe(true);
  expect(getBlockedAugmentIdsForPokemon(p2, battle).has("smallCuteCreature2")).toBe(true);
  expect(getBlockedAugmentIdsForPokemon(p2, battle).has("smallCuteCreature3")).toBe(true);
  expect(aug2.isEligible(p1, battle)).toBe(true);
  expect(aug2.isEligible(p2, battle)).toBe(false);
  expect(aug3.isEligible(p1, battle)).toBe(false);

  p1.applyAugment(aug2, battle);
  expect(aug3.isEligible(p1, battle)).toBe(true);
  expect(aug3.isEligible(p3, battle)).toBe(false);
  expect(hasSomehowWorkOut(p1)).toBe(false);

  p1.applyAugment(aug3, battle);
  expect(getBlockedAugmentIdsForPokemon(p1, battle).has("smallCuteCreature3")).toBe(true);
  // 해당 증강(somehowWorkOut)을 직접 지닌 p1에게만 적용
  expect(hasSomehowWorkOut(p1)).toBe(true);
  expect(hasSomehowWorkOut(p2)).toBe(false);
  expect(hasSomehowWorkOut(p3)).toBe(false);
  expect(hasSomehowWorkOut(npc)).toBe(false);

  // 명중/부가효과/급소 100% (0%는 false, 상대방 공격 회피 X)
  for (let i = 0; i < 10; i++) {
    expect(random("-")).toBe(true);
    expect(random(70, p1)).toBe(true);
    expect(random(0, p1)).toBe(false);
    expect(isEffectMiss(10, p1)).toBe(false);
    expect(criticalCalculate(0, p1)).toBe(true);
  }

  // 스피드 동점 시 보유자(p1) 선공
  battle.player = p1;
  p1.stat.speed = 100;
  npc.stat.speed = 100;
  for (let i = 0; i < 10; i++) {
    expect(speedCheck(battle, () => {})).toBe("player");
  }
});
