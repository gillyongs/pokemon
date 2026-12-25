import React from "react";
import { createBattle } from "../entity/Battle";
import { AUGMENT_LIST } from "../entity/Augment/AugmentData";
import { allSkills } from "../entity/Skill/skillList";
import { getPreviewSkillPower, isPreviewVariablePowerSkill } from "../calc/damageCalculate";
import { buildSkillDescriptionNode } from "../component/battleScreen/bottom/skill/skillDescriptionHelper";

describe("변동 위력 기술 설명 표기", () => {
  const findSkill = (name) => allSkills.find((s) => s.name === name);
  const findAug = (id) => AUGMENT_LIST.find((a) => a.id === id);

  test("객기 / 병상첨병 / 묵사발 / 솔라빔 / 웨더볼 / 애크러뱃 / hpScale / 어시스트파워 / 성묘 / 분노의주먹 / 원무 / 태초의폭발 / 순애포 위력 계산 및 색상", () => {
    const battle = createBattle(["팬텀", "윈디", "갸라도스"], ["럭키", "찌르호크", "나인테일"]);
    const player = battle.player;
    const npc = battle.npc;

    // 일렉트릭볼은 미리 알 수 없으므로 제외
    expect(isPreviewVariablePowerSkill(findSkill("일렉트릭볼"), player)).toBe(false);

    // 객기: 화상 시 위력 140 (증가 -> 빨간색 #f87171)
    const facade = findSkill("객기");
    player.ailment.burn = true;
    expect(getPreviewSkillPower(battle, player, npc, facade)).toBe(140);
    const facadeNode = buildSkillDescriptionNode(battle, player, npc, facade);
    expect(React.isValidElement(facadeNode)).toBe(true);
    const facadePowerSpan = facadeNode.props.children[2];
    expect(facadePowerSpan.props.children).toBe("위력 140");
    expect(facadePowerSpan.props.style.color).toBe("#f87171");
    expect(facadeNode.props.children[3]).toContain("/ 명중 100 / 물리");

    // 묵사발: 상대 HP 50% -> 위력 60 (감소 -> 파란색 #60a5fa)
    const crushGrip = findSkill("묵사발");
    npc.hp = Math.floor(npc.maxHp / 2);
    expect(getPreviewSkillPower(battle, player, npc, crushGrip)).toBe(60);
    const crushNode = buildSkillDescriptionNode(battle, player, npc, crushGrip);
    const crushPowerSpan = crushNode.props.children[2];
    expect(crushPowerSpan.props.children).toBe("위력 60");
    expect(crushPowerSpan.props.style.color).toBe("#60a5fa");

    // 솔라빔: 비/모래바람/눈 시 위력 60 (감소 -> 파란색)
    const solarBeam = findSkill("솔라빔");
    const rainySpy = jest.spyOn(battle, "isRainy", "get").mockReturnValue(true);
    expect(getPreviewSkillPower(battle, player, npc, solarBeam)).toBe(60);
    rainySpy.mockRestore();

    // 웨더볼: 날씨 있을 때 위력 100 (증가 -> 빨간색)
    const weatherBall = findSkill("웨더볼");
    const weatherSpy = jest.spyOn(battle, "hasWeather", "get").mockReturnValue(true);
    expect(getPreviewSkillPower(battle, player, npc, weatherBall)).toBe(100);
    weatherSpy.mockRestore();

    // hpScale (해수스파우팅): 체력 50% -> 위력 75 (감소 -> 파란색)
    const waterSpout = findSkill("해수스파우팅");
    expect(isPreviewVariablePowerSkill(waterSpout, player)).toBe(true);
    player.hp = Math.floor(player.maxHp / 2);
    expect(getPreviewSkillPower(battle, player, npc, waterSpout)).toBe(75);
    player.hp = player.maxHp;

    // 병상첨병: 상대 상태이상 시 위력 130
    const hex = findSkill("병상첨병");
    npc.ailment.poison = true;
    expect(getPreviewSkillPower(battle, player, npc, hex)).toBe(130);

    // 분노의주먹 / 원무 / 어시스트파워 / 성묘 / 애크러뱃 / 태초의폭발 / 순애포
    const rageFist = findSkill("분노의주먹");
    player.tempStatus.hitCount = 2;
    expect(getPreviewSkillPower(battle, player, npc, rageFist)).toBe(150);

    const waltz = { ...findSkill("원무"), stack: 2 };
    expect(getPreviewSkillPower(battle, player, npc, waltz)).toBe(160);

    const storedPower = findSkill("어시스트파워");
    player.tempStatus.rank.catk = 2;
    expect(getPreviewSkillPower(battle, player, npc, storedPower)).toBe(60);

    const lastRespects = findSkill("성묘");
    battle.playerBench1.faint = true;
    expect(getPreviewSkillPower(battle, player, npc, lastRespects)).toBe(100);

    const acrobatics = findSkill("애크러뱃");
    player.item = null;
    expect(getPreviewSkillPower(battle, player, npc, acrobatics)).toBe(110);

    const primordialBurst = findSkill("태초의폭발");
    player.phenomenalEvilStack = 5;
    expect(getPreviewSkillPower(battle, player, npc, primordialBurst)).toBe(550);

    const pureLove = findSkill("순애포");
    player.rudePureLoveWinCount = 3;
    expect(getPreviewSkillPower(battle, player, npc, pureLove)).toBe(200);
  });

  test("증강 nameIsSalamence(지진) 및 giveMeKnockOff(탁쳐서떨구기) 보유 시에만 변동 위력 표기", () => {
    const battle = createBattle(["팬텀", "윈디", "갸라도스"], ["럭키", "찌르호크", "나인테일"]);
    const player = battle.player;
    const npc = battle.npc;

    const eq = findSkill("지진");
    const knockOff = findSkill("탁쳐서떨구기");

    expect(isPreviewVariablePowerSkill(eq, player)).toBe(false);
    expect(isPreviewVariablePowerSkill(knockOff, player)).toBe(false);

    player.applyAugment(findAug("nameIsSalamence"), battle);
    player.applyAugment(findAug("giveMeKnockOff"), battle);

    expect(isPreviewVariablePowerSkill(eq, player)).toBe(true);
    expect(getPreviewSkillPower(battle, player, npc, eq)).toBe(200);

    expect(isPreviewVariablePowerSkill(knockOff, player)).toBe(true);
    npc.item = null;
    expect(getPreviewSkillPower(battle, player, npc, knockOff)).toBe(130);
  });
});
