/**
 * [아케인셰이드 무기 증강 모듈]
 * - arcaneShadeSword (투핸드소드), arcaneShadeStaff (스태프)
 * - amazingEquipEnhanceScroll (놀라운 장비 강화 주문서), greatTuskSoul (소울), starforce (스타포스), cleanSlateScroll (순백의 주문서), cube (큐브)
 * - 전용 UI 뷰: AugmentArcaneShadeSwordView, AugmentStarforceView, AugmentCubeView
 * - 실제 스탯/방무/데미지/급소/상태이상 효과는 calc/getStat.js, calc/damageCalculate.js 등에 구현
 */

import { isPhysicalPokemon, isSpecialPokemon } from "../util/augmentUtils";

export const getArcaneSwordFullName = ({ starCount = 0, hasSoul = false, scrollCount = 0, weaponType = "sword" } = {}) => {
  const starPrefix = starCount > 0 ? `[★${starCount}] ` : "";
  const soulPrefix = hasSoul ? "위대한 엄니의 " : "";
  const baseName = weaponType === "staff" ? "아케인셰이드 스태프" : "아케인셰이드 투핸드소드";
  const scrollSuffix = scrollCount > 0 ? ` (+${scrollCount})` : "";
  return `${starPrefix}${soulPrefix}${baseName}${scrollSuffix}`;
};

export const hasArcaneShadeSword = (pokemon) => Boolean(pokemon?.hasAugment?.("arcaneShadeSword"));
export const hasArcaneShadeStaff = (pokemon) => Boolean(pokemon?.hasAugment?.("arcaneShadeStaff"));
export const hasArcaneWeapon = (pokemon) => Boolean(hasArcaneShadeSword(pokemon) || hasArcaneShadeStaff(pokemon));

export const getArcaneSwordData = (pokemon = null, source = null, options = null) => {
  const arcaneObj = pokemon?.arcaneSword || pokemon?.agument?.arcaneSword;
  const successes = Number(options?.arcaneSuccessCount ?? source?.arcaneSuccessCount ?? pokemon?.arcaneSuccessCount ?? arcaneObj?.successCount ?? 0);
  const atk = Number(options?.arcaneScrollAtk ?? source?.arcaneScrollAtk ?? pokemon?.arcaneScrollAtk ?? arcaneObj?.scrollAtk ?? 0);
  const catk = Number(options?.arcaneScrollCatk ?? source?.arcaneScrollCatk ?? pokemon?.arcaneScrollCatk ?? arcaneObj?.scrollCatk ?? 0);
  const speed = Number(options?.arcaneScrollSpeed ?? source?.arcaneScrollSpeed ?? pokemon?.arcaneScrollSpeed ?? arcaneObj?.scrollSpeed ?? 0);
  const starCount = Number(options?.arcaneStarCount ?? source?.arcaneStarCount ?? pokemon?.arcaneStarCount ?? arcaneObj?.starCount ?? 0);
  const hasSoul = Boolean(options?.hasGreatTuskSoul ?? source?.hasGreatTuskSoul ?? pokemon?.hasGreatTuskSoul ?? arcaneObj?.hasSoul);
  const hasUsedEnhanceScroll = Boolean(options?.hasUsedArcaneEnhanceScroll ?? source?.hasUsedArcaneEnhanceScroll ?? pokemon?.hasUsedArcaneEnhanceScroll ?? arcaneObj?.hasUsedEnhanceScroll);
  const failCount = Math.max(0, 10 - successes);
  const starBonus = starCount * 15;
  const swordAug = (pokemon?.augments || []).find((a) => {
    const id = typeof a === "string" ? a : a?.id;
    return id === "arcaneShadeSword" || id === "arcaneShadeStaff";
  });
  const weaponType = options?.arcaneWeaponType || source?.arcaneWeaponType || (hasArcaneShadeStaff(pokemon) || source?.id === "arcaneShadeStaff" || swordAug?.id === "arcaneShadeStaff" ? "staff" : "sword");
  const name = options?.arcaneSwordName || source?.arcaneSwordName || swordAug?.arcaneSwordName || pokemon?.arcaneSwordName || arcaneObj?.name || getArcaneSwordFullName({ starCount, hasSoul, scrollCount: successes, weaponType });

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
    hasUsedEnhanceScroll,
    failCount,
    starBonus,
    swordAug,
    weaponType,
    name,
    cubeLines,
    cubeStats,
  };
};

