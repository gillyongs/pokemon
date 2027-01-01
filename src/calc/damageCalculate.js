import { typeCheckOnBattle } from "./typeEffectCalculate";
import { getMultiplier } from "./rankStat";
import { noNullItem } from "../entity/Item";
import { isAilmentCheck } from "../service/ailment";
import { speedCheck, speedCalculate } from "./speedCheck";
import { skillTypeCalculate } from "./skillTypeCalculate";
import { consoleLog } from "../util/consoleLog";
import { getAugmentedStat } from "./getStat";
import { getStabMultiplier } from "../entity/Skill/Terastal";
import { hasSomehowWorkOut } from "../util/randomCheck";
import { getTypeSlayerAttackResult } from "../entity/Augment/special/typeSlayer";

// 3. atk랑 catk중 더 높은 값 구하는 공통함수 (adaptiveAtk feature / 마법공학 파괴광선 등)
export const getHigherAtkStat = (atkVal, catkVal) => {
  return atkVal > catkVal ? "atk" : "catk";
};

export const isAdaptiveAtkSkill = (skill, attackPokemon) => Boolean(skill?.feature?.adaptiveAtk) || Boolean(attackPokemon?.hasAugment?.("lostTechnologyHyperBeam") && skill?.name === "파괴광선");

export const isSerialSkill = (skill, pokemon = null) =>
  Boolean(skill?.feature?.serial) || Boolean(skill?.name === "파이어펀치" && pokemon?.hasAugment?.("firePunchHeIsGod"));

