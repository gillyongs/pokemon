import { createBattle } from "../../entity/Battle";
import { AUGMENT_LIST, isBattleAugment, isItemAugment } from "../../entity/Augment/AugmentData";
import { addBagItem, getBagItemCount, getBagItemDef, getBagItemsWithCount, GEM_BAG_ITEM_IDS } from "../../entity/BagItem";
import { battleStart } from "../../service/battleStart";
import { damageCalculate } from "../../calc/damageCalculate";
import skillList from "../../entity/Skill/skillList";
import { turnEnd } from "../../service/turnEnd";
import { useBattleStore } from "../../store/battleStore";

test("bagRevivePiece augment adds revivePiece to battle.bag and is distinct from revivePiece augment", () => {
  const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
  const bagAug = AUGMENT_LIST.find((a) => a.id === "bagRevivePiece");
  const instantAug = AUGMENT_LIST.find((a) => a.id === "revivePiece");

  expect(bagAug).toBeDefined();
  expect(instantAug).toBeDefined();
  expect(bagAug.id).not.toBe(instantAug.id);
  expect(bagAug.name).toBe(instantAug.name);
  expect(bagAug.noCarryover).toBe(true);

  battle.player.applyAugment(bagAug, battle);
  expect(getBagItemCount(battle, "revivePiece")).toBe(1);
});

test("using revivePiece from bag consumes 1 item, revives fainted ally to 50% HP, and consumes player turn", () => {
  const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
  const bagAug = AUGMENT_LIST.find((a) => a.id === "bagRevivePiece");
  battle.player.applyAugment(bagAug, battle);

  battle.playerBench1.hp = 0;
  battle.playerBench1.faint = true;

  const reviveDef = getBagItemDef("revivePiece");
  expect(reviveDef.canUse(battle)).toBe(true);

  const enqueued = [];
  const queueObject = {
    resetQueue: jest.fn(),
    enqueue: (bt, text, id, opt) => enqueued.push({ text, id, opt }),
  };

  const initialTurnCount = battle.turnCount;
  battleStart(battle, { type: "bagItem", itemId: "revivePiece", targetKey: "playerBench1" }, 1, queueObject);

  expect(getBagItemCount(battle, "revivePiece")).toBe(0);
  expect(battle.playerBench1.faint).toBe(false);
  expect(battle.playerBench1.hp).toBe(Math.max(1, Math.floor(battle.playerBench1.maxHp * 0.5)));
  expect(battle.turnCount).toBe(initialTurnCount + 1);
  expect(enqueued.some((e) => e.id === "bag_use_revivePiece")).toBe(true);
});

test("initBattleRound preserves carriedBag across rounds", () => {
  useBattleStore.getState().initBattleRound({
    locationState: {
      team1: ["갸라도스", "팬텀", "럭키"],
      team2: ["윈디", "파르셀", "나인테일"],
      round: 2,
      mayhemMode: true,
      carriedBag: { revivePiece: 2 },
    },
    gameOption: { difficulty: "이지", teamOption: "자율", mayhemMode: true },
    queueObject: { initQueue: jest.fn(), enqueue: jest.fn() },
  });

  const nextBattle = useBattleStore.getState().battleLive;
  expect(getBagItemCount(nextBattle, "revivePiece")).toBe(2);
});

test("bagMaxRevive and bagFullRestore add items and work via bag turn execution", () => {
  const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
  const maxReviveAug = AUGMENT_LIST.find((a) => a.id === "bagMaxRevive");
  const fullRestoreAug = AUGMENT_LIST.find((a) => a.id === "bagFullRestore");

  expect(maxReviveAug).toBeDefined();
  expect(fullRestoreAug).toBeDefined();

  battle.player.applyAugment(maxReviveAug, battle);
  battle.player.applyAugment(fullRestoreAug, battle);
  expect(getBagItemCount(battle, "maxRevive")).toBe(1);
  expect(getBagItemCount(battle, "fullRestore")).toBe(1);

  battle.playerBench1.hp = 0;
  battle.playerBench1.faint = true;
  battle.playerBench2.hp = 10;
  battle.playerBench2.ailment.burn = 1;
  battle.playerBench2.tempStatus.confuse = 2;

  const queueObject = { resetQueue: jest.fn(), enqueue: jest.fn() };
  battleStart(battle, { type: "bagItem", itemId: "maxRevive", targetKey: "playerBench1" }, 1, queueObject);
  expect(getBagItemCount(battle, "maxRevive")).toBe(0);
  expect(battle.playerBench1.faint).toBe(false);
  expect(battle.playerBench1.hp).toBe(battle.playerBench1.maxHp);

  battleStart(battle, { type: "bagItem", itemId: "fullRestore", targetKey: "playerBench2" }, 1, queueObject);
  expect(getBagItemCount(battle, "fullRestore")).toBe(0);
  expect(battle.playerBench2.hp).toBe(battle.playerBench2.maxHp);
  expect(battle.playerBench2.ailment.burn).toBeNull();
  expect(battle.playerBench2.tempStatus.confuse).toBeNull();
});

