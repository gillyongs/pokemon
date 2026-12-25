import { typeCheck } from "../calc/typeEffectCalculate";
import { applyAilment, isAilmentCheck } from "./ailment";
export const applyFieldEffects = (bt, atks, enqueue) => {
  //교체해서 나올때 장판(스텔스록, 독압정) 체크
  //switch.js에서 호출

  let defs;

  if (atks === "player") {
    defs = "npc";
  } else if (atks === "npc") {
    defs = "player";
  }

  const atk = bt[atks];
  const def = bt[defs];

  const maxHp = atk.maxHp;

  //초승달춤
  if (bt.field[atks].lunarDance) {
    const isFullHP = atk.hp === maxHp;
    const noStatus = !isAilmentCheck(atk);

    const isFullPP = [1, 2, 3, 4].every((n) => atk.pp[n] === atk.skill[n].pp);
    if (isFullHP && noStatus && isFullPP) {
      // 회복할게 없는 경우
      // 기술이 사용되지 않고 필드에 남아있는다
    } else {
      enqueue(bt, atk.names("는") + " 신비한 달빛에 둘러싸였다!", "hazard_lunar_dance");
      bt.field[atks].lunarDance = null;
      atk.resetAilment(); // 상태이상 회복
      atk.pp[1] = atk.skill[1].pp;
      atk.pp[2] = atk.skill[2].pp;
      atk.pp[3] = atk.skill[3].pp;
      atk.pp[4] = atk.skill[4].pp;
      // 메타몽 나오면 로직 고려해봐야겠는데
      atk.recover(bt, maxHp, enqueue, atk.name + "의 체력과 상태이상과 PP가 회복됐다!");
    }
  }

  if (bt.field[atks].healingWish) {
    //치유소원 -> 교체로 나온 포켓몬의 체력과 상태이상을 회복한다
    //교체로 나온 포켓몬한테 치유할게 없으면 필드에 남는다
    //치유소원 발동하고 스텔스록이 터진다
    //공중판정 없음
    if (atk.hp === maxHp && !isAilmentCheck(atk)) {
      // 회복할게 없는 경우
    } else {
      enqueue(bt, "치유소원이 " + atk.name + "에게 전해졌다!", "hazard_healing_wish");
      bt.field[atks].healingWish = null;
      atk.resetAilment(); // 상태이상 회복
      atk.recover(bt, maxHp, enqueue, atk.name + "의 체력과 상태이상이 회복됐다!");
    }
  }

  if (atk.item === "통굽부츠") {
    return;
  }

  // 스텔스록
  if (bt.field[atks].sRock) {
    // 공중 판정 안받음 (풍선도)
    const text = atk.name + "에게 뾰족한 바위가 박혔다!";
    const typeDamage = typeCheck("바위", atk.type1, atk.type2);
    atk.getDamage(bt, enqueue, Math.floor((maxHp / 8) * typeDamage), text);
    if (atk.faint) {
      return;
    }
  }

  // 마법공학 지뢰밭
  if (bt.field[atks].minefield) {
    atk.getDamage(bt, enqueue, 50, `${atk.names("는")} 마법공학 지뢰를 밟았다!`);
    if (atk.faint) {
      return;
    }
  }

  // 사건의 지평선 (비행타입/부유/풍선 무관 적용)
  if (bt.field[atks].eventHorizon) {
    atk.rankUp(bt, enqueue, "speed", -2, "[증강 사건의지평선]", true);
  }

  if (atk.isFlying(bt, true)) {
    return;
  }
  // 이 밑에서부터는 비행타입, 부유, 풍선 포켓몬한테 발동되지 않음 ====================================

  const spikes = bt.field[atks].spikes;
  if (spikes) {
    // 압정뿌리기 (1스택 1/8, 2스택 1/6, 3스택 1/4)
    const ratio = spikes >= 3 ? 1 / 4 : spikes === 2 ? 1 / 6 : 1 / 8;
    atk.getDamage(bt, enqueue, Math.floor(maxHp * ratio), atk.name + "에게 뾰족한 가시가 박혔다!");
    if (atk.faint) {
      return;
    }
  }

  // 독압정
  let poisonSpikes = bt.field[atks].poisonSpikes;
  if (poisonSpikes !== null) {
    if (atk.type1 === "독" || atk.type2 === "독") {
      bt.field[atks].poisonSpikes = null;
      enqueue(bt, "바닥의 독압정이 제거되었다!", "hazard_tspikes_clear");
      // 독타입 포켓몬이 풍선을 달고 나온뒤, 풍선이 터져서 땅에 닿아도 제거되지 않음. 무조건 교체해서 나올때만 제거됨
    }
    if (poisonSpikes === 1) {
      applyAilment("독", bt, atks, enqueue, `${atk.names("는")} 독압정을 밟고 독에 걸렸다!`);
    } else if (poisonSpikes === 2) {
      applyAilment("맹독", bt, atks, enqueue, `${atk.names("는")} 독압정을 밟고 맹독에 걸렸다!`);
    } else {
      console.error("독압정 에러");
    }
  }

  // 끈적끈적네트
  if (bt.field[atks].stickyWeb) {
    enqueue(bt, atk.names("는") + " 끈적끈적네트에 걸렸다!", "hazard_sticky_web");
    atk.rankUp(bt, enqueue, "speed", -1, null, true);
  }
};