export const getPokemonCombatStats = (pokemon, battle, noRank = false) => {
  const rankMult = (statKey) => (noRank ? 1 : getMultiplier(pokemon?.tempStatus?.rank?.[statKey] ?? 0));
  const stats = {
    atk: getAugmentedStat(pokemon, "atk", battle) * rankMult("atk"),
    catk: getAugmentedStat(pokemon, "catk", battle) * rankMult("catk"),
    def: getAugmentedStat(pokemon, "def", battle) * rankMult("def"),
    cdef: getAugmentedStat(pokemon, "cdef", battle) * rankMult("cdef"),
  };
  return applyStatSwapAugments(stats, pokemon);
};
export const damageCalculate = (battle, num, ai, override = null) => {
  // 데미지를 "계산"만 해서 주는 함수
  // battle 객체 내부의 값을 바꾸지 않는다 (log 제외)
  // => 지닌 아이템, 특성이 바뀌는 기합의띠, 탈은 attackDamage 함수에서 처리한다
  // num은 연속기 횟수 (트악 위력보정)
  // ai가 스킬 점수 계산할때도 쓴다
  const attackPokemon = override?.atkPokemon || battle[battle.turn.atk];
  const defensePokemon = override?.defPokemon || battle[battle.turn.def];

  const skillNumber = battle.turn.atkSN;
  const originSkill = override?.skill || attackPokemon.skill[skillNumber]; // 시전 스킬
  const calculatedType = skillTypeCalculate(battle, originSkill, attackPokemon);
  let skill = originSkill && originSkill.type !== calculatedType ? { ...originSkill, type: calculatedType } : originSkill;

  const atkAbil = attackPokemon.abil?.name;
  const defAbil = defensePokemon.abil?.name;

  const isMustCritical = Boolean(skill?.feature?.mustCritical || skill?.fatalStrike || (attackPokemon?.hasAugment?.("aThousandBlazingSuns") && Boolean(defensePokemon?.ailment?.burn)));
  const isCritical = ai ? isMustCritical : Boolean(attackPokemon.turn.critical);
  // NPC 데미지 계산시엔 확정급소가 아니면 급소 보정을 하지 않는다 (난수 제거)

  const noTggAtk = !attackPokemon.abil?.feature?.tgg;

  if (ai) {
    const typeDamage = typeCheckOnBattle(battle, skill, attackPokemon, defensePokemon); // 상성 보정
    if (typeDamage === 0) return 0; // 고스트포켓몬에게 지구던지기를 쓰는 경우
    if (skill.feature.oneShot && defAbil === "옹골참") return 0; // 특성이 옹골참인 상대에게 일격기를 쓰는 경우
    if (skill.name === "절대영도" && (defensePokemon.type1 === "얼음" || defensePokemon.type2 === "얼음")) return 0; // 얼음타입 포켓몬에게 절대영도를 쓰는 경우
    if (skill.type === "불꽃" && defAbil === "타오르는불꽃") return 0;
  }

  // 데미지가 고정인 스킬들 ===============================================================================================

  if (skill.feature.oneShot) {
    //일격기
    return defensePokemon.maxHp;
  }
  if (skill.name === "생츄어리") {
    // 적의 체력을 1로 만든다
    return Math.max(0, defensePokemon.hp - 1);
  }
  if (skill.name === "카타스트로피" || skill.name === "자연의분노") {
    // 현재 체력의 절반을 깎는 스킬
    return defensePokemon.hp / 2;
  }
  if (skill.name === "지구던지기") {
    if (ai && (battle.player.type1 === "고스트" || battle.player.type2 === "고스트")) return 0;
    return 50;
  }
  if (skill.name === "죽기살기") {
    if (ai && (defensePokemon.type1 === "고스트" || defensePokemon.type2 === "고스트")) return 0;
    const diff = defensePokemon.hp - attackPokemon.hp;
    return diff > 0 ? diff : 0;
  }
  if (skill.name === "목숨걸기") {
    if (ai && (battle.player.type1 === "고스트" || battle.player.type2 === "고스트")) return 0;
    return attackPokemon.hp;
  }
  if (skill.feature.counter) {
    // 미러코트, 카운터, 메탈버스트
    // 성공 실패 조건은 skillRequirement에서 관리
    const mult = skill.feature.counterMult || 2;
    return Math.floor(attackPokemon.turn.recentDamageGet * mult);
  }

  // 스탯 ================================================================================================================

  // 1. 공격자 / 방어자 스탯 선언 (getAugmentedStat * getMultiplier)
  const atkCombat = getPokemonCombatStats(attackPokemon, battle, false);
  let { atk, catk, def, cdef } = atkCombat;

  const defCombat = getPokemonCombatStats(defensePokemon, battle, false);
  let { atk: defAtk, def: defDef, cdef: defCdef } = defCombat;

  const noRankAtkCombat = getPokemonCombatStats(attackPokemon, battle, true);
  let { atk: noRankAtk, catk: noRankCatk, def: noRankDef, cdef: noRankCdef } = noRankAtkCombat;

  const noRankDefCombat = getPokemonCombatStats(defensePokemon, battle, true);
  let { atk: noRankDefAtk, def: noRankDefDef, cdef: noRankDefCdef } = noRankDefCombat;

  // 2. 오른손엔 방패, 과거의 영광(특수), 그 긴거는 getPokemonCombatStats(applyStatSwapAugments)에서 우선 처리됨
  // (atk와 def 중 높은 값으로 덮어 씌움, catk와 cdef 중 높은 값으로 덮어 씌움 등)

  // 3. atk랑 catk중 더 높은 값 구하는 공통함수를 파서 테라버스트, 파괴광선, 궈렌다, 만천화우에서 사용
  if (isAdaptiveAtkSkill(skill, attackPokemon)) {
    skill = { ...skill, stype: getHigherAtkStat(atk, catk) };
  }

  // 공격/방어에 반영할 스탯 및 수치 결정
  let attackStat = skill.stype;
  let defenseStat = "";
  let atkStat = 0;
  let defStat = 0;

  if (skill.stype === "atk") {
    defenseStat = "def";
    atkStat = atk;
    defStat = defDef;
  } else if (skill.stype === "catk") {
    defenseStat = "cdef";
    atkStat = catk;
    defStat = defCdef;
    if (skill.name === "사이코쇼크" || skill.name === "사이코브레이크") {
      defenseStat = "def";
      defStat = defDef;
    }
  }

  if (skill.name === "바디프레스") {
    attackStat = "def";
    atkStat = def;
    defenseStat = "def";
    defStat = defDef;
  } else if (skill.feature?.adaptiveDef) {
    if (def >= cdef) {
      attackStat = "def";
      atkStat = def;
      defenseStat = "def";
      defStat = defDef;
    } else {
      attackStat = "cdef";
      atkStat = cdef;
      defenseStat = "cdef";
      defStat = defCdef;
    }
  }

  // 랭크업 및 천진, 급소, 성스러운칼 처리
  if (defAbil === "천진" && noTggAtk) {
    atkStat = attackStat === "def" ? noRankDef : attackStat === "cdef" ? noRankCdef : attackStat === "catk" ? noRankCatk : noRankAtk;
  }
  const curNoRankAtk = attackStat === "def" ? noRankDef : attackStat === "cdef" ? noRankCdef : attackStat === "catk" ? noRankCatk : noRankAtk;
  if (isCritical && atkStat < curNoRankAtk) {
    atkStat = curNoRankAtk;
  }

  const hasSacredSword = skill.skillEffectList?.some((effect) => effect.name === "천진");
  if (atkAbil === "천진" || hasSacredSword) {
    defStat = defenseStat === "cdef" ? noRankDefCdef : noRankDefDef;
  }
  const curNoRankDef = defenseStat === "cdef" ? noRankDefCdef : noRankDefDef;
  if (isCritical && defStat > curNoRankDef) {
    defStat = curNoRankDef;
  }

  atkStat = Math.floor(atkStat);
  defStat = Math.floor(defStat);

  // 4. 기술이 속임수면 마지막에 그냥 상대 atk 값으로 덮어 씌운다
  if (skill.name === "속임수") {
    attackStat = "atk";
    defenseStat = "def";
    defStat = defDef;
    atkStat = defAbil === "천진" ? Math.floor(noRankDefAtk) : Math.floor(defAtk);
  }
  // 스탯 보정 ======================================================================================================
  let atkStr = atkStat + "(" + attackStat + ")";
  let defStr = defStat + "(" + defenseStat + ")";
  const cubeStats = attackPokemon?.cubeStats;

  // 공격 (atk) ===================================
  if (skill.stype === "atk") {
    const isDynamax = attackPokemon.tempStatus?.dynamax > 0;
    // 바디프레스나 속임수는 '물리기'면 구애머리띠나 화상이 적용된다. (다이맥스 중에는 구애 효과 무효)
    if (attackPokemon.item === "구애머리띠" && !isDynamax) {
      atkStat *= 1.5;
      atkStr += " * 1.5 (구애머리띠)";
    }

    const isStatus = Object.values(attackPokemon.ailment).some((v) => v !== null);
    if (atkAbil === "근성" && isStatus) {
      atkStat *= 1.5;
      atkStr += " * 1.5 (근성)";
    }
    if (atkAbil === "천하장사") {
      atkStat *= 2;
      atkStr += " * 2 (천하장사)";
    }
    if (atkAbil === "패스트스타트" && (attackPokemon.tempStatus?.turnsOnField ?? 0) >= 5) {
      atkStat *= 2;
      atkStr += " * 2 (패스트스타트)";
    }
    if (atkAbil === "슬로스타트" && (attackPokemon.tempStatus?.turnsOnField ?? 0) < 5) {
      atkStat *= 0.5;
      atkStr += " * 0.5 (슬로스타트)";
    }
    if (atkAbil === "무아지경" && !isDynamax) {
      atkStat *= 1.5;
      atkStr += " * 1.5 (무아지경)";
    }

    if (attackPokemon.tempStatus.protosynthesis === "atk") {
      atkStat *= 1.3;
      atkStr += " * 1.3 (고대활성)";
    }

    if (attackPokemon.tempStatus.quarkDrive === "atk") {
      atkStat *= 1.3;
      atkStr += " * 1.3 (쿼크차지)";
    }

    if (attackPokemon.ailment.burn !== null && attackStat === "atk" && atkAbil !== "근성" && !attackPokemon.hasAugment?.("iWillBecomeFirePunch")) {
      // 화상 상태이면 공격력 절반
      atkStat *= 0.5;
      atkStr += " * 0.5 (화상)";
    }

    const defFieldAtk = battle.field[battle.turn.def];
    if (defFieldAtk.reflect || defFieldAtk.auroraVeil) {
      // 리플렉터와 오로라베일은 중첩되지 않는다
      const wallName = defFieldAtk.reflect ? "리플렉터" : "오로라베일";
      if (skill.feature?.wallBreaker || atkAbil === "틈새포착") {
        atkStr += ` * 1 (${wallName} 무효)`;
      } else {
        atkStat *= 0.5;
        atkStr += ` * 0.5 (${wallName})`;
      }
    }

    if (defAbil === "재앙의목간" && atkAbil !== "재앙의목간") {
      if (noTggAtk) {
        // 공격, 특공을 떨구는 목간, 그릇만 틀깨기가 적용된다.
        // (틀깨기는 상태 특성에 영향을 받지 않고 '공격'할 수 있는 특성이다)
        atkStat *= 0.75;
        atkStr += " * 0.75 (재앙의목간)";
      }
    }
    if (atkAbil === "진홍빛고동" && battle.isSunny) {
      atkStat *= 1.3;
      atkStr += " * 1.3 (진홍빛고동)";
    }

    if (attackPokemon?.hasAugment?.("skyscraper")) {
      const myAtk = getAugmentedStat(attackPokemon, "atk", battle);
      const targetAtk = getAugmentedStat(defensePokemon, "atk", battle);
      if (targetAtk > myAtk) {
        atkStat += 1000;
        atkStr += " + 1000 (히어로의 무대)";
      }
    }
  }

  // 특공 (catk) ===================================
  if (skill.stype === "catk") {
    if (atkAbil === "선파워" && battle.isSunny) {
      atkStat *= 1.5;
      atkStr += " * 1.5 (선파워)";
    }
    if (attackPokemon.item === "구애안경" && !(attackPokemon.tempStatus?.dynamax > 0)) {
      atkStat *= 1.5;
      atkStr += " * 1.5 (구애안경)";
    }
    if (attackPokemon.item === "마음의물방울" && attackPokemon.hasAugment?.("soulDew") && (attackPokemon.name.includes("라티오스") || attackPokemon.name.includes("라티아스"))) {
      atkStat *= 1.5;
      atkStr += " * 1.5 (마음의물방울)";
    }
    if (defAbil === "재앙의그릇" && atkAbil !== "재앙의그릇") {
      if (noTggAtk) {
        atkStat *= 0.75;
        atkStr += " * 0.75 (재앙의그릇)";
      }
    }

    if (attackPokemon?.hasAugment?.("skyscraper")) {
      const myCatk = getAugmentedStat(attackPokemon, "catk", battle);
      const targetCatk = getAugmentedStat(defensePokemon, "catk", battle);
      if (targetCatk > myCatk) {
        atkStat += 1000;
        atkStr += " + 1000 (히어로의 무대)";
      }
    }

    const defFieldCatk = battle.field[battle.turn.def];
    if (defFieldCatk.lightScreen || defFieldCatk.auroraVeil) {
      // 사이코쇼크는 특수기이므로 빛의장막 영향을 받는다
      // 빛의장막과 오로라베일은 중첩되지 않는다
      const wallName = defFieldCatk.lightScreen ? "빛의장막" : "오로라베일";
      if (skill.feature?.wallBreaker || atkAbil === "틈새포착") {
        atkStr += ` * 1 (${wallName} 무효)`;
      } else {
        atkStat *= 0.5;
        atkStr += ` * 0.5 (${wallName})`;
      }
    }

    if (attackPokemon.tempStatus.protosynthesis === "catk") {
      atkStat *= 1.3;
      atkStr += " * 1.3 (고대활성)";
    }
    if (attackPokemon.tempStatus.quarkDrive === "catk") {
      atkStat *= 1.3;
      atkStr += " * 1.3 (쿼크차지)";
    }
    if (atkAbil === "하드론엔진" && battle.field.terrain.isElectricField) {
      atkStat *= 1.3;
      atkStr += " * 1.3 (하드론엔진)";
    }
  }

  // 방어 (def) ===================================
  if (defenseStat === "def") {
    if (defensePokemon.tempStatus.protosynthesis === "def") {
      defStat *= 1.3;
      defStr += " * 1.3 (고대활성)";
    }
    if (defensePokemon.tempStatus.quarkDrive === "def") {
      defStat *= 1.3;
      defStr += " * 1.3 (쿼크차지)";
    }
    if (atkAbil === "재앙의검" && defAbil !== "재앙의검") {
      defStat *= 0.75;
      defStr += " * 0.75 (재앙의검)";
    }
    if (defensePokemon.item === "진화의휘석" && (defensePokemon.feature?.evo || defensePokemon.hasAugment?.("eviolite"))) {
      defStat *= 1.5;
      defStr += " * 1.5 (진화의휘석)";
    }
    if (battle.isSnow && (defensePokemon.type1 === "얼음" || defensePokemon.type2 === "얼음")) {
      defStat *= 1.5;
      defStr += " * 1.5 (설경+얼음)";
    }
    if (cubeStats?.defIgnore > 0) {
      const defIgnoreMult = Number(Math.max(0.01, (100 - cubeStats.defIgnore) / 100).toFixed(2));
      defStat *= defIgnoreMult;
      defStr += ` * ${defIgnoreMult} (방어율 무시 ${cubeStats.defIgnore}%)`;
    }
  }

  // 특방 (cdef) ===================================
  if (defenseStat === "cdef") {
    if (defensePokemon.item === "돌격조끼") {
      defStat *= 1.5;
      defStr += " * 1.5 (돌격조끼)";
    }
    if (defensePokemon.item === "마음의물방울" && defensePokemon.hasAugment?.("soulDew") && (defensePokemon.name.includes("라티오스") || defensePokemon.name.includes("라티아스"))) {
      defStat *= 1.5;
      defStr += " * 1.5 (마음의물방울)";
    }
    if (defensePokemon.tempStatus.protosynthesis === "cdef") {
      defStat *= 1.3;
      defStr += " * 1.3 (고대활성)";
    }
    if (defensePokemon.tempStatus.quarkDrive === "cdef") {
      defStat *= 1.3;
      defStr += " * 1.3 (쿼크차지)";
    }
    if (atkAbil === "재앙의구슬" && defAbil !== "재앙의구슬") {
      defStat *= 0.75;
      defStr += " * 0.75 (재앙의구슬)";
    }
    if (defensePokemon.item === "진화의휘석" && (defensePokemon.feature?.evo || defensePokemon.hasAugment?.("eviolite") || defensePokemon.hasAugment?.("진화의 휘석"))) {
      defStat *= 1.5;
      defStr += " * 1.5 (진화의휘석)";
    }
    if (battle.isSandstorm && (defensePokemon.type1 === "바위" || defensePokemon.type2 === "바위")) {
      defStat *= 1.5;
      defStr += " * 1.5 (모래바람+바위)";
    }
    const hasVoidStaff = attackPokemon?.hasAugment?.("voidStaff");
    if (hasVoidStaff) {
      defStat *= 0.6;
      defStr += " * 0.6 (공허의 지팡이 마관)";
    }
    const hasSlickSpoon = attackPokemon?.hasAugment?.("slickSpoon");
    if (hasSlickSpoon) {
      defStat *= 0.3;
      defStr += " * 0.3 (틈새포착스푼)";
    }
    if (cubeStats?.defIgnore > 0) {
      const defIgnoreMult = Number(Math.max(0.01, (100 - cubeStats.defIgnore) / 100).toFixed(2));
      defStat *= defIgnoreMult;
      defStr += ` * ${defIgnoreMult} (방어율 무시 ${cubeStats.defIgnore}%)`;
    }
  }

  // 드래곤 슬레이어 / 역천개명 / 빠루: 지정 타입을 상대로 공격/특공 3배
  const typeSlayerAtk = getTypeSlayerAttackResult(attackPokemon, defensePokemon);
  if (typeSlayerAtk.mult > 1) {
    atkStat *= typeSlayerAtk.mult;
    atkStr += ` * ${typeSlayerAtk.mult} (${typeSlayerAtk.labels.join(", ")})`;
  }

  // 고독: 중독된 포켓몬을 상대로 모든 능력치가 1.5배 증가
  const isDefPoisoned = Boolean(defensePokemon?.ailment?.poison || defensePokemon?.ailment?.mpoison);
  if (attackPokemon?.hasAugment?.("godok") && isDefPoisoned) {
    atkStat *= 1.5;
    atkStr += " * 1.5 (고독)";
  }

  const isAtkPoisoned = Boolean(attackPokemon?.ailment?.poison || attackPokemon?.ailment?.mpoison);
  if (defensePokemon?.hasAugment?.("godok") && isAtkPoisoned) {
    defStat *= 1.5;
    defStr += " * 1.5 (고독)";
  }

  // 인생의 동반자: 모든 능력치가 1.1배 증가
  if (attackPokemon.hasAugment("lifePartner")) {
    atkStat *= 1.1;
    atkStr += " * 1.1 (인생의 동반자)";
  }
  if (defensePokemon.hasAugment("lifePartner")) {
    defStat *= 1.1;
    defStr += " * 1.1 (인생의 동반자)";
  }

  // 라스트 사무라이: 해당 포켓몬이 마지막에 홀로 남았을 경우 공격과 특수공격이 2.5배 증가
  if (attackPokemon.hasAugment("lastSamurai")) {
    const side = attackPokemon.team === "npc" ? "npc" : "player";
    if (battle.isLastPokemon(side)) {
      atkStat *= 2.5;
      atkStr += " * 2.5 (라스트 사무라이)";
    }
  }

  // 나를 믿는 내가 최강이다!: 아군의 남은 포켓몬 수가 상대보다 적을 때 공격과 특수공격이 2.5배 증가
  if (attackPokemon.hasAugment("believeInMyself")) {
    const side = attackPokemon.team === "npc" ? "npc" : "player";
    if (battle.hasFewerPokemonThanOpponent(side)) {
      atkStat *= 2.5;
      atkStr += " * 2.5 (나를 믿는 내가 최강이다!)";
    }
  }

  // 일대일 결투에선, 팔레르모를 익힌 제가 유리합니다.: 양측 모두 생존 포켓몬이 1마리뿐일 때 공격/특수공격 3배 증가
  if (attackPokemon.hasAugment("palermoDuel") && battle?.isOneOnOne?.()) {
    atkStat *= 3;
    atkStr += " * 3 (팔레르모)";
  }

  // 참고로, 난 혼자인 편이 더 강하다고?: 마지막에 홀로 남았을 경우 2배, 그 외에는 0.9배
  if (attackPokemon.hasAugment("strongerAlone")) {
    const side = attackPokemon.team === "npc" ? "npc" : "player";
    const mult = battle.isLastPokemon(side) ? 2 : 0.9;
    atkStat *= mult;
    atkStr += ` * ${mult} (혼자인 편이 더 강하다고?)`;
  }

  // 라스트 맨 스탠딩: 해당 포켓몬이 마지막에 홀로 남았을 경우 방어와 특수방어가 2.5배 증가
  if (defensePokemon.hasAugment("lastManStanding")) {
    const side = defensePokemon.team === "npc" ? "npc" : "player";
    if (battle.isLastPokemon(side)) {
      defStat *= 2.5;
      defStr += " * 2.5 (라스트 맨 스탠딩)";
    }
  }

  // 나를 믿는 내가 최강이다!: 아군의 남은 포켓몬 수가 상대보다 적을 때 방어와 특수방어가 2.5배 증가
  if (defensePokemon.hasAugment("believeInMyself")) {
    const side = defensePokemon?.team === "npc" ? "npc" : "player";
    if (battle.hasFewerPokemonThanOpponent(side)) {
      defStat *= 2.5;
      defStr += " * 2.5 (나를 믿는 내가 최강이다!)";
    }
  }

  // 일대일 결투에선, 팔레르모를 익힌 제가 유리합니다.: 양측 모두 생존 포켓몬이 1마리뿐일 때 방어/특수방어 3배 증가
  if (defensePokemon.hasAugment("palermoDuel") && battle?.isOneOnOne?.()) {
    defStat *= 3;
    defStr += " * 3 (팔레르모)";
  }

  // 참고로, 난 혼자인 편이 더 강하다고?: 마지막에 홀로 남았을 경우 2배, 그 외에는 0.9배
  if (defensePokemon.hasAugment("strongerAlone")) {
    const side = defensePokemon?.team === "npc" ? "npc" : "player";
    const mult = battle.isLastPokemon(side) ? 2 : 0.9;
    defStat *= mult;
    defStr += ` * ${mult} (혼자인 편이 더 강하다고?)`;
  }

  // 위력 ======================================================================================================

  let power = powerCalculate(battle, skill, num, ai, attackPokemon);
  // 위력이 바뀌는 기술은 여기서 처리
  // ex) 해수스파우팅, 탁쳐서 떨구기

  // 고정공식 ======================================================================================================

  let damage = (22 * power * atkStat) / 50 / defStat; //고정 공식
  attackPokemon.log.damage1 = "22 * " + power + "(위력) * [" + atkStr + "] / 50 / [" + defStr + "]";

  // 날씨 ==========================================================

  if (battle.isRainy) {
    if (skill.type === "물") {
      damage *= 1.5;
      attackPokemon.log.damage1 += " * 1.5 (비+물)";
    }
    if (skill.type === "불꽃") {
      damage *= 0.5;
      attackPokemon.log.damage1 += " * 0.5 (비+불꽃)";
    }
  }
  if (battle.isSunny) {
    if (skill.type === "불꽃") {
      damage *= 1.5;
      attackPokemon.log.damage1 += " * 1.5 (쾌청+불)";
    }
    if (skill.type === "물") {
      if (skill.name === "하이드로스팀") {
        damage *= 1.5;
        attackPokemon.log.damage1 += " * 1.5 (쾌청+하이드로스팀)";
      } else {
        damage *= 0.5;
        attackPokemon.log.damage1 += " * 0.5 (쾌청+물)";
      }
    }
  }

  // 필드 ==========================================================

  const field = battle.field.terrain.get();
  if (field !== null) {
    if (!attackPokemon.isFlying(battle)) {
      if (field === "그래스필드" && skill.type === "풀") {
        damage *= 1.3;
        attackPokemon.log.damage1 += " * 1.3 (그래스필드+풀)";
      }
      if (field === "일렉트릭필드" && skill.type === "전기") {
        damage *= 1.3;
        attackPokemon.log.damage1 += " * 1.3 (일렉트릭필드+전기)";
      }
      if (field === "사이코필드" && skill.type === "에스퍼") {
        damage *= 1.3;
        attackPokemon.log.damage1 += " * 1.3 (사이코필드+에스퍼)";
      }
    }

    if (field === "그래스필드" && skill.name === "지진") {
      damage *= 0.5; //비행여부 상관없이 적용됨
      attackPokemon.log.damage1 += " * 0.5 (그래스필드+지진)";
    }

    const isDefFlying = defensePokemon.isFlying(battle);
    if (field === "미스트필드" && skill.type === "드래곤" && !isDefFlying) {
      damage *= 0.5;
      attackPokemon.log.damage1 += " * 0.5 (미스트필드+드래곤)";
    }
  }

  // 아이템 ==========================================================

  if (skill.feature?.punch && attackPokemon.item === "펀치글러브") {
    damage *= 1.1;
    attackPokemon.log.damage1 += " * 1.1 (펀치글러브)";
  }

  if (skill.type === "물" && attackPokemon.item === "신비의물방울") {
    damage *= 1.2;
    attackPokemon.log.damage1 += " * 1.2 (신비의물방울)";
  }

  if (skill.type === "얼음" && attackPokemon.item === "녹지않는얼음") {
    damage *= 1.2;
    attackPokemon.log.damage1 += " * 1.2 (녹지않는얼음)";
  }

  if (defensePokemon?.tempStatus?.glaiveRush) {
    damage *= 2;
    attackPokemon.log.damage1 += " * 2 (대검돌격 디메리트)";
  }

  if (skill.type === "악" && attackPokemon.item === "검은안경") {
    damage *= 1.2;
    attackPokemon.log.damage1 += " * 1.2 (검은안경)";
  }

  if (skill.type === "강철" && attackPokemon.item === "금속코트") {
    damage *= 1.2;
    attackPokemon.log.damage1 += " * 1.2 (금속코트)";
  }

  if (skill.type === "고스트" && attackPokemon.item === "저주의부적") {
    damage *= 1.2;
    attackPokemon.log.damage1 += " * 1.2 (저주의부적)";
  }

  if (skill.type === "페어리" && attackPokemon.item === "요정의깃털") {
    damage *= 1.2;
    attackPokemon.log.damage1 += " * 1.2 (요정의깃털)";
  }

  if (skill.type === "노말" && attackPokemon.item === "노말주얼") {
    damage *= 1.3;
    attackPokemon.log.damage1 += " * 1.3 (노말주얼)";
  }

  if (attackPokemon.item === "마음의물방울" && (skill.type === "에스퍼" || skill.type === "드래곤") && !attackPokemon.hasAugment?.("soulDew") && (attackPokemon.name.includes("라티오스") || attackPokemon.name.includes("라티아스"))) {
    damage *= 1.2;
    attackPokemon.log.damage1 += " * 1.2 (마음의물방울)";
  }

  // 메트로놈 =========================================================
  const metronomeTier = Number(attackPokemon?.metronomeTier || 1);
  const hasTripleMetronome = Boolean(attackPokemon?.hasAugment?.("tripleMetronome") || metronomeTier >= 3);
  const skillUseCount = Number(skill?.useCount ?? 0);
  const metronomeStack = hasTripleMetronome ? skillUseCount : attackPokemon.tempStatus.sameSkillCount;

  // 메트로놈 (도구)
  if (attackPokemon.item === "메트로놈") {
    if (metronomeStack > 0) {
      const boost = Math.min(metronomeStack, 5) * 0.5;
      const mult = 1 + boost;
      damage *= mult;
      attackPokemon.log.damage1 += ` * ${mult.toFixed(1)} (메트로놈 ${metronomeStack}스택)`;
    }
  }

  // 증강: 메트로놈 (기본 50%, 더블 100%, 트리플 150%씩 최대 5회)
  if (attackPokemon?.hasAugment?.("metronome")) {
    if (metronomeStack > 0) {
      const hasTriple = hasTripleMetronome;
      const hasDouble = Boolean(attackPokemon?.hasAugment?.("doubleMetronome") || metronomeTier >= 2);
      const step = hasTriple ? 1.5 : hasDouble ? 1.0 : 0.5;
      const boost = Math.min(metronomeStack, 5) * step;
      const mult = 1 + boost;
      damage *= mult;
      attackPokemon.log.damage1 += ` * ${mult.toFixed(1)} (증강 메트로놈 ${metronomeStack}스택)`;
    }
  }

  // 특성: 메트로놈
  if (atkAbil === "메트로놈") {
    if (metronomeStack > 0) {
      const boost = Math.min(metronomeStack, 5) * 0.5;
      const mult = 1 + boost;
      damage *= mult;
      attackPokemon.log.damage1 += ` * ${mult.toFixed(1)} (특성 메트로놈 ${metronomeStack}스택)`;
    }
  }

  // 특성 ===========================================================================================

  if (defAbil === "멀티스케일" && defensePokemon.hp === defensePokemon.maxHp) {
    if (noTggAtk) {
      damage *= 0.5;
      attackPokemon.log.damage1 += " * 0.5 (멀티스케일)";
    }
    // 멀티스케일은 공격 데미지에만 적용된다
    // 혼란 자해 데미지에 적용 안되다함 (위키피셜)
    // 생구에 멀스 적용 안됨
    // 고정 데미지 기술(일격기, 카운터, 지구던지기, 카타스트로피)도 적용 안 됨
  }

  // 복슬복슬: 직접 공격 기술(접촉기) 피격 시 데미지 절반, 불꽃 타입 기술 피격 시 데미지 2배
  if (defAbil === "복슬복슬" && noTggAtk) {
    if (skill.feature?.touch) {
      damage *= 0.5;
      attackPokemon.log.damage1 += " * 0.5 (복슬복슬 접촉)";
    }
    if (skill.type === "불꽃") {
      damage *= 2;
      attackPokemon.log.damage1 += " * 2 (복슬복슬 불꽃)";
    }
  }

  // 파동의방호: 직접 공격 기술(접촉기) 피격 시 데미지 절반
  if (defAbil === "파동의방호" && noTggAtk && skill.feature?.touch) {
    damage *= 0.5;
    attackPokemon.log.damage1 += " * 0.5 (파동의방호)";
  }

  if ((atkAbil === "페어리오라" || defAbil === "페어리오라") && skill.type === "페어리") {
    // 틀깨기 적용 안됨
    damage = (damage * 4) / 3;
    attackPokemon.log.damage1 += " * 4/3 (페어리오라)";
  }

  if ((atkAbil === "다크오라" || defAbil === "다크오라") && skill.type === "악") {
    damage = (damage * 4) / 3;
    attackPokemon.log.damage1 += " * 4/3 (다크오라)";
  }

  if (atkAbil === "이판사판" && skill.feature?.rebound) {
    damage *= 1.2;
    attackPokemon.log.damage1 += " * 1.2 (이판사판)";
  }

  if (atkAbil === "옹골찬턱" && skill.feature?.bite) {
    damage *= 1.5;
    attackPokemon.log.damage1 += " * 1.5 (옹골찬턱)";
  }

  if (atkAbil === "용의턱" && skill.type === "드래곤") {
    damage *= 1.5;
    attackPokemon.log.damage1 += " * 1.5 (용의턱)";
  }

  if (attackPokemon.tempStatus.changeElectronic && skill.type === "전기") {
    damage *= 2;
    attackPokemon.log.damage1 += " * 2 (전기로바꾸기)";
  }

  if (atkAbil === "트랜지스터" && skill.type === "전기") {
    damage *= 1.3;
    attackPokemon.log.damage1 += " * 1.3 (트랜지스터)";
  }

  if (atkAbil === "예리함" && skill.feature?.slice) {
    damage *= 1.5;
    attackPokemon.log.damage1 += " * 1.5 (예리함)";
  }

  if (atkAbil === "단단한발톱" && skill.feature?.touch) {
    damage *= 1.3;
    attackPokemon.log.damage1 += " * 1.3 (단단한발톱)";
  }

  if (atkAbil === "철주먹" && skill.feature?.punch) {
    damage *= 1.2;
    attackPokemon.log.damage1 += " * 1.2 (철주먹)";
  }

  if (atkAbil === "테크니션" && power <= 60 && power > 0) {
    damage *= 1.5;
    attackPokemon.log.damage1 += " * 1.5 (테크니션)";
  }

  if (atkAbil === "총대장") {
    // 총대장은 능력치가 아니라 기술 데미지를 올려주는게 맞음
    // 대도각참이 속임수 쓰면 상대방 공격력에 자신 총대장 보정을 적용 공격
    // 반대로 상대가 속임수를 쓸땐 대도각참의 총대장으로 올라간 능력치가 반영되지 않음
    let faintedCount = 0;
    const isPlayer = battle.turn.atk.includes("player");
    if (isPlayer) {
      if (battle.playerBench1.hp <= 0) faintedCount++;
      if (battle.playerBench2.hp <= 0) faintedCount++;
    } else {
      if (battle.npcBench1.hp <= 0) faintedCount++;
      if (battle.npcBench2.hp <= 0) faintedCount++;
    }
    if (faintedCount > 0) {
      const multiplier = 1 + faintedCount * 0.1;
      damage *= multiplier;
      attackPokemon.log.damage1 += ` * ${multiplier} (총대장)`;
    }
  }

  if (skill.type === "불꽃" && attackPokemon.tempStatus.flashFire) {
    damage *= 1.5;
    attackPokemon.log.damage1 += " * 1.5 (타오르는불꽃)";
  }

  const atkMaxHp = attackPokemon.maxHp;
  if (atkAbil === "급류" && attackPokemon.hp <= atkMaxHp / 3 && skill.type === "물") {
    damage *= 1.5;
    attackPokemon.log.damage1 += " * 1.5 (급류)";
  }

  if (atkAbil === "벌레의알림" && attackPokemon.hp <= atkMaxHp / 3 && skill.type === "벌레") {
    damage *= 1.5;
    attackPokemon.log.damage1 += " * 1.5 (벌레의알림)";
  }

  if (atkAbil === "맹화" && attackPokemon.hp <= atkMaxHp / 3 && skill.type === "불꽃") {
    damage *= 1.5;
    attackPokemon.log.damage1 += " * 1.5 (맹화)";
  }
  if (atkAbil === "심록" && attackPokemon.hp <= atkMaxHp / 3 && skill.type === "풀") {
    damage *= 1.5;
    attackPokemon.log.damage1 += " * 1.5 (심록)";
  }

  if (atkAbil === "수포" && skill.type === "물") {
    damage *= 2;
    attackPokemon.log.damage1 += " * 2 (수포)";
  }

  if (defAbil === "수포" && skill.type === "불꽃") {
    if (noTggAtk) {
      damage *= 0.5;
      attackPokemon.log.damage1 += " * 0.5 (수포 방어)";
    }
  }

  if (atkAbil === "모래의힘" && battle.isSandstorm && ["바위", "땅", "강철"].includes(skill.type)) {
    damage *= 1.3;
    attackPokemon.log.damage1 += " * 1.3 (모래의힘)";
  }

  // 원본이 노말타입인 기술만 데미지 보정이 들어간다
  const originSkillType = originSkill?.originType || originSkill?.type;
  if (atkAbil === "스카이스킨" && skill.type === "비행" && originSkillType === "노말") {
    damage *= 1.2;
    attackPokemon.log.damage1 += " * 1.2 (스카이스킨)";
  }

  if (atkAbil === "페어리스킨" && skill.type === "페어리" && originSkillType === "노말") {
    damage *= 1.2;
    attackPokemon.log.damage1 += " * 1.2 (페어리스킨)";
  }

  // 증강 ==============================================================

  // 인생은 한방 증강: 위력 10배 증가
  if (attackPokemon?.hasAugment?.("lifeIsOneShot") && (skill.stype === "atk" || skill.stype === "catk")) {
    damage *= 10;
    attackPokemon.log.damage1 += " * 10 (인생은 한방)";
  }

  // 혼신의 일격 증강: 기본 30% + 잃은 체력 2%당 1% 확률로 데미지 3배
  if (!ai && attackPokemon?.hasAugment?.("allOutStrike") && (skill.stype === "atk" || skill.stype === "catk")) {
    const maxHp = Math.max(1, Number(attackPokemon.maxHp || 1));
    const curHp = Math.max(0, Number(attackPokemon.hp || 0));
    const lostPct = Math.max(0, ((maxHp - curHp) / maxHp) * 100);
    const prob = Math.min(100, 30 + lostPct / 2);
    if (Math.random() * 100 < prob) {
      damage *= 3;
      attackPokemon.turn.allOutStrikeTriggered = true;
      attackPokemon.log.damage1 += ` * 3 (혼신의 일격 ${prob.toFixed(1)}%)`;
    } else {
      attackPokemon.turn.allOutStrikeTriggered = false;
    }
  }

  // 원펀맨 증강: 공격기술의 위력 999배 증가
  if (attackPokemon?.hasAugment?.("onePunchMan") && (skill.stype === "atk" || skill.stype === "catk")) {
    damage *= 999;
    attackPokemon.log.damage1 += " * 999 (진심펀치)";
  }

  // 고정 타입 테라스탈 증강 (내가 하늘에 서겠다., 천마 강림, 환수호박, 실장권법): 해당 타입 기술 데미지 2배
  const fixedTeraDamageAugments = [
    { id: "standOnTheSky", name: "내가 하늘에 서겠다.", type: "비행" },
    { id: "heavenlyDemonDescent", name: "천마 강림", type: "악" },
    { id: "mythicalBeastAmber", name: "볼륨을 높여라! 생전 장례식이다!", type: "전기" },
    { id: "siljangGwonbeop", name: "실장권법", type: "격투" },
  ];
  if (skill.stype === "atk" || skill.stype === "catk") {
    const usedSkillType = skillTypeCalculate(battle, skill, attackPokemon);
    for (const teraAug of fixedTeraDamageAugments) {
      if (attackPokemon?.hasAugment?.(teraAug.id) && usedSkillType === teraAug.type) {
        damage *= 2;
        attackPokemon.log.damage1 += ` * 2 (${teraAug.name})`;
      }
    }
  }

  // 벽력일섬 「신속」: 전기 타입 베기 기술 위력 1.5배
  if (attackPokemon?.hasAugment?.("thunderclapAndFlashGodspeed") && (skill.stype === "atk" || skill.stype === "catk") && skill.feature?.slice && skill.type === "전기") {
    damage *= 1.5;
    attackPokemon.log.damage1 += " * 1.5 (벽력일섬 「신속」)";
  }

  if (attackPokemon.hasAugment?.("nanoEnhancer")) {
    damage *= 1.5;
    attackPokemon.log.damage1 += " * 1.5 (나노강화제 공격)";
  }

  if (defensePokemon.hasAugment?.("nanoEnhancer")) {
    damage *= 0.5;
    attackPokemon.log.damage1 += " * 0.5 (나노강화제 방어)";
  }

  // 모든 기술에 대한 적응: 기억한 기술로 받는 데미지 90% 감소
  if (defensePokemon.hasAugment?.("adaptToAllSkills") && Array.isArray(defensePokemon.adaptedSkillNames) && defensePokemon.adaptedSkillNames.includes(skill?.name)) {
    damage *= 0.1;
    attackPokemon.log.damage1 += " * 0.1 (모든 기술에 대한 적응)";
  }

  // 너도 한방 나도 한방: 입히는 데미지 10배, 받는 데미지 10배
  if (attackPokemon.hasAugment?.("bambooSpear")) {
    damage *= 10;
    attackPokemon.log.damage1 += " * 10 (너도 한방 나도 한방 공격)";
  }

  if (defensePokemon.hasAugment?.("bambooSpear")) {
    damage *= 10;
    attackPokemon.log.damage1 += " * 10 (너도 한방 나도 한방 방어)";
  }

  // 선택과 집중: 선택한 슬롯의 기술 3배, 다른 기술 0.7배
  if (attackPokemon?.hasAugment?.("choiceAndFocus")) {
    if (attackPokemon?.isEnhancedSkill?.("choiceAndFocus", "choiceAndFocusSlot", skill, "choiceAndFocusSkillName")) {
      damage *= 3;
      attackPokemon.log.damage1 += ` * 3 (선택과 집중+)`;
    } else {
      damage *= 0.7;
      attackPokemon.log.damage1 += " * 0.7 (선택과 집중-)";
    }
  }

  // 신을 속박하는 하늘의 쇠사슬: 선택한 슬롯의 기술 피해 10배
  if (attackPokemon?.isEnhancedSkill?.("chainsOfHeaven", "chainsOfHeavenSlot", skill, "chainsOfHeavenSkillName")) {
    damage *= 10;
    attackPokemon.log.damage1 += " * 10 (신을 속박하는 하늘의 쇠사슬)";
  }

  // 신의 안배? 뭐, 그런 거야.: 모든 기술의 위력 3배
  if (attackPokemon?.hasAugment?.("godsProvidence")) {
    damage *= 3;
    attackPokemon.log.damage1 += " * 3 (신의 안배? 뭐, 그런 거야.)";
  }

  // 잔화태도: 불꽃 타입 기술의 위력 15배
  if (attackPokemon?.hasAugment?.("zanhwataedo") && skillTypeCalculate(battle, skill, attackPokemon) === "불꽃") {
    damage *= 15;
    attackPokemon.log.damage1 += " * 15 (잔화태도)";
  }

  // 4번의 기회: 사용하는 모든 기술의 위력 4배
  if (attackPokemon?.hasAugment?.("fourChances")) {
    damage *= 4;
    attackPokemon.log.damage1 += " * 4 (4번의 기회)";
  }

  // 집착광공: 처음 마주친 포켓몬에게 입히는 데미지가 10배
  if (attackPokemon?.hasAugment?.("obsessiveAlpha") && defensePokemon?.baseName && defensePokemon.baseName === attackPokemon.obsessiveTarget) {
    damage *= 10;
    attackPokemon.log.damage1 += " * 10 (집착광공)";
  }

  // 랜덤 7/14타입 상성 증강 (엄청 강하다/정말 강하다, 맷집이 좋다/초 맷집이 좋다, 초 데미지/극 데미지)
  const getMatchedTypeAffinityAug = (ownerPokemon, augId, targetPokemon) => {
    if (!ownerPokemon?.hasAugment?.(augId) || !targetPokemon) return null;
    const aug = ownerPokemon.augments?.find((a) => a && a.id === augId);
    const types = Array.isArray(aug?.selectedTypes) ? aug.selectedTypes : [];
    if (types.length === 0) return null;
    const matched = types.includes(targetPokemon.type1) || (targetPokemon.type2 && types.includes(targetPokemon.type2));
    return matched ? aug : null;
  };
  const atkVeryStrong = getMatchedTypeAffinityAug(attackPokemon, "veryStrong", defensePokemon);
  if (atkVeryStrong) {
    if (atkVeryStrong.upgraded) {
      damage *= 3;
      attackPokemon.log.damage1 += " * 3 (정말 강하다)";
    } else {
      damage *= 2;
      attackPokemon.log.damage1 += " * 2 (엄청 강하다)";
    }
  }
  const defVeryStrong = getMatchedTypeAffinityAug(defensePokemon, "veryStrong", attackPokemon);
  if (defVeryStrong) {
    if (defVeryStrong.upgraded) {
      damage *= 1 / 3;
      attackPokemon.log.damage1 += " * 1/3 (정말 강하다)";
    } else {
      damage *= 0.5;
      attackPokemon.log.damage1 += " * 0.5 (엄청 강하다)";
    }
  }
  const defVeryTough = getMatchedTypeAffinityAug(defensePokemon, "veryTough", attackPokemon);
  if (defVeryTough) {
    if (defVeryTough.upgraded) {
      damage *= 1 / 6;
      attackPokemon.log.damage1 += " * 1/6 (초 맷집이 좋다)";
    } else {
      damage *= 0.25;
      attackPokemon.log.damage1 += " * 0.25 (맷집이 좋다)";
    }
  }
  const atkSuperDamage = getMatchedTypeAffinityAug(attackPokemon, "superDamage", defensePokemon);
  if (atkSuperDamage) {
    if (atkSuperDamage.upgraded) {
      damage *= 6;
      attackPokemon.log.damage1 += " * 6 (극 데미지)";
    } else {
      damage *= 4;
      attackPokemon.log.damage1 += " * 4 (초 데미지)";
    }
  }

  // 불굴의방패: 상대 필드에 불굴의방패가 활성화된 경우 공격 기술 데미지 50% 감소
  if (battle.field?.[battle.turn.def]?.unbreakableShield && (skill.stype === "atk" || skill.stype === "catk")) {
    damage *= 0.5;
    attackPokemon.log.damage1 += " * 0.5 (불굴의방패)";
  }

  // 한놈만: 맨 처음 공격한 상대에게 3배, 그 외 상대에겐 0.8배
  if (attackPokemon?.hasAugment?.("focusOne")) {
    const isTarget = defensePokemon.baseName === attackPokemon.focusOneTarget;

    if (isTarget) {
      damage *= 3;
      attackPokemon.log.damage1 += " * 3 (한놈만+)";
    } else {
      damage *= 0.8;
      attackPokemon.log.damage1 += " * 0.8 (한놈만-)";
    }
  }

  // ======================================================================  [고정 공식] ========================================
  // ===========================================================================================================================
  // ===========================================================================================================================

  damage = Math.floor(damage);
  attackPokemon.log.damage1 += " = " + damage;
  damage += 2; // 고정 공식 (데미지 계산식의 유일한 덧셈)
  attackPokemon.log.damage2 = damage;

  // 자속보정 ===============================================================
  const stab = getStabMultiplier(skill, attackPokemon, atkAbil);
  if (stab.multiplier > 1) {
    damage *= stab.multiplier;
    attackPokemon.log.damage2 += ` * ${stab.multiplier} (${stab.label})`;
  }

  // 상성보정 ================================================================
  const typeDamage = typeCheckOnBattle(battle, skill, attackPokemon, defensePokemon); // 상성 보정
  damage *= typeDamage;
  attackPokemon.log.damage2 += " * " + typeDamage + "(상성보정)";

  if (atkAbil === "색안경" && typeDamage < 1 && typeDamage > 0) {
    damage *= 2;
    attackPokemon.log.damage2 += " * 2 (색안경)";
  }

  // 난 3d로 본다: 효과가 별로인 기술(0.5배) 3배, 효과가 매우 별로인 기술(0.25배) 6배
  if (attackPokemon?.hasAugment?.("seeIn3D") && typeDamage > 0 && typeDamage < 1) {
    if (typeDamage <= 0.25) {
      damage *= 6;
      attackPokemon.log.damage2 += " * 6 (난 3d로 본다)";
    } else {
      damage *= 3;
      attackPokemon.log.damage2 += " * 3 (난 3d로 본다)";
    }
  }

  const noBerryAbil = ["혼연일체(흑)", "혼연일체(백)", "긴장감"];
  if (defensePokemon.item === "슈케열매" && skill.type === "땅" && typeDamage > 1 && !noBerryAbil.includes(atkAbil)) {
    damage *= 0.5;
    attackPokemon.log.damage2 += " * 0.5 (슈케열매)";
  }

  if (skill.feature?.weakBonus) {
    // 약점인 기술이 추가 데미지를 준다
    if (typeDamage > 1) {
      damage = (damage * 4) / 3;
      attackPokemon.log.damage2 += ` * 4/3 (${skill.name} 약점추가보정)`;
    }
  }

  // [증강] 잘 보고 간파하면 쉬움: 효과가 대단한 기술의 위력이 5배 증가
  if (attackPokemon.hasAugment?.("easyToSeeThrough") && typeDamage > 1) {
    damage *= 5;
    attackPokemon.log.damage2 += " * 5 (잘 보고 간파하면 쉬움)";
  }

  // 생명의 구슬 ================================================================

  if (attackPokemon.item === "생명의구슬") {
    damage *= 1.3;
    attackPokemon.log.damage2 += " * 1.3 (생구)";
  }

  // 거수참, 거수탄, 다이맥스포 데미지 2배 보정
  if (skill.feature?.doubleDamageToDynamax && defensePokemon.tempStatus?.dynamax > 0) {
    damage *= 2;
    attackPokemon.log.damage2 += ` * 2 (${skill.name}-다이맥스)`;
  }

  // 다이기술 / Z기술 방어 관통 (방어/니들가드 중인 대상에게 1/4 위력)
  if (defensePokemon.turn?.protect === true && (skill?.feature?.isMaxMove || skill?.feature?.isZMove)) {
    damage *= 0.25;
    attackPokemon.log.damage2 += " * 0.25 (방어 관통)";
  }

  // [증강] 아케인셰이드 투핸드소드 큐브 잠재능력: 데미지 증가
  if (cubeStats?.damageRate > 0) {
    const mult = 1 + cubeStats.damageRate / 100;
    damage *= mult;
    attackPokemon.log.damage2 += " * " + mult.toFixed(2) + " (잠재 데미지 +" + cubeStats.damageRate + "%)";
  }

  // 급소 =============================================================================
  if (isCritical) {
    damage *= 1.5;
    attackPokemon.log.damage2 += " * 1.5 (급소)";

    const hasIE = attackPokemon?.hasAugment?.("infinityEdge");
    if (hasIE) {
      damage *= 1.3;
      attackPokemon.log.damage2 += " * 1.3 (무한의 대검)";
    }

    const hasSE = Boolean(attackPokemon?.hasAugment?.("sharpEyesBuff"));
    if (hasSE) {
      damage *= 1.5;
      attackPokemon.log.damage2 += " * 1.5 (샤프 아이즈)";
    }
  }

  // 가방 아이템 =====================================================================

  // 주얼 사용
  if (attackPokemon?.useItem?.gem && attackPokemon.useItem.gem === skill.type) {
    damage *= 1.5;
    attackPokemon.log.damage2 += ` * 1.5 (${attackPokemon.useItem.gem}주얼)`;
  }

  // 증강 =====================================================================

  // [증강] 버서크: 현재 HP가 절반 이하일 때 기술의 위력이 3배로 증가
  if (attackPokemon?.hasAugment?.("berserk")) {
    const curHp = attackPokemon.hp;
    const maxHp = attackPokemon.maxHp;
    const halfHp = Math.round(maxHp / 2);
    if (curHp <= halfHp) {
      damage *= 3;
      attackPokemon.log.damage2 += " * 3 (버서크)";
    }
  }

  // [증강] 타오르는 천 개의 태양: 화상 상태인 상대에게 입히는 데미지가 2배로 증가
  if (attackPokemon.hasAugment("aThousandBlazingSuns") && Boolean(defensePokemon?.ailment?.burn)) {
    damage *= 1.5;
    attackPokemon.log.damage2 += " * 1.5 (타오르는 천 개의 태양)";
  }

  // [증강] 태양불꽃방패: 화상 상태인 상대에게 받는 데미지 50% 감소
  if (defensePokemon?.hasAugment?.("sunfireAegis") && Boolean(attackPokemon?.ailment?.burn)) {
    damage *= 0.5;
    attackPokemon.log.damage2 += " * 0.5 (태양불꽃방패)";
  }

  // [증강] 쉬었다 때리기: 이전 턴 공격하지 않았을 경우 데미지 2.5배
  if (attackPokemon.hasAugment("restAndStrike") && attackPokemon.tempStatus.restAndStrikeReady) {
    damage *= 2.5;
    attackPokemon.log.damage2 += " * 2.5 (쉬었다 때리기)";
  }

  // [시너지] 거석신앙: 바위타입 기술 데미지 20% 증가 (화강암 방패 활성화 중 3배 -> 60%)
  if (attackPokemon.hasAugment?.("monolithFaith") && skillTypeCalculate(battle, skill, attackPokemon) === "바위") {
    const isShieldActive = Boolean(attackPokemon?.shields?.some((s) => s && s.id === "graniteShield" && Number(s.amount || 0) > 0));
    const mult = isShieldActive ? 1.6 : 1.2;
    damage *= mult;
    attackPokemon.log.damage2 += ` * ${mult} (거석신앙${isShieldActive ? "-화강암방패" : ""})`;
  }

  // [영구버프] 재미있게 가는 정의: 바위타입 기술 위력 2배
  if (attackPokemon.hasAugment?.("funJustice") && skillTypeCalculate(battle, skill, attackPokemon) === "바위") {
    damage *= 2;
    attackPokemon.log.damage2 += " * 2 (재미있게 가는 정의)";
  }

  // [증강] 트리케라톱스 파워: 드래곤 또는 격투 타입 기술 위력 2배
  if (attackPokemon.hasAugment?.("triceratopsPower")) {
    const usedType = skillTypeCalculate(battle, skill, attackPokemon);
    if (usedType === "드래곤" || usedType === "격투") {
      damage *= 2;
      attackPokemon.log.damage2 += " * 2 (트리케라톱스 파워)";
    }
  }

  // [증강] 야레야레, 왼팔의 흑염룡이 풀려버린다구?: 악, 불꽃, 드래곤 타입 기술 위력 2배
  if (attackPokemon.hasAugment?.("blackFlameDragon")) {
    const usedType = skillTypeCalculate(battle, skill, attackPokemon);
    if (usedType === "악" || usedType === "불꽃" || usedType === "드래곤") {
      damage *= 2;
      attackPokemon.log.damage2 += " * 2 (왼팔의 흑염룡)";
    }
  }

  // [증강] 총공세: 총공세 상태일 때 적에게 입히는 데미지 2배
  if (attackPokemon?.hasAugment?.("allOut") && (attackPokemon?.tempStatus?.allOutActive || (ai && (skill?.stype === "atk" || skill?.stype === "catk")))) {
    damage *= 2;
    attackPokemon.log.damage2 += " * 2 (총공세)";
  }

  // [증강] 더블 업 찬스!: 빗나가거나 방어에 막힌 뒤 재공격 시 데미지 10배
  if (attackPokemon?.turn?.doubleUpActive) {
    damage *= 10;
    attackPokemon.log.damage2 += " * 10 (더블 업 찬스!)";
  }

  // [증강] 총알값 아까울 놈들은 아닌갑네?: 맹호표탄 소모 시 기본 데미지 +100%
  // + 호랭이를 잡을라 그랬으믄! 느그도 잡아먹힐 각오를 했어야제!: 상대보다 빠르면 스피드 차이만큼 +% 추가
  if (attackPokemon?.turn?.tigerMarkBulletUsed) {
    let bulletBonusPct = 100;
    const logParts = ["기본 100%"];

    if (attackPokemon.hasAugment?.("tigerSlash")) {
      const atkSpeed = speedCalculate(attackPokemon, null, battle);
      const defSpeed = speedCalculate(defensePokemon, null, battle);
      const speedDiff = Math.max(0, atkSpeed - defSpeed);
      if (speedDiff > 0 && atkSpeed > 0) {
        const speedBonusPct = (speedDiff / atkSpeed) * 100;
        bulletBonusPct += speedBonusPct;
        logParts.push(`스피드차 +${Number(speedBonusPct.toFixed(1))}%`);
      }
    }

    const bulletMult = 1 + bulletBonusPct / 100;
    damage *= bulletMult;
    attackPokemon.log.damage2 += ` * ${Number(bulletMult.toFixed(2))} (맹호표탄: ${logParts.join(", ")})`;
  }

  // [증강] 과거의 영광 (파괴광선): 파괴광선 사용 시 데미지 2배
  if (attackPokemon.hasAugment?.("lostTechnologyHyperBeam") && skill?.name === "파괴광선") {
    damage *= 2;
    attackPokemon.log.damage2 += " * 2 (과거의 영광-파괴광선)";
  }

  // [증강] 왜 다들 처음부터 강한 공격을 하지 않는지 모르겠다니까.: 해당 포켓몬이 맨 처음 사용하는 공격 기술의 위력 3배 (damageCalculate 처리)
  const isFirstAttackForAugment = Boolean(attackPokemon?.turn?.isFirstAttackSkill || !attackPokemon?.usedFirstAttackSkill);
  if (attackPokemon.hasAugment?.("strongestAttackFirst") && isFirstAttackForAugment && (skill?.stype === "atk" || skill?.stype === "catk")) {
    damage *= 3;
    attackPokemon.log.damage2 += " * 3 (처음부터 강한 공격)";
  }

  if (attackPokemon.hasAugment?.("readyToDie")) {
    damage *= 3;
    attackPokemon.log.damage2 += " * 3 (레투다 공격)";
  }
  if (defensePokemon.hasAugment?.("readyToDie")) {
    damage *= 2;
    attackPokemon.log.damage2 += " * 2 (레투다 피격)";
  }

  // [증강] 땅따먹기: 땅타입 무효 수단당 피격 데미지 20% 감소 + 비행 테라스탈 시 20% 추가 감소

  if (defensePokemon.hasAugment?.("landClaim")) {
    let groundNullifyCount = 0;
    if ((defensePokemon.type1 === "비행" || defensePokemon.type2 === "비행") && !defensePokemon.turn?.roost) {
      groundNullifyCount++;
    }
    if (defAbil === "부유" && noTggAtk) {
      groundNullifyCount++;
    }
    if (Number(defensePokemon.tempStatus?.magnetRise || 0) > 0) {
      groundNullifyCount++;
    }
    if (defensePokemon.item === "풍선") {
      groundNullifyCount++;
    }
    if (defensePokemon.isTera && defensePokemon.teraType === "비행") {
      groundNullifyCount++;
    }

    let landClaimReduction = Math.min(100, groundNullifyCount * 20);
    if (landClaimReduction > 0) {
      const mult = Number((1 - landClaimReduction / 100).toFixed(2));
      damage *= mult;
      attackPokemon.log.damage2 += ` * ${mult} (땅따먹기 -${landClaimReduction}%)`;
    }
  }

  // [증강] 그곳이 터져 죽습니다.: 적으로부터 받는 공격의 데미지 70% 감소, 급소 적중 시 데미지 7배 증폭
  if (defensePokemon?.hasAugment?.("burstAndDie")) {
    if (isCritical) {
      damage *= 7;
      attackPokemon.log.damage2 += " * 7 (그곳이 터져 죽습니다.-급소)";
    } else {
      damage *= 0.3;
      attackPokemon.log.damage2 += " * 0.3 (그곳이 터져 죽습니다.)";
    }
  }

  // 랜덤값 ======================================================================================================

  let randomNum = getRandomNumber(); // 랜덤값
  if (ai && ai.randNum) randomNum = ai.randNum;
  damage = (damage * randomNum) / 100;
  attackPokemon.log.damage2 += " * " + randomNum + "(랜덤값) / 100 = " + Math.floor(damage);

  let finalDamage = Math.max(Math.floor(damage), 1);

  const serialBonusMult = isSerialSkill(skill, attackPokemon) ? 0.5 : 1;

  // [증강] 몰락한 왕의 검: 적의 현재 체력의 30% 만큼 추가 데미지 (연속기는 절반)
  const hasBotRK = attackPokemon?.hasAugment?.("bladeOfTheRuinedKing");
  if (hasBotRK && finalDamage > 0) {
    const curDefHp = defensePokemon.hp;
    const botrkBonus = Math.floor(curDefHp * 0.3 * serialBonusMult);
    if (botrkBonus > 0) {
      finalDamage += botrkBonus;
      if (attackPokemon?.log) {
        attackPokemon.log.damage2 += ` + ${botrkBonus} (몰왕) = ${finalDamage}`;
      }
    }
  }

  // [증강] 난폭한 일격: 자신의 방어력의 절반만큼 추가 데미지 (연속기는 절반)
  if (attackPokemon?.hasAugment?.("brutalStrikes") && finalDamage > 0) {
    const baseDef = getAugmentedStat(attackPokemon, "def", battle);
    const defRankMult = getMultiplier(attackPokemon?.tempStatus?.rank?.def ?? 0);
    const curDef = Math.floor(baseDef * defRankMult);
    const brutalBonus = Math.floor(curDef * 0.5 * serialBonusMult);
    if (brutalBonus > 0) {
      finalDamage += brutalBonus;
      if (attackPokemon?.log) {
        attackPokemon.log.damage2 += ` + ${brutalBonus} (난폭한 일격) = ${finalDamage}`;
      }
    }
  }

  // [증강] 사디즘: 자신의 최대 HP의 절반만큼 추가 데미지 (연속기는 절반)
  if (attackPokemon?.hasAugment?.("sadism") && finalDamage > 0) {
    const sadismBonus = Math.floor((attackPokemon.maxHp || 0) * 0.5 * serialBonusMult);
    if (sadismBonus > 0) {
      finalDamage += sadismBonus;
      if (attackPokemon?.log) {
        attackPokemon.log.damage2 += ` + ${sadismBonus} (사디즘) = ${finalDamage}`;
      }
    }
  }

  // [증강] 마조히즘: 자신의 잃은 HP만큼 추가 데미지 (연속기는 절반)
  if (attackPokemon?.hasAugment?.("masochism") && finalDamage > 0) {
    const masochismBonus = Math.max(0, Math.floor(((attackPokemon.maxHp || 0) - (attackPokemon.hp || 0)) * serialBonusMult));
    if (masochismBonus > 0) {
      finalDamage += masochismBonus;
      if (attackPokemon?.log) {
        attackPokemon.log.damage2 += ` + ${masochismBonus} (마조히즘) = ${finalDamage}`;
      }
    }
  }

  // [기술] 오염된대형식칼: 상대 최대 HP의 35%만큼 추가 데미지
  // 위력 10의 기술로 하고 추가타를 입히는 방식으로 사디즘, 마조히즘이 적용되게함
  if (skill?.name === "오염된대형식칼" && finalDamage > 0) {
    const cleaverBonus = Math.max(1, Math.floor((defensePokemon?.maxHp || 1) * 0.35));
    finalDamage += cleaverBonus;
    if (attackPokemon?.log) {
      attackPokemon.log.damage2 += ` + ${cleaverBonus} (오염된대형식칼) = ${finalDamage}`;
    }
  }

  // [증강] 속도는 곧 무게: 자신의 스피드의 절반만큼 추가 데미지 (연속기는 절반)
  if (attackPokemon?.hasAugment?.("speedIsWeight") && finalDamage > 0) {
    const speedBonus = Math.floor(speedCalculate(attackPokemon, null, battle) * 0.5 * serialBonusMult);
    if (speedBonus > 0) {
      finalDamage += speedBonus;
      if (attackPokemon?.log) {
        attackPokemon.log.damage2 += ` + ${speedBonus} (속도는 곧 무게) = ${finalDamage}`;
      }
    }
  }

  // [증강] 밤의 수확자: 자신의 스피드의 20%만큼 추가 데미지
  if (attackPokemon?.hasAugment?.("nightHarvester") && finalDamage > 0) {
    const harvesterBonus = Math.floor(speedCalculate(attackPokemon, null, battle) * 0.2);
    if (harvesterBonus > 0) {
      finalDamage += harvesterBonus;
      if (attackPokemon?.log) {
        attackPokemon.log.damage2 += ` + ${harvesterBonus} (밤의 수확자) = ${finalDamage}`;
      }
    }
  }

  // [증강] 거인의 흡수: 내 최대 HP의 5% 만큼 추가 데미지 (상대 포켓몬당 1회, 교체 후 재등장해도 유지)
  const giantAtkKey = attackPokemon?.originalIndex ?? attackPokemon?.id ?? attackPokemon?.name;
  if (attackPokemon?.hasAugment?.("giantAbsorption") && finalDamage > 0 && !defensePokemon?._giantAbsorbedBy?.includes?.(giantAtkKey)) {
    const absorbBonus = Math.max(1, Math.floor(attackPokemon.maxHp * 0.05));
    finalDamage += absorbBonus;
    if (attackPokemon?.log) {
      attackPokemon.log.damage2 += ` + ${absorbBonus} (거인의 흡수) = ${finalDamage}`;
    }
  }

  if (!ai) {
    let text = attackPokemon.name + "의 공격";
    if (num) text += ` (${num}타)`;

    consoleLog(text);
    if (getAugmentedStat(attackPokemon, attackStat, battle) !== attackPokemon.stat[attackStat]) {
      consoleLog(attackPokemon.log.getStat?.[attackStat]);
    }

    consoleLog(attackPokemon.log.damage1);
    consoleLog(attackPokemon.log.damage2);
  }

  return finalDamage;
};

