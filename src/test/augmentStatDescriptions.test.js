import { getMultiplier } from "../calc/rankStat";
import { getAugmentedStat } from "../calc/getStat";
import { speedCalculate } from "../calc/speedCheck";
import { createBattle } from "../entity/Battle";
import {
  AUGMENT_LIST,
  getAugmentDesc,
  getAugmentLogModalText,
  getAugmentSelDesc,
  getAugmentStatusModalText,
} from "../entity/Augment/AugmentData";

describe("스탯 기반 추가 피해 설명", () => {
  test("shows the current defense value for 난폭한 일격", () => {
    const battle = createBattle(["파르셀", "팬텀", "윈디"], ["한카리아스", "윈디", "갸라도스"]);
    const pokemon = battle.player;
    pokemon.tempStatus.rank.def = 1;
    const defense = Math.floor(getAugmentedStat(pokemon, "def", battle) * getMultiplier(1));
    const augment = AUGMENT_LIST.find((entry) => entry.id === "brutalStrikes");
    const expected = `상대를 공격 시 자신의 방어력(${defense})만큼 추가 데미지를 입힙니다.`;

    expect(getAugmentDesc(augment, pokemon, battle)).toBe(expected);
    expect(getAugmentSelDesc(augment, pokemon, battle)).toBe(expected);
    expect(getAugmentStatusModalText(augment, pokemon, battle)).toBe(expected);
    expect(getAugmentLogModalText(augment, pokemon, "", null, battle)).toBe(expected);
  });

  test("shows the current defense and retaliation damage for 가시갑옷", () => {
    const battle = createBattle(["파르셀", "팬텀", "윈디"], ["한카리아스", "윈디", "갸라도스"]);
    const pokemon = battle.player;
    pokemon.tempStatus.rank.def = 1;
    const defense = Math.floor(getAugmentedStat(pokemon, "def", battle) * getMultiplier(1));
    const damage = Math.max(1, Math.floor(defense * 0.5));
    const augment = AUGMENT_LIST.find((entry) => entry.id === "thornmail");
    const expected = `체력 + 150, 방어 + 75\n공격에 맞으면 적에게 자신의 방어 수치의 절반(${damage})만큼 피해를 입힙니다.`;

    expect(getAugmentDesc(augment, pokemon, battle)).toBe(expected);
    expect(getAugmentSelDesc(augment, pokemon, battle)).toBe(expected);
    expect(getAugmentStatusModalText(augment, pokemon, battle)).toBe(expected);
    expect(getAugmentLogModalText(augment, pokemon, "", null, battle)).toBe(expected);
  });

  test("shows the current speed value for 속도는 곧 무게", () => {
    const battle = createBattle(["파르셀", "팬텀", "윈디"], ["한카리아스", "윈디", "갸라도스"]);
    const pokemon = battle.player;
    pokemon.tempStatus.rank.speed = 1;
    const speed = Math.floor(speedCalculate(pokemon, null, battle));
    const augment = AUGMENT_LIST.find((entry) => entry.id === "speedIsWeight");
    const expected = `상대를 공격 시 자신의 스피드(${speed})만큼 추가 데미지를 입힙니다.`;

    expect(getAugmentDesc(augment, pokemon, battle)).toBe(expected);
    expect(getAugmentSelDesc(augment, pokemon, battle)).toBe(expected);
    expect(getAugmentStatusModalText(augment, pokemon, battle)).toBe(expected);
    expect(getAugmentLogModalText(augment, pokemon, "", null, battle)).toBe(expected);
  });
});
