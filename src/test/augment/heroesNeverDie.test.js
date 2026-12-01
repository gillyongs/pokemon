import { AUGMENT_LIST } from "../../entity/Augment/AugmentData";
import { createBattle } from "../../entity/Battle";

const heroesNeverDie = AUGMENT_LIST.find((augment) => augment.id === "heroesNeverDie");

test("heroesNeverDie appears only for the active Pokemon when an ally is fainted", () => {
  const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);

  expect(heroesNeverDie.isEligible(battle.player, battle)).toBe(false);
  expect(heroesNeverDie.weight(battle.player, battle)).toBe(0);

  battle.playerBench1.faint = true;
  battle.playerBench1.hp = 0;

  expect(heroesNeverDie.isEligible(battle.player, battle)).toBe(true);
  expect(heroesNeverDie.isEligible(battle.playerBench2, battle)).toBe(false);
  expect(heroesNeverDie.weight(battle.player, battle)).toBe(70);

  battle.playerBench2.faint = true;
  battle.playerBench2.hp = 0;
  expect(heroesNeverDie.weight(battle.player, battle)).toBe(140);
});

test("heroesNeverDie revives every fainted ally at half HP without persisting", () => {
  const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
  const faintedAllies = [battle.playerBench1, battle.playerBench2];
  faintedAllies.forEach((ally) => {
    ally.faint = true;
    ally.hp = 0;
  });
  const livingAllyHp = battle.player.hp;
  const messages = [];

  battle.player.applyAugment(heroesNeverDie, battle, {
    enqueue: (_battle, text) => messages.push(text),
  });

  faintedAllies.forEach((ally) => {
    expect(ally.faint).toBe(false);
    expect(ally.hp).toBe(Math.floor(ally.maxHp * 0.5));
  });
  expect(battle.player.hp).toBe(livingAllyHp);
  expect(battle.player.hasAugment("heroesNeverDie")).toBe(false);
  expect(messages).toHaveLength(2);
});
