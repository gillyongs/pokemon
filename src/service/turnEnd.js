import { switchNpcAuto } from "./switch";
import { speedCheck } from "../calc/speedCheck";
import { applyAilment } from "./ailment";
import { restoreDynamax } from "../entity/Skill/DymaxMove";
import { rollGodsProvidenceNailSlots } from "../entity/Augment/list/normalAugments";

export const turnEnd = (battle, enqueue) => {
  // 턴이 종료될때 실행되는 이벤트 모음
  // 화상딜, 독딜, 날개쉬기 타입복구, NPC 기절시 교체
  // turnEnd를 trigger로 사용하여 모든 이벤트가 끝나야 교체화면이 나오게 함

  // 트릭룸, 날씨 카운트
  battle.field.room.handleTrickRoomTurnEnd(battle, enqueue);
  battle.field.weather.handleWeatherTurnEnd(battle, enqueue);

  // 트릭룸이 끝나고 스피드 계산
  const fastUser = speedCheck(battle);
  const slowUser = fastUser === "player" ? "npc" : "player";

  // ====================================================================
  // 1순위: 날씨 및 날씨 관련 특성 (모래바람, 선파워 등)
  // ====================================================================

  // 날씨 데미지 (모래바람)
  // 모래바람이 종료되는 턴엔 데미지를 입지 않는다.
  battle.field.weather.handleWeatherDamageTurnEnd(battle, enqueue, fastUser);
  battle.field.weather.handleWeatherDamageTurnEnd(battle, enqueue, slowUser);

  // [특성] 선파워 (쾌청 시 매 턴 종료마다 최대 HP의 1/8 데미지)
  [fastUser, slowUser].forEach((user) => {
    const p = battle[user];
    if (!p || p.faint || p.hp <= 0) return;
    if (p.abil?.name === "선파워" && battle.isSunny) {
      p.getDamage(battle, enqueue, Math.max(1, Math.floor(p.maxHp / 8)), `[특성 선파워] ${p.name}의 생명이 조금 깎였다!`);
    }
  });

  // 순풍
  battle.field[fastUser].handleTailwindTurnEnd(battle, enqueue);
  battle.field[slowUser].handleTailwindTurnEnd(battle, enqueue);

  // 리플렉터, 빛의장막, 오로라베일
  battle.field[fastUser].handleWallTurnEnd(battle, enqueue);
  battle.field[slowUser].handleWallTurnEnd(battle, enqueue);

  // ====================================================================
  // 2순위: 미래예지 · 희망사항 (먹밥 회복 전에 판정)
  // ====================================================================

  // 미래예지 (2턴 뒤 턴 종료 시 착탄)
  battle.field[fastUser].handleFutureSightTurnEnd(battle, enqueue);
  battle.field[slowUser].handleFutureSightTurnEnd(battle, enqueue);

  // 희망사항
  battle.field[fastUser].handleWishTurnEnd(battle, enqueue);
  battle.field[slowUser].handleWishTurnEnd(battle, enqueue);

  // ====================================================================
  // 3순위: 먹다남은음식 · 그래스필드 (및 턴 종료 회복 증강)
  // ====================================================================

  // 필드 카운트 및 그래스필드 회복
  battle.field.terrain.handleTerrainTurnEnd(battle, enqueue);

  // 아이템 (먹밥)
  battle[fastUser].leftOver(battle, enqueue);
  battle[slowUser].leftOver(battle, enqueue);

  // [증강] 볼륨을 높여라! (매 턴 모든 아군 HP 50 회복)
  applyAmpItUp(battle, enqueue, fastUser);
  applyAmpItUp(battle, enqueue, slowUser);

  // [증강] 워모그의 갑옷 (매 턴 최대 HP의 5% 회복, 데미지를 입지 않은 경우 15%)
  applyWarmogsArmor(battle, enqueue, fastUser);
  applyWarmogsArmor(battle, enqueue, slowUser);

  // [증강] 테미 갑빠옷!!! (매 턴 HP 10 회복)
  applyTemmieArmor(battle, enqueue, fastUser);
  applyTemmieArmor(battle, enqueue, slowUser);

  // [증강] 비홀더 (매 턴 최대 HP의 40% 회복, 최대 HP의 절반 이상 회복 불가)
  applyBeholder(battle, enqueue, fastUser);
  applyBeholder(battle, enqueue, slowUser);

  // [기술] 화학물질투여 (3턴간 매 턴 종료 시 최대 HP의 70% 회복)
  applyChemicalDosage(battle, enqueue, fastUser);
  applyChemicalDosage(battle, enqueue, slowUser);

  // 기술 & 4순위: 씨뿌리기 · 독 · 화상 등 도트 대미지 =================================================

  // 씨뿌리기
  seed(battle, enqueue, fastUser, slowUser);
  seed(battle, enqueue, slowUser, fastUser);

  // 묶기 (마그마스톰)
  switchLock(battle, enqueue, fastUser);
  switchLock(battle, enqueue, slowUser);

  // 용의일격
  dragonStrike(battle, enqueue, fastUser);
  dragonStrike(battle, enqueue, slowUser);

  // 도발
  taunt(battle, enqueue, fastUser);
  taunt(battle, enqueue, slowUser);

  // 하품
  hapum(battle, enqueue, fastUser);
  hapum(battle, enqueue, slowUser);

  // 역린 등 자동행동
  autoEnd(battle, enqueue, fastUser);
  autoEnd(battle, enqueue, slowUser);

  // 소리 기술 금지 (지옥찌르기)
  noSound(battle, enqueue, fastUser);
  noSound(battle, enqueue, slowUser);

  // 기술 봉인 (저주받은 바디,)
  disable(battle, enqueue, fastUser);
  disable(battle, enqueue, slowUser);
  magnetRiseTurnEnd(battle, enqueue, fastUser);
  magnetRiseTurnEnd(battle, enqueue, slowUser);

  // [증강 뇌진탕 펀치 강화] 뇌진탕 지속 턴 차감
  [battle[fastUser], battle[slowUser]].forEach((p) => {
    if (!p || p.faint || p.hp <= 0) return;
    if (p.tempStatus?.concussion > 0) {
      p.tempStatus.concussion -= 1;
      if (p.tempStatus.concussion <= 0) {
        p.tempStatus.concussion = null;
        enqueue(battle, `${p.name}의 뇌진탕이 나았다!`, "end_concussion");
      }
    }
  });

  // 상태이상 처리 ============================================================================
  applyStatusDamage(battle, enqueue, fastUser);
  applyStatusDamage(battle, enqueue, slowUser);

  // 화염구슬로 화상을 입은 턴엔 화상 데미지가 들어가지 않음
  // 유턴/교체 상관없이 무조건 발동
  flameOrb(battle, enqueue, fastUser);
  flameOrb(battle, enqueue, slowUser);

  // [시너지] 만독신군 - 맹독지대 (이미 맹독 상태면 중첩 데미지, 아니면 맹독 부여)
  applyToxicZone(battle, enqueue, fastUser);
  applyToxicZone(battle, enqueue, slowUser);

  // [아이템] 이퀄라이저 미사일 (매 턴 100 데미지, 5턴)
  applyEqualizer(battle, enqueue, fastUser);
  applyEqualizer(battle, enqueue, slowUser);

  // [증강] 태양불꽃방패 (매 턴 내 HP의 10%만큼 상대에게 데미지)
  applySunfireCape(battle, enqueue, fastUser);
  applySunfireCape(battle, enqueue, slowUser);

  // [증강] 쉬었다 때리기 (이전 턴 공격하지 않았을 경우 다음 턴 공격 데미지 1.5배)
  applyRestAndStrike(battle, fastUser);
  applyRestAndStrike(battle, slowUser);

  // [증강] 신의 안배? 뭐, 그런 거야. (매 턴 임의의 기술 슬롯 2개에 못 재지정)
  [battle.player, battle.playerBench1, battle.playerBench2, battle.npc, battle.npcBench1, battle.npcBench2].forEach((p) => {
    if (p && !p.faint && p.hp > 0 && p.hasAugment?.("godsProvidence")) {
      rollGodsProvidenceNailSlots(p);
    }
  });

  // 회복봉인 풀리는 턴에 먹밥 발동 안하므로 최대한 뒤에
  healBlock(battle, enqueue, fastUser);
  healBlock(battle, enqueue, slowUser);

  [battle[fastUser], battle[slowUser]].forEach((p) => {
    // 능력치 증감은 어차피 damageCalculate, speedCalculate에서 처리하므로 그냥 text만 enqueue하면 됨
    if (!p || p.hp <= 0 || p.faint) return;
    p.tempStatus.turnsOnField = (p.tempStatus.turnsOnField || 0) + 1;
    if (p.abil?.name === "패스트스타트" && p.tempStatus.turnsOnField === 5) {
      enqueue(battle, `[특성 패스트스타트] ${p.names("는")} 더 강한 힘을 낼 수 있게 되었다!`, "end_fast_start");
    }
    if (p.abil?.name === "슬로스타트" && p.tempStatus.turnsOnField === 5) {
      enqueue(battle, `[특성 슬로스타트] ${p.names("는")} 마침내 제 힘을 낼 수 있게 되었다!`, "end_slow_start");
    }
    if (p.abil?.name === "기어메이킹") {
      p.gearStack = (p.gearStack || 0) + 1;
      const visualStack = Math.min(p.gearStack, 7);
      p.img_id = `0601-${visualStack}`;
      enqueue(battle, `[특성 기어메이킹] ${p.name}의 새로운 ${p.gearStack}번째 기어가 맞물렸다!`, "end_gear_making");
    }
    if (p.abil?.name === "천은강림") {
      if (p.celestialGraceStack >= 5) return;
      p.celestialGraceStack = (p.celestialGraceStack || 0) + 1;
      const bodyCount = Math.min(p.celestialGraceStack + 2, 7);
      p.img_id = `0982-${bodyCount}`;
      enqueue(battle, `[특성 천은강림] ${p.name}는 하늘의 은혜를 받았다!`, "end_celestial_grace");
    }
  });

  // [증강 다이맥스] 턴 종료 시 지속 턴 1 차감 및 종료 시 원래 모습으로 복구
  [battle[fastUser], battle[slowUser]].forEach((p) => {
    if (p.tempStatus?.dynamax > 0) {
      p.tempStatus.dynamax -= 1;
      if (p.tempStatus.dynamax === 0) {
        const shouldAnnounce = !p.faint && (p === battle.player || p === battle.npc);
        restoreDynamax(p);
        if (shouldAnnounce) {
          enqueue(battle, `${p.name}의 다이맥스가 풀렸다!`, "dynamax_end");
        }
      }
    }
  });

  [battle[fastUser], battle[slowUser]].forEach((p) => {
    // 지진의파편 둔화
    if (!p || p.faint) return;
    if (p.tempStatus?.seismicShardGainedTurns > 0) {
      p.tempStatus.seismicShardGainedTurns -= 1;
      if (p.tempStatus.seismicShardGainedTurns === 0) {
        p.tempStatus.seismicShardGainedTurns = null;
        p.tempStatus.seismicShardGained = null;
      }
    }
    if (p.tempStatus?.seismicShardLostTurns > 0) {
      p.tempStatus.seismicShardLostTurns -= 1;
      if (p.tempStatus.seismicShardLostTurns === 0) {
        p.tempStatus.seismicShardLostTurns = null;
        p.tempStatus.seismicShardLost = null;
      }
    }
  });

  [fastUser, slowUser].forEach((side) => {
    [battle[side], battle[`${side}Bench1`], battle[`${side}Bench2`]].filter(Boolean).forEach((p) => {
      if (typeof p.agument?.swiftStrikeTurns === "number" && p.agument.swiftStrikeTurns > 0) {
        p.agument.swiftStrikeTurns -= 1;
        if (p.agument.swiftStrikeTurns === 0) {
          p.agument.swiftStrikeTurns = "ready";
        }
      }
      applyGraniteShield(battle, enqueue, p);
    });
  });

  let tempPlayer = battle.player.turn;
  let tempNpc = battle.npc.turn;

  // 공중날기 처리
  if (tempPlayer.roost) {
    tempPlayer.roost = null;
    battle.player.resetType();
  }
  if (tempNpc.roost) {
    tempNpc.roost = null;
    battle.npc.resetType();
  }

  // 첫 턴 여부 false 처리 (속이기, 만나자마자 성공 체크)
  // 교체/유턴으로 나온 다음턴에 속이기/만나자마자 쓰면 성공하는게 맞으모로 예외처리

  const playerSwitched = battle.turn?.playerSwitched || battle.player?.turn?.choice === "playerBench1" || battle.player?.turn?.choice === "playerBench2" || battle.turn?.switchBySkill;
  const npcSwitched = battle.turn?.npcSwitched || battle.npc?.turn?.choice === "npcBench1" || battle.npc?.turn?.choice === "npcBench2";
  if (!playerSwitched) battle.player.tempStatus.firstTurn = false;
  if (!npcSwitched) battle.npc.tempStatus.firstTurn = false;

  // 특성 가속: 매 턴 종료 시 스피드 1랭크 상승 (유턴 및 교체로 나온 턴은 제외)
  [fastUser, slowUser].forEach((side) => {
    const p = battle[side];
    const switchedIn = side === "player" ? playerSwitched : npcSwitched;
    // 유턴 등 기술로 교체한 턴엔 가속이 발동하지 않음
    if (!p || p.faint || p.hp <= 0 || switchedIn) return;
    if (p.abil?.name === "가속") {
      const canBoost = p.tempStatus.rank.speed < 6;
      if (canBoost) {
        p.rankUp(battle, enqueue, "speed", 1, "[특성 가속]");
      }
    }
    if (p.hasAugment?.("devastatingCharge")) {
      const canBoost = p.canRankUp ? p.canRankUp("speed", 1) : p.tempStatus.rank.speed < 6;
      if (canBoost) {
        p.rankUp(battle, enqueue, "speed", 1, "[증강 파멸의 돌격]");
      }
    }
  });

  battle.turn.turnEnd = true;
  if (battle.npc.faint && !battle.player.faint) {
    // NPC"만" 기절한 경우
    // 둘다 기절했을 경우엔 플레이어의 교체 UI를 띄우고
    // 플레이어가 교체할 포켓몬을 선택한 다음에 NPC 교체를 진행하여야 함
    // (아니면 NPC가 교체할 포켓몬을 플레이어가 알게 되므로)
    switchNpcAuto(battle, enqueue);
  }

  // 공격기로 적을 쓰러뜨리고 턴 종료까지 해당 포켓몬이 기절하지 않은 경우, turnEnd 마지막에 "증강을 선택하세요", isAugment:true queue 추가
  // (적 포켓몬을 쓰러뜨리고 얻는 증강은 실제로 증강을 선택했을 때만 해당 라운드 1회 제한이 소모됨)
  const playerTeam = [battle.player, battle.playerBench1, battle.playerBench2].filter(Boolean);
  const hasSurvivingKnockoutAttacker = playerTeam.some((p) => Boolean(p.turn?.knockedOutNpcThisTurn) && !p.faint && p.hp > 0);

  if (battle.isMayhem && !battle.hasKnockoutAugmentThisRound && hasSurvivingKnockoutAttacker) {
    enqueue(battle, "증강을 선택하세요.", "end_ko_augment", {
      logText: "증강을 선택하지 않았습니다.",
      isAugment: true,
      isKnockoutAugment: true,
    });
  }

  // 일시적 추가 HP(보호막) 턴 종료 감소 및 가방 사용 아이템 상태 초기화
  [battle.player, battle.playerBench1, battle.playerBench2, battle.npc, battle.npcBench1, battle.npcBench2].forEach((p) => {
    if (p && !p.faint) {
      p.decayShields?.();
    }
    p?.resetUseItem?.();
  });

  // [시너지 시간역행] 턴 종료 시 턴 수 및 최근 3턴 체력 기록 갱신
  [battle.player, battle.playerBench1, battle.playerBench2, battle.npc, battle.npcBench1, battle.npcBench2].forEach((p) => {
    if (!p || p.faint || p.hp <= 0) return;
    if (!p.agument) p.agument = {};
    if (!Array.isArray(p.agument.timeRewindHpHistory)) {
      p.agument.timeRewindHpHistory = [];
    }
    p.agument.timeRewindHpHistory.push(p.hp);
    if (p.agument.timeRewindHpHistory.length > 3) {
      p.agument.timeRewindHpHistory.shift();
    }
    p.agument.timeRewindTurns = Number(p.agument.timeRewindTurns || 0) + 1;
    p.agument.timeRewindHp = p.agument.timeRewindTurns >= 3 && p.agument.timeRewindHpHistory.length >= 3 ? p.agument.timeRewindHpHistory[0] : p.maxHp;
  });

  if (battle.player.faint) {
    battle.turn.textFreeze = true;
    enqueue(battle, "누구로 교체할까?", "end_must_switch", {
      bottomMode: "mustSwitch",
      waitInput: true,
    });
  } else if (battle.player.auto || battle.player.charge || battle.player.recharge) {
    enqueue(battle, "", "end_auto_turn", {
      autoActTurn: true,
      bottomMode: "auto",
      waitInput: false,
      allowAct: true,
    });
  } else {
    enqueue(battle, battle.player.names("는") + " 무엇을 할까?", "end_next_turn", {
      bottomMode: "skill",
      waitInput: true,
      allowAct: true,
    });
    //이거 없으면 텍스트 없는게 (enqueue 안한게) 반영이 안됨
  }

  // 주의: turnEnd 내부 로직(roost, choice, switchedIn, knockedOutNpcThisTurn, turnEnd/textFreeze 등)과
  // 마지막 enqueue의 battle 스냅샷 복사가 모두 끝난 뒤 에러가 나지 않도록 반드시 turnEnd 최대한 마지막에 호출할 것
  battle.resetBattleTurn();
};

