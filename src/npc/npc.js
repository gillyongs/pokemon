import { npcAiEasy } from "./ai/easy";
import { testmode, selectedNpcAct, setSelectedNpcAct, autoTestActive, autoTestConfig } from "../config/testMode";
import { isShadowTagged } from "../calc/shadowTag";
import { isSkillUsable } from "../service/skillCheck/skillDisableCheck";
import { cloneWithMethods } from "../util/cloneWithMethods";

export const npcChoice = (battle, actNumber) => {
  if (testmode && selectedNpcAct !== null) {
    // 테스트모드 지정 기술 사용
    const act = selectedNpcAct;
    setSelectedNpcAct(null);
    return isNaN(Number(act)) ? act : Number(act);
  }

  const choiceBattle = battle.turn?.turnEnd ? cloneWithMethods(battle) : battle;
  if (choiceBattle !== battle) {
    choiceBattle.resetBattleTurn();
  }

  const choices = makeNpcChoice(choiceBattle);
  if (choices.length === 1) return choices[0];
  else if (choices.length < 1) return null;

  if (autoTestActive && autoTestConfig.randomNpcAi) {
    const randomPick = choices[Math.floor(Math.random() * choices.length)];
    return isNaN(Number(randomPick)) ? randomPick : Number(randomPick);
  }

  const result = npcAiEasy(choices, choiceBattle);
  return isNaN(Number(result)) ? result : Number(result);
};

export const makeNpcChoice = (battle, actNumber) => {
  // 형태: [1,2,3,4,'npcBench1','npcBench2']
  // 기절한 포켓몬으로 교체, 구애나 도발로 사용 불가능한 스킬 제외

  // 자동기술(역린)이나 충전기술(메테오빔), 반동휴식(파괴광선)으로 인한 선택지 고정
  if (battle.npc?.auto !== null || battle.npc?.charge !== null || battle.npc?.recharge !== null) {
    return [battle.npc.autoSN];
  }

  let arr = [1, 2, 3, 4, "npcBench1", "npcBench2"];

  // 기절한 포켓몬으로 교체 막기
  if (battle.npcBench1?.faint) arr = arr.filter((v) => v !== "npcBench1");
  if (battle.npcBench2?.faint) arr = arr.filter((v) => v !== "npcBench2");

  if (battle.npc.tempStatus.switchLock !== null || isShadowTagged(battle, "npc") || battle.npc.hasAugment?.("dieStanding") || battle.duelActive || battle.domainExpansionActive) {
    // 교체불가 상태 (마그마스톰, 그림자밟기, 엎드려 살지 마라, 일기토)
    arr = arr.filter((v) => v !== "npcBench1");
    arr = arr.filter((v) => v !== "npcBench2");
  }

  // 사용 불가능한 기술 제외 (PP, 구애/무아지경, 연속사용불가, 돌격조끼, 도발, 지옥찌르기, 회복봉인, 사슬묶기/저주받은바디)
  [1, 2, 3, 4].forEach((num) => {
    if (!isSkillUsable(battle.npc, num)) {
      arr = arr.filter((v) => v !== num);
    }
  });

  // 4가지 기술이 전부 사용 불가능한 경우 발버둥(5)을 선택지에 추가
  const hasUsableSkill = arr.some((v) => typeof v === "number" && v >= 1 && v <= 4);
  if (!hasUsableSkill) {
    arr.unshift(5);
  }

  return arr;
};
