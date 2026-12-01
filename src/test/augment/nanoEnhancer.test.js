import { AUGMENT_LIST, MUTUALLY_EXCLUSIVE_MAP } from "../../entity/Augment/AugmentData";
import { createBattle } from "../../entity/Battle";
import skillList from "../../entity/Skill/skillList";
import { damageCalculate } from "../../calc/damageCalculate";
import { switchPokemon } from "../../service/switch";
import { turnEnd } from "../../service/turnEnd";
import { resolveTriggerBanner } from "../../util/triggerBannerResolver";

const nanoEnhancer = AUGMENT_LIST.find((augment) => augment.id === "nanoEnhancer");

test("nanoEnhancer applies to the active Pokemon, heals 250 HP, and lasts eight turns", () => {
  const battle = createBattle(["럭키", "팬텀", "갸라도스"], ["윈디", "파르셀", "나인테일"]);
  battle.player.hp = 20;
  const expectedHp = Math.min(battle.player.maxHp, 270);

  expect(nanoEnhancer.isEligible(battle.player, battle)).toBe(true);
  expect(nanoEnhancer.isEligible(battle.playerBench1, battle)).toBe(false);

  battle.player.applyAugment(nanoEnhancer, battle);

  expect(battle.player.hp).toBe(expectedHp);
  expect(battle.player.tempStatus.nanoEnhancerTurns).toBe(8);
  expect(battle.player.hasAugment("nanoEnhancer")).toBe(true);

  const cappedBattle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
  cappedBattle.player.hp = cappedBattle.player.maxHp - 50;
  nanoEnhancer.onApply(cappedBattle.player, cappedBattle);
  expect(cappedBattle.player.hp).toBe(cappedBattle.player.maxHp);
});

test("nanoEnhancer trigger banner uses the selected Pokemon's side", () => {
  const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
  const resolved = resolveTriggerBanner(battle, "[증강 나노강화제] 갸라도스는 나노강화 효과를 받았다!", "bs_aug_gain", {
    triggerPokemon: battle.player,
  });

  expect(resolved.triggerBanner).toMatchObject({
    side: "player",
    category: "augment",
    pokemonName: battle.player.baseName,
    augmentId: "nanoEnhancer",
  });
});

test("nanoEnhancer boosts formula-based damage, halves damage taken, and skips fixed damage", () => {
  const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
  battle.player.skill[1] = { ...skillList.search("탁쳐서떨구기") };
  battle.turn.atk = "player";
  battle.turn.def = "npc";
  battle.turn.atkSN = 1;
  const baseDamage = damageCalculate(battle, null, { randNum: 100 });

  battle.player.tempStatus.nanoEnhancerTurns = 8;
  const enhancedDamage = damageCalculate(battle, null, { randNum: 100 });
  expect(enhancedDamage).toBe(Math.floor(baseDamage * 1.5));

  battle.player.skill[1] = { ...skillList.search("지구던지기") };
  battle.player.tempStatus.nanoEnhancerTurns = null;
  const baseFixedDamage = damageCalculate(battle, null, { randNum: 100 });
  battle.player.tempStatus.nanoEnhancerTurns = 8;
  const enhancedFixedDamage = damageCalculate(battle, null, { randNum: 100 });
  expect(enhancedFixedDamage).toBe(baseFixedDamage);

  battle.player.skill[1] = { ...skillList.search("탁쳐서떨구기") };
  battle.npc.skill[1] = { ...skillList.search("탁쳐서떨구기") };
  battle.turn.atk = "npc";
  battle.turn.def = "player";
  battle.player.tempStatus.nanoEnhancerTurns = null;
  const baseIncomingDamage = damageCalculate(battle, null, { randNum: 100 });
  battle.player.tempStatus.nanoEnhancerTurns = 8;
  const reducedIncomingDamage = damageCalculate(battle, null, { randNum: 100 });
  expect(reducedIncomingDamage / baseIncomingDamage).toBeCloseTo(0.5, 1);
});

test("nanoEnhancer resets on switch and expires after eight turns", () => {
  const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
  battle.player.tempStatus.nanoEnhancerTurns = 8;
  switchPokemon(battle, "player", "playerBench1");
  expect(battle.playerBench1.tempStatus.nanoEnhancerTurns).toBeNull();

  battle.player.tempStatus.nanoEnhancerTurns = 8;
  for (let turn = 0; turn < 8; turn += 1) {
    turnEnd(battle, () => {});
  }
  expect(battle.player.tempStatus.nanoEnhancerTurns).toBeNull();
});

