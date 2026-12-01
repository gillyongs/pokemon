import { createBattle } from "../../entity/Battle";
import { AUGMENT_LIST } from "../../entity/Augment/AugmentData";
import skillEffectSearch from "../../entity/Skill/SkillEffect";

describe("muhyeongjidok augment", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("has expected metadata", () => {
    const aug = AUGMENT_LIST.find((a) => a.id === "muhyeongjidok");
    expect(aug).toBeDefined();
    expect(aug.name).toBe("무형지독");
    expect(aug.cost).toBe(1);
    expect(aug.desc).toContain("85% 확률로 상대를 독");
    expect(aug.desc).toContain("15% 확률로 자신이 중독");
  });

  test("poisons opponent at 85% and self at 15% on attack", () => {
    const aug = AUGMENT_LIST.find((a) => a.id === "muhyeongjidok");
    const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
    const attacker = battle.player;
    const defender = battle.npc;

    attacker.applyAugment(aug, battle);
    battle.turn.atk = "player";
    battle.turn.def = "npc";
    attacker.turn.useSkill = { name: "몸통박치기", stype: "atk", feature: {} };

    const randomSpy = jest.spyOn(Math, "random").mockReturnValueOnce(0.1).mockReturnValueOnce(0.1);
    skillEffectSearch("공통")(battle, () => {}, {});
    expect(defender.ailment.poison).toBe(true);
    expect(attacker.ailment.poison).toBe(true);

    randomSpy.mockReset();
    defender.resetAilment();
    attacker.resetAilment();

    randomSpy.mockReturnValueOnce(0.9).mockReturnValueOnce(0.2);
    skillEffectSearch("공통")(battle, () => {}, {});
    expect(defender.ailment.poison).toBeNull();
    expect(attacker.ailment.poison).toBeNull();
  });

  test("mandokbulchim prevents self-poison from muhyeongjidok", () => {
    const muhyeong = AUGMENT_LIST.find((a) => a.id === "muhyeongjidok");
    const mandok = AUGMENT_LIST.find((a) => a.id === "mandokbulchim");
    const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
    const attacker = battle.player;
    const defender = battle.npc;

    attacker.applyAugment(muhyeong, battle);
    attacker.applyAugment(mandok, battle);
    battle.turn.atk = "player";
    battle.turn.def = "npc";
    attacker.turn.useSkill = { name: "몸통박치기", stype: "atk", feature: {} };

    jest.spyOn(Math, "random").mockReturnValueOnce(0.1).mockReturnValueOnce(0.1);
    skillEffectSearch("공통")(battle, () => {}, {});
    expect(defender.ailment.poison).toBe(true);
    expect(attacker.ailment.poison).toBeNull();
  });
});
