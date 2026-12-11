import { createBattle } from "../../entity/Battle";
import {
  AUGMENT_LIST,
  getBlockedAugmentIdsForPokemon,
  isGimmickAugment,
  hasPokemonAnyGimmick,
} from "../../entity/Augment/AugmentData";
import { applyDynamax, restoreDynamax, isDynamaxAble } from "../../entity/Skill/DymaxMove";
import { isTeraAble } from "../../entity/Skill/Terastal";
import { rollTeamAugments } from "../../entity/Augment/util/augmentRoll";

const findAugment = (id) => AUGMENT_LIST.find((a) => a.id === id);

const ensureAllSkillTypesForGimmickChecks = (pokemon) => {
  // Give normal, fire, water, electric attack skills so max/Z move base checks pass unless gimmick-blocked
  pokemon.skill[1] = { name: "몸통박치기", type: "노말", power: 80, accur: 100, pp: 10, prior: 0, stype: "atk" };
  pokemon.skill[2] = { name: "화염방사", type: "불꽃", power: 90, accur: 100, pp: 15, prior: 0, stype: "catk" };
  pokemon.skill[3] = { name: "파도타기", type: "물", power: 90, accur: 100, pp: 15, prior: 0, stype: "catk" };
  pokemon.skill[4] = { name: "10만볼트", type: "전기", power: 90, accur: 100, pp: 15, prior: 0, stype: "catk" };
};