const youArePoweredUp = AUGMENT_LIST.find((augment) => augment.id === "youArePoweredUp");

test("youArePoweredUp heals 250 HP and grants permanent 1.5x outgoing / 0.5x incoming damage across turns and switches", () => {
  const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
  const bench = battle.playerBench1;
  bench.hp = 20;
  const expectedHp = Math.min(bench.maxHp, 270);

  expect(youArePoweredUp).toBeDefined();
  expect(youArePoweredUp.cost).toBe("-");
  expect(youArePoweredUp.buf).toBe(true);
  expect(youArePoweredUp.noCarryover).toBe(true);
  expect(youArePoweredUp.isEligible(battle.player, battle)).toBe(true);
  expect(youArePoweredUp.isEligible(battle.playerBench1, battle)).toBe(false);
  expect(MUTUALLY_EXCLUSIVE_MAP.nanoEnhancer?.has("youArePoweredUp")).toBe(true);
  expect(MUTUALLY_EXCLUSIVE_MAP.youArePoweredUp?.has("nanoEnhancer")).toBe(true);

  // 나노강화제(8턴) 상태면 nanoEnhancer, youArePoweredUp 모두 미등장
  battle.player.tempStatus.nanoEnhancerTurns = 8;
  expect(nanoEnhancer.isEligible(battle.player, battle)).toBe(false);
  expect(youArePoweredUp.isEligible(battle.player, battle)).toBe(false);
  battle.player.tempStatus.nanoEnhancerTurns = null;

  // youArePoweredUp 상태여도 nanoEnhancer, youArePoweredUp 모두 미등장
  battle.player.applyAugment(youArePoweredUp, battle);
  expect(nanoEnhancer.isEligible(battle.player, battle)).toBe(false);
  expect(youArePoweredUp.isEligible(battle.player, battle)).toBe(false);

  bench.applyAugment(youArePoweredUp, battle);
  expect(bench.hp).toBe(expectedHp);
  expect(bench.hasAugment("youArePoweredUp")).toBe(true);

  // Switch bench in, run 10 turns, switch out and back: buff remains permanent
  switchPokemon(battle, "player", "playerBench1");
  for (let turn = 0; turn < 10; turn += 1) {
    turnEnd(battle, () => {});
  }
  switchPokemon(battle, "player", "playerBench1");
  switchPokemon(battle, "player", "playerBench1");
  expect(battle.player.hasAugment("youArePoweredUp")).toBe(true);

  // Outgoing 1.5x and incoming 0.5x damage
  battle.player.skill[1] = { ...skillList.search("섀도볼") };
  battle.turn.atk = "player";
  battle.turn.def = "npc";
  battle.turn.atkSN = 1;
  const poweredOutgoing = damageCalculate(battle, null, { randNum: 100 });

  const cleanBattle = createBattle(["팬텀", "갸라도스", "럭키"], ["윈디", "파르셀", "나인테일"]);
  cleanBattle.player.skill[1] = { ...skillList.search("섀도볼") };
  cleanBattle.turn.atk = "player";
  cleanBattle.turn.def = "npc";
  cleanBattle.turn.atkSN = 1;
  const baseOutgoing = damageCalculate(cleanBattle, null, { randNum: 100 });
  expect(Math.abs(poweredOutgoing - Math.floor(baseOutgoing * 1.5))).toBeLessThanOrEqual(1);

  battle.npc.skill[1] = { ...skillList.search("탁쳐서떨구기") };
  battle.turn.atk = "npc";
  battle.turn.def = "player";
  const poweredIncoming = damageCalculate(battle, null, { randNum: 100 });

  cleanBattle.npc.skill[1] = { ...skillList.search("탁쳐서떨구기") };
  cleanBattle.turn.atk = "npc";
  cleanBattle.turn.def = "player";
  const baseIncoming = damageCalculate(cleanBattle, null, { randNum: 100 });
  expect(poweredIncoming / baseIncoming).toBeCloseTo(0.5, 1);
});
