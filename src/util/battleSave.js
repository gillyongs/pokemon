import { createBattle } from "../entity/Battle";
import {
  AUGMENT_LIST,
  AUGMENT_TYPE,
  extractSynergyStacks,
  getAugmentType,
  isPermanentAugment,
} from "../entity/Augment/AugmentData";
import sampleList from "../entity/Pokemon/pokemonSampleList";

const SAVE_FORMAT = "pokemon-battle-save";
const LEGACY_SAVE_VERSION = 1;
const SAVE_VERSION = 2;
const BATTLE_PARTY_KEYS = {
  player: ["player", "playerBench1", "playerBench2"],
  npc: ["npc", "npcBench1", "npcBench2"],
};
const DYNAMIC_NAMED_AUGMENT_IDS = new Set(["arcaneShadeSword", "arcaneShadeStaff", "swordEnhance", "smashDown"]);
const POKEMON_REFERENCE_MARKER = "__pokemonRef";
const AUGMENT_POKEMON_STATE_KEYS = [
  "nimbleSkillName",
  "nimbleSlot",
  "rapidFireScarfSkillName",
  "rapidFireScarfSlot",
  "choiceAndFocusSkillName",
  "choiceAndFocusSlot",
  "chainsOfHeavenSkillName",
  "chainsOfHeavenSlot",
  "zeroSumBuffSkillName",
  "zeroSumBuffSlot",
  "zeroSumBuffSlots",
  "zeroSumNerfSkillName",
  "zeroSumNerfSlot",
  "zeroSumNerfSlots",
  "soulDiceStats",
  "kingTargetKills",
  "kingCurrentKills",
  "kingStatBonus",
  "revolutionProbability",
  "revolutionMultiplier",
  "revolutionResult",
  "jeabongchimMultiplier",
  "jeabongchimRecoilPct",
];

const serializeDamageTrackers = (key, value) => {
  if (key !== "damagedBy" || !Array.isArray(value)) return value;
  return value.map((pokemon) => {
    if (!pokemon || !BATTLE_PARTY_KEYS[pokemon.team] || !Number.isInteger(pokemon.originalIndex)) {
      throw new Error("데미지 추적 정보를 저장할 수 없습니다.");
    }
    return {
      [POKEMON_REFERENCE_MARKER]: true,
      team: pokemon.team,
      originalIndex: pokemon.originalIndex,
    };
  });
};

export const createBattleSave = (state) =>
  JSON.stringify(
    {
      format: SAVE_FORMAT,
      version: LEGACY_SAVE_VERSION,
      savedAt: new Date().toISOString(),
      ...state,
    },
    serializeDamageTrackers,
    null,
    2
  );

const serializeTeamMember = (pokemon, teamEntry) => {
  const liveSample = pokemon?.o;
  const liveName = liveSample?.sampleName || liveSample?.name;
  const entryName =
    typeof teamEntry === "string" ? teamEntry : teamEntry?.sampleName || teamEntry?.id;
  const sourceEntry = entryName === liveName ? teamEntry : liveName;
  const sample = sampleList.buildSample(sourceEntry) || liveSample;
  if (!sample) {
    throw new Error("저장할 포켓몬 정보를 찾을 수 없습니다.");
  }
  return {
    sampleName: sample.sampleName || sample.name,
    item: sample.item,
    abil: sample.abil?.name || sample.abil,
    skills: Object.fromEntries(
      [1, 2, 3, 4].map((slot) => [slot, sample.skill?.[slot]?.name])
    ),
    hp: sample.hp,
    evs: sample.evs,
    nature: sample.nature,
    stat: sample.stat,
    megaData: sample.megaData,
  };
};

