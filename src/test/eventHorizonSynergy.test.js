import { createBattle } from "../entity/Battle";
import { AUGMENT_LIST } from "../entity/Augment/AugmentData";
import { AUGMENT_SYNERGY_MAP, extractSynergyStacks, restoreSynergyStacks } from "../entity/Augment/util/synergy";
import { getAugmentedStat } from "../calc/getStat";
import { damageCalculate } from "../calc/damageCalculate";
import { priCalculate } from "../calc/speedCheck";
import { applyOnHitEvents } from "../service/onHit";
import { handleOnKnockout } from "../service/damage/onKnockout";
import { applyFieldEffects } from "../service/field";
import { allSkills } from "../entity/Skill/skillList";

describe("사건의 지평선 시너지 (극악무도 / 암흑 물질 / 태초의 폭발 / 사건의 지평선)", () => {
  const findAug = (id) => AUGMENT_LIST.find((entry) => entry.id === id);

  test("모든 증강이 특수형 포켓몬에게만 등장하고, 암흑 물질/태초의 폭발은 극악무도 보유 시에만 등장한다", () => {
    const battle = createBattle(["팬텀", "갸라도스", "윈디"], ["럭키", "찌르호크", "나인테일"]);
    const gengar = battle.getTeam(battle.player)[0]; // 특수형
    const gyarados = battle.getTeam(battle.player)[1]; // 물리형

    const phenomenalEvil = findAug("phenomenalEvil");
    const darkMatter = findAug("darkMatter");
    const primordialBurst = findAug("primordialBurst");
    const eventHorizon = findAug("eventHorizon");

    expect(phenomenalEvil).toBeTruthy();
    expect(darkMatter).toBeTruthy();
    expect(primordialBurst).toBeTruthy();
    expect(eventHorizon).toBeTruthy();
    expect(AUGMENT_SYNERGY_MAP.eventHorizon).toEqual(["phenomenalEvil", "darkMatter", "primordialBurst"]);

    // 물리형 포켓몬 불가
    expect(phenomenalEvil.isEligible(gyarados)).toBe(false);
    expect(darkMatter.isEligible(gyarados)).toBe(false);
    expect(primordialBurst.isEligible(gyarados)).toBe(false);
    expect(eventHorizon.isEligible(gyarados)).toBe(false);

    // 특수형이지만 극악무도 미보유 시 암흑 물질/태초의 폭발 불가
    expect(phenomenalEvil.isEligible(gengar)).toBe(true);
    expect(eventHorizon.isEligible(gengar)).toBe(true);
    expect(darkMatter.isEligible(gengar)).toBe(false);
    expect(primordialBurst.isEligible(gengar)).toBe(false);

    // 극악무도 보유 후 암흑 물질/태초의 폭발 등장 가능
    gengar.applyAugment(phenomenalEvil, battle);
    expect(darkMatter.isEligible(gengar)).toBe(true);
    expect(primordialBurst.isEligible(gengar)).toBe(true);
  });

  test("극악무도: 공격 적중 시 중첩 +1, 중첩당 특공 +10, 라운드 이월 스택 보존", () => {
    const battle = createBattle(["팬텀", "윈디", "갸라도스"], ["럭키", "파르셀", "나인테일"]);
    const gengar = battle.player;
    const enqueue = jest.fn();

    const baseCatk = getAugmentedStat(gengar, "catk", battle, false);
    gengar.applyAugment(findAug("phenomenalEvil"), battle);

    const skill = gengar.skill[1];
    battle.turn.atk = "player";
    battle.turn.def = "npc";
    gengar.turn.useSkill = skill;
    applyOnHitEvents(battle, enqueue, false, false);
    applyOnHitEvents(battle, enqueue, false, false);

    expect(gengar.phenomenalEvilStack).toBe(2);
    expect(getAugmentedStat(gengar, "catk", battle, false)).toBe(baseCatk + 20);

    const extracted = extractSynergyStacks(gengar);
    expect(extracted.phenomenalEvilStack).toBe(2);

    const nextGengar = createBattle(["팬텀", "윈디", "갸라도스"], ["럭키", "파르셀", "나인테일"]).player;
    restoreSynergyStacks(nextGengar, extracted);
    expect(nextGengar.phenomenalEvilStack).toBe(2);
  });

  test("암흑물질: 10중첩 미만 우선도 +0, 10중첩 이상 우선도 +1", () => {
    const battle = createBattle(["팬텀", "윈디", "갸라도스"], ["럭키", "파르셀", "나인테일"]);
    const gengar = battle.player;

    gengar.applyAugment(findAug("phenomenalEvil"), battle);
    gengar.applyAugment(findAug("darkMatter"), battle, { replaceSlot: 1, chosenSlot: 1 });
    const darkMatterSkill = gengar.skill[1];

    expect(darkMatterSkill.name).toBe("암흑물질");
    expect(darkMatterSkill.type).toBe("악");
    expect(darkMatterSkill.power).toBe(150);
    expect(darkMatterSkill.stype).toBe("catk");

    gengar.phenomenalEvilStack = 9;
    expect(priCalculate(battle, gengar, darkMatterSkill)).toBe(0);

    gengar.phenomenalEvilStack = 10;
    expect(priCalculate(battle, gengar, darkMatterSkill)).toBe(1);
  });

  test("태초의폭발 & 극악무도 처치: 순수 특수공격, 극악무도 중첩당 위력 +10, 처치 시 극악무도 추가 중첩 +5", () => {
    const battle = createBattle(["팬텀", "윈디", "갸라도스"], ["럭키", "파르셀", "나인테일"]);
    const gengar = battle.player;
    const blissey = battle.npc;
    const enqueue = jest.fn();

    const burstSkill = allSkills.find((s) => s.name === "태초의폭발");
    expect(burstSkill).toBeTruthy();
    expect(burstSkill.type).toBe("악");
    expect(burstSkill.power).toBe(500);
    expect(burstSkill.stype).toBe("catk");
    expect(burstSkill.feature?.once).toBe(true);
    expect(burstSkill.feature?.adaptiveAtk).toBeFalsy();

    gengar.applyAugment(findAug("phenomenalEvil"), battle);
    gengar.applyAugment(findAug("primordialBurst"), battle, { replaceSlot: 1, chosenSlot: 1 });
    expect(gengar.skill[1].name).toBe("태초의폭발");

    const randomSpy = jest.spyOn(Math, "random").mockReturnValue(0.5);
    try {
      battle.turn.atk = "player";
      battle.turn.def = "npc";
      battle.turn.atkSN = 1;
      gengar.turn.useSkill = gengar.skill[1];
      gengar.turn.critical = false;

      gengar.phenomenalEvilStack = 0;
      const dmg0 = damageCalculate(battle, 0);

      gengar.phenomenalEvilStack = 10;
      const dmg10 = damageCalculate(battle, 0);
      expect(dmg10).toBeGreaterThan(dmg0);
    } finally {
      randomSpy.mockRestore();
    }

    gengar.phenomenalEvilStack = 0;
    blissey.faint = true;
    blissey.hp = 0;
    handleOnKnockout({ battle, enqueue, atkPokemon: gengar, defPokemon: blissey, useSkill: gengar.skill[1], hpDamage: 500, isExtraHit: false, wasDefAlive: true });

    expect(gengar.phenomenalEvilStack).toBe(5);
  });

  test("사건의 지평선: 적 처치 시 상대 필드에 사건의 지평선 설치, 교체 등장 상대(비행 포함) 스피드 -2랭크", () => {
    const battle = createBattle(["팬텀", "윈디", "갸라도스"], ["럭키", "찌르호크", "나인테일"]);
    const gengar = battle.player;
    const blissey = battle.getTeam(battle.npc)[0];
    const staraptor = battle.getTeam(battle.npc)[1]; // 비행 타입
    const enqueue = jest.fn();

    gengar.applyAugment(findAug("eventHorizon"), battle);

    blissey.faint = true;
    blissey.hp = 0;
    handleOnKnockout({ battle, enqueue, atkPokemon: gengar, defPokemon: blissey, useSkill: gengar.skill[1], hpDamage: 500, isExtraHit: false, wasDefAlive: true });

    expect(battle.field.npc.eventHorizon).toBe(true);

    // 찌르호크(비행 타입) 교체 등장 시에도 스피드 2랭크 하락 및 [증강 사건의지평선] 로그 확인
    enqueue.mockClear();
    battle.npc = staraptor;
    const beforeSpeedRank = staraptor.tempStatus.rank?.speed ?? 0;
    applyFieldEffects(battle, "npc", enqueue);
    expect(staraptor.tempStatus.rank.speed).toBe(beforeSpeedRank - 2);
    const loggedTexts = enqueue.mock.calls.map((c) => c[1]).join("\n");
    expect(loggedTexts).toContain("[증강 사건의지평선]");
    expect(loggedTexts).not.toContain("휘말렸다!");
  });
});
