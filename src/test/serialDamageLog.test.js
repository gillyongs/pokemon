import { createBattle } from "../entity/Battle";
import skillList from "../entity/Skill/skillList";
import { attackDamage } from "../service/damage/damage";

describe("serial vs single attack damage logs", () => {
  test("serial move logs per-hit crit/default and logs effectiveness once at the end", () => {
    const battle = createBattle(["파르셀", "팬텀", "윈디"], ["한카리아스", "윈디", "갸라도스"]);
    const icicleSpear = skillList.search("고드름침");
    const logs = [];
    const enqueue = (_bt, text) => logs.push(text);

    battle.turn.atk = "player";
    battle.turn.def = "npc";
    battle.turn.atkSN = 1;
    battle.player.turn.useSkill = { ...icicleSpear, power: 200 };

    // 1타: 급소 (생존)
    battle.npc.hp = battle.npc.maxHp;
    battle.player.turn.critical = true;
    attackDamage(battle, enqueue, 1, false);

    // 2타: 비급소 + 마지막 타격 (생존)
    battle.npc.hp = battle.npc.maxHp;
    battle.player.turn.critical = false;
    attackDamage(battle, enqueue, 2, true);

    expect(logs).toEqual([
      "(1타) 급소에 맞았다!",
      "(2타) 상대 한카리아스에게 데미지를 주었다!",
      "효과가 매우 굉장했다!",
    ]);
  });

  test("serial move KO on hit 1 logs hit text then effectiveness once before faint", () => {
    const battle = createBattle(["파르셀", "팬텀", "윈디"], ["한카리아스", "윈디", "갸라도스"]);
    const icicleSpear = skillList.search("고드름침");
    const logs = [];
    const enqueue = (_bt, text) => logs.push(text);

    battle.turn.atk = "player";
    battle.turn.def = "npc";
    battle.turn.atkSN = 1;
    battle.player.turn.useSkill = { ...icicleSpear, power: 200 };
    battle.npc.hp = 1;

    battle.player.turn.critical = false;
    attackDamage(battle, enqueue, 1, false);

    expect(logs.slice(0, 2)).toEqual([
      "(1타) 상대 한카리아스에게 데미지를 주었다!",
      "효과가 매우 굉장했다!",
    ]);
  });

  test("single-hit move logs effectiveness/crit or falls back to default damage text", () => {
    const battle = createBattle(["갸라도스", "팬텀", "윈디"], ["럭키", "윈디", "파르셀"]);
    const waterfall = skillList.search("폭포오르기");
    const logs = [];
    const enqueue = (_bt, text) => logs.push(text);

    battle.turn.atk = "player";
    battle.turn.def = "npc";
    battle.turn.atkSN = 1;
    battle.player.turn.useSkill = { ...waterfall };
    battle.npc.hp = battle.npc.maxHp;
    battle.player.turn.critical = false;

    attackDamage(battle, enqueue);

    expect(logs).toEqual(["상대 럭키에게 데미지를 주었다!"]);
  });

  test("serial move triggering Focus Sash keeps [아이템 기합의띠] badge prefix before (1타)", () => {
    const battle = createBattle(["파르셀", "팬텀", "윈디"], ["한카리아스", "윈디", "갸라도스"]);
    const icicleSpear = skillList.search("고드름침");
    const logs = [];
    const enqueue = (_bt, text) => logs.push(text);

    battle.turn.atk = "player";
    battle.turn.def = "npc";
    battle.turn.atkSN = 1;
    battle.player.turn.useSkill = { ...icicleSpear };
    battle.player.tempStatus.rank.atk = 6;
    battle.npc.item = "기합의띠";
    battle.npc.hp = battle.npc.maxHp;
    battle.player.turn.critical = false;

    attackDamage(battle, enqueue, 1, false);

    expect(logs[0]).toMatch(/^\[아이템 기합의띠\] \(1타\) /);
  });
});
