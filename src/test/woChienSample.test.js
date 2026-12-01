import { createBattle } from "../entity/Battle";
import { getSkillListForPokemon } from "../entity/Skill/PokemonSkillList";

test("Wo-Chien has the requested defensive Leech Seed set", () => {
  const battle = createBattle(["총지엔", "팬텀", "윈디"], ["한카리아스", "윈디", "갸라도스"]);
  const pokemon = battle.player;

  expect(pokemon.uniqueKey).toBe("1001");
  expect([1, 2, 3, 4].map((slot) => pokemon.skill[slot].name)).toEqual(["씨뿌리기", "대타출동", "방어", "속임수"]);
  expect(pokemon.item).toBe("먹다남은음식");
  expect(pokemon.abil.name).toBe("재앙의목간");
  expect(pokemon.role).toBe("막이");
});

test("Wo-Chien learnset orders its top usage moves and includes all 52 moves", () => {
  const skillList = getSkillListForPokemon("1001");

  expect(skillList.filter((skill) => skill.isCore).map((skill) => skill.name)).toEqual([
    "씨뿌리기",
    "대타출동",
    "방어",
    "속임수",
    "기가드레인",
    "탁쳐서떨구기",
    "카타스트로피",
    "검은눈빛",
    "도발",
  ]);
  expect(skillList).toHaveLength(52);
});