export const confuseDamageCalculate = (battle) => {
  //혼란 자해 데미지 계산
  //자속보정, 타입 상성, 생구, 화상 적용 안됨
  //랭크업 적용됨, 천진은 적용 안됨
  //급소 적용 됨
  const pokemon = battle[battle.turn.atk];
  let originAtk = getAugmentedStat(pokemon, "atk", battle);
  let originDef = getAugmentedStat(pokemon, "def", battle);
  let rankNumAtk = pokemon.tempStatus.rank.atk;
  let rankNumDef = pokemon.tempStatus.rank.def;
  let rankUpAtk = getMultiplier(rankNumAtk);
  let rankUpDef = getMultiplier(rankNumDef);
  let atk = Math.floor(originAtk * rankUpAtk);
  let def = Math.floor(originDef * rankUpDef);
  if (pokemon.turn.critical && pokemon.tempStatus.rank.def > 0) {
    def = originDef;
    // 급소에 맞았을 경우 방어측에게 유리한 랭크업이 무시된다
  }
  if (pokemon.turn.critical && pokemon.tempStatus.rank.atk < 0) {
    atk = originAtk;
    // 급소에 맞았을 경우 공격측에게 불리한 랭크다운이 무시된다
    // 랭크업은 적용된다
  }
  let damage = (22 * 40 * atk) / 50 / def;
  damage += 2;
  if (pokemon.turn.critical) {
    damage *= 1.5;
  }
  const randomNum = getRandomNumber(battle?.[battle?.turn?.atk]);
  damage = (damage * randomNum) / 100;
  return Math.floor(damage);
};