function applySunfireCape(battle, enqueue, user) {
  const p = battle[user];
  if (!p || p.faint) return;
  if (!p.hasAugment?.("sunfireCape")) return;

  const opponentSide = user === "player" ? "npc" : "player";
  const opponent = battle[opponentSide];
  if (!opponent || opponent.faint) return;

  const baseDamage = Math.max(1, Math.floor(p.maxHp * 0.1));
  const damage = opponent?.ailment?.burn ? baseDamage * 2 : baseDamage;
  const text = `[증강 태양불꽃망토] ${opponent.names("는")} 불사르기 데미지를 입었다!`;
  opponent.getDamage(battle, enqueue, damage, text);
}

function applyWarmogsArmor(battle, enqueue, user) {
  const p = battle[user];
  const maxHp = p.maxHp;
  if (!p || p.faint || p.hp <= 0 || p.hp >= maxHp) return;
  if (!p.hasAugment?.("warmogsArmor")) return;

  const undamaged = !p.turn?.damagedThisTurn;
  const ratio = undamaged ? 0.15 : 0.05;
  const heal = Math.max(1, Math.floor(maxHp * ratio));
  const text = undamaged ? `[증강 워모그의 갑옷] ${p.names("는")} 체력을 크게 회복했다!` : `[증강 워모그의 갑옷] ${p.names("는")} 체력을 조금 회복했다!`;
  p.recover(battle, heal, enqueue, text);
}

