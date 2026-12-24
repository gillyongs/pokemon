import { aiItemScore } from "../../entity/Item";
import { damageCalculate } from "../../calc/damageCalculate";
import { getAccuracy } from "../../calc/accuracyCalculate";
import { speedCheck, priCalculate } from "../../calc/speedCheck";
import { cloneWithMethods } from "../../util/cloneWithMethods";
import { statusAbleCheck } from "./easy";
import { skillFailCheck } from "../../service/skillCheck/skillFailCheck";
import { getEffectiveEffectProbability } from "../../util/randomCheck";

export function estimatePlayerThreat(bt) {
  const player = bt?.player;
  const npc = bt?.npc;
  if (!player || !npc || player.faint || npc.faint) {
    return {
      maxDmg: 0,
      canOhkoNpc: false,
      canTwoHitNpc: false,
      isPlayerFaster: false,
      isPlayerCharging: false,
      isPlayerRecharging: false,
      onlySkillName: null,
    };
  }
  if (player.recharge) {
    return {
      maxDmg: 0,
      canOhkoNpc: false,
      canTwoHitNpc: false,
      isPlayerFaster: false,
      isPlayerCharging: false,
      isPlayerRecharging: true,
      onlySkillName: null,
    };
  }

  const sim = cloneWithMethods(bt);
  sim.turn.atk = "player";
  sim.turn.def = "npc";
  if (sim.player?.isMegaEvolveAble?.(sim)) {
    sim.player.megaEvolve(sim, () => {});
  }

  const isPlayerFaster = speedCheck(sim) === "player";
  const onlySkillName = sim.player?.tempStatus?.onlySkill || null;
  const skillsObj = sim.player?.skill || {};
  let maxDmg = 0;

  const candidateEntries = sim.player?.charge && sim.player?.autoSN && skillsObj[sim.player.autoSN] ? [[Number(sim.player.autoSN), skillsObj[sim.player.autoSN]]] : [1, 2, 3, 4].map((sn) => [sn, skillsObj[sn]]).filter(([, sk]) => sk && (sk.stype === "atk" || sk.stype === "catk") && (!onlySkillName || sk.name === onlySkillName));

  for (const [sn, sk] of candidateEntries) {
    sim.turn.atkSN = sn;
    sim.player.turn.useSkill = sk;
    const dmg = damageCalculate(sim, null, { atkSN: sn, randNum: 92 }) || 0;
    if (dmg > maxDmg) maxDmg = dmg;
  }

  const npcHp = Math.max(1, npc.hp || 1);
  return {
    maxDmg,
    canOhkoNpc: maxDmg >= npcHp,
    canTwoHitNpc: maxDmg * 2 >= npcHp,
    isPlayerFaster,
    isPlayerCharging: Boolean(player.charge),
    isPlayerRecharging: false,
    onlySkillName,
  };
}

