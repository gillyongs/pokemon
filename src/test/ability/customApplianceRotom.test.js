import { createBattle } from "../../entity/Battle";
import PokemonData from "../../entity/Pokemon/PokemonData";
import sampleList from "../../entity/Pokemon/pokemonSampleList";
import pokemonSkillList from "../../entity/Skill/PokemonSkillList";
import skillList from "../../entity/Skill/skillList";
import { afterSkillCheck } from "../../service/skillCheck/skillCheck";

test("customAppliance Rotom sample, learnset, and form/type transformations work for Fire/Water/Grass/Flying/Ice moves", () => {
  const sample = sampleList.augmentItems.find((s) => s.sampleName === "로토무 (맞춤가구)");
  expect(sample).toBeDefined();
  expect(sample.abil?.name || sample.abil).toBe("맞춤가구");
  expect([sample.skill[1].name, sample.skill[2].name, sample.skill[3].name, sample.skill[4].name]).toEqual(["하이드로펌프", "오버히트", "리프스톰", "10만볼트"]);

  const learnset = pokemonSkillList.getSkillListForPokemon("0479");
  expect(learnset.filter((s) => s.isCore).map((s) => s.name)).toEqual(["하이드로펌프", "오버히트", "리프스톰", "10만볼트", "에어슬래시", "눈보라", "볼트체인지"]);
  expect(learnset.map((s) => s.name)).not.toContain("전자부유");

  const battle = createBattle([sample, "팬텀", "윈디"], ["나인테일", "파르셀", "윈디"]);
  const rotom = battle.player;
  const baseData = PokemonData.getPokemonDataByUniqueKey("0479");
  expect({ hp: baseData.hp, atk: baseData.atk, def: baseData.def, catk: baseData.catk, cdef: baseData.cdef, speed: baseData.speed }).toEqual({ hp: 50, atk: 65, def: 107, catk: 105, cdef: 107, speed: 86 });
  expect(rotom.img_id || rotom.uniqueKey).toBe("0479");
  expect(rotom.type1).toBe("전기");
  expect(rotom.type2).toBe("고스트");

  battle.turn.atk = "player";
  battle.turn.def = "npc";
  battle.turn.fastActUser = "player";

  // 전기 기술은 변신하지 않음
  rotom.turn.useSkill = skillList.search("10만볼트");
  afterSkillCheck(battle, () => {});
  expect(rotom.img_id || rotom.uniqueKey).toBe("0479");
  expect(rotom.type2).toBe("고스트");

  const cases = [
    ["오버히트", "불꽃", "0479-h"],
    ["하이드로펌프", "물", "0479-w"],
    ["리프스톰", "풀", "0479-c"],
    ["에어슬래시", "비행", "0479-s"],
    ["눈보라", "얼음", "0479-f"],
  ];

  cases.forEach(([moveName, expectedType2, expectedImg]) => {
    rotom.turn.useSkill = skillList.search(moveName);
    afterSkillCheck(battle, () => {});
    expect(rotom.type1).toBe("전기");
    expect(rotom.type2).toBe(expectedType2);
    expect(rotom.img_id).toBe(expectedImg);
  });

  // 전기 기술 사용 시 현재 폼 유지
  rotom.turn.useSkill = skillList.search("10만볼트");
  afterSkillCheck(battle, () => {});
  expect(rotom.type1).toBe("전기");
  expect(rotom.type2).toBe("얼음");
  expect(rotom.img_id).toBe("0479-f");
});
