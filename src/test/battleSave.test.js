import fs from "fs";
import path from "path";
import { createBattle } from "../entity/Battle";
import { AUGMENT_LIST, getMaxAugmentSlots } from "../entity/Augment/AugmentData";
import { createBattleSave, parseBattleSave, restoreBattleSave } from "../util/battleSave";
import { useBattleStore } from "../store/battleStore";

describe("battle save", () => {
  test("restores battle state, methods, and private field state", () => {
    const battle = createBattle(
      ["갸라도스", "어써러셔", "어써러셔"],
      ["코터스", "어써러셔", "어써러셔"]
    );
    battle.player.hp = 42;
    battle.field.weather.setWeatherOnBattle(battle, () => {}, battle.player, "비");

    const save = parseBattleSave(
      createBattleSave({
        routeState: { difficulty: "이지", round: 4, mayhemMode: true },
        battleLive: battle,
        queue: [{ text: "대기", battle }],
        log: [],
        text: "저장된 텍스트",
        bottom: "skill",
        gameResult: "win",
        round: 4,
      })
    );
    const restored = restoreBattleSave(save);

    expect(restored.battleLive.player.hp).toBe(42);
    expect(restored.battleLive.player.names("는")).toContain("갸라도스");
    expect(restored.battleLive.isRainy).toBe(true);
    expect(restored.battleLive.weather.turnRemain).toBe(5);
    expect(restored.queue[0].battle.player.hp).toBe(42);
    expect(restored.text).toBe("저장된 텍스트");
    expect(restored.routeState.round).toBe(4);
    expect(restored.routeState.mayhemMode).toBe(true);
    expect(restored.gameResult).toBe("win");
  });

  test("refreshes legacy save augments against AUGMENT_LIST and normalizes extraAugmentSlots", () => {
    const samplePath = path.resolve(__dirname, "../../public/txt/pokemon_battle_round_2.txt");
    const raw = fs.readFileSync(samplePath, "utf8");
    const parsed = parseBattleSave(raw);
    const restored = restoreBattleSave(parsed);

    const p0 = restored.battleLive.player;
    const holy = p0.augments.find((a) => a.id === "holyElfBlessing");
    const latestHoly = AUGMENT_LIST.find((a) => a.id === "holyElfBlessing");
    expect(holy).toBeDefined();
    expect(holy.cost).toBe(latestHoly.cost);
    expect(p0.extraAugmentSlots).toBe(0);
    expect(getMaxAugmentSlots(p0, restored.battleLive)).toBe(3);

    // Dynamic-cost / dynamic-name augments keep runtime values while recovering functions
    const battle = createBattle(
      ["갸라도스", "어써러셔", "어써러셔"],
      ["코터스", "어써러셔", "어써러셔"]
    );
    battle.player.extraAugmentSlots = 2;
    battle.player.applyAugment(AUGMENT_LIST.find((a) => a.id === "powerOfKing"), battle, {
      kingStatBonus: 250,
      kingCost: 5,
    });
    const saved2 = parseBattleSave(
      createBattleSave({
        routeState: { difficulty: "이지", round: 2, mayhemMode: true },
        battleLive: battle,
        queue: [],
        log: [],
        round: 2,
      })
    );
    const restored2 = restoreBattleSave(saved2);
    const restoredKing = restored2.battleLive.player.augments.find((a) => a.id === "powerOfKing");
    expect(restoredKing.cost).toBe(5);
    expect(restoredKing.kingStatBonus).toBe(250);
    expect(typeof restoredKing.statusModalText).toBe("function");
    expect(restored2.battleLive.player.extraAugmentSlots).toBe(2);
    expect(getMaxAugmentSlots(restored2.battleLive.player, restored2.battleLive)).toBe(5);
  });

  test("carries extraAugmentSlots across rounds before restoring 4+ normal augments", () => {
    const norms = AUGMENT_LIST.filter(
      (a) => a.cost !== "-" && a.weight !== "-" && !a.buf && !a.curse && !a.synergy && typeof a.cost === "number"
    ).slice(0, 4);

    const battle = createBattle(
      ["갸라도스", "윈디", "럭키"],
      ["코터스", "파르셀", "팬텀"]
    );
    battle.player.originalIndex = 0;
    battle.playerBench1.originalIndex = 1;
    battle.playerBench2.originalIndex = 2;
    battle.player.extraAugmentSlots = 1;
    norms.forEach((n) => expect(battle.player.applyAugment(n, battle)).toBe(true));
    expect(battle.player.augments.filter((a) => norms.some((n) => n.id === a.id))).toHaveLength(4);

    const noopQueue = {
      initQueue: () => {},
      enqueue: () => {},
      enqueueTurnEnd: () => {},
      enqueueWin: () => {},
    };
    let navigatedState = null;
    useBattleStore.setState({ battleLive: battle, battle });
    useBattleStore.getState().proceedNextRound({
      customTeam1: ["갸라도스", "윈디", "럭키"],
      carriedMap: {
        0: battle.player.augments,
        1: [],
        2: [],
      },
      locationState: { difficulty: "이지", teamOption: "기본", round: 1, mayhemMode: true },
      gameOption: { difficulty: "이지", teamOption: "기본", mayhemMode: true },
      queueObject: noopQueue,
      navigate: (_path, opts) => {
        navigatedState = opts.state;
      },
    });

    expect(navigatedState.carriedExtraAugmentSlots[0]).toBe(1);

    useBattleStore.getState().initBattleRound({
      locationState: navigatedState,
      gameOption: { difficulty: "이지", teamOption: "기본", mayhemMode: true },
      queueObject: noopQueue,
    });

    const nextPlayer = useBattleStore.getState().battleLive.player;
    expect(nextPlayer.extraAugmentSlots).toBe(1);
    expect(getMaxAugmentSlots(nextPlayer, useBattleStore.getState().battleLive)).toBe(4);
    expect(nextPlayer.augments.filter((a) => norms.some((n) => n.id === a.id))).toHaveLength(4);
  });
});
