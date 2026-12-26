import { josa } from "josa";
import { applyOnHitEvents } from "../onHit.js";
import { isAttackSkill } from "../../entity/Skill/Skill.js";
import { damageCalculate } from "../../calc/damageCalculate.js";
import { getTypeText, typeCheckOnBattle } from "../../calc/typeEffectCalculate.js";
import { checkEndure } from "./endure.js";
import { handleOnKnockout } from "./onKnockout.js";
export { confuseDamage } from "./confuseDamage.js";

// ====================== 공격 데미지 ======================

// 공격으로 데미지를 줄때
// skillUse에서 호출
export function attackDamage(battle, enqueue, num, isFinalSerialHit = false, override = null) {
  const skillDamage = damageCalculate(battle, num, null, override);

  const atkPokemon = override?.atkPokemon || battle[battle.turn.atk];
  const defPokemon = override?.defPokemon || battle[battle.turn.def];
  const useSkill = override?.skill || atkPokemon.turn.useSkill;

  // 상성 텍스트 계산
  const typeDamage = typeCheckOnBattle(battle, useSkill, atkPokemon, defPokemon);
  const typeText = getTypeText(typeDamage);

  if (useSkill) {
    atkPokemon.tempStatus.recentSkillUse = useSkill;
    defPokemon.tempStatus.recentSkillGet = useSkill;
  }

  let commonText = num ? `(${num}타) ` : null;

  const isDeltaStreamWeaken = Boolean(battle?.isDeltaStream && (defPokemon.type1 === "비행" || defPokemon.type2 === "비행") && ["전기", "얼음", "바위"].includes(useSkill?.type));

  // 연속기 종료(마지막 타격 또는 기절) 시 1회만 출력하는 난기류/상성 텍스트
  const enqueueSerialFinalEffectiveness = (isSubstitute = false) => {
    if (!num || !isAttackSkill(useSkill)) return;
    if (isDeltaStreamWeaken) {
      enqueue(battle, "수수께끼의 난기류가 공격을 약하게 만들었다!", "dmg_delta_weaken");
    }
    if (typeText) {
      enqueue(battle, typeText, isSubstitute ? "dmg_sub_type" : "dmg_type_text");
    }
  };

  // 상성 텍스트(ex: 효과가 굉장했다!), 급소, 난기류 텍스트 출력 (대타출동 / 본체 공통)
  // 일격기나 고정데미지 스킬(!isAttackSkill)은 상성, 급소 텍스트가 뜨지 않는다
  const enqueueSkillEffectiveness = (isSubstitute = false) => {
    if (!isAttackSkill(useSkill)) return false;

    let hasOutput = false;
    if (!num) {
      if (defPokemon.turn?.protect === true && (useSkill?.feature?.isMaxMove || useSkill?.feature?.isZMove)) {
        enqueue(battle, `${defPokemon.names("는")} 공격을 완전히 막아내지 못하고 데미지를 입었다!`, "dmg_maxmove_pierce_protect");
        hasOutput = true;
      }
      if (isDeltaStreamWeaken) {
        enqueue(battle, "수수께끼의 난기류가 공격을 약하게 만들었다!", "dmg_delta_weaken");
        hasOutput = true;
      }
      if (typeText) {
        enqueue(battle, typeText, isSubstitute ? "dmg_sub_type" : "dmg_type_text");
        hasOutput = true;
      }
    }
    if (atkPokemon.turn.critical) {
      enqueue(battle, (commonText || "") + "급소에 맞았다!", isSubstitute ? "dmg_sub_crit" : "dmg_crit");
      hasOutput = true;
    }
    if (atkPokemon.turn.allOutStrikeTriggered) {
      enqueue(battle, `[증강 혼신의 일격] ${atkPokemon.name}의 혼신의 일격!`, isSubstitute ? "dmg_sub_all_out_strike" : "dmg_all_out_strike");
      atkPokemon.turn.allOutStrikeTriggered = false;
      hasOutput = true;
    }
    return hasOutput;
  };

  let skDamage = Math.floor(skillDamage);

  //실제로 준 데미지
  //반동이나 흡수 계산에 사용
  let actualGiveDamage = skDamage;

  // 대타출동
  if (defPokemon.tempStatus.substitute) {
    if (useSkill?.feature?.sound || atkPokemon.abil?.name === "틈새포착") {
      // 소리 기술이나 틈새포착 특성은 대타를 뚫는다
    } else {
      defPokemon.turn.substitute = true;
      defPokemon.turn.lastHitSubstitute = true; // 대타출동을 깨뜨린 공격의 부가효과도 막기위해 별도로 명시

      enqueue(battle, (commonText || "") + josa(`${defPokemon.name}#{를} `) + "대신하여 대타가 공격을 받았다!", "dmg_sub_hit");

      enqueueSkillEffectiveness(true);
      if (defPokemon.tempStatus.substituteHp <= skDamage) {
        // 대타출동 인형 체력보다 데미지가 큰 경우
        actualGiveDamage = defPokemon.tempStatus.substituteHp;
        defPokemon.tempStatus.substitute = null;
        defPokemon.tempStatus.substituteHp = null;
        enqueue(battle, defPokemon.name + "의 대타는 사라져 버렸다...", "dmg_sub_break");
      } else {
        defPokemon.tempStatus.substituteHp -= skDamage;
      }
      if (isFinalSerialHit) {
        enqueueSerialFinalEffectiveness(true);
      }
      atkPokemon.turn.recentDamageGive = actualGiveDamage;
      atkPokemon.turn.turnDamageGive = Number(atkPokemon.turn.turnDamageGive || 0) + actualGiveDamage;
      // defPokemon.turn.recentDamageGet = actualGiveDamage;
      // 대타출동을 때렸을때 반동, 흡수 (recentDamageGive)는 정상 작동 (대타출동체력으로 계산)
      // 대타출동 상태로 카운터 사용시 실패
      applyOnHitEvents(battle, enqueue, true, false, override);
      // 대타출동 상태일땐 대부분의 피격 이벤트 (ex:울멧)가 발동하지 않음
      // 대타출동 상태일때에도 발생하는 이벤트 처리 (풍선)
      return;
    }
  }

  defPokemon.turn.lastHitSubstitute = false;

  // [증강 입자 방벽] 적으로부터 받는 공격 데미지 50% 감소 및 감소 수치만큼 공/특공 누적 증가
  let particleBarrierAbsorbed = 0;
  if (defPokemon.hasAugment?.("particleBarrier") && skDamage > 0) {
    particleBarrierAbsorbed = Math.floor(skDamage / 2);
    if (particleBarrierAbsorbed > 0) {
      skDamage -= particleBarrierAbsorbed;
      actualGiveDamage = skDamage;
      if (!defPokemon.agument) defPokemon.agument = {};
      defPokemon.agument.particleBarrierBonus = Number(defPokemon.agument.particleBarrierBonus || 0) + particleBarrierAbsorbed;
    }
  }

  // 특성 "탈" 처리
  let talTrigger = false;
  if (defPokemon.abil?.name === "탈" && !defPokemon.abil?.usedOnce) {
    if (!atkPokemon.abil?.feature?.tgg) {
      //틀깨기
      talTrigger = true;
      defPokemon.abil.usedOnce = true;
      if (defPokemon.originalAbil) defPokemon.originalAbil.usedOnce = true;
      if (defPokemon.hasAugment?.("devilOfGen7")) {
        skDamage = 0;
        actualGiveDamage = 0;
      } else {
        const talHp = Math.floor(defPokemon.maxHp / 8);
        if (skDamage > talHp) {
          skDamage = talHp;
          actualGiveDamage = talHp;
        }
      }
    }
  }
  let endureResult = null;

  // HP 차감 (일시적 추가 HP/보호막 우선 소모)
  const { absorbed: shieldAbsorbed, remaining: hpDamage } = defPokemon.absorbShieldDamage(skDamage, {
    source: "attack",
    stype: useSkill?.stype,
    skill: useSkill,
    atkPokemon,
    battle,
  });
  const prevHp = defPokemon.hp;
  const wasFullHp = prevHp >= defPokemon.maxHp;
  defPokemon.hp -= hpDamage;
  if (defPokemon.hp <= 0) {
    actualGiveDamage = prevHp + shieldAbsorbed;
    defPokemon.hp = 0;

    endureResult = checkEndure(defPokemon, prevHp, atkPokemon);
    if (endureResult && !endureResult.isTimeRewind) {
      // 버티기 체크
      // 기합의띠, 옹골참, [증강] 하지만 버텨냈다, 아무일도 없었다, 슬프게하지 않으려고 버텼다!, 에어맨이 쓰러지지않아
      actualGiveDamage = Math.max(0, prevHp - 1) + shieldAbsorbed;
    }
  }

  // 최근 기록
  atkPokemon.turn.recentDamageGive = actualGiveDamage; // 반동, 흡수
  atkPokemon.turn.turnDamageGive = Number(atkPokemon.turn.turnDamageGive || 0) + actualGiveDamage; // 턴 누적 피해 (연속기 합산)
  defPokemon.turn.recentDamageGet = actualGiveDamage; // 카운터
  if (hpDamage > 0 && defPokemon.hp < prevHp && defPokemon.turn) {
    defPokemon.turn.damagedThisTurn = true; // 워모그, 화강암 방패 (보호막으로 막지 못하고 실제 HP가 깎인 경우만)
  }
  defPokemon.tempStatus.hitCount = (defPokemon.tempStatus.hitCount || 0) + 1; // 분노의주먹
  if (actualGiveDamage > 0 && atkPokemon.team !== defPokemon.team) {
    if (!Array.isArray(defPokemon.damagedBy)) defPokemon.damagedBy = [];
    if (!defPokemon.damagedBy.includes(atkPokemon)) defPokemon.damagedBy.push(atkPokemon);
  }

  // [증강 방어구 부수기] 적을 공격하여 데미지를 줄 때마다 적의 방어와 특수방어 15% 감소 (최대 3스택)
  if (actualGiveDamage > 0 && atkPokemon.hasAugment?.("armorBreak")) {
    if (!defPokemon.tempStatus.armorBreak) {
      defPokemon.tempStatus.armorBreak = 1;
    } else {
      defPokemon.tempStatus.armorBreak = Math.min(3, defPokemon.tempStatus.armorBreak + 1);
    }
  }

  // [증강 최선의 방어는...] 상대에게 입힌 데미지만큼 보호막 획득
  if (actualGiveDamage > 0 && atkPokemon.hasAugment?.("bestDefense") && !atkPokemon.faint) {
    const shieldGain = atkPokemon.hasAugment?.("spiritVisage") ? Math.round(actualGiveDamage * 1.5) : actualGiveDamage;
    if (!atkPokemon.shields) atkPokemon.shields = [];
    const existingShield = atkPokemon.shields.find((s) => s && s.id === "bestDefense");
    if (existingShield) {
      existingShield.amount += shieldGain;
      existingShield.maxAmount = Math.max(existingShield.maxAmount || 0, existingShield.amount);
    } else {
      atkPokemon.shields.push({
        id: "bestDefense",
        name: "최선의 방어는...",
        amount: shieldGain,
        maxAmount: shieldGain,
        decayPerTurn: 0,
        damageScale: 1,
        accepts: "all",
        removeOnAttack: true,
      });
    }
  }

  // [증강 뇌진탕 펀치] 뇌진탕펀치로 적중 시 3턴간 뇌진탕 부여, 이미 뇌진탕 상태인 적은 공격을 받으면 3턴으로 갱신
  if (actualGiveDamage > 0 && !defPokemon.faint) {
    const isConcussionPunchHit = Boolean(useSkill?.name === "뇌진탕펀치");
    if (defPokemon.tempStatus.concussion > 0) {
      defPokemon.tempStatus.concussion = 3;
    } else if (isConcussionPunchHit) {
      defPokemon.tempStatus.concussion = 3;
      enqueue(battle, `[증강 뇌진탕 펀치] ${defPokemon.names("는")} 뇌진탕 상태가 되었다!`, "dmg_concussion_apply");
    }
  }

  // ================= 텍스트 처리 =================
  let defaultText = true;
  if (talTrigger) {
    enqueue(battle, "[특성 탈] " + (commonText || "") + "탈이 대타가 되었다!", "dmg_disguise", { triggerSide: battle.turn.def });
    defaultText = false;
  }

  if (enqueueSkillEffectiveness(false)) {
    defaultText = false;
  }

  if (endureResult) {
    if (endureResult.isTimeRewind) {
      if (defaultText) {
        enqueue(battle, (commonText || "") + defPokemon.name + "에게 데미지를 주었다!", "dmg_default");
        defaultText = false;
      }
      defPokemon.hp = endureResult.targetHp;
    }
    const tagMatch = commonText ? endureResult.endureText.match(/^(\[[^\]]+\]\s*)(.*)$/) : null;
    const formattedEndureText = tagMatch ? `${tagMatch[1]}${commonText}${tagMatch[2]}` : (commonText || "") + endureResult.endureText;
    enqueue(battle, formattedEndureText, endureResult.endureKey);
    defaultText = false;
  }

  // ================= 후처리 =================

  let executedByCollector = false;

  if (defPokemon.hp > 0) {
    // 쓰러지지 않은 경우
    if (defaultText) {
      // 출력 텍스트가 하나도 없을 때
      enqueue(battle, (commonText || "") + defPokemon.name + "에게 데미지를 주었다!", "dmg_default");
      defaultText = false;
    }
    if (isFinalSerialHit) {
      enqueueSerialFinalEffectiveness(false);
    }

    // [증강] 징수의 총: 상대 포켓몬의 체력이 5% 이하일 경우 처형
    if (atkPokemon.hasAugment?.("collector") && !atkPokemon.faint && defPokemon.hp <= defPokemon.maxHp * 0.05) {
      executedByCollector = true;
      defPokemon.hp = 0;
      enqueue(battle, `[증강 징수의 총] ${defPokemon.names("는")} 처형당했다!`, "dmg_collector");
    }

    if (defPokemon.hp > 0) {
      if (useSkill?.skillEffectList?.some((e) => e.name === "회복봉인") && defPokemon.tempStatus.healBlock === null) {
        // 회복봉인 텍스트는 skillEffet에서 뜨는데
        // 그 전에 공격받고 자뭉 먹는거 막는 용도
        defPokemon.tempStatus.healBlock = "ready";
      }
      const noBerrySkill = useSkill?.name === "탁쳐서떨구기";
      // 탁떨을 맞고 반피 이하가 되면 열매를 먹기 전에 떨군다
      if (!noBerrySkill) {
        defPokemon.tryJamung(battle, enqueue);
      }
    }
  }

  // [증강] 이빨요정: 한번의 공격으로 적의 HP를 70% 이상 깎으면 이빨 1개 획득
  if (atkPokemon.hasAugment?.("toothFairy") && !atkPokemon.faint && defPokemon.maxHp > 0 && prevHp - defPokemon.hp >= defPokemon.maxHp * 0.7) {
    const nextStack = Number(atkPokemon.toothFairyStack || 0) + 1;
    atkPokemon.toothFairyStack = nextStack;
    const toothAug = atkPokemon.augments?.find((a) => a && a.id === "toothFairy");
    if (toothAug) {
      toothAug.toothFairyStack = nextStack;
    }
    enqueue(battle, `[증강 이빨요정] ${atkPokemon.names("는")} 이빨을 1개 획득했다!`, "dmg_tooth_fairy", { triggerPokemon: atkPokemon });
  }

  if (defPokemon.hp <= 0) {
    if (useSkill?.feature?.oneShot && !executedByCollector) {
      //일격기 성공 텍스트
      enqueue(battle, "일격필살!", "dmg_ohko");
    }
    if (num) {
      if (defaultText) {
        // 연속기일때 텍스트 없으면 출력
        enqueue(battle, (commonText || "") + defPokemon.name + "에게 데미지를 주었다!", "dmg_serial_ko_default");
      }
      enqueueSerialFinalEffectiveness(false);
    }
    handleOnKnockout({
      battle,
      enqueue,
      atkPokemon,
      defPokemon,
      useSkill,
      hpDamage,
      prevHp,
      wasFullHp,
    });
  }

  applyOnHitEvents(battle, enqueue, false, talTrigger, override);
}
