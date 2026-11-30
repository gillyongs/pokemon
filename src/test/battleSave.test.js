import { createBattle } from "../entity/Battle";
import { createBattleSave, parseBattleSave, restoreBattleSave } from "../util/battleSave";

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
});
