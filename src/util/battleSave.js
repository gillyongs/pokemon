import { createBattle } from "../entity/Battle";
import { AUGMENT_LIST } from "../entity/Augment/AugmentData";

const SAVE_FORMAT = "pokemon-battle-save";
const SAVE_VERSION = 1;
const BATTLE_PARTY_KEYS = {
  player: ["player", "playerBench1", "playerBench2"],
  npc: ["npc", "npcBench1", "npcBench2"],
};
const DYNAMIC_NAMED_AUGMENT_IDS = new Set(["arcaneShadeSword", "swordEnhance", "smashDown"]);

export const createBattleSave = (state) =>
  JSON.stringify(
    {
      format: SAVE_FORMAT,
      version: SAVE_VERSION,
      savedAt: new Date().toISOString(),
      ...state,
    },
    null,
    2
  );

export const parseBattleSave = (text) => {
  const parsed = JSON.parse(text);
  if (
    parsed?.format !== SAVE_FORMAT ||
    typeof parsed?.version !== "number" ||
    parsed.version < 1 ||
    parsed.version > SAVE_VERSION ||
    !parsed?.battleLive?.player ||
    !parsed?.battleLive?.npc ||
    !Array.isArray(parsed.queue) ||
    !Array.isArray(parsed.log)
  ) {
    throw new Error("지원하지 않는 배틀 저장 파일입니다.");
  }
  if (!parsed.routeState || typeof parsed.routeState !== "object") {
    throw new Error("저장 파일에 라운드 정보가 없습니다.");
  }
  return parsed;
};

const mergeAugmentWithLatest = (savedAug) => {
  if (!savedAug) return savedAug;
  const augId = typeof savedAug === "string" ? savedAug : savedAug.id;
  if (!augId) return savedAug;
  const full = AUGMENT_LIST.find((a) => a.id === augId);
  if (!full) return savedAug;
  if (typeof savedAug === "string") return { ...full };

  return {
    ...full,
    ...savedAug,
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
    if (key !== "_events") {
      revived[key] = reviveObject(template?.[key], data[key]);
    }
  });
  return revived;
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
  [...BATTLE_PARTY_KEYS.player, ...BATTLE_PARTY_KEYS.npc].forEach((key) => {
    const poke = revived[key];
    if (!poke) return;
    const rawExtra = Number(data[key]?.extraAugmentSlots ?? poke.extraAugmentSlots ?? 0);
    poke.extraAugmentSlots = Number.isFinite(rawExtra) && rawExtra > 0 ? rawExtra : 0;
    if (Array.isArray(poke.augments)) {
      poke.augments = poke.augments.map(mergeAugmentWithLatest);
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
