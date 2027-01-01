import { createBattle } from "../entity/Battle";
import { AUGMENT_LIST } from "../entity/Augment/AugmentData";
import { skillUse } from "../service/skillUse";
import { switchPokemon } from "../service/switch";
import { getPreviewSkillPower } from "../calc/damageCalculate";

describe("충전참 (chargeCharm)", () => {
  test("공격 시 에너지 0이면 미발동 후 +100 충전, 다음 공격 시 100 소모해 위력 +100 후 다시 +100 충전, 교체 시 유지 및 +100", () => {
    const battle = createBattle(["팬텀", "럭키", "갸라도스"], ["나인테일", "파르셀", "찌르호크"]);
    const p1 = battle.player;
    const npc = battle.npc;
    const enqueue = jest.fn();

    const aug = AUGMENT_LIST.find((entry) => entry.id === "chargeCharm");
    expect(aug).toBeTruthy();
    expect(aug.name).toBe("충전참");
    p1.applyAugment(aug, battle);

    const getEnergy = () => p1.augments.find((a) => a.id === "chargeCharm")?.chargeEnergy || 0;
    expect(getEnergy()).toBe(0);

    const atkSlot = [1, 2, 3, 4].find((s) => p1.skill[s]?.stype === "atk" || p1.skill[s]?.stype === "catk");
    const atkSkill = p1.skill[atkSlot];
    const basePower = atkSkill.power;

    // 1회차 공격: 에너지 0 -> 위력 증가 없이 공격 후 SkillEffect에서 100 충전
    battle.turn.atk = "player";
    battle.turn.def = "npc";
    battle.turn.atkSN = atkSlot;
    p1.turn.useSkill = atkSkill;
    npc.hp = npc.maxHp;
    npc.faint = false;
    skillUse(battle, enqueue);
    expect(getEnergy()).toBe(100);

    // 2회차 공격: 에너지 100 소모 & 위력 +100, 이후 SkillEffect에서 다시 100 충전
    expect(getPreviewSkillPower(battle, p1, npc, atkSkill)).toBe(basePower + 100);
    npc.hp = npc.maxHp;
    npc.faint = false;
    enqueue.mockClear();
    skillUse(battle, enqueue);
    expect(enqueue.mock.calls.map((c) => c[1]).join("\n")).toContain("[증강 충전참] 팬텀은 에너지를 충전했다!");
    expect(getEnergy()).toBe(100);

    // 교체로 들어갈 때만 에너지 +100 충전 (교체로 나올 때는 충전 안 함) & 텍스트 출력
    enqueue.mockClear();
    switchPokemon(battle, "player", "playerBench1", {}, enqueue);
    expect(getEnergy()).toBe(200);
    expect(enqueue.mock.calls.map((c) => c[1]).join("\n")).toContain("[증강 충전참] 팬텀은 에너지를 충전했다!");

    // 교체로 나올 때는 충전되지 않음
    enqueue.mockClear();
    switchPokemon(battle, "player", "playerBench1", {}, enqueue);
    expect(battle.player).toBe(p1);
    expect(getEnergy()).toBe(200);
    expect(enqueue.mock.calls.map((c) => c[1]).join("\n")).not.toContain("[증강 충전참]");

    // 연속기 사용 시 충전참 위력 보너스가 절반만 적용됨 (200 -> +100)
    const doubleBattle = createBattle(["개굴닌자", "럭키", "갸라도스"], ["나인테일", "파르셀", "찌르호크"]);
    const greninja = doubleBattle.player;
    const target = doubleBattle.npc;
    greninja.applyAugment(aug, doubleBattle);
    greninja.augments.find((a) => a.id === "chargeCharm").chargeEnergy = 200;
    const shurikenSlot = [1, 2, 3, 4].find((s) => greninja.skill[s]?.name === "물수리검");
    const shuriken = greninja.skill[shurikenSlot];
    expect(getPreviewSkillPower(doubleBattle, greninja, target, shuriken)).toBe(shuriken.power + 100);

    // 실제 skillUse 실행 시 소모 후 재충전(100)도 정상 동작
    doubleBattle.turn.atk = "player";
    doubleBattle.turn.def = "npc";
    doubleBattle.turn.atkSN = shurikenSlot;
    greninja.turn.useSkill = shuriken;
    target.hp = target.maxHp;
    skillUse(doubleBattle, enqueue);
    expect(greninja.augments.find((a) => a.id === "chargeCharm")?.chargeEnergy).toBe(100);
  });
});
