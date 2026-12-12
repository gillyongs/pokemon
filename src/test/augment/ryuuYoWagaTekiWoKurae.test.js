import { createBattle } from "../../entity/Battle";
import {
  AUGMENT_LIST,
  getAugmentTopRightBadge,
  getOnceSpecialAttackSkillName,
  isOnceSpecialAttackAugment,
} from "../../entity/Augment/AugmentData";
import { getAllSkillSearch } from "../../entity/Skill/skillList";
import { skillUse } from "../../service/skillUse";
import { turnEnd } from "../../service/turnEnd";
import { switchPokemon } from "../../service/switch";
import { extractSideFieldEntries } from "../../component/battleScreen/FieldStatusModal";

describe("ryuuYoWagaTekiWoKurae (류요 와가테키오 쿠라에! / 용의일격)", () => {
  test("has expected metadata (cost 7), orange 기술 badge, and is excluded from changeSkill candidates", () => {
    const aug = AUGMENT_LIST.find((a) => a.id === "ryuuYoWagaTekiWoKurae");
    expect(aug).toBeDefined();
    expect(aug.name).toBe("류요 와가테키오 쿠라에!");
    expect(aug.cost).toBe(7);
    expect(isOnceSpecialAttackAugment("ryuuYoWagaTekiWoKurae")).toBe(true);
    expect(getOnceSpecialAttackSkillName("ryuuYoWagaTekiWoKurae")).toBe("용의일격");
    expect(getAugmentTopRightBadge(aug)).toEqual({ label: "시너지", variant: "blue" });
    expect(getAugmentTopRightBadge(aug, { includeSynergyComponent: false })).toEqual({ label: "기술", variant: "orange" });

    const candidateNames = new Set(getAllSkillSearch().map((s) => s.name));
    expect(candidateNames.has("용의일격")).toBe(false);
  });

  test("places 용의일격 on opponent field, persists across switches, and deals 66 damage for 11 turns", () => {
    const battle = createBattle(["뮤츠", "갸라도스", "럭키"], ["해피너스", "파르셀", "나인테일"]);
    const atk = battle.player;
    const def1 = battle.npc;
    const def2 = battle.npcBench1;
    atk.item = "없음";
    def1.item = "없음";
    def2.item = "없음";
    def1.abil = { name: "부유", feature: {} };
    def2.abil = { name: "부유", feature: {} };
    def1.o.hp = 1000;
    def1.hp = 1000;
    def2.o.hp = 1000;
    def2.hp = 1000;

    const origSkillName = atk.skill[2].name;
    const aug = AUGMENT_LIST.find((a) => a.id === "ryuuYoWagaTekiWoKurae");
    expect(aug.isEligible(atk, battle)).toBe(true);

    atk.applyAugment(aug, battle, { replaceSlot: 2, replacedSkillName: origSkillName });
    expect(atk.skill[2].name).toBe("용의일격");
    expect(atk.skill[2].type).toBe("드래곤");
    expect(atk.skill[2].stype).toBe("natk");
    expect(atk.skill[2].feature?.once).toBe(true);

    const logs = [];
    const enqueue = (_bt, text) => logs.push(text);
    battle.turn.atk = "player";
    battle.turn.def = "npc";
    battle.turn.atkSN = 2;
    atk.turn.useSkill = atk.skill[2];
    skillUse(battle, enqueue);

    // Original skill restored after 1 use; effect is on opponent field
    expect(atk.skill[2].name).toBe(origSkillName);
    expect(battle.field.npc.dragonStrikeTurns).toBe(11);

    // Rapid Spin (clearHazards) does NOT remove dragonStrikeTurns, reflect, tailwind, etc., while removing sRock/spikes/poisonSpikes/stickyWeb
    battle.field.npc.sRock = true;
    battle.field.npc.stickyWeb = true;
    battle.field.npc.reflect = 5;
    expect(battle.field.npc.clearHazards()).toBe(true);
    expect(battle.field.npc.sRock).toBeNull();
    expect(battle.field.npc.stickyWeb).toBeNull();
    expect(battle.field.npc.reflect).toBe(5);
    expect(battle.field.npc.dragonStrikeTurns).toBe(11);

    // FieldStatusModal shows remaining turns on opponent side field
    const side = extractSideFieldEntries(battle.field.npc, [battle.npc, battle.npcBench1, battle.npcBench2]);
    expect(side.hazards).toContainEqual(
      expect.objectContaining({
        name: "용의일격",
        badge: "11턴",
      })
    );

    // Turn 1: hits def1 for 66
    turnEnd(battle, enqueue);
    expect(def1.hp).toBe(1000 - 66);
    expect(battle.field.npc.dragonStrikeTurns).toBe(10);

    // Opponent switches out -> field effect persists and hits incoming def2 for remaining 10 turns!
    switchPokemon(battle, "npc", "npcBench1");
    expect(battle.npc).toBe(def2);
    expect(battle.field.npc.dragonStrikeTurns).toBe(10);

    for (let t = 2; t <= 11; t++) {
      const hpBefore = def2.hp;
      turnEnd(battle, enqueue);
      expect(hpBefore - def2.hp).toBe(66);
      expect(battle.field.npc.dragonStrikeTurns).toBe(t === 11 ? null : 11 - t);
    }

    expect(def2.hp).toBe(1000 - 10 * 66);
    expect(logs.some((t) => t.includes("용의 영혼이 사라졌다!"))).toBe(true);

    // Turn 12: no more damage
    const hpAfter = def2.hp;
    turnEnd(battle, enqueue);
    expect(def2.hp).toBe(hpAfter);
  });
});
