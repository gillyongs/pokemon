import sampleList from "../entity/Pokemon/pokemonSampleList";
import PokemonData from "../entity/Pokemon/PokemonData";
import { getSkillListForPokemon } from "../entity/Skill/PokemonSkillList";

test("Dudunsparce is available as an Asurajang sample with the requested set", () => {
  const sample = sampleList.augmentItems.find((item) => item.sampleName === "노고고치");

  expect(sample).toBeDefined();
  expect(sample.uniqueKey).toBe("0982");
  expect(sample.item).toBe("먹다남은음식");
  expect(sample.abil.name).toBe("하늘의은총");
  expect(sample.evs.hp).toBe(252);
  expect(sample.evs.def).toBe(252);
  expect([sample.skill[1].name, sample.skill[2].name, sample.skill[3].name, sample.skill[4].name]).toEqual([
    "뱀눈초리",
    "에어슬래시",
    "방어",
    "대타출동",
  ]);
  expect(PokemonData.getPokemonDataByUniqueKey("0982")).toMatchObject({
    hp: 125,
    atk: 100,
    def: 80,
    catk: 85,
    cdef: 75,
    speed: 55,
    type1: "노말",
    type2: null,
  });
});

test("Dudunsparce learnset contains the provided moves and prioritizes the main list", () => {
  const learnset = getSkillListForPokemon("0982");

  expect(learnset.filter((skill) => skill.isCore).map((skill) => skill.name)).toEqual([
    "뱀눈초리",
    "날개쉬기",
    "스텔스록",
    "폭음파",
    "박치기",
    "에어슬래시",
    "하이퍼드릴",
    "스톤샤워",
    "사념의박치기",
    "명상",
    "똬리틀기",
  ]);
  expect(learnset).toHaveLength(87);
  expect(learnset.map((skill) => skill.name)).toContain("테라버스트");
});