const getRandomNumber = (atk = null) => {
  if (hasSomehowWorkOut(atk)) return 100;
  // 데미지 보정 난수
  const numbers = [
    { num: 85, prob: 7.69 },
    { num: 86, prob: 5.13 },
    { num: 87, prob: 7.69 },
    { num: 88, prob: 5.13 },
    { num: 89, prob: 7.69 },
    { num: 90, prob: 7.69 },
    { num: 91, prob: 5.13 },
    { num: 92, prob: 7.69 },
    { num: 93, prob: 5.13 },
    { num: 94, prob: 7.69 },
    { num: 95, prob: 5.13 },
    { num: 96, prob: 7.69 },
    { num: 97, prob: 5.13 },
    { num: 98, prob: 7.69 },
    { num: 99, prob: 5.13 },
    { num: 100, prob: 2.56 },
  ];

  // 확률 누적 배열 생성
  let cumulative = 0;
  const weightedNumbers = numbers.map(({ num, prob }) => {
    cumulative += prob;
    return { num, cumulative };
  });

  // 0~100 사이의 랜덤 값
  const randomValue = Math.random() * 100;

  // 랜덤 값이 속하는 숫자 찾기
  return weightedNumbers.find(({ cumulative }) => randomValue <= cumulative)?.num ?? 100;
};

