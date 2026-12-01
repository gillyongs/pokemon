import { getItemImageSrc } from "../entity/Item";
import { createBattle } from "../entity/Battle";
import skillList from "../entity/Skill/skillList";
import { damageCalculate } from "../calc/damageCalculate";
import { skillUse } from "../service/skillUse";

test("gem item images use the gem asset directory", () => {
  expect(getItemImageSrc("노말주얼")).toBe("/pokemon/img/item/gem/노말주얼.webp");
  expect(getItemImageSrc("강철주얼")).toBe("/pokemon/img/item/gem/강철주얼.webp");
});

test("normal gem boosts a normal attack and is consumed after use", () => {
  const battle = createBattle(["파르셀", "팬텀", "윈디"], ["한카리아스", "윈디", "갸라도스"]);
  const player = battle.player;
  const skill = { ...skillList.search("은혜갚기") };
  player.skill[1] = skill;
  player.turn.useSkill = skill;
  battle.turn.atk = "player";
  battle.turn.def = "npc";
  battle.turn.atkSN = 1;

  const normalDamage = damageCalculate(battle, null, { randNum: 100 });
  player.item = "노말주얼";
  const gemDamage = damageCalculate(battle, null, { randNum: 100 });

  expect(gemDamage).toBeGreaterThan(normalDamage);
  expect(gemDamage / normalDamage).toBeCloseTo(1.3, 1);

  const logs = [];
  skillUse(battle, (_bt, text) => logs.push(text));

  expect(logs).toContain("노말주얼은 은혜갚기의 위력을 강하게 했다!");
  expect(player.item).toBeNull();
});
