// npm test -- --watchAll=false src/test/pokemonQuiz.test.js
import { getAugmentedStat } from "../calc/getStat";
import { createBattle } from "../entity/Battle";
import { getAugmentDesc, isPermanentAugment } from "../entity/Augment/AugmentData";
import { findAugmentById } from "../entity/Augment/util/augmentRegistry";
import { createRoundContinuationSave, parseBattleSave } from "../util/battleSave";

describe("포켓몬 퀴즈", () => {
  test.each([
    [true, 1.3],
    [false, 1],
  ])("always grants a permanent buff; correct=%s applies a %sx stat multiplier and carries the result", (isCorrect, multiplier) => {
    const battle = createBattle(["파르셀", "팬텀", "윈디"], ["한카리아스", "윈디", "갸라도스"]);
    const pokemon = battle.player;
    const quiz = findAugmentById("pokemonQuiz");
    const baseStat = getAugmentedStat(pokemon, "atk", battle);

    pokemon.applyAugment(quiz, battle, { isCorrect });

    const permanentBuff = pokemon.augments.find((augment) => augment.id === "pokemonQuizExpert");
    expect(permanentBuff).toMatchObject({
      name: "포켓몬 퀴즈",
      pokemonQuizCorrect: isCorrect,
      permanent: true,
    });
    expect(isPermanentAugment(permanentBuff)).toBe(true);
    expect(getAugmentDesc(permanentBuff, pokemon)).toBe(
      isCorrect
        ? "퀴즈를 맞춰 모든 능력치가 1.3배 증가하는 영구 버프를 획득했습니다."
        : "퀴즈를 틀렸지만 영구 버프를 획득했습니다. 능력치 증가 효과는 없습니다."
    );
    expect(getAugmentedStat(pokemon, "atk", battle)).toBe(Math.round(baseStat * multiplier));

    const save = parseBattleSave(
      createRoundContinuationSave({
        routeState: { difficulty: "노말", round: 1, team1: ["파르셀", "팬텀", "윈디"] },
        battle,
      })
    );
    expect(
      save.routeState.carriedAugments[0].find((augment) => augment.id === "pokemonQuizExpert")
        .pokemonQuizCorrect
    ).toBe(isCorrect);
  });
});
