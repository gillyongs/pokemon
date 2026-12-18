/**
 * [아케인셰이드 투핸드소드 증강 5종 모듈]
 * - arcaneShadeSword (본체), greatTuskSoul (소울), starforce (스타포스), cleanSlateScroll (순백의 주문서), cube (큐브)
 * - 전용 UI 뷰: AugmentArcaneShadeSwordView, AugmentStarforceView, AugmentCubeView
 * - 실제 스탯/방무/데미지/급소/상태이상 효과는 calc/getStat.js, calc/damageCalculate.js 등에 구현
 */

export const getArcaneSwordFullName = ({ starCount = 0, hasSoul = false, scrollCount = 0 } = {}) => {
  const starPrefix = starCount > 0 ? `[★${starCount}] ` : "";
  const soulPrefix = hasSoul ? "위대한 엄니의 " : "";
  const scrollSuffix = scrollCount > 0 ? ` (+${scrollCount})` : "";
  return `${starPrefix}${soulPrefix}아케인셰이드 투핸드소드${scrollSuffix}`;
};

export const hasArcaneShadeSword = (pokemon) => Boolean(pokemon?.hasAugment?.("arcaneShadeSword"));

export const getArcaneSwordData = (pokemon = null, source = null, options = null) => {
  const arcaneObj = pokemon?.arcaneSword || pokemon?.agument?.arcaneSword;
  const successes = Number(options?.arcaneSuccessCount ?? source?.arcaneSuccessCount ?? pokemon?.arcaneSuccessCount ?? arcaneObj?.successCount ?? 0);
  const atk = Number(options?.arcaneScrollAtk ?? source?.arcaneScrollAtk ?? pokemon?.arcaneScrollAtk ?? arcaneObj?.scrollAtk ?? 0);
  const catk = Number(options?.arcaneScrollCatk ?? source?.arcaneScrollCatk ?? pokemon?.arcaneScrollCatk ?? arcaneObj?.scrollCatk ?? 0);
  const speed = Number(options?.arcaneScrollSpeed ?? source?.arcaneScrollSpeed ?? pokemon?.arcaneScrollSpeed ?? arcaneObj?.scrollSpeed ?? 0);
  const starCount = Number(options?.arcaneStarCount ?? source?.arcaneStarCount ?? pokemon?.arcaneStarCount ?? arcaneObj?.starCount ?? 0);
  const hasSoul = Boolean(options?.hasGreatTuskSoul ?? source?.hasGreatTuskSoul ?? pokemon?.hasGreatTuskSoul ?? arcaneObj?.hasSoul);
  const failCount = Math.max(0, 10 - successes);
  const starBonus = starCount * 10;
  const swordAug = (pokemon?.augments || []).find((a) => (typeof a === "string" ? a === "arcaneShadeSword" : a?.id === "arcaneShadeSword"));
  const name = options?.arcaneSwordName || source?.arcaneSwordName || swordAug?.arcaneSwordName || pokemon?.arcaneSwordName || arcaneObj?.name || getArcaneSwordFullName({ starCount, hasSoul, scrollCount: successes });

  const cubeLines = options?.cubeLines ?? source?.cubeLines ?? pokemon?.cubeLines ?? null;
  const cubeStats = options?.cubeStats ?? source?.cubeStats ?? pokemon?.cubeStats ?? null;

  return {
    successes,
    atk,
    catk,
    speed,
    scrollAtk: atk,
    scrollCatk: catk,
    scrollSpeed: speed,
    starCount,
    hasSoul,
    failCount,
    starBonus,
    swordAug,
    name,
    cubeLines,
    cubeStats,
  };
};

