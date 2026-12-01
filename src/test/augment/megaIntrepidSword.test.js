import { createBattle } from "../../entity/Battle";
import { applyAbilityEffects } from "../../entity/Ability";
import { AUGMENT_LIST } from "../../entity/Augment/AugmentData";

test("mega intrepid sword is Drilavleite-only and triggers once after Mega Evolution", () => {
  const battle = createBattle([{ sampleName: "드닐레이브", item: "드닐레이브나이트" }, "팬텀", "윈디"], ["한카리아스", "윈디", "갸라도스"]);
  const pokemon = battle.player;
  const augment = AUGMENT_LIST.find((entry) => entry.id === "megaIntrepidSword");
  const existingAugment = AUGMENT_LIST.find((entry) => entry.id === "intrepidSword");
  const logs = [];
  const enqueue = (_battle, text) => logs.push(text);

  expect(augment).toBeDefined();
  expect(existingAugment).toBeDefined();
  expect(augment.name).toBe("불요의 검");
  expect(existingAugment.name).toBe(augment.name);
  expect(existingAugment.id).not.toBe(augment.id);
  expect(augment.cost).toBe(0);
  expect(augment.isEligible(pokemon)).toBe(true);

  battle.playerBench1.item = "드닐레이브나이트";
  expect(augment.isEligible(battle.playerBench1)).toBe(false);

  pokemon.item = "생명의구슬";
  expect(augment.isEligible(pokemon)).toBe(false);
  pokemon.item = "드닐레이브나이트";

  pokemon.applyAugment(augment, battle);
  expect(pokemon.megaData.abil).toBe("불요의검");

  applyAbilityEffects(battle, "player", enqueue);
  expect(pokemon.tempStatus.rank.atk).toBe(0);

  pokemon.megaEvolve(battle, enqueue);
  expect(pokemon.isMega).toBe(true);
  expect(pokemon.uniqueKey).toBe("0998-m");
  expect(pokemon.img_id).toBe("0998-b");
  expect(pokemon.abil.name).toBe("불요의검");
  expect(pokemon.tempStatus.rank.atk).toBe(1);
  expect(augment.isEligible(pokemon)).toBe(false);

  applyAbilityEffects(battle, "player", enqueue);
  expect(pokemon.tempStatus.rank.atk).toBe(1);
  expect(logs).toContain("[특성 불요의검] 드닐레이브의 공격이 올라갔다!");
});

test("Mega Drilavle keeps its default sprite without the augment", () => {
  const battle = createBattle([{ sampleName: "드닐레이브", item: "드닐레이브나이트" }, "팬텀", "윈디"], ["한카리아스", "윈디", "갸라도스"]);
  const pokemon = battle.player;

  pokemon.megaEvolve(battle, () => {});

  expect(pokemon.uniqueKey).toBe("0998-m");
  expect(pokemon.img_id).toBeNull();
});
