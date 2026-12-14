import sampleList from "../entity/Pokemon/pokemonSampleList";
import { generatePokemonInstance, getNpcRoundStatMultiplier } from "../entity/Pokemon/PokemonInstance";

describe("NPC difficulty & round stat scaling (linear additive)", () => {
  test("computes expected additive multipliers for easy/normal/hard", () => {
    expect(getNpcRoundStatMultiplier("이지", 1)).toBeCloseTo(1.0);
    expect(getNpcRoundStatMultiplier("이지", 2)).toBeCloseTo(1.1);
    expect(getNpcRoundStatMultiplier("이지", 3)).toBeCloseTo(1.2);

    expect(getNpcRoundStatMultiplier("노말", 1)).toBeCloseTo(1.0);
    expect(getNpcRoundStatMultiplier("노말", 2)).toBeCloseTo(1.3);
    expect(getNpcRoundStatMultiplier("노말", 3)).toBeCloseTo(1.6);

    expect(getNpcRoundStatMultiplier("하드", 1)).toBeCloseTo(1.0);
    expect(getNpcRoundStatMultiplier("하드", 2)).toBeCloseTo(1.5);
    expect(getNpcRoundStatMultiplier("하드", 3)).toBeCloseTo(2.0);
  });

  test("scales all NPC stats (including HP, megaData, stanceData) while keeping player stats unchanged", () => {
    const scizorSample = sampleList.getDataBySampleName("메가핫삼");
    const aegiSample = sampleList.getDataBySampleName("킬가르도");

    const playerMon = generatePokemonInstance(scizorSample, "player", { difficulty: "하드", round: 3 });
    expect(playerMon.maxHp).toBe(scizorSample.hp);
    expect(playerMon.o.stat.atk).toBe(scizorSample.stat.atk);
    expect(playerMon.o.megaData.stat.atk).toBe(scizorSample.megaData.stat.atk);

    const npcEasyR2 = generatePokemonInstance(scizorSample, "npc", { difficulty: "이지", round: 2 });
    expect(npcEasyR2.maxHp).toBe(Math.floor(scizorSample.hp * 1.1));
    expect(npcEasyR2.o.stat.atk).toBe(Math.floor(scizorSample.stat.atk * 1.1));
    expect(npcEasyR2.o.stat.speed).toBe(Math.floor(scizorSample.stat.speed * 1.1));
    expect(npcEasyR2.o.megaData.stat.atk).toBe(Math.floor(scizorSample.megaData.stat.atk * 1.1));

    const npcNormalR3 = generatePokemonInstance(scizorSample, "npc", { difficulty: "노말", round: 3 });
    expect(npcNormalR3.maxHp).toBe(Math.floor(scizorSample.hp * 1.6));
    expect(npcNormalR3.o.stat.def).toBe(Math.floor(scizorSample.stat.def * 1.6));
    expect(npcNormalR3.o.stat.cdef).toBe(Math.floor(scizorSample.stat.cdef * 1.6));

    const npcHardAegiR3 = generatePokemonInstance(aegiSample, "npc", { difficulty: "하드", round: 3 });
    expect(npcHardAegiR3.maxHp).toBe(Math.floor(aegiSample.hp * 2.0));
    expect(npcHardAegiR3.o.stanceData.shieldStat.def).toBe(Math.floor(aegiSample.stanceData.shieldStat.def * 2.0));
    expect(npcHardAegiR3.o.stanceData.bladeStat.atk).toBe(Math.floor(aegiSample.stanceData.bladeStat.atk * 2.0));
  });
});
