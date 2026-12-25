import { getMultiplier } from "./rankStat";
import { getAugmentedStat, getHighestStatInfo } from "./getStat";
import { skillTypeCalculate } from "./skillTypeCalculate";
import { hasSomehowWorkOut } from "../util/randomCheck";
import { consoleLog } from "../util/consoleLog";
import { getTypeSlayerSpeedResult } from "../entity/Augment/special/typeSlayer";

// 스피드 실 수치 계산 함수
export const speedCalculate = (pokemon, baseSpeed = null, battle = null, abil = pokemon?.abil?.name || pokemon?.abil, rankOverride = null, options = null) => {
  let speedStatKey = "speed";
  let speed;
  let rankNum = pokemon?.tempStatus?.rank?.speed ?? 0;

  if (baseSpeed !== null && baseSpeed !== undefined) {
    speed = baseSpeed;
    if (rankOverride !== null && rankOverride !== undefined) {
      rankNum = rankOverride;
    }
  } else if (pokemon?.hasAugment?.("hhgghgg")) {
    const highest = getHighestStatInfo(pokemon, battle);
    if (highest) {
      speedStatKey = highest.statKey;
      speed = highest.augmented;
      rankNum = highest.rank;
    } else {
      speed = getAugmentedStat(pokemon, "speed", battle);
    }
  } else {
    speed = getAugmentedStat(pokemon, "speed", battle);
  }

  pokemon.log = pokemon.log || {};
  pokemon.log.speedCalc = speedStatKey !== "speed" ? `${speed}(${speedStatKey})` : speed;
  if (pokemon?.hasAugment?.("fluidity")) {
    speed *= 2;
    pokemon.log.speedCalc += " * 2 (유체화)";
  }
  const rankMult = getMultiplier(rankNum);
  speed *= rankMult; // 랭크업
  if (rankNum !== 0) {
    pokemon.log.speedCalc += " * " + rankMult + " (랭크)";
  }
  if (pokemon.ailment.mabi) {
    // 마비에 걸릴시 스피드 절반 감소
    speed *= 0.5;
    pokemon.log.speedCalc += " * 0.5 (마비)";
  }
  if (pokemon.item === "구애스카프" && !(pokemon.tempStatus?.dynamax > 0)) {
    speed *= 1.5;
    pokemon.log.speedCalc += " * 1.5 (구애스카프)";
  }
  if (pokemon.tempStatus.protosynthesis === "speed") {
    speed *= 1.5;
    pokemon.log.speedCalc += " * 1.5 (고대활성)";
  }
  if (pokemon.tempStatus.quarkDrive === "speed") {
    speed *= 1.5;
    pokemon.log.speedCalc += " * 1.5 (쿼크차지)";
  }
  // 곡예: 도구가 없어지고 곡예 상태일 때 스피드 2배 (교체 시 초기화)
  if (abil === "곡예" && pokemon?.tempStatus?.unburden) {
    speed *= 2;
    pokemon.log.speedCalc += " * 2 (곡예)";
  }
  // 순풍: 아군 필드에 순풍이 활성화되어 있는 경우 스피드 2배
  if (battle?.field?.[pokemon.team]?.tailwind) {
    speed *= 2;
    pokemon.log.speedCalc += " * 2 (순풍)";
  }
  // 쓱쓱: 비가 내릴 때 스피드 2배
  if (abil === "쓱쓱" && battle.isRainy) {
    speed *= 2;
    pokemon.log.speedCalc += " * 2 (쓱쓱)";
  }
  // 엽록소: 쾌청일 때 스피드 2배
  if (abil === "엽록소" && battle.isSunny) {
    speed *= 2;
    pokemon.log.speedCalc += " * 2 (엽록소)";
  }
  // 눈치우기: 설경일 때 스피드 2배
  if (abil === "눈치우기" && battle.isSnow) {
    speed *= 2;
    pokemon.log.speedCalc += " * 2 (눈치우기)";
  }
  if (abil === "패스트스타트" && (pokemon.tempStatus?.turnsOnField ?? 0) >= 5) {
    speed *= 2;
    pokemon.log.speedCalc += " * 2 (패스트스타트)";
  }
  if (abil === "슬로스타트" && (pokemon.tempStatus?.turnsOnField ?? 0) < 5) {
    speed *= 0.5;
    pokemon.log.speedCalc += " * 0.5 (슬로스타트)";
  }
  if (battle) {
    const opponent = pokemon.team === "player" ? battle.npc : pokemon.team === "npc" ? battle.player : battle.player === pokemon ? battle.npc : battle.player;
    const typeSlayerSpeed = getTypeSlayerSpeedResult(pokemon, opponent);
    if (typeSlayerSpeed.mult > 1) {
      speed *= typeSlayerSpeed.mult;
      pokemon.log.speedCalc += ` * ${typeSlayerSpeed.mult} (${typeSlayerSpeed.labels.join(", ")})`;
    }
    if (opponent && pokemon?.hasAugment?.("godok") && (opponent.ailment?.poison || opponent.ailment?.mpoison)) {
      speed *= 1.5;
      pokemon.log.speedCalc += " * 1.5 (고독)";
    }
  }
  if (pokemon?.hasAugment?.("lifePartner")) {
    speed *= 1.1;
    pokemon.log.speedCalc += " * 1.1 (인생의 동반자)";
  }
  if (battle && pokemon?.hasAugment?.("lastWarrior")) {
    const side = pokemon?.team === "npc" ? "npc" : "player";
    if (battle.isLastPokemon?.(side)) {
      speed *= 2.5;
      pokemon.log.speedCalc += " * 2.5 (최후의 전사)";
    }
  }
  if (battle && pokemon?.hasAugment?.("believeInMyself")) {
    const side = pokemon?.team === "npc" ? "npc" : "player";
    if (battle.hasFewerPokemonThanOpponent?.(side)) {
      speed *= 2.5;
      pokemon.log.speedCalc += " * 2.5 (나를 믿는 내가 최강이다!)";
    }
  }
  if (battle && pokemon?.hasAugment?.("palermoDuel") && battle.isOneOnOne?.()) {
    speed *= 3;
    pokemon.log.speedCalc += " * 3 (팔레르모)";
  }
  if (battle && pokemon?.hasAugment?.("strongerAlone")) {
    const side = pokemon?.team === "npc" ? "npc" : "player";
    const mult = battle.isLastPokemon?.(side) ? 2 : 0.9;
    speed *= mult;
    pokemon.log.speedCalc += ` * ${mult} (혼자인 편이 더 강하다고?)`;
  }
  if (!options?.ignoreSeismicShard) {
    const seismicGained = Number(pokemon?.tempStatus?.seismicShardGained || 0);
    if (seismicGained > 0) {
      speed += seismicGained;
      pokemon.log.speedCalc += ` + ${seismicGained} (지진의파편 강탈)`;
    }
    const seismicLost = Number(pokemon?.tempStatus?.seismicShardLost || 0);
    if (seismicLost > 0) {
      speed = Math.max(1, speed - seismicLost);
      pokemon.log.speedCalc += ` - ${seismicLost} (지진의파편 둔화)`;
    }
  }
  pokemon.log.speedCalc += " = " + speed;
  return speed;
};

