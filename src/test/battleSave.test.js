// npm test -- --watchAll=false src/test/battleSave.test.js
import { createBattle } from "../entity/Battle";
import { AUGMENT_LIST, AUGMENT_TYPE, getAugmentType } from "../entity/Augment/AugmentData";
import sampleList from "../entity/Pokemon/pokemonSampleList";
import {
  createBattleSave,
  createRoundContinuationSave,
  parseBattleSave,
  restoreBattleSave,
} from "../util/battleSave";

describe("battle save damage tracking", () => {
  test("serializes and restores damagedBy as references to the revived party", () => {
    const battle = createBattle(["파르셀", "팬텀", "윈디"], ["한카리아스", "윈디", "갸라도스"]);
    battle.npc.damagedBy = [battle.player, battle.playerBench1];
    battle.player.damagedBy = [battle.npc];

    const saveText = createBattleSave({
      routeState: { difficulty: "이지", round: 1 },
      battleLive: battle,
      queue: [],
      log: [],
    });
    const save = parseBattleSave(saveText);
    const restored = restoreBattleSave(save);

    expect(restored.battleLive.npc.damagedBy[0]).toBe(restored.battleLive.player);
    expect(restored.battleLive.npc.damagedBy[1]).toBe(restored.battleLive.playerBench1);
    expect(restored.battleLive.player.damagedBy[0]).toBe(restored.battleLive.npc);
  });

  test("saves only next-round team and carryover data", () => {
    const battle = createBattle(["파르셀", "팬텀", "윈디"], ["한카리아스", "윈디", "갸라도스"], {
      difficulty: "하드",
      round: 10,
    });
    const normalAugment = AUGMENT_LIST.find((augment) => getAugmentType(augment) === AUGMENT_TYPE.NORMAL);
    const roundOnlyAugment = AUGMENT_LIST.find((augment) => augment.id === "axeOfDespair");
    battle.player.augments = [
      { ...normalAugment, acquiredOrder: 1 },
      { ...roundOnlyAugment, acquiredOrder: 2 },
    ];
    const baseSample = sampleList.getDataBySampleName("파르셀");
    battle.player.o.skill[1] = { ...battle.player.o.skill[1], name: "임시 변경 기술" };

    const text = createRoundContinuationSave({
      routeState: {
        difficulty: "하드",
        round: 10,
        mayhemMode: true,
        team1: ["파르셀", "팬텀", "윈디"],
      },
      battle,
    });
    const save = parseBattleSave(text);

    expect(save.version).toBe(2);
    expect(save.routeState.round).toBe(11);
    expect(save.routeState.difficulty).toBe("하드");
    expect(save.routeState.team1[0]).toMatchObject({
      sampleName: battle.player.o.sampleName,
      skills: {
        1: baseSample.skill[1].name,
        2: baseSample.skill[2].name,
        3: baseSample.skill[3].name,
        4: baseSample.skill[4].name,
      },
      evs: baseSample.evs,
      nature: baseSample.nature,
    });
    expect(save.routeState.carriedAugments[0].map((augment) => augment.id)).toContain(normalAugment.id);
    expect(save.routeState.carriedAugments[0].map((augment) => augment.id)).not.toContain(roundOnlyAugment.id);
    expect(save).not.toHaveProperty("battleLive");
    expect(save).not.toHaveProperty("queue");
    expect(save).not.toHaveProperty("log");
  });
});