function applyTemmieArmor(battle, enqueue, user) {
  const p = battle[user];
  if (!p || p.faint || p.hp <= 0 || p.hp >= p.maxHp) return;
  if (!p.hasAugment?.("temmieArmor")) return;

  const text = `[증강 테미 갑빠옷!!!] ${p.names("는")} 체력을 10 회복했다!`;
  p.recover(battle, 10, enqueue, text);
}

function applyBeholder(battle, enqueue, user) {
  const p = battle[user];
  if (!p || p.faint || p.hp <= 0) return;
  if (!p.hasAugment?.("beholder")) return;

  const halfMaxHp = Math.floor((p.maxHp || 1) * 0.5);
  if (p.hp >= halfMaxHp) return;

  const rawHeal = Math.max(1, Math.floor((p.maxHp || 1) * 0.4));
  const heal = Math.min(rawHeal, halfMaxHp - p.hp);
  if (heal <= 0) return;

  const text = `[증강 비홀더스 힐링] ${p.names("는")} 체력을 회복했다!`;
  p.recover(battle, heal, enqueue, text);
}

function applyChemicalDosage(battle, enqueue, user) {
  const p = battle[user];
  if (!p || p.faint || p.hp <= 0) return;
  const turns = Number(p.tempStatus?.chemicalDosageTurns || 0);
  if (turns <= 0) return;

  const heal = Math.max(1, Math.floor((p.maxHp || 1) * 0.7));
  if (p.hp < p.maxHp) {
    p.recover(battle, heal, enqueue, `[증강 화학물질투여] ${p.names("는")} 체력을 회복했다!`);
  }
  p.tempStatus.chemicalDosageTurns = turns - 1;
  if (p.tempStatus.chemicalDosageTurns <= 0) {
    p.tempStatus.chemicalDosageTurns = null;
  }
}

