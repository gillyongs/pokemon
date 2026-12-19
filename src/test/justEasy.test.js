// npm test -- --watchAll=false src/test/justEasy.test.js
import { getAugmentedStat } from "../calc/getStat";
import { createBattle } from "../entity/Battle";
import { AUGMENT_TYPE, getAugmentType, isPermanentAugment } from "../entity/Augment/AugmentData";
import { findAugmentById } from "../entity/Augment/util/augmentRegistry";
import { applyWinAugments } from "../store/battleStore";
import {
  createBattleSave,
  createRoundContinuationSave,
  parseBattleSave,
  restoreBattleSave,
} from "../util/battleSave";

describe("그냥 쉬움", () => {
  test("increases stats by 100% after each all-alive victory and carries the stack", () => {
    const battle = createBattle(["파르셀", "팬텀", "윈디"], ["한카리아스", "윈디", "갸라도스"]);
    const pokemon = battle.player;
    const augment = findAugmentById("justEasy");
    const baseStats = ["atk", "def", "catk", "cdef", "speed"].reduce((stats, key) => {
      stats[key] = getAugmentedStat(pokemon, key, battle);
      return stats;
    }, {});
    pokemon.augments.push({ ...augment });

    expect(augment.cost).toBe(3);
    expect(getAugmentType(augment)).toBe(AUGMENT_TYPE.NORMAL);
    expect(isPermanentAugment(augment)).toBe(false);
    expect(augment.desc).toBe("모든 포켓몬이 생존한 상태로 승리할 때마다 해당 포켓몬의 능력치가 100% 증가합니다.");
    expect(pokemon.justEasyCount).toBe(0);
    Object.keys(baseStats).forEach((key) => {
      expect(getAugmentedStat(pokemon, key, battle)).toBe(baseStats[key]);
    });

    pokemon.applyAugment(augment, battle);
    applyWinAugments(battle);
    expect(pokemon.justEasyCount).toBe(1);
    expect(pokemon.augments[0].justEasyCount).toBeUndefined();
    Object.keys(baseStats).forEach((key) => {
      expect(getAugmentedStat(pokemon, key, battle)).toBe(baseStats[key] * 2);
    });

    const save = parseBattleSave(
      createRoundContinuationSave({
        routeState: { difficulty: "노말", round: 1, team1: ["파르셀", "팬텀", "윈디"] },
        battle,
      })
    );
    expect(save.routeState.carriedAugments[0][0].justEasyCount).toBe(1);
  });

  test("does not increase the stack if any teammate is down", () => {
    const battle = createBattle(["파르셀", "팬텀", "윈디"], ["한카리아스", "윈디", "갸라도스"]);
    battle.player.applyAugment(findAugmentById("justEasy"), battle, { justEasyCount: 2 });
    battle.playerBench1.faint = true;
    battle.playerBench1.hp = 0;

    applyWinAugments(battle);

    expect(battle.player.justEasyCount).toBe(2);
  });

  test("migrates legacy saved stacks from the augment object to the Pokémon instance", () => {
    const battle = createBattle(["파르셀", "팬텀", "윈디"], ["한카리아스", "윈디", "갸라도스"]);
    battle.player.augments.push({ ...findAugmentById("justEasy"), justEasyCount: 2 });
    const baseAtk = getAugmentedStat(battle.player, "atk", battle);
    const save = createBattleSave({
      routeState: { difficulty: "노말", round: 1 },
      battleLive: battle,
      queue: [],
      log: [],
    });

    const restored = restoreBattleSave(parseBattleSave(save)).battleLive;

    expect(restored.player.justEasyCount).toBe(2);
    expect(restored.player.augments.find((augment) => augment.id === "justEasy").justEasyCount).toBeUndefined();
    expect(getAugmentedStat(restored.player, "atk", restored)).toBe(
      baseAtk * 3
    );
  });
});
