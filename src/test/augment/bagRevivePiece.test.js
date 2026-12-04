import { createBattle } from "../../entity/Battle";
import { AUGMENT_LIST, isBattleAugment, isItemAugment, isShopAugment } from "../../entity/Augment/AugmentData";
import { addBagItem, getBagItemCount, getBagItemDef, getBagItemsWithCount, GEM_BAG_ITEM_IDS, getSellPrice, rollShopItems, rollShopSlotItem } from "../../entity/BagItem";
import { battleStart } from "../../service/battleStart";
import { damageCalculate } from "../../calc/damageCalculate";
import skillList from "../../entity/Skill/skillList";
import { turnEnd } from "../../service/turnEnd";
import { useBattleStore, applyWinAugments } from "../../store/battleStore";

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

test("bag item prices, rollShopItems, bagGoldenOrb, round +100 money, and wanderingMerchant", () => {
  expect(getBagItemDef("normalGem").price).toBe(100);
  expect(getBagItemDef("revivePiece").price).toBe(2000);
  expect(getBagItemDef("fullRestore").price).toBe(2000);
  expect(getBagItemDef("maxRevive").price).toBe(5000);
  expect(getBagItemDef("maxPotion").price).toBe(1500);
  expect(getBagItemDef("revivePiece").instant).toBe(true);
  expect(getBagItemDef("fullRestore").instant).toBe(true);
  expect(getBagItemDef("maxRevive").instant).toBe(true);
  expect(getBagItemDef("maxPotion").instant).toBe(true);
  expect(getBagItemDef("goldenOrb").price).toBe(10000);
  expect(getBagItemDef("goldenOrb").shopBuyable).toBe(false);
  expect(getSellPrice(getBagItemDef("goldenOrb"))).toBe(5000);

  const shopItems = rollShopItems(5);
  expect(shopItems).toHaveLength(5);
  expect(shopItems.some((item) => item.id === "goldenOrb")).toBe(false);
  expect(Boolean(shopItems[0].gemType)).toBe(true);
  expect(["antidote", "paralyzeHeal", "burnHeal", "awakening", "iceHeal"]).toContain(shopItems[1].id);
  expect(["potion", "superPotion", "hyperPotion"]).toContain(shopItems[2].id);
  expect(shopItems[3].id).not.toBe(shopItems[4].id);
  const rerolledSlot0 = rollShopSlotItem(0, [shopItems[0].id]);
  expect(Boolean(rerolledSlot0.gemType)).toBe(true);
  expect(rerolledSlot0.id).not.toBe(shopItems[0].id);
  const rerolledSlot2 = rollShopSlotItem(2, [shopItems[2].id]);
  expect(["potion", "superPotion", "hyperPotion"]).toContain(rerolledSlot2.id);
  expect(rerolledSlot2.id).not.toBe(shopItems[2].id);

  const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
  expect(battle.getMoney()).toBe(0);
  const merchantAug = AUGMENT_LIST.find((a) => a.id === "wanderingMerchant");
  expect(merchantAug.weight(battle.player, battle)).toBe(0);

  applyWinAugments(battle);
  expect(battle.getMoney()).toBe(100);
  expect(merchantAug.weight(battle.player, battle)).toBe(10);

  const goldenOrbAug = AUGMENT_LIST.find((a) => a.id === "bagGoldenOrb");
  expect(isItemAugment(goldenOrbAug)).toBe(true);
  expect(isShopAugment(merchantAug)).toBe(true);
  expect(isItemAugment(merchantAug)).toBe(false);

  const gemShopAug = AUGMENT_LIST.find((a) => a.id === "gemShop");
  expect(gemShopAug).toBeDefined();
  expect(isShopAugment(gemShopAug)).toBe(true);
  expect(isItemAugment(gemShopAug)).toBe(false);

  const potionShopAug = AUGMENT_LIST.find((a) => a.id === "potionShop");
  expect(potionShopAug).toBeDefined();
  expect(isShopAugment(potionShopAug)).toBe(true);
  expect(isItemAugment(potionShopAug)).toBe(false);

  battle.player.applyAugment(goldenOrbAug, battle);
  expect(getBagItemCount(battle, "goldenOrb")).toBe(1);
  expect(merchantAug.weight(battle.player, battle)).toBe(510);

  battle.player.applyAugment(merchantAug, battle, {
    resolvedMoney: 5100,
    resolvedBag: { revivePiece: 1 },
  });
  expect(battle.getMoney()).toBe(5100);
  expect(getBagItemCount(battle, "goldenOrb")).toBe(0);
  expect(getBagItemCount(battle, "revivePiece")).toBe(1);

  useBattleStore.getState().initBattleRound({
    locationState: {
      team1: ["갸라도스", "팬텀", "럭키"],
      team2: ["윈디", "파르셀", "나인테일"],
      round: 2,
      mayhemMode: true,
      carriedMoney: 5100,
    },
    gameOption: { difficulty: "이지", teamOption: "자율", mayhemMode: true },
    queueObject: { initQueue: jest.fn(), enqueue: jest.fn() },
  });
  expect(useBattleStore.getState().battleLive.getMoney()).toBe(5100);
});