export const speedCheck = (battle, options = {}) => {
  // 스피드가 더 빠른쪽 리턴
  // battleScreen(맞특성)
  // battleStart(맞교체)
  // turnEnd(필드효과, 상태이상 etc)
  const playerSpeed = speedCalculate(battle.player, null, battle);
  const npcSpeed = speedCalculate(battle.npc, null, battle);
  battle.player.log.speedVS = "Player: " + playerSpeed + " vs NPC: " + npcSpeed;

  // 스피드 스탯은 오직 speedCheck에서만 사용한다
  // 원본 스탯에 랭크업과 아이템을 적용한다
  if (playerSpeed === npcSpeed) {
    battle.player.log.speedVS += " (동점)";
    const playerLucky = hasSomehowWorkOut(battle.player);
    const npcLucky = hasSomehowWorkOut(battle.npc);
    if (playerLucky && !npcLucky) return "player";
    if (npcLucky && !playerLucky) return "npc";
    return Math.random() < 0.5 ? "player" : "npc";
  }

  let faster = playerSpeed > npcSpeed ? "player" : "npc";
  if (battle.field.room.isTrickRoom) {
    battle.player.log.speedVS += " (트릭룸)";
    faster = faster === "player" ? "npc" : "player";
  }
  battle.player.log.speedVS += " => " + faster;
  if (options?.logSpeed) {
    consoleLog(`[스피드 비교] ${battle.player.log.speedVS}`);
  }
  return faster;
};

export const skillSpeedCheck = (battle, options = {}) => {
  // 스킬의 우선도까지 고려하여 빠른쪽 리턴
  // battleStart.js에서 사용
  const playerPri = priCalculate(battle, "player", battle.player.turn.useSkill);
  const npcPri = priCalculate(battle, "npc", battle.npc.turn.useSkill);
  if (playerPri === "change") {
    console.error("플레이어 우선도 확인 필요");
  }
  if (npcPri === "change") {
    console.error("NPC 우선도 확인 필요");
  }

  if (playerPri > npcPri) {
    if (options?.logSpeed) {
      consoleLog(`[우선도 비교] Player: ${playerPri} vs NPC: ${npcPri} => player`);
    }
    return "player";
  } else if (npcPri > playerPri) {
    if (options?.logSpeed) {
      consoleLog(`[우선도 비교] Player: ${playerPri} vs NPC: ${npcPri} => npc`);
    }
    return "npc";
  } else {
    return speedCheck(battle, options);
  }
};

