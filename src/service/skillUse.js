import { getPokemonCombatStats, getHigherAtkStat, isAdaptiveAtkSkill } from "../calc/damageCalculate";
import { attackDamage } from "./damage/damage";
import skillEffectSearch from "../entity/Skill/SkillEffect";
import { beforeSkillCheck, afterSkillCheck } from "./skillCheck/skillCheck";
import { random, hasSomehowWorkOut } from "../util/randomCheck";
import { getAccuracy } from "../calc/accuracyCalculate";
import { skillTypeCalculate } from "../calc/skillTypeCalculate";
import { criticalCalculate } from "../calc/criticalCalculate";
import { applyAilment } from "./ailment";
import { josa } from "josa";
import { getSkillDisplayName, advanceSunBreathingSkill, resetSunBreathingSkill, isAttackSkill as isPowerAttackSkill } from "../entity/Skill/Skill";
import { consumeBagItem, getBagItemCount } from "../entity/BagItem";
import { resolveFriendShieldTarget } from "../entity/Augment/util/augmentUtils";

export const skillUse = (bt, enqueue) => {
  const skillNumber = bt.turn.atkSN;
  const atk = bt[bt.turn.atk];
  let def = bt[bt.turn.def];
  let skill = atk?.turn?.useSkill;
  if (!atk || !def || !skill) return;
  const calculatedType = skillTypeCalculate(bt, skill, atk);
  // 기술 타입이 바뀌는 경우 (웨더볼, 스킨류 특성)
  if (skill && skill.type !== calculatedType) {
    skill = { ...skill, type: calculatedType };
    atk.turn.useSkill = skill;
  }
  if (isAdaptiveAtkSkill(skill, atk)) {
    const stats = getPokemonCombatStats(atk, bt);
    skill = { ...skill, stype: getHigherAtkStat(stats.atk, stats.catk) };
    atk.turn.useSkill = skill;
  } else if (skill?.feature?.adaptiveDef) {
    const stats = getPokemonCombatStats(atk, bt);
    skill = { ...skill, stype: stats.def >= stats.cdef ? "atk" : "catk" };
    atk.turn.useSkill = skill;
  }
  const skillType = skill.stype;

  let effectsApplied = false;
  let skillAttempted = false;
  let normalGemUsed = false;
  let friendShieldSwap = null;

  try {
    if (beforeSkillCheck(bt, enqueue) === false) {
      // 스킬명이 뜨기 전에 처리하는 트리거
      // 아직 스킬을 사용하지 않았으므로 pp가 소모되지 않는다
      // 상태이상(잠듦/얼음/풀죽음/혼란/마비), 반동(파괴광선)으로 행동 불가 시 메트로놈 스택 유지
      handleSkillFail(bt, false);
      return;
    }

    skillAttempted = true;

    // 해의 호흡 제13형(원무): 다른 기술 사용 시 스택 초기화
    if (skill?.name !== "원무" && atk?.skill) {
      [1, 2, 3, 4].forEach((s) => {
        if (atk.skill[s]?.name === "원무" && atk.skill[s]?.stack) {
          atk.skill[s] = resetSunBreathingSkill(atk.skill[s]);
        }
      });
    }

    // 다른 기술 사용 시 이전 연속 사용 스택 초기화
    if (atk.tempStatus.sameSkillName !== skill.name) {
      atk.resetConsecutiveSkill();
    }

    // pp 소모 (발버둥은 PP 무제한, 충전 2턴째 발사 시 중복 차감 방지)
    // [시너지: 이젠 가망이 없어...] 최대 PP가 1인 공격 기술은 PP를 소모하지 않음
    const isAttackSkill = skillType === "atk" || skillType === "catk";
    const skipPpConsume = atk.hasAugment?.("noHopeLeft") && isAttackSkill && skill?.pp === 1;
    if (!atk.charge && skill.name !== "발버둥" && !skipPpConsume) {
      atk.pp[skillNumber] -= 1;
      if (def.abil?.name === "프레셔" && atk.pp[skillNumber] > 0) {
        atk.pp[skillNumber] -= 1;
      }
    }

    // 구애 스킬 고정 처리 (구애 시리즈 또는 무아지경, 다이맥스 중에는 무효)
    const hasUnbound = atk.hasAugment?.("unboundChoice");
    const isDynamax = atk.tempStatus?.dynamax > 0;
    const isChoiceItem = atk.item === "구애스카프" || atk.item === "구애머리띠" || atk.item === "구애안경";
    const isGorillaTactics = atk.abil?.name === "무아지경";
    const isChoiceDance = atk.hasAugment?.("choiceDance");

    if (!atk.charge && (isChoiceItem || isGorillaTactics || isChoiceDance) && !hasUnbound && !isDynamax && skill.name !== "발버둥" && !skill.feature?.once) {
      atk.tempStatus.onlySkill = skill.name;
      // 상대방이 기절해서 스킬 실패해도 고정됨
    }

    // 스킬 사용 텍스트
    const skillUseText = atk.name + "의 " + getSkillDisplayName(skill) + "!";
    enqueue(bt, skillUseText, "use_skill");

    // 킬가르도 배틀스위치
    // 킹실드 실패해도 전환되는게 맞음
    if ((atk.abil?.name === "배틀스위치" || atk.abil?.name === "불멸의무구") && atk.o?.stanceData) {
      if (skill.stype === "atk" || skill.stype === "catk") {
        atk.setStanceForm?.("blade", bt, enqueue);
      } else if (skill.name === "킹실드") {
        atk.setStanceForm?.("shield", bt, enqueue);
      }
    }

    // [시너지] 창과 방패: 기술 사용 전 태세 전환 (혜성의창/거대유성 -> 공격/특공 1.5배, 방패돌격/필멸자의일격 -> 방어/특방 1.5배)
    if (atk.hasAugment?.("mortalWill")) {
      if (skill.name === "혜성의창" || skill.name === "거대유성") {
        if (!atk.tempStatus) atk.tempStatus = {};
        if (atk.tempStatus.spearAndShieldMode !== "spear") {
          atk.tempStatus.spearAndShieldMode = "spear";
          enqueue(bt, `[시너지 창과 방패] ${atk.names("는")} 창의 태세를 취했다!`, "aug_spear_and_shield_spear", { triggerPokemon: atk });
        }
      } else if (skill.name === "방패돌격" || skill.name === "필멸자의일격") {
        if (!atk.tempStatus) atk.tempStatus = {};
        if (atk.tempStatus.spearAndShieldMode !== "shield") {
          atk.tempStatus.spearAndShieldMode = "shield";
          enqueue(bt, `[시너지 창과 방패] ${atk.names("는")} 방패의 태세를 취했다!`, "aug_spear_and_shield_shield", { triggerPokemon: atk });
        }
      }
    }

    // 미래예지: 상대 기절 여부/방어/상성과 무관하게 필드에 예약하며, 리베로/변환자재는 발동
    if (skill?.feature?.futureSight) {
      atk.turn.skillLaunched = true;
      atk.applyLibero?.(bt, enqueue, skill);

      const defSide = bt.turn.def;
      if (bt.field?.[defSide]?.futureSight) {
        enqueue(bt, "하지만 실패했다!", "use_future_sight_fail");
      } else if (bt.field?.[defSide]) {
        bt.field[defSide].futureSight = {
          casterSide: bt.turn.atk,
          casterIndex: atk.originalIndex ?? 0,
          casterName: atk.baseName || atk.name,
          skill: { ...skill },
          turnRemain: 2,
        };
        enqueue(bt, `${atk.names("는")} 미래에 공격을 예지했다!`, "use_future_sight");
        effectsApplied = true;
      }
      return;
    }

    //충전 기술
    // 충전 후 리베로가 발동된다
    if (skill.feature?.charge) {
      if (atk.charge) {
        //이미 충전을 한 경우 그냥 지나간다
        atk.charge = null;
        atk.autoSN = null;
      } else {
        const chargeObj = skill.feature.charge;
        enqueue(bt, (chargeObj.head === "names" ? atk.names("는") : atk.name) + skill.feature.charge.text, "use_charge");
        // 충전 텍스트 (ex:"제르네아스는 파워를 모으고 있다!", "텅비드에게서 우주의 힘이 넘쳐난다!")

        if (chargeObj.rankUpStat) {
          // 랭크업이 있는 충전기술일 경우 (ex:메테오빔)
          atk.rankUp(bt, enqueue, chargeObj.rankUpStat, 1);
        }

        // 날씨에 따른 충전 스킵 *솔라빔, 일렉트로빔)
        const isWeatherSkip = (chargeObj.weatherSkip === "sunny" && bt.isSunny) || (chargeObj.weatherSkip === "rain" && bt.isRainy);

        if (isWeatherSkip) {
          enqueue(bt, skillUseText, "use_charge_weather"); // 스킬 텍스트 2번 뜨는게 맞음
        } else if (atk.item === "파워풀허브") {
          atk.consumeItem();
          enqueue(bt, `[아이템 파워풀허브] ${atk.names("는")} 파워풀허브로 힘이 넘쳐흐른다!`, "use_power_herb");
          enqueue(bt, skillUseText, "use_charge_herb"); // 스킬 텍스트 2번 뜨는게 맞음
        } else {
          atk.charge = true;
          atk.autoSN = skillNumber;
          return;
        }
      }
    }

    // [증강 프렌드실드] 공격기가 향할 대상을 남은 HP가 가장 많은 다른 아군으로 일시 치환
    if (skillType === "atk" || skillType === "catk") {
      const redirect = resolveFriendShieldTarget(bt, bt.turn.def);
      if (redirect) {
        const { defSide, benchKey, originalDef, targetBench } = redirect;
        bt[defSide] = targetBench;
        bt[benchKey] = originalDef;
        def = targetBench;
        friendShieldSwap = redirect;
        enqueue(bt, `[증강 프렌드실드] ${originalDef.names("을")} 향한 공격이 ${targetBench.names("를")} 향했다!`, "aug_friend_shield", { triggerPokemon: originalDef });
      }
    }

    if (afterSkillCheck(bt, enqueue) === false) {
      // 스킬명이 뜬 다음에 처리하는 트리거
      // 스킬에 실패해도 pp는 닳는다
      // 스킬성공여부(기습, 방어), 상대방 기절 여부, 방어, 타오르는불꽃, 풍선, 명중
      // 리베로가 발동되는 경우와 아닌 경우가 섞여있어 중간에 삽입
      handleSkillFail(bt);
      return;
    }
    //=================================================================================================================

    if ((skillType === "atk" || skillType === "catk") && skill.type === "노말" && atk.item === "노말주얼") {
      normalGemUsed = true;
      enqueue(bt, `노말주얼은 ${getSkillDisplayName(skill)}의 위력을 강하게 했다!`, "use_normal_gem");
    }

    if (skillType === "atk" || skillType === "catk") {
      //공격기 (물리 or 특수)
      if (!atk.usedFirstAttackSkill) {
        atk.turn.isFirstAttackSkill = true;
        atk.usedFirstAttackSkill = true;
      }

      // [증강] 한놈만: 맨 처음 공격한 상대 기록
      if (atk.hasAugment("focusOne") && !atk.focusOneTarget) {
        atk.focusOneTarget = def.baseName;
      }

      //급소에 맞기쉽다 보정 처리
      let cri = atk.tempStatus.rank.critical;
      for (const effect of skill.skillEffectList) {
        if (effect.name === "급소") {
          cri += 1;
        }
      }

      if (atk.hasAugment("restAndStrike") && atk.tempStatus.restAndStrikeReady) {
        enqueue(bt, `[증강 쉬었다 때리기] ${atk.name}의 공격이 강해졌다!`, "use_rest_and_strike");
      }

      // [증강 총공세] 공격기 사용 시 총공세 상태 돌입 (방어/특방 70% 감소, 데미지 2배)
      if (atk.hasAugment?.("allOut") && isPowerAttackSkill(skill) && !atk.tempStatus?.allOutActive) {
        if (!atk.tempStatus) atk.tempStatus = {};
        atk.tempStatus.allOutActive = true;
        enqueue(bt, `[증강 총공세] ${atk.names("는")} 총공세 상태에 돌입했다!`, "use_all_out");
      }

      // [증강 총알값 아까울 놈들은 아닌갑네?] 공격 시 맹호표탄 1개 소모하여 위력 2배
      if (atk.team === "player" && atk.hasAugment?.("worthTheBullets") && isPowerAttackSkill(skill) && consumeBagItem(bt, "tigerMarkBullet", 1)) {
        atk.turn.tigerMarkBulletUsed = true;
        const remainBullets = getBagItemCount(bt, "tigerMarkBullet");
        enqueue(bt, `[증강 총알값 아까울 놈들은 아닌갑네?] 기술의 위력이 강해졌다!`, "use_tiger_mark_bullet");
      }

      if (skill.name === "폴터가이스트") {
        enqueue(bt, josa(`${def.item}#{이}`) + ` ${def.name}에게 덤벼들었다!`, "use_poltergeist");
      }

      // [특성 내용물분출] 공격 받기 전 체력 기록 (연속기는 1타 시작 전 체력)
      def.turn.hpBeforeAttack = def.hp;

      // [증강 충전참] 공격 시 누적된 모든 에너지를 소모하고 해당 수치만큼 공격 기술 위력 증가
      if (atk.hasAugment?.("chargeCharm") && (skill?.stype === "atk" || skill?.stype === "catk")) {
        const charmAug = atk.augments?.find((a) => a && a.id === "chargeCharm");
        const storedEnergy = Number(charmAug?.chargeEnergy || 0);
        if (storedEnergy > 0) {
          atk.turn.chargeCharmBonusPower = storedEnergy;
          charmAug.chargeEnergy = 0;
        }
      }

      //연속기
      const isFirePunchDouble = Boolean(skill.name === "파이어펀치" && !skill.feature?.serial && atk.hasAugment?.("firePunchHeIsGod"));
      if (skill.feature?.serial || isFirePunchDouble) {
        let num = 9999999; // 연속기 공격 횟수
        const serialType = isFirePunchDouble ? "double" : skill.feature?.serial;
        if (serialType === "twoFive") {
          //2~5회 공격. 확률은 35 35 15 15
          num = randomTwoFive(bt, atk.item);
        } else if (serialType === "suru") {
          // 수류연타 3회 고정
          num = 3;
        } else if (serialType === "five") {
          // 5회 고정 연속기 (궈렌다 등)
          num = 5;
        } else if (serialType === "six") {
          // 6회 고정 연속기 (벽력일섬「육연」 등)
          num = 6;
        } else if (serialType === "double") {
          num = 2;
        } else if (serialType === "triple") {
          //최대 3회 공격. 본인 명중률에 따라 결정 (트리플악셀)
          num = randomTriple(bt, atk.item, getAccuracy(bt, skill, atk));
        } else if (typeof serialType === "number" && serialType > 0) {
          num = serialType;
        }
        if (num === 9999999) {
          console.error("연속기 횟수 에러");
        }

        const serialOnHitSkillEffect = ["풀죽음", "맹독", "독", "화상", "마비", "잠듦", "얼음", "freezeBug", "혼란"]; // 연속기의 매 타격마다 부여되는 부가효과
        for (let i = 1; i <= num; i++) {
          atk.turn.critical = null;
          // 급소 여부 계산 (연속기는 매 타격마다 독립 판정)
          if (criticalCalculate(cri, atk)) {
            atk.turn.critical = true;
          }
          // 급소확정
          if (skill.feature?.mustCritical || skill.fatalStrike || (atk.hasAugment("aThousandBlazingSuns") && Boolean(def?.ailment?.burn))) {
            atk.turn.critical = true;
          }
          if (atk.hasAugment("fatalStrike") && atk.turn.critical) {
            skill.fatalStrike = true;
          }
          attackDamage(bt, enqueue, i, i === num);
          if (def.faint || atk.faint) {
            break;
            // 상대 또는 공격자 기절하면 연속기 종료
          }
          const onHitEffects = skill.skillEffectList.filter((effect) => serialOnHitSkillEffect.includes(effect.name));
          applySkillEffects(bt, enqueue, onHitEffects);
        }
        // 그 외에 부가효과 마지막 1회에만 적용 (공격자가 쓰러지지 않은 경우에만)
        if (!atk.faint) {
          const afterSerialEffects = skill.skillEffectList.filter((effect) => !serialOnHitSkillEffect.includes(effect.name));
          applySkillEffects(bt, enqueue, afterSerialEffects);
          effectsApplied = true;
        }
      } else {
        // 연속기 아닌 경우
        atk.turn.critical = null;
        // 급소 여부 계산
        if (criticalCalculate(cri, atk)) {
          atk.turn.critical = true;
        }
        // 급소확정
        if (skill.feature?.mustCritical || skill.fatalStrike || (atk.hasAugment("aThousandBlazingSuns") && Boolean(def?.ailment?.burn))) {
          atk.turn.critical = true;
        }
        if (atk.hasAugment("fatalStrike") && atk.turn.critical) {
          skill.fatalStrike = true;
        }
        attackDamage(bt, enqueue);
        if (!atk.faint) {
          applySkillEffects(bt, enqueue, skill.skillEffectList);
          effectsApplied = true;
        }
      }
    } else if (skillType === "natk") {
      // 상대방 지정 변화기 (모든 실패/명중 체크는 afterSkillCheck에서 이미 완료됨)
      applySkillEffects(bt, enqueue, skill.skillEffectList);
      effectsApplied = true;
    } else if (skillType === "buf") {
      // 자기 자신 대상 변화기 (ex: 칼춤, 방어)
      applySkillEffects(bt, enqueue, skill.skillEffectList);
      effectsApplied = true;
    } else {
      console.error("스킬타입오류");
    }

    // 기술 사용 성공: 연속 사용 횟수 증가 (도구 소지 여부와 관계없이 누적)
    atk.recordConsecutiveSkill?.(skill.name);
  } finally {
    if (atk?.turn) {
      atk.turn.chargeCharmBonusPower = null;
    }
    if (friendShieldSwap) {
      const { defSide, benchKey, originalDef, targetBench } = friendShieldSwap;
      if (bt[defSide] === targetBench && bt[benchKey] === originalDef) {
        bt[defSide] = originalDef;
        bt[benchKey] = targetBench;
      }
      def = bt[defSide];
    }

    if (normalGemUsed && atk.item === "노말주얼") {
      atk.consumeItem();
    }

    // 기술이 실제로 발동 시전된 뒤(방어/무효/빗나감으로 조기 종료한 경우)에만 1회 실행
    // (정상 명중 시에는 applySkillEffects 내부에서 순서대로 이미 실행됨)
    if (atk.turn.skillLaunched && !effectsApplied && !atk.faint) {
      applyAfterSkillEffects(bt, enqueue);
    }

    // [증강] 신의 안배? 뭐, 그런 거야.: 못이 박힌 슬롯의 기술 사용 시 최대 HP의 70% (+ 벌 스택당 10%) 데미지
    if (skillAttempted && !atk.faint && atk.hasAugment?.("godsProvidence")) {
      const nailSlots = Array.isArray(atk.godsProvidenceNailSlots) ? atk.godsProvidenceNailSlots.map(Number) : [];
      if (nailSlots.includes(Number(skillNumber))) {
        const punishmentStack = Number(atk.agument?.punishmentStack || 0);
        const nailPct = 70 + punishmentStack * 10;
        const nailDamage = Math.max(1, Math.floor((atk.maxHp * nailPct) / 100));
        atk.getDamage(bt, enqueue, nailDamage, `[증강 신의 안배? 뭐, 그런 거야.] ${atk.names("는")} 못에 찔려 데미지를 입었다!`);
      }
    }

    // [증강] 잔화태도: 불꽃 타입 기술 사용 시 최대 HP의 70% 데미지 + 모든 포켓몬(벤치 포함)이 상태이상이 없으면 화상
    if (skillAttempted && atk.hasAugment?.("zanhwataedo") && calculatedType === "불꽃") {
      if (!atk.faint) {
        const recoilDmg = Math.max(1, Math.floor(atk.maxHp * 0.7));
        atk.getDamage(bt, enqueue, recoilDmg, `[증강 잔화태도] ${atk.names("는")} 데미지를 입었다!`);
      }
      [bt.player, bt.playerBench1, bt.playerBench2, bt.npc, bt.npcBench1, bt.npcBench2].forEach((p) => {
        if (!p || p.faint || p.hp <= 0) return;
        const hasAnyAilment = Object.values(p.ailment || {}).some((v) => v !== null);
        if (!hasAnyAilment) {
          applyAilment("화상", bt, p, enqueue, `[증강 잔화태도] ${p.names("는")} 화상을 입었다!`);
        }
      });
    }

    // 해의 호흡 제13형(원무): 사용할 때마다 stack +1(위력 +30) 및 다음 형 이름으로 순환
    if (skillAttempted && skill?.name === "원무" && atk?.skill?.[skillNumber]?.name === "원무") {
      atk.skill[skillNumber] = advanceSunBreathingSkill(atk.skill[skillNumber]);
    }

    // 연속스카프: 강화된 슬롯의 기술을 사용할 때마다 우선도 +0.1 (stack +1)
    if (skillAttempted && atk?.isEnhancedSkill?.("rapidFireScarf", "rapidFireScarfSlot", skill, "rapidFireScarfSkillName")) {
      const scarfAug = atk.augments?.find((a) => a && a.id === "rapidFireScarf");
      const nextStack = Number(atk.rapidFireScarfStack ?? scarfAug?.rapidFireScarfStack ?? 0) + 1;
      atk.rapidFireScarfStack = nextStack;
      if (scarfAug) scarfAug.rapidFireScarfStack = nextStack;
    }

    // 1회용 강화 기술 사용 후 PP가 0 이하가 되면 원래 기술로 복구 (초절맹호살격난참, 용의 콧물 등)
    const remainingPp = atk?.pp?.[skillNumber];
    if (skillAttempted && skill?.feature?.once && skill?.baseSkillSnapshot && atk?.skill?.[skillNumber] && typeof remainingPp === "number" && remainingPp <= 0) {
      const restoredSkill = { ...skill.baseSkillSnapshot, skillNumber, onceSpecialAttackConsumed: true };
      atk.skill[skillNumber] = restoredSkill;
      if (atk.pp) {
        const prevPp = skill.prevPpSnapshot;
        atk.pp[skillNumber] = typeof prevPp === "number" ? Math.min(restoredSkill.pp, prevPp) : restoredSkill.pp;
      }
      const targetAugId = skill.onceSpecialAttackAugmentId || "tigerSlash";
      const augOnPoke = atk.augments?.find((a) => a && a.id === targetAugId);
      if (augOnPoke) {
        augOnPoke.onceSpecialAttackUsed = true;
        augOnPoke.tigerSlashUsed = true;
      }
    }
  }
};