test("bagMerchantTicket adds instant merchantTicket (1000원) and using it opens ShopModal", () => {
  const ticketDef = getBagItemDef("merchantTicket");
  expect(ticketDef).toBeDefined();
  expect(ticketDef.price).toBe(1000);
  expect(ticketDef.instant).toBe(true);
  expect(ticketDef.opensShop).toBe(true);
  expect(getSellPrice(ticketDef)).toBe(500);

  const ticketAug = AUGMENT_LIST.find((a) => a.id === "bagMerchantTicket");
  expect(ticketAug).toBeDefined();
  expect(isItemAugment(ticketAug)).toBe(true);
  expect(ticketAug.noCarryover).toBe(true);

  useBattleStore.getState().initBattleRound({
    locationState: {
      team1: ["갸라도스", "팬텀", "럭키"],
      team2: ["윈디", "파르셀", "나인테일"],
      round: 1,
      mayhemMode: true,
      carriedMoney: 1000,
    },
    gameOption: { difficulty: "이지", teamOption: "자율", mayhemMode: true },
    queueObject: { initQueue: jest.fn(), enqueue: jest.fn() },
  });

  const live = useBattleStore.getState().battleLive;
  live.player.applyAugment(ticketAug, live);
  expect(getBagItemCount(live, "merchantTicket")).toBe(1);

  useBattleStore.getState().useBagItemInBattle("merchantTicket", null, { enqueue: jest.fn() });
  const afterUse = useBattleStore.getState();
  expect(afterUse.isShopModalOpen).toBe(true);
  expect(getBagItemCount(afterUse.battleLive, "merchantTicket")).toBe(0);

  useBattleStore.getState().closeShopModal({
    resolvedMoney: 500,
    resolvedBag: { revivePiece: 1 },
    boughtCount: 1,
    soldCount: 0,
  });

  const afterClose = useBattleStore.getState();
  expect(afterClose.isShopModalOpen).toBe(false);
  expect(afterClose.battleLive.getMoney()).toBe(500);
  expect(getBagItemCount(afterClose.battleLive, "revivePiece")).toBe(1);
});

test("potion, superPotion, hyperPotion are instant healing items and potion is excluded from rollShopItems", () => {
  const potion = getBagItemDef("potion");
  const superPotion = getBagItemDef("superPotion");
  const hyperPotion = getBagItemDef("hyperPotion");

  expect(potion).toBeDefined();
  expect(superPotion).toBeDefined();
  expect(hyperPotion).toBeDefined();

  expect(potion.price).toBe(100);
  expect(potion.shopBuyable).toBe(false);
  expect(potion.instant).toBe(true);
  expect(potion.needsTarget).toBe(true);

  expect(superPotion.price).toBe(300);
  expect(superPotion.shopBuyable).not.toBe(false);
  expect(superPotion.instant).toBe(true);
  expect(superPotion.needsTarget).toBe(true);

  expect(hyperPotion.price).toBe(600);
  expect(hyperPotion.shopBuyable).not.toBe(false);
  expect(hyperPotion.instant).toBe(true);
  expect(hyperPotion.needsTarget).toBe(true);

  for (let i = 0; i < 30; i += 1) {
    const rolled = rollShopItems(5);
    expect(["potion", "superPotion", "hyperPotion"]).toContain(rolled[2].id);
    expect(rolled[3].id).not.toBe("potion");
    expect(rolled[4].id).not.toBe("potion");
  }

  useBattleStore.getState().initBattleRound({
    locationState: {
      team1: ["갸라도스", "팬텀", "럭키"],
      team2: ["윈디", "파르셀", "나인테일"],
      round: 1,
      mayhemMode: true,
    },
    gameOption: { difficulty: "이지", teamOption: "자율", mayhemMode: true },
    queueObject: { initQueue: jest.fn(), enqueue: jest.fn() },
  });

  const live = useBattleStore.getState().battleLive;
  addBagItem(live, "potion", 1);
  addBagItem(live, "superPotion", 1);
  addBagItem(live, "hyperPotion", 1);

  live.player.hp = Math.max(1, live.player.maxHp - 150);
  const hpStart = live.player.hp;
  const turnStart = live.turnCount;

  useBattleStore.getState().useBagItemInBattle("potion", "player", { enqueue: jest.fn() });
  expect(useBattleStore.getState().battleLive.player.hp).toBe(hpStart + 20);
  expect(getBagItemCount(useBattleStore.getState().battleLive, "potion")).toBe(0);

  useBattleStore.getState().useBagItemInBattle("superPotion", "player", { enqueue: jest.fn() });
  expect(useBattleStore.getState().battleLive.player.hp).toBe(hpStart + 80);
  expect(getBagItemCount(useBattleStore.getState().battleLive, "superPotion")).toBe(0);

  useBattleStore.getState().useBagItemInBattle("hyperPotion", "player", { enqueue: jest.fn() });
  expect(useBattleStore.getState().battleLive.player.hp).toBe(live.player.maxHp);
  expect(getBagItemCount(useBattleStore.getState().battleLive, "hyperPotion")).toBe(0);
  expect(useBattleStore.getState().battleLive.turnCount).toBe(turnStart);

  addBagItem(useBattleStore.getState().battleLive, "maxPotion", 1);
  useBattleStore.getState().battleLive.player.hp = 1;
  useBattleStore.getState().useBagItemInBattle("maxPotion", "player", { enqueue: jest.fn() });
  expect(useBattleStore.getState().battleLive.player.hp).toBe(useBattleStore.getState().battleLive.player.maxHp);
  expect(getBagItemCount(useBattleStore.getState().battleLive, "maxPotion")).toBe(0);
});