// 상황에 따라 우선도가 변하는 스킬
export const priCalculate = (battle, pokemon, skill) => {
  if (!skill) return 0;
  let prior = typeof skill.prior === "number" ? skill.prior : 0;

  if (skill.name === "그래스슬라이더" && battle?.field?.terrain?.isGrassField) {
    prior += 1;
  }

  const pokeObj = typeof pokemon === "string" ? battle?.[pokemon] : pokemon;
  const skillType = skillTypeCalculate(battle, skill, pokeObj);

  // 파이어 펀치 그는 신이야: 불꽃 타입 기술의 우선도 +1
  if (pokeObj?.hasAugment?.("firePunchIsGod") && skillType === "불꽃") {
    prior += 1;
  }

  // 과거의 영광: 파괴광선의 우선도 +1
  if (skill.name === "파괴광선" && pokeObj?.hasAugment?.("lostTechnologyHyperBeam")) {
    prior += 1;
  }

  // 천마 군림보: 악 타입 기술의 우선도 +1
  if (pokeObj?.hasAugment?.("cheonmaGunrimbo") && skillType === "악") {
    prior += 1;
  }

  // 재미있게 가는 정의: 바위 타입 기술의 우선도 +1
  if (pokeObj?.hasAugment?.("funJustice") && skillType === "바위") {
    prior += 1;
  }

  // 한 방에 주님 곁으로: 첫 번째 공격 기술의 우선도 +3
  const isAttackMove = skill?.stype === "atk" || skill?.stype === "catk";
  const isFirstAttackReady = Boolean(pokeObj?.turn?.isFirstAttackSkill || !pokeObj?.usedFirstAttackSkill);
  if (pokeObj?.hasAugment?.("oneShotToHeaven") && isAttackMove && isFirstAttackReady) {
    prior += 3;
  }

  // 벽력일섬「신속」: 전기 타입 베기 기술의 우선도 +1
  if (skill.feature?.slice && pokeObj?.hasAugment?.("thunderclapAndFlashGodspeed") && skillType === "전기") {
    prior += 1;
  }

  // 민첩한 몸놀림: 증강 보유 중이고 강화 대상으로 선택된 슬롯과 일치할 때 우선도 +1
  if (pokeObj?.isEnhancedSkill?.("nimbleMoves", "nimbleSlot", skill, "nimbleSkillName")) {
    prior += 1;
  }

  // 암흑물질: 극악무도 중첩이 10 이상이면 우선도 +1
  if (skill?.name === "암흑물질" && Number(pokeObj?.phenomenalEvilStack ?? 0) >= 10) {
    prior += 1;
  }

  // 연속스카프: 강화된 슬롯 사용 횟수당 우선도 +0.1
  if (pokeObj?.isEnhancedSkill?.("rapidFireScarf", "rapidFireScarfSlot", skill, "rapidFireScarfSkillName")) {
    const scarfAug = pokeObj.augments?.find((a) => a && a.id === "rapidFireScarf");
    const stack = Number(pokeObj.rapidFireScarfStack ?? scarfAug?.rapidFireScarfStack ?? 0);
    if (stack > 0) {
      prior = Number((prior + stack * 0.1).toFixed(2));
    }
  }

  // 제로섬게임: 강화된 슬롯 2개 우선도 +1, 다른 슬롯 2개 우선도 -1
  if (pokeObj?.isEnhancedSkill?.("zeroSumGame", "zeroSumBuffSlots", skill)) {
    prior += 1;
  } else if (pokeObj?.isEnhancedSkill?.("zeroSumGame", "zeroSumNerfSlots", skill)) {
    prior -= 1;
  }

  // 산데비스탄: 이번 라운드 동안 모든 기술의 우선도 +1
  if (pokeObj?.hasAugment?.("sandevistan")) {
    prior += 1;
  }

  // 신의 안배? 뭐, 그런 거야.: 모든 기술의 우선도 +1
  if (pokeObj?.hasAugment?.("godsProvidence")) {
    prior += 1;
  }
  const pokeMaxHp = pokeObj.maxHp;
  const isFullHp = Boolean(pokeObj && pokeMaxHp > 0 && pokeObj.hp >= pokeMaxHp);
  const hasHarmfulBird = Boolean(pokeObj?.hasAugment?.("harmfulBird"));
  if (pokeObj?.abil?.name === "질풍날개" && skillType === "비행" && (isFullHp || hasHarmfulBird)) {
    prior += 1;
  }

  // 짓궂은마음: 변화 기술 우선도 +1
  if (pokeObj?.abil?.name === "짓궂은마음" && (skill.stype === "natk" || skill.stype === "buf")) {
    prior += 1;
  }
  return prior;
};
