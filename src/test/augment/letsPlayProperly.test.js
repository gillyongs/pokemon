import { createBattle } from "../../entity/Battle";
import { AUGMENT_LIST } from "../../entity/Augment/AugmentData";
import { turnEnd } from "../../service/turnEnd";
import { getAugmentedStat } from "../../calc/getStat";
import { switchPokemon } from "../../service/switch";

describe("letsPlayProperly augment", () => {
  test("has expected metadata (cost 7 and field/bench stance descriptions)", () => {
    const aug = AUGMENT_LIST.find((a) => a.id === "letsPlayProperly");
    expect(aug).toBeDefined();
    expect(aug.name).toBe("제대로 놀아보자!");
    expect(aug.cost).toBe(7);
    expect(aug.desc).toContain("필드 위에 있을 경우");
    expect(aug.desc).toContain("HP를 20만큼 회복");
    expect(aug.desc).toContain("교체 대기중일 경우");
    expect(aug.desc).toContain("스피드를 25% 증가");
  });

  test("heals all living allies by 20 only when holder is on the field; does not heal from bench", () => {
    const aug = AUGMENT_LIST.find((a) => a.id === "letsPlayProperly");
    const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
    const [p1, p2, p3] = [battle.player, battle.playerBench1, battle.playerBench2];
    p1.item = "없음";
    p2.item = "없음";
    p3.item = "없음";
    battle.npc.item = "없음";

    p1.applyAugment(aug, battle);

    p1.hp = p1.maxHp - 50;
    p2.hp = p2.maxHp - 30;
    p3.hp = p3.maxHp - 10;

    const logs = [];
    turnEnd(battle, (_bt, text) => logs.push(text));

    expect(p1.hp).toBe(p1.maxHp - 30);
    expect(p2.hp).toBe(p2.maxHp - 10);
    expect(p3.hp).toBe(p3.maxHp);

    const healLogs = logs.filter((t) => t.includes("제대로 놀아보자!"));
    expect(healLogs.length).toBe(1);
    expect(healLogs[0]).toContain("아군을 회복시켰다!");

    // Switch p1 to bench -> no end-of-turn heal
    switchPokemon(battle, "player", "playerBench1");
    const hpP1Before = p1.hp;
    const hpP2Before = p2.hp;
    const logsOnBench = [];
    turnEnd(battle, (_bt, text) => logsOnBench.push(text));
    expect(p1.hp).toBe(hpP1Before);
    expect(p2.hp).toBe(hpP2Before);
    expect(logsOnBench.some((t) => t.includes("제대로 놀아보자!"))).toBe(false);
  });

  test("boosts speed of all allies by 25% (regardless of HP) only when alive holder is on the bench", () => {
    const aug = AUGMENT_LIST.find((a) => a.id === "letsPlayProperly");
    const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
    const [active, benchHolder, bench2] = [battle.player, battle.playerBench1, battle.playerBench2];

    const baseActiveSpeed = getAugmentedStat(active, "speed", battle);
    const baseBenchSpeed = getAugmentedStat(benchHolder, "speed", battle);
    const baseBench2Speed = getAugmentedStat(bench2, "speed", battle);

    benchHolder.applyAugment(aug, battle);

    // Alive holder on bench -> +25% speed for all allies, even when injured
    active.hp = Math.max(1, active.maxHp - 100);
    expect(getAugmentedStat(active, "speed", battle)).toBe(Math.round(baseActiveSpeed * 1.25));
    expect(getAugmentedStat(benchHolder, "speed", battle)).toBe(Math.round(baseBenchSpeed * 1.25));
    expect(getAugmentedStat(bench2, "speed", battle)).toBe(Math.round(baseBench2Speed * 1.25));

    // Switch holder onto the field -> speed bonus turns off
    switchPokemon(battle, "player", "playerBench1");
    expect(battle.player).toBe(benchHolder);
    expect(getAugmentedStat(benchHolder, "speed", battle)).toBe(baseBenchSpeed);
    expect(getAugmentedStat(active, "speed", battle)).toBe(baseActiveSpeed);

    // Switch back to bench, then faint holder -> speed bonus turns off
    switchPokemon(battle, "player", "playerBench1");
    benchHolder.hp = 0;
    benchHolder.faint = true;
    expect(getAugmentedStat(active, "speed", battle)).toBe(baseActiveSpeed);
  });
});