const serializeCarriedAugment = (savedAugment, pokemon, index) => {
  const augmentId = typeof savedAugment === "string" ? savedAugment : savedAugment?.id;
  const augment = AUGMENT_LIST.find((entry) => entry.id === augmentId) || savedAugment;
  if (!augmentId || !augment) return null;

  const data = typeof savedAugment === "string" ? augment : savedAugment;
  const saved = {
    id: augmentId,
    name:
      augmentId === "arcaneShadeSword" || augmentId === "arcaneShadeStaff"
        ? data.arcaneSwordName || pokemon.arcaneSwordName || data.name
        : augmentId === "swordEnhance"
          ? data.swordName || data.name
          : data.name,
    cost: data.cost,
    buf: Boolean(data.buf || getAugmentType(augment) === AUGMENT_TYPE.BUFF),
    permanent: Boolean(data.permanent || isPermanentAugment(augment)),
    curse: Boolean(data.curse || getAugmentType(augment) === AUGMENT_TYPE.CURSE),
    synergy: Boolean(data.synergy || getAugmentType(augment) === AUGMENT_TYPE.SYNERGY),
    isForced: Boolean(data.isForced),
    acquiredOrder: data.acquiredOrder ?? index,
    replacedSlot: data.replacedSlot,
    selectedType: data.selectedType,
    selectedTypes: Array.isArray(data.selectedTypes) ? [...data.selectedTypes] : undefined,
    targetStat: data.targetStat ?? data.allOrNothingResult,
    allOrNothingResult: data.allOrNothingResult,
    replacedSkillName: data.replacedSkillName,
    selectedSkillName: data.selectedSkillName,
    nailPunchHits: data.nailPunchHits,
    nailPunchPp: data.nailPunchPp,
    swordLevel: data.swordLevel,
    swordFailed: data.swordFailed,
    swordBonusAtk: data.swordBonusAtk,
    swordName: data.swordName,
    arcaneSuccessCount: data.arcaneSuccessCount ?? pokemon.arcaneSuccessCount,
    arcaneStarCount: data.arcaneStarCount ?? pokemon.arcaneStarCount,
    arcaneScrollAtk: data.arcaneScrollAtk ?? pokemon.arcaneScrollAtk,
    arcaneScrollCatk: data.arcaneScrollCatk ?? pokemon.arcaneScrollCatk,
    arcaneScrollSpeed: data.arcaneScrollSpeed ?? pokemon.arcaneScrollSpeed,
    arcaneSwordName: data.arcaneSwordName || pokemon.arcaneSwordName,
    hasGreatTuskSoul: data.hasGreatTuskSoul ?? pokemon.hasGreatTuskSoul,
    cubeLines: data.cubeLines || pokemon.cubeLines,
    cubeStats: data.cubeStats || pokemon.cubeStats,
    hasRolledCube: data.hasRolledCube ?? pokemon.hasRolledCube,
    pickedAbility: data.pickedAbility || pokemon.pickedAbility,
    justEasyCount: augmentId === "justEasy" ? Number(data.justEasyCount ?? pokemon?.justEasyCount ?? 0) : undefined,
    pokemonQuizCorrect: data.pokemonQuizCorrect,
    montyHallCorrect: data.montyHallCorrect,
    fatalStrikeSkillNames: Array.from(
      new Set([
        ...Object.values(pokemon.skill || {})
          .filter((skill) => skill?.fatalStrike && skill.name)
          .map((skill) => skill.name),
        ...(Array.isArray(data.fatalStrikeSkillNames) ? data.fatalStrikeSkillNames : []),
      ])
    ),
    smashDownStage: data.smashDownStage ?? pokemon.smashDownStage,
    anvilStats: data.anvilStats || pokemon.anvilStats,
    ...extractSynergyStacks(data, pokemon, { withDefaults: false }),
  };
  AUGMENT_POKEMON_STATE_KEYS.forEach((key) => {
    if (saved[key] === undefined) saved[key] = data[key] ?? pokemon[key];
  });
  return saved;
};

const getCarriedAugments = (team) =>
  team.reduce((carriedAugments, pokemon, index) => {
    const pokemonIndex = pokemon.originalIndex ?? index;
    const augments = (pokemon.augments || []).filter((savedAugment) => {
      const augmentId = typeof savedAugment === "string" ? savedAugment : savedAugment?.id;
      const augment = AUGMENT_LIST.find((entry) => entry.id === augmentId) || savedAugment;
      if (!augment || augment.noCarryover) return false;
      const type = getAugmentType(augment);
      return (
        type === AUGMENT_TYPE.NORMAL ||
        (type === AUGMENT_TYPE.BUFF && isPermanentAugment(augment)) ||
        (type === AUGMENT_TYPE.CURSE && isPermanentAugment(augment)) ||
        type === AUGMENT_TYPE.SYNERGY
      );
    });
    carriedAugments[pokemonIndex] = augments
      .map((augment, augmentIndex) => serializeCarriedAugment(augment, pokemon, augmentIndex))
      .filter(Boolean);
    return carriedAugments;
  }, {});

