import { AUGMENT_LIST } from "../../entity/Augment/AugmentData";
import { createBattle } from "../../entity/Battle";
import { applyAilment } from "../../service/ailment";

describe("mandokbulchim augment", () => {
  test("has expected metadata and clears existing major ailments on apply", () => {
    const aug = AUGMENT_LIST.find((a) => a.id === "mandokbulchim");
    expect(aug).toBeDefined();
    expect(aug.name).toBe("만독불침");
    expect(aug.cost).toBe(3);
    expect(aug.desc).toBe("해당 포켓몬은 모든 주요 상태이상으로부터 면역이됩니다.");

    const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
    const target = battle.player;
    target.ailment.burn = 2;
    target.tempStatus.confuse = 2;

    target.applyAugment(aug, battle);
    expect(target.ailment.burn).toBeNull();
    expect(target.tempStatus.confuse).toBe(2);
  });

  test("grants immunity to all major ailments while still allowing confusion", () => {
    const aug = AUGMENT_LIST.find((a) => a.id === "mandokbulchim");
    const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
    const target = battle.player;
    const attacker = battle.npc;
    attacker.abil = { name: "부식" };

    target.applyAugment(aug, battle);

    const noop = () => {};
    ["화상", "독", "맹독", "잠듦", "얼음", "마비"].forEach((ail) => {
      applyAilment(ail, battle, "player", noop, undefined, attacker);
    });

    expect(Object.values(target.ailment).every((v) => v === null)).toBe(true);

    applyAilment("혼란", battle, "player", noop, undefined, attacker);
    expect(target.tempStatus.confuse).not.toBeNull();
  });
});