describe("pokemon & party gimmick exclusivity rules", () => {
  const gimmickIds = ["dynamax", "dynamaxBand", "terastal", "terastalOrb", "maxFlare", "breakneckBlitz"];

  test("blocks all gimmick augments when a pokemon can Mega Evolve or holds a Z-Crystal", () => {
    const battle = createBattle(["윈디", "갸라도스", "럭키"], ["팬텀", "파르셀", "나인테일"]);
    const p1 = battle.player;
    ensureAllSkillTypesForGimmickChecks(p1);

    // Mega Stone holder
    p1.item = "윈디나이트";
    expect(hasPokemonAnyGimmick(p1)).toBe(true);
    const blockedMega = getBlockedAugmentIdsForPokemon(p1, battle);
    gimmickIds.forEach((id) => {
      expect(blockedMega.has(id)).toBe(true);
      expect(findAugment(id).isEligible(p1, battle)).toBe(false);
    });
    expect(rollTeamAugments([p1], battle, { count: 50 })[p1.originalIndex].some((a) => isGimmickAugment(a))).toBe(false);

    // Z-Crystal holder
    const battle2 = createBattle(["윈디", "갸라도스", "럭키"], ["팬텀", "파르셀", "나인테일"]);
    const zHolder = battle2.player;
    ensureAllSkillTypesForGimmickChecks(zHolder);
    zHolder.item = "노말Z";
    expect(hasPokemonAnyGimmick(zHolder)).toBe(true);
    const blockedZ = getBlockedAugmentIdsForPokemon(zHolder, battle2);
    gimmickIds.forEach((id) => {
      expect(blockedZ.has(id)).toBe(true);
      expect(findAugment(id).isEligible(zHolder, battle2)).toBe(false);
    });
  });

  test("blocks 다이기술 and Z기술 when holding 테라스탈오브 or 다이버섯, while keeping in-battle activation", () => {
    const battleTera = createBattle(["윈디", "갸라도스", "럭키"], ["팬텀", "파르셀", "나인테일"]);
    const pTera = battleTera.player;
    ensureAllSkillTypesForGimmickChecks(pTera);
    pTera.applyAugment(findAugment("terastalOrb"), battleTera);

    expect(isTeraAble(pTera, battleTera)).toBe(true);
    gimmickIds.forEach((id) => {
      expect(findAugment(id).isEligible(pTera, battleTera)).toBe(false);
    });

    const battleDyn = createBattle(["윈디", "갸라도스", "럭키"], ["팬텀", "파르셀", "나인테일"]);
    const pDyn = battleDyn.player;
    ensureAllSkillTypesForGimmickChecks(pDyn);
    pDyn.applyAugment(findAugment("dynamaxBand"), battleDyn);

    expect(isDynamaxAble(pDyn, battleDyn)).toBe(true);
    gimmickIds.forEach((id) => {
      expect(findAugment(id).isEligible(pDyn, battleDyn)).toBe(false);
    });
  });

  test("keeps 테라스탈 and other gimmicks blocked even after 3-turn dynamax ends", () => {
    const battle = createBattle(["윈디", "갸라도스", "럭키"], ["팬텀", "파르셀", "나인테일"]);
    const p1 = battle.player;
    ensureAllSkillTypesForGimmickChecks(p1);

    applyDynamax(p1, 3, battle);
    restoreDynamax(p1);

    expect(isTeraAble(p1, battle)).toBe(false);
    gimmickIds.forEach((id) => {
      expect(findAugment(id).isEligible(p1, battle)).toBe(false);
    });
  });

  test("allows only one party member per gimmick family: A(다이기술) blocks B(다이맥스/다이버섯/다이기술), while Mega + Dynamax + Z-Move on A/B/C works", () => {
    // 1) A has 다이기술 -> B cannot roll dynamax, dynamaxBand, or maxHydro, but can roll Z기술 / 테라스탈
    const battle1 = createBattle(["윈디", "갸라도스", "럭키"], ["팬텀", "파르셀", "나인테일"]);
    const [a1, b1] = [battle1.player, battle1.playerBench1];
    ensureAllSkillTypesForGimmickChecks(a1);
    ensureAllSkillTypesForGimmickChecks(b1);
    a1.item = "먹다남은음식";
    b1.item = "먹다남은음식";
    a1.applyAugment(findAugment("maxFlare"), battle1, { replaceSlot: 2 });

    expect(findAugment("dynamax").isEligible(b1, battle1)).toBe(false);
    expect(findAugment("dynamaxBand").isEligible(b1, battle1)).toBe(false);
    expect(findAugment("maxGeyser").isEligible(b1, battle1)).toBe(false);
    expect(findAugment("terastalOrb").isEligible(b1, battle1)).toBe(true);
    expect(findAugment("breakneckBlitz").isEligible(b1, battle1)).toBe(true);

    // Put B active to test active-only terastal
    battle1.player = b1;
    battle1.playerBench1 = a1;
    expect(findAugment("terastal").isEligible(b1, battle1)).toBe(true);
    expect(findAugment("dynamax").isEligible(b1, battle1)).toBe(false);

    // 2) A has Mega Evolution, B has Dynamax Band -> C can still get Z-Move (but not Dynamax)
    const battle2 = createBattle(["윈디", "갸라도스", "럭키"], ["팬텀", "파르셀", "나인테일"]);
    const [a2, b2, c2] = [battle2.player, battle2.playerBench1, battle2.playerBench2];
    ensureAllSkillTypesForGimmickChecks(a2);
    ensureAllSkillTypesForGimmickChecks(b2);
    ensureAllSkillTypesForGimmickChecks(c2);
    a2.item = "윈디나이트";
    b2.item = "먹다남은음식";
    c2.item = "먹다남은음식";
    b2.applyAugment(findAugment("dynamaxBand"), battle2);

    expect(findAugment("breakneckBlitz").isEligible(c2, battle2)).toBe(true);
    expect(findAugment("dynamaxBand").isEligible(c2, battle2)).toBe(false);
    expect(findAugment("maxGeyser").isEligible(c2, battle2)).toBe(false);
    expect(findAugment("terastalOrb").isEligible(c2, battle2)).toBe(true);
  });

  test("never puts two gimmick augments in the same rolled choice list", () => {
    const battle = createBattle(["윈디", "갸라도스", "럭키"], ["팬텀", "파르셀", "나인테일"]);
    const p1 = battle.player;
    ensureAllSkillTypesForGimmickChecks(p1);
    p1.item = "먹다남은음식";

    for (let i = 0; i < 30; i++) {
      const choices = rollTeamAugments([p1], battle, { count: 20 })[p1.originalIndex];
      const gimmickChoices = choices.filter((a) => isGimmickAugment(a));
      expect(gimmickChoices.length).toBeLessThanOrEqual(1);
    }
  });
});
