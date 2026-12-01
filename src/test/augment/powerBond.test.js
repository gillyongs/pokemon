import { createBattle } from "../../entity/Battle";
import { AUGMENT_LIST, deleted_augment, getBlockedAugmentIdsForPokemon } from "../../entity/Augment/AugmentData";
import { getAugmentedStat } from "../../calc/getStat";
import { skillUse } from "../../service/skillUse";
import skillList from "../../entity/Skill/skillList";

test("powerBond (cost 5, Steel-only) applies 2x atk/catk and 0.5x def/cdef to all allied Steel Pokemon", () => {
  const battle = createBattle(["메타그로스", "무장조", "갸라도스"], ["윈디", "파르셀", "나인테일"]);
  const aug = AUGMENT_LIST.find((a) => a.id === "powerBond");
  expect(aug).toBeDefined();
  expect(aug.name).toBe("파워 본드");
  expect(aug.cost).toBe(5);
  expect(aug.isEligible(battle.player)).toBe(true);
  expect(aug.isEligible(battle.playerBench2)).toBe(false);

  const p = battle.player;
  const allySteel = battle.playerBench1;
  const allyNonSteel = battle.playerBench2;

  const baseAtk = getAugmentedStat(p, "atk", battle);
  const baseCatk = getAugmentedStat(p, "catk", battle);
  const baseDef = getAugmentedStat(p, "def", battle);
  const baseCdef = getAugmentedStat(p, "cdef", battle);

  const allySteelBaseAtk = getAugmentedStat(allySteel, "atk", battle);
  const allySteelBaseDef = getAugmentedStat(allySteel, "def", battle);
  const allyNonSteelBaseAtk = getAugmentedStat(allyNonSteel, "atk", battle);
  const allyNonSteelBaseDef = getAugmentedStat(allyNonSteel, "def", battle);

  p.applyAugment(aug, battle);

  expect(getBlockedAugmentIdsForPokemon(allySteel, battle).has("powerBond")).toBe(true);

  expect(getAugmentedStat(p, "atk", battle)).toBe(Math.round(baseAtk * 2));
  expect(getAugmentedStat(p, "catk", battle)).toBe(Math.round(baseCatk * 2));
  expect(getAugmentedStat(p, "def", battle)).toBe(Math.max(1, Math.floor(baseDef / 2)));
  expect(getAugmentedStat(p, "cdef", battle)).toBe(Math.max(1, Math.floor(baseCdef / 2)));

  expect(getAugmentedStat(allySteel, "atk", battle)).toBe(Math.round(allySteelBaseAtk * 2));
  expect(getAugmentedStat(allySteel, "def", battle)).toBe(Math.max(1, Math.floor(allySteelBaseDef / 2)));

  expect(getAugmentedStat(allyNonSteel, "atk", battle)).toBe(allyNonSteelBaseAtk);
  expect(getAugmentedStat(allyNonSteel, "def", battle)).toBe(allyNonSteelBaseDef);
});

test("futureFusion (cost 5) scales atk/catk/speed by 1 + 0.5*n per Steel/Dragon ally without def/cdef penalty", () => {
  const battle = createBattle(["갸라도스", "한카리아스", "메타그로스"], ["윈디", "파르셀", "나인테일"]);
  const aug = AUGMENT_LIST.find((a) => a.id === "futureFusion");
  expect(aug).toBeDefined();
  expect(aug.name).toBe("미래융합－퓨처 퓨전");
  expect(aug.cost).toBe(5);
  expect(aug.isEligible(battle.player, battle)).toBe(true);

  const p = battle.player;
  const baseAtk = getAugmentedStat(p, "atk", battle);
  const baseDef = getAugmentedStat(p, "def", battle);
  const baseCdef = getAugmentedStat(p, "cdef", battle);
  const baseSpeed = getAugmentedStat(p, "speed", battle);

  // 2 Steel/Dragon allies (한카리아스: 드래곤, 메타그로스: 강철) -> 2.0x atk/catk/speed, def/cdef unchanged
  p.applyAugment(aug, battle);
  expect(getAugmentedStat(p, "atk", battle)).toBe(Math.round(baseAtk * 2));
  expect(getAugmentedStat(p, "speed", battle)).toBe(Math.round(baseSpeed * 2));
  expect(getAugmentedStat(p, "def", battle)).toBe(baseDef);
  expect(getAugmentedStat(p, "cdef", battle)).toBe(baseCdef);
});