function applyGraniteShield(battle, enqueue, p) {
  if (!p || p.faint || p.hp <= 0) return;
  if (!p.hasAugment?.("graniteShield")) return;
  if (!p.agument) p.agument = {};

  const fullAmount = Math.max(1, Math.floor((p.maxHp || 1) * 0.7));
  const existing = p.shields?.find((s) => s && s.id === "graniteShield");
  const curAmount = existing ? Math.floor(existing.amount || 0) : 0;

  if (curAmount >= fullAmount) {
    p.agument.graniteShieldCharge = 0;
    return;
  }

  const step = p.turn?.damagedThisTurn ? 1 : 2;
  const nextCharge = Number(p.agument.graniteShieldCharge || 0) + step;

  if (nextCharge >= 5) {
    p.addShield?.({
      id: "graniteShield",
      name: "화강암 방패",
      amount: fullAmount,
      maxAmount: fullAmount,
      decayPerTurn: 0,
      damageScale: 1,
      accepts: "all",
      color: "#a8a29e",
      stripeColor: "#78716c",
    });
    p.agument.graniteShieldCharge = 0;
    if (p === battle.player || p === battle.npc) {
      enqueue(battle, `[증강 화강암 방패] ${p.names("는")} 화강암 방패를 회복했다!`, "granite_shield_recover", { triggerPokemon: p });
    }
  } else {
    p.agument.graniteShieldCharge = nextCharge;
  }
}

