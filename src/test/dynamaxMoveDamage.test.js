import { createBattle } from "../entity/Battle";
import skillList from "../entity/Skill/skillList";
import { damageCalculate } from "../calc/damageCalculate";

test.each(["거수참", "거수탄", "다이맥스포"])("%s doubles damage against a Dynamax target", (skillName) => {
  const battle = createBattle(["파르셀", "팬텀", "윈디"], ["한카리아스", "윈디", "갸라도스"]);
  const skill = { ...skillList.search(skillName) };
  const attacker = battle.player;
  const defender = battle.npc;

  expect(skill.feature.doubleDamageToDynamax).toBe(true);

  attacker.skill[1] = skill;
  attacker.item = null;
  attacker.turn.useSkill = skill;
  battle.turn.atk = "player";
  battle.turn.def = "npc";
  battle.turn.atkSN = 1;

  const normalDamage = damageCalculate(battle, null, { randNum: 100 });
  defender.tempStatus.dynamax = 3;
  const dynamaxDamage = damageCalculate(battle, null, { randNum: 100 });

  expect(dynamaxDamage).toBeGreaterThan(normalDamage);
  expect(dynamaxDamage / normalDamage).toBeCloseTo(2, 1);
});