export const createRoundContinuationSave = ({ routeState = {}, battle }) => {
  const team = [battle?.player, battle?.playerBench1, battle?.playerBench2]
    .filter(Boolean)
    .sort((a, b) => (a.originalIndex ?? 0) - (b.originalIndex ?? 0));
  if (team.length !== 3) {
    throw new Error("저장할 플레이어 팀 정보가 올바르지 않습니다.");
  }

  const currentRound = Number(routeState.round || 1);
  if (!Number.isInteger(currentRound) || currentRound < 1) {
    throw new Error("현재 라운드 정보가 올바르지 않습니다.");
  }

  const carriedAnvilStats = {};
  const carriedExtraAugmentSlots = {};
  team.forEach((pokemon, index) => {
    const pokemonIndex = pokemon.originalIndex ?? index;
    if (pokemon.anvilStats && Object.values(pokemon.anvilStats).some((value) => Number(value) > 0)) {
      carriedAnvilStats[pokemonIndex] = { ...pokemon.anvilStats };
    }
    if (Number(pokemon.extraAugmentSlots) > 0) {
      carriedExtraAugmentSlots[pokemonIndex] = Number(pokemon.extraAugmentSlots);
    }
  });

  return JSON.stringify(
    {
      format: SAVE_FORMAT,
      version: SAVE_VERSION,
      savedAt: new Date().toISOString(),
      routeState: {
        difficulty: routeState.difficulty || battle.difficulty || "이지",
        teamOption: routeState.teamOption || battle.teamOption,
        mayhemMode: routeState.mayhemMode ?? battle.isMayhem,
        fromCustom: Boolean(routeState.fromCustom),
        round: currentRound + 1,
        team1: team.map((pokemon, index) =>
          serializeTeamMember(pokemon, routeState.team1?.[pokemon.originalIndex ?? index])
        ),
        carriedAugments: getCarriedAugments(team),
        carriedAnvilStats,
        carriedExtraAugmentSlots,
      },
    },
    null,
    2
  );
};

export const parseBattleSave = (text) => {
  const parsed = JSON.parse(text);
  if (
    parsed?.format !== SAVE_FORMAT ||
    typeof parsed?.version !== "number" ||
    parsed.version < 1 ||
    parsed.version > SAVE_VERSION
  ) {
    throw new Error("지원하지 않는 배틀 저장 파일입니다.");
  }
  if (!parsed.routeState || typeof parsed.routeState !== "object") {
    throw new Error("저장 파일에 라운드 정보가 없습니다.");
  }
  if (parsed.version === SAVE_VERSION) {
    if (
      typeof parsed.routeState.difficulty !== "string" ||
      !Number.isInteger(parsed.routeState.round) ||
      !Array.isArray(parsed.routeState.team1) ||
      parsed.routeState.team1.length !== 3
    ) {
      throw new Error("저장 파일의 다음 라운드 정보가 올바르지 않습니다.");
    }
    return parsed;
  }
  if (
    !parsed?.battleLive?.player ||
    !parsed?.battleLive?.npc ||
    !Array.isArray(parsed.queue) ||
    !Array.isArray(parsed.log)
  ) {
    throw new Error("지원하지 않는 배틀 저장 파일입니다.");
  }
  return parsed;
};

const mergeAugmentWithLatest = (savedAug) => {
  if (!savedAug) return savedAug;
  const savedAugId = typeof savedAug === "string" ? savedAug : savedAug.id;
  const augId =
    savedAugId === "montyHallSuccess" || savedAugId === "montyHallFail" ? "montyHallResult" : savedAugId;
  if (!augId) return savedAug;
  const full = AUGMENT_LIST.find((a) => a.id === augId);
  if (!full) return savedAug;
  if (typeof savedAug === "string") {
    return {
      ...full,
      ...(augId === "montyHallResult" ? { montyHallCorrect: savedAugId === "montyHallSuccess" } : {}),
    };
  }

  return {
    ...full,
    ...savedAug,
    id: augId,
    ...(augId === "montyHallResult"
      ? { montyHallCorrect: savedAug.montyHallCorrect ?? savedAugId === "montyHallSuccess" }
      : {}),
    name: DYNAMIC_NAMED_AUGMENT_IDS.has(augId) && savedAug.name ? savedAug.name : full.name,
    cost: full.cost === "?" ? savedAug.cost : full.cost,
    desc: full.desc,
    weight: full.weight,
    buf: full.buf,
    curse: full.curse,
    synergy: full.synergy,
    permanent: full.permanent,
    noCarryover: full.noCarryover,
  };
};

const reviveObject = (template, data) => {
  if (data === null || typeof data !== "object") return data;
  if (Array.isArray(data)) {
    return data.map((item, index) => reviveObject(template?.[index], item));
  }

  const revived = template && typeof template === "object" ? template : {};
  Object.keys(data).forEach((key) => {
    if (key !== "_events" && key !== "damagedBy") {
      revived[key] = reviveObject(template?.[key], data[key]);
    }
  });
  return revived;
};