function applyRestAndStrike(battle, user) {
  const p = battle[user];
  p.tempStatus.restAndStrikeReady = null;

  const switchedIn = user === "player" ? Boolean(battle.turn?.playerSwitched || battle.player?.turn?.choice === "playerBench1" || battle.player?.turn?.choice === "playerBench2" || battle.turn?.switchBySkill) : Boolean(battle.turn?.npcSwitched || battle.npc?.turn?.choice === "npcBench1" || battle.npc?.turn?.choice === "npcBench2");
  if (switchedIn) return;

  const skillType = p.turn.useSkill?.stype;
  if (p.charge || (skillType !== "atk" && skillType !== "catk")) {
    p.tempStatus.restAndStrikeReady = true;
  }
}

function seed(battle, enqueue, getter, user) {
  const skillUser = battle[user]; // 씨뿌리기 쓴 놈
  const skillGetter = battle[getter]; // 씨뿌리기 맞은놈
  if (skillGetter.faint) return;

  // 씨뿌리기
  if (skillGetter.tempStatus.seed) {
    if (skillUser.tempStatus?.healBlock) {
      skillGetter.getDamage(battle, enqueue, Math.floor(skillGetter.maxHp / 8), `씨뿌리기가 ${skillGetter.name}의 체력을 빼앗는다!`);
    } else {
      const dmg = skillGetter.getDamage(battle, enqueue, Math.floor(skillGetter.maxHp / 8));
      skillUser.recover(battle, Math.floor(dmg), enqueue, `씨뿌리기가 ${skillGetter.name}의 체력을 빼앗는다!`);
    }
  }
}