const buildWeaponStatusText = (weaponType, { atk, catk, speed, starBonus, hasSoul, cubeLines }) => {
  const isStaff = weaponType === "staff";
  const parts = [];
  if (isStaff) {
    parts.push(`특공 +${150 + catk + starBonus}`);
    if (atk > 0) parts.push(`공격 +${atk}`);
  } else {
    parts.push(`공격 +${200 + atk + starBonus}`);
    if (catk > 0) parts.push(`특공 +${catk}`);
  }
  if (speed > 0) parts.push(`스피드 +${speed}`);
  let statText = parts.join(" ");
  if (hasSoul) statText += `\n공격 +30% 특공 +30%`;
  if (cubeLines && cubeLines.length > 0) {
    statText += `\n[잠재능력]\n` + cubeLines.map((l) => l.text).join("\n");
  }
  return statText;
};

const applyArcaneWeaponState = function (pokemon, battle, options, weaponType) {
  const { successes, atk, catk, speed, starCount, hasSoul, hasUsedEnhanceScroll, name, cubeLines, cubeStats } = getArcaneSwordData(pokemon, this, { ...options, arcaneWeaponType: weaponType });

  this.name = name;
  this.shortName = name;
  this.hasGreatTuskSoul = hasSoul;
  this.arcaneStarCount = starCount;
  this.arcaneSuccessCount = successes;
  this.arcaneScrollAtk = atk;
  this.arcaneScrollCatk = catk;
  this.arcaneScrollSpeed = speed;
  this.arcaneSwordName = name;
  this.arcaneWeaponType = weaponType;
  this.hasUsedArcaneEnhanceScroll = hasUsedEnhanceScroll;

  pokemon.hasGreatTuskSoul = hasSoul;
  pokemon.arcaneStarCount = starCount;
  pokemon.arcaneSuccessCount = successes;
  pokemon.arcaneScrollAtk = atk;
  pokemon.arcaneScrollCatk = catk;
  pokemon.arcaneScrollSpeed = speed;
  pokemon.arcaneSwordName = name;
  pokemon.hasUsedArcaneEnhanceScroll = hasUsedEnhanceScroll;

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
};

