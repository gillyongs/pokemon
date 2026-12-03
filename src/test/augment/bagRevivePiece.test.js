import { createBattle } from "../../entity/Battle";
import { AUGMENT_LIST, isBattleAugment } from "../../entity/Augment/AugmentData";
import { getBagItemCount, getBagItemDef } from "../../entity/BagItem";
import { battleStart } from "../../service/battleStart";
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
