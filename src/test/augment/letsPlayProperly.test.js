import { createBattle } from "../../entity/Battle";
import { AUGMENT_LIST } from "../../entity/Augment/AugmentData";
import { turnEnd } from "../../service/turnEnd";
import { getAugmentedStat } from "../../calc/getStat";

describe("letsPlayProperly augment", () => {
  test("has expected metadata", () => {
    const aug = AUGMENT_LIST.find((a) => a.id === "letsPlayProperly");
    expect(aug).toBeDefined();
    expect(aug.name).toBe("제대로 놀아보자!");
    expect(aug.cost).toBe(7);
    expect(aug.desc).toContain("HP를 20 회복");
    expect(aug.desc).toContain("스피드가 25% 증가");
  });

  test("heals all living allies by 20 even from bench and logs once; skips when fainted", () => {
    const aug = AUGMENT_LIST.find((a) => a.id === "letsPlayProperly");
    const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
    const active = battle.player;
    const benchHolder = battle.playerBench1;
    const bench2 = battle.playerBench2;

    benchHolder.applyAugment(aug, battle);

    active.hp = active.maxHp - 50;
    benchHolder.hp = benchHolder.maxHp - 30;
    bench2.hp = bench2.maxHp - 10;

    const logs = [];
    turnEnd(battle, (_bt, text) => logs.push(text));

    expect(active.hp).toBe(active.maxHp - 30);
    expect(benchHolder.hp).toBe(benchHolder.maxHp - 10);
    expect(bench2.hp).toBe(bench2.maxHp);

    const healLogs = logs.filter((t) => t.includes("제대로 놀아보자!"));
    expect(healLogs.length).toBe(1);
    expect(healLogs[0]).toContain("아군을 회복시켰다!");

    // When holder is fainted, no heal occurs
    benchHolder.hp = 0;
    benchHolder.faint = true;
    const hpBeforeFaintCheck = active.hp;
    const logsAfterFaint = [];
    turnEnd(battle, (_bt, text) => logsAfterFaint.push(text));
    expect(active.hp).toBe(hpBeforeFaintCheck);
    expect(logsAfterFaint.some((t) => t.includes("제대로 놀아보자!"))).toBe(false);
  });

  test("boosts speed by 25% at max HP when alive holder is on team", () => {
    const aug = AUGMENT_LIST.find((a) => a.id === "letsPlayProperly");
    const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
    const active = battle.player;
    const benchHolder = battle.playerBench1;

    const baseSpeed = getAugmentedStat(active, "speed", battle);
    benchHolder.applyAugment(aug, battle);

    // At max HP -> +25%
    expect(getAugmentedStat(active, "speed", battle)).toBe(Math.round(baseSpeed * 1.25));

    // Below max HP -> no +25%
    active.hp = active.maxHp - 1;
    expect(getAugmentedStat(active, "speed", battle)).toBe(baseSpeed);

    // Holder fainted -> no +25% even at max HP
    active.hp = active.maxHp;
    benchHolder.hp = 0;
    benchHolder.faint = true;
    expect(getAugmentedStat(active, "speed", battle)).toBe(baseSpeed);
  });
});
