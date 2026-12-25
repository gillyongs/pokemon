export const isAilmentCheck = (pokemon) => {
  const ailmentObj = pokemon.ailment;
  // 상태이상이 하나라도 걸려있으면 true 반환
  return Object.values(ailmentObj).some((v) => v !== null);
};

// 상태이상 부여 가능 체크
export function ailmentAbleCheck(battle, ailment, pokemon, attacker = null) {
  const isBurn = ailment === "화상" || ailment === "burn";
  const isMabi = ailment === "마비" || ailment === "mabi";
  const isFreeze = ailment === "얼음" || ailment === "freeze" || ailment === "freezeBug";
  const isPoison = ailment === "독" || ailment === "맹독" || ailment === "poison" || ailment === "mpoison";
  const isSleep = ailment === "수면" || ailment === "sleep" || ailment === "잠듦";

  // [증강] 만독불침: 모든 주요 상태이상(화상, 마비, 얼음, 독, 맹독, 잠듦) 면역 (혼란 제외)
  if (pokemon?.hasAugment?.("mandokbulchim")) {
    return false;
  }

  const atkStr = battle?.turn?.atk;
  const atkPokemon = attacker || (atkStr ? battle[atkStr] : null);
  const opponentOfTarget = battle ? (pokemon === battle.player ? battle.npc : pokemon === battle.npc ? battle.player : null) : null;
  const burnInflicter = attacker || opponentOfTarget || atkPokemon;

  // 이미 다른 상태이상이 걸려있는지 체크
  if (isAilmentCheck(pokemon)) {
    const isOpponentInflicted = Boolean(burnInflicter && burnInflicter !== pokemon);

    if (isBurn) {
      // [증강] 태양의 호흡, 초고열 글라디우스 추가 화상 중첩
      const burnStack = getBurnStack(pokemon);
      const canStackBurn = burnStack > 0 && burnStack < 13 && isOpponentInflicted && Boolean(burnInflicter.hasAugment?.("sunBreathing"));
      const canGladiusExtraBurn = burnStack > 0 && isOpponentInflicted && Boolean(burnInflicter.hasAugment?.("superheatedGladius"));
      if (!canStackBurn && !canGladiusExtraBurn) {
        return false;
      }
    } else if (isFreeze) {
      const hasOtherAilmentThanFreeze = Object.entries(pokemon.ailment).some(([status, value]) => status !== "freeze" && value !== null);
      const canStackFreeze = ailment !== "freezeBug" && Number(pokemon.ailment.freeze) > 0 && !hasOtherAilmentThanFreeze && isOpponentInflicted && Boolean(burnInflicter.hasAugment?.("gungnir"));
      if (!canStackFreeze) {
        return false;
      }
    } else {
      return false;
    }
  }

  // 미스트필드 상태이면 땅에 붙어있는 포켓몬은 상태이상에 걸리지 않는다
  if (battle?.field?.terrain?.isMistyField && !pokemon.isFlying?.(battle)) {
    return false;
  }

  let t1 = pokemon.type1;
  let t2 = pokemon.type2;

  if (isBurn) {
    if (t1 === "불꽃" || t2 === "불꽃") {
      // 물,얼음 타입 화상 걸리는거 맞음
      return false;
    }
    if (pokemon.abil?.name === "열교환" || pokemon.abil?.name === "수포") {
      // 특성이 열교환, 수포인 화상에 걸리지 않는다
      // 상대방이 틀깨기면 걸리기는 하는데 어차피 즉시 회복되므로 걍 생략함
      return false;
    }
  }

  if (isMabi) {
    // 땅 타입 마비 걸리는거 맞음. "전기자석파"가 무효인거임
    if (t1 === "전기" || t2 === "전기") {
      return false;
    }
    if (pokemon.abil?.name === "유연") {
      return false;
    }
  }

  if (isFreeze) {
    if (t1 === "얼음" || t2 === "얼음") {
      return false;
    }
    // 추가 조건: 쾌청 상태면 얼지 않는다
    if (battle?.isSunny) {
      return false;
    }
  }

  if (isPoison) {
    // 특성 부식 / [증강] 무형지독: 상대가 독, 강철 타입이나 특성이라도 독/맹독 상태로 만들 수 있다
    const hasCorrosion = atkPokemon?.abil?.name === "부식";
    const hasMuhyeongjidok = Boolean(atkPokemon?.hasAugment?.("muhyeongjidok") || burnInflicter?.hasAugment?.("muhyeongjidok"));
    // 독, 강철 타입은 독에 걸리지 않는다 (부식 특성, 무형지독 증강 제외)
    if (!hasCorrosion && !hasMuhyeongjidok && (t1 === "독" || t2 === "독" || t1 === "강철" || t2 === "강철")) {
      return false;
    }
  }

  if (isSleep) {
    if (pokemon.abil?.name === "의기양양" || pokemon.abil?.name === "불면") {
      return false;
    }
    // 일렉트릭필드면 잠들지 않는다
    // 지금 잠듦 기술 부가효과랑 하품밖에 없어서 isFlying의 2번쨰 인자 isSkill에 true 해놓음[부유-틀깨기 적용여부]
    if (battle?.field?.terrain?.isElectricField && !pokemon.isFlying?.(battle, true)) {
      return false;
    }
  }

  return true;
}