function switchLock(battle, enqueue, getter) {
  const skillGetter = battle[getter]; // 마그마스톰 맞은놈
  if (skillGetter.faint) return;

  // 묶기 (ex: 마그마스톰)
  if (skillGetter.tempStatus.switchLock) {
    const skillName = skillGetter.tempStatus.switchLock;
    skillGetter.tempStatus.switchLockTurnRemain--;
    if (skillGetter.tempStatus.switchLockTurnRemain === 0) {
      skillGetter.tempStatus.switchLock = null;
      skillGetter.tempStatus.switchLockTurnRemain = null;
      enqueue(battle, `${skillGetter.names("는")} ${skillName}에서 벗어났다!`, "end_trap_free");
    } else {
      skillGetter.getDamage(battle, enqueue, Math.floor(skillGetter.maxHp / 8), `${skillGetter.names("는")} ${skillName}의 데미지를 입고 있다!`);
    }
  }
}

function dragonStrike(battle, enqueue, getter) {
  const sideField = battle.field?.[getter];
  if (!sideField || !(sideField.dragonStrikeTurns > 0)) return;

  const skillGetter = battle[getter];
  if (skillGetter && !skillGetter.faint && skillGetter.hp > 0) {
    skillGetter.getDamage(battle, enqueue, 66, `${skillGetter.names("는")} 용의일격의 데미지를 입었다!`);
  }
  sideField.dragonStrikeTurns -= 1;
  if (sideField.dragonStrikeTurns <= 0) {
    sideField.dragonStrikeTurns = null;
    const sideLabel = getter === "npc" ? "상대" : "아군";
    enqueue(battle, `${sideLabel} 필드의 용의 영혼이 사라졌다!`, "end_dragon_strike_free");
  }
}

