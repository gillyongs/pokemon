import { random } from "../../util/randomCheck";

// 특수 성공조건이 있는 기술들 (기습, 카운터, 방어, 속이기, 만나자마자, 폴터가이스트)
// 해당 기술들은 실패해도 리베로/변환자재가 발동되지 않는다
// 기본적인 기술 실패 로직은 skillFailCheck에서 처리하는게 디폴트이며
// 사용자의 별도 언급이 있을 때만 skillRequirement에 작성한다.
export function skillRequirementCheck(battle) {
  const atk = battle[battle.turn.atk];
  const def = battle[battle.turn.def];
  const skill = atk?.turn?.useSkill;
  if (!skill) return true;

  // 방어 계열 (feature.protect)
  if (skill.feature?.protect) {
    if (battle.turn.atk !== battle.turn.fastActUser) {
      // 먼저 행동하지 않으면 (상대가 교체하면) 실패
      atk.tempStatus.protectUse = null;
      return false;
    }

    const protectUse = atk.tempStatus.protectUse; // 방어 연속 사용 횟수
    let protectSuccess = false;
    if (!protectUse) {
      // null이나 0이 아니면 = 1회차 = 반드시 성공
      protectSuccess = true;
    } else if (protectUse === 1) {
      protectSuccess = random(33);
    } else if (protectUse === 2) {
      protectSuccess = random(11);
    } else if (protectUse > 2) {
      protectSuccess = random(4);
    }

    if (protectSuccess) {
      if (!protectUse) {
        atk.tempStatus.protectUse = 1;
      } else {
        atk.tempStatus.protectUse += 1;
      }
      return true;
    }
    atk.tempStatus.protectUse = null;
    return false;
  }

  // 반사 계열 (feature.counter, feature.counterStat: 'atk' | 'catk' | 'all')
  if (skill.feature?.counter) {
    // 사이코쇼크는 아무튼 특수기이므로 미러코트에 반사됨
    const reflectSkill = def?.turn?.useSkill;
    const counterStat = skill.feature.counterStat;

    if (reflectSkill === null || reflectSkill === undefined) {
      return false;
    }
    if (counterStat === "all") {
      if (reflectSkill.stype !== "atk" && reflectSkill.stype !== "catk") {
        return false;
      }
    } else if (counterStat && reflectSkill.stype !== counterStat) {
      return false;
    }
    if (atk.turn.recentDamageGet === null || atk.turn.recentDamageGet <= 0) {
      return false;
    }
    return true;
  }

  // 기습 / 기습+
  if (skill.name === "기습" || skill.name === "기습+") {
    if (battle.turn.atk !== battle.turn.fastActUser) {
      return false;
    }
    const stype = def?.turn?.useSkill?.stype;
    if (stype !== "atk" && stype !== "catk") {
      return false;
    }
    return true;
  }

  // 속이기 / 만나자마자
  if (skill.name === "속이기" || skill.name === "만나자마자") {
    if (atk?.tempStatus?.firstTurn === false) {
      return false;
    }
    return true;
  }

  // 폴터가이스트
  if (skill.name === "폴터가이스트") {
    if (!def || def.faint || !def.item || !def.item.trim()) {
      return false;
    }
    return true;
  }

  return true;
}

export default skillRequirementCheck;