export const calculateSkillScore = (bt, sn, skObj, isAttack, options = {}) => {
  // 메가진화 가능한 포켓몬이면 메가진화 상태 기준으로 계산
  if (bt.npc.isMegaEvolveAble?.(bt)) {
    bt.npc.megaEvolve(bt, () => {});
  }
  const npc = bt.npc;
  const player = bt.player;
  const skill = bt.npc.skill[sn];
  const threatInfo = options.playerThreat || null;
  const history = bt.npcAiHistory || null;
  const isSameNpcActive = Boolean(history && history.lastActiveIndex === npc?.originalIndex);

  // 리턴값
  let score = 0; // 가중치
  let log; // 가중치 계산 로그 문자열
  log = score;

  // 실패할 기술 판정: 점수를 -999로 고정
  if (!skillFailCheck(bt, "npc", skill.name)) {
    skObj.log.score = "불발";
    return -999;
  }

  // 일단 안쓰게 해놓은거 (발버둥도 기본 가중치 -999)
  if (skill.name === "배북" || skill.name === "목숨걸기" || skill.name === "배턴터치") {
    skObj.log.score = "미정";
    return -999;
  }

  if (skill.name === "발버둥") {
    skObj.log.score = "발버둥";
    return -999;
  }

  // 무효 변화기 처리
  if (skill.name === "전기자석파" && (player.type1 === "땅" || player.type2 === "땅")) {
    skObj.log.score = "불발";
    return -999;
  }

  if (skill.stype === "natk" && npc.abil?.name === "짓궂은마음" && (player.type1 === "악" || player.type2 === "악")) {
    skObj.log.score = "불발";
    return -999;
  }

  if (skill.name === "폴터가이스트" && !player.item) {
    skObj.log.score = "도구없음";
    return -999;
  }

  // 공격기일 경우 (데미지 * 명중률) 값으로 가중치 정산을 시작한다
  // 변화기, 버프기는 0으로 시작
  if (isAttack) {
    if (skill?.feature?.futureSight) {
      if (bt.field?.player?.futureSight) {
        skObj.log.score = "이미 미래예지 존재";
        return -999;
      }
      const hasDarkOnPlayerTeam = [bt.player, bt.playerBench1, bt.playerBench2]
        .some((p) => p && !p.faint && p.hp > 0 && (p.type1 === "악" || p.type2 === "악"));
      if (hasDarkOnPlayerTeam) {
        skObj.log.score = "상대 팀 악타입 존재 (미래예지 무효)";
        return -999;
      }
    }

    let avrDmg = damageCalculate(bt, null, { atkSN: sn, randNum: 92 }); // 평균 데미지 계산
    if (avrDmg === 0) {
      // 무효 스킬, 옹골참에 일격기, 타오르는 불꽃
      // 애초에 공격 판정이 안들어가니 부가효과 계산을 하면 안됨
      skObj.log.score = "불발";
      return -999;
    }

    // 명중률
    let accurRaw = getAccuracy(bt, skill, npc);
    let accur = accurRaw === "-" ? 100 : Number(accurRaw) || 0;
    if (accur !== 100 && accurRaw !== "-") accur = Math.min(100, accur);

    const playerHp = bt.player.maxHp;
    score = Math.floor((avrDmg * accur) / playerHp); // 평균 데미지 * 명중률 / 상대방 체력
    log = score;
    skObj.log.atkScoreOrigin = `${avrDmg} * ${accur} / ${playerHp} = ${score}`;

    if (skill?.feature?.futureSight) {
      score *= 0.5;
      log += " * 0.5 (미래예지 지연)";
    }

    // 위력과 연관된 부가효과 (합적용이 아닌 곱적용이므로 여기서 따로 계산한다)
    if (skill.skillEffectList && typeof skill.skillEffectList[Symbol.iterator] === "function") {
      for (const skillEffect of skill.skillEffectList) {
        if (skillEffect.name === "급소") {
          // npc 가중치 계산시 damageCalculate에서 급소 난수를 배제하므로 급소 보정에 약간의 가중치를 줌
          // 확정급소는 damageCalculate 안에서 처리되므로 고려하지 않는다
          score *= 1.05;
          log += ` * 1.05 (급소보정)`;
        }

        if (skillEffect.name === "반동") {
          if (npc.abil?.name !== "돌머리") {
            score *= 0.9;
            log += ` * 0.9 (반동)`;
          }
        }

        if (skillEffect.name === "반동휴식") {
          score *= 0.3;
          log += ` * 0.3 (반동휴식)`;
        }

        if (skillEffect.name === "자폭" || skillEffect.name === "대폭발") {
          const factor = getLowHpFactor(npc.hp, npc.maxHp, 2.3);
          const mult = Number((0.15 + 0.95 * factor).toFixed(2));
          score *= mult;
          log += ` * ${mult} (${skillEffect.name})`;
        }

        if (skillEffect.name === "철제광선반동") {
          const factor = getLowHpFactor(npc.hp, npc.maxHp, 2.3);
          const mult = Number((0.7 + 0.35 * factor).toFixed(2));
          score *= mult;
          log += ` * ${mult} (철제광선반동)`;
        }

        if (skillEffect.name === "흡수") {
          const recoverValue = Math.min(playerHp, avrDmg) * skillEffect.ratio; // 평균 회복 수치
          score += recoverValue * 1; // 가중치 어느정도일지 조절 필요
          log += ` + ${recoverValue} (흡수)`;
        }
      }
    }
  }

  // 부가효과 가중치 계산
  if (skill.skillEffectList && typeof skill.skillEffectList[Symbol.iterator] === "function") {
    for (const skillEffect of skill.skillEffectList) {
      const effectProbability = getEffectiveEffectProbability(skillEffect.probability, npc);
      // 1) 랭크 변화 ============================================================================
      if (skillEffect?.name === "랭크변화") {
        if (skillEffect.stat === "all") {
          const hpRatio = npc.maxHp > 0 ? Math.max(0, Math.min(1, npc.hp / npc.maxHp)) : 1;
          const hpFactor = hpRatio < 0.25 ? 0 : hpRatio < 0.45 ? 0.3 : hpRatio < 0.7 ? 0.7 : 1;
          const consecRankUps = isSameNpcActive ? Number(history?.consecutiveRankUps || 0) : 0;
          const consecFactor = consecRankUps >= 2 ? 0.15 : consecRankUps === 1 ? 0.45 : 1;
          let plus = Math.round(1.5 * effectProbability * hpFactor * consecFactor);
          score += plus;
          log += ` + ${plus} (모든 능력치 증가)`;
        } else {
          let { rankScore, logText } = rankScoreCalculate(bt, sn, skillEffect, { threatInfo, history, isSameNpcActive });
          score += rankScore;
          log += logText;
        }
      }
      if (skillEffect?.name === "랭크다수변화") {
        for (const info of skillEffect.stats) {
          let se = structuredClone(skillEffect);
          se.stat = info.stat;
          se.value = info.value;
          let { rankScore, logText } = rankScoreCalculate(bt, sn, se, { threatInfo, history, isSameNpcActive });
          score += rankScore;
          log += logText;
        }
      }

      // 2) 상태이상 ===============================================================================
      if (["마비", "얼음", "트라이어택", "페이탈클로"].includes(skillEffect.name) && statusAbleCheck(skillEffect.name, player)) {
        let plus = (50 * effectProbability) / 100;
        score += plus;
        log += ` + ${plus} (${skillEffect.name})`;
      }

      //상대가 물리형일때 화상 보정
      if (skillEffect.name === "화상" && (player.role === "물리어태커" || player.role === "물리딜탱") && statusAbleCheck("화상", player)) {
        let plus = (50 * effectProbability) / 100;
        score += plus;
        log += ` + ${plus} (화상 물리 보정)`;
      }

      // 화상 독 추가 필요

      // 상대가 물리 어태커면 약간 추가 보정 필요
      if (skillEffect.name === "혼란" && player.tempStatus.confuse === null) {
        let plus = (20 * effectProbability) / 100;
        score += plus;
        log += ` + ${plus} (${skillEffect.name})`;
      }

      // 내가 상대보다 빠른지 체크 필요
      if (skillEffect.name === "풀죽음") {
        let plus = (50 * effectProbability) / 100;
        score += plus;
        log += ` + ${plus} (${skillEffect.name})`;
      }

      // 기타 ==================================================================================================================

      // 공격기 =======================================================================

      // 탁쳐서떨구기 상대 아이템 중요도 보정
      if (skillEffect.name === "탁떨" && player.item !== null) {
        const value = aiItemScore[player.item];
        if (value === 0) {
        } else if (!value) {
          console.error("탁떨 가중치 설정 안 됨 " + skillEffect.name);
        } else {
          score += value;
          log += ` + ${value} (${skillEffect.name})`;
        }
      }

      // 스킬 명중률에 비례하게 보정 필요
      if (skillEffect.name === "빗나감패널티") {
        score -= 10;
        log += ` - 10 (${skillEffect.name})`;
      }

      // 역린
      if (skillEffect.name === "자동") {
        score -= 20;
        log += ` - 20 (자동)`;
      }

      // 물거품아리아
      if (skillEffect.name === "화상치료" && player.ailment.burn !== null) {
        score -= 10;
        log += ` - 10 (${skillEffect.name})`;
      }

      if (skillEffect.name === "벽부수기" && (bt.field.player.reflect !== null || bt.field.player.lightScreen !== null || bt.field.player.auroraVeil !== null)) {
        score += 50;
        log += ` + 50 (${skillEffect.name})`;
      }

      if (skillEffect.name === "스핀") {
        const count = Object.values(bt.field.npc).reduce((acc, v) => {
          if (v === null) return acc; // null이면 무시
          if (typeof v === "number") return acc + v; // 숫자면 그대로 더함 (독압정 1 맹독압정 2)
          return acc + 1; // 그 외 (문자열, 객체 등) → 1 추가
        }, 0);

        //아군 필드에 깔린 장판 (스텔스록, 압정, 독압정, 가시)
        const value = count * 30;
        score += value;
        log += ` + ${value} (${skillEffect.name})`;
      }

      if (skillEffect.name === "능력치초기화") {
        const count = Object.values(bt.player.tempStatus.rank).reduce((acc, v) => {
          if (typeof v === "number") return acc + v;
          return acc;
        }, 0);
        if (count > 0) {
          const value = count * 20;
          score += value;
          log += ` + ${value} (${skillEffect.name})`;
        }
      }

      if (skillEffect.name === "구속" && player.tempStatus.switchLock === null) {
        score += 30;
        log += ` + 30 (구속)`;
      }

      if (skillEffect.name === "스텔스록") {
        if (bt.field.player.sRock === null) {
          let value = 25 * remainPokemonCount(bt, "player"); // 남은 상대방 포켓몬 수에 비례
          score += value;
          log += ` + ${value} (${skillEffect.name})`;
        }
      }
      if (skillEffect.name === "압정뿌리기") {
        if (bt.field.player.spikes === null || bt.field.player.spikes < 3) {
          let value = 8 * remainPokemonCount(bt, "player"); // 남은 상대방 포켓몬 수에 비례
          score += value;
          log += ` + ${value} (${skillEffect.name})`;
        }
      }
      if (skillEffect.name === "독압정") {
        if (bt.field.player.poisonSpikes === null) {
          let value = 20 * remainPokemonCount(bt, "player");
          score += value;
          log += ` + ${value} (${skillEffect.name})`;
        } else if (bt.field.player.poisonSpikes === 1) {
          let value = 15 * remainPokemonCount(bt, "player");
          score += value;
          log += ` + ${value} (맹독압정)`;
        }
      }
      if (skillEffect.name === "끈적끈적네트") {
        if (bt.field.player.stickyWeb === null) {
          let value = 20 * remainPokemonCount(bt, "player");
          score += value;
          log += ` + ${value} (${skillEffect.name})`;
        }
      }
      if (skillEffect.name === "리플렉터") {
        if (bt.field.npc.reflect === null) {
          let origin = player.role === "물리어태커" || player.role === "물리딜탱" ? 20 : 15; // 상대가 물리면 리플렉터를 먼저 치게
          let value = origin * (remainPokemonCount(bt, "npc") + 1);
          score += value;
          log += ` + ${value} (${skillEffect.name})`;
        }
      }
      if (skillEffect.name === "빛의장막") {
        if (bt.field.npc.lightScreen === null) {
          let origin = player.role === "특수어태커" || player.role === "특수딜탱" ? 20 : 15;
          let value = origin * (remainPokemonCount(bt, "npc") + 1);
          score += value;
          log += ` + ${value} (${skillEffect.name})`;
        }
      }
      if (skillEffect.name === "오로라베일") {
        if (bt.field.weather.isSnow && bt.field.npc.auroraVeil === null) {
          let value = 25 * (remainPokemonCount(bt, "npc") + 1); // 물리/특수 모두 반감하므로 리플렉터/빛의장막보다 가중치를 높게
          score += value;
          log += ` + ${value} (${skillEffect.name})`;
        } else {
          score -= 1000; // 설경이 아니면 실패하므로 사용하지 않는다
          log += ` - 1000 (${skillEffect.name} 실패)`;
        }
      }
      if (skillEffect.name === "힘흡수") {
        if (player.tempStatus.substitute === null) {
          const targetRank = player.tempStatus?.rank?.atk ?? 0;
          const targetAtk = (player.stat?.atk ?? 100) * (targetRank >= 0 ? 1 + targetRank * 0.5 : 1 / (1 - targetRank * 0.5));
          const needHeal = npc.maxHp - npc.hp;
          const recoverValue = Math.min(needHeal, targetAtk);
          let val = (recoverValue / npc.maxHp) * 60;
          if (player.role === "물리어태커" || player.role === "물리딜탱") val += 30;
          score += val;
          log += ` + ${Math.round(val)} (힘흡수)`;
        }
      }
      if (skillEffect.name === "씨뿌리기") {
        if (player.tempStatus.seed === null && player.type1 !== "풀" && player.type2 !== "풀") {
          score += 20;
          log += ` + 20 (${skillEffect.name})`;
        }
      }

      const playerRankCount = Object.values(bt.player.tempStatus.rank).reduce((acc, v) => {
        if (typeof v === "number") return acc + v;
        return acc;
      }, 0);
      const playerHasAnyAilment = Object.values(player.ailment || {}).some((v) => v !== null);
      if (skillEffect.name === "하품") {
        if (player.tempStatus.hapum === null && !playerHasAnyAilment) {
          let value = 0;
          if (playerRankCount > 0) {
            value = playerRankCount * 30;
            // 랭크업이 많이 되어있을수록 교체 압박이 심해지므로 가산점
            score += value;
            log += ` + ${value} (${skillEffect.name}-랭크)`;
          } else if (playerRankCount < 0) {
            value = playerRankCount * -20;
            score -= value;
            log += ` - ${value} (${skillEffect.name}-랭크)`;
          }
          if (bt.field.player.sRock) {
            score += 25;
            log += ` + 25 (${skillEffect.name}-스락)`;
          }
          if (bt.field.player.stickyWeb) {
            score += 20;
            log += ` + 20 (${skillEffect.name}-끈적끈적네트)`;
          }
        }
      }
      if (skillEffect.name === "강제교체") {
        if (remainPokemonCount(bt, "player") > 0) {
          // 남은 포켓몬이 없다면 실패하므로 제외
          let value = 0;
          if (playerRankCount > 0) {
            value = playerRankCount * 40;
            score += value;
            log += ` + ${value} (${skillEffect.name}-랭크)`;
          } else if (playerRankCount < 0) {
            value = playerRankCount * -20;
            score -= value;
            log += ` - ${value} (${skillEffect.name}-랭크)`;
          }
          if (bt.field.player.sRock) {
            score += 25;
            log += ` + 25 (${skillEffect.name}-스락)`;
          }
          if (bt.field.player.spikes) {
            score += 20;
            log += ` + 20 (${skillEffect.name}-압정)`;
          }
          if (bt.field.player.poisonSpikes) {
            score += 10;
            log += ` + 10 (${skillEffect.name}-독압정)`;
          }
          if (bt.field.player.stickyWeb) {
            score += 20;
            log += ` + 20 (${skillEffect.name}-끈적네트)`;
          }
        }
      }
      if (skillEffect.name === "초승달춤" || skillEffect.name === "치유소원") {
        const benchCount = remainPokemonCount(bt, "npc");
        if (benchCount === 0) {
          // 남은 벤치 포켓몬이 없으면 사용하지 않음
          skObj.log.score = "불발(벤치없음)";
          return -999;
        }
        const factor = getLowHpFactor(npc.hp, npc.maxHp, 2.3);
        let value = Math.round(230 * factor);
        score += value;
        log += ` + ${value} (${skillEffect.name})`;
      }
      if (skillEffect.name === "트릭") {
        let value = 0;
        if (npc.item?.startsWith("구애") && !player.item?.startsWith("구애")) {
          value = 50;
        }
        if (value > 0) {
          score += value;
          log += ` + ${value} (${skillEffect.name})`;
        }
      }
      if (skillEffect.name === "마비" && statusAbleCheck(skillEffect.name, player)) {
        let value = (50 * effectProbability) / 100;

        const hasPsychoCut = npc.hasSkill("병상첨병");
        if (hasPsychoCut) value *= 1.3;

        score += value;
        let text = ` + ${value} (${skillEffect.name})`;
        if (hasPsychoCut) text += "(병상첨병)";
        log += text;
      }

      if (skillEffect.name === "화상" && (player.role === "물리어태커" || player.role === "물리딜탱") && statusAbleCheck(skillEffect.name, player)) {
        let value = (50 * effectProbability) / 100;

        score += value;
        log += ` + ${value} (${skillEffect.name})`;
      }
    }
  }
  if (skill.feature) {
    const f = skill.feature;
    if (f.sound && player.tempStatus.substitute !== null && (skill.stype === "atk" || skill.stype === "catk")) {
      score += 50;
      log += ` + 50 (대타 관통 보정)`;
    }
    if (f.charge && npc.item !== "파워풀허브") {
      const isWeatherSkip = (f.charge.weatherSkip === "sunny" && bt.field.weather.isSunny) || (f.charge.weatherSkip === "rain" && bt.field.weather.isRainy);
      if (!isWeatherSkip) {
        score /= 3;
        log += ` /3 (충전)`;
      }
    }
  }

  // 플레이어 공개 행동 예측 보정 (충전 / 반동 / 일격 위기 선공기)
  if (threatInfo?.isPlayerCharging && skill.feature?.protect) {
    score += 90;
    log += ` + 90 (상대충전-방어예측)`;
  }
  if (threatInfo?.isPlayerRecharging) {
    if (skill.feature?.protect) {
      score -= 200;
      log += ` - 200 (상대반동-방어무의미)`;
    } else if (!isAttack && score > 0) {
      score = Math.round(score * 1.2);
      log += ` * 1.2 (상대반동-안전턴)`;
    }
  }
  if (threatInfo?.canOhkoNpc && threatInfo?.isPlayerFaster && !threatInfo?.isPlayerRecharging) {
    const skPri = priCalculate(bt, "npc", skill) || 0;
    if (isAttack && skPri > 0) {
      score += 50;
      log += ` + 50 (위기 선공기)`;
    } else if (!isAttack && !skill.feature?.protect && score > 0) {
      score = Math.round(score * 0.3);
      log += ` * 0.3 (OHKO 위기-비공격 억제)`;
    }
  }

  // 이전 턴 동일 행동 반복 감점 (구애 고정/1회성 필살기 제외)
  if (!options.skipRepeatPenalty && isSameNpcActive && history?.lastSkillName === skill.name && !npc.tempStatus?.onlySkill && !skill.feature?.once && score > 0) {
    const repeatFactor = isAttack ? 0.85 : 0.35;
    score = Math.round(score * repeatFactor);
    log += ` * ${repeatFactor} (연속사용감점)`;
  }

  log += ` = ${score}`;
  skObj.log.score = log;
  return score;
};

