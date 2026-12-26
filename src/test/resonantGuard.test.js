import { createBattle } from "../entity/Battle";
import { AUGMENT_LIST, getAugmentStatusName } from "../entity/Augment/AugmentData";
import { SHIELD_AUGMENT_IDS, getBlockedAugmentIdsForPokemon } from "../entity/Augment/util/augmentRules";
import { skillUse } from "../service/skillUse";

describe("공격가드 (resonantGuard) & 신의 은총", () => {
  test("연속기 포함 맨 처음 입힌 턴 합산 데미지만큼 팀 전원 보호막 부여, 이후 미발동, (발동됨) 표기 및 상호배타", () => {
    const battle = createBattle(["팬텀", "럭키", "갸라도스"], ["나인테일", "파르셀", "찌르호크"]);
    const p1 = battle.player;
    const bench1 = battle.playerBench1;
    const bench2 = battle.playerBench2;
    const npc = battle.npc;
    const enqueue = jest.fn();

    expect(SHIELD_AUGMENT_IDS).toContain("resonantGuard");

    const aug = AUGMENT_LIST.find((entry) => entry.id === "resonantGuard");
    expect(aug).toBeTruthy();
    expect(aug.name).toBe("공격가드");

    p1.applyAugment(aug, battle);
    expect(getAugmentStatusName(aug, p1)).toBe("공격가드");
    // 다른 보호막 증강과 상호배타
    const blocked = getBlockedAugmentIdsForPokemon(p1, battle);
    expect(blocked.has("bestDefense")).toBe(true);
    expect(blocked.has("soundBarrier")).toBe(true);

    const atkSlot = [1, 2, 3, 4].find((s) => p1.skill[s]?.stype === "atk" || p1.skill[s]?.stype === "catk");
    // 연속기(2타)로 합산 데미지 검증
    const serialSkill = { ...p1.skill[atkSlot], power: 30, feature: { ...(p1.skill[atkSlot].feature || {}), serial: "double" } };
    p1.skill[atkSlot] = serialSkill;
    battle.turn.atk = "player";
    battle.turn.def = "npc";
    battle.turn.atkSN = atkSlot;
    p1.turn.useSkill = serialSkill;

    // 1회차 공격 (연속기 2타 합산)
    npc.hp = npc.maxHp;
    const prevNpcHp = npc.hp;
    skillUse(battle, enqueue);
    const dealt = prevNpcHp - npc.hp;
    expect(dealt).toBeGreaterThan(0);

    expect(p1.totalShield).toBe(dealt);
    expect(bench1.totalShield).toBe(dealt);
    expect(bench2.totalShield).toBe(dealt);
    expect(getAugmentStatusName(aug, p1)).toBe("공격가드 (발동됨)");

    // 2회차 공격에서는 추가 보호막 부여 안 됨
    p1.resetTurn();
    npc.hp = npc.maxHp;
    npc.faint = false;
    enqueue.mockClear();
    p1.turn.useSkill = serialSkill;
    skillUse(battle, enqueue);
    expect(p1.totalShield).toBe(dealt);
    expect(bench1.totalShield).toBe(dealt);
    expect(bench2.totalShield).toBe(dealt);
    expect(enqueue.mock.calls.map((c) => c[1]).join("\n")).not.toContain("[증강 공격가드]");
  });
});
