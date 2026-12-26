import { createBattle } from "../entity/Battle";
import { AUGMENT_LIST } from "../entity/Augment/AugmentData";
import skillEffectSearch from "../entity/Skill/SkillEffect";
import { skillUse } from "../service/skillUse";

describe("레스큐후드 (rescueHood)", () => {
  test("자신 회복·보호막 2배 및 아군에게 부여하는 공격가드·내가 그대들의 방패라네·희망사항 2배 (중복 4배 방지)", () => {
    const battle = createBattle(["럭키", "팬텀", "갸라도스"], ["나인테일", "파르셀", "찌르호크"]);
    const p1 = battle.player;
    const bench1 = battle.playerBench1;
    const bench2 = battle.playerBench2;
    const npc = battle.npc;
    const enqueue = jest.fn();

    const rescueHood = AUGMENT_LIST.find((entry) => entry.id === "rescueHood");
    expect(rescueHood).toBeTruthy();
    expect(rescueHood.name).toBe("레스큐후드");
    // 럭키는 알낳기(반피 회복기) 보유 -> 기본 0 + 30 = 30
    expect(rescueHood.weight(p1)).toBe(30);
    // 팬텀(반피 회복기/회복·보호막 증강 없음) -> 0
    expect(rescueHood.weight(bench1)).toBe(0);

    p1.applyAugment(rescueHood, battle);

    // 1. 자신 회복 2배
    p1.hp = 100;
    p1.recover(battle, 50, enqueue, "회복!");
    expect(p1.hp).toBe(200);

    // 2. 자신 보호막 2배
    p1.addShield({ id: "testBarrier", name: "테스트보호막", amount: 150 });
    expect(p1.totalShield).toBe(300);

    // 3. 희망사항: 시전자(p1)가 구원을 가졌을 때 교체해 나온 아군(bench1)도 2배 회복
    battle.turn.atk = "player";
    battle.turn.def = "npc";
    skillEffectSearch("희망사항")(battle, enqueue);
    expect(battle.field.player.wish.amount).toBe(Math.floor(p1.maxHp / 2) * 2);

    // 4. 공격가드: 자신과 아군 모두 정확히 2배만 적용 (자신 4배 중복 방지)
    p1.shields = [];
    const resonantGuard = AUGMENT_LIST.find((entry) => entry.id === "resonantGuard");
    p1.applyAugment(resonantGuard, battle);
    const atkSlot = [1, 2, 3, 4].find((s) => p1.skill[s]?.stype === "atk" || p1.skill[s]?.stype === "catk");
    battle.turn.atkSN = atkSlot;
    p1.turn.useSkill = p1.skill[atkSlot];
    npc.hp = npc.maxHp;
    const beforeNpcHp = npc.hp;
    skillUse(battle, enqueue);
    const dealt = beforeNpcHp - npc.hp;
    expect(dealt).toBeGreaterThan(0);
    expect(p1.totalShield).toBe(dealt * 2);
    expect(bench1.totalShield).toBe(dealt * 2);
    expect(bench2.totalShield).toBe(dealt * 2);

    // 5. 내가 그대들의 방패라네!: 700 -> 1400 공유 보호막
    p1.shields = [];
    bench1.shields = [];
    bench2.shields = [];
    p1.augments = p1.augments.filter((a) => a.id !== "resonantGuard");
    const iAmYourShield = AUGMENT_LIST.find((entry) => entry.id === "iAmYourShield");
    p1.applyAugment(iAmYourShield, battle);
    expect(p1.totalShield).toBe(1400);
    expect(bench1.totalShield).toBe(1400);
  });
});
