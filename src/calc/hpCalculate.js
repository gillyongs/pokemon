const hasAugmentId = (pokemon, id) => {
  if (typeof pokemon?.hasAugment === "function") {
    return pokemon.hasAugment(id);
  }
  return Array.isArray(pokemon?.augments) && pokemon.augments.some((a) => (typeof a === "string" ? a === id : a?.id === id));
};

// 최대 HP 실 수치 계산 함수 (원본 o.hp를 유지하고 증강 효과를 합산)
export const hpCalculate = (pokemon) => {
  let hp = pokemon.baseHp;

  let logText = `${hp}(hp)`;

  // 합적용 증강 =============================================================
  // 거인의 흡수: 누적 흡수량만큼 추가 HP 증가
  if (hasAugmentId(pokemon, "giantAbsorption")) {
    const aug = pokemon.augments?.find((a) => (typeof a === "string" ? a === "giantAbsorption" : a?.id === "giantAbsorption"));
    const bonusHp = Number(pokemon.giantBonusHp ?? aug?.giantBonusHp ?? 0);
    if (bonusHp > 0) {
      hp += bonusHp;
      logText += ` + ${bonusHp} (거인의 흡수)`;
    }
  }

  // 도란의 방패: 최대 HP 100 증가
  if (hasAugmentId(pokemon, "doransShield")) {
    hp += 100;
    logText += " + 100 (도란의 방패)";
  }

  // 곱적용/합적용 증강 =============================================================
  // 아이언 월: 해당 포켓몬의 최대 HP가 100% 증가 (2배)
  if (hasAugmentId(pokemon, "ironWallBuff")) {
    hp = Math.round(hp * 2.0);
    logText += ` * 2.0 (아이언 월)`;
  }

  // 하이퍼 바디: 최대 HP가 60% 증가
  if (hasAugmentId(pokemon, "hyperBodyBuff")) {
    hp = Math.round(hp * 1.6);
    logText += ` * 1.6 (하이퍼 바디)`;
  }

  // 커져라!: 이번 라운드 동안 체력 1.5배 증가
  if (hasAugmentId(pokemon, "growUp")) {
    hp = Math.round(hp * 1.5);
    logText += ` * 1.5 (커져라!)`;
  }

  // 강철의 영약: 이번 라운드 동안 체력 1.5배 증가
  if (pokemon?.elixirHp) {
    hp = Math.round(hp * 1.5);
    logText += ` * 1.5 (강철의 영약)`;
  }

  // 태양 만세: 해당 포켓몬의 최대 HP가 1.5배 증가
  if (hasAugmentId(pokemon, "praiseTheSun")) {
    hp = Math.round(hp * 1.5);
    logText += ` * 1.5 (태양 만세)`;
  }

  // 다이맥스: 다이맥스 중 최대 HP 2배 증가
  if (pokemon?.tempStatus?.dynamax > 0) {
    hp = Math.round(hp * 2.0);
    logText += ` * 2.0 (다이맥스)`;
  }

  logText += ` = ${hp}`;
  pokemon.log.hpCalculate = logText;

  return hp;
};
