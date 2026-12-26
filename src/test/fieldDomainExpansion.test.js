import { createBattle } from "../entity/Battle";
import { AUGMENT_LIST } from "../entity/Augment/AugmentData";
import { getAugmentedStat } from "../calc/getStat";
import { getAccuracy } from "../calc/accuracyCalculate";

describe("필드 증강 영역전개 (fieldDomainExpansion)", () => {
  test("필드 위 두 포켓몬 능력치 5배, 모든 기술 필중, 한쪽 기절 시 해제", () => {
    const battle = createBattle(["팬텀", "럭키", "갸라도스"], ["나인테일", "파르셀", "찌르호크"]);
    const p1 = battle.player;
    const npc = battle.npc;
    const bench = battle.playerBench1;
    p1.item = null;
    npc.item = null;
    bench.item = null;

    const aug = AUGMENT_LIST.find((entry) => entry.id === "fieldDomainExpansion");
    expect(aug).toBeTruthy();
    expect(aug.name).toBe("영역전개");
    expect(aug.cost).toBe("-");

    const baseP1Atk = getAugmentedStat(p1, "atk", battle, false);
    const baseNpcDef = getAugmentedStat(npc, "def", battle, false);
    const baseBenchAtk = getAugmentedStat(bench, "atk", battle, false);
    const lowAccSkill = { name: "기합구슬", accur: 70, type: "격투", stype: "catk" };
    battle.turn.atk = "player";
    battle.turn.def = "npc";
    expect(getAccuracy(battle, lowAccSkill, p1)).toBe(70);

    p1.applyAugment(aug, battle);
    expect(battle.domainExpansionActive).toBe(true);
    expect(battle.domainExpansionRoundActive).toBe(true);
    expect(getAugmentedStat(p1, "atk", battle, false)).toBe(Math.round(baseP1Atk * 5));
    expect(getAugmentedStat(npc, "def", battle, false)).toBe(Math.round(baseNpcDef * 5));
    expect(getAugmentedStat(bench, "atk", battle, false)).toBe(baseBenchAtk);
    expect(getAccuracy(battle, lowAccSkill, p1)).toBe(100);

    // 한쪽이 쓰러지면 교체 불가(domainExpansionActive)만 해제되고, 능력치 5배 + 필중(domainExpansionRoundActive)은 라운드 끝까지 유지
    npc.hp = 1;
    npc.handleFaint(battle, () => {});
    expect(battle.domainExpansionActive).toBe(false);
    expect(battle.domainExpansionRoundActive).toBe(true);
    expect(getAugmentedStat(p1, "atk", battle, false)).toBe(Math.round(baseP1Atk * 5));
    expect(getAccuracy(battle, lowAccSkill, p1)).toBe(100);
  });
});
