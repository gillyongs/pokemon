import { getMultiplier } from "./rankStat";
import { getBearMultiplier } from "../entity/Augment/special/threeBears";
import { getBagItemCount } from "../entity/BagItem";
import { getTypeSlayerSpec, getTypeSlayerStack, getTypeSlayerStackMultiplier } from "../entity/Augment/special/typeSlayer";
import { skillTypeCalculate } from "./skillTypeCalculate";

const STAT_SUM_AUGMENTS = [
  { id: "swordAndShield", name: "오른손엔 방패 왼손엔 검", keys: ["atk", "def"] },
  { id: "specialSwordAndShield", name: "로스트 테크놀로지", keys: ["catk", "cdef"] },
  { id: "ksante", name: "그 긴거", keys: ["def", "cdef"] },
];

export const getAugmentedStat = (pokemon, statKey, battle = null, options = {}) => {
  const baseStatObj = pokemon?.stat;
  let val = baseStatObj?.[statKey] ?? 0;
  if (typeof val !== "number") return 0;
  let logText = `${val}(${statKey})`;

  // 최강의 잉어킹 증강: 체력을 제외한 모든 능력치(공격, 방어, 특공, 특방, 스피드) 999 고정
  const hasStrongestMagikarp = Boolean(pokemon?.hasAugment?.("strongestMagikarp")) || (pokemon?.abil?.name || pokemon?.abil) === "최강의잉어킹";
  if (hasStrongestMagikarp && STAT_KEYS.includes(statKey)) {
    val = 999;
    logText = `999(${statKey}: 최강의잉어킹)`;
  }

  const celestialGraceStack = Number(pokemon?.celestialGraceStack || 0);
  if (celestialGraceStack > 0 && (statKey === "def" || statKey === "cdef")) {
    const bonus = celestialGraceStack * 30;
    val += bonus;
    logText += ` + ${bonus} (천은강림 ${celestialGraceStack}중첩)`;
  }

  // 기기기어르 기어메이킹 / 기어 중첩: 중첩 * 20 만큼 HP 제외 모든 능력치(atk, def, catk, cdef, speed) 상승
  const gearStack = Number(pokemon?.gearStack || 0);
  if (gearStack > 0 && STAT_KEYS.includes(statKey)) {
    const gearBonus = gearStack * 20;
    val += gearBonus;
    logText += ` + ${gearBonus} (기어 ${gearStack}중첩)`;
  }

  // 모루 능력치: 능력치 파편으로 오르는 누적 능력치
  const anvilBonus = Number(pokemon?.anvilStats?.[statKey] ?? 0);
  if (anvilBonus > 0 && STAT_KEYS.includes(statKey)) {
    val += anvilBonus;
    logText += ` + ${anvilBonus} (모루 능력치)`;
  }

  // 영약 (마법의 영약 / 분노의 영약): 해당 라운드 동안 공격/특수공격 +100
  const elixirBonus = Number(pokemon?.elixirStats?.[statKey] ?? 0);
  if (elixirBonus > 0 && STAT_KEYS.includes(statKey)) {
    val += elixirBonus;
    logText += ` + ${elixirBonus} (영약)`;
  }

  // 전관예우 특성: 모든 노력치 최대화(252) 적용 -> (252 - 현재 노력치)에 해당하는 스탯 추가 (0일 때 +32)
  const abilName = pokemon.abil?.name || pokemon.abil;
  if (abilName === "전관예우" && STAT_KEYS.includes(statKey)) {
    const evs = pokemon.evs || {};
    const currentEv = Number(evs[statKey] ?? 0);
    const remainingEv = Math.max(0, 252 - currentEv);
    const bonusStat = Math.round(remainingEv / 8);
    if (bonusStat > 0) {
      val += bonusStat;
      logText += ` + ${bonusStat} (전관예우)`;
    }
  }

  // 불멸의무구 특성: 불요의검폼(공격*1.5, 방어/1.5), 불멸의방패폼(방어*1.5, 공격/1.5)
  if (abilName === "불멸의무구" && pokemon?.o?.stanceData) {
    const isBlade = pokemon.o.stanceData.form === "blade";
    if (isBlade) {
      if (statKey === "atk") {
        val = Math.round(val * 1.5);
        logText += " * 1.5 (불요의검)";
      } else if (statKey === "def") {
        val = Math.max(1, Math.floor(val / 1.5));
        logText += " / 1.5 (불요의검)";
      }
    } else {
      if (statKey === "def") {
        val = Math.round(val * 1.5);
        logText += " * 1.5 (불굴의방패)";
      } else if (statKey === "atk") {
        val = Math.max(1, Math.floor(val / 1.5));
        logText += " / 1.5 (불굴의방패)";
      }
    }
  }

  const augments = pokemon?.augments || [];
  const hasTeamAug = (augId) => Boolean(battle?.hasAugmentOnTeam?.(pokemon, augId));

  // 합적용 ==============================================================================
  for (const aug of augments) {
    const augId = typeof aug === "string" ? aug : aug?.id;

    // 아케인셰이드 무기 (투핸드소드 / 스태프)
    if (augId === "arcaneShadeSword" || augId === "arcaneShadeStaff") {
      const cubeStats = pokemon?.cubeStats;

      // 0. 무기 기본 능력치 (투핸드소드: 공격 +200, 스태프: 특공 +200)
      if (augId === "arcaneShadeSword" && statKey === "atk") {
        val += 200;
        logText += " + 200 (아케인셰이드 투핸드소드)";
      } else if (augId === "arcaneShadeStaff" && statKey === "catk") {
        val += 150;
        logText += " + 150 (아케인셰이드 스태프)";
      }

      // 1. 아케인 주문서 능력치
      let arcaneBonus = 0;
      if (statKey === "atk") arcaneBonus = Number(pokemon?.arcaneScrollAtk || 0);
      else if (statKey === "catk") arcaneBonus = Number(pokemon?.arcaneScrollCatk || 0);
      else if (statKey === "speed") arcaneBonus = Number(pokemon?.arcaneScrollSpeed || 0);

      if (arcaneBonus > 0) {
        val += arcaneBonus;
        logText += ` + ${arcaneBonus} (주흔작)`;
      }

      // 2. 스타포스 능력치 (투핸드소드: 공격, 스태프: 특공)
      if ((augId === "arcaneShadeSword" && statKey === "atk") || (augId === "arcaneShadeStaff" && statKey === "catk")) {
        const starBonus = Number(pokemon?.arcaneStarCount || 0) * 15;
        if (starBonus > 0) {
          val += starBonus;
          logText += ` + ${starBonus} (스타포스)`;
        }
      }

      // 3. 잠재능력 (합적용)
      const flatMap = {
        atk: cubeStats?.atkFlat,
        catk: cubeStats?.catkFlat,
        def: cubeStats?.defFlat,
        cdef: cubeStats?.cdefFlat,
        speed: cubeStats?.speedFlat,
      };
      const flatBonus = Number(flatMap[statKey] || 0);
      if (flatBonus > 0) {
        val += flatBonus;
        logText += ` + ${flatBonus} (잠재)`;
      }
    } else if (augId === "swordEnhance" && (statKey === "atk" || statKey === "catk")) {
      const failed = Boolean(aug?.swordFailed ?? pokemon?.swordFailed);
      const level = Number(aug?.swordLevel ?? pokemon?.swordLevel ?? 0);
      const bonusAtk = aug?.swordBonusAtk !== undefined ? Number(aug.swordBonusAtk) : pokemon?.swordBonusAtk !== undefined ? Number(pokemon.swordBonusAtk) : failed ? 0 : 100 + level * 100;
      if (bonusAtk > 0) {
        val += bonusAtk;
        logText += ` + ${bonusAtk} (검 강화하기)`;
      }
    } else if (augId === "avoidantPerson" && statKey === "speed") {
      val += 100;
      logText += " + 100 (회피형 인간)";

      // 메자이의 영혼약탈자: 중첩당 특수공격 +100
    } else if (augId === "mejaisSoulstealer" && statKey === "catk") {
      const stack = Number(pokemon?.mejaiStack ?? aug?.mejaiStack ?? 0);
      const bonusCatk = stack * 100;
      if (bonusCatk > 0) {
        val += bonusCatk;
        logText += ` + ${bonusCatk} (메자이 ${stack}중첩)`;
      }
    } else if (augId === "attackWeight" && statKey === "atk") {
      const stack = Number(pokemon?.attackWeightStack ?? aug?.attackWeightStack ?? 0);
      const bonusAtk = stack * 50;
      if (bonusAtk > 0) {
        val += bonusAtk;
        logText += ` + ${bonusAtk} (맹공덤벨 ${stack}중첩)`;
      }
    } else if (augId === "spAtkSpecs" && statKey === "catk") {
      const stack = Number(pokemon?.spAtkSpecsStack ?? aug?.spAtkSpecsStack ?? 0);
      const bonusCatk = stack * 50;
      if (bonusCatk > 0) {
        val += bonusCatk;
        logText += ` + ${bonusCatk} (진격안경 ${stack}중첩)`;
      }
    } else if (augId === "tenacityBelt" && (statKey === "def" || statKey === "cdef")) {
      const stack = Number(pokemon?.tenacityBeltStack ?? aug?.tenacityBeltStack ?? 0);
      const bonusDef = stack * 10;
      if (bonusDef > 0) {
        val += bonusDef;
        logText += ` + ${bonusDef} (악착벨트 ${stack}중첩)`;
      }
    } else if (augId === "soulDice") {
      const diceStats = aug?.soulDiceStats;
      const bonus = Number(diceStats?.[statKey] ?? 0);
      if (bonus > 0) {
        val += bonus;
        logText += ` + ${bonus} (영혼의 주사위)`;
      }
    } else if (augId === "axeOfDespair" && statKey === "atk") {
      val += 1000;
      logText += ` + 1000 (데몬의 도끼)`;
    } else if (augId === "excessiveDedication") {
      const targetStat = aug?.targetStat || pokemon?.excessiveDedicationStat || ((pokemon?.stat?.atk ?? 0) <= (pokemon?.stat?.catk ?? 0) ? "atk" : "catk");
      if (statKey === targetStat) {
        val += 500;
        logText += ` + 500 (도를 넘는 전념)`;
      }
    } else if (augId === "powerOfKing" && (statKey === "atk" || statKey === "catk")) {
      const targetKills = Number(aug?.kingTargetKills ?? pokemon?.kingTargetKills ?? 0);
      const currentKills = Number(aug?.kingCurrentKills ?? pokemon?.kingCurrentKills ?? 0);
      const bonus = targetKills > 0 ? targetKills * 100 : Number(aug?.kingStatBonus ?? pokemon?.kingStatBonus ?? 0);
      if (bonus > 0 && (targetKills === 0 || currentKills >= targetKills)) {
        val += bonus;
        logText += ` + ${bonus} (그 힘이야말로 왕인 까닭이다)`;
      }
    } else if (augId === "holyElfBlessing" && (statKey === "def" || statKey === "cdef")) {
      val += 200;
      logText += ` + 200 (홀리엘프)`;
    } else if (augId === "temmieArmor") {
      if (statKey === "def" || statKey === "cdef") {
        val += 200;
        logText += ` + 200 (테미 갑빠옷)`;
      } else if (statKey === "atk" || statKey === "catk") {
        val += 100;
        logText += ` + 100 (테미 갑빠옷)`;
      }
    } else if (augId === "tigerSlash" && statKey === "speed" && pokemon?.team !== "npc") {
      const bulletCount = getBagItemCount(battle, "tigerMarkBullet");
      if (bulletCount > 0) {
        const bonus = bulletCount * 3;
        val += bonus;
        logText += ` + ${bonus} (맹호표탄 ${bulletCount}개)`;
      }
    } else if (augId === "doransBlade" && statKey === "atk") {
      val += 100;
      logText += " + 100 (도란의 검)";
    } else if (augId === "doransRing" && statKey === "catk") {
      val += 100;
      logText += " + 100 (도란의 반지)";
    } else if (augId === "doransShield" && (statKey === "def" || statKey === "cdef")) {
      val += 100;
      logText += " + 100 (도란의 방패)";
    } else if (augId === "ludensEcho" && statKey === "catk") {
      val += 100;
      logText += " + 100 (루덴의 메아리)";
    } else if (augId === "voidStaff" && statKey === "catk") {
      val += 95;
      logText += " + 95 (공허의 지팡이)";
    } else if (augId === "rabadonsDeathcap" && statKey === "catk") {
      val += 130;
      logText += " + 130 (라바돈의 죽음모자)";
    } else if (augId === "phenomenalEvil" && statKey === "catk") {
      const stack = Number(pokemon?.phenomenalEvilStack ?? aug?.phenomenalEvilStack ?? 0);
      if (stack > 0) {
        const bonus = stack * 10;
        val += bonus;
        logText += ` + ${bonus} (극악무도 ${stack}스택)`;
      }
    } else if (augId === "thornmail" && statKey === "def") {
      val += 75;
      logText += " + 75 (가시갑옷)";
    } else if (augId === "spiritVisage" && statKey === "cdef") {
      val += 100;
      logText += " + 100 (정령의 형상)";
    } else if (augId === "sunfireAegis" && statKey === "def") {
      val += 100;
      logText += " + 100 (태양불꽃방패)";
    } else if (augId === "adcFound" && battle && (statKey === "atk" || statKey === "catk" || statKey === "speed")) {
      const opponent = battle.player === pokemon ? battle.npc : battle.npc === pokemon ? battle.player : null;
      const hpDiff = Math.max(0, Number(pokemon?.maxHp ?? 0) - Number(opponent?.maxHp ?? 0));
      if (opponent && hpDiff > 0) {
        val += hpDiff;
        logText += ` + ${hpDiff} (원딜 발견♥)`;
      }
    }
  }

  // 물의 조종자: 모든 아군 물, 얼음타입 포켓몬의 방어와 특수방어가 200 증가
  if (hasTeamAug("waterOmotics") && (["물", "얼음"].includes(pokemon?.type1) || ["물", "얼음"].includes(pokemon?.type2)) && (statKey === "def" || statKey === "cdef")) {
    val += 200;
    logText += ` + 200 (물의 조종자)`;
  }

  // 암석거인: 모든 아군 바위, 땅타입 포켓몬의 방어와 특수방어가 200 증가
  if (hasTeamAug("giantSoldierOfStone") && (["바위", "땅"].includes(pokemon?.type1) || ["바위", "땅"].includes(pokemon?.type2)) && (statKey === "def" || statKey === "cdef")) {
    val += 200;
    logText += ` + 200 (암석거인)`;
  }

  // 곱적용 =============================================================
  for (const aug of augments) {
    const augId = typeof aug === "string" ? aug : aug?.id;

    // 위대한 엄니의 소울 (아케인 무기 장착 시 공격/특공 +30%)
    if ((augId === "arcaneShadeSword" || augId === "arcaneShadeStaff") && pokemon?.hasGreatTuskSoul) {
      if (statKey === "atk" || statKey === "catk") {
        val = Math.round(val * 1.3);
        logText += " * 1.3 (위대한 엄니의 소울)";
      }
    }

    // 아케인 무기 잠재능력 (% 증가)
    if (augId === "arcaneShadeSword" || augId === "arcaneShadeStaff") {
      const cubeStats = pokemon?.cubeStats;
      const rateMap = {
        atk: cubeStats?.atkRate,
        catk: cubeStats?.catkRate,
        def: cubeStats?.defRate,
        cdef: cubeStats?.cdefRate,
        speed: cubeStats?.speedRate,
      };
      const rateBonus = Number(rateMap[statKey] || 0);
      if (rateBonus > 0) {
        val = Math.round(val * (1 + rateBonus / 100));
        logText += ` * ${(1 + rateBonus / 100).toFixed(2)} (잠재)`;
      }
    }

    // 인생의 동반자: 모든 능력치 1.1배
    if (augId === "lifePartner") {
      val = Math.round(val * 1.1);
      logText += " * 1.1 (인생의 동반자)";
    }

    // 시들어버린 꽃의 마지막 미련: 다음 라운드부터 잃은 증강 1개당 모든 능력치 90% 증가
    if (augId === "witheredFlowerRegret" && STAT_KEYS.includes(statKey)) {
      const activated = Boolean(pokemon?.witheredFlowerActivated ?? aug?.witheredFlowerActivated);
      const bonusPct = Number(pokemon?.witheredFlowerBonusPct ?? aug?.witheredFlowerBonusPct ?? 0);
      if (activated && bonusPct > 0) {
        const mult = 1 + bonusPct / 100;
        val = Math.round(val * mult);
        logText += ` * ${mult.toFixed(2)} (시들어버린 꽃 +${bonusPct}%)`;
      }
    }

    // 어둠의 자식들: 모든 능력치 1.5배 상승, 날씨가 쾌청 상태일 경우 절반으로 감소
    if (augId === "childrenOfDarkness") {
      if (battle?.isSunny) {
        val = Math.round(val * 0.5);
        logText += " * 0.5 (어둠의 자식들-쾌청)";
      } else {
        val = Math.round(val * 1.5);
        logText += " * 1.5 (어둠의 자식들)";
      }
    }

    if (augId === "revolution" && STAT_KEYS.includes(statKey)) {
      const result = aug?.revolutionResult ?? pokemon?.revolutionResult;
      if (result === "success") {
        const multiplier = Number(aug?.revolutionMultiplier ?? pokemon?.revolutionMultiplier ?? 1);
        if (multiplier > 0 && multiplier !== 1) {
          val = Math.round(val * multiplier);
          logText += ` * ${multiplier} (혁명 성공)`;
        }
      }
    }

    // 영혼의 심복: 모든 능력치 1.5배
    if (augId === "soulMinion") {
      val = Math.round(val * 1.5);
      logText += " * 1.5 (영혼의 심복)";
    }

    // 천마 신공: 악 타입 기술을 선택한 턴 모든 능력치 2배
    if (augId === "cheonmaSingong" && pokemon?.turn?.useSkill && skillTypeCalculate(battle, pokemon.turn.useSkill, pokemon) === "악") {
      val = Math.round(val * 2);
      logText += " * 2 (천마 신공)";
    }

    // 엎드려 살지 마라, 일어나 죽는 거다.: 모든 능력치 2배
    if (augId === "dieStanding") {
      val = Math.round(val * 2);
      logText += " * 2 (엎드려 살지 마라, 일어나 죽는 거다.)";
    }

    // 천상천하 유아독존: 해당 포켓몬의 모든 능력치가 5배 증가
    if (augId === "heavenAndEarth") {
      val = Math.round(val * 5);
      logText += " * 5 (천상천하 유아독존)";
    }

    // 선천진기: 모든 능력치 2.5배 상승 (9회 발동 완료 시 미적용)
    if (augId === "seoncheonJingi" && Number(aug?.seoncheonJingiCount || 0) < 9) {
      val = Math.round(val * 2.5);
      logText += " * 2.5 (선천진기)";
    }

    // 구애의 춤: 모든 능력치 2배
    if (augId === "choiceDance") {
      val = Math.round(val * 2);
      logText += " * 2 (구애의 춤)";
    }

    // 병사 한 명을 조심하라고?: 이번 라운드 동안 모든 능력치 1.5배
    if (augId === "bewareOneSoldierBuff") {
      val = Math.round(val * 1.5);
      logText += " * 1.5 (병사 한 명을 조심하라고?)";
    }

    // 하이리스크 하이리턴: 이번 라운드 동안 모든 능력치 10배 또는 0.1배
    if (augId === "highRiskBuff") {
      val = Math.round(val * 10);
      logText += " * 10 (하이 리턴)";
    }
    if (augId === "highRiskCurse") {
      val = Math.max(1, Math.round(val * 0.1));
      logText += " * 0.1 (하이 리스크)";
    }

    // 제아봉침 이십 오만배: 이번 라운드 동안 모든 능력치 25만배
    if (augId === "jeabongchim250000") {
      val = Math.round(val * 250000);
      logText += " * 250000 (제아봉침 이십 오만배)";
    }

    // 제아봉침: 선택한 배율만큼 공격, 특공, 스피드 증가
    if (augId === "jeabongchim" && (statKey === "atk" || statKey === "catk" || statKey === "speed")) {
      const mult = Number(aug?.jeabongchimMultiplier ?? pokemon?.jeabongchimMultiplier ?? 1);
      if (mult > 1) {
        val = Math.round(val * mult);
        logText += ` * ${mult} (제아봉침)`;
      }
    }

    // 때리는 형태의...: 생존한 다른 아군 포켓몬 하나당 공격/특공 +0.5배 (아군 HP 절반 이하 시 2배로 +1.0배)
    if (augId === "punchingNobita" && (statKey === "atk" || statKey === "catk") && battle?.getTeam) {
      const team = battle.getTeam(pokemon) || [];
      let bonusMult = 0;
      for (const ally of team) {
        if (!ally || ally === pokemon || ally.faint || ally.hp <= 0) continue;
        const isHalfOrLess = (ally.hp || 0) <= Math.floor((ally.maxHp || 1) / 2);
        bonusMult += isHalfOrLess ? 1 : 0.5;
      }
      if (bonusMult > 0) {
        const totalMult = 1 + bonusMult;
        val = Math.round(val * totalMult);
        logText += ` * ${totalMult} (때리는 형태의...)`;
      }
    }

    // 이빨요정: 이빨 1개당 모든 능력치 10% 상승
    if (augId === "toothFairy") {
      const stack = Number(pokemon?.toothFairyStack ?? aug?.toothFairyStack ?? 0);
      if (stack > 0) {
        const mult = 1 + stack * 0.1;
        val = Math.round(val * mult);
        logText += ` * ${mult.toFixed(1)} (이빨요정 ${stack}개)`;
      }
    }

    // [시너지 버프] 거석신앙: 방어력 15% 증가 (화강암 방패 활성화 중 3배 -> 45%)
    if (augId === "monolithFaith" && statKey === "def") {
      const isShieldActive = Boolean(pokemon?.shields?.some((s) => s && s.id === "graniteShield" && Number(s.amount || 0) > 0));
      const mult = isShieldActive ? 1.45 : 1.15;
      val = Math.round(val * mult);
      logText += ` * ${mult} (거석신앙${isShieldActive ? "-화강암방패" : ""})`;
    }

    // 진안상애: 모든 능력치 1.5배
    if (augId === "jinanSangae") {
      val = Math.round(val * 1.5);
      logText += " * 1.5 (진안상애)";
    }

    // 포켓몬 퀴즈: 정답 시 이번 라운드 모든 능력치 2배 (기존 저장 데이터는 정답으로 간주)
    if (augId === "pokemonQuizExpert" && aug.pokemonQuizCorrect !== false) {
      val = Math.round(val * 2);
      logText += " * 2 (포켓몬 퀴즈)";
    }

    // 몬티 홀: 정답 시 이번 라운드 모든 능력치 2배 (기존 성공 버프 저장 데이터도 지원)
    if ((augId === "montyHallResult" && aug.montyHallCorrect !== false) || augId === "montyHallSuccess") {
      val = Math.round(val * 2);
      logText += " * 2 (몬티 홀)";
    }

    // 다 쳐내줄게 얼마든지: 기본 1.1배 + 생존한 상대 포켓몬 1마리당 +0.3배
    if (augId === "bringItOn") {
      const isNpcSide = pokemon?.team === "npc" || [battle?.npc, battle?.npcBench1, battle?.npcBench2].includes(pokemon);
      const enemyTeam = isNpcSide ? [battle?.player, battle?.playerBench1, battle?.playerBench2] : [battle?.npc, battle?.npcBench1, battle?.npcBench2];
      const aliveEnemyCount = enemyTeam.filter((p) => p && !p.faint && p.hp > 0).length;
      const mult = Number((1.1 + 0.3 * aliveEnemyCount).toFixed(2));
      val = Math.round(val * mult);
      logText += ` * ${mult} (다 쳐내줄게 얼마든지[${aliveEnemyCount}])`;
    }

    // 드라이브렌즈: 중첩당 특수공격 15% 증가
    if (augId === "driveLens" && statKey === "catk") {
      const stack = Number(aug?.driveLensStack ?? pokemon?.driveLensStack ?? 0);
      if (stack > 0) {
        const mult = Number((1 + 0.15 * stack).toFixed(2));
        val = Math.round(val * mult);
        logText += ` * ${mult} (드라이브렌즈[${stack}])`;
      }
    }

    // 액샐리스트: 중첩당 공격 15% 증가
    if (augId === "accelList" && statKey === "atk") {
      const stack = Number(aug?.accelListStack ?? pokemon?.accelListStack ?? 0);
      if (stack > 0) {
        const mult = Number((1 + 0.15 * stack).toFixed(2));
        val = Math.round(val * mult);
        logText += ` * ${mult} (액샐리스트[${stack}])`;
      }
    }

    // 만독불침: 모든 능력치 1.3배
    if (augId === "mandokbulchim") {
      val = Math.round(val * 1.3);
      logText += " * 1.3 (만독불침)";
    }

    // 곰 세마리가 한 집에 있어
    if (augId === "threeBearsHouse") {
      const mult = getBearMultiplier(pokemon, battle);
      val = Math.round(val * mult);
      logText += ` * ${mult} (곰 세마리가 한 집에 있어)`;
    }

    // 라바돈의 죽음 모자
    if (augId === "rabadonsDeathcap") {
      if (statKey === "catk") {
        val = Math.round(val * 1.3);
        logText += " * 1.3 (라바돈)";
      }
    }
    // 모 아니면 도
    else if (augId === "allOrNothing") {
      const pick = aug?.allOrNothingResult;
      if (pick === "atk") {
        if (statKey === "atk") {
          val = Math.round(val * 3);
          logText += " * 3 (모 아니면 도)";
        } else if (statKey === "catk") {
          val = Math.max(1, Math.floor(val / 2));
          logText += " / 2 (모 아니면 도)";
        }
      } else if (pick === "catk") {
        if (statKey === "catk") {
          val = Math.round(val * 3);
          logText += " * 3 (모 아니면 도)";
        } else if (statKey === "atk") {
          val = Math.max(1, Math.floor(val / 2));
          logText += " / 2 (모 아니면 도)";
        }
      }
    }
    // 아픈 건 싫으니까 방어력에 올인하려고 합니다.
    else if (augId === "allInDefense") {
      if (statKey === "def" || statKey === "cdef") {
        val = Math.round(val * 5);
        logText += " * 5 (방어력 올인)";
      } else if (statKey === "atk" || statKey === "catk" || statKey === "speed") {
        val = Math.max(1, Math.floor(val * 0.1));
        logText += " * 0.1 (방어력 올인)";
      }
    }
    // 리미터 해제: 공격, 특공, 스피드 3배
    else if (augId === "limiterRemoval") {
      if (statKey === "atk" || statKey === "catk" || statKey === "speed") {
        val = Math.round(val * 3);
        logText += " * 3 (리미터 해제)";
      }
    }
    // 미래융합－퓨처 퓨전: 팀의 강철/드래곤 포켓몬 수당 공/특공/스피드 0.5배씩 상승(1 + 0.5 * n)
    else if (augId === "futureFusion") {
      const team = pokemon?.team === "npc" ? [battle?.npc, battle?.npcBench1, battle?.npcBench2].filter(Boolean) : [battle?.player, battle?.playerBench1, battle?.playerBench2].filter(Boolean);
      const list = team.length > 0 ? team : [pokemon].filter(Boolean);
      const count = list.filter((p) => p?.type1 === "강철" || p?.type2 === "강철" || p?.type1 === "드래곤" || p?.type2 === "드래곤").length;
      if (count > 0 && (statKey === "atk" || statKey === "catk" || statKey === "speed")) {
        const mult = 1 + 0.5 * count;
        val = Math.round(val * mult);
        logText += ` * ${mult} (미래융합[${count}])`;
      }
    }
    // 드래곤 로어: HP가 절반 이상일 때 모든 능력치 2배 증가
    else if (augId === "dragonRoar") {
      const curHp = pokemon.hp;
      const maxHp = pokemon?.maxHp;
      const halfHp = Math.round(maxHp / 2);
      if (curHp >= halfHp) {
        val = Math.round(val * 2);
        logText += " * 2 (드래곤 로어)";
      }
    }
    // 헤이스트 버프: 스피드 1.3배 증가
    else if (augId === "hasteBuff" && statKey === "speed") {
      val = Math.round(val * 1.3);
      logText += " * 1.3 (헤이스트)";
    }
    // 메이플 용사 버프: 모든 능력치 30% 증가
    else if (augId === "mapleWarriorBuff") {
      val = Math.round(val * 1.3);
      logText += " * 1.3 (메이플 용사)";
    }
    // 아이언 월 버프: 방어, 특수방어 100% 증가
    else if (augId === "ironWallBuff" && (statKey === "def" || statKey === "cdef")) {
      val = Math.round(val * 2);
      logText += " * 2 (아이언 월)";
    } else if (augId === "rush" && (statKey === "atk" || statKey === "catk" || statKey === "speed")) {
      val = Math.round(val * 1.7);
      logText += " * 1.7 (돌진)";
    } else if (augId === "injungYeopo") {
      val = Math.round(val * 1.5);
      logText += " * 1.5 (인중여포)";
    } else if (augId === "mortalWill") {
      const mode = pokemon?.tempStatus?.spearAndShieldMode;
      if (mode === "spear") {
        if (statKey === "atk" || statKey === "catk") {
          val = Math.round(val * 2);
          logText += " * 2 (창과 방패-창)";
        } else if (statKey === "def" || statKey === "cdef") {
          val = Math.max(1, Math.round(val * 0.7));
          logText += " * 0.7 (창과 방패-창)";
        }
      } else if (mode === "shield") {
        if (statKey === "def" || statKey === "cdef") {
          val = Math.round(val * 2);
          logText += " * 2 (창과 방패-방패)";
        } else if (statKey === "atk" || statKey === "catk") {
          val = Math.max(1, Math.round(val * 0.7));
          logText += " * 0.7 (창과 방패-방패)";
        }
      }
    } else {
      const typeSlayerSpec = getTypeSlayerSpec(augId);
      if (typeSlayerSpec) {
        const stack = getTypeSlayerStack(pokemon, augId);
        if (stack > 0) {
          const mult = getTypeSlayerStackMultiplier(pokemon, augId);
          val = Math.round(val * mult);
          logText += ` * ${mult} (${typeSlayerSpec.name}[${stack}])`;
        }
      }
    }
  }

  // 탈진: 공격, 특공, 스피드를 70% 감소
  if (pokemon?.exhaustion && (statKey === "atk" || statKey === "catk" || statKey === "speed")) {
    val = Math.round(val * 0.3);
    logText += " * 0.3 (탈진)";
  }

  // 영웅의 메아리: 아군 모든 포켓몬의 공격과 특공 40% 상승
  if (hasTeamAug("echoOfHero") && (statKey === "atk" || statKey === "catk")) {
    val = Math.round(val * 1.4);
    logText += " * 1.4 (영웅의 메아리)";
  }

  // 그냥 쉬움: 전원 생존 승리 1회마다 모든 능력치가 100%씩 증가
  if (pokemon?.hasAugment?.("justEasy")) {
    const count = Number(pokemon.justEasyCount ?? 0);
    if (count > 0) {
      const multiplier = 1 + count;
      val = Math.round(val * multiplier);
      logText += ` * ${multiplier} (그냥 쉬움 ${count}회)`;
    }
  }

  // 천년 방패: 해당 포켓몬의 방어와 특수방어 2배
  if (pokemon?.hasAugment?.("millenniumShield") && (statKey === "def" || statKey === "cdef")) {
    val = Math.round(val * 2);
    logText += " * 2 (천년방패)";
  }

  // 총공세: 기본 방어/특방 1.5배, 총공세 상태 시 방어/특방 70% 감소 (* 0.3)
  if (pokemon?.hasAugment?.("allOut") && (statKey === "def" || statKey === "cdef")) {
    if (pokemon?.tempStatus?.allOutActive) {
      val = Math.max(1, Math.round(val * 0.3));
      logText += " * 0.3 (총공세)";
    } else {
      val = Math.round(val * 1.5);
      logText += " * 1.5 (총공세)";
    }
  }

  // 첫 왕 고드프리 / 위대한 전사 호라 루: 기본 모든 능력치 1.5배, HP 절반 이하 시 방어/특방 0.5배 & 공/특공/스피드 2배
  if (pokemon?.hasAugment?.("godfrey")) {
    const isHoarahLoux = Boolean(pokemon.maxHp > 0 && pokemon.hp <= pokemon.maxHp / 2);
    if (isHoarahLoux) {
      if (statKey === "def" || statKey === "cdef") {
        val = Math.max(1, Math.round(val * 0.5));
        logText += " * 0.5 (위대한 전사 호라 루)";
      } else {
        val = Math.round(val * 2);
        logText += " * 2 (위대한 전사 호라 루)";
      }
    } else {
      val = Math.round(val * 1.5);
      logText += " * 1.5 (첫 왕 고드프리)";
    }
  }

  // 혼란하다 혼란해!: 공격, 특공, 스피드 5배
  if (pokemon?.hasAugment?.("soConfused") && (statKey === "atk" || statKey === "catk" || statKey === "speed")) {
    val = Math.round(val * 5);
    logText += " * 5 (혼란하다 혼란해!)";
  }

  // "내가 파이어펀치가 될게": 공격, 특공 2배
  if (pokemon?.hasAugment?.("iWillBecomeFirePunch") && (statKey === "atk" || statKey === "catk")) {
    val = Math.round(val * 2);
    logText += ' * 2 ("내가 파이어펀치가 될게")';
  }

  // 일기토 승리: 해당 라운드 동안 승리한 진영의 모든 포켓몬 능력치 2배
  const duelWins = Number(battle?.duelWinCount?.[pokemon?.team] || 0);
  if (duelWins > 0) {
    const mult = 2 ** duelWins;
    val = Math.round(val * mult);
    logText += ` * ${mult} (일기토 승리)`;
  }

  // 영역전개: 이번 라운드 동안 필드 위 두 포켓몬의 모든 능력치 5배
  if (battle?.domainExpansionRoundActive && (pokemon === battle.player || pokemon === battle.npc)) {
    val = Math.round(val * 5);
    logText += " * 5 (영역전개)";
  }

  // 입자 방벽: 이번 라운드 동안 흡수한 데미지만큼 공격과 특수공격 증가
  if (pokemon?.hasAugment?.("particleBarrier") && (statKey === "atk" || statKey === "catk")) {
    const barrierBonus = Number(pokemon?.agument?.particleBarrierBonus || 0);
    if (barrierBonus > 0) {
      val += barrierBonus;
      logText += ` + ${barrierBonus} (입자 방벽)`;
    }
  }

  // 파워 본드: 모든 아군 강철 포켓몬의 공격, 특공, 스피드 3배, 방어와 특수방어 절반
  if (hasTeamAug("powerBond") && (pokemon?.type1 === "강철" || pokemon?.type2 === "강철")) {
    if (statKey === "atk" || statKey === "catk" || statKey === "speed") {
      val = Math.round(val * 3);
      logText += " * 3 (파워 본드)";
    } else if (statKey === "def" || statKey === "cdef") {
      val = Math.max(1, Math.floor(val / 2));
      logText += " / 2 (파워 본드)";
    }
  }

  // 천상천하 유아독존 (타 아군): 보유 포켓몬 외 아군 포켓몬의 모든 능력치 절반 감소
  if (!pokemon?.hasAugment?.("heavenAndEarth") && hasTeamAug("heavenAndEarth")) {
    val = Math.max(1, Math.round(val * 0.5));
    logText += " * 0.5 (천상천하 유아독존)";
  }

  // 방어구 부수기: 피격 포켓몬의 방어와 특수방어 스택당 15% 감소 (최대 3스택 = 45%)
  const armorBreakStacks = Number(pokemon?.tempStatus?.armorBreak || 0);
  if (armorBreakStacks > 0 && (statKey === "def" || statKey === "cdef")) {
    const reductionPercent = Math.min(45, armorBreakStacks * 15);
    val = Math.max(1, Math.round(val * (1 - reductionPercent / 100)));
    logText += ` * ${(1 - reductionPercent / 100).toFixed(2)} (방어구 부수기 -${reductionPercent}%)`;
  }

  // 뇌진탕: 뇌진탕 상태인 포켓몬의 모든 능력치 30% 감소 (* 0.7)
  if (Number(pokemon?.tempStatus?.concussion || 0) > 0) {
    val = Math.max(1, Math.round(val * 0.7));
    logText += " * 0.7 (뇌진탕 -30%)";
  }

  // 무형지독: 무형지독 증강을 지닌 포켓몬에게 독/맹독에 걸린 경우 모든 능력치 30% 감소 (* 0.7)
  if ((pokemon?.ailment?.poison || pokemon?.ailment?.mpoison) && pokemon?.ailment?.muhyeongjidok) {
    val = Math.max(1, Math.round(val * 0.7));
    logText += " * 0.7 (무형지독)";
  }

  // 공격 타겟 한정: 지정 타입 상대 시 모든 능력치 3배
  if (battle && STAT_KEYS.includes(statKey)) {
    const targetLimitAug = pokemon?.augments?.find((a) => a && a.id === "attackTargetLimit");
    if (targetLimitAug) {
      const opponent = pokemon.team === "player" ? battle.npc : pokemon.team === "npc" ? battle.player : battle.player === pokemon ? battle.npc : battle.player;
      if (opponent) {
        const types = Array.isArray(targetLimitAug.selectedTypes) ? targetLimitAug.selectedTypes : [];
        const isMatched = types.includes(opponent.type1) || Boolean(opponent.type2 && types.includes(opponent.type2));
        if (isMatched) {
          val = Math.round(val * 3);
          logText += " * 3 (공격 타겟 한정)";
        }
      }
    }
  }

  // 공격력 다운: 공격·특수공격 75% 감소
  if (statKey === "atk" || statKey === "catk") {
    const attackDownRate = Number(pokemon?.tempStatus?.attackDownRate || 0);
    if (attackDownRate > 0) {
      const mult = Math.max(0, 1 - attackDownRate);
      val = Math.max(1, Math.round(val * mult));
      logText += ` * ${Number(mult.toFixed(2))} (공격력 다운)`;
    }
  }

  // 베리어 브레이커: 방어 75% 감소
  if (statKey === "def") {
    const defenseDownRate = Number(pokemon?.tempStatus?.defenseDownRate || 0);
    if (defenseDownRate > 0) {
      const mult = Math.max(0, 1 - defenseDownRate);
      val = Math.max(1, Math.round(val * mult));
      logText += ` * ${Number(mult.toFixed(2))} (베리어 브레이커)`;
    }
  }

  // 실드 브레이커: 특수방어 75% 감소
  if (statKey === "cdef") {
    const spDefDownRate = Number(pokemon?.tempStatus?.spDefDownRate || 0);
    if (spDefDownRate > 0) {
      const mult = Math.max(0, 1 - spDefDownRate);
      val = Math.max(1, Math.round(val * mult));
      logText += ` * ${Number(mult.toFixed(2))} (실드 브레이커)`;
    }
  }

  // 움직임을 느리게 한다: 스피드 75% 감소
  if (statKey === "speed") {
    const speedDownRate = Number(pokemon?.tempStatus?.speedDownRate || 0);
    if (speedDownRate > 0) {
      const mult = Math.max(0, 1 - speedDownRate);
      val = Math.max(1, Math.round(val * mult));
      logText += ` * ${Number(mult.toFixed(2))} (움직임을 느리게 한다)`;
    }
  }

  // 빙룡창 트리슈라 서리: 중첩당 모든 능력치 30% 감소
  const trishulaFrost = Number(pokemon?.tempStatus?.trishulaFrost || 0);
  if (trishulaFrost > 0) {
    const frostMultiplier = Math.max(0, 1 - trishulaFrost * 0.3);
    val = Math.max(1, Math.round(val * frostMultiplier));
    logText += ` * ${frostMultiplier.toFixed(2)} (서리 ${trishulaFrost}중첩)`;
  }

  // 서리지대: 얼음타입이 아닌 포켓몬의 스피드 90% 감소 (* 0.1)
  if (statKey === "speed" && battle) {
    const isNpcSide = pokemon?.team === "npc" || [battle.npc, battle.npcBench1, battle.npcBench2].includes(pokemon);
    const side = isNpcSide ? "npc" : "player";
    const isIceType = pokemon?.type1 === "얼음" || pokemon?.type2 === "얼음";
    if (battle?.field?.[side]?.frostZone && !isIceType) {
      val = Math.max(1, Math.round(val * 0.1));
      logText += " * 0.1 (서리지대 -90%)";
    }
  }

  // 오우, 제대로 놀아보자!: 보유한 생존 아군이 교체 대기중일 경우 모든 아군 포켓몬의 스피드 30% 증가
  if (statKey === "speed" && battle && !pokemon?.faint && pokemon?.hp > 0) {
    const isNpcSide = pokemon?.team === "npc" || [battle.npc, battle.npcBench1, battle.npcBench2].includes(pokemon);
    const benchTeam = (isNpcSide ? [battle.npcBench1, battle.npcBench2] : [battle.playerBench1, battle.playerBench2]).filter(Boolean);
    const benchHolders = benchTeam.filter((ally) => !ally.faint && ally.hp > 0 && ally.hasAugment?.("ampItUp"));
    if (benchHolders.length > 0) {
      val = Math.round(val * 1.3);
      logText += " * 1.3 (오우, 제대로 놀아보자!)";
    }
  }

  // 스탯 합산 증강 (오른손엔 방패 왼손엔 검 / 로스트 테크놀로지): 무한 재귀 방지
  const skipStatSum = Boolean(options?.skipStatSum || options?.skipSwordAndShield);
  if (!skipStatSum) {
    for (const aug of STAT_SUM_AUGMENTS) {
      if (pokemon?.hasAugment?.(aug.id) && aug.keys.includes(statKey)) {
        const otherKey = aug.keys[0] === statKey ? aug.keys[1] : aug.keys[0];
        const otherVal = getAugmentedStat(pokemon, otherKey, battle, { ...options, skipStatSum: true });
        val += otherVal;
        logText += ` + ${otherVal} (${otherKey}: ${aug.name})`;
      }
    }
  }

  logText += ` = ${val}`;
  if (!skipStatSum && pokemon?.log?.getStat) {
    pokemon.log.getStat[statKey] = logText;
  }

  return val;
};

export const getHighestStatInfo = (pokemon, battle = null) => {
  const baseStatObj = pokemon?.stat;
  if (!baseStatObj) return null;

  let best = null;
  for (const statKey of STAT_KEYS) {
    if (typeof baseStatObj[statKey] !== "number") continue;
    const augmented = getAugmentedStat(pokemon, statKey, battle);
    const rank = Number(pokemon?.tempStatus?.rank?.[statKey] ?? 0);
    const effective = augmented * getMultiplier(rank);
    if (!best || effective > best.effective) {
      best = {
        statKey,
        label: STAT_LABELS[statKey],
        augmented,
        rank,
        effective,
        displayValue: Math.floor(effective),
      };
    }
  }
  return best;
};

export const STAT_KEYS = ["atk", "def", "catk", "cdef", "speed"];

export const STAT_LABELS = {
  atk: "공격",
  def: "방어",
  catk: "특공",
  cdef: "특방",
  speed: "스피드",
};
