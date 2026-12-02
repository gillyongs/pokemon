import { createBattle } from "../../entity/Battle";
import { AUGMENT_LIST, getAugmentTopRightBadge, getNormalAugmentCount, isBattleAugment, getAugmentStatusModalText } from "../../entity/Augment/AugmentData";
import { getAugmentedStat } from "../../calc/getStat";
import { turnEnd } from "../../service/turnEnd";
import { switchPokemon } from "../../service/switch";
import { extractSideFieldEntries, hasAnyFieldOrStatusActive } from "../../component/battleScreen/FieldStatusModal";

const findAugment = (id) => AUGMENT_LIST.find((a) => a.id === id);

describe("ampItUp (볼륨을 높여라!)", () => {
  test("is not a battle augment, works on bench pokemon with letsPlayProperly, stores ampItUpTurns in this.agument, and does not take a slot", () => {
    const battle = createBattle(["윈디", "갸라도스", "럭키"], ["팬텀", "파르셀", "나인테일"]);
    const [p1, p2] = [battle.player, battle.playerBench1];
    const letsPlay = findAugment("letsPlayProperly");
    const ampItUp = findAugment("ampItUp");

    expect(ampItUp).toBeDefined();
    expect(ampItUp.cost).toBe("-");
    expect(ampItUp.weight).toBe(200);
    expect(isBattleAugment(ampItUp)).toBe(false);
    expect(getAugmentTopRightBadge(ampItUp)).toBeNull();
    expect(Object.prototype.hasOwnProperty.call(p2, "ampItUpTurns")).toBe(false);
    expect(p2.agument.ampItUpTurns).toBeNull();

    // Without letsPlayProperly -> ineligible
    expect(ampItUp.isEligible(p1, battle)).toBe(false);
    expect(ampItUp.isEligible(p2, battle)).toBe(false);

    // Held on alive bench pokemon -> eligible!
    p2.applyAugment(letsPlay, battle);
    expect(ampItUp.isEligible(p2, battle)).toBe(true);
    expect(ampItUp.isEligible(p1, battle)).toBe(false);

    // Fainted bench pokemon -> ineligible
    p2.hp = 0;
    p2.faint = true;
    expect(ampItUp.isEligible(p2, battle)).toBe(false);
    p2.hp = p2.maxHp;
    p2.faint = null;

    const beforeCount = getNormalAugmentCount(p2);
    const ownedLetsPlay = p2.augments.find((a) => a.id === "letsPlayProperly");
    expect(getAugmentStatusModalText(ownedLetsPlay, p2, battle)).toBe(
      "해당 포켓몬이 필드 위에 있을 경우 매 턴 모든 아군 포켓몬의 HP를 20만큼 회복합니다. 해당 포켓몬이 교체 대기중일 경우 모든 아군 포켓몬의 스피드를 25% 증가시킵니다."
    );

    p2.applyAugment(ampItUp, battle);
    expect(getNormalAugmentCount(p2)).toBe(beforeCount);
    expect(p2.agument.ampItUpTurns).toBe(3);
    expect(p2.ampItUpTurns).toBe(3);
    expect(getAugmentStatusModalText(ownedLetsPlay, p2, battle)).toBe(
      "볼륨을 높여라로 강화되어 해당 포켓몬이 필드 위에 있을 경우 매 턴 모든 아군 포켓몬의 HP를 52만큼 회복합니다. 해당 포켓몬이 교체 대기중일 경우 모든 아군 포켓몬의 스피드를 60% 증가시킵니다."
    );

    // Cannot re-trigger while active
    expect(ampItUp.isEligible(p2, battle)).toBe(false);
  });

  test("displays remaining turns in FieldStatusModal even when triggered on a bench pokemon", () => {
    const battle = createBattle(["윈디", "갸라도스", "럭키"], ["팬텀", "파르셀", "나인테일"]);
    const [p1, p2] = [battle.player, battle.playerBench1];
    p1.item = "없음";
    p2.item = "없음";
    battle.npc.item = "없음";
    p1.tempStatus.rank = { atk: 0, def: 0, catk: 0, cdef: 0, speed: 0, critical: 0 };
    battle.npc.tempStatus.rank = { atk: 0, def: 0, catk: 0, cdef: 0, speed: 0, critical: 0 };

    expect(hasAnyFieldOrStatusActive(battle)).toBe(false);

    p2.applyAugment(findAugment("letsPlayProperly"), battle);
    p2.applyAugment(findAugment("ampItUp"), battle);

    expect(hasAnyFieldOrStatusActive(battle)).toBe(true);
    let side = extractSideFieldEntries(battle.field.player, [battle.player, battle.playerBench1, battle.playerBench2]);
    expect(side.buffs).toEqual([
      expect.objectContaining({
        name: "볼륨을 높여라!",
        badge: "3턴",
      }),
    ]);

    turnEnd(battle, () => {});
    side = extractSideFieldEntries(battle.field.player, [battle.player, battle.playerBench1, battle.playerBench2]);
    expect(side.buffs).toEqual([
      expect.objectContaining({
        name: "볼륨을 높여라!",
        badge: "2턴",
      }),
    ]);

    p2.hp = 0;
    p2.faint = true;
    side = extractSideFieldEntries(battle.field.player, [battle.player, battle.playerBench1, battle.playerBench2]);
    expect(side.buffs).toHaveLength(0);
  });

  test("enhances field heal to 52 and bench speed to +60% across 3 turns, then reverts to 20 heal and +20% speed", () => {
    const battle = createBattle(["윈디", "갸라도스", "럭키"], ["팬텀", "파르셀", "나인테일"]);
    const [p1, p2] = [battle.player, battle.playerBench1];
    p1.item = "없음";
    p2.item = "없음";
    battle.npc.item = "없음";

    const baseP1Speed = getAugmentedStat(p1, "speed", battle);
    const baseP2Speed = getAugmentedStat(p2, "speed", battle);

    // p1 is on field -> no speed boost while on field
    p1.applyAugment(findAugment("letsPlayProperly"), battle);
    expect(getAugmentedStat(p1, "speed", battle)).toBe(baseP1Speed);
    expect(getAugmentedStat(p2, "speed", battle)).toBe(baseP2Speed);

    // Activate 볼륨을 높여라! on p1 (currently on field)
    p1.applyAugment(findAugment("ampItUp"), battle);
    expect(getAugmentedStat(p1, "speed", battle)).toBe(baseP1Speed);

    p2.hp = Math.max(1, p2.maxHp - 200);
    const logs = [];
    const enqueue = (_bt, text) => logs.push(text);

    // Turn 1 end (p1 on field): heals allies by 52, turns left 2
    const hp0 = p2.hp;
    turnEnd(battle, enqueue);
    expect(p2.hp - hp0).toBe(52);
    expect(p1.agument.ampItUpTurns).toBe(2);

    // Switch p1 to bench -> speed becomes +60% (even though p2 is injured!), and no end-of-turn heal while on bench
    switchPokemon(battle, "player", "playerBench1");
    expect(battle.player).toBe(p2);
    expect(battle.playerBench1).toBe(p1);
    expect(getAugmentedStat(p2, "speed", battle)).toBe(Math.round(baseP2Speed * 1.6));
    expect(getAugmentedStat(p1, "speed", battle)).toBe(Math.round(baseP1Speed * 1.6));

    // Turn 2 end (p1 on bench): 0 heal, turns left 1
    const hp1 = p2.hp;
    turnEnd(battle, enqueue);
    expect(p2.hp - hp1).toBe(0);
    expect(p1.agument.ampItUpTurns).toBe(1);

    // Switch p1 back onto the field -> speed returns to 1.0x, Turn 3 end heals 52 and expires
    switchPokemon(battle, "player", "playerBench1");
    expect(battle.player).toBe(p1);
    expect(getAugmentedStat(p1, "speed", battle)).toBe(baseP1Speed);

    const hp2 = p2.hp;
    turnEnd(battle, enqueue);
    expect(p2.hp - hp2).toBe(52);
    expect(p1.agument.ampItUpTurns).toBeNull();
    expect(logs.some((msg) => msg.includes("볼륨을 높여라의 효과가 끝났다!"))).toBe(true);

    // Turn 4 (after expiration): heals 20 on field, and +25% speed when switched to bench
    const hp3 = p2.hp;
    turnEnd(battle, enqueue);
    expect(p2.hp - hp3).toBe(20);

    switchPokemon(battle, "player", "playerBench1");
    expect(getAugmentedStat(p2, "speed", battle)).toBe(Math.round(baseP2Speed * 1.25));
  });
});
