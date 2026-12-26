import { createBattle } from "../entity/Battle";
import { AUGMENT_LIST } from "../entity/Augment/AugmentData";
import { extractSynergyStacks, restoreSynergyStacks } from "../entity/Augment/util/synergy";
import { getAugmentedStat } from "../calc/getStat";
import { skillUse } from "../service/skillUse";

describe("악착벨트 (tenacityBelt)", () => {
  test("상대 공격에 맞을 때마다 방어·특수방어 +10 영구 증가 및 다음 라운드 이월", () => {
    const battle = createBattle(["럭키", "팬텀", "갸라도스"], ["나인테일", "파르셀", "찌르호크"]);
    const p1 = battle.player;
    const npc = battle.npc;
    p1.item = null;
    npc.item = null;
    const enqueue = jest.fn();

    const aug = AUGMENT_LIST.find((entry) => entry.id === "tenacityBelt");
    expect(aug).toBeTruthy();
    expect(aug.name).toBe("악착벨트");

    const baseDef = getAugmentedStat(p1, "def", battle, false);
    const baseCdef = getAugmentedStat(p1, "cdef", battle, false);

    p1.applyAugment(aug, battle);
    expect(p1.tenacityBeltStack).toBe(0);

    // NPC가 p1을 2번 공격
    const npcAtkSlot = [1, 2, 3, 4].find((s) => npc.skill[s]?.stype === "atk" || npc.skill[s]?.stype === "catk");
    const npcSkill = { ...npc.skill[npcAtkSlot], power: 20, accur: 100 };
    npc.skill[npcAtkSlot] = npcSkill;
    battle.turn.atk = "npc";
    battle.turn.def = "player";
    battle.turn.atkSN = npcAtkSlot;
    npc.turn.useSkill = npcSkill;

    skillUse(battle, enqueue);
    expect(p1.tenacityBeltStack).toBe(1);
    expect(getAugmentedStat(p1, "def", battle, false)).toBe(baseDef + 10);
    expect(getAugmentedStat(p1, "cdef", battle, false)).toBe(baseCdef + 10);

    p1.hp = p1.maxHp;
    skillUse(battle, enqueue);
    expect(p1.tenacityBeltStack).toBe(2);
    expect(getAugmentedStat(p1, "def", battle, false)).toBe(baseDef + 20);
    expect(getAugmentedStat(p1, "cdef", battle, false)).toBe(baseCdef + 20);

    // 다음 라운드 이월 검증
    const extracted = extractSynergyStacks(p1);
    expect(extracted.tenacityBeltStack).toBe(2);

    const nextBattle = createBattle(["럭키", "팬텀", "갸라도스"], ["나인테일", "파르셀", "찌르호크"]);
    const nextP1 = nextBattle.player;
    nextP1.item = null;
    restoreSynergyStacks(nextP1, extracted);
    nextP1.applyAugment(aug, nextBattle, extracted);
    expect(nextP1.tenacityBeltStack).toBe(2);
    expect(getAugmentedStat(nextP1, "def", nextBattle, false)).toBe(baseDef + 20);
    expect(getAugmentedStat(nextP1, "cdef", nextBattle, false)).toBe(baseCdef + 20);
  });
});
