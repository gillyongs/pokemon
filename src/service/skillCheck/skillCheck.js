import skillRequirementCheck from "./skillRequirementCheck";
import { random } from "../../util/randomCheck";
import { confuseDamage } from "../damage/confuseDamage";
import { getAccuracy } from "../../calc/accuracyCalculate";
import { speedCalculate } from "../../calc/speedCheck";
import { checkSkillDisabled } from "./skillDisableCheck";
import { getSkillFailResult } from "./skillFailCheck";
import { getSkillDisplayName } from "../../entity/Skill/Skill";

export const beforeSkillCheck = (bt, enqueue) => {
  // 스킬명이 뜨기 전에 처리하는 트리거
  // 반동(파괴광선) -> 잠듦, 얼음 -> 풀죽음 -> 혼란 -> 마비
  // 선도발, 마비, 얼음으로 행동 불가시 혼란 카운트 세지 않음

  const atk = bt[bt.turn.atk];
  const skill = atk.turn.useSkill;

  atk.tempStatus.glaiveRush = null; // 대검돌격
  atk.tempStatus.destinyBond = false; // 길동무
  //대검돌격 후 얼음뭉치로 선공 -> 대검돌격 디메리트 초기화

  // 파괴광선 반동
  // 어지간하면 제일 먼저
  if (atk.recharge) {
    atk.recharge = null;
    atk.autoSN = null;
    atk.turn.useSkill = null;
    let rechargeText = atk.names("는") + " 반동으로 움직일 수 없다!";
    enqueue(bt, rechargeText, "chk_recharge");
    return false;
  }

  // 잠듦
  if (atk.ailment.sleep > 0) {
    // 잠듦은 행동 기준 카운트 (후공으로 잠들면 다음턴은 확정 수면)
    atk.ailment.sleep -= 1;
    if (atk.ailment.sleep === 0) {
      let wakeUpText = atk.names("는") + " 눈을 떴다!";
      atk.ailment.sleep = null;
      enqueue(bt, wakeUpText, "chk_sleep_wake");
    }
  }
  if (atk.ailment.sleep !== null) {
    enqueue(bt, atk.names("는") + " 쿨쿨 잠들어 있다.", "chk_sleeping");
    return false;
  }

  // 얼음 (영구 동결 - freezeBug)
  if (atk.ailment.freezeBug !== null) {
    let freezeText = atk.names("는") + " 꽁꽁 얼어버려서 움직일 수 없다!";
    enqueue(bt, freezeText, "chk_freeze_bug");
    return false;
  }

  // 얼음
  if (atk.ailment.freeze !== null) {
    atk.ailment.freeze -= 1;
    if (skill.type === "불꽃" || atk.ailment.freeze <= 0) {
      atk.ailment.freeze = null;
      let freezeText = atk.name + "의 얼음이 녹았다!";
      enqueue(bt, freezeText, "chk_thaw");
    } else {
      let freezeText = atk.names("는") + " 얼어버려서 움직일 수 없다!";
      enqueue(bt, freezeText, "chk_frozen");
      return false;
    }
  }

  // 풀죽음
  if (atk.turn.fullDeath !== null) {
    let fullDeathText = atk.names("는") + " 풀이 죽어 기술을 쓸 수 없다!";
    enqueue(bt, fullDeathText, "chk_flinch");
    return false;
  }

  // 혼란
  // 잠듦, 풀죽음 등으로 행동 하지 못한 턴은 계산 x
  if (atk.hasAugment?.("soConfused")) {
    if (!atk.tempStatus.confuse || atk.tempStatus.confuse <= 0) {
      atk.tempStatus.confuse = 999;
    }
    enqueue(bt, atk.names("는") + " 혼란에 빠져 있다!", "chk_confused");
    if (!random(67, atk)) {
      confuseDamage(bt, enqueue);
      return false;
    }
  } else if (atk.tempStatus.confuse === 0) {
    let confuseText = atk.name + "의 혼란이 풀렸다!";
    atk.tempStatus.confuse = null;
    enqueue(bt, confuseText, "chk_confuse_end");
  } else if (atk.tempStatus.confuse && atk.tempStatus.confuse > 0) {
    enqueue(bt, atk.names("는") + " 혼란에 빠져 있다!", "chk_confused");
    atk.tempStatus.confuse -= 1;
    if (!random(67, atk)) {
      // 혼란 자해는 마비에 막히지 않음
      confuseDamage(bt, enqueue);
      return false;
    }
  }

  // 혼란이 마비보다 먼저
  // 풀죽음, 잠듦 등으로 행동하지 못한 턴은 혼란이 차감되지 않지만 마비는 차감됨

  if (atk.ailment.mabi !== null) {
    if (!random(75, atk)) {
      let mabiText = atk.names("는") + " 몸이 저려서 움직일 수 없다!";
      enqueue(bt, mabiText, "chk_paralyzed");
      return false;
    }
  }

  // 도발, 소리기술금지, 회복봉인, 사슬묶기/저주받은바디로 봉인된 기술 사용
  // 상대의 선공으로 기술 금지를 맞고 해당 기술을 사용한 경우
  // 기술이 실패하며 pp가 소모되지 않고 기술 고정도 되지 않는다.
  if (!checkSkillDisabled(bt, enqueue, atk, skill)) {
    return false;
  }

  return true;
};