test("limiterRemoval (cost 5) doubles atk/catk (not speed) and deals 45% maxHp recoil", () => {
  const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["럭키", "윈디", "파르셀"]);
  const aug = AUGMENT_LIST.find((a) => a.id === "limiterRemoval");
  expect(aug).toBeDefined();
  expect(aug.cost).toBe(5);

  const baseAtk = getAugmentedStat(battle.player, "atk", battle);
  const baseCatk = getAugmentedStat(battle.player, "catk", battle);
  const baseSpeed = getAugmentedStat(battle.player, "speed", battle);

  battle.player.applyAugment(aug, battle);
  expect(getAugmentedStat(battle.player, "atk", battle)).toBe(Math.round(baseAtk * 2));
  expect(getAugmentedStat(battle.player, "catk", battle)).toBe(Math.round(baseCatk * 2));
  expect(getAugmentedStat(battle.player, "speed", battle)).toBe(baseSpeed);

  battle.turn.atk = "player";
  battle.turn.def = "npc";
  battle.turn.atkSN = 1;
  battle.turn.fastActUser = "player";
  battle.player.skill[1] = { ...skillList.search("폭포오르기") };
  battle.player.turn.useSkill = battle.player.skill[1];

  const startHp = battle.player.hp;
  skillUse(battle, () => {});
  expect(startHp - battle.player.hp).toBe(Math.max(1, Math.floor(battle.player.maxHp * 0.45)));
});

test("gworenda has cost 5 and cyberneticFusionSupport is moved to deleted_augment", () => {
  const gworenda = AUGMENT_LIST.find((a) => a.id === "gworenda");
  expect(gworenda).toBeDefined();
  expect(gworenda.cost).toBe(5);

  expect(AUGMENT_LIST.some((a) => a.id === "cyberneticFusionSupport")).toBe(false);
  expect(deleted_augment.some((a) => a.id === "cyberneticFusionSupport")).toBe(true);
});

test("finalFusion synergy triggers when 3 of powerBond, limiterRemoval, futureFusion, gworenda are acquired", () => {
  const battle = createBattle(["메타그로스", "무장조", "갸라도스"], ["윈디", "파르셀", "나인테일"]);
  const p = battle.player;
  p.applyAugment("powerBond", battle);
  p.applyAugment("limiterRemoval", battle);
  expect(p.hasAugment("finalFusion")).toBe(false);
  p.applyAugment("futureFusion", battle);
  expect(p.hasAugment("finalFusion")).toBe(true);

  // When fainted by opponent's attack, deals damage equal to defender's atk stat
  const atkBattle = createBattle(["갸라도스", "팬텀", "럭키"], ["메타그로스", "무장조", "윈디"]);
  const def = atkBattle.npc;
  def.applyAugment("powerBond", atkBattle);
  def.applyAugment("limiterRemoval", atkBattle);
  def.applyAugment("futureFusion", atkBattle);
  expect(def.hasAugment("finalFusion")).toBe(true);

  const expectedFinalDamage = getAugmentedStat(def, "atk", atkBattle);
  def.hp = 1;
  atkBattle.turn.atk = "player";
  atkBattle.turn.def = "npc";
  atkBattle.turn.atkSN = 1;
  atkBattle.turn.fastActUser = "player";
  atkBattle.player.skill[1] = { ...skillList.search("폭포오르기") };
  atkBattle.player.turn.useSkill = atkBattle.player.skill[1];
  const attackerStartHp = atkBattle.player.hp;
  const logs = [];
  skillUse(atkBattle, (_bt, text) => logs.push(text));
  expect(def.faint).toBe(true);
  expect(atkBattle.player.faint).toBe(true);
  expect(attackerStartHp - atkBattle.player.hp).toBe(Math.min(attackerStartHp, expectedFinalDamage));
  expect(logs.some((t) => t.includes("결전융합-파이널 퓨전"))).toBe(true);
});