const PREVIEW_VARIABLE_POWER_SKILLS = new Set(["객기", "묵사발", "병상첨병", "분노의주먹", "원무", "태초의폭발", "성묘", "어시스트파워", "애크러뱃", "웨더볼", "솔라빔", "순애포"]);

export const isPreviewVariablePowerSkill = (skill, atk = null) => {
  if (!skill || typeof skill.power !== "number") return false;
  if (PREVIEW_VARIABLE_POWER_SKILLS.has(skill.name)) return true;
  if (skill.feature?.hpScale) return true;
  if (skill.name === "지진" && atk?.hasAugment?.("nameIsSalamence")) return true;
  if (skill.name === "탁쳐서떨구기" && atk?.hasAugment?.("giveMeKnockOff")) return true;
  if ((skill.stype === "atk" || skill.stype === "catk") && atk?.hasAugment?.("chargeCharm")) return true;
  return false;
};

const calculateDynamicSkillPower = (battle, atk, def, skill, { atkSide = "player", num = 0, ai = false } = {}) => {
  let power = skill.power;

  // 인공지능 데미지 계산시 연속기는 기대값으로 측정
  if (ai) {
    if (skill.name === "트리플악셀") return 94;
    if (skill.feature?.serial === "suru") return skill.power * 3;
    if (skill.feature?.serial === "five") return skill.power * 5;
    if (skill.feature?.serial === "six") return skill.power * 6;
    if (skill.feature?.serial === "double") return skill.power * 2;

    if (skill.feature?.serial === "twoFive") {
      // 2~5회 연속 공격기
      power = skill.power * 3.1;
      if (atk?.item === "속임수주사위") {
        power = skill.power * 4.14;
      }
      if (atk?.abil?.name === "스킬링크") {
        power = skill.power * 5;
      }
      return Math.floor(power);
    }
    if (skill.name === "아가미물기") {
      if (speedCheck(battle) === "npc") return power * 2;
      // npc가 더 빠르면 2배 데미지 줄 것으로 예측 후 보정
      else return power;
    }
  }
  const defItem = def?.item;
  if (skill.name === "탁쳐서떨구기") {
    // 상대한테 도구가 있고 떨굴 수 있는 아이템이면 위력 1.5배
    if (defItem !== null && defItem !== "" && defItem !== undefined && !noNullItem.includes(defItem)) power *= 1.5;
  }
  if (skill.name === "아가미물기") {
    // 먼저 공격하면 위력 2배
    if (battle?.turn?.fastActUser === atkSide || !battle?.[battle?.turn?.fastActUser]?.turn?.useSkill) power *= 2;
    // 유턴이나 교체로 나온 포켓몬은 본인이 스킬을 시전한게 아니므로 2배 적용됨
  }
  if (skill.feature?.hpScale) {
    // 체력비례 데미지
    power = (power * (atk?.hp ?? 0)) / (atk?.maxHp || 1);
  }
  if (skill.name === "묵사발") {
    // 상대의 남은 HP 비례 (최대 120, 최소 1)
    const curHp = def?.hp ?? 1;
    const maxHp = def?.maxHp || curHp;
    power = Math.max(1, Math.floor(120 * (curHp / maxHp)));
  }
  if (skill.name === "객기" && (atk?.ailment?.burn || atk?.ailment?.mabi || atk?.ailment?.poison || atk?.ailment?.mpoison)) {
    // 화상, 독, 마비일때 위력 2배
    power *= 2;
  }
  if (skill.name === "병상첨병") {
    // 상대가 상태이상이면 위력 2배
    // 혼란에 적용 안되는거 맞음
    if (def && isAilmentCheck(def)) power *= 2;
  }
  if (skill.name === "분노의주먹") {
    // 맞은 횟수당 위력 50증가 (최대 350)
    const hitCount = atk?.tempStatus?.hitCount || 0;
    power = Math.min(350, power + hitCount * 50);
  }
  if (skill.name === "원무") {
    // 해의 호흡 제13형: 사용할 때마다 위력 +30
    const stack = Number(skill.stack || 0);
    power += stack * 30;
  }
  if (skill.name === "순애포") {
    // 무례하긴, 순애야.: 라운드 승리 시마다 위력 +50
    const winCount = Number(atk?.rudePureLoveWinCount || 0);
    if (winCount > 0) {
      power += winCount * 50;
    }
  }
  if (skill.name === "태초의폭발") {
    // 극악무도 중첩 1당 위력 +10
    const evilStack = Number(atk?.phenomenalEvilStack || 0);
    if (evilStack > 0) {
      power += evilStack * 10;
    }
  }
  if (skill.name === "지진" && atk?.hasAugment?.("nameIsSalamence")) {
    power *= 2;
  }
  if (skill.name === "탁쳐서떨구기" && atk?.hasAugment?.("giveMeKnockOff")) {
    power *= 2;
  }
  if (skill.name === "성묘") {
    // 쓰러진 아군 수만큼 위력 +50
    const faintedAllies = (battle?.getTeam?.(atk) || []).filter((p) => p && p !== atk && p.faint).length;
    if (faintedAllies > 0) {
      power += faintedAllies * 50;
    } else {
      if (battle?.[atkSide + "Bench1"]?.faint) power += 50;
      if (battle?.[atkSide + "Bench2"]?.faint) power += 50;
    }
  }

  if (skill.name === "트리플악셀" && num) {
    if (num === 1) power = 20;
    if (num === 2) power = 40;
    if (num === 3) power = 60;
  }
  if (skill.name === "어시스트파워") {
    const total = Object.values(atk?.tempStatus?.rank || {}).reduce((sum, v) => {
      return sum + (typeof v === "number" && v > 0 ? v : 0);
    }, 0);
    power += 20 * total;
  }
  if (skill.name === "일렉트릭볼") {
    const atkSpeed = Math.max(speedCalculate(atk, null, battle) || 1, 1);
    const defSpeed = Math.max(speedCalculate(def, null, battle) || 1, 1);
    const ratio = atkSpeed / defSpeed;
    if (ratio >= 4) power = 150;
    else if (ratio >= 3) power = 120;
    else if (ratio >= 2) power = 80;
    else if (ratio >= 1) power = 60;
    else power = 40;
  }
  if (skill.name === "애크러뱃") {
    if (atk?.item === null || atk?.item === undefined || atk?.item === "") {
      power *= 2;
    }
  }
  if (skill.name === "자이로볼") {
    const atkSpeed = Math.max(speedCalculate(atk, null, battle) || 1, 1);
    const defSpeed = Math.max(speedCalculate(def, null, battle) || 1, 1);
    const calculatedPower = Math.floor((25 * defSpeed) / atkSpeed) + 1;
    power = Math.max(1, Math.min(150, calculatedPower));
  }
  if (skill.name === "솔라빔") {
    if (battle?.isRainy || battle?.isSandstorm || battle?.isSnow) {
      power = Math.floor(power * 0.5);
    }
  }
  if (skill.name === "웨더볼") {
    if (battle?.hasWeather) {
      power = 100;
    }
  }
  if (skill.feature?.weight) {
    power = 110;
  }

  // [증강 충전참] 소모한(또는 보유한) 에너지만큼 공격 기술 위력 증가 (연속기는 절반)
  if (atk?.hasAugment?.("chargeCharm") && (skill?.stype === "atk" || skill?.stype === "catk")) {
    const charmAug = atk.augments?.find((a) => a && a.id === "chargeCharm");
    const rawBonusPower = Number(atk?.turn?.chargeCharmBonusPower ?? charmAug?.chargeEnergy ?? 0);
    const bonusPower = isSerialSkill(skill, atk) ? Math.floor(rawBonusPower * 0.5) : rawBonusPower;
    if (bonusPower > 0) {
      power += bonusPower;
    }
  }

  return Math.floor(power);
};

