import { createBattle } from "../entity/Battle";
import { AUGMENT_LIST } from "../entity/Augment/AugmentData";
import { deleted_augment } from "../entity/Augment/deleted_augments_backup";
import { getAugmentedStat } from "../calc/getStat";
import skillEffectSearch from "../entity/Skill/SkillEffect";

describe("선천진기 & deleted_augment 정리", () => {
  const findAug = (id) => AUGMENT_LIST.find((entry) => entry.id === id);

  test("deleted_augment에서 반전술식, 사이버네틱 퓨전 서포트, 원무일섬, 해의 호흡 제거됨 (파천신공 유지)", () => {
    ["reverseCursedTechnique", "cyberneticFusionSupport", "waltzFlash", "breathingOfTheSun"].forEach((id) => {
      expect(deleted_augment.find((a) => a.id === id)).toBeUndefined();
    });
    expect(deleted_augment.find((a) => a.id === "pacheonSingong")).toBeTruthy();
  });

  test("선천진기: 모든 능력치 2.5배, 다음 라운드 이월 불가, 공격 시 최대 HP 10% 감소 (최대 9회)", () => {
    const battle = createBattle(["팬텀", "럭키", "갸라도스"], ["나인테일", "파르셀", "찌르호크"]);
    const p1 = battle.player;
    p1.item = null;
    const enqueue = jest.fn();

    const aug = findAug("seoncheonJingi");
    expect(aug.noCarryover).toBe(true);

    const originMaxHp = p1.maxHp;
    const baseAtk = getAugmentedStat(p1, "atk", battle, false);
    const baseSpeed = getAugmentedStat(p1, "speed", battle, false);

    p1.applyAugment(aug, battle);
    expect(p1.maxHp).toBe(originMaxHp);
    expect(getAugmentedStat(p1, "atk", battle, false)).toBe(Math.round(baseAtk * 2.5));
    expect(getAugmentedStat(p1, "speed", battle, false)).toBe(Math.round(baseSpeed * 2.5));

    const atkSlot = [1, 2, 3, 4].find((s) => p1.skill[s]?.stype === "atk" || p1.skill[s]?.stype === "catk");
    battle.turn.atk = "player";
    battle.turn.def = "npc";
    battle.turn.atkSN = atkSlot;
    p1.turn.useSkill = p1.skill[atkSlot];
    const commonEffect = skillEffectSearch("공통");

    const getCount = () => p1.augments.find((a) => a.id === "seoncheonJingi")?.seoncheonJingiCount || 0;

    // 1회차: 현재 HP가 감소한 최대 HP(90%)보다 낮으면 그대로 유지
    const lowHp = Math.floor(originMaxHp * 0.5);
    p1.hp = lowHp;
    battle.npc.hp = battle.npc.maxHp;
    battle.npc.faint = false;
    commonEffect(battle, enqueue);
    expect(getCount()).toBe(1);
    expect(p1.maxHp).toBe(Math.max(1, Math.round(originMaxHp * 0.9)));
    expect(p1.hp).toBe(lowHp);

    // 교체(resetTempStatus) 후에도 seoncheonJingiCount 유지
    p1.resetTempStatus();
    expect(getCount()).toBe(1);
    expect(p1.maxHp).toBe(Math.max(1, Math.round(originMaxHp * 0.9)));
    expect(getAugmentedStat(p1, "atk", battle, false)).toBe(Math.round(baseAtk * 2.5));

    // 2회차~8회차: 현재 HP가 풀피였으면 감소한 최대 HP에 맞춰 클램프, 능력치 2.5배 유지
    for (let i = 2; i <= 8; i++) {
      p1.hp = p1.maxHp;
      p1.faint = false;
      battle.npc.hp = battle.npc.maxHp;
      battle.npc.faint = false;
      commonEffect(battle, enqueue);
      expect(getCount()).toBe(i);
      const expectedMax = Math.max(1, Math.round(originMaxHp * ((10 - i) / 10)));
      expect(p1.maxHp).toBe(expectedMax);
      expect(p1.hp).toBe(expectedMax);
      expect(getAugmentedStat(p1, "atk", battle, false)).toBe(Math.round(baseAtk * 2.5));
    }

    // 9회차: 최대 HP 10%로 감소 + 더 이상 깎을 체력이 없으므로 능력치 2.5배 미적용
    p1.hp = p1.maxHp;
    battle.npc.hp = battle.npc.maxHp;
    battle.npc.faint = false;
    commonEffect(battle, enqueue);
    expect(getCount()).toBe(9);
    const maxAt9 = Math.max(1, Math.round(originMaxHp * 0.1));
    expect(p1.maxHp).toBe(maxAt9);
    expect(p1.hp).toBe(maxAt9);
    expect(getAugmentedStat(p1, "atk", battle, false)).toBe(baseAtk);
    expect(getAugmentedStat(p1, "speed", battle, false)).toBe(baseSpeed);

    // 10회차부터는 발동 안 함
    battle.npc.hp = battle.npc.maxHp;
    battle.npc.faint = false;
    enqueue.mockClear();
    commonEffect(battle, enqueue);
    expect(getCount()).toBe(9);
    expect(p1.maxHp).toBe(maxAt9);
    expect(enqueue.mock.calls.map((c) => c[1]).join("\n")).not.toContain("[증강 선천진기]");
  });
});
