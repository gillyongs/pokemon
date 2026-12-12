import { createBattle } from "../../entity/Battle";
import { AUGMENT_LIST, isSkillAugment, getAugmentTopRightBadge } from "../../entity/Augment/AugmentData";
import skillList from "../../entity/Skill/skillList";
import skillEffectSearch from "../../entity/Skill/SkillEffect";
import { getSkillFailResult } from "../../service/skillCheck/skillFailCheck";

describe("reverseCursedTechnique (반전술식)", () => {
  test("registers skill and augment metadata correctly and replaces chosen skill slot", () => {
    const aug = AUGMENT_LIST.find((a) => a.id === "reverseCursedTechnique");
    expect(aug).toBeDefined();
    expect(aug.name).toBe("반전술식");
    expect(aug.replaceSkillName).toBe("반전술식");
    expect(isSkillAugment(aug)).toBe(true);
    expect(getAugmentTopRightBadge(aug)).toEqual({ label: "기술", variant: "orange" });

    const skill = skillList.search("반전술식");
    expect(skill).toBeDefined();
    expect(skill.type).toBe("에스퍼");
    expect(skill.stype).toBe("buf");
    expect(skill.pp).toBe(8); // 기본 PP 5 -> 포인트맥스 적용 8 (HP회복과 동일)
    expect(skill.feature?.heal).toBe(true);
    expect(skill.feature?.onlyAugment).toBe(true);

    const battle = createBattle(["윈디", "갸라도스", "럭키"], ["팬텀", "파르셀", "나인테일"]);
    const p = battle.player;
    expect(aug.isEligible(p, battle)).toBe(true);

    p.applyAugment(aug, battle, { replaceSlot: 3 });
    expect(p.skill[3].name).toBe("반전술식");
    expect(p.pp[3]).toBe(8);
    expect(aug.isEligible(p, battle)).toBe(false);
  });

  test("inverts HP to (maxHp - hp) when below half HP (e.g., 30/200 -> 170/200)", () => {
    const battle = createBattle(["윈디", "갸라도스", "럭키"], ["팬텀", "파르셀", "나인테일"]);
    const p = battle.player;
    p.o.hp = 200;
    p.hp = 30;
    expect(p.maxHp).toBe(200);
    battle.turn.atk = "player";
    battle.turn.def = "npc";

    const fail = getSkillFailResult(battle, "player", "반전술식");
    expect(fail).toBeNull();

    const enqueue = jest.fn();
    skillEffectSearch("반전술식")(battle, enqueue);
    expect(p.hp).toBe(170);
    expect(enqueue).toHaveBeenCalled();
  });

  test("fails when current HP is at or above half of maxHp (both even and odd maxHp)", () => {
    const battle = createBattle(["윈디", "갸라도스", "럭키"], ["팬텀", "파르셀", "나인테일"]);
    const p = battle.player;
    battle.turn.atk = "player";
    battle.turn.def = "npc";

    // Even maxHp = 200: 100 and 150 fail, 99 succeeds -> 101
    p.o.hp = 200;
    p.hp = 100;
    expect(getSkillFailResult(battle, "player", "반전술식")).toEqual({
      text: "하지만 실패했다!",
      code: "eff_reverse_cursed_fail",
    });

    p.hp = 150;
    expect(getSkillFailResult(battle, "player", "반전술식")?.code).toBe("eff_reverse_cursed_fail");

    p.hp = 99;
    expect(getSkillFailResult(battle, "player", "반전술식")).toBeNull();
    skillEffectSearch("반전술식")(battle, jest.fn());
    expect(p.hp).toBe(101);

    // Odd maxHp = 201: 101 fails, 100 succeeds -> 101
    p.o.hp = 201;
    p.hp = 101;
    expect(getSkillFailResult(battle, "player", "반전술식")?.code).toBe("eff_reverse_cursed_fail");

    p.hp = 100;
    expect(getSkillFailResult(battle, "player", "반전술식")).toBeNull();
    skillEffectSearch("반전술식")(battle, jest.fn());
    expect(p.hp).toBe(101);
  });
});
