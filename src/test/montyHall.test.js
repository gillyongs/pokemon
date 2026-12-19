// npm test -- --watchAll=false src/test/montyHall.test.js
import { getAugmentedStat } from "../calc/getStat";
import { createBattle } from "../entity/Battle";
import { AUGMENT_LIST, getAugmentDesc, isPermanentAugment } from "../entity/Augment/AugmentData";
import { findAugmentById } from "../entity/Augment/util/augmentRegistry";
import { createBattleSave, parseBattleSave, restoreBattleSave } from "../util/battleSave";
import { createRoundContinuationSave } from "../util/battleSave";

describe("몬티 홀", () => {
  test.each([
    [true, 1.5, "정답을 맞춰 모든 능력치가 1.5배 증가합니다."],
    [false, 1, "정답을 맞추지 못해 아무런 효과가 없습니다."],
  ])("uses one permanent buff for success=%s and saves the outcome", (isSuccess, multiplier, desc) => {
    const battle = createBattle(["파르셀", "팬텀", "윈디"], ["한카리아스", "윈디", "갸라도스"]);
    const pokemon = battle.player;
    const baseStat = getAugmentedStat(pokemon, "atk", battle);

    pokemon.applyAugment(findAugmentById("montyHall"), battle, { isSuccess });

    const resultBuff = pokemon.augments.find((augment) => augment.id === "montyHallResult");
    expect(resultBuff).toMatchObject({
      name: "몬티 홀",
      montyHallCorrect: isSuccess,
      permanent: true,
    });
    expect(isPermanentAugment(resultBuff)).toBe(true);
    expect(getAugmentDesc(resultBuff, pokemon)).toBe(desc);
    expect(AUGMENT_LIST.some((augment) => ["montyHallSuccess", "montyHallFail"].includes(augment.id))).toBe(false);
    expect(getAugmentedStat(pokemon, "atk", battle)).toBe(Math.round(baseStat * multiplier));

    const save = parseBattleSave(
      createRoundContinuationSave({
        routeState: { difficulty: "노말", round: 1, team1: ["파르셀", "팬텀", "윈디"] },
        battle,
      })
    );
    expect(
      save.routeState.carriedAugments[0].find((augment) => augment.id === "montyHallResult").montyHallCorrect
    ).toBe(isSuccess);
  });

  test.each([
    ["montyHallSuccess", true],
    ["montyHallFail", false],
  ])("migrates legacy %s saves into the unified buff", (legacyId, isSuccess) => {
    const battle = createBattle(["파르셀", "팬텀", "윈디"], ["한카리아스", "윈디", "갸라도스"]);
    battle.player.augments.push({
      ...findAugmentById("montyHallResult"),
      id: legacyId,
      montyHallCorrect: isSuccess,
    });
    const save = createBattleSave({
      routeState: { difficulty: "노말", round: 1 },
      battleLive: battle,
      queue: [],
      log: [],
    });

    const restored = restoreBattleSave(parseBattleSave(save)).battleLive;
    const resultBuff = restored.player.augments.find((augment) => augment.id === "montyHallResult");

    expect(resultBuff.montyHallCorrect).toBe(isSuccess);
    expect(restored.player.augments.some((augment) => augment.id === legacyId)).toBe(false);
  });
});