export const getPreviewSkillPower = (battle, atk, def, skill) => {
  if (!battle || !atk || !skill) return skill?.power;
  if (!isPreviewVariablePowerSkill(skill, atk)) return skill.power;
  const atkSide = atk?.team === "npc" ? "npc" : "player";
  return calculateDynamicSkillPower(battle, atk, def || battle?.npc, skill, { atkSide, num: 0, ai: false });
};

const powerCalculate = (battle, skill, num, ai, atkPokemon = null) => {
  // 위력이 변하는 기술의 위력 계산
  // 단순히 위력 n배 같은 보정은 damageCalculate에서 적용
  const atk = atkPokemon || battle[battle.turn.atk];
  const def = battle[battle.turn.def];
  return calculateDynamicSkillPower(battle, atk, def, skill, { atkSide: battle.turn.atk, num, ai });
};

// ==============================================================================
// 내부 전용 유틸리티 및 헬퍼 함수 (Principle 6: 파일 최하단 배치 및 non-export)
// ==============================================================================

function applyStatSwapAugments(stats, pokemon) {
  if (pokemon?.hasAugment?.("lostTechnologySpecial")) {
    const maxSpecial = Math.max(stats.catk, stats.cdef);
    stats.catk = maxSpecial;
    stats.cdef = maxSpecial;
  }
  if (pokemon?.hasAugment?.("hhgghgg")) {
    const maxVal = Math.max(stats.atk, stats.def, stats.catk, stats.cdef);
    stats.atk = maxVal;
    stats.def = maxVal;
    stats.catk = maxVal;
    stats.cdef = maxVal;
  }
  return stats;
}