test("monsterReborn is a battle augment that revives one selected fainted ally", () => {
  const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
  const monsterReborn = AUGMENT_LIST.find((a) => a.id === "monsterReborn");

  expect(monsterReborn).toBeDefined();
  expect(isBattleAugment(monsterReborn)).toBe(true);
  expect(monsterReborn.isEligible(battle.player, battle)).toBe(false);

  battle.playerBench1.hp = 0;
  battle.playerBench1.faint = true;
  expect(monsterReborn.isEligible(battle.player, battle)).toBe(true);
  expect(monsterReborn.isEligible(battle.playerBench2, battle)).toBe(false);

  battle.playerBench1.applyAugment(monsterReborn, battle, { targetPokemon: battle.playerBench1 });
  expect(battle.playerBench1.faint).toBe(false);
  expect(battle.playerBench1.hp).toBe(battle.playerBench1.maxHp);
});

test("normalGem is an instant bag item that boosts Normal-type power by 50% for the turn without consuming a turn", () => {
  const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
  addBagItem(battle, "normalGem", 1);
  const normalGemDef = getBagItemDef("normalGem");
  expect(normalGemDef.instant).toBe(true);

  const normalSkill = { ...skillList.search("고속스핀") };
  expect(normalGemDef.canUse(battle)).toBe(false);
  battle.player.skill[1] = normalSkill;
  battle.player.turn.useSkill = normalSkill;
  expect(normalGemDef.canUse(battle)).toBe(true);
  battle.turn.atk = "player";
  battle.turn.def = "npc";
  battle.turn.atkSN = 1;
  const baseDamage = damageCalculate(battle, null, { randNum: 100 });

  useBattleStore.setState({ battleLive: battle, battle });
  const initialTurn = battle.turnCount;
  useBattleStore.getState().useBagItemInBattle("normalGem", null, { enqueue: jest.fn() });

  const updatedBattle = useBattleStore.getState().battleLive;
  updatedBattle.player.turn.useSkill = normalSkill;
  expect(updatedBattle.turnCount).toBe(initialTurn);
  expect(getBagItemCount(updatedBattle, "normalGem")).toBe(0);
  expect(updatedBattle.player.useItem.gem).toBe("노말");

  // 한 턴에 주얼은 하나만 사용 가능
  updatedBattle.player.skill[2] = { ...skillList.search("화염방사") };
  expect(getBagItemDef("fireGem").canUse(updatedBattle)).toBe(false);

  const boostedDamage = damageCalculate(updatedBattle, null, { randNum: 100 });
  expect(boostedDamage).toBeGreaterThan(baseDamage);
  expect(Math.abs(boostedDamage - baseDamage * 1.5)).toBeLessThanOrEqual(2);

  turnEnd(updatedBattle, jest.fn());
  expect(updatedBattle.player.useItem.gem).toBeNull();
});

test("all 18 gems exist and gemGacha grants 3 random gems", () => {
  expect(GEM_BAG_ITEM_IDS).toHaveLength(18);
  GEM_BAG_ITEM_IDS.forEach((gemId) => {
    const def = getBagItemDef(gemId);
    expect(def).toBeDefined();
    expect(def.instant).toBe(true);
  });

  const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
  const gemGacha = AUGMENT_LIST.find((a) => a.id === "gemGacha");
  expect(gemGacha).toBeDefined();
  expect(isItemAugment(gemGacha)).toBe(true);
  expect(gemGacha.noCarryover).toBe(true);

  const augOptions = {};
  battle.player.applyAugment(gemGacha, battle, augOptions);
  const bagItems = getBagItemsWithCount(battle);
  const totalGems = bagItems.reduce((sum, entry) => sum + entry.count, 0);
  expect(totalGems).toBe(3);
  expect(bagItems).toHaveLength(3);
  const applied = augOptions.resolvedGrantedAug;
  expect(applied.screenText()).toMatch(/^\[증강 주얼 가챠\] .+, .+, .+ 타입 주얼을 획득했다!$/);
  expect(applied.logModalText()).toMatch(/^.+, .+, .+ 타입 주얼을 획득했다!$/);
});

test("rainbowAllOutAttack grants 1 gem of every type", () => {
  const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
  const aug = AUGMENT_LIST.find((a) => a.id === "rainbowAllOutAttack");
  expect(aug).toBeDefined();
  expect(aug.name).toBe("무지개색 총공격이다!");
  expect(isItemAugment(aug)).toBe(true);
  expect(aug.noCarryover).toBe(true);

  battle.player.applyAugment(aug, battle);
  const bagItems = getBagItemsWithCount(battle);
  expect(bagItems).toHaveLength(18);
  GEM_BAG_ITEM_IDS.forEach((gemId) => {
    expect(getBagItemCount(battle, gemId)).toBe(1);
  });
});