export const ARCANE_SWORD_AUGMENTS = [
  {
    id: "arcaneShadeSword",
    name: "아케인셰이드 투핸드소드",
    cost: 3,
    desc: "공격이 200 증가합니다.\n이후 추가 강화 증강이 등장합니다.",
    unlockCondition: "물리형 포켓몬에게만 등장",
    isEligible: (pokemon) => isPhysicalPokemon(pokemon) && !hasArcaneWeapon(pokemon),
    screenText: function (target) {
      const names = target?.names ? target.names("는") : `${target?.name || "포켓몬"}은`;
      return `[증강] ${names} 아케인셰이드 투핸드소드를 장착하여 공격이 200 증가했다!`;
    },
    logModalText: function () {
      return "아케인셰이드 투핸드소드를 장착하여 공격 +200을 획득했습니다.";
    },
    statusModalText: function (pokemon, battle, options) {
      const data = getArcaneSwordData(pokemon, this, { ...options, arcaneWeaponType: "sword" });
      return buildWeaponStatusText("sword", data);
    },
    onApply: function (pokemon, battle, options) {
      applyArcaneWeaponState.call(this, pokemon, battle, options, "sword");
    },
  },
  {
    id: "arcaneShadeStaff",
    name: "아케인셰이드 스태프",
    cost: 3,
    noFirst: true,
    desc: "특수공격이 150 증가합니다.\n이후 추가 강화 증강이 등장합니다.",
    unlockCondition: "특수형 포켓몬에게만 등장",
    isEligible: (pokemon) => isSpecialPokemon(pokemon) && !hasArcaneWeapon(pokemon),
    screenText: function (target) {
      const names = target?.names ? target.names("는") : `${target?.name || "포켓몬"}은`;
      return `[증강] ${names} 아케인셰이드 스태프를 장착하여 특수공격이 150 증가했다!`;
    },
    logModalText: function () {
      return "아케인셰이드 스태프를 장착하여 특수공격 +150을 획득했습니다.";
    },
    statusModalText: function (pokemon, battle, options) {
      const data = getArcaneSwordData(pokemon, this, { ...options, arcaneWeaponType: "staff" });
      return buildWeaponStatusText("staff", data);
    },
    onApply: function (pokemon, battle, options) {
      applyArcaneWeaponState.call(this, pokemon, battle, options, "staff");
    },
  },
  {
    id: "amazingEquipEnhanceScroll",
    name: "놀라운 장비 강화 주문서",
    desc: "아케인 무기를 원하는 주문서로 강화시킬 수 있습니다. 증가 수치와 확률은 반비례합니다.",
    cost: "-",
    unlockCondition: "아케인 무기 획득 및 미강화시 등장",
    weight: (pokemon) => (hasArcaneWeapon(pokemon) && !getArcaneSwordData(pokemon).hasUsedEnhanceScroll ? 300 : 0),
    isEligible: (pokemon) => hasArcaneWeapon(pokemon) && !getArcaneSwordData(pokemon).hasUsedEnhanceScroll,
    screenText: function (target, prevPokeName, options) {
      const { atk, catk, speed, starBonus, name, weaponType } = getArcaneSwordData(target, this, options);
      const isStaff = weaponType === "staff";
      const parts = [];
      const totalAtk = atk + (isStaff ? 0 : starBonus);
      const totalCatk = catk + (isStaff ? starBonus : 0);
      if (totalAtk > 0) parts.push(`공격 +${totalAtk}`);
      if (totalCatk > 0) parts.push(`특공 +${totalCatk}`);
      if (speed > 0) parts.push(`스피드 +${speed}`);
      return `[증강] ${name} 강화 완료!${parts.length > 0 ? `\n(${parts.join(", ")})` : ""}`;
    },
    logModalText: function (pokemon, battle, options) {
      const { atk, catk, speed, starBonus, name, weaponType } = getArcaneSwordData(pokemon, this, options);
      const isStaff = weaponType === "staff";
      const parts = [];
      const totalAtk = atk + (isStaff ? 0 : starBonus);
      const totalCatk = catk + (isStaff ? starBonus : 0);
      if (totalAtk > 0) parts.push(`공격 +${totalAtk}`);
      if (totalCatk > 0) parts.push(`특공 +${totalCatk}`);
      if (speed > 0) parts.push(`스피드 +${speed}`);
      return `${name} 주문서 강화 완료${parts.length > 0 ? ` (${parts.join(", ")})` : ""}.`;
    },
    onApply: function (pokemon, battle, options) {
      const { swordAug, successes, atk, catk, speed, name } = getArcaneSwordData(pokemon, this, options);

      pokemon.arcaneSuccessCount = successes;
      pokemon.arcaneScrollAtk = atk;
      pokemon.arcaneScrollCatk = catk;
      pokemon.arcaneScrollSpeed = speed;
      pokemon.arcaneSwordName = name;
      pokemon.hasUsedArcaneEnhanceScroll = true;

      if (swordAug && typeof swordAug === "object") {
        swordAug.name = name;
        swordAug.shortName = name;
        swordAug.arcaneSuccessCount = successes;
        swordAug.arcaneScrollAtk = atk;
        swordAug.arcaneScrollCatk = catk;
        swordAug.arcaneScrollSpeed = speed;
        swordAug.arcaneSwordName = name;
        swordAug.hasUsedArcaneEnhanceScroll = true;
      }
    },
  },
  {
    id: "greatTuskSoul",
    name: "위대한 엄니의 소울",
    desc: "아케인 무기에 공격 +30%, 특수공격 +30% 효과를 부여합니다.",
    cost: "-",
    unlockCondition: "아케인 무기 획득시 등장",
    weight: (pokemon) => (hasArcaneWeapon(pokemon) && !getArcaneSwordData(pokemon).hasSoul ? 300 : 0),
    isEligible: (pokemon) => hasArcaneWeapon(pokemon) && !getArcaneSwordData(pokemon).hasSoul,
    screenText: function (target) {
      return `[증강] ${target?.name}의 무기에 위대한 엄니의 소울이 깃들었다!`;
    },
    logModalText: function () {
      return "아케인 무기에 위대한 엄니의 소울을 부여하여 공격과 특수공격을 30% 증가시킵니다.";
    },
    onApply: function (pokemon, battle, options) {
      const { swordAug, successes, starCount, weaponType } = getArcaneSwordData(pokemon, this, options);
      const newName = getArcaneSwordFullName({ starCount, hasSoul: true, scrollCount: successes, weaponType });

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
    desc: "별의 힘으로 아케인 무기를 강화합니다.",
    cost: "-",
    unlockCondition: "아케인 무기 획득시 등장",
    weight: (pokemon) => {
      if (!hasArcaneWeapon(pokemon)) return 0;
      const { starCount } = getArcaneSwordData(pokemon);
      if (starCount >= 25) return 0;
      return Math.max(0, 200 - 10 * starCount);
    },
    isEligible: (pokemon) => hasArcaneWeapon(pokemon) && getArcaneSwordData(pokemon).starCount < 25,
    screenText: function (target, prevPokeName, options) {
      const { starCount } = getArcaneSwordData(target, this, options);
      return `[증강] ${target?.name}의 무기가 [★${starCount}]성으로 강화되었다!`;
    },
    logModalText: function (pokemon, battle, options) {
      const { starCount, weaponType } = getArcaneSwordData(pokemon, this, options);
      const statLabel = weaponType === "staff" ? "특수공격" : "공격";
      return `스타포스 강화를 통해 아케인 무기를 [★${starCount}]성으로 강화했습니다. (${statLabel} +${starCount * 15})`;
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
      if (!pokemon || !hasArcaneWeapon(pokemon)) {
        return "아케인 무기의 주문서 적용 실패로 차감된 업그레이드 가능 횟수를 회복시킵니다. 이후 다시 강화를 진행할 수 있습니다.";
      }
      const { name, failCount } = getArcaneSwordData(pokemon);
      return `${name}의 주문서 적용 실패로 차감된 업그레이드 가능 횟수 ${failCount}회를 회복시킵니다. 이후 다시 강화를 진행할 수 있습니다.`;
    },
    cost: "-",
    unlockCondition: "아케인 무기에 강화 실패 횟수 존재시 등장",
    weight: (pokemon) => {
      if (!hasArcaneWeapon(pokemon)) return 0;
      const { hasUsedEnhanceScroll, failCount } = getArcaneSwordData(pokemon);
      if (!hasUsedEnhanceScroll) return 0;
      return failCount * 20;
    },
    isEligible: (pokemon) => hasArcaneWeapon(pokemon) && getArcaneSwordData(pokemon).hasUsedEnhanceScroll && getArcaneSwordData(pokemon).failCount > 0,
    screenText: function (target, prevPokeName, options) {
      const { atk, catk, speed, starBonus, name, weaponType } = getArcaneSwordData(target, this, options);
      const isStaff = weaponType === "staff";
      const parts = [];
      const totalAtk = atk + (isStaff ? 0 : starBonus);
      const totalCatk = catk + (isStaff ? starBonus : 0);
      if (totalAtk > 0) parts.push(`공격 +${totalAtk}`);
      if (totalCatk > 0) parts.push(`특공 +${totalCatk}`);
      if (speed > 0) parts.push(`스피드 +${speed}`);
      return `[증강] ${name} 강화 완료!${parts.length > 0 ? `\n(${parts.join(", ")})` : ""}`;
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
    desc: "아케인 무기의 잠재능력을 새롭게 설정시켜주는 신비한 큐브를 10개 획득합니다.",
    cost: "-",
    unlockCondition: "아케인 무기 획득시 등장",
    weight: (pokemon) => {
      if (!hasArcaneWeapon(pokemon)) return 0;
      const hasLines = pokemon?.cubeLines?.length > 0 || Boolean(pokemon?.hasRolledCube);
      return hasLines ? 30 : 150;
    },
    isEligible: (pokemon) => hasArcaneWeapon(pokemon),
    screenText: `[증강] 신비한 큐브를 사용하여 아케인 무기의 잠재능력을 부여하였다!`,
    logModalText: `신비한 큐브를 사용하여 아케인 무기에 잠재능력을 부여했습니다.`,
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