function taunt(battle, enqueue, getter) {
  const skillGetter = battle[getter]; // 도발 맞은놈
  if (skillGetter.faint) return;
  // 도발 해제는 턴이 종료될때 실행된다 (연속 도발을 막기 위해서일듯 함)

  if (skillGetter.tempStatus.taunt > 0) {
    skillGetter.tempStatus.taunt--;
  }

  if (skillGetter.tempStatus.taunt === 0) {
    let wakeUpText = skillGetter.names("는") + " 도발의 효과가 풀렸다!";
    skillGetter.tempStatus.taunt = null;
    enqueue(battle, wakeUpText, "end_taunt_free");
  }
}

function noSound(battle, enqueue, getter) {
  const skillGetter = battle[getter]; // 도발 맞은놈
  if (skillGetter.faint) return;
  // 도발 해제는 턴이 종료될때 실행된다 (연속 도발을 막기 위해서일듯 함)

  if (skillGetter.tempStatus.noSound > 0) {
    skillGetter.tempStatus.noSound--;
  }

  if (skillGetter.tempStatus.noSound === 0) {
    let wakeUpText = skillGetter.names("는") + " 다시 소리 기술을 사용할 수 있게 됐다!";
    skillGetter.tempStatus.noSound = null;
    enqueue(battle, wakeUpText, "end_nosound_free");
  }
}

function healBlock(battle, enqueue, getter) {
  const skillGetter = battle[getter];
  if (skillGetter.faint) return;
  if (skillGetter.tempStatus.healBlock === null) return;

  if (skillGetter.tempStatus.healBlock > 0) {
    skillGetter.tempStatus.healBlock--;
  }

  if (skillGetter.tempStatus.healBlock === 0) {
    skillGetter.tempStatus.healBlock = null;
    enqueue(battle, skillGetter.name + "의 회복 봉인이 풀렸다!", "end_heal_block_free");
    skillGetter.tryJamung?.(battle, enqueue);
    // 회복봉인 풀리자마자 자뭉 먹는거 맞음
  }
}

function disable(battle, enqueue, getter) {
  const skillGetter = battle[getter];
  if (skillGetter.faint) return;

  if (skillGetter.tempStatus.disableTurnRemain > 0) {
    skillGetter.tempStatus.disableTurnRemain--;
  }

  if (skillGetter.tempStatus.disableTurnRemain === 0) {
    const disabledSkill = skillGetter.tempStatus.disable;
    skillGetter.tempStatus.disable = null;
    skillGetter.tempStatus.disableTurnRemain = null;
    let wakeUpText = `${skillGetter.name}의 ${disabledSkill} 봉인이 풀렸다!`;
    enqueue(battle, wakeUpText, "end_disable_free");
  }
}

function magnetRiseTurnEnd(battle, enqueue, user) {
  const p = battle[user];
  if (!p || p.faint || !p.tempStatus?.magnetRise) return;

  p.tempStatus.magnetRise--;
  if (p.tempStatus.magnetRise <= 0) {
    p.tempStatus.magnetRise = null;
    enqueue(battle, `${p.names("의")} 전자부유가 풀렸다!`, "end_magnet_rise");
  }
}

function hapum(battle, enqueue, user) {
  const p = battle[user];
  if (p.faint) return;

  if (p.tempStatus.hapum === 0) {
    p.tempStatus.hapum = null;
    applyAilment("잠듦", battle, p.team, enqueue);
  }
  if (p.tempStatus.hapum === 1) {
    p.tempStatus.hapum = 0;
  }
}

function autoEnd(battle, enqueue, user) {
  const p = battle[user];
  if (p.faint) return;

  let autoConfuseText = p.names("는") + " 몹시 지쳐서 혼란에 빠졌다!";
  if (p.auto > 0) {
    p.auto--;
  }

  if (p.auto === 0) {
    p.auto = null;
    p.autoSN = null;
    applyAilment("혼란", battle, user, enqueue, autoConfuseText);
  }
}