// 기술의 우선도 -> 명중률 -> 데미지를 고려하여 최적의 기술 리턴

function remainPokemonCount(battle, user) {
  // 남은 포켓몬 수 계산
  // 남은 포켓몬 수가 많을수록 스텔스록, 독압정, 리플렉터 등의 가중치가 증가한다
  // 상대의 남은 포켓몬이 하나일때 날려버리기(강제교체)를 쓰지 않는다 (실패하니까)
  let result = 0;
  let index1 = user + "Bench1";
  let index2 = user + "Bench2";
  if (!battle[index1].faint) result += 1;
  if (!battle[index2].faint) result += 1;
  return result;
}

const rankScoreCalculate = (bt, sn, skillEffect, ctx = {}) => {
  const npc = bt.npc;
  const player = bt.player;
  const skill = bt.npc.skill[sn];
  const npcRole = npc.role || "";
  const playerRole = player.role || "";
  const effectProbability = getEffectiveEffectProbability(skillEffect.probability, npc);
  const { threatInfo = null, history = null, isSameNpcActive = false } = ctx;

  let rankUpValue = skillEffect.value;
  if ((npc.abil?.name === "심술꾸러기" && skillEffect.target === "atk") || (player.abil?.name === "심술꾸러기" && skillEffect.target === "def")) {
    // 특성 심술꾸러기는 랭크업이 반대로 적용
    rankUpValue = -skillEffect.value;
  }

  let value = 0; // 상황별 랭크업 가중치

  let rankScore = 0;
  let logText = "";

  // 1. 자기자신에게 이로운 효과
  if (skillEffect.target === "atk" && typeof rankUpValue === "number" && rankUpValue > 0) {
    const curRank = npc.tempStatus.rank[skillEffect.stat] ?? 0;
    // 이미 랭크업이 되어있으면 제외 (랭크업만 하다 죽는거 방지)
    if (curRank < 2) {
      if (skillEffect.stat === "speed") {
        value = npcRole.includes("어태커") ? 50 : 30;
      } else if (skillEffect.stat === "atk") {
        value = npcRole === "물리어태커" ? 30 : 3;
      } else if (skillEffect.stat === "catk") {
        value = npcRole === "특수어태커" ? 30 : 3;
      } else if (skillEffect.stat === "def") {
        value = playerRole === "물리어태커" ? (npcRole.includes("막이") ? 50 : 30) : 8;
      } else if (skillEffect.stat === "cdef") {
        value = playerRole === "특수어태커" ? (npcRole.includes("막이") ? 50 : 30) : 8;
      }

      // 바디프레스 스킬이 있으면 방어력 증가에 추가 보정
      const isBodyPress = npc.hasSkill("바디프레스");
      if (skillEffect.stat === "def" && isBodyPress) {
        value += 15;
      }
    }

    const rankScale = curRank <= 0 ? 1 : 0.45;
    const hpRatio = npc.maxHp > 0 ? Math.max(0, Math.min(1, npc.hp / npc.maxHp)) : 1;
    const hpFactor = hpRatio < 0.25 ? 0 : hpRatio < 0.45 ? 0.3 : hpRatio < 0.7 ? 0.7 : 1;
    let threatFactor = 1;
    if (threatInfo?.isPlayerRecharging) threatFactor = 1.25;
    else if (threatInfo?.canOhkoNpc) threatFactor = 0.1;
    else if (threatInfo?.canTwoHitNpc && threatInfo?.isPlayerFaster) threatFactor = 0.4;
    const consecRankUps = isSameNpcActive ? Number(history?.consecutiveRankUps || 0) : 0;
    const consecFactor = consecRankUps >= 2 ? 0.15 : consecRankUps === 1 ? 0.45 : 1;

    let plus = (value * rankUpValue * effectProbability) / 100; // 랭크업 확률과 수치 적용
    plus = Math.round(plus * rankScale * hpFactor * threatFactor * consecFactor);
    if (player.abil?.name === "천진") plus = Math.floor(plus * 0.1);
    rankScore = plus;
    logText = ` + ${plus}(자벞 ${skillEffect.stat}(${value})*${rankUpValue})`;
  }

  // 2. 자기자신에게 해로운 효과 (ex: 용성군 디메리트)
  else if (skillEffect.target === "atk" && typeof rankUpValue === "number" && rankUpValue < 0) {
    if (skillEffect.stat === "speed") {
      value = npcRole.includes("어태커") ? 40 : 5;
    } else if (skillEffect.stat === "atk") {
      value = npcRole === "물리어태커" ? 20 : 1;
    } else if (skillEffect.stat === "catk") {
      value = npcRole === "특수어태커" ? 20 : 1;
    } else if (skillEffect.stat === "def") {
      value = playerRole === "물리어태커" ? 10 : 5;
    } else if (skillEffect.stat === "cdef") {
      value = playerRole === "특수어태커" ? 10 : 5;
    }

    let minus = (value * rankUpValue * effectProbability) / 100;
    if (player.abil?.name === "천진") minus = Math.floor(minus * 0.1); // ex) 천진 상대로 용성군 난사
    rankScore = minus;
    logText = ` - ${-minus}(디메리트 ${skillEffect.stat}(${value})*${rankUpValue})`;
  }

  // 3. 상대방에게 해로운 효과
  else if (skillEffect.target === "def" && typeof rankUpValue === "number" && rankUpValue < 0) {
    if (skillEffect.stat === "speed") {
      value = playerRole.includes("어태커") ? 50 : 25;
    } else if (skillEffect.stat === "atk") {
      value = playerRole === "물리어태커" ? 35 : 2;
    } else if (skillEffect.stat === "catk") {
      value = playerRole === "특수어태커" ? 35 : 2;
    } else if (skillEffect.stat === "def") {
      value = npcRole === "물리어태커" ? 15 : 5;
    } else if (skillEffect.stat === "cdef") {
      value = npcRole === "특수어태커" ? 15 : 5;
    }

    let plus = (-1 * value * rankUpValue * effectProbability) / 100;
    rankScore = plus;
    logText = ` + ${plus}(상대디버프 ${skillEffect.stat}(${value})*${rankUpValue})`;
  }

  // 4. 상대에게 이로운 효과를 주는 경우
  // ex) 뽐내기, 심술꾸러기 상대로 막말내뱉기
  else if (skillEffect.target === "def" && typeof rankUpValue === "number" && rankUpValue > 0) {
    if (skillEffect.stat === "speed") {
      value = playerRole.includes("어태커") ? 50 : 25;
    } else if (skillEffect.stat === "atk") {
      value = playerRole === "물리어태커" ? 35 : 10;
    } else if (skillEffect.stat === "catk") {
      value = playerRole === "특수어태커" ? 35 : 10;
    } else if (skillEffect.stat === "def") {
      value = npcRole === "물리어태커" ? 20 : 10;
    } else if (skillEffect.stat === "cdef") {
      value = npcRole === "특수어태커" ? 20 : 10;
    }

    let minus = (-1 * value * rankUpValue * effectProbability) / 100;
    rankScore = minus;
    logText = ` - ${-minus}(상대 버프 ${skillEffect.stat}(${value})*${rankUpValue})`;
  }
  return { rankScore, logText };
};

function getLowHpFactor(hp, maxHp, exponent = 2.3) {
  /**
   * 체력 비율에 따른 희생/퇴장기 가중치 비율 계산 (0 ~ 1)
   * 체력이 100%일 때는 0에 가깝고, 체력이 0%에 가까워질수록 1에 수렴
   * @param {number} exponent 곡선 완만도 (기본 2.3)
   * @returns {number} 0 ~ 1 사이의 가중치 팩터
   */
  if (!maxHp || maxHp <= 0) return 0;
  const ratio = Math.max(0, Math.min(1, hp / maxHp));
  return Math.pow(1 - ratio, exponent);
}
