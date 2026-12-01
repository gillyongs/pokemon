import sampleList from "../../entity/Pokemon/pokemonSampleList";
import PokemonData from "../../entity/Pokemon/PokemonData";
import { getSkillListForPokemon } from "../../entity/Skill/PokemonSkillList";
import { useBattleStore } from "../../store/battleStore";
import { damageCalculate } from "../../calc/damageCalculate";
import { AUGMENT_LIST, deleted_augment, getAugmentDesc, isNormalAugment } from "../../entity/Augment/AugmentData";

const createMockQueue = () => {
  const entries = [];
  return {
    entries,
    initQueue: jest.fn(),
    enqueue: jest.fn((battle, text, id, extra) => {
      entries.push({ battle, text, id, extra });
    }),
  };
};

test("presetAugments are configured on the specified mayhem-exclusive samples only", () => {
  expect(sampleList.getDataBySampleName("레지기가스").presetAugments).toEqual([]);
  expect(sampleList.getDataBySampleName("레지기가스").abil.name).toBe("패스트스타트");
  expect(PokemonData.getPokemonDataByUniqueKey("0486").abilList).toEqual(["패스트스타트", "슬로스타트"]);
  expect(AUGMENT_LIST.some((a) => ["legendaryTitan", "fastStarter", "soaring", "klinklangGear", "mewtwoStrikesBack", "veteranPrivilege", "threeThousandYears", "evioliteShuckle", "cyberneticFusionSupport"].includes(a.id))).toBe(false);
  expect(deleted_augment.map((a) => a.id)).toEqual(["legendaryTitan", "fastStarter", "soaring", "klinklangGear", "mewtwoStrikesBack", "veteranPrivilege", "threeThousandYears", "evioliteShuckle", "cyberneticFusionSupport"]);
  const regigigasSkills = getSkillListForPokemon("0486").map((s) => s.name);
  expect(regigigasSkills).toContain("묵사발");
  expect(regigigasSkills).toContain("하드프레스");
  expect(regigigasSkills).toContain("탁쳐서떨구기");

  expect(sampleList.getDataBySampleName("켄타로스 (1세대)").presetAugments).toEqual([
    "specialSwordAndShield",
    "lostTechnologyBlizzard",
    "lostTechnologyHyperBeam",
  ]);
  expect(sampleList.getDataBySampleName("뮤츠 (1세대)").presetAugments).toEqual([
    "specialSwordAndShield",
    "lostTechnologyBlizzard",
    "lostTechnologyPsychic",
  ]);
  expect(sampleList.getDataBySampleName("휘석 플라엣테").presetAugments).toEqual(["eviolite"]);
  expect(sampleList.getDataBySampleName("휘석 단단지").presetAugments).toEqual(["eviolite"]);
  expect(sampleList.getDataBySampleName("절각참 (6세대)").presetAugments).toEqual(["eviolite"]);

  expect(sampleList.getDataBySampleName("이븐곰").presetAugments).toEqual([]);
  expect(sampleList.getDataBySampleName("에이스번").presetAugments).toEqual([]);
  expect(sampleList.getDataBySampleName("플라엣테").presetAugments).toEqual([]);
});

test("initBattleRound applies preset augments and synergies when mayhemMode is true", () => {
  const queue = createMockQueue();
  useBattleStore.getState().initBattleRound({
    locationState: {
      team1: ["레지기가스", "켄타로스 (1세대)", "휘석 플라엣테"],
      team2: ["뮤츠 (1세대)", "휘석 단단지", "에이스번"],
      mayhemMode: true,
    },
    gameOption: { difficulty: "normal", teamOption: "자율", mayhemMode: true },
    queueObject: queue,
  });

  const battle = useBattleStore.getState().battleLive;

  // 레지기가스: 샘플 기본 특성이 패스트스타트이며 일반 증강 슬롯은 비어 있음
  expect(battle.player.abil.name).toBe("패스트스타트");
  expect((battle.player.augments || []).filter((a) => isNormalAugment(a))).toHaveLength(0);
  expect(queue.entries.some((e) => e.id === "bs_start_augment")).toBe(true);

  // 켄타로스 (1세대): 전용 증강 3종 + 시너지 + 눈보라 강화
  expect(battle.playerBench1.hasAugment("specialSwordAndShield")).toBe(true);
  expect(battle.playerBench1.hasAugment("lostTechnologyBlizzard")).toBe(true);
  expect(battle.playerBench1.hasAugment("lostTechnologyHyperBeam")).toBe(true);
  expect(battle.playerBench1.hasAugment("lostTechnologyCritical")).toBe(true);
  const blizzardSlot = [1, 2, 3, 4].find((s) => battle.playerBench1.skill[s]?.name === "눈보라");
  expect(battle.playerBench1.skill[blizzardSlot].power).toBe(120);
  expect(battle.playerBench1.skill[blizzardSlot].accur).toBe(90);
  expect(battle.playerBench1.skill[blizzardSlot].isLostTechnologyBlizzard).toBe(true);

  // 휘석 플라엣테: 진화의 휘석
  expect(battle.playerBench2.hasAugment("eviolite")).toBe(true);
  expect(battle.playerBench2.item).toBe("진화의휘석");

  // NPC 측에도 프리셋 증강 적용 (뮤츠 3종+시너지, 단단지 휘석)
  expect(battle.npc.hasAugment("specialSwordAndShield")).toBe(true);
  expect(battle.npc.hasAugment("lostTechnologyBlizzard")).toBe(true);
  expect(battle.npc.hasAugment("lostTechnologyPsychic")).toBe(true);
  expect(battle.npc.hasAugment("lostTechnologyCritical")).toBe(true);
  expect(battle.npcBench1.hasAugment("eviolite")).toBe(true);
});