function applyStatusDamage(battle, enqueue, user) {
  const p = battle[user];

  if (p.faint) return;
  const maxHp = p.maxHp;

  if (p.ailment.poison) {
    p.getDamage(battle, enqueue, Math.floor(maxHp / 8), `${p.names("는")} 독에 의한 데미지를 입었다!`);
  }
  if (p.ailment.mpoison) {
    p.getDamage(battle, enqueue, Math.floor((maxHp * p.ailment.mpoison) / 16), `${p.names("는")} 맹독에 의한 데미지를 입었다!`);
    p.ailment.mpoison++;
  }
  if (p.ailment.burn) {
    const opponentSide = user === "player" ? "npc" : "player";
    const opponent = battle[opponentSide];

    // [증강] 할머니의 고추기름
    const hasChiliOil = Boolean(opponent.hasAugment("grandmasChiliOil"));

    const burnStack = typeof p.ailment.burn === "number" ? Math.min(13, Math.max(1, p.ailment.burn)) : 1;
    const baseBurn = Math.max(1, Math.floor((maxHp * burnStack) / 16));
    const burnDamage = hasChiliOil ? baseBurn * 5 : baseBurn;
    const text = hasChiliOil ? `[증강 할머니의 고추기름] ${p.names("는")} 극심한 화상 데미지를 입었다!` : `${p.names("는")} 화상 데미지를 입었다!`;

    const actualBurnDmg = p.getDamage(battle, enqueue, burnDamage, text);
    if (actualBurnDmg > 0 && opponent && !opponent.faint && opponent.hp > 0 && opponent.hp < opponent.maxHp && opponent.hasAugment?.("praiseTheSun")) {
      opponent.recover(battle, actualBurnDmg, enqueue, `[버프 태양 만세] ${opponent.names("는")} 체력을 회복했다!`);
    }
  }
}

function flameOrb(battle, enqueue, user) {
  const p = battle[user];
  if (p.faint) return;

  if (p.item === "화염구슬") {
    applyAilment("화상", battle, p.team, enqueue, `[아이템 화염구슬] ${p.names("는")} 화염구슬로 화상을 입었다!`, p);
  }
}

function applyToxicZone(battle, enqueue, user) {
  const p = battle[user];
  if (!p || p.faint || p.hp <= 0) return;

  const zoneCount = Number(battle.field?.[user]?.toxicZone) || 0;
  if (zoneCount <= 0) return;

  if (p.ailment?.mpoison) {
    const damage = Math.max(1, Math.floor((p.maxHp * zoneCount) / 16));
    p.getDamage(battle, enqueue, damage, `[증강 만독신군] ${p.names("는")} 맹독지대에 의해 데미지를 입었다!`);
  } else {
    applyAilment("맹독", battle, user, enqueue, `[증강 만독신군] ${p.names("는")} 맹독에 걸렸다!`);
  }
}

function applyAmpItUp(battle, enqueue, user) {
  const side = user === "npc" ? "npc" : "player";
  const holder = battle?.[side];
  if (!holder || holder.faint || holder.hp <= 0 || !holder.hasAugment?.("ampItUp")) return;

  const team = [battle?.[side], battle?.[`${side}Bench1`], battle?.[`${side}Bench2`]].filter(Boolean);
  const hasRescueHood = Boolean(holder.hasAugment?.("rescueHood"));
  const healAmount = hasRescueHood ? 100 : 50;

  let healedAny = false;
  team.forEach((ally) => {
    if (!ally || ally.faint || ally.hp <= 0 || ally.hp >= ally.maxHp) return;
    const beforeHp = ally.hp;
    ally.recoverNoText(battle, healAmount, enqueue, { skipRescueHood: hasRescueHood });
    if (ally.hp > beforeHp) {
      healedAny = true;
    }
  });

  if (healedAny) {
    enqueue(battle, `[증강 오우, 제대로 놀아보자!] ${holder.names("는")} 아군을 회복시켰다!`, "aug_amp_it_up_heal", { triggerPokemon: holder });
  }
}

function applyEqualizer(battle, enqueue, user) {
  const field = battle.field?.[user];
  if (!field || !field.equalizer || field.equalizer <= 0) return;

  const p = battle[user];
  if (p && !p.faint && p.hp > 0) {
    p.getDamage(battle, enqueue, 100, `${p.names("는")} 불타는 궤적으로 인해 데미지를 입었다!`);
  }

  field.equalizer--;
  if (field.equalizer <= 0) {
    field.equalizer = null;
    const teamText = battle.common?.[user]?.teamKr || "";
    enqueue(battle, `${teamText} 필드의 불타는 궤적이 사라졌다!`, "field_equalizer_end");
  }
}
