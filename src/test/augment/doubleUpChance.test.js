import { createBattle } from "../../entity/Battle";
import { AUGMENT_LIST } from "../../entity/Augment/AugmentData";
import { afterSkillCheck } from "../../service/skillCheck/skillCheck";
import { damageCalculate } from "../../calc/damageCalculate";

const findAug = (id) => AUGMENT_LIST.find((a) => a.id === id);

test("doubleUpChance passes through protect with banner, skips accuracy miss, and doubles damage", () => {
  const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
  const doubleUp = findAug("doubleUpChance");
  battle.player.applyAugment(doubleUp, battle);

  battle.turn.atk = "player";
  battle.turn.def = "npc";
  battle.turn.atkSN = 1;
  battle.player.turn.useSkill = { ...battle.player.skill[1], accur: 0 }; // 명중률 0이어도 방어 관통 시 필중 처리
  battle.npc.turn.protect = true;

  const logs = [];
  const enqueue = (_, text, id) => logs.push({ text, id });

  const canProceed = afterSkillCheck(battle, enqueue);
  expect(canProceed).toBe(true);
  expect(battle.player.turn.doubleUpActive).toBe(true);
  expect(battle.npc.turn.protect).toBeNull();
  expect(logs.some((l) => l.id === "chk_double_up_chance" && l.text.includes("[증강 더블 업 찬스!]"))).toBe(true);

  const boostedDamage = damageCalculate(battle, null, { randNum: 100 });
  battle.player.turn.doubleUpActive = false;
  const normalDamage = damageCalculate(battle, null, { randNum: 100 });
  expect(boostedDamage).toBeGreaterThanOrEqual(normalDamage * 2 - 2);
});

test("doubleUpChance continues attack with 2x flag when a move misses", () => {
  const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
  battle.player.applyAugment(findAug("doubleUpChance"), battle);

  battle.turn.atk = "player";
  battle.turn.def = "npc";
  battle.turn.atkSN = 1;
  const randSpy = jest.spyOn(Math, "random").mockReturnValue(0.99); // 명중 90 기술 빗나감 유도
  try {
    battle.player.turn.useSkill = { ...battle.player.skill[1], accur: 90 };
    const logs = [];
    const enqueue = (_, text, id) => logs.push({ text, id });

    const canProceed = afterSkillCheck(battle, enqueue);
    expect(canProceed).toBe(true);
    expect(battle.player.turn.doubleUpActive).toBe(true);
    expect(battle.player.turn.jumpKickFail).toBeNull();
    expect(logs.map((l) => l.id)).toEqual(["chk_miss", "chk_double_up_chance"]);
  } finally {
    randSpy.mockRestore();
  }
});

test("doubleUpChance does not trigger on deterministic type immunity", () => {
  const battle = createBattle(["팬텀", "갸라도스", "럭키"], ["럭키", "파르셀", "나인테일"]);
  battle.player.applyAugment(findAug("doubleUpChance"), battle);

  battle.turn.atk = "player";
  battle.turn.def = "npc";
  battle.turn.atkSN = 1;
  battle.player.turn.useSkill = battle.player.skill[1]; // 고스트 기술 섀도볼 vs 노말 럭키

  const logs = [];
  const enqueue = (_, text, id) => logs.push({ text, id });

  const canProceed = afterSkillCheck(battle, enqueue);
  expect(canProceed).toBe(false);
  expect(battle.player.turn.doubleUpActive).toBeFalsy();
  expect(logs.some((l) => l.id === "chk_double_up_chance")).toBe(false);
});
