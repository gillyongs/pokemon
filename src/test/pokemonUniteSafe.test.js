import { createBattle } from "../entity/Battle";
import { AUGMENT_LIST } from "../entity/Augment/AugmentData";
import { getEligibleAugmentsFromPool, POKEMON_UNITE_AUGMENT_IDS } from "../entity/Augment/util/augmentRules";

describe("포켓몬 유나이트는 안전합니다! (pokemonUniteSafe)", () => {
  test("12종 풀 중 해당 포켓몬/팀이 획득 가능한 증강만 필터링", () => {
    const battle = createBattle(["팬텀", "럭키", "갸라도스"], ["나인테일", "파르셀", "찌르호크"]);
    const gengar = battle.player; // 특수형
    const bench = battle.playerBench1;

    const aug = AUGMENT_LIST.find((entry) => entry.id === "pokemonUniteSafe");
    expect(aug).toBeTruthy();
    expect(aug.name).toBe("포켓몬 유나이트는 안전합니다!");
    expect(aug.selectFromPoolIds).toEqual(POKEMON_UNITE_AUGMENT_IDS);
    expect(POKEMON_UNITE_AUGMENT_IDS).toHaveLength(12);

    // 특수형 포켓몬은 물리 전용(attackWeight, accelList) 제외
    const gengarIds = getEligibleAugmentsFromPool(POKEMON_UNITE_AUGMENT_IDS, gengar, battle).map((a) => a.id);
    expect(gengarIds).not.toContain("attackWeight");
    expect(gengarIds).not.toContain("accelList");
    expect(gengarIds).toContain("spAtkSpecs");
    expect(gengarIds).toContain("slickSpoon");
    expect(gengarIds).toContain("resonantGuard");

    // 이미 보유한 증강(aeosCookie) 및 상호배타 증강(spiritVisage -> rescueHood, 팀 보호막 -> resonantGuard) 제외
    gengar.applyAugment(AUGMENT_LIST.find((a) => a.id === "aeosCookie"), battle);
    gengar.applyAugment(AUGMENT_LIST.find((a) => a.id === "spiritVisage"), battle);
    bench.applyAugment(AUGMENT_LIST.find((a) => a.id === "bestDefense"), battle);

    const filteredIds = getEligibleAugmentsFromPool(POKEMON_UNITE_AUGMENT_IDS, gengar, battle).map((a) => a.id);
    expect(filteredIds).not.toContain("aeosCookie");
    expect(filteredIds).not.toContain("rescueHood");
    expect(filteredIds).not.toContain("resonantGuard");
    expect(filteredIds).toContain("chargeCharm");
  });
});