const handleSkillFail = (bt, resetMetronome = true) => {
  // 스킬 실패시 처리 로직
  const atk = bt[bt.turn.atk];

  // 방어 연속 사용 횟수 스택 초기화
  atk.tempStatus.protectUse = null;

  // 메트로놈 초기화
  const hasDoubleMetronome = Boolean(atk.hasAugment("doubleMetronome") || Number(atk?.metronomeTier || 1) >= 2);
  if (resetMetronome && !hasDoubleMetronome) {
    atk.resetConsecutiveSkill();
  }

  // 역린 정지
  if (atk.auto !== null) {
    if (atk.auto > 1) {
      atk.auto = null;
      atk.autoSN = null;
      // 3턴 역린이 2번째에 끊긴 경우 혼란이 적용되지 않는다
    }
    // 역린이 마지막턴에 끊긴 경우 혼란이 적용된다
  }
};

const randomTwoFive = (battle, item) => {
  // 2~5회 연속기
  // 기술의 명중여부, 반감열매에 대한 데미지 감소량 계산은 첫 타격에만 계산
  // 참기나 카운터의 반사 데미지 계산은 마지막 타격에만 계산
  // 급소 명중 여부, 부가효과 발생 여부 (왕의징표석, 예리한이빨에 의한 효과 포함)는 매 타격 전부 계산
  // 부가효과는 attackDamage 안에 applyOnHitEvents에서 처리
  const r = Math.random() * 100; // 0 ~ 99.999...

  const atk = battle[battle.turn.atk];
  if (atk.abil?.name === "스킬링크" || hasSomehowWorkOut(atk)) {
    return 5;
  }

  if (item === "속임수주사위") {
    // 최소 4타 보정
    // 첫 공격은 빗나갈 수 있음
    if (r < 85)
      return 4; // 70 ~ 84.999 (85%)
    else return 5; // 85 ~ 99.999 (15%) -> 5회 확률은 정확히 모르겠음
  }

  if (r < 35)
    return 2; // 0 ~ 34.999 (35%)
  else if (r < 70)
    return 3; // 35 ~ 69.999 (35%)
  else if (r < 85)
    return 4; // 70 ~ 84.999 (15%)
  else return 5; // 85 ~ 99.999 (15%)
};

