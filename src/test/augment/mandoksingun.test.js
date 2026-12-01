import { createBattle } from "../../entity/Battle";
import { AUGMENT_LIST, AUGMENT_SYNERGY_MAP } from "../../entity/Augment/AugmentData";
import { applyAilment } from "../../service/ailment";
import { turnEnd } from "../../service/turnEnd";
import { hasAnyFieldOrStatusActive } from "../../component/battleScreen/FieldStatusModal";

describe("mandoksingun synergy", () => {
  test("activates when mancheonhwau, mandokbulchim, and muhyeongjidok are acquired", () => {
    expect(AUGMENT_SYNERGY_MAP.mandoksingun).toEqual(["mancheonhwau", "mandokbulchim", "muhyeongjidok", "godok"]);

    const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
    const player = battle.player;
    expect(battle.field.npc.toxicZone).toBeNull();

    ["mancheonhwau", "mandokbulchim", "muhyeongjidok"].forEach((id) => {
      const aug = AUGMENT_LIST.find((a) => a.id === id);
      player.applyAugment(aug, battle, { replaceSlot: 1 });
    });

    expect(player.hasAugment("mandoksingun")).toBe(true);
  });

  test("creates and stacks toxicZone when poisoning an already poisoned enemy, and shows in field modal", () => {
    const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
    const player = battle.player;
    const npc = battle.npc;

    ["mancheonhwau", "mandokbulchim", "muhyeongjidok"].forEach((id) => {
      const aug = AUGMENT_LIST.find((a) => a.id === id);
      player.applyAugment(aug, battle, { replaceSlot: 1 });
    });

    const noop = () => {};
    // 1st poison: infects npc, toxicZone stays null
    applyAilment("독", battle, "npc", noop, undefined, player);
    expect(npc.ailment.poison).toBe(true);
    expect(battle.field.npc.toxicZone).toBeNull();

    // 2nd poison: stacks toxicZone to 1, then 2 (with prefix from textOption)
    const zoneLogs = [];
    applyAilment("독", battle, "npc", (_bt, msg) => zoneLogs.push(msg), `[증강 무형지독] ${npc.names("는")} 독에 걸렸다!`, player);
    expect(battle.field.npc.toxicZone).toBe(1);
    expect(zoneLogs[0]).toMatch(/^\[증강 무형지독\] /);
    applyAilment("맹독", battle, "npc", (_bt, msg) => zoneLogs.push(msg), undefined, player);
    expect(battle.field.npc.toxicZone).toBe(2);
    expect(zoneLogs[1]).toMatch(/^\[시너지 만독신군\] /);

    expect(hasAnyFieldOrStatusActive(battle)).toBe(true);
  });

  test("turnEnd inflicts mpoison without zone damage on non-mpoison enemy, and deals count*maxHp/16 on mpoison enemy", () => {
    const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
    const npc = battle.npc;
    battle.field.npc.toxicZone = 3;

    // Non-mpoison enemy: gets mpoison at turnEnd without taking toxicZone damage on that turn
    const hpBefore = npc.hp;
    turnEnd(battle, () => {});
    expect(npc.ailment.mpoison).toBe(1);
    expect(npc.hp).toBe(hpBefore);

    // Already mpoison enemy: takes normal mpoison damage (1/16) + toxicZone damage (3/16)
    const hpBeforeSecond = npc.hp;
    const expectedMpoisonDmg = Math.floor((npc.maxHp * 1) / 16);
    const expectedZoneDmg = Math.max(1, Math.floor((npc.maxHp * 3) / 16));
    turnEnd(battle, () => {});
    expect(npc.hp).toBe(hpBeforeSecond - expectedMpoisonDmg - expectedZoneDmg);
  });
});