// 상태이상 공통 부여 함수
export const applyAilment = (ailment, battle, get, enqueue, textOption, attacker = null, options = {}) => {
  const pokemon = typeof get === "object" && get !== null ? get : get === "player" ? battle.player : battle.npc;

  // 기절 체크
  if (!pokemon || pokemon.faint) {
    return;
  }

  // 혼란: 부가효과(skillEffect.js), 역린종료(turnEnd/skillEvent.js)
  if (ailment === "혼란" || ailment === "confuse") {
    // 이미 혼란에 걸려있는지 체크
    if (pokemon.tempStatus.confuse !== null) return;
    if (battle?.field?.terrain?.isMistyField && (!pokemon.isFlying || !pokemon.isFlying(battle, true))) return;

    // 1 ~ 3턴
    pokemon.tempStatus.confuse = Math.floor(Math.random() * 3) + 1;
    const confuseText = textOption || `${pokemon.names("는")} 혼란에 빠졌다!`;
    enqueue(battle, confuseText, "ail_confuse");
    applyMundoAilmentCure(battle, pokemon, enqueue);
    return;
  }

  // [증강: 만독신군] 이미 독/맹독 상태인 적에게 독/맹독 부여 시 상대 필드를 맹독지대로 만들고 중첩
  const isPoisonInput = ailment === "독" || ailment === "맹독" || ailment === "poison" || ailment === "mpoison";
  const inflicter = attacker || (battle?.turn?.atk ? battle[battle.turn.atk] : null) || (get === "player" ? battle?.npc : battle?.player);
  if (isPoisonInput && (pokemon.ailment?.poison || pokemon.ailment?.mpoison) && inflicter && inflicter !== pokemon && inflicter.hasAugment?.("mandoksingun") && battle?.field?.[get]) {
    const nextCount = (Number(battle.field[get].toxicZone) || 0) + 1;
    battle.field[get].toxicZone = nextCount;
    const prefixMatch = typeof textOption === "string" ? textOption.match(/^(\[[^\]]+\]\s*)/) : null;
    const prefix = prefixMatch ? prefixMatch[1] : "[증강 만독신군] ";
    const teamText = battle?.common?.[get]?.teamKr || (get === "npc" ? "상대" : "아군");
    const msg = nextCount === 1 ? `${prefix}${teamText} 필드가 맹독지대가 되었다!` : `${prefix}${teamText} 필드의 맹독지대가 더욱 짙어졌다!`;
    enqueue?.(battle, msg, "synergy_mandoksingun_toxic_zone");
    return;
  }

  // 상태이상 적용 가능 여부 체크
  if (!ailmentAbleCheck(battle, ailment, pokemon, attacker)) {
    return;
  }

  // 상태이상 적용
  let text = "";
  if (ailment === "마비" || ailment === "mabi") {
    pokemon.ailment.mabi = true;
    text = textOption || `${pokemon.names("는")} 마비되어 기술을 쓰기 어려워졌다!`;
  }

  // 화상: 부가효과(skillEffect.js), 화염구슬(turnEnd/ailmentEvent.js), 초고열 글라디우스(skillUse.js)
  if (ailment === "화상" || ailment === "burn") {
    const prevStack = getBurnStack(pokemon);
    const atkStr = battle?.turn?.atk;
    const atkPokemon = attacker || (atkStr ? battle[atkStr] : null);
    const opponentOfTarget = battle ? (pokemon === battle.player ? battle.npc : pokemon === battle.npc ? battle.player : null) : null;
    const burnInflicter = attacker || opponentOfTarget || atkPokemon;
    const isOpponentInflicted = Boolean(burnInflicter && burnInflicter !== pokemon);

    if (prevStack >= 1) {
      const hasSunBreathing = isOpponentInflicted && Boolean(burnInflicter.hasAugment?.("sunBreathing"));
      const hasSuperheatedGladius = isOpponentInflicted && Boolean(burnInflicter.hasAugment?.("superheatedGladius"));

      const prefixMatch = typeof textOption === "string" ? textOption.match(/^(\[[^\]]+\]\s*)/) : null;
      const prefix = prefixMatch ? prefixMatch[1] : "";

      let burnApplied = false;
      if (hasSunBreathing && prevStack < 13) {
        pokemon.ailment.burn = Math.min(13, prevStack + 1);
        enqueue(battle, `${prefix}${pokemon.name}의 화상이 강해졌다!`, "ail_apply");
        burnApplied = true;
      }

      if (hasSuperheatedGladius && !pokemon.faint) {
        const extraBurnDamage = Math.max(1, Math.floor(pokemon.maxHp * 0.1));
        const gladiusText = `${prefix}${pokemon.names("는")} 추가 화상 데미지를 입었다!`;
        pokemon.getDamage(battle, enqueue, extraBurnDamage, gladiusText);
        burnApplied = true;
      }

      if (burnApplied && isOpponentInflicted && !burnInflicter.faint) {
        if (burnInflicter.hasAugment?.("flamingKatana")) {
          burnInflicter.rankUp?.(battle, enqueue, "speed", 1, "[증강 화염의 카타나]");
        }
        if (burnInflicter.hasAugment?.("salamandra")) {
          burnInflicter.rankUp?.(battle, enqueue, "atk", 1, "[증강 사라만도라]");
          burnInflicter.rankUp?.(battle, enqueue, "catk", 1, "[증강 사라만도라]");
        }
      }

      return;
    } else {
      pokemon.ailment.burn = 1;
      text = textOption || `${pokemon.names("는")} 화상을 입었다!`;
    }
  }

  // 독: 부가효과(skillEffect.js), 독압정(field.js)
  if (ailment === "독" || ailment === "poison") {
    pokemon.ailment.poison = true;
    if (inflicter && inflicter !== pokemon && inflicter.hasAugment?.("muhyeongjidok")) {
      pokemon.ailment.muhyeongjidok = true;
    }
    text = textOption || `${pokemon.names("는")} 독에 걸렸다!`;
  }
  // 맹독: 부가효과(skillEffect.js), 맹독압정(field.js)
  if (ailment === "맹독" || ailment === "mpoison") {
    pokemon.ailment.mpoison = 1; // 맹독 카운터 시작
    if (inflicter && inflicter !== pokemon && inflicter.hasAugment?.("muhyeongjidok")) {
      pokemon.ailment.muhyeongjidok = true;
    }
    text = textOption || `${pokemon.names("는")} 맹독에 걸렸다!`;
  }

  // 얼음: 부가효과(skillEffect.js)
  if (ailment === "얼음" || ailment === "freeze") {
    const previousFreeze = Number(pokemon.ailment.freeze) || 0;
    const addedFreeze = Number.isFinite(options?.freezeDuration) ? options.freezeDuration : getFreezeDuration();
    pokemon.ailment.freeze = previousFreeze + addedFreeze;
    if (previousFreeze > 0) {
      const prefixMatch = typeof textOption === "string" ? textOption.match(/^(\[[^\]]+\]\s*)/) : null;
      const prefix = prefixMatch ? prefixMatch[1] : "";
      text = `${prefix}${pokemon.names("는")} 한층 더 깊게 얼어붙었다!`;
    } else {
      pokemon.tempStatus.trishulaFrost = 0; // 서리 스택 초기화
      text = textOption || `${pokemon.names("는")} 얼어붙었다!`;
    }
  }
  if (ailment === "freezeBug") {
    pokemon.tempStatus.trishulaFrost = 0;
    pokemon.ailment.freezeBug = true;
    text = textOption || `${pokemon.names("는")} 꽁꽁 얼어붙었다!`;
  }

  // 잠듦: 하품(trunEnd/skillEvent.js)
  if (ailment === "잠듦" || ailment === "수면" || ailment === "sleep") {
    //잠듦이 맞는데 수면이랑 헷갈릴까봐...
    pokemon.ailment.sleep = Math.floor(Math.random() * 3) + 2; // 2 ~ 4턴 잠듦
    text = `${pokemon.names("는")} 잠들어 버렸다!`;
  }

  // 출력 텍스트
  enqueue(battle, text, "ail_apply");

  // [증강: 화염의 카타나 / 사라만도라] 상대를 화상 상태로 만들면 랭크 상승
  const isBurnApplied = ailment === "화상" || ailment === "burn";
  if (isBurnApplied && inflicter && inflicter !== pokemon && !inflicter.faint) {
    if (inflicter.hasAugment?.("flamingKatana")) {
      inflicter.rankUp?.(battle, enqueue, "speed", 1, "[증강 화염의 카타나]");
    }
    if (inflicter.hasAugment?.("salamandra")) {
      inflicter.rankUp?.(battle, enqueue, "atk", 1, "[증강 사라만도라]");
      inflicter.rankUp?.(battle, enqueue, "catk", 1, "[증강 사라만도라]");
    }
  }

  // [증강: 빙룡창 브류나크 / 시너지: 빙결용운 에크하자르] 상대를 얼어붙게 만들면 발동
  const isFreezeApplied = ailment === "얼음" || ailment === "freeze" || ailment === "freezeBug";
  if (isFreezeApplied && inflicter && inflicter !== pokemon && !inflicter.faint) {
    if (inflicter.hasAugment?.("brionac")) {
      inflicter.rankUp?.(battle, enqueue, "all", 1, "[증강 빙룡창 브류나크]");
    }
    if (inflicter.hasAugment?.("ekzahar") && battle?.field?.[get] && !battle.field[get].frostZone) {
      battle.field[get].frostZone = true;
      const teamText = battle?.common?.[get]?.teamKr || (get === "npc" ? "상대" : "아군");
      enqueue?.(battle, `[시너지 빙결용운 에크하자르] ${teamText} 필드가 서리지대가 되었다!`, "synergy_ekzahar_frost_zone");
    }
  }

  // [시너지] 문도! 가고싶은대로 간다!: 상태이상에 걸린 직후 제거 및 최대 HP 15% 회복
  applyMundoAilmentCure(battle, pokemon, enqueue);
};

function applyMundoAilmentCure(battle, pokemon, enqueue) {
  if (!pokemon || pokemon.faint || !pokemon.hasAugment?.("mundoGoesWhereHePleases")) return;
  pokemon.resetAilment?.();
  if (pokemon.tempStatus) pokemon.tempStatus.confuse = null;
  const healAmount = Math.max(1, Math.floor((pokemon.maxHp || 1) * 0.15));
  if (pokemon.hp < pokemon.maxHp) {
    pokemon.recover?.(battle, healAmount, enqueue, `[시너지 문도! 가고싶은대로 간다!] ${pokemon.names("는")} 상태이상을 제거했다!`);
  } else {
    enqueue?.(battle, `[시너지 문도! 가고싶은대로 간다!] ${pokemon.names("는")} 상태이상을 제거했다!`, "synergy_mundo_immune");
  }
}

const getBurnStack = (pokemon) => {
  const burn = pokemon.ailment.burn;
  if (!burn) return 0;
  return typeof burn === "number" ? Math.min(13, Math.max(1, burn)) : 1;
};

const getFreezeDuration = () => {
  const roll = Math.random();
  if (roll < 0.25) return 1;
  if (roll < 0.5) return 2;
  return 3;
};
