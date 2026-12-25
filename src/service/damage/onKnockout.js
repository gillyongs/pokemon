import { addBagItem } from "../../entity/BagItem.js";
import { getAugmentedStat } from "../../calc/getStat.js";
import { skillTypeCalculate } from "../../calc/skillTypeCalculate.js";
import { applyTypeSlayerOnKnockout } from "../../entity/Augment/special/typeSlayer.js";

/**
 * 공격 또는 공격 후 추가타로 상대를 쓰러뜨렸을 때 발동하는 기절/처치 후처리
 * - 자기과신 및 처치 기반 증강 트리거를 공통 처리한다.
 * - 오버킬(overkill), 한 방이면 충분해(oneShotIsEnough), 재미있게 가는 정의(funJustice)는 추가타 킬에서는 발동하지 않는다.
 */
export function handleOnKnockout({ battle, enqueue, atkPokemon, defPokemon, useSkill = null, hpDamage = 0, prevHp = 0, wasFullHp = false, skipDefFaint = false, isExtraHit = false, wasDefAlive = null }) {
  if (!battle || !atkPokemon || !defPokemon) return;

  const targetWasAlive = wasDefAlive !== null ? Boolean(wasDefAlive) : !defPokemon.faint;

  // 길동무 (다이맥스 상태일땐 길동무에 당하지 않음)
  // handleFaint에서 tempStatus가 초기화되므로 faint 처리 전에 battle.turn에 기록 (발동은 SkillEffect 공통에서 처리)
  if (!skipDefFaint && defPokemon.tempStatus?.destinyBond && !atkPokemon.faint && !(atkPokemon.tempStatus?.dynamax > 0)) {
    battle.turn.destinyBondUser = defPokemon.names("는");
  }

  // 드래곤 타입 여부 (드래곤 슬레이어 등)
  const isDefDragon = defPokemon.type1 === "드래곤" || defPokemon.type2 === "드래곤";
  const isDefFlying = defPokemon.type1 === "비행" || defPokemon.type2 === "비행";

  // 메자이의 영혼약탈자 버프: 적을 직접 쓰러뜨릴 때마다 중첩 1 증가 (handleFaint 스냅샷에 즉시 반영되도록 직전에 처리)
  if (atkPokemon.hasAugment?.("mejaisSoulstealer") && !atkPokemon.faint) {
    const mejaiAug = atkPokemon.augments?.find((a) => a.id === "mejaisSoulstealer");
    const nextStack = Number(atkPokemon.mejaiStack ?? mejaiAug?.mejaiStack ?? 0) + 1;
    atkPokemon.mejaiStack = nextStack;
    if (mejaiAug) {
      mejaiAug.mejaiStack = nextStack;
    }
    enqueue(battle, `[증강 메자이의 영혼약탈자] ${atkPokemon.name}의 특수공격이 증가했다!`, "ko_mejai", { triggerPokemon: atkPokemon });
  }

  // 공격기로 적 포켓몬을 쓰러뜨린 경우 기록 (턴 종료까지 해당 포켓몬 생존 시 증강 선택용)
  if (targetWasAlive && defPokemon.team === "npc" && battle.turn.atk === "player" && !atkPokemon.faint && atkPokemon.turn) {
    atkPokemon.turn.knockedOutNpcThisTurn = true;
  }

  if (!skipDefFaint) {
    defPokemon.handleFaint(battle, enqueue);
  }

  // [특성 내용물분출 / 증강 함께 폭사하자] 상대의 공격기를 맞고 기절했을 때 공격 시작 전 체력만큼 데미지 반사
  const innardsDamage = defPokemon.turn?.hpBeforeAttack;
  if (typeof innardsDamage === "number" && innardsDamage > 0) {
    if (atkPokemon && !atkPokemon.faint && defPokemon.abil?.name === "내용물분출") {
      const innardsText = `[특성 내용물분출] ${atkPokemon.name}은 데미지를 입었다!`;
      atkPokemon.getDamage(battle, enqueue, innardsDamage, innardsText);
    }
    if (atkPokemon && !atkPokemon.faint && defPokemon.hasAugment?.("letsExplodeTogether")) {
      const explodeText = `[증강 함께 폭사하자] ${atkPokemon.name}은 데미지를 입었다!`;
      atkPokemon.getDamage(battle, enqueue, innardsDamage, explodeText);
    }
  }

  // [버프 결전융합-파이널 퓨전] 상대의 공격으로 기절했을 때, 해당 포켓몬의 공격력 수치만큼 상대에게 데미지
  if (atkPokemon && !atkPokemon.faint && defPokemon.hasAugment?.("finalFusion")) {
    const finalFusionDamage = Math.max(0, Math.floor(getAugmentedStat(defPokemon, "atk", battle)));
    if (finalFusionDamage > 0) {
      const finalFusionText = `[버프 결전융합-파이널 퓨전] ${atkPokemon.names("는")} 데미지를 입었다!`;
      atkPokemon.getDamage(battle, enqueue, finalFusionDamage, finalFusionText);
    }
  }

  // 자기과신
  if (atkPokemon.abil?.feature?.swip && !atkPokemon.faint) {
    let swip = atkPokemon.abil.feature.swip;
    let abilName = atkPokemon.abil.name;
    if (abilName === "혼연일체(흑)" || abilName === "혼연일체(백)") {
      abilName = "혼연일체";
    }
    const abilText = `[특성 ${abilName}]`;
    if (swip === "max") {
      swip = atkPokemon.maxStat();
    }

    atkPokemon.rankUp(battle, enqueue, swip, 1, abilText);
  }

  // 한 방이면 충분해 증강: HP가 최대인 적을 한 방에 쓰러뜨리면 모든 능력 3랭크 상승 (추가타 제외)
  if (!isExtraHit && atkPokemon.hasAugment?.("oneShotIsEnough") && wasFullHp && !atkPokemon.faint) {
    atkPokemon.rankUp(battle, enqueue, "all", 3, "[증강 한 방이면 충분해]");
  }

  // 한 방에 주님 곁으로: 강화된 첫 번째 공격으로 상대를 쓰러뜨리면 다시 활성화
  if (atkPokemon.hasAugment?.("oneShotToHeaven") && atkPokemon.turn?.isFirstAttackSkill) {
    atkPokemon.usedFirstAttackSkill = false;
  }

  // 질풍참 증강: 적을 처치하면 재사용 대기시간 초기화
  if (atkPokemon.hasAugment?.("swiftStrike") && !atkPokemon.faint) {
    if (!atkPokemon.agument) atkPokemon.agument = {};
    atkPokemon.agument.swiftStrikeTurns = "ready";
  }

  // 드래곤 슬레이어 / 역천개명 / 빠루: 지정 타입 포켓몬을 쓰러뜨릴 때마다 모든 능력치 0.3배 누적 증가
  applyTypeSlayerOnKnockout(atkPokemon, defPokemon, battle, enqueue);

  // 집착광공 증강: 처음 마주친 포켓몬을 쓰러뜨리면 같이 기절
  if (atkPokemon.hasAugment?.("obsessiveAlpha") && defPokemon?.baseName && defPokemon.baseName === atkPokemon.obsessiveTarget && !atkPokemon.faint) {
    enqueue(battle, `[증강 집착광공] 우린 영원히 함께야...`, "dmg_obsessive_faint");
    atkPokemon.handleFaint(battle, enqueue);
  }

  // 폭주하는 힘 증강: 적을 쓰러뜨릴 때마다 모든 능력이 2랭크 상승
  if (atkPokemon.hasAugment?.("rampagingPower") && !atkPokemon.faint) {
    atkPokemon.rankUp(battle, enqueue, "all", 2, "[증강 폭주하는 힘]");
  }

  // 에오스비스킷 증강: 적을 쓰러뜨릴 때마다 최대 HP 100 증가 (최대 6번)
  if (atkPokemon.hasAugment?.("aeosCookie") && !atkPokemon.faint) {
    const cookieAug = atkPokemon.augments?.find((a) => a && a.id === "aeosCookie");
    const curStack = Number(atkPokemon.aeosCookieStack ?? cookieAug?.aeosCookieStack ?? 0);
    if (curStack < 6) {
      const nextStack = curStack + 1;
      atkPokemon.aeosCookieStack = nextStack;
      if (cookieAug) cookieAug.aeosCookieStack = nextStack;
      atkPokemon.hp = Math.min(atkPokemon.maxHp, atkPokemon.hp + 100);
      enqueue(battle, `[증강 에오스비스킷] ${atkPokemon.name}의 최대 HP가 증가했다!`, "ko_aeos_cookie", { triggerPokemon: atkPokemon });
    }
  }

  // 맹공덤벨 증강: 적을 쓰러뜨릴 때마다 공격 50 증가
  if (atkPokemon.hasAugment?.("attackWeight") && !atkPokemon.faint) {
    const weightAug = atkPokemon.augments?.find((a) => a && a.id === "attackWeight");
    const nextStack = Number(atkPokemon.attackWeightStack ?? weightAug?.attackWeightStack ?? 0) + 1;
    atkPokemon.attackWeightStack = nextStack;
    if (weightAug) weightAug.attackWeightStack = nextStack;
    enqueue(battle, `[증강 맹공덤벨] ${atkPokemon.name}의 공격이 증가했다!`, "ko_attack_weight", { triggerPokemon: atkPokemon });
  }

  // 진격안경 증강: 적을 쓰러뜨릴 때마다 특수공격 50 증가
  if (atkPokemon.hasAugment?.("spAtkSpecs") && !atkPokemon.faint) {
    const specsAug = atkPokemon.augments?.find((a) => a && a.id === "spAtkSpecs");
    const nextStack = Number(atkPokemon.spAtkSpecsStack ?? specsAug?.spAtkSpecsStack ?? 0) + 1;
    atkPokemon.spAtkSpecsStack = nextStack;
    if (specsAug) specsAug.spAtkSpecsStack = nextStack;
    enqueue(battle, `[증강 진격안경] ${atkPokemon.name}의 특수공격이 증가했다!`, "ko_sp_atk_specs", { triggerPokemon: atkPokemon });
  }

  // 그 힘이야말로 왕인 까닭이다 증강: 지정한 마릿수만큼 적을 쓰러뜨리면 공/특공 증가
  if (atkPokemon.hasAugment?.("powerOfKing") && !atkPokemon.faint) {
    const kingAug = atkPokemon.augments?.find((a) => a && a.id === "powerOfKing");
    const targetKills = Number(kingAug?.kingTargetKills ?? atkPokemon.kingTargetKills ?? 0);
    const prevKills = Number(kingAug?.kingCurrentKills ?? atkPokemon.kingCurrentKills ?? 0);
    if (targetKills > 0 && prevKills < targetKills) {
      const nextKills = prevKills + 1;
      atkPokemon.kingCurrentKills = nextKills;
      if (kingAug) kingAug.kingCurrentKills = nextKills;
      if (nextKills >= targetKills) {
        const bonus = targetKills * 100;
        enqueue(battle, `[증강 그 힘이야말로 왕인 까닭이다] 공격과 특수공격이 ${bonus} 증가했다!`, "augment_power_of_king_complete");
      }
    }
  }

  // 오버킬 증강: 적을 공격해 쓰러뜨렸을 때 상대의 남은 HP를 초과해 입힌 피해량만큼 보호막 획득 (추가타 제외)
  if (!isExtraHit && atkPokemon.hasAugment?.("overkill") && !atkPokemon.faint) {
    const rawOverkill = Math.max(0, Math.floor(hpDamage - prevHp));
    const overkillDamage = atkPokemon.hasAugment?.("spiritVisage") ? Math.round(rawOverkill * 1.5) : rawOverkill;
    if (overkillDamage > 0) {
      if (!atkPokemon.shields) atkPokemon.shields = [];
      const existingShield = atkPokemon.shields.find((s) => s && s.id === "overkill");
      if (existingShield) {
        existingShield.amount += overkillDamage;
        existingShield.maxAmount = Math.max(existingShield.maxAmount || 0, existingShield.amount);
      } else {
        atkPokemon.shields.push({
          id: "overkill",
          name: "오버킬",
          amount: overkillDamage,
          maxAmount: overkillDamage,
          decayPerTurn: 0,
          damageScale: 1,
          accepts: "all",
        });
      }
      enqueue(battle, `[증강 오버킬] ${atkPokemon.names("는")} 보호막을 얻었다!`, "ko_overkill", { triggerPokemon: atkPokemon });
    }
  }

  // 신의 은총 증강: 상대 포켓몬을 쓰러뜨리면 모든 아군 포켓몬의 HP를 500 회복
  if (atkPokemon.hasAugment?.("godsGrace") && !atkPokemon.faint) {
    const team = battle.getTeam ? battle.getTeam(atkPokemon) : [atkPokemon];
    let healedAny = false;
    team.forEach((ally) => {
      if (!ally || ally.faint || ally.hp <= 0 || ally.hp >= ally.maxHp) return;
      const beforeHp = ally.hp;
      ally.recoverNoText(battle, 500, enqueue);
      if (ally.hp > beforeHp) {
        healedAny = true;
      }
    });
    if (healedAny) {
      enqueue(battle, `[증강 신의 은총] 모든 아군 포켓몬의 HP를 회복했다!`, "gods_grace_heal", { triggerPokemon: atkPokemon });
    }
  }

  // 격파시 머니 UP 증강: 상대 포켓몬을 쓰러뜨리면 소지금을 1000원 획득
  if (atkPokemon.team === "player" && atkPokemon.hasAugment?.("koMoneyUp") && !atkPokemon.faint) {
    battle.addMoney?.(1000);
    enqueue(battle, `[증강 격파시 머니 UP] 소지금을 1,000원 얻었다!`, "ko_money_up", { triggerPokemon: atkPokemon });
  }

  // 총알값 아까울 놈들은 아닌갑네? 증강: 적을 쓰러뜨릴 때마다 맹호표탄 3개 추가 획득
  // (호랭이를 잡을라 그랬으믄! 보유 시 +4개 합산하여 총 7개 획득)
  if (atkPokemon.team === "player" && atkPokemon.hasAugment?.("worthTheBullets") && !atkPokemon.faint) {
    const gain = 3 + (atkPokemon.hasAugment?.("tigerSlash") ? 4 : 0);
    addBagItem(battle, "tigerMarkBullet", gain);
    enqueue(battle, `[증강 총알값 아까울 놈들은 아닌갑네?] 맹호표탄 ${gain}개를 얻었다!`, "worth_the_bullets_ko");
  } else if (atkPokemon.team === "player" && atkPokemon.hasAugment?.("tigerSlash") && !atkPokemon.faint) {
    addBagItem(battle, "tigerMarkBullet", 4);
    enqueue(battle, `[증강 호랭이를 잡을라 그랬으믄!] 맹호표탄 4개를 얻었다!`, "tiger_slash_ko");
  }

  // 재미있게 가는 정의: 바위타입 기술로 적을 쓰러뜨렸을 경우, 적과 아군 포켓몬 중 하나가 추가로 기절 (추가타 제외)
  if (!isExtraHit) {
    const resolvedSkillType = useSkill ? skillTypeCalculate(battle, useSkill, atkPokemon) : null;
    if (atkPokemon.hasAugment?.("funJustice") && resolvedSkillType === "바위" && !atkPokemon.faint) {
      const aliveEnemies = (battle.getTeam?.(defPokemon) || []).filter((p) => p && !p.faint && p.hp > 0);
      const aliveAllies = (battle.getTeam?.(atkPokemon) || []).filter((p) => p && !p.faint && p.hp > 0);
      if (aliveEnemies.length > 0) {
        const candidates = [...aliveEnemies, ...aliveAllies];
        const victim = candidates[Math.floor(Math.random() * candidates.length)];
        if (victim) {
          enqueue(battle, `[버프 재미있게 가는 정의] 운석 낙하에 ${victim.names("가")} 휘말렸다!`, "fun_justice_faint");
          victim.handleFaint(battle, enqueue);
        }
      }
    }
  }

  // 그때와 똑같네요.: 상대를 쓰러뜨렸을 경우 해당 포켓몬의 원래 공격력만큼 상대의 다른 포켓몬에게 데미지
  if (atkPokemon.hasAugment?.("graduationDuel") && !atkPokemon.faint) {
    const aliveEnemies = (battle.getTeam?.(defPokemon) || []).filter((p) => p && p !== defPokemon && !p.faint && p.hp > 0);
    const dmg = Math.max(0, Math.floor(defPokemon.stat?.atk ?? 0));
    if (aliveEnemies.length > 0 && dmg > 0) {
      const victim = aliveEnemies[Math.floor(Math.random() * aliveEnemies.length)];
      victim.getDamage(battle, enqueue, dmg, `[증강 그때와 똑같네요.] ${victim.names("는")} 데미지를 입었다!`);
    }
  }

  // 극악무도: 상대를 쓰러뜨리면 추가로 중첩 +5
  if (atkPokemon.hasAugment?.("phenomenalEvil")) {
    const nextStack = Number(atkPokemon.phenomenalEvilStack ?? 0) + 5;
    atkPokemon.phenomenalEvilStack = nextStack;
    const evilAug = atkPokemon.augments?.find((a) => a && a.id === "phenomenalEvil");
    if (evilAug) evilAug.phenomenalEvilStack = nextStack;
  }

  // 사건의 지평선 (시너지 버프): 상대를 쓰러뜨리면 상대 필드를 사건의 지평선 상태로 만듦
  if (atkPokemon.hasAugment?.("eventHorizon")) {
    const defSide = defPokemon?.team === "player" ? "player" : "npc";
    if (battle?.field?.[defSide] && !battle.field[defSide].eventHorizon) {
      battle.field[defSide].eventHorizon = true;
      enqueue(battle, `[시너지 사건의 지평선] 상대 필드가 사건의 지평선 상태가 되었다!`, "hazard_event_horizon");
    }
  }
}