// ================================================================================================================================
// ================================================================================================================================

// 스킬 사용 전 체크 (beforeSkillCheck) 후
// pp소모, 구애 고정 처리, 기술 사용 텍스트 출력한 다음
// 스킬 사용 후 체크 (afterSkillCheck) 를 진행

// ================================================================================================================================

export const afterSkillCheck = (bt, enqueue) => {
  // 스킬명이 뜬 다음에 처리하는 트리거
  // 사용조건체크(ex 기습), 상대방 기절 여부, 명중
  // 리베로는 실패해도 발동되기에 타이밍상 여기

  const atk = bt[bt.turn.atk];
  const def = bt[bt.turn.def];
  const skill = atk.turn.useSkill;
  const skillType = skill.stype;

  // 기술별 특수 조건 체크 (기습, 방어, 카운터, 만나자마자, 폴터가이스트 등)
  // 스텔스록, 도발, 대타출동 등 대부분의 기술이 실패할 경우 리베로가 발동되지만
  // 해당 기술들은 실패할 경우 리베로가 발동되지 않는다
  // pp도 소모되고 구애 고정도 되는데 리베로만 발동 안함
  // 조건이 지맘대로라 고증 지키려면 일일히 체크해야됨
  if (!skillRequirementCheck(bt)) {
    enqueue(bt, "하지만 실패했다!", "chk_req_fail");
    return false;
  }

  if (def.faint === true && skillType !== "buf") {
    // 상대가 이미 기절한 경우
    // 무릎차기 디메리트를 받지 않는다.
    // 리베로가 발동하지 않는다
    // 사용 기술이 자폭이면 놀랍게도 리베로가 발동된다함. 근데 어차피 리베로 배우는 포켓몬중 자폭/대폭발 배우는 포켓몬 없음
    enqueue(bt, "하지만 실패했다!", "chk_def_faint");
    return false;
  }

  // 증강 "하지만 버텨냈다"가 발동한 턴에는 기절하지 않음 -> 목숨걸기, 자폭, 대폭발 실패
  if (atk.turn?.butItRefused && (skill.skillEffectList?.some((e) => e.name === "자폭" || e.name === "목숨걸기") || ["목숨걸기", "자폭", "대폭발"].includes(skill.name))) {
    enqueue(bt, "하지만 실패했다!", "chk_suicide_but_it_refused");
    return false;
  }

  // ==================================================================================================================

  // 기술 "시전" 여부
  // 기술을 사용 헀으므로 방어에 막히거나 기술이 빗나가더라도 자폭이나 철제광선 디메리트를 받는다.
  atk.turn.skillLaunched = true;

  // 무한 리베로/변환자재 증강
  const hasInfiniteTypeChange = Boolean((atk.abil?.name === "리베로" && atk.hasAugment?.("libero")) || (atk.abil?.name === "변환자재" && atk.hasAugment?.("protean")));

  if ((atk.abil?.name === "리베로" || atk.abil?.name === "변환자재") && (!atk.abil?.used || hasInfiniteTypeChange)) {
    if (skill.type === atk.type1 && atk.type2 === null) {
      // 사용자 타입이랑 스킬 타입 같으면 발동 안함
      // 에이스번이 불꽃볼 쓰면 발동 안함
      // 풀,악 복합타입이 풀스킬 쓰면 단일 풀타입 됨
    } else {
      if (!hasInfiniteTypeChange) {
        atk.abil.used = true;
      }
      atk.type1 = skill.type;
      atk.type2 = null;
      if (atk.tempStatus) atk.tempStatus.soak = null;
      enqueue(bt, `[특성 ${atk.abil?.name}] ` + atk.names("는") + " " + skill.type + " 타입이 됐다!", "chk_libero");
    }
  }

  // 특성 맞춤가구: 불꽃/물/풀/비행/얼음 기술 사용 시 해당 로토무 폼과 타입(전기/해당타입)으로 변화
  if (atk.abil?.name === "맞춤가구") {
    const customApplianceMap = {
      불꽃: { formName: "히트로토무", imgId: "0479-h" },
      물: { formName: "워시로토무", imgId: "0479-w" },
      풀: { formName: "커트로토무", imgId: "0479-c" },
      비행: { formName: "스핀로토무", imgId: "0479-s" },
      얼음: { formName: "프로스트로토무", imgId: "0479-f" },
    };
    const nextForm = customApplianceMap[skill.type];
    if (nextForm && (atk.type1 !== "전기" || atk.type2 !== skill.type || atk.img_id !== nextForm.imgId)) {
      atk.type1 = "전기";
      atk.type2 = skill.type;
      atk.img_id = nextForm.imgId;
      if (atk.tempStatus) atk.tempStatus.soak = null;
      enqueue(bt, `[특성 맞춤가구] ${atk.name}의 모습이 변했다!`, "chk_custom_appliance");
    }
  }

  // ==================================================================================================================

  // 일반 기술 실패 및 무효 판정 (skillFailCheck에서 통합 관리)
  const failResult = getSkillFailResult(bt, bt.turn.atk, skill, { skipPreLibero: true });
  if (failResult) {
    const canDoubleUpProtect = Boolean(failResult.code === "chk_protect_block" && atk?.hasAugment?.("doubleUpChance") && (skillType === "atk" || skillType === "catk"));
    if (failResult.text) {
      enqueue(bt, failResult.text, failResult.code || "chk_fail");
    }
    if (failResult.onFail) {
      failResult.onFail(bt, enqueue);
    }
    if (canDoubleUpProtect && !atk.faint) {
      activateDoubleUpChance(bt, enqueue, atk, def, skill);
      return true;
    }
    if (failResult.jumpKickFail) {
      atk.turn.jumpKickFail = true;
    }
    return false;
  }

  // 방어 관통 / 해제 연출 (보이지않는주먹, 페인트)
  if (def.turn.protect === true && !def.turn.maxGuard && skillType !== "buf") {
    if (atk.abil?.name === "보이지않는주먹" && skill.feature?.touch && atk.item !== "펀치글러브") {
      enqueue(bt, "[특성 보이지않는주먹] " + atk.name + "의 공격은 막을 수 없다!", "chk_unseen_fist");
    }
    if (skill.feature?.feint) {
      def.turn.protect = null;
      enqueue(bt, `${def.name}의 방어가 해제되었다!`, "chk_feint_break");
    }
  }

  // [증강] 인생은 한방: 공격 기술이 50% 확률로 실패
  // 랜덤성이므로 최대한 마지막에 체크
  if (atk?.hasAugment?.("lifeIsOneShot") && (skillType === "atk" || skillType === "catk")) {
    if (!random(50)) {
      atk.turn.jumpKickFail = true;
      enqueue(bt, "[증강 인생은 한방] 하지만 실패했다!", "chk_life_oneshot_fail");
      return false;
    }
  }

  // 명중 여부 체크 =================================================================================
  // 모든 실패 여부를 체크한 다음 마지막에 처리한다
  // 필중기는 random 안에서 처리
  if (skillType !== "buf") {
    const accurPercent = getAccuracy(bt, skill, atk);
    const accurCheck = random(accurPercent, atk);
    if (!accurCheck) {
      enqueue(bt, "하지만 빗나갔다!", "chk_miss");
      if (atk?.hasAugment?.("doubleUpChance") && (skillType === "atk" || skillType === "catk") && !atk.faint) {
        activateDoubleUpChance(bt, enqueue, atk, def, skill);
        return true;
      }
      if (skillType === "atk" || skillType === "catk") {
        atk.turn.jumpKickFail = true;
      }
      return false;
    }
  }

  // [증강] 잘 보고 피하면 쉬움: 적의 기술을 70% 확률로 회피 (필중기 제외)
  if (skillType !== "buf" && skill.accur !== "-" && def?.hasAugment?.("easyToDodge")) {
    if (random(70)) {
      enqueue(bt, `[증강 잘 보고 피하면 쉬움] ${def.names("는")} 잘 보고 피했다!`, "chk_easy_to_dodge");
      atk.turn.jumpKickFail = true;
      return false;
    }
  }

  // [증강] 느려.: 상대보다 빠를 경우 두 포켓몬의 스피드 차이 비율만큼 회피 (필중기 제외)
  if (skillType !== "buf" && skill.accur !== "-" && def?.hasAugment?.("tooSlow")) {
    const defSpeed = speedCalculate(def, null, bt);
    const atkSpeed = speedCalculate(atk, null, bt);
    if (defSpeed > atkSpeed && defSpeed > 0) {
      const dodgeChance = ((defSpeed - atkSpeed) / defSpeed) * 100;
      if (random(dodgeChance)) {
        enqueue(bt, `[증강 느려.] ${def.names("는")} 공격을 피했다!`, "chk_too_slow");
        atk.turn.jumpKickFail = true;
        return false;
      }
    }
  }

  // [증강] 회피형 인간: 상대보다 빠를 경우 70% 확률로 상대의 공격을 회피 (필중기 제외)
  if (skillType !== "buf" && skill.accur !== "-" && def?.hasAugment?.("avoidantPerson")) {
    const defSpeed = speedCalculate(def, null, bt);
    const atkSpeed = speedCalculate(atk, null, bt);
    if (defSpeed > atkSpeed && random(70)) {
      enqueue(bt, `[증강 회피형 인간] ${def.names("는")} 상대의 공격을 회피했다!`, "chk_avoidant_person");
      atk.turn.jumpKickFail = true;
      return false;
    }
  }

  // [증강] 잘 보고 막으면 쉬움: 적의 기술을 70% 확률로 막음 (방어가 뚫리는 상황이면 패스)
  if (skillType !== "buf" && def?.hasAugment?.("easyToBlock")) {
    const isUnseenFist = Boolean(atk.abil?.name === "보이지않는주먹" && skill.feature?.touch && atk.item !== "펀치글러브");
    const isFeint = Boolean(skill.feature?.feint);
    const isMaxOrZMove = Boolean(skill.feature?.isMaxMove || skill.feature?.isZMove);
    const isProtectBypassed = isUnseenFist || isFeint || isMaxOrZMove || Boolean(atk.turn?.doubleUpActive);
    if (!isProtectBypassed && random(70)) {
      enqueue(bt, `[증강 잘 보고 막으면 쉬움] ${def.names("는")} 잘 보고 막았다!`, "chk_easy_to_block");
      atk.turn.jumpKickFail = true;
      return false;
    }
  }

  return true;
};

const activateDoubleUpChance = (bt, enqueue, atk, def, skill) => {
  atk.turn.jumpKickFail = null;
  atk.turn.doubleUpActive = true;
  if (def?.turn?.protect) {
    def.turn.protect = null;
  }
  const skillName = getSkillDisplayName(skill || atk.turn?.useSkill) || "기술";
  enqueue(bt, `[증강 더블 업 찬스!] ${atk.name}의 ${skillName}!`, "chk_double_up_chance", {
    triggerSide: atk.team || bt.turn?.atk,
    triggerPokemon: atk,
  });
};