export const ARCANE_SWORD_AUGMENTS = [
  {
    id: "arcaneShadeSword",
    name: "아케인셰이드 투핸드소드",
    cost: 3,
    noFirst: true,
    desc: "검을 원하는 주문서로 강화할 수 있습니다.\n이후 추가 강화 증강이 등장합니다.",
    screenText: function (target, prevPokeName, options) {
      const { atk, catk, speed, starBonus, name } = getArcaneSwordData(target, this, options);
      let statText = `공격 +${atk + starBonus}, 특공 +${catk + starBonus}`;
      if (speed > 0) statText += `, 스피드 +${speed}`;
      return `[증강] ${name} 강화 완료!\n(${statText})`;
    },
    logModalText: function (pokemon, battle, options) {
      const { atk, catk, speed, starBonus, name } = getArcaneSwordData(pokemon, this, options);
      let statText = `공격 +${atk + starBonus}, 특공 +${catk + starBonus}`;
      if (speed > 0) statText += `, 스피드 +${speed}`;
      return `${name}로 강화하여 ${statText}을 획득했습니다.`;
    },
    statusModalText: function (pokemon, battle, options) {
      const { atk, catk, speed, starBonus, hasSoul, cubeLines } = getArcaneSwordData(pokemon, this, options);
      let statText = `공격 +${atk + starBonus} 특공 +${catk + starBonus}`;
      if (speed > 0) statText += ` 스피드 +${speed}`;
      if (hasSoul) statText += `\n공격 +30% 특공 +30%`;
      if (cubeLines && cubeLines.length > 0) {
        statText += `\n[잠재능력]\n` + cubeLines.map((l) => l.text).join("\n");
      }
      return `${statText}`;
    },
    onApply: function (pokemon, battle, options) {
      const { successes, atk, catk, speed, starCount, hasSoul, name, cubeLines, cubeStats } = getArcaneSwordData(pokemon, this, options);

      this.name = name;
      this.shortName = name;
      this.hasGreatTuskSoul = hasSoul;
      this.arcaneStarCount = starCount;
      this.arcaneSuccessCount = successes;
      this.arcaneScrollAtk = atk;
      this.arcaneScrollCatk = catk;
      this.arcaneScrollSpeed = speed;
      this.arcaneSwordName = name;

      pokemon.hasGreatTuskSoul = hasSoul;
      pokemon.arcaneStarCount = starCount;
      pokemon.arcaneSuccessCount = successes;
      pokemon.arcaneScrollAtk = atk;
      pokemon.arcaneScrollCatk = catk;
      pokemon.arcaneScrollSpeed = speed;
      pokemon.arcaneSwordName = name;

      const lines = cubeLines || options?.cubeLines || this.cubeLines || pokemon?.cubeLines;
      const stats = cubeStats || options?.cubeStats || this.cubeStats || pokemon?.cubeStats;
      const hasCube = Boolean(options?.hasRolledCube || this.hasRolledCube || pokemon?.hasRolledCube || (lines && lines.length > 0));

      if (lines && lines.length > 0) {
        this.cubeLines = lines;
        this.cubeStats = stats;
        this.hasRolledCube = true;
        pokemon.cubeLines = lines;
        pokemon.cubeStats = stats;
        pokemon.hasRolledCube = true;
      } else if (hasCube) {
        this.hasRolledCube = true;
        pokemon.hasRolledCube = true;
      }
    },
  },
  {
    id: "greatTuskSoul",
    name: "위대한 엄니의 소울",
    desc: "아케인셰이드 투핸드소드에 공격 +30%, 특수공격 +30% 효과를 부여합니다.",
    cost: "-",
    weight: (pokemon) => (hasArcaneShadeSword(pokemon) && !getArcaneSwordData(pokemon).hasSoul ? 300 : 0),
    isEligible: (pokemon) => hasArcaneShadeSword(pokemon) && !getArcaneSwordData(pokemon).hasSoul,
    screenText: function (target) {
      return `[증강] ${target?.name}의 검에 위대한 엄니의 소울이 깃들었다!`;
    },
    logModalText: function () {
      return "검에 위대한 엄니의 소울을 부여하여 공격과 특수공격을 30% 증가시킵니다.";
    },
    onApply: function (pokemon, battle, options) {
      const { swordAug, successes, starCount } = getArcaneSwordData(pokemon, this, options);
      const newName = getArcaneSwordFullName({ starCount, hasSoul: true, scrollCount: successes });

      pokemon.hasGreatTuskSoul = true;
      pokemon.arcaneSwordName = newName;

      if (swordAug && typeof swordAug === "object") {
        swordAug.name = newName;
        swordAug.shortName = newName;
        swordAug.hasGreatTuskSoul = true;
        swordAug.arcaneSwordName = newName;
      }
    },
  },
  {
    id: "starforce",
    name: "스타포스",
    desc: "별의 힘으로 아케인셰이드 투핸드소드를 강화합니다.",
    cost: "-",
    weight: (pokemon) => {
      if (!hasArcaneShadeSword(pokemon)) return 0;
      const { starCount } = getArcaneSwordData(pokemon);
      if (starCount >= 25) return 0;
      return Math.max((10 - starCount) * 20, 0) + 10;
    },
    isEligible: (pokemon) => hasArcaneShadeSword(pokemon) && getArcaneSwordData(pokemon).starCount < 25,
    screenText: function (target, prevPokeName, options) {
      const { starCount } = getArcaneSwordData(target, this, options);
      return `[증강] ${target?.name}의 검이 [★${starCount}]성으로 강화되었다!`;
    },
    logModalText: function (pokemon, battle, options) {
      const { starCount } = getArcaneSwordData(pokemon, this, options);
      return `스타포스 강화를 통해 검을 [★${starCount}]성으로 강화했습니다. (공격 +${starCount * 10}, 특수공격 +${starCount * 10})`;
    },
    onApply: function (pokemon, battle, options) {
      const { swordAug, starCount, name } = getArcaneSwordData(pokemon, this, options);

      pokemon.arcaneStarCount = starCount;
      pokemon.arcaneSwordName = name;

      if (swordAug && typeof swordAug === "object") {
        swordAug.name = name;
        swordAug.shortName = name;
        swordAug.arcaneStarCount = starCount;
        swordAug.arcaneSwordName = name;
      }
    },
  },
  {
    id: "cleanSlateScroll",
    name: "순백의 주문서",
    desc: function (pokemon) {
      if (!pokemon || !hasArcaneShadeSword(pokemon)) {
        return "아케인셰이드 투핸드소드의 주문서 적용 실패로 차감된 업그레이드 가능 횟수를 회복시킵니다. 이후 다시 강화를 진행할 수 있습니다.";
      }
      const { name, failCount } = getArcaneSwordData(pokemon);
      return `${name}의 주문서 적용 실패로 차감된 업그레이드 가능 횟수 ${failCount}회를 회복시킵니다. 이후 다시 강화를 진행할 수 있습니다.`;
    },
    cost: "-",
    weight: (pokemon) => {
      if (!hasArcaneShadeSword(pokemon)) return 0;
      const { failCount } = getArcaneSwordData(pokemon);
      return failCount * 20;
    },
    isEligible: (pokemon) => hasArcaneShadeSword(pokemon) && getArcaneSwordData(pokemon).failCount > 0,
    screenText: function (target, prevPokeName, options) {
      const { atk, catk, speed, starBonus, name } = getArcaneSwordData(target, this, options);
      let statText = `공격 +${atk + starBonus}, 특공 +${catk + starBonus}`;
      if (speed > 0) statText += `, 스피드 +${speed}`;
      return `[증강] ${name} 강화 완료!\n(${statText})`;
    },
    logModalText: function (pokemon, battle, options) {
      const { name } = getArcaneSwordData(pokemon, this, options);
      return `순백의 주문서로 재강화를 진행하여 ${name}을 완성했습니다.`;
    },
    onApply: function (pokemon, battle, options) {
      const { swordAug, successes, atk, catk, speed, name } = getArcaneSwordData(pokemon, this, options);

      pokemon.arcaneSuccessCount = successes;
      pokemon.arcaneScrollAtk = atk;
      pokemon.arcaneScrollCatk = catk;
      pokemon.arcaneScrollSpeed = speed;
      pokemon.arcaneSwordName = name;

      if (swordAug && typeof swordAug === "object") {
        swordAug.name = name;
        swordAug.shortName = name;
        swordAug.arcaneSuccessCount = successes;
        swordAug.arcaneScrollAtk = atk;
        swordAug.arcaneScrollCatk = catk;
        swordAug.arcaneScrollSpeed = speed;
        swordAug.arcaneSwordName = name;
      }
    },
  },
  {
    id: "cube",
    name: "큐브",
    desc: "장비 아이템의 잠재능력을 새롭게 설정시켜주는 신비한 큐브를 10개 획득합니다.",
    cost: "-",
    weight: (pokemon) => {
      if (!hasArcaneShadeSword(pokemon)) return 0;
      const hasLines = pokemon?.cubeLines?.length > 0 || Boolean(pokemon?.hasRolledCube);
      return hasLines ? 30 : 150;
    },
    isEligible: (pokemon) => hasArcaneShadeSword(pokemon),
    screenText: `[증강] 신비한 큐브를 사용하여 검의 잠재능력을 부여하였다!`,
    logModalText: `신비한 큐브를 사용하여 검에 잠재능력을 부여했습니다.`,
    onApply: function (pokemon, battle, options) {
      const { swordAug } = getArcaneSwordData(pokemon, this, options);
      const lines = options?.cubeLines || [];
      const stats = options?.cubeStats || pokemon.cubeStats;

      pokemon.cubeLines = lines;
      pokemon.cubeStats = stats;
      pokemon.hasRolledCube = true;

      if (swordAug && typeof swordAug === "object") {
        swordAug.cubeLines = lines;
        swordAug.cubeStats = stats;
        swordAug.hasRolledCube = true;
      }
    },
  },
];
