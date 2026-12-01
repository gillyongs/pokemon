import { createBattle } from "../entity/Battle";
import skillList from "../entity/Skill/skillList";
import { npcChoice } from "../npc/npc";
import { skillFailCheck } from "../service/skillCheck/skillFailCheck";

test("NPC evaluates attacks after the previous turn's Protect state is reset", () => {
  const battle = createBattle(["파르셀", "팬텀", "윈디"], ["한카리아스", "윈디", "갸라도스"]);
  const attacks = ["지진", "드래곤클로", "깨물어부수기", "스톤에지"];

  attacks.forEach((name, index) => {
    battle.npc.o.skill[index + 1] = { ...skillList.search(name) };
  });
  battle.player.turn.protect = true;
  battle.turn.turnEnd = true;

  expect(skillFailCheck(battle, "npc", "지진")).toBe(false);

  const choice = npcChoice(battle);

  expect([1, 2, 3, 4]).toContain(choice);
  expect(battle.player.turn.protect).toBe(true);
});
