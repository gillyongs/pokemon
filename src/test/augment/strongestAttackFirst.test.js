import { createBattle } from "../../entity/Battle";
import { AUGMENT_LIST, getAugmentDisplayName, getAugmentScreenText } from "../../entity/Augment/AugmentData";
import { damageCalculate } from "../../calc/damageCalculate";
import skillList from "../../entity/Skill/skillList";

test("strongestAttackFirst doubles damage on battle turn 1 only", () => {
  const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
  const aug = AUGMENT_LIST.find((a) => a.id === "strongestAttackFirst");
  expect(aug).toBeDefined();
  expect(aug.cost).toBe(5);
  expect(aug.name).toBe("왜 다들 처음부터 강한 공격을 하지 않는지 모르겠다니까.");

  const team = [battle.player, battle.playerBench1, battle.playerBench2];
  expect(aug.isEligible(battle.player, battle, team, { isBattleStartAugment: true })).toBe(true);
  expect(aug.isEligible(battle.player, battle, team, { isBattleStartAugment: false })).toBe(false);
  expect(aug.isEligible(battle.playerBench1, battle, team, { isBattleStartAugment: true })).toBe(false);

  battle.turn.atk = "player";
  battle.turn.def = "npc";
  battle.turn.atkSN = 1;
  battle.player.turn.useSkill = skillList.search("폭포오르기");

  // 증강 미보유 1턴 데미지
  const baseTurn1 = damageCalculate(battle, null, { randNum: 100 });

  // 증강 보유 1턴 데미지 (2배)
  battle.player.applyAugment(aug, battle);
  const augTurn1 = damageCalculate(battle, null, { randNum: 100 });
  expect(augTurn1).toBeGreaterThan(baseTurn1);
  expect(Math.abs(augTurn1 - baseTurn1 * 2)).toBeLessThanOrEqual(2);

  // 2턴에는 배율 미적용
  battle.currentTurnCount = 2;
  const augTurn2 = damageCalculate(battle, null, { randNum: 100 });
  expect(augTurn2).toBe(baseTurn1);

  // 이름 표시 규칙: screenText는 항상 shortName, 로그/현황은 50자 이상일 때만 shortName
  expect(getAugmentScreenText(aug, battle.player)).toContain('"와! 샌즈!" 효과를 얻었다!');
  expect(getAugmentDisplayName(aug)).toBe("왜 다들 처음부터 강한 공격을 하지 않는지 모르겠다니까.");
  const ksanteAug = AUGMENT_LIST.find((a) => a.id === "ksante");
  expect(getAugmentDisplayName(ksanteAug)).toBe("그 긴거");
});
