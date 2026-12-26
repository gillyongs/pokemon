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
  // 거인의 흡수: 기본 체력 +100 및 누적 흡수량만큼 추가 HP 증가
  if (hasAugmentId(pokemon, "giantAbsorption")) {
    hp += 100;
    logText += " + 100 (거인의 흡수)";
    const aug = pokemon.augments?.find((a) => (typeof a === "string" ? a === "giantAbsorption" : a?.id === "giantAbsorption"));
    const bonusHp = Number(pokemon.giantBonusHp ?? aug?.giantBonusHp ?? 0);
    if (bonusHp > 0) {
      hp += bonusHp;
      logText += ` + ${bonusHp} (거인의 흡수 누적)`;
    }
  }

  // 화학물질투여: 잃은 HP만큼 최대 HP 증가
  const chemicalDosageBonusHp = Number(pokemon?.tempStatus?.chemicalDosageBonusHp || 0);
  if (chemicalDosageBonusHp > 0) {
    hp += chemicalDosageBonusHp;
    logText += ` + ${chemicalDosageBonusHp} (화학물질투여)`;
  }

  // 에오스비스킷: 적을 쓰러뜨릴 때마다 최대 HP +100 (최대 6회)
  if (hasAugmentId(pokemon, "aeosCookie")) {
    const aug = pokemon.augments?.find((a) => (typeof a === "string" ? a === "aeosCookie" : a?.id === "aeosCookie"));
    const stack = Math.min(6, Number(pokemon.aeosCookieStack ?? aug?.aeosCookieStack ?? 0));
    if (stack > 0) {
      const bonusHp = stack * 100;
      hp += bonusHp;
      logText += ` + ${bonusHp} (에오스비스킷[${stack}])`;
    }
  }

  // 도란의 검: 최대 HP 100 증가
  if (hasAugmentId(pokemon, "doransBlade")) {
    hp += 100;
    logText += " + 100 (도란의 검)";
  }

  // 도란의 반지: 최대 HP 100 증가
  if (hasAugmentId(pokemon, "doransRing")) {
    hp += 100;
    logText += " + 100 (도란의 반지)";
  }

  // 치유왕관: 최대 HP 100 증가
  if (hasAugmentId(pokemon, "healingCrown")) {
    hp += 100;
    logText += " + 100 (치유왕관)";
  }

  // 도란의 방패: 최대 HP 100 증가
  if (hasAugmentId(pokemon, "doransShield")) {
    hp += 100;
    logText += " + 100 (도란의 방패)";
  }

  // 가시갑옷: 최대 HP 100 증가
  if (hasAugmentId(pokemon, "thornmail")) {
    hp += 100;
    logText += " + 100 (가시갑옷)";
  }

  // 워모그의 갑옷: 최대 HP 150 증가
  if (hasAugmentId(pokemon, "warmogsArmor")) {
    hp += 150;
    logText += " + 150 (워모그의 갑옷)";
  }

  // 정령의 형상: 최대 HP 150 증가
  if (hasAugmentId(pokemon, "spiritVisage")) {
    hp += 150;
    logText += " + 150 (정령의 형상)";
  }

  // 태양불꽃망토: 최대 HP 250 증가
  if (hasAugmentId(pokemon, "sunfireCape")) {
    hp += 250;
    logText += " + 250 (태양불꽃망토)";
  }

  // 태양불꽃방패: 최대 HP 100 증가
  if (hasAugmentId(pokemon, "sunfireAegis")) {
    hp += 100;
    logText += " + 100 (태양불꽃방패)";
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

  // 커져라!: 이번 라운드 동안 체력 2.5배
  if (hasAugmentId(pokemon, "growUp")) {
    hp = Math.round(hp * 2.5);
    logText += ` * 2.5 (커져라!)`;
  }

  // 천년 방패: 이번 라운드 동안 해당 포켓몬의 체력 2배
  if (hasAugmentId(pokemon, "millenniumShield")) {
    hp = Math.round(hp * 2.0);
    logText += ` * 2.0 (천년 방패)`;
  }

  // 선천진기: 공격 시마다 최대 HP 10% 감소 (최대 9회)
  const seoncheonAug = Array.isArray(pokemon?.augments) ? pokemon.augments.find((a) => a && a.id === "seoncheonJingi") : null;
  const seoncheonJingiCount = Math.min(9, Math.max(0, Number(seoncheonAug?.seoncheonJingiCount || 0)));
  if (seoncheonJingiCount > 0 && seoncheonAug) {
    const mult = (10 - seoncheonJingiCount) / 10;
    hp = Math.max(1, Math.round(hp * mult));
    logText += ` * ${mult} (선천진기 ${seoncheonJingiCount}회)`;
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
