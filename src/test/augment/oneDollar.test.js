// npm test -- src/test/augment/oneDollar.test.js
import { createBattle } from "../../entity/Battle";
import { AUGMENT_LIST, getAugmentSelDesc, getAugmentScreenText, getAugmentLogModalText, isBattleAugment } from "../../entity/Augment/AugmentData";
import { fetchUsdKrwRate, getUsdKrwRate, subscribeUsdKrwRate } from "../../util/exchangeRate";

describe("oneDollar augment and live USD/KRW exchange rate", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  test("parses live USD/KRW exchange rate with parseInt and falls back on endpoint error", async () => {
    const notified = [];
    const unsubscribe = subscribeUsdKrwRate((rate) => notified.push(rate));

    global.fetch = jest
      .fn()
      .mockRejectedValueOnce(new Error("primary failed"))
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ rates: { KRW: 1432.89 } }),
      });

    const rate = await fetchUsdKrwRate(true);
    unsubscribe();

    expect(rate).toBe(1432);
    expect(getUsdKrwRate()).toBe(1432);
    expect(notified).toEqual([1432]);
  });

  test("oneDollar augment adds parsed USD/KRW rate to battle money without occupying a slot", async () => {
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ rates: { KRW: 1387.65 } }),
    });
    await fetchUsdKrwRate(true);

    const battle = createBattle(["팬텀", "갸라도스", "윈디"], ["나인테일", "파르셀", "럭키"]);
    const oneDollar = AUGMENT_LIST.find((a) => a.id === "oneDollar");

    expect(oneDollar).toBeDefined();
    expect(oneDollar.name).toBe("1달러");
    expect(oneDollar.cost).toBe("-");
    expect(isBattleAugment(oneDollar)).toBe(true);
    expect(oneDollar.isEligible(battle.player, battle)).toBe(true);
    expect(oneDollar.isEligible(battle.playerBench1, battle)).toBe(false);
    expect(getAugmentSelDesc(oneDollar, battle.player, battle)).toBe("소지금을 1387원 얻습니다.");

    const options = {};
    const prevMoney = battle.getMoney();
    battle.player.applyAugment(oneDollar, battle, options);

    expect(battle.getMoney()).toBe(prevMoney + 1387);
    expect(battle.player.augments.some((a) => a.id === "oneDollar")).toBe(false);
    expect(getAugmentScreenText(oneDollar, battle.player, battle.player.name, options)).toBe("[증강 1달러] 소지금을 1387원 얻었다!");
    expect(getAugmentLogModalText(oneDollar, battle.player, battle.player.name, options)).toBe("소지금을 1387원 얻었다!");
  });

  test("fourDollars augment adds 4x parsed USD/KRW rate to battle money without occupying a slot", async () => {
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ rates: { KRW: 1387.65 } }),
    });
    await fetchUsdKrwRate(true);

    const battle = createBattle(["팬텀", "갸라도스", "윈디"], ["나인테일", "파르셀", "럭키"]);
    const fourDollars = AUGMENT_LIST.find((a) => a.id === "fourDollars");

    expect(fourDollars).toBeDefined();
    expect(fourDollars.name).toBe("4딸라!");
    expect(fourDollars.cost).toBe("-");
    expect(isBattleAugment(fourDollars)).toBe(true);
    expect(fourDollars.isEligible(battle.player, battle)).toBe(true);
    expect(fourDollars.isEligible(battle.playerBench1, battle)).toBe(false);
    expect(getAugmentSelDesc(fourDollars, battle.player, battle)).toBe("소지금을 5548원 얻습니다.");

    const options = {};
    const prevMoney = battle.getMoney();
    battle.player.applyAugment(fourDollars, battle, options);

    expect(battle.getMoney()).toBe(prevMoney + 5548);
    expect(battle.player.augments.some((a) => a.id === "fourDollars")).toBe(false);
    expect(getAugmentScreenText(fourDollars, battle.player, battle.player.name, options)).toBe("[증강 4딸라!] 소지금을 5548원 얻었다!");
    expect(getAugmentLogModalText(fourDollars, battle.player, battle.player.name, options)).toBe("소지금을 5548원 얻었다!");
  });
});