test("initBattleRound shows start augment prompt when all teammates already have 3 normal preset augments", () => {
  const queue = createMockQueue();
  useBattleStore.getState().initBattleRound({
    locationState: {
      team1: ["켄타로스 (1세대)", "뮤츠 (1세대)", "켄타로스 (1세대)"],
      team2: ["에이스번", "팬텀", "럭키"],
      mayhemMode: true,
    },
    gameOption: { difficulty: "normal", teamOption: "자율", mayhemMode: true },
    queueObject: queue,
  });

  expect(queue.entries.some((e) => e.id === "bs_start_augment")).toBe(true);
});

test("Tauros augment descriptions evaluate without hasAugmentOnTeam error and Bisharp gets Knock Off", () => {
  const tauros = sampleList.getDataBySampleName("켄타로스 (1세대)");
  tauros.presetAugments.forEach((id) => {
    const aug = AUGMENT_LIST.find((a) => a.id === id);
    expect(() => getAugmentDesc(aug, tauros)).not.toThrow();
  });

  const queue = createMockQueue();
  useBattleStore.getState().initBattleRound({
    locationState: {
      team1: ["절각참 (6세대)", "에이스번", "팬텀"],
      team2: ["에이스번", "팬텀", "럭키"],
      mayhemMode: true,
    },
    gameOption: { difficulty: "normal", teamOption: "자율", mayhemMode: true },
    queueObject: queue,
  });

  const battle = useBattleStore.getState().battleLive;
  expect(battle.player.hasAugment("eviolite")).toBe(true);
  expect(battle.player.skill[1].name).toBe("기습");
  expect(battle.player.skill[1].power).toBe(80);
  const bisharpLearnset = getSkillListForPokemon("0625").map((s) => s.name);
  expect(bisharpLearnset).toContain("기습+");
  expect(bisharpLearnset).not.toContain("기습");
  const kingambitLearnset = getSkillListForPokemon("0983").map((s) => s.name);
  expect(kingambitLearnset).toContain("기습");
  expect(kingambitLearnset).not.toContain("기습+");

  const blizzardAug = AUGMENT_LIST.find((a) => a.id === "lostTechnologyBlizzard");
  const hyperBeamAug = AUGMENT_LIST.find((a) => a.id === "lostTechnologyHyperBeam");
  expect(blizzardAug.cost).toBe(1);
  expect(hyperBeamAug.cost).toBe(0);
  const laprasLike = { name: "라프라스", skill: { 1: { name: "눈보라" }, 2: { name: "파괴광선" } } };
  const taurosLike = { name: "켄타로스", skill: { 1: { name: "눈보라" }, 2: { name: "파괴광선" } } };
  const mewtwoLike = { name: "뮤츠", skill: { 1: { name: "눈보라" }, 2: { name: "파괴광선" } } };
  expect(blizzardAug.isEligible(laprasLike)).toBe(false);
  expect(blizzardAug.isEligible(taurosLike)).toBe(true);
  expect(blizzardAug.isEligible(mewtwoLike)).toBe(true);
  expect(hyperBeamAug.isEligible(mewtwoLike)).toBe(false);
  expect(hyperBeamAug.isEligible(taurosLike)).toBe(true);

  const hbBattle = useBattleStore.getState().battleLive;
  hbBattle.turn.atk = "player";
  hbBattle.turn.def = "npc";
  hbBattle.turn.atkSN = 1;
  hbBattle.player.skill[1] = { ...hbBattle.player.skill[1], name: "파괴광선", type: "노말", power: 150, stype: "atk" };
  hbBattle.player.turn.useSkill = hbBattle.player.skill[1];
  const baseDmg = damageCalculate(hbBattle, null, { randNum: 100 });
  hbBattle.player.applyAugment(hyperBeamAug, hbBattle, { replaceSlot: 1 });
  hbBattle.player.turn.useSkill = hbBattle.player.skill[1];
  const boostedDmg = damageCalculate(hbBattle, null, { randNum: 100 });
  expect(boostedDmg).toBeGreaterThanOrEqual(baseDmg * 2 - 2);

  const taurosGen1Skills = getSkillListForPokemon(sampleList.getDataBySampleName("켄타로스 (1세대)")).map((s) => s.name);
  expect(taurosGen1Skills).toContain("파괴광선");
  expect(taurosGen1Skills).toContain("누르기");
  expect(taurosGen1Skills).not.toContain("인파이트");

  const mewtwoGen1Skills = getSkillListForPokemon(sampleList.getDataBySampleName("뮤츠 (1세대)")).map((s) => s.name);
  const mewtwoNormalSkills = getSkillListForPokemon(sampleList.getDataBySampleName("뮤츠")).map((s) => s.name);
  expect(mewtwoGen1Skills).toContain("사이코키네시스");
  expect(mewtwoGen1Skills).toContain("배리어");
  expect(mewtwoNormalSkills).not.toContain("배리어");
});