const randomTriple = (battle, item, accur) => {
  const atk = battle[battle.turn.atk];
  let finalAccur = accur;
  if (!random(finalAccur, atk)) return 1; // 이미 앞에서 명중 한번 체크 했으므로 최소 1 리턴
  if (!random(finalAccur, atk)) return 2;
  return 3;
};

const AFTER_EFFECT_NAMES = ["빗나감패널티", "자폭", "철제광선반동"];

const applyAfterSkillEffects = (bt, enqueue) => {
  // 기술이 실제로 발동 시전된 뒤 방어/무효/빗나감으로 조기 종료한 경우에만 실행
  // 무릎차기 빗나감, 자폭, 철제광선
  // 목숨걸기는 명중했을때만 쓰러짐
  const skillEffectList = bt[bt.turn.atk].turn.useSkill?.skillEffectList;
  if (skillEffectList && typeof skillEffectList[Symbol.iterator] === "function") {
    for (const skillEffect of skillEffectList) {
      if (AFTER_EFFECT_NAMES.includes(skillEffect?.name) && !bt[bt.turn.atk].faint) {
        const skillFunction = skillEffectSearch(skillEffect.name);
        if (typeof skillFunction === "function") {
          skillFunction(bt, enqueue, skillEffect);
        }
      }
    }
  }
};

const applySkillEffects = (bt, enqueue, skillEffectList = bt[bt.turn.atk].turn.useSkill?.skillEffectList) => {
  // 기술 내부에 존재하는 부가효과 함수 배열을 순회하며 부가효과 함수를 실행한다
  // 연속기의 경우 일부 부가효과만 적용되기에 전용 skillEffectList를 인자로 받는다

  if (skillEffectList && typeof skillEffectList[Symbol.iterator] === "function") {
    for (const skillEffect of skillEffectList) {
      if (skillEffect?.name) {
        const skillFunction = skillEffectSearch(skillEffect.name);
        if (typeof skillFunction === "function") {
          skillFunction(bt, enqueue, skillEffect);
        }
      }
    }
  }
};
