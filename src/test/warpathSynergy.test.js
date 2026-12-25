import { createBattle } from "../entity/Battle";
import { AUGMENT_LIST, getAugmentStatusModalText } from "../entity/Augment/AugmentData";
import { AUGMENT_SYNERGY_MAP } from "../entity/Augment/util/synergy";
import { damageCalculate } from "../calc/damageCalculate";
import { speedCalculate } from "../calc/speedCheck";
import { turnEnd } from "../service/turnEnd";
import skillEffectSearch from "../entity/Skill/SkillEffect";
import { allSkills } from "../entity/Skill/skillList";

describe("출정 시너지 (밤의 수확자 / 파멸의 돌격 / 그림자의 맹습 / 출정)", () => {
  const findAug = (id) => AUGMENT_LIST.find((entry) => entry.id === id);

  test("시너지 매핑 및 그림자의 맹습(고스트 300 우선도 1 100% 풀죽음) 스펙 확인", () => {
    expect(AUGMENT_SYNERGY_MAP.warpath).toEqual(["nightHarvester", "devastatingCharge", "onslaughtOfShadows"]);

    const shadowSkill = allSkills.find((s) => s.name === "그림자의맹습");
    expect(shadowSkill).toBeTruthy();
    expect(shadowSkill.type).toBe("고스트");
    expect(shadowSkill.power).toBe(300);
    expect(shadowSkill.prior).toBe(1);
    expect(shadowSkill.feature?.once).toBe(true);
    expect(shadowSkill.feature?.adaptiveAtk).toBe(true);
    expect(shadowSkill.skillEffectList.some((e) => e.name === "풀죽음" && e.probability === 100)).toBe(true);
  });

  test("밤의 수확자: 스피드 20% 추가 데미지 및 공격 시 스피드 1랭크 증가 (SkillEffect 공통)", () => {
    const battle = createBattle(["윈디", "럭키", "갸라도스"], ["나인테일", "파르셀", "찌르호크"]);
    const attacker = battle.player;
    const enqueue = jest.fn();

    const atkSlot = [1, 2, 3, 4].find((s) => attacker.skill[s]?.stype === "atk" || attacker.skill[s]?.stype === "catk");
    const atkSkill = attacker.skill[atkSlot];
    battle.turn.atk = "player";
    battle.turn.def = "npc";
    battle.turn.atkSN = atkSlot;
    attacker.turn.useSkill = atkSkill;
    attacker.turn.critical = false;

    const randomSpy = jest.spyOn(Math, "random").mockReturnValue(0.5);
    try {
      const baseDmg = damageCalculate(battle, 0, true);
      attacker.applyAugment(findAug("nightHarvester"), battle);
      const expectedBonus = Math.floor(speedCalculate(attacker, null, battle) * 0.2);
      const withHarvester = damageCalculate(battle, 0, true);
      expect(withHarvester - baseDmg).toBe(expectedBonus);
    } finally {
      randomSpy.mockRestore();
    }

    expect(attacker.tempStatus.rank.speed).toBe(0);
    skillEffectSearch("공통")(battle, enqueue);
    expect(attacker.tempStatus.rank.speed).toBe(1);

    // 스피드가 이미 6랭크면 밤의 수확자 스피드 랭크업 미호출
    attacker.tempStatus.rank.speed = 6;
    enqueue.mockClear();
    skillEffectSearch("공통")(battle, enqueue);
    expect(attacker.tempStatus.rank.speed).toBe(6);
    expect(enqueue.mock.calls.map((c) => c[1]).join("\n")).not.toContain("더 이상 올라갈 수 없다!");
  });

  test("파멸의 돌격: 매 턴 종료 시 스피드 +1, 스피드 3랭크 이상일 때 공격 시 -3랭크 및 상대 강제 교체", () => {
    const battle = createBattle(["윈디", "럭키", "갸라도스"], ["나인테일", "파르셀", "찌르호크"]);
    const attacker = battle.player;
    const initialNpc = battle.npc;
    const enqueue = jest.fn();

    attacker.applyAugment(findAug("devastatingCharge"), battle);
    battle.turn.playerSwitched = false;
    battle.turn.npcSwitched = false;

    // 턴 종료 시 스피드 1랭크 상승 (이미 6랭크면 미발동)
    turnEnd(battle, enqueue);
    expect(attacker.tempStatus.rank.speed).toBe(1);

    attacker.tempStatus.rank.speed = 6;
    enqueue.mockClear();
    turnEnd(battle, enqueue);
    expect(attacker.tempStatus.rank.speed).toBe(6);
    expect(enqueue.mock.calls.map((c) => c[1]).join("\n")).not.toContain("더 이상 올라갈 수 없다!");

    // 스피드 3랭크 이상일 때 공격 시 3랭크 감소 및 상대 강제 교체
    attacker.tempStatus.rank.speed = 3;
    expect(getAugmentStatusModalText(findAug("devastatingCharge"), attacker, battle)).toContain("(현재 스피드 랭크업: 3랭크)");
    const atkSlot = [1, 2, 3, 4].find((s) => attacker.skill[s]?.stype === "atk" || attacker.skill[s]?.stype === "catk");
    battle.turn.atk = "player";
    battle.turn.def = "npc";
    battle.turn.atkSN = atkSlot;
    attacker.turn.useSkill = attacker.skill[atkSlot];

    skillEffectSearch("공통")(battle, enqueue);
    expect(attacker.tempStatus.rank.speed).toBe(0);
    expect(battle.npc).not.toBe(initialNpc);

    // 상대가 마지막 포켓몬(벤치 모두 기절)이면 교체가 발동하지 않으므로 스피드도 감소하지 않음
    battle.npcBench1.faint = true;
    battle.npcBench2.faint = true;
    attacker.tempStatus.rank.speed = 3;
    skillEffectSearch("공통")(battle, enqueue);
    expect(attacker.tempStatus.rank.speed).toBe(3);
  });

  test("출정 (시너지 버프): 스피드가 랭크업할 때 공격과 특수공격도 같이 랭크업 (하락 시 미발동)", () => {
    const battle = createBattle(["윈디", "럭키", "갸라도스"], ["나인테일", "파르셀", "찌르호크"]);
    const player = battle.player;
    const enqueue = jest.fn();

    player.applyAugment(findAug("warpath"), battle);

    enqueue.mockClear();
    player.rankUp(battle, enqueue, "speed", 2, "[테스트]");
    expect(player.tempStatus.rank.speed).toBe(2);
    expect(player.tempStatus.rank.atk).toBe(2);
    expect(player.tempStatus.rank.catk).toBe(2);
    const warpathLogs = enqueue.mock.calls.map((c) => c[1]).filter((msg) => msg.includes("[시너지 출정]"));
    expect(warpathLogs).toHaveLength(1);
    expect(warpathLogs[0]).toContain("공격과 특수공격이 크게 올라갔다!");

    // 스피드 랭크 다운 시 공격/특공은 같이 변하지 않음
    player.rankUp(battle, enqueue, "speed", -1, "[테스트]");
    expect(player.tempStatus.rank.speed).toBe(1);
    expect(player.tempStatus.rank.atk).toBe(2);
    expect(player.tempStatus.rank.catk).toBe(2);

    // 공격과 특공이 모두 6랭크이면 스피드 랭크업 시 출정이 호출되지 않음
    player.tempStatus.rank.atk = 6;
    player.tempStatus.rank.catk = 6;
    enqueue.mockClear();
    player.rankUp(battle, enqueue, "speed", 1, "[테스트]");
    expect(player.tempStatus.rank.speed).toBe(2);
    const logs = enqueue.mock.calls.map((c) => c[1]).join("\n");
    expect(logs).not.toContain("[시너지 출정]");
    expect(logs).not.toContain("더 이상 올라갈 수 없다!");
  });
});
