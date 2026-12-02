import { createBattle } from "../../entity/Battle";
import { AUGMENT_LIST, getAugmentStatusName } from "../../entity/Augment/AugmentData";
import { skillUse } from "../../service/skillUse";

const findAugment = (id) => AUGMENT_LIST.find((a) => a.id === id);

describe("getAugmentStatusName", () => {
  test("defaults to this.name when statusName is not defined", () => {
    const battle = createBattle(["뮤츠", "갸라도스", "럭키"], ["팬텀", "파르셀", "나인테일"]);
    const aug = findAugment("choiceAndFocus");
    expect(getAugmentStatusName(aug, battle.player, battle)).toBe(aug.name);
  });

  test("formats one-time augments as (사용 가능) / (사용됨)", () => {
    const battle = createBattle(["뮤츠", "갸라도스", "럭키"], ["팬텀", "파르셀", "나인테일"]);
    const p = battle.player;
    p.item = "없음";
    battle.npc.item = "없음";

    // butItRefused
    const butIt = findAugment("butItRefused");
    p.applyAugment(butIt, battle);
    expect(getAugmentStatusName(butIt, p, battle)).toBe("하지만 버텨냈다. (사용 가능)");
    p.agument.butItRefusedUsed = true;
    expect(getAugmentStatusName(butIt, p, battle)).toBe("하지만 버텨냈다. (사용됨)");

    // nothingHappened
    const nothing = findAugment("nothingHappened");
    p.applyAugment(nothing, battle);
    expect(getAugmentStatusName(nothing, p, battle)).toBe("아무일도 없었다...! (사용 가능)");
    p.agument.nothingHappenedUsed = true;
    expect(getAugmentStatusName(nothing, p, battle)).toBe("아무일도 없었다...! (사용됨)");

    // timeRewind
    const rewind = findAugment("timeRewind");
    p.applyAugment(rewind, battle);
    expect(getAugmentStatusName(rewind, p, battle)).toBe("시간역행 (사용 가능)");
    p.agument.timeRewindUsed = true;
    expect(getAugmentStatusName(rewind, p, battle)).toBe("시간역행 (사용됨)");

    // 1-use skill upgrade augment (류요 와가테키오 쿠라에!)
    const hanzo = findAugment("ryuuYoWagaTekiWoKurae");
    p.applyAugment(hanzo, battle, { replaceSlot: 1 });
    const ownedHanzo = p.augments.find((a) => a.id === "ryuuYoWagaTekiWoKurae");
    expect(getAugmentStatusName(ownedHanzo, p, battle)).toBe("류요 와가테키오 쿠라에! (사용 가능)");
    battle.turn.atk = "player";
    battle.turn.def = "npc";
    battle.turn.atkSN = 1;
    p.turn.useSkill = p.skill[1];
    skillUse(battle, () => {});
    expect(getAugmentStatusName(ownedHanzo, p, battle)).toBe("류요 와가테키오 쿠라에! (사용됨)");

    // terastalOrb & dynamaxBand
    const tera = findAugment("terastalOrb");
    expect(getAugmentStatusName(tera, p, battle)).toBe("테라스탈오브 (사용 가능)");
    battle.system.teraUsed.player = true;
    expect(getAugmentStatusName(tera, p, battle)).toBe("테라스탈오브 (사용됨)");

    const dmax = findAugment("dynamaxBand");
    expect(getAugmentStatusName(dmax, p, battle)).toBe("다이버섯 (사용 가능)");
    battle.system.dynamaxUsed.player = true;
    expect(getAugmentStatusName(dmax, p, battle)).toBe("다이버섯 (사용됨)");
  });

  test("formats stateful augments (swiftStrike, airmanGaTaosenai, letsPlayProperly, restAndStrike)", () => {
    const battle = createBattle(["뮤츠", "갸라도스", "럭키"], ["팬텀", "파르셀", "나인테일"]);
    const p = battle.player;

    const swift = findAugment("swiftStrike");
    p.applyAugment(swift, battle);
    expect(getAugmentStatusName(swift, p, battle)).toBe("질풍참 (사용 가능)");
    p.agument.swiftStrikeTurns = 2;
    expect(getAugmentStatusName(swift, p, battle)).toBe("질풍참 (2턴 대기)");

    const airman = findAugment("airmanGaTaosenai");
    p.applyAugment(airman, battle);
    expect(getAugmentStatusName(airman, p, battle)).toBe("에어맨이 쓰러지지 않아 (20회 남음)");
    p.airmanRemainCount = 0;
    expect(getAugmentStatusName(airman, p, battle)).toBe("에어맨이 쓰러지지 않아 (사용됨)");

    const letsPlay = findAugment("letsPlayProperly");
    p.applyAugment(letsPlay, battle);
    expect(getAugmentStatusName(letsPlay, p, battle)).toBe("제대로 놀아보자!");
    p.agument.ampItUpTurns = 3;
    expect(getAugmentStatusName(letsPlay, p, battle)).toBe("제대로 놀아보자! (볼륨 UP 3턴)");

    const rest = findAugment("restAndStrike");
    p.applyAugment(rest, battle);
    expect(getAugmentStatusName(rest, p, battle)).toBe("쉬었다 때리기");
    p.tempStatus.restAndStrikeReady = true;
    expect(getAugmentStatusName(rest, p, battle)).toBe("쉬었다 때리기 (발동 준비)");
  });
});