const restoreDamageTrackers = (battle, data) => {
  [...BATTLE_PARTY_KEYS.player, ...BATTLE_PARTY_KEYS.npc].forEach((key) => {
    const savedPokemon = data[key];
    if (!Array.isArray(savedPokemon?.damagedBy)) return;

    battle[key].damagedBy = savedPokemon.damagedBy.map((reference) => {
      const team = reference?.team;
      const partyKeys = BATTLE_PARTY_KEYS[team];
      const originalIndex = Number(reference?.originalIndex);
      if (!partyKeys || !Number.isInteger(originalIndex)) {
        throw new Error("저장 파일의 데미지 추적 정보가 올바르지 않습니다.");
      }

      const pokemon = partyKeys.map((partyKey) => battle[partyKey]).find((member) => member?.originalIndex === originalIndex);
      if (!pokemon) {
        throw new Error("저장 파일에서 데미지 추적 대상 포켓몬을 찾을 수 없습니다.");
      }
      return pokemon;
    });
  });
};

const reviveBattle = (data, routeState) => {
  if (!data) return null;
  const getParty = (side) =>
    BATTLE_PARTY_KEYS[side].map((key) => {
      const pokemon = data[key];
      return pokemon?.o?.sampleName || pokemon?.o?.name;
    });
  const options = {
    difficulty: routeState?.difficulty || "이지",
    round: routeState?.round || 1,
    mayhemMode: routeState?.mayhemMode,
    teamOption: routeState?.teamOption,
  };
  const template = createBattle(getParty("player"), getParty("npc"), options);
  const revived = reviveObject(template, data);
  const enqueueNoop = () => {};
  const savedWeather = data.field?.weather;
  if (savedWeather?._type) {
    revived.field.weather.setWeatherOnBattle(revived, enqueueNoop, revived.player, savedWeather._type);
    while (
      Number.isFinite(savedWeather._turnRemain) &&
      revived.field.weather.turnRemain > savedWeather._turnRemain
    ) {
      revived.field.weather.handleWeatherTurnEnd(revived, enqueueNoop);
    }
  }
  const savedTerrain = data.field?.terrain;
  if (savedTerrain?._type) {
    revived.field.terrain.setTerrainOnBattle(revived, enqueueNoop, revived.player, savedTerrain._type);
    while (
      Number.isFinite(savedTerrain._turnRemain) &&
      revived.field.terrain.turnRemain > savedTerrain._turnRemain
    ) {
      revived.field.terrain.handleTerrainTurnEnd(revived, enqueueNoop);
    }
  }
  if (Number.isFinite(data.field?.room?._trickRoom)) {
    revived.field.room.handleTrickRoom(revived, enqueueNoop);
    while (revived.field.room.trickRoom > data.field.room._trickRoom) {
      revived.field.room.handleTrickRoomTurnEnd(revived, enqueueNoop);
    }
  }
  reviveObject(revived, data);
  restoreDamageTrackers(revived, data);
  [...BATTLE_PARTY_KEYS.player, ...BATTLE_PARTY_KEYS.npc].forEach((key) => {
    const poke = revived[key];
    if (!poke) return;
    const rawExtra = Number(data[key]?.extraAugmentSlots ?? poke.extraAugmentSlots ?? 0);
    poke.extraAugmentSlots = Number.isFinite(rawExtra) && rawExtra > 0 ? rawExtra : 0;
    if (Array.isArray(poke.augments)) {
      poke.augments = poke.augments.map(mergeAugmentWithLatest);
      const justEasyAugment = poke.augments.find((augment) => augment?.id === "justEasy");
      if (justEasyAugment) {
        poke.justEasyCount = Math.max(Number(poke.justEasyCount || 0), Number(justEasyAugment.justEasyCount || 0));
        delete justEasyAugment.justEasyCount;
      } else {
        poke.justEasyCount = 0;
      }
    }
  });
  return revived;
};

const reviveItems = (items, routeState) =>
  items.map((item) => ({
    ...reviveObject(null, item),
    battle: reviveBattle(item.battle, routeState),
  }));

export const restoreBattleSave = (save) => {
  const routeState = {
    ...save.routeState,
    round: save.round || save.routeState.round,
  };
  return {
    routeState,
    battleLive: reviveBattle(save.battleLive, routeState),
    queue: reviveItems(save.queue, routeState),
    log: reviveItems(save.log, routeState),
    text: save.text || "",
    bottom: save.bottom || "skill",
    selectedNpcChoice: save.selectedNpcChoice || null,
    gameResult: save.gameResult || null,
  };
};
