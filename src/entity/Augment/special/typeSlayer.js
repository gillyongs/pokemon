// 특정 타입 상대 공격/특공/스피드 3배 + 해당 타입 격파 시 모든 능력치 0.3배 누적 증가 공통 모듈

export const TYPE_SLAYER_SPECS = [
  { id: "dragonSlayer", name: "드래곤 슬레이어", targetType: "드래곤", stackKey: "dragonSlayerStack" },
  { id: "yeokcheonGaemyeong", name: "역천개명", targetType: "비행", stackKey: "yeokcheonGaemyeongStack" },
  { id: "crowbar", name: "빠루", targetType: "에스퍼", stackKey: "crowbarStack" },
];

export const getTypeSlayerSpec = (augId) => TYPE_SLAYER_SPECS.find((s) => s.id === augId) || null;

export const isPokemonOfType = (pokemon, targetType) => Boolean(pokemon && (pokemon.type1 === targetType || pokemon.type2 === targetType));

export const getTypeSlayerStack = (pokemon, augId) => {
  const spec = getTypeSlayerSpec(augId);
  if (!spec || !pokemon) return 0;
  const aug = pokemon.augments?.find((a) => a && a.id === spec.id);
  return Number(pokemon?.[spec.stackKey] ?? aug?.[spec.stackKey] ?? 0);
};

export const getTypeSlayerStackMultiplier = (pokemon, augId) => {
  const stack = getTypeSlayerStack(pokemon, augId);
  if (stack <= 0) return 1;
  return Number((1 + 0.3 * stack).toFixed(2));
};

export const isTypeSlayerActive = (pokemon, opponent, augId) => {
  const spec = getTypeSlayerSpec(augId);
  if (!spec || !opponent) return false;
  return isPokemonOfType(opponent, spec.targetType);
};

export const getTypeSlayerAttackResult = (attackPokemon, defensePokemon) => {
  let mult = 1;
  const labels = [];
  for (const spec of TYPE_SLAYER_SPECS) {
    if (attackPokemon?.hasAugment?.(spec.id) && isPokemonOfType(defensePokemon, spec.targetType)) {
      mult *= 3;
      labels.push(spec.name);
    }
  }
  return { mult, labels };
};

export const getTypeSlayerSpeedResult = (pokemon, opponent) => {
  let mult = 1;
  const labels = [];
  if (!opponent) return { mult, labels };
  for (const spec of TYPE_SLAYER_SPECS) {
    if (pokemon?.hasAugment?.(spec.id) && isPokemonOfType(opponent, spec.targetType)) {
      mult *= 3;
      labels.push(spec.name);
    }
  }
  return { mult, labels };
};

export const applyTypeSlayerOnKnockout = (atkPokemon, defPokemon, battle, enqueue) => {
  if (!atkPokemon || atkPokemon.faint) return;
  for (const spec of TYPE_SLAYER_SPECS) {
    if (atkPokemon.hasAugment?.(spec.id) && isPokemonOfType(defPokemon, spec.targetType)) {
      const aug = atkPokemon.augments?.find((a) => a && a.id === spec.id);
      const nextStack = Number(atkPokemon?.[spec.stackKey] ?? aug?.[spec.stackKey] ?? 0) + 1;
      atkPokemon[spec.stackKey] = nextStack;
      if (aug) aug[spec.stackKey] = nextStack;
      enqueue?.(battle, `[증강 ${spec.name}] ${atkPokemon.name}의 모든 능력치가 증가했다!`, `ko_${spec.id}`, {
        triggerPokemon: atkPokemon,
      });
    }
  }
};
