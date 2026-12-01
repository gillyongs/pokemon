// 확률 판정 공통 함수.
export function random(chance, favorPokemon = null) {
  if (chance === "-") {
    // 필중기
    return true;
  }
  const numChance = Number(chance);
  if (numChance <= 0) return false;
  if (numChance >= 100) return true;
  if (favorPokemon && hasSomehowWorkOut(favorPokemon)) {
    return true;
  }
  return Math.random() * 100 < numChance;
}

/**
 * 기술 부가효과 미발동 여부를 판정한다 (SkillEffect용).
 * probability가 정의되지 않은 확정 효과는 false(항상 발동)를 반환한다.
 */
export function isEffectMiss(probability, atkPokemon = null) {
  if (probability === undefined || probability === null) return false;
  const p = Number(probability);
  if (Number.isNaN(p)) return false;
  return !random(getEffectiveEffectProbability(p, atkPokemon), atkPokemon);
}

export function getEffectiveEffectProbability(probability, atkPokemon = null) {
  const p = Number(probability);
  if (Number.isNaN(p) || !["하늘의은총", "천은강림"].includes(atkPokemon?.abil?.name)) return p;
  return Math.min(100, p * 2);
}

// [증강] 어떻게든 되어라
export const hasSomehowWorkOut = (pokemon) => {
  return Boolean(pokemon?.hasAugment?.("somehowWorkOut"));
};
