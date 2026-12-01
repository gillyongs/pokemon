import { createBattle } from "../../entity/Battle";
import { AUGMENT_LIST } from "../../entity/Augment/AugmentData";
import { applyAilment } from "../../service/ailment";
import { getAugmentedStat } from "../../calc/getStat";
import { speedCalculate } from "../../calc/speedCheck";

describe("godok augment", () => {
  test("has expected metadata, weight, and poison eligibility", () => {
    const aug = AUGMENT_LIST.find((a) => a.id === "godok");
    expect(aug).toBeDefined();
    expect(aug.name).toBe("고독");
    expect(aug.cost).toBe(3);

    const battle = createBattle(["팬텀", "갸라도스", "럭키"], ["메타그로스", "윈디", "파르셀"]);
    const gengar = battle.player;
    const gyarados = battle.playerBench1;

    expect(aug.weight(gengar)).toBe(100);
    expect(aug.weight(gyarados)).toBe(50);

    // 갸라도스 without poison skill/abil/augment is not eligible
    [1, 2, 3, 4].forEach((slot) => {
      gyarados.skill[slot] = slot === 1 ? { name: "몸통박치기", skillEffectList: [] } : null;
    });
    expect(aug.isEligible(gyarados)).toBe(false);

    // With muhyeongjidok or poison skill, becomes eligible
    const muhyeong = AUGMENT_LIST.find((a) => a.id === "muhyeongjidok");
    gyarados.applyAugment(muhyeong, battle);
    expect(aug.isEligible(gyarados)).toBe(true);
  });

  test("bypasses steel and poison type immunity when inflicting poison", () => {
    const aug = AUGMENT_LIST.find((a) => a.id === "godok");
    const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["메타그로스", "팬텀", "나인테일"]);
    const player = battle.player;
    const steelTarget = battle.npc;

    applyAilment("독", battle, "npc", () => {}, undefined, player);
    expect(steelTarget.ailment.poison).toBeNull();

    player.applyAugment(aug, battle);
    applyAilment("독", battle, "npc", () => {}, undefined, player);
    expect(steelTarget.ailment.poison).toBe(true);
  });

  test("reduces poisoned opponent stats by 0.3x only while godok holder is active on the field", () => {
    const aug = AUGMENT_LIST.find((a) => a.id === "godok");
    const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
    const gyarados = battle.player;
    const gengar = battle.playerBench1;
    const npc = battle.npc;

    const baseAtk = getAugmentedStat(npc, "atk", battle);
    const baseCatk = getAugmentedStat(npc, "catk", battle);
    const baseDef = getAugmentedStat(npc, "def", battle);
    const baseCdef = getAugmentedStat(npc, "cdef", battle);
    const baseSpeed = speedCalculate(npc, null, battle);

    // Another Pokemon inflicts poison, then godok holder enters field
    npc.ailment.poison = true;
    gengar.applyAugment(aug, battle);
    expect(getAugmentedStat(npc, "atk", battle)).toBe(baseAtk);

    // Swap gengar onto active field
    battle.player = gengar;
    battle.playerBench1 = gyarados;
    expect(getAugmentedStat(npc, "atk", battle)).toBe(Math.round(baseAtk * 0.7));
    expect(getAugmentedStat(npc, "catk", battle)).toBe(Math.round(baseCatk * 0.7));
    expect(getAugmentedStat(npc, "def", battle)).toBe(Math.round(baseDef * 0.7));
    expect(getAugmentedStat(npc, "cdef", battle)).toBe(Math.round(baseCdef * 0.7));
    expect(speedCalculate(npc, null, battle)).toBe(Math.round(baseSpeed * 0.7));

    // Swap godok holder back to bench -> reduction stops
    battle.player = gyarados;
    battle.playerBench1 = gengar;
    expect(getAugmentedStat(npc, "atk", battle)).toBe(baseAtk);
    expect(speedCalculate(npc, null, battle)).toBe(baseSpeed);
  });
});
