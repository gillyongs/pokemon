import { isEffectMiss } from "../../util/randomCheck";
import { applyAilment, isAilmentCheck } from "../../service/ailment";
import { josa } from "josa";
import { noNullItem } from "../Item";
import { switchNpc, switchNpcAuto, switchPlayer, switchPlayerForce } from "../../service/switch";
import { getAugmentedStat } from "../../calc/getStat";
import { getMultiplier } from "../../calc/rankStat";
import { checkPassiveEndure } from "../../service/damage/endure";
import { speedCalculate } from "../../calc/speedCheck";
import { applyExtraHitAugments } from "../../service/damage/extraHitAugments";

function isTargetSubstituteBlocked(battle) {
  const defPokemon = battle?.[battle?.turn?.def];
  const atkPokemon = battle?.[battle?.turn?.atk];
  const skill = atkPokemon?.turn?.useSkill;
  const hitSub = defPokemon?.turn?.lastHitSubstitute !== null ? Boolean(defPokemon.turn.lastHitSubstitute) : Boolean(defPokemon?.turn?.substitute || defPokemon?.tempStatus?.substitute);
  const penetrates = atkPokemon?.abil?.name === "틈새포착" || Boolean(skill?.feature?.sound);
  return hitSub && !penetrates;
}

function skillEffectSearch(name) {
  // 연속기에서 여러번 발동하는 효과의 경우 onHit에서 처리
  const functions = {
    공통: (battle, enqueue, skillEffect) => {
      let atkPokemon = battle[battle.turn.atk];
      let def = battle[battle.turn.def];
      let skill = atkPokemon.turn.useSkill;
      if (skill.feature?.protect !== true) atkPokemon.tempStatus.protectUse = null;

      // 전기로바꾸기 충전 해제
      if (skill?.type === "전기" && (skill?.stype === "atk" || skill?.stype === "catk") && atkPokemon.tempStatus?.changeElectronic) {
        atkPokemon.tempStatus.changeElectronic = null;
      }

      // 방어 외에 다른 스킬을 사용하였을때 방어 스택 초기화

      // [증강: 운 좋은 회복] 상대 포켓몬을 공격시 50% 확률로 최대 HP의 50%를 회복
      const hasLuckyRecovery = atkPokemon?.hasAugment?.("luckyRecovery");
      if (hasLuckyRecovery && !atkPokemon.faint) {
        if (skill && (skill.stype === "atk" || skill.stype === "catk")) {
          if (Math.random() < 0.5) {
            if (atkPokemon.hp < atkPokemon.maxHp) {
              const healAmount = Math.max(1, Math.floor(atkPokemon.maxHp * 0.5));
              const text = `[증강 운 좋은 회복] ${atkPokemon.names("는")} 체력을 회복했다!`;
              atkPokemon.recover(battle, healAmount, enqueue, text);
            }
          }
        }
      }

      // [증강: 치유왕관] 적에게 입힌 공격 데미지의 70%만큼 체력 회복
      const dealtDamage = Number(atkPokemon?.turn?.recentDamageGive || 0);
      if (dealtDamage > 0 && atkPokemon?.hasAugment?.("healingCrown") && !atkPokemon.faint && atkPokemon.hp < atkPokemon.maxHp) {
        const healAmount = Math.max(1, Math.floor(dealtDamage * 0.7));
        atkPokemon.recover(battle, healAmount, enqueue, `[증강 치유왕관] ${atkPokemon.names("는")} 체력을 회복했다!`);
      }

      // [추가 타격 증강: 달팽이 세마리, 질풍참, 우주류 검술, 루덴의 메아리]
      applyExtraHitAugments({ battle, enqueue, atkPokemon, def, skill });

      // [증강: 거인의 흡수] 공격 시 내 최대 HP의 5% 추가 피해의 절반만큼 최대 HP 증가 (상대 포켓몬당 1회, 교체 후 재등장해도 유지)
      const hasGiantAbsorption = atkPokemon?.hasAugment?.("giantAbsorption");
      const giantAtkKey = atkPokemon?.originalIndex ?? atkPokemon?.id ?? atkPokemon?.name;
      if (hasGiantAbsorption && def && !def._giantAbsorbedBy?.includes?.(giantAtkKey)) {
        if (skill && (skill.stype === "atk" || skill.stype === "catk")) {
          if (!Array.isArray(def._giantAbsorbedBy)) def._giantAbsorbedBy = [];
          def._giantAbsorbedBy.push(giantAtkKey);
          const absorbDamage = Math.max(1, Math.floor(atkPokemon.maxHp * 0.05));
          const absorbGain = Math.max(1, Math.floor(absorbDamage / 2));
          const prevMaxHp = atkPokemon.maxHp;
          const giantAug = atkPokemon.augments?.find((a) => a && a.id === "giantAbsorption");
          const nextBonus = Number(atkPokemon.giantBonusHp ?? giantAug?.giantBonusHp ?? 0) + absorbGain;
          atkPokemon.giantBonusHp = nextBonus;
          atkPokemon._appliedGiantBonusHp = nextBonus;
          if (giantAug) {
            giantAug.giantBonusHp = nextBonus;
          }
          const maxHpGain = Math.max(absorbGain, atkPokemon.maxHp - prevMaxHp);
          atkPokemon.hp = Math.min(atkPokemon.maxHp, atkPokemon.hp + maxHpGain);
          enqueue(battle, `[증강 거인의 흡수] ${atkPokemon.names("는")} 최대 HP가 ${maxHpGain} 증가했다!`, "giant_absorption");
        }
      }

      const hasFrostZone = Boolean(battle?.field?.[battle?.turn?.def]?.frostZone);
      const freezeZoneMult = hasFrostZone ? 1.3 : 1;

      // [증강: 아케인셰이드 투핸드소드] 큐브 잠재능력: 공격 시 맹독/빙결 부여
      const cubeStats = atkPokemon?.cubeStats;
      if (cubeStats && def && !def.faint && (def.hp === undefined || def.hp > 0)) {
        if (skill && (skill.stype === "atk" || skill.stype === "catk") && !isTargetSubstituteBlocked(battle)) {
          if (cubeStats.poisonRate > 0 && Math.random() * 100 < cubeStats.poisonRate) {
            applyAilment("맹독", battle, battle.turn.def, enqueue, `[잠재능력] ${def.names("는")} 맹독에 걸렸다!`);
          }
          if (cubeStats.freezeRate > 0 && Math.random() * 100 < cubeStats.freezeRate * freezeZoneMult) {
            applyAilment("얼음", battle, battle.turn.def, enqueue, `[잠재능력] ${def.names("는")} 얼어붙었다!`);
          }
        }
      }

      // [증강: 사라만도라] 공격 시 적에게 화상을 입힘
      const hasSalamandra = atkPokemon.hasAugment("salamandra");
      if (hasSalamandra && !def.faint) {
        if ((skill.stype === "atk" || skill.stype === "catk") && !isTargetSubstituteBlocked(battle)) {
          applyAilment("화상", battle, battle.turn.def, enqueue, `[증강 사라만도라] ${def.names("는")} 화상을 입었다!`);
        }
      }

      // [증강: 빙룡창 브류나크] 공격 시 50% 확률로 적을 얼림 (서리지대 시 65%)
      const hasBrionac = atkPokemon.hasAugment("brionac");
      if (hasBrionac && !def.faint) {
        if ((skill.stype === "atk" || skill.stype === "catk") && !isTargetSubstituteBlocked(battle)) {
          if (Math.random() < 0.5 * freezeZoneMult) {
            applyAilment("얼음", battle, battle.turn.def, enqueue, `[증강 빙룡창 브류나크] ${def.names("는")} 얼어붙었다!`);
          }
        }
      }

      // [증강: 공격력 다운] 상대 포켓몬 공격 시 공격과 특수공격 75% 감소
      const attackDownAug = atkPokemon.augments?.find((a) => a && a.id === "attackDown");
      if (attackDownAug && !def.faint && (skill.stype === "atk" || skill.stype === "catk") && !isTargetSubstituteBlocked(battle)) {
        const downRate = 0.75;
        if (Number(def.tempStatus.attackDownRate || 0) < downRate) {
          def.tempStatus.attackDownRate = downRate;
          enqueue(battle, `[증강 공격력 다운] ${def.name}의 공격과 특수공격이 감소했다!`, "augment_attack_down");
        }
      }

      // [증강: 베리어 브레이커] 상대 포켓몬 공격 시 방어 75% 감소
      const barrierBreakerAug = atkPokemon.augments?.find((a) => a && a.id === "barrierBreaker");
      if (barrierBreakerAug && !def.faint && (skill.stype === "atk" || skill.stype === "catk") && !isTargetSubstituteBlocked(battle)) {
        const downRate = 0.75;
        if (Number(def.tempStatus.defenseDownRate || 0) < downRate) {
          def.tempStatus.defenseDownRate = downRate;
          enqueue(battle, `[증강 베리어 브레이커] ${def.name}의 방어가 감소했다!`, "augment_barrier_breaker");
        }
      }

      // [증강: 실드 브레이커] 상대 포켓몬 공격 시 특수방어 75% 감소
      const shieldBreakerAug = atkPokemon.augments?.find((a) => a && a.id === "shieldBreaker");
      if (shieldBreakerAug && !def.faint && (skill.stype === "atk" || skill.stype === "catk") && !isTargetSubstituteBlocked(battle)) {
        const downRate = 0.75;
        if (Number(def.tempStatus.spDefDownRate || 0) < downRate) {
          def.tempStatus.spDefDownRate = downRate;
          enqueue(battle, `[증강 실드 브레이커] ${def.name}의 특수방어가 감소했다!`, "augment_shield_breaker");
        }
      }

      // [증강: 움직임을 느리게 한다] 상대 포켓몬 공격 시 스피드 75% 감소
      const speedDownAug = atkPokemon.augments?.find((a) => a && a.id === "speedDown");
      if (speedDownAug && !def.faint && (skill.stype === "atk" || skill.stype === "catk") && !isTargetSubstituteBlocked(battle)) {
        const downRate = 0.75;
        if (Number(def.tempStatus.speedDownRate || 0) < downRate) {
          def.tempStatus.speedDownRate = downRate;
          enqueue(battle, `[증강 움직임을 느리게 한다] ${def.name}의 스피드가 감소했다!`, "augment_speed_down");
        }
      }

      // [증강: 움직임을 멈춘다] 지정 타입 포켓몬 공격 시 95% 확률로 풀죽음
      const flinchStopAug = atkPokemon.augments?.find((a) => a && a.id === "flinchStop");
      if (flinchStopAug && !def.faint && (skill.stype === "atk" || skill.stype === "catk") && !isTargetSubstituteBlocked(battle)) {
        const targetTypes = Array.isArray(flinchStopAug.selectedTypes) ? flinchStopAug.selectedTypes : [];
        const isMatchedType = targetTypes.includes(def.type1) || Boolean(def.type2 && targetTypes.includes(def.type2));
        const noTggAtk = !atkPokemon.abil?.feature?.tgg;
        if (isMatchedType && !(def.tempStatus?.dynamax > 0) && !(def.abil?.name === "정신력" && noTggAtk) && !isEffectMiss(95, atkPokemon)) {
          def.turn.fullDeath = true;
        }
      }

      // [증강: 날려버린다] 지정 타입 포켓몬 공격 시 70% 확률로 강제 교체 (드래곤테일과 동일)
      const blowAwayAug = atkPokemon.augments?.find((a) => a && a.id === "blowAway");
      if (blowAwayAug && !def.faint && battle[battle.turn.def] === def && (skill.stype === "atk" || skill.stype === "catk") && !isTargetSubstituteBlocked(battle)) {
        const targetTypes = Array.isArray(blowAwayAug.selectedTypes) ? blowAwayAug.selectedTypes : [];
        const isMatchedType = targetTypes.includes(def.type1) || Boolean(def.type2 && targetTypes.includes(def.type2));
        if (isMatchedType && !(def.tempStatus?.dynamax > 0) && !def.hasAugment?.("dieStanding") && !battle?.duelActive && !battle?.domainExpansionActive && !isEffectMiss(70, atkPokemon)) {
          if (battle.turn.atk === "player" && (battle.npcBench1?.faint !== true || battle.npcBench2?.faint !== true)) {
            enqueue(battle, `[증강 날려버린다] ${def.names("를")} 날려버렸다!`, "augment_blow_away");
            handleForceSwitch(battle, enqueue, "npcBench1", "npcBench2", switchNpc);
          } else if (battle.turn.atk === "npc" && (battle.playerBench1?.faint !== true || battle.playerBench2?.faint !== true)) {
            enqueue(battle, `[증강 날려버린다] ${def.names("를")} 날려버렸다!`, "augment_blow_away");
            handleForceSwitch(battle, enqueue, "playerBench1", "playerBench2", switchPlayerForce);
          }
        }
      }

      // [증강: 파멸의 돌격] 스피드가 3랭크 이상일 때 공격 시 상대를 강제 교체시킬 수 있으면 스피드 3랭크 감소 후 교체
      if (atkPokemon.hasAugment?.("devastatingCharge") && !atkPokemon.faint && def && !def.faint && battle[battle.turn.def] === def && (skill?.stype === "atk" || skill?.stype === "catk") && !isTargetSubstituteBlocked(battle) && (atkPokemon.tempStatus?.rank?.speed ?? 0) >= 3) {
        const canForceSwitch = !(def.tempStatus?.dynamax > 0) && !def.hasAugment?.("dieStanding") && !battle?.duelActive && !battle?.domainExpansionActive;
        if (canForceSwitch && battle.turn.atk === "player" && (battle.npcBench1?.faint !== true || battle.npcBench2?.faint !== true)) {
          atkPokemon.rankUp(battle, enqueue, "speed", -3, "[증강 파멸의 돌격]");
          enqueue(battle, `[증강 파멸의 돌격] ${def.names("를")} 날려버렸다!`, "augment_devastating_charge");
          handleForceSwitch(battle, enqueue, "npcBench1", "npcBench2", switchNpc);
        } else if (canForceSwitch && battle.turn.atk === "npc" && (battle.playerBench1?.faint !== true || battle.playerBench2?.faint !== true)) {
          atkPokemon.rankUp(battle, enqueue, "speed", -3, "[증강 파멸의 돌격]");
          enqueue(battle, `[증강 파멸의 돌격] ${def.names("를")} 날려버렸다!`, "augment_devastating_charge");
          handleForceSwitch(battle, enqueue, "playerBench1", "playerBench2", switchPlayerForce);
        }
      }

      // [증강: 밤의 수확자] 상대를 공격한 턴 스피드가 1랭크 증가 (연속기여도 1회만 적용)
      if (atkPokemon.hasAugment?.("nightHarvester") && !atkPokemon.faint && (skill?.stype === "atk" || skill?.stype === "catk") && (atkPokemon.canRankUp ? atkPokemon.canRankUp("speed", 1) : (atkPokemon.tempStatus?.rank?.speed ?? 0) < 6)) {
        atkPokemon.rankUp(battle, enqueue, "speed", 1, "[증강 밤의 수확자]");
      }

      // [증강: 선천진기] 매 턴 공격 시 최대 HP가 10% 감소 (최대 9회)
      if (atkPokemon.hasAugment?.("seoncheonJingi") && !atkPokemon.faint && (skill?.stype === "atk" || skill?.stype === "catk")) {
        const seoncheonAug = atkPokemon.augments?.find((a) => a && a.id === "seoncheonJingi");
        const usedCount = Number(seoncheonAug?.seoncheonJingiCount || 0);
        if (usedCount < 9) {
          if (seoncheonAug) seoncheonAug.seoncheonJingiCount = usedCount + 1;
          atkPokemon.hp = Math.min(atkPokemon.hp, atkPokemon.maxHp);
          enqueue(battle, `[증강 선천진기] ${atkPokemon.names("는")} 최대 HP가 감소했다!`, "augment_seoncheon_jingi");
        }
      }

      // [증강: 충전참] 기술을 사용할 때마다 에너지 100 충전
      if (atkPokemon.hasAugment?.("chargeCharm") && !atkPokemon.faint) {
        const charmAug = atkPokemon.augments?.find((a) => a && a.id === "chargeCharm");
        if (charmAug) {
          charmAug.chargeEnergy = Number(charmAug.chargeEnergy || 0) + 100;
          enqueue(battle, `[증강 충전참] ${atkPokemon.names("는")} 에너지를 충전했다!`, "augment_charge_charm");
        }
      }

      // [증강: 공격가드] 맨 처음 상대에게 데미지를 입힌 턴에, 해당 데미지(연속기 합산)만큼 아군 전원에게 보호막 부여
      const totalDealt = Number(atkPokemon.turn?.turnDamageGive || 0);
      if (totalDealt > 0 && atkPokemon.hasAugment?.("resonantGuard") && !atkPokemon.faint) {
        const resonantAug = atkPokemon.augments?.find((a) => a && a.id === "resonantGuard");
        const alreadyUsed = Boolean(resonantAug?.resonantGuardUsed ?? atkPokemon.agument?.resonantGuardUsed);
        if (!alreadyUsed) {
          if (resonantAug) resonantAug.resonantGuardUsed = true;
          if (!atkPokemon.agument) atkPokemon.agument = {};
          atkPokemon.agument.resonantGuardUsed = true;
          const allies = atkPokemon.team === "npc" ? [battle?.npc, battle?.npcBench1, battle?.npcBench2] : [battle?.player, battle?.playerBench1, battle?.playerBench2];
          const targets = allies.filter(Boolean);
          let grantedAmount = totalDealt;
          (targets.length > 0 ? targets : [atkPokemon]).forEach((ally) => {
            if (!ally || ally.faint) return;
            const added = ally.addShield?.({
              id: "resonantGuard",
              name: "공격가드",
              amount: totalDealt,
              maxAmount: totalDealt,
              decayPerTurn: 0,
              damageScale: 1,
              accepts: "all",
              source: atkPokemon,
            });
            if (ally === atkPokemon && added?.amount) grantedAmount = added.amount;
          });
          enqueue(battle, `[증강 공격가드] ${atkPokemon.names("는")} 아군 전체에게 ${grantedAmount}의 보호막을 부여했다!`, "augment_resonant_guard");
        }
      }

      // [증강: 빙룡창 트리슈라] 서리 3중첩은 다른 상태이상이 없을 때 3턴 빙결
      const hasTrishula = atkPokemon.hasAugment("trishula");
      if (hasTrishula && !def.faint && (skill.stype === "atk" || skill.stype === "catk") && !isTargetSubstituteBlocked(battle)) {
        const frostStacks = Number(def.tempStatus.trishulaFrost || 0);
        const isFireOrIceType = def.type1 === "불꽃" || def.type2 === "불꽃" || def.type1 === "얼음" || def.type2 === "얼음";
        const isFrozen = Boolean(def.ailment.freeze || def.ailment.freezeBug);
        const canStackFrostOnFrozen = atkPokemon.hasAugment("gungnir") && Number(def.ailment.freeze) > 0 && !def.ailment.freezeBug;
        if (!isFireOrIceType && (!isFrozen || canStackFrostOnFrozen)) {
          if (isAilmentCheck(def)) {
            if (canStackFrostOnFrozen && frostStacks >= 2) {
              def.tempStatus.trishulaFrost = 0;
              applyAilment("얼음", battle, battle.turn.def, enqueue, `[증강 빙룡창 트리슈라] ${def.names("는")} 한층 더 깊게 얼어붙었다!`, null, { freezeDuration: 3 });
            } else if (frostStacks < 3) {
              def.tempStatus.trishulaFrost = frostStacks + 1;
              enqueue(battle, `[증강 빙룡창 트리슈라] ${def.names("는")} 서리가 쌓여 움직임이 둔해졌다!`, "augment_trishula_frost");
            }
          } else if (frostStacks >= 2) {
            // 상태이상이 없으면 스택이 쌓이고 3스택 이상이면 스택 초기화 후 3턴간 얼어붙음
            def.tempStatus.trishulaFrost = 0;
            applyAilment("얼음", battle, battle.turn.def, enqueue, `[증강 빙룡창 트리슈라] ${def.names("는")} 서리가 쌓여 얼어붙었다!`, null, { freezeDuration: 3 });
          } else {
            def.tempStatus.trishulaFrost = frostStacks + 1;
            enqueue(battle, `[증강 빙룡창 트리슈라] ${def.names("는")} 서리가 쌓여 움직임이 둔해졌다!`, "augment_trishula_frost");
          }
        }
      }

      // [증강: 빙룡창 궁니르] 공격 시 30% 확률로 상대를 얼림 (서리지대 시 39%)
      const hasGungnir = atkPokemon.hasAugment("gungnir");
      if (hasGungnir && !def.faint && (skill.stype === "atk" || skill.stype === "catk") && !isTargetSubstituteBlocked(battle)) {
        if (Math.random() < 0.3 * freezeZoneMult) {
          applyAilment("얼음", battle, battle.turn.def, enqueue, `[증강 빙룡창 궁니르] ${def.names("는")} 얼어붙었다!`);
        }
      }

      // [증강: 화염의 카타나] 공격 시 상대에게 화상을 입힘
      const hasFlamingKatana = atkPokemon.hasAugment("flamingKatana");
      if (hasFlamingKatana && !def.faint && (skill.stype === "atk" || skill.stype === "catk") && !isTargetSubstituteBlocked(battle)) {
        applyAilment("화상", battle, battle.turn.def, enqueue, `[증강 화염의 카타나] ${def.names("는")} 화상을 입었다!`);
      }

      // [증강: 타오르는 천 개의 태양] 공격 시 상대에게 화상을 입힘
      const hasAThousandBlazingSuns = atkPokemon.hasAugment("aThousandBlazingSuns");
      if (hasAThousandBlazingSuns && !def.faint && (skill.stype === "atk" || skill.stype === "catk") && !isTargetSubstituteBlocked(battle)) {
        applyAilment("화상", battle, battle.turn.def, enqueue, `[증강 타오르는 천 개의 태양] ${def.names("는")} 화상을 입었다!`);
      }

      // [증강: 무형지독 / 고독] 공격 시 상대를 독 상태로 만듦
      const hasMuhyeongjidok = atkPokemon.hasAugment("muhyeongjidok");
      const hasGodok = atkPokemon.hasAugment("godok");
      if ((hasMuhyeongjidok || hasGodok) && (skill.stype === "atk" || skill.stype === "catk")) {
        if (!def.faint && !isTargetSubstituteBlocked(battle)) {
          const tag = hasMuhyeongjidok ? "무형지독" : "고독";
          applyAilment("독", battle, battle.turn.def, enqueue, `[증강 ${tag}] ${def.names("는")} 독에 걸렸다!`);
        }
      }

      if (atkPokemon.item === "생명의구슬") {
        if (skill.stype === "atk" || skill.stype === "catk") {
          const text = `[아이템 생명의구슬] ${atkPokemon.name}의 생명이 조금 깎였다!`;
          atkPokemon.getDamage(battle, enqueue, atkPokemon.maxHp / 10, text);
        }
      }

      if (atkPokemon.hasAugment?.("limiterRemoval") && !atkPokemon.faint) {
        if (skill.stype === "atk" || skill.stype === "catk") {
          const text = `[증강 리미터 해제] ${atkPokemon.names("는")} 반동으로 데미지를 입었다!`;
          atkPokemon.getDamage(battle, enqueue, Math.max(1, Math.floor(atkPokemon.maxHp * 0.45)), text);
        }
      }

      if (atkPokemon.hasAugment?.("jeabongchim") && !atkPokemon.faint) {
        if (skill.stype === "atk" || skill.stype === "catk") {
          const aug = atkPokemon.augments?.find((a) => a && a.id === "jeabongchim");
          const pct = Number(atkPokemon.jeabongchimRecoilPct ?? aug?.jeabongchimRecoilPct ?? 40);
          const text = `[증강 제아봉침] ${atkPokemon.names("는")} 반동으로 데미지를 입었다!`;
          atkPokemon.getDamage(battle, enqueue, Math.max(1, Math.floor((atkPokemon.maxHp * pct) / 100)), text);
        }
      }

      if (def.ailment.freeze && !def.faint) {
        // 얼음치료와 상태이상 부여 이벤트가 동시에 있으면 상태이상 부여가 먼저 발생한다
        // => 상태이상 부여가 실패하고 얼음이 녹아 상태이상이 없는 상태가 된다
        // 상대가 대타출동이면 적용 안될것같긴 한데 얼음+대타출동이 동시에 안될듯?
        const meltSkills = ["열탕", "스팀버스트", "열사의대지", "휘적휘적포", "하이드로스팀"]; //불꽃 타입이 아니지만 얼음을 녹이는 기술들
        if (skill.type === "불꽃" || meltSkills.includes(skill.name)) {
          let freezeCureText = def.name + "의 얼음이 녹았다!";
          def.ailment.freeze = null;
          enqueue(battle, freezeCureText, "eff_thaw_hit");
        }
      }

      // 길동무 발동 (반동 데미지, 생명의구슬, 필드 효과 등이 처리된 후 발동)
      if (battle?.turn?.destinyBondUser) {
        const userName = battle.turn.destinyBondUser;
        battle.turn.destinyBondUser = null;
        if (!atkPokemon.faint) {
          enqueue(battle, userName + ` ${atkPokemon.names("를")} 길동무로 삼았다!`, "eff_destiny_bond_ko");
          const endureResult = checkPassiveEndure(atkPokemon);
          if (endureResult) {
            enqueue(battle, endureResult.endureText, endureResult.endureKey);
            return;
          }
          atkPokemon.handleFaint(battle, enqueue);
        }
      }
    },

    필드파괴: (battle, enqueue, skillEffect) => {
      if (battle.field?.terrain) {
        battle.field.terrain.destroyTerrain(battle, enqueue); //안에 enqueue 있음
      }
    },

    랭크변화: (battle, enqueue, skillEffect) => {
      if (isEffectMiss(skillEffect.probability, battle?.[battle?.turn?.atk])) {
        return;
      }

      if (skillEffect.target === "def" && isTargetSubstituteBlocked(battle)) {
        // 암석봉인으로 대타출동을 깨도 랭크다운은 적용되지 않는다.
        // 싫은소리 같은 변화기는 애초에 skillCheck에서 막히므로 "실패했다" 텍스트 안띄워도 됨
        return;
      }

      const target = battle.turn[skillEffect.target];
      const targetPokemon = battle[target];
      if (targetPokemon.faint) {
        return;
      }

      targetPokemon.rankUp(battle, enqueue, skillEffect.stat, skillEffect.value, null, skillEffect.target === "def", battle[battle.turn?.atk].abil?.feature?.tgg);
    },

    랭크다수변화: (battle, enqueue, skillEffect) => {
      if (isEffectMiss(skillEffect.probability, battle?.[battle?.turn?.atk])) {
        return;
      }

      if (skillEffect.target === "def" && isTargetSubstituteBlocked(battle)) {
        return;
      }

      const target = battle.turn[skillEffect.target];
      const targetPokemon = battle[target];
      if (targetPokemon.faint) {
        return;
      }

      const atkPokemon = battle[battle.turn?.atk];
      const isMoldBreaker = skillEffect.target === "def" && Boolean(atkPokemon?.abil?.feature?.tgg || atkPokemon?.abil?.name === "틀깨기" || atkPokemon?.abil?.name === "테라볼티지" || atkPokemon?.abil?.name === "터보블레이즈");

      targetPokemon.rankUpMulti(battle, enqueue, skillEffect.stats, null, skillEffect.target === "def", isMoldBreaker);
    },

    화상: (battle, enqueue, skillEffect) => {
      const atkPokemon = battle[battle.turn?.atk];
      const chiliMult = atkPokemon?.hasAugment?.("grandmasChiliOil") ? 5 : 1;
      const prob = Math.min(100, (skillEffect.probability || 10) * chiliMult);
      if (isEffectMiss(prob, battle?.[battle?.turn?.atk])) {
        return;
      }
      if (isTargetSubstituteBlocked(battle)) {
        return;
      }
      applyAilment("화상", battle, battle.turn.def, enqueue);
    },
    독: (battle, enqueue, skillEffect) => {
      if (isEffectMiss(skillEffect.probability, battle?.[battle?.turn?.atk])) {
        return;
      }
      if (isTargetSubstituteBlocked(battle)) {
        return;
      }
      applyAilment("독", battle, battle.turn.def, enqueue);
    },
    맹독: (battle, enqueue, skillEffect) => {
      if (isEffectMiss(skillEffect.probability, battle?.[battle?.turn?.atk])) {
        return;
      }
      if (isTargetSubstituteBlocked(battle)) {
        return;
      }
      applyAilment("맹독", battle, battle.turn.def, enqueue);
    },

    마비: (battle, enqueue, skillEffect) => {
      if (isEffectMiss(skillEffect.probability, battle?.[battle?.turn?.atk])) {
        return;
      }
      if (isTargetSubstituteBlocked(battle)) {
        return;
      }
      applyAilment("마비", battle, battle.turn.def, enqueue);
    },
    얼음: (battle, enqueue, skillEffect) => {
      const freezeMult = battle?.field?.[battle?.turn?.def]?.frostZone ? 1.3 : 1;
      const prob = skillEffect.probability !== undefined && skillEffect.probability !== null ? Math.min(100, Number(skillEffect.probability) * freezeMult) : skillEffect.probability;
      if (isEffectMiss(prob, battle?.[battle?.turn?.atk])) {
        return;
      }
      if (isTargetSubstituteBlocked(battle)) {
        return;
      }
      applyAilment("얼음", battle, battle.turn.def, enqueue);
    },
    freezeBug: (battle, enqueue, skillEffect) => {
      const freezeMult = battle?.field?.[battle?.turn?.def]?.frostZone ? 1.3 : 1;
      const prob = skillEffect.probability !== undefined && skillEffect.probability !== null ? Math.min(100, Number(skillEffect.probability) * freezeMult) : skillEffect.probability;
      if (isEffectMiss(prob, battle?.[battle?.turn?.atk])) {
        return;
      }
      if (isTargetSubstituteBlocked(battle)) {
        return;
      }
      applyAilment("freezeBug", battle, battle.turn.def, enqueue);
    },
    잠듦: (battle, enqueue, skillEffect) => {
      if (isEffectMiss(skillEffect.probability, battle?.[battle?.turn?.atk])) {
        return;
      }
      if (isTargetSubstituteBlocked(battle)) {
        return;
      }
      applyAilment("잠듦", battle, battle.turn.def, enqueue);
    },
    화상치료: (battle, enqueue, skillEffect) => {
      if (isTargetSubstituteBlocked(battle)) {
        return;
      }
      const def = battle[battle.turn.def];
      if (def.ailment.burn && !def.faint && !def.hasAugment?.("iWillBecomeFirePunch")) {
        def.ailment.burn = null;
        enqueue(battle, def.name + "의 화상이 나았다!", "eff_cure_burn");
      }
    },
    트라이어택: (battle, enqueue, skillEffect) => {
      // 20% 확률로 상태이상을 걸고,
      // 상태이상이 걸릴때 각각 33% 확률로 화상 마비 얼음중 하나가 결정
      const atkPokemon = battle[battle.turn?.atk];
      const chiliMult = atkPokemon?.hasAugment?.("grandmasChiliOil") ? 5 : 1;
      const prob = Math.min(100, (skillEffect.probability || 20) * chiliMult);
      if (isEffectMiss(prob, battle?.[battle?.turn?.atk])) {
        return;
      }
      if (isTargetSubstituteBlocked(battle)) {
        return;
      }
      const r = Math.random();
      if (r < 1 / 3) applyAilment("얼음", battle, battle.turn.def, enqueue);
      else if (r < 2 / 3) applyAilment("마비", battle, battle.turn.def, enqueue);
      else return applyAilment("화상", battle, battle.turn.def, enqueue);
    },
    페이탈클로: (battle, enqueue, skillEffect) => {
      // 50% 확률로 상태이상을 걸고,
      // 상태이상이 걸릴때 각각 33% 확률로 독 마비 잠듦 중 하나가 결정
      if (isEffectMiss(skillEffect.probability, battle?.[battle?.turn?.atk])) {
        return;
      }
      if (isTargetSubstituteBlocked(battle)) {
        return;
      }
      const r = Math.random();
      if (r < 1 / 3) applyAilment("독", battle, battle.turn.def, enqueue);
      else if (r < 2 / 3) applyAilment("마비", battle, battle.turn.def, enqueue);
      else return applyAilment("잠듦", battle, battle.turn.def, enqueue);
    },
    혼란: (battle, enqueue, skillEffect) => {
      if (isEffectMiss(skillEffect.probability, battle?.[battle?.turn?.atk])) {
        return;
      }
      if (isTargetSubstituteBlocked(battle)) {
        return;
      }
      applyAilment("혼란", battle, battle.turn.def, enqueue);
    },
    풀죽음: (battle, enqueue, skillEffect) => {
      let atk = battle[battle.turn.atk];
      let def = battle[battle.turn.def];
      const noTggAtk = !atk.abil?.feature?.tgg;
      if (def.tempStatus?.dynamax > 0) {
        return;
      }
      if (def.abil?.name === "정신력" && noTggAtk) {
        return;
      }
      if (isTargetSubstituteBlocked(battle)) {
        return;
      }
      if (isEffectMiss(skillEffect.probability, battle?.[battle?.turn?.atk])) {
        return;
      }
      def.turn.fullDeath = true;
    },
    빗나감패널티: (battle, enqueue, skillEffect) => {
      let atkPokemon = battle[battle.turn.atk];
      if (atkPokemon.turn.jumpKickFail) {
        const text = atkPokemon.names("는") + " 의욕이 넘쳐 땅에 부딪쳤다!";
        atkPokemon.getDamage(battle, enqueue, atkPokemon.maxHp / 2, text);
      }
    },
    회복: (battle, enqueue, skillEffect) => {
      const skillUser = battle[battle.turn.atk];
      const hp = skillUser.maxHp;
      skillUser.recover(battle, Math.floor(hp / 2), enqueue);
    },
    반전술식: (battle, enqueue) => {
      const targets = [battle.player, battle.npc].filter((p) => p && !p.faint && p.hp > 0);
      if (targets.length === 0) return;
      const faintTargets = [];
      targets.forEach((poke) => {
        const invertedHp = Math.max(0, Math.floor((poke.maxHp || 0) - (poke.hp || 0)));
        poke.hp = invertedHp;
        if (invertedHp <= 0) {
          poke.hp = 0;
          faintTargets.push(poke);
        }
      });
      enqueue(battle, "필드 위 포켓몬들의 HP가 반전되었다!", "eff_reverse_cursed_technique");
      faintTargets.forEach((poke) => {
        poke.handleFaint?.(battle, enqueue);
      });
    },
    아침햇살: (battle, enqueue, skillEffect) => {
      const skillUser = battle[battle.turn.atk];
      const hp = skillUser.maxHp;
      let value = hp / 2;
      if (battle.isSunny) {
        value = (hp * 2) / 3;
      } else if (battle.isRainy || battle.isSandstorm || battle.isSnow) {
        value = hp / 4;
      } else {
        value = hp / 2;
      }
      skillUser.recover(battle, Math.floor(value), enqueue);
    },
    날개쉬기: (battle, enqueue, skillEffect) => {
      const pokemon = battle[battle.turn.atk];
      if (pokemon.type1 !== "비행" && pokemon.type2 !== "비행") {
        return;
      }
      pokemon.turn.roost = true;
      if (pokemon.type1 === "비행") {
        if (pokemon.type2 !== null) {
          pokemon.type1 = null;
          // 비행 전기 -> 비행
        }
        if (pokemon.type2 === null) {
          pokemon.type1 = "노말";
          // 비행 -> 노말
        }
      } else if (pokemon.type2 === "비행") {
        if (pokemon.type1 !== null) {
          pokemon.type2 = null;
        }
        if (pokemon.type1 === null) {
          // 불가능하긴한데 일단 넣음
          pokemon.type2 = "노말";
        }
      }
    },
    탁떨: (battle, enqueue, skillEffect) => {
      if (isTargetSubstituteBlocked(battle)) {
        return;
      }
      const def = battle[battle.turn.def];
      const itemName = def.item;

      if (itemName !== null && !noNullItem.includes(itemName)) {
        // 대부분 아이템이 발동하고 떨어진다 (ex: 기합의띠)
        // 울멧이나 철가시로 공격자가 기절하면 아이템은 떨구지 못한다
        // 약보 : 추가뎀은 무조건 적용. 악타입 약점이면 아이템이 써지고 아니면 떨어진다
        // 탈출버튼, 레드카드, 나무열매 : 발동하지 않고 떨어진다
        def.consumeItem();
        if (def.abil?.name !== "무아지경") {
          def.tempStatus.onlySkill = null; // 구애 시리즈로 고정된 스킬
        }
        enqueue(battle, def.name + "의 " + josa(`${itemName}#{를} `) + "탁 쳐서 떨구었다!", "eff_knock_off");
      }
    },
    유턴: (battle, enqueue, skillEffect) => {
      if (battle[battle.turn.atk]?.hasAugment?.("dieStanding") || battle?.duelActive || battle?.domainExpansionActive) return;
      if (battle.turn.atk === "player") {
        // 플레이어가 유턴을 사용한 경우
        const faint1 = battle.playerBench1.faint;
        const faint2 = battle.playerBench2.faint;
        if (faint1 && faint2) {
          //둘다 기절헀으면 생략
        } else {
          if (skillEffect?.switchBuff === "concussionPunch" && battle.field?.player) {
            battle.field.player.concussionPunch = true;
          }
          if (!faint1 && faint2) {
            // 첫번째 포켓몬만 기절하지 않은 경우
            switchPlayer(battle, "playerBench1", enqueue);
          } else if (faint1 && !faint2) {
            switchPlayer(battle, "playerBench2", enqueue);
          } else {
            // 둘다 기절하지 않았으면 교체 화면을 보여준다
            battle.turn.switchBySkill = true;
            // battlStart.js에서 이를 기준으로 함수를 끊고
            // battleScrren.js에서 useEffect(setBottom("switchBySkill"))으로 교체화면을 띄운다

            battle.turn.textFreeze = true; // 텍스트가 넘어가지 않게 처리
            enqueue(battle, "누구로 교체할까?", "eff_uturn_prompt", {
              allowAct: true, // 교체 가능하게
              bottomMode: "switchBySkill",
              waitInput: true,
            });
          }
        }
      } else if (battle.turn.atk === "npc") {
        const npcCanSwitch = Boolean((battle.npcBench1 && !battle.npcBench1.faint) || (battle.npcBench2 && !battle.npcBench2.faint));
        if (npcCanSwitch && skillEffect?.switchBuff === "concussionPunch" && battle.field?.npc) {
          battle.field.npc.concussionPunch = true;
        }
        switchNpcAuto(battle, enqueue);
      }
    },
    배턴터치: (battle, enqueue, skillEffect) => {
      if (battle[battle.turn.atk]?.hasAugment?.("dieStanding") || battle?.duelActive || battle?.domainExpansionActive) return;
      if (battle.turn.atk === "player") {
        const faint1 = battle.playerBench1.faint;
        const faint2 = battle.playerBench2.faint;
        if (faint1 && faint2) {
          // 둘 다 기절했으면 생략
          // skillCheck에서 체크하니까 그럴 일 없긴 한데 일단 추가
        } else if (!faint1 && faint2) {
          switchPlayer(battle, "playerBench1", enqueue, { batonPass: true });
        } else if (faint1 && !faint2) {
          switchPlayer(battle, "playerBench2", enqueue, { batonPass: true });
        } else {
          battle.turn.switchBySkill = true;
          battle.turn.batonPass = true;
          battle.turn.textFreeze = true;
          enqueue(battle, "누구로 교체할까?", "eff_baton_prompt", {
            allowAct: true,
            bottomMode: "switchBySkill",
            waitInput: true,
          });
        }
      } else if (battle.turn.atk === "npc") {
        switchNpcAuto(battle, enqueue, { batonPass: true });
      }
    },
    반동: (battle, enqueue, skillEffect) => {
      let atkPokemon = battle[battle.turn.atk];
      if (atkPokemon.abil?.name === "돌머리") return;
      const text = atkPokemon.names("는") + " 반동으로 데미지를 입었다!";
      const ratio = skillEffect?.ratio || 3;
      atkPokemon.getDamage(battle, enqueue, atkPokemon.turn.recentDamageGive / ratio, text);
    },
    발버둥반동: (battle, enqueue, skillEffect) => {
      let atkPokemon = battle[battle.turn.atk];
      const text = atkPokemon.names("는") + " 반동으로 데미지를 입었다!";
      atkPokemon.getDamage(battle, enqueue, atkPokemon.maxHp / 4, text);
    },
    하품: (battle, enqueue, skillEffect) => {
      const def = battle[battle.turn.def];
      def.tempStatus.hapum = 1;
      enqueue(battle, `${def.name}의 졸음을 유도했다!`, "eff_yawn_apply");
    },
    소리기술금지: (battle, enqueue, skillEffect) => {
      if (isTargetSubstituteBlocked(battle)) {
        return;
      }
      const def = battle[battle.turn.def];
      if (!def.faint) {
        def.tempStatus.noSound = 2;
        enqueue(battle, def.names("는") + " 한동안 소리 기술을 사용할 수 없게 됐다!", "eff_throat_chop");
      }
    },
    회복봉인: (battle, enqueue, skillEffect) => {
      if (isTargetSubstituteBlocked(battle)) {
        return;
      }
      const def = battle[battle.turn.def];
      if (!def || def.faint) return;
      if (def.tempStatus.healBlock === "ready" || def.tempStatus.healBlock === null) {
        enqueue(battle, def.names("는") + " 회복 동작을 봉인당했다!", "eff_heal_block");
        def.tempStatus.healBlock = 2;
      }
    },
    방어: (battle, enqueue, skillEffect) => {
      // 방어 성공 여부는 skillRequirement에서 처리
      const skillUser = battle[battle.turn.atk];
      skillUser.turn.protect = true;
      enqueue(battle, skillUser.names("는") + " 방어 태세에 들어갔다!", "eff_protect");
    },
    니들가드: (battle, enqueue, skillEffect) => {
      const skillUser = battle[battle.turn.atk];
      skillUser.turn.protect = true;
      skillUser.turn.spikyShield = true;
      enqueue(battle, skillUser.names("는") + " 방어 태세에 들어갔다!", "eff_spiky_shield");
    },
    드레인실드: (battle, enqueue, skillEffect) => {
      const skillUser = battle[battle.turn.atk];
      skillUser.turn.protect = true;
      skillUser.turn.drainShield = true;
      enqueue(battle, skillUser.names("는") + " 방어 태세에 들어갔다!", "eff_drain_shield");
    },
    불굴의방패: (battle, enqueue, skillEffect) => {
      const skillUser = battle[battle.turn.atk];
      skillUser.turn.protect = true;
      skillUser.turn.unbreakableShield = true;
      enqueue(battle, skillUser.names("는") + " 방어 태세에 들어갔다!", "eff_unbreakable_shield");
    },
    방패돌격: (battle, enqueue, skillEffect) => {
      const skillUser = battle[battle.turn.atk];
      skillUser.turn.protect = true;
      skillUser.turn.shieldAssault = true;
      enqueue(battle, skillUser.names("는") + " 방어 태세에 들어갔다!", "eff_shield_assault");
    },
    킹실드: (battle, enqueue, skillEffect) => {
      const skillUser = battle[battle.turn.atk];
      skillUser.turn.protect = true;
      skillUser.turn.kingsShield = true;
      enqueue(battle, skillUser.names("는") + " 방어 태세에 들어갔다!", "eff_kings_shield");
    },
    다이윌: (battle, enqueue, skillEffect) => {
      const skillUser = battle[battle.turn.atk];
      skillUser.turn.protect = true;
      skillUser.turn.maxGuard = true;
      enqueue(battle, skillUser.names("는") + " 방어 태세에 들어갔다!", "eff_max_guard");
    },

    스텔스록: (battle, enqueue, skillEffect) => {
      const def = battle.turn.def;
      const field = battle.field[def];
      field.sRock = true;
      const sRockText = def === "npc" ? "상대의 주변에 뾰족한 바위가 떠다니기 시작했다!" : "아군의 주변에 뾰족한 바위가 떠다니기 시작했다!";
      enqueue(battle, sRockText, "eff_srock_set");
    },

    암석액스: (battle, enqueue, skillEffect) => {
      const def = battle.turn.def;
      const field = battle.field[def];
      if (!field.sRock) {
        field.sRock = true;
        const text = def === "npc" ? "상대의 주변에 뾰족한 바위가 떠다니기 시작했다!" : "아군의 주변에 뾰족한 바위가 떠다니기 시작했다!";
        enqueue(battle, text, "eff_stone_axe_srock");
      }
    },

    독압정: (battle, enqueue, skillEffect) => {
      const def = battle.turn.def;
      const field = battle.field[def];
      if (!field.poisonSpikes) {
        field.poisonSpikes = 1; // 독압정
        const sRockText = def === "npc" ? "상대의 발밑에 독압정이 뿌려졌다!" : "아군의 발밑에 독압정이 뿌려졌다!";
        enqueue(battle, sRockText, "eff_tspikes_1");
      } else if (field.poisonSpikes === 1) {
        field.poisonSpikes = 2; // 맹독압정
        const sRockText = def === "npc" ? "상대의 발밑에 맹독압정이 뿌려졌다!" : "아군의 발밑에 맹독압정이 뿌려졌다!";
        enqueue(battle, sRockText, "eff_tspikes_2");
      }
    },

    압정뿌리기: (battle, enqueue, skillEffect) => {
      // 최대 3번까지 쌓인다 (압정뿌리기는 skillFailCheck에서 3겹 시 실패 처리, 비검천중파는 3겹 시 무시)
      const def = battle.turn.def;
      const field = battle.field[def];
      if ((field.spikes || 0) >= 3) return;
      field.spikes = (field.spikes || 0) + 1;
      const text = def === "npc" ? "상대의 발밑에 압정이 뿌려졌다!" : "아군의 발밑에 압정이 뿌려졌다!";
      enqueue(battle, text, "eff_spikes_set");
    },

    끈적끈적네트: (battle, enqueue, skillEffect) => {
      const def = battle.turn.def;
      const field = battle.field[def];
      field.stickyWeb = true;
      const text = def === "npc" ? "상대의 발밑에 끈적끈적네트가 펼쳐졌다!" : "아군의 발밑에 끈적끈적네트가 펼쳐졌다!";
      enqueue(battle, text, "eff_web_set");
    },

    강제교체: (battle, enqueue, skillEffect) => {
      const defPokemon = battle[battle.turn.def];
      const skill = battle[battle.turn.atk]?.turn?.useSkill;
      if (defPokemon.faint) return; // 드래곤테일로 상대를 기절시킨 경우 강제교체 발동하지 않음
      if (defPokemon.tempStatus?.dynamax > 0) return; // 다이맥스 포켓몬은 강제교체 면역
      if (defPokemon.hasAugment?.("dieStanding") || battle?.duelActive || battle?.domainExpansionActive) return; // 엎드려 살지 마라 / 일기토 / 영역전개: 교체 불가
      if ((skill?.stype === "atk" || skill?.stype === "catk") && isTargetSubstituteBlocked(battle)) return;
      // 날려버리기, 울부짖기는 대타를 뚫지만 드래곤테일은 뚫지 못한다

      if (battle.turn.atk === "player") {
        // 플레이어가 강제교체 기술 사용시 NPC가 교체됨
        handleForceSwitch(battle, enqueue, "npcBench1", "npcBench2", switchNpc);
      } else if (battle.turn.atk === "npc") {
        // NPC가 강제교체 기술 사용시 플레이어가 교체됨
        handleForceSwitch(battle, enqueue, "playerBench1", "playerBench2", switchPlayerForce);
      }
    },

    도발: (battle, enqueue, skillEffect) => {
      const def = battle.turn.def;
      const defPokemon = battle[def];
      let num = 4;
      if (battle.turn.fastActUser === battle.turn.atk || !battle[battle.turn.fastActUser].turn.useSkill) {
        // 선도발을 썼거나 교체해서 나온 상대방이 도발을 맞은 경우 (그 턴 포함 3턴)
        num = 3;
      }
      // 후도발의 경우 그 다음턴 부터 3턴 (도발은 3'턴'이 아닌 3'회' 적의 변화기를 막는다)
      defPokemon.tempStatus.taunt = num;
      enqueue(battle, defPokemon.names("는") + " 도발에 넘어가 버렸다!", "eff_taunt_apply");
    },

    트릭: (battle, enqueue, skillEffect) => {
      const def = battle[battle.turn.def];
      const atk = battle[battle.turn.atk];

      // 아이템 교환
      [atk.item, def.item] = [def.item, atk.item];

      // 구애 시리즈로 고정된 스킬 초기화
      if (atk.abil?.name !== "무아지경") atk.tempStatus.onlySkill = null;
      if (def.abil?.name !== "무아지경") def.tempStatus.onlySkill = null;
      enqueue(battle, atk.names("는") + " 서로의 도구를 교체했다!", "eff_trick_swap");
    },

    트릭룸: (battle, enqueue, skillEffect) => {
      battle.field.room.handleTrickRoom(battle, enqueue);
    },

    자동: (battle, enqueue, skillEffect) => {
      // 역린
      const atk = battle[battle.turn.atk];
      if (atk.tempStatus.disable && atk.tempStatus.disable === atk.turn?.useSkill?.name) {
        atk.auto = null;
        atk.autoSN = null;
        return;
      }
      if (atk.auto !== null) {
        return;
      }
      atk.auto = Math.random() < 0.5 ? 2 : 3;
      atk.autoSN = battle[battle.turn.atk].turn.choice;
    },

    반동휴식: (battle, enqueue, skillEffect) => {
      let atkPokemon = battle[battle.turn.atk];
      let defPokemon = battle[battle.turn.def];
      const usedSkill = atkPokemon?.turn?.useSkill;
      if ((atkPokemon?.hasAugment?.("lostTechnologyHyperBeam") && usedSkill?.name === "파괴광선" && defPokemon?.faint) || (usedSkill?.name === "에네르기파" && defPokemon?.faint)) {
        return;
      }
      atkPokemon.recharge = true;
      atkPokemon.autoSN = battle[battle.turn.atk].turn.choice;
    },

    씨뿌리기: (battle, enqueue, skillEffect) => {
      const def = battle.turn.def;
      const defPokemon = battle[def];
      defPokemon.tempStatus.seed = true;
      enqueue(battle, defPokemon.name + "에게 씨앗을 심었다!", "eff_seed_apply");
    },
    용의일격: (battle, enqueue) => {
      const defSide = battle.turn.def;
      const sideField = battle.field?.[defSide];
      if (!sideField) return;
      sideField.dragonStrikeTurns = 11;
      const sideLabel = defSide === "npc" ? "상대" : "아군";
      enqueue(battle, `${sideLabel} 필드에 용의 영혼을 발사했다!`, "eff_dragon_strike_apply");
    },
    화학물질투여: (battle, enqueue) => {
      const atkPokemon = battle[battle.turn.atk];
      if (!atkPokemon || atkPokemon.faint || atkPokemon.hp <= 0) return;
      if (!atkPokemon.tempStatus) atkPokemon.tempStatus = {};
      const missingHp = Math.max(0, Math.floor((atkPokemon.maxHp || 0) - (atkPokemon.hp || 0)));
      if (missingHp > 0) {
        atkPokemon.tempStatus.chemicalDosageBonusHp = Number(atkPokemon.tempStatus.chemicalDosageBonusHp || 0) + missingHp;
        atkPokemon.recover(battle, missingHp, enqueue, `${atkPokemon.names("는")} 화학 물질을 투여했다!`);
      } else {
        enqueue(battle, `${atkPokemon.names("는")} 화학 물질을 투여했다!`, "eff_chemical_dosage");
      }
      atkPokemon.tempStatus.chemicalDosageTurns = 3;
    },
    지진의파편: (battle, enqueue) => {
      const atkPokemon = battle[battle.turn.atk];
      const defPokemon = battle[battle.turn.def];
      if (!atkPokemon || !defPokemon || atkPokemon.faint || defPokemon.faint) return;
      if (isTargetSubstituteBlocked(battle)) return;
      const defBaseSpeed = speedCalculate(defPokemon, null, battle, undefined, null, { ignoreSeismicShard: true });
      const stolenSpeed = Math.max(1, Math.floor(defBaseSpeed * 0.3));
      defPokemon.tempStatus.seismicShardLost = stolenSpeed;
      defPokemon.tempStatus.seismicShardLostTurns = 3;
      atkPokemon.tempStatus.seismicShardGained = stolenSpeed;
      atkPokemon.tempStatus.seismicShardGainedTurns = 3;
      enqueue(battle, `${defPokemon.name}는 둔화됐다!`, "eff_seismic_shard_steal");
    },
    타임룰렛: (battle, enqueue) => {
      const side = Math.random() < 0.5 ? "player" : "npc";
      const faintPoke = side === "npc" ? battle.npc : battle.player;
      enqueue(battle, "시간의 마술사가 타임룰렛을 돌린다!", "eff_time_roulette_spin", {
        isTimeRoulette: true,
        timeRouletteSide: side,
      });
      if (faintPoke) {
        faintPoke.hp = 0;
        faintPoke.handleFaint?.(battle, enqueue);
      }
    },
    배북: (battle, enqueue, skillEffect) => {
      const atk = battle.turn.atk;
      const atkPokemon = battle[atk];
      const needHp = Math.floor(atkPokemon.maxHp / 2);

      atkPokemon.getDamage(battle, enqueue, needHp, `${atkPokemon.names("는")} 체력을 깎아 파워를 최대로 올렸다!`);
      atkPokemon.rankUp(battle, enqueue, "atk", 12);
    },
    대타출동: (battle, enqueue, skillEffect) => {
      const atk = battle.turn.atk;
      const atkPokemon = battle[atk];
      const needHp = Math.floor(atkPokemon.maxHp / 4);

      atkPokemon.tempStatus.substitute = true;
      atkPokemon.tempStatus.substituteHp = needHp;
      atkPokemon.turn.substitute = true;
      atkPokemon.getDamage(battle, enqueue, needHp, atkPokemon.name + "의 대타가 나타났다!");
    },

    전자부유: (battle, enqueue) => {
      const atkPokemon = battle[battle.turn.atk];
      atkPokemon.tempStatus.magnetRise = 5;
      enqueue(battle, `${atkPokemon.names("은")} 전자력으로 공중에 떴다!`, "eff_magnet_rise");
    },

    스핀: (battle, enqueue, skillEffect) => {
      const atk = battle[battle.turn.atk];
      const field = battle.field[battle.turn.atk];
      const hazardRemoved = Boolean(field?.clearHazards?.());
      if (hazardRemoved) {
        enqueue(battle, atk.names("는") + " 자신의 필드를 정리했다!", "eff_spin_hazard");
      }
      if (atk.tempStatus.seed) {
        //씨뿌리기 제거
        atk.tempStatus.seed = null;
        enqueue(battle, atk.names("는") + " 씨뿌리기에서 벗어났다!", "eff_spin_seed");
      }
      if (atk.tempStatus.switchLock) {
        let skillName = atk.tempStatus.switchLock;
        //교체불가 제거
        atk.tempStatus.switchLock = null;
        atk.tempStatus.switchLockTurnRemain = null;
        enqueue(battle, atk.names("는") + " " + skillName + "에서 벗어났다!", "eff_spin_trap");
      }
    },

    흡수: (battle, enqueue, skillEffect) => {
      if (typeof skillEffect.ratio !== "number") {
        console.error("흡수 비율 없음");
      }

      //풀피면 체력 회복 안되고 -> 생구 터짐
      let atk = battle[battle.turn.atk];
      const def = battle[battle.turn.def];
      const text = josa(`${def.name}#{으로}`) + "부터 체력을 흡수했다!";

      if (atk.hp !== atk.maxHp) {
        const ratio = skillEffect.ratio;
        atk.recover(battle, Math.floor(atk.turn.recentDamageGive * ratio), enqueue, text);
      }
    },

    구속: (battle, enqueue, skillEffect) => {
      if (isTargetSubstituteBlocked(battle)) {
        return;
      }
      const def = battle[battle.turn.def];
      if (def.tempStatus.switchLock === null && !def.faint) {
        def.tempStatus.switchLock = skillEffect.skillName;
        def.tempStatus.switchLockTurnRemain = Math.random() < 0.5 ? 4 : 5;
        //4~5턴인데 확률은 모르겠음
        enqueue(battle, def.names("는") + " " + skillEffect.text, "eff_trap_apply");
      }
    },

    능력치초기화: (battle, enqueue, skillEffect) => {
      // 능력치 변화가 없어도 발동은 된다
      const skill = battle[battle.turn.atk]?.turn?.useSkill;
      if ((skill?.stype === "atk" || skill?.stype === "catk") && isTargetSubstituteBlocked(battle)) return;
      const def = battle[battle.turn.def];
      def.resetRank();
      enqueue(battle, def.name + "의 능력치 변화가 원래대로 되돌아갔다!", "eff_clear_rank");
    },
    치유소원: (battle, enqueue, skillEffect) => {
      battle.field[battle.turn.atk].handleHealingWish(battle, enqueue);
    },
    초승달춤: (battle, enqueue, skillEffect) => {
      battle.field[battle.turn.atk].handleLunarDance(battle, enqueue);
    },
    길동무: (battle, enqueue, skillEffect) => {
      const atk = battle[battle.turn.atk];
      atk.tempStatus.destinyBond = true;
      enqueue(battle, atk.names("는") + " 상대를 길동무로 삼으려 하고 있다!", "eff_destiny_bond");
    },
    목숨걸기: (battle, enqueue, skillEffect) => {
      battle[battle.turn.atk].handleFaint(battle, enqueue);
    },
    자폭: (battle, enqueue, skillEffect) => {
      battle[battle.turn.atk].handleFaint(battle, enqueue);
    },
    철제광선반동: (battle, enqueue, skillEffect) => {
      const atkPokemon = battle[battle.turn.atk];
      const damage = Math.ceil(atkPokemon.maxHp / 2);
      const text = atkPokemon.names("는") + " 반동으로 데미지를 입었다!";
      atkPokemon.getDamage(battle, enqueue, damage, text);
    },

    대검돌격: (battle, enqueue, skillEffect) => {
      let atkPokemon = battle[battle.turn.atk];
      atkPokemon.tempStatus.glaiveRush = true;
    },

    희망사항: (battle, enqueue, skillEffect) => {
      const skillUser = battle[battle.turn.atk];
      const hasRescueHood = Boolean(skillUser.hasAugment?.("rescueHood"));
      const wishObj = {
        name: skillUser.name,
        amount: Math.floor(skillUser.maxHp / 2) * (hasRescueHood ? 2 : 1),
        turnRemain: 1,
        skipRescueHood: hasRescueHood,
      };
      battle.field[battle.turn.atk].handleWish(battle, enqueue, wishObj);
    },

    리플렉터: (battle, enqueue, skillEffect) => {
      const user = battle.turn.atk;
      const skillUser = battle[user];
      let num = 5;
      if (skillUser.item === "빛의점토") num = 8;
      battle.field[user].reflect = num;
      enqueue(battle, battle.common[user].teamKr + " 편은 리플렉터로 물리공격에 강해졌다!", "eff_reflect_set");
    },

    빛의장막: (battle, enqueue, skillEffect) => {
      const user = battle.turn.atk;
      const skillUser = battle[user];
      let num = 5;
      if (skillUser.item === "빛의점토") num = 8;
      battle.field[user].lightScreen = num;
      enqueue(battle, battle.common[user].teamKr + " 편은 빛의장막으로 특수공격에 강해졌다!", "eff_lscreen_set");
    },

    오로라베일: (battle, enqueue, skillEffect) => {
      const user = battle.turn.atk;
      const skillUser = battle[user];
      const field = battle.field[user];
      let num = 5;
      if (skillUser.item === "빛의점토") num = 8;
      field.auroraVeil = num;
      enqueue(battle, battle.common[user].teamKr + " 편은 오로라베일로 물리공격과 특수공격에 강해졌다!", "eff_aveil_set");
    },

    순풍: (battle, enqueue, skillEffect) => {
      const user = battle.turn.atk;
      const field = battle.field[user];
      field.tailwind = 4;
      const teamText = battle.common[user].teamKr;
      enqueue(battle, teamText + " 편의 뒤에서 순풍이 불기 시작했다!", "eff_tailwind_set");
    },

    튀어오르기: (battle, enqueue) => {
      enqueue(battle, "그러나 아무 일도 일어나지 않았다!", "eff_splash");
    },
    물붓기: (battle, enqueue, skillEffect) => {
      if (isTargetSubstituteBlocked(battle)) return;
      const def = battle[battle.turn.def];
      if (!def || def.faint) return;
      def.type1 = "물";
      def.type2 = null;
      if (def.tempStatus) def.tempStatus.soak = true;
      enqueue(battle, def.names("는") + " 물타입이 되었다!", "eff_soak");
    },

    힘흡수: (battle, enqueue, skillEffect) => {
      if (isTargetSubstituteBlocked(battle)) return;
      const atk = battle[battle.turn.atk];
      const def = battle[battle.turn.def];
      if (!def || def.faint) return;

      const targetRank = def.tempStatus?.rank?.atk ?? 0;
      const targetAtk = Math.floor(getAugmentedStat(def, "atk", battle) * getMultiplier(targetRank));
      const healAmount = Math.max(1, targetAtk);

      const text = josa(`${def.name}#{으로}`) + "부터 힘을 흡수했다!";
      atk.recover(battle, healAmount, enqueue, text);

      def.rankUp(battle, enqueue, "atk", -1, null, true, atk.abil?.feature?.tgg);
    },

    벽부수기: (battle, enqueue, skillEffect) => {
      const def = battle.turn.def;
      const field = battle.field[def];
      if (field.reflect === null && field.lightScreen === null && field.auroraVeil === null) {
        return;
      }
      if (field.reflect !== null) {
        field.reflect = null;
        enqueue(battle, battle.common[battle.turn.def].teamKr + " 편의 리플렉터가 깨졌다!", "eff_break_reflect");
      }
      if (field.lightScreen !== null) {
        field.lightScreen = null;
        enqueue(battle, battle.common[battle.turn.def].teamKr + " 편의 빛의장막이 깨졌다!", "eff_break_lscreen");
      }
      if (field.auroraVeil !== null) {
        field.auroraVeil = null;
        enqueue(battle, battle.common[battle.turn.def].teamKr + " 편의 오로라베일이 깨졌다!", "eff_break_aveil");
      }
    },

    다이기술: (battle, enqueue, skillEffect) => {
      const atk = battle[battle.turn.atk];
      const def = battle[battle.turn.def];
      if (!atk || atk.faint) return;

      if (skillEffect.weather) {
        const weatherTextMap = {
          쾌청: "주변의 햇살이 강해졌다!",
          비: "주변에 비가 내리기 시작했다!",
          모래바람: "주변에 모래바람이 불기 시작했다!",
          설경: "주변에 눈이 내리기 시작했다!",
        };
        battle.field.weather.setWeatherOnBattle(battle, enqueue, atk, skillEffect.weather, weatherTextMap[skillEffect.weather] || "");
      }

      if (skillEffect.terrain) {
        const terrainTextMap = {
          그래스필드: "발밑에 풀이 무성해졌다!",
          일렉트릭필드: "발밑에 전기가 떠돌기 시작했다!",
          미스트필드: "발밑이 안개로 자욱해졌다!",
          사이코필드: "발밑에 사이코 에너지가 가득 찼다!",
        };
        battle.field.terrain.setTerrainOnBattle(battle, enqueue, atk, skillEffect.terrain, terrainTextMap[skillEffect.terrain] || "");
      }

      if (skillEffect.stat && skillEffect.target === "atk") {
        atk.rankUp(battle, enqueue, skillEffect.stat, skillEffect.value || 1, null, false);
      }

      if (skillEffect.stat && skillEffect.target === "def" && def && !def.faint && def.hp > 0) {
        if (!isTargetSubstituteBlocked(battle)) {
          def.rankUp(battle, enqueue, skillEffect.stat, skillEffect.value || -1, null, true, atk.abil?.feature?.tgg);
        }
      }
    },
  };

  return functions[name] || null;
}

export default skillEffectSearch;

const handleForceSwitch = (battle, enqueue, bench1Key, bench2Key, switchFn) => {
  const bench1Alive = battle[bench1Key].faint !== true;
  const bench2Alive = battle[bench2Key].faint !== true;

  if (bench1Alive && bench2Alive) {
    // 둘다 살아있는 경우 랜덤 선택
    const choice = Math.random() < 0.5 ? bench1Key : bench2Key;
    switchFn(battle, choice, enqueue, true);
  } else if (bench1Alive) {
    //한쪽만 살아있는경우 해당 포켓몬으로 교체
    switchFn(battle, bench1Key, enqueue, true);
  } else if (bench2Alive) {
    switchFn(battle, bench2Key, enqueue, true);
  }
};