test("antidote, paralyzeHeal, burnHeal, awakening, iceHeal cost 200 and cure matching ailments", () => {
  const cases = [
    { id: "antidote", ailmentKey: "poison" },
    { id: "antidote", ailmentKey: "mpoison" },
    { id: "paralyzeHeal", ailmentKey: "mabi" },
    { id: "burnHeal", ailmentKey: "burn" },
    { id: "awakening", ailmentKey: "sleep" },
    { id: "iceHeal", ailmentKey: "freeze" },
  ];

  useBattleStore.getState().initBattleRound({
    locationState: {
      team1: ["갸라도스", "팬텀", "럭키"],
      team2: ["윈디", "파르셀", "나인테일"],
      round: 1,
      mayhemMode: true,
    },
    gameOption: { difficulty: "이지", teamOption: "자율", mayhemMode: true },
    queueObject: { initQueue: jest.fn(), enqueue: jest.fn() },
  });

  cases.forEach(({ id, ailmentKey }) => {
    const def = getBagItemDef(id);
    expect(def).toBeDefined();
    expect(def.price).toBe(200);
    expect(def.instant).toBe(true);
    expect(def.needsTarget).toBe(true);

    const live = useBattleStore.getState().battleLive;
    addBagItem(live, id, 1);
    live.player.ailment[ailmentKey] = 1;
    expect(def.canUse(live)).toBe(true);

    useBattleStore.getState().useBagItemInBattle(id, "player", { enqueue: jest.fn() });
    const updated = useBattleStore.getState().battleLive;
    expect(updated.player.ailment[ailmentKey]).toBeNull();
    expect(getBagItemCount(updated, id)).toBe(0);
  });

  const fullHealDef = getBagItemDef("fullHeal");
  expect(fullHealDef).toBeDefined();
  expect(fullHealDef.price).toBe(600);
  expect(fullHealDef.instant).toBe(true);
  expect(fullHealDef.needsTarget).toBe(true);

  const live = useBattleStore.getState().battleLive;
  addBagItem(live, "fullHeal", 1);
  live.player.ailment.burn = 1;
  live.player.tempStatus.confuse = 2;
  expect(fullHealDef.canUse(live)).toBe(true);

  useBattleStore.getState().useBagItemInBattle("fullHeal", "player", { enqueue: jest.fn() });
  const afterFullHeal = useBattleStore.getState().battleLive;
  expect(afterFullHeal.player.ailment.burn).toBeNull();
  expect(afterFullHeal.player.tempStatus.confuse).toBeNull();
  expect(getBagItemCount(afterFullHeal, "fullHeal")).toBe(0);
});

test("applyWinAugments grants 100/200/300 money based on difficulty (이지/노말/하드)", () => {
  [
    { difficulty: "이지", expected: 100 },
    { difficulty: "노말", expected: 200 },
    { difficulty: "하드", expected: 300 },
  ].forEach(({ difficulty, expected }) => {
    const b = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"], { difficulty, round: 1 });
    applyWinAugments(b);
    expect(b.getMoney()).toBe(expected);
  });
});

test("rollShopItems picks initial gem from battle.player attack types and rerolls 80% team / 20% random", () => {
  const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
  for (let i = 0; i < 20; i += 1) {
    const items = rollShopItems(5, battle);
    const gemType = items[0]?.gemType;
    expect(gemType).toBeTruthy();
    const playerHasType = [1, 2, 3, 4].some((slot) => {
      const sk = battle.player.skill?.[slot];
      return sk && sk.type === gemType && sk.sort !== "변화";
    });
    expect(playerHasType).toBe(true);
  }

  const teamTypes = new Set();
  [battle.player, battle.playerBench1, battle.playerBench2].forEach((poke) => {
    [1, 2, 3, 4].forEach((slot) => {
      const sk = poke.skill?.[slot];
      if (sk && sk.sort !== "변화" && sk.type) teamTypes.add(sk.type);
    });
  });

  const spy = jest.spyOn(Math, "random");
  spy.mockReturnValue(0.1);
  const rerolled80 = rollShopSlotItem(0, [], battle, { isInitial: false });
  expect(teamTypes.has(rerolled80.gemType)).toBe(true);
  spy.mockRestore();
});

test("메가한카리아스Z is eligible for special augments (e.g. ludensEcho) before Mega Evolution via catk EV >= 150", () => {
  const battle = createBattle(["메가한카리아스Z", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
  const ludens = AUGMENT_LIST.find((a) => a.id === "ludensEcho");
  expect(ludens.isEligible(battle.player, battle)).toBe(true);
});
