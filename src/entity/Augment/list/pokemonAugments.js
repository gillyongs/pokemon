// 특정 포켓몬 전용 증강
import { josa } from "josa";
import { hasPokemonName, hasCurrentAndOriginalAbil, createSkillChangeAugment } from "../util/augmentUtils";

export const POKEMON_SKILL_AUGMENTS = [
  createSkillChangeAugment({
    id: "nameIsSalamence",
    name: "보 만 다 지 진 !!",
    skillName: "지진",
    desc: '지닌 기술 중 하나를 "지진"으로 변경합니다.',
    cost: 0,
    weight: 300,
    shiftUp: true,
    imageOptions: { shiftUp: true, offsetY: -5.5, scale: 1.15 },
    isEligible: (pokemon) => hasPokemonName(pokemon, "보만다") && !pokemon.hasSkill("지진"),
  }),
  createSkillChangeAugment({
    id: "danceOfGarchomp",
    name: "춤춰라 한카리아스",
    skillName: "용의춤",
    desc: '지닌 기술 중 하나를 "용의춤"으로 변경합니다.',
    cost: 0,
    weight: 300,
    isEligible: (pokemon) => hasPokemonName(pokemon, "한카리아스") && !pokemon.hasSkill("용의춤"),
  }),
  createSkillChangeAugment({
    id: "giveMeKnockOff",
    name: "뭐야 내 탁떨 돌려줘요",
    skillName: "탁쳐서떨구기",
    desc: "기술 중 하나를 탁쳐서떨구기와 교체합니다.",
    cost: 0,
    weight: 300,
    isEligible: (pokemon) => (hasPokemonName(pokemon, "절각참") || hasPokemonName(pokemon, "대도각참")) && !pokemon.hasSkill("탁쳐서떨구기"),
  }),
  {
    id: "manilaClam",
    name: "바지락조개",
    desc: "해수스파우팅의 위력이 100 이하로 떨어지지 않습니다.",
    cost: 1,
    weight: 200,
    shiftUp: true,
    imageOptions: { shiftUp: true, offsetY: -10, scale: 1.1 },
    isEligible: (pokemon) => pokemon.hasSkill("해수스파우팅"),
    onApply: function (pokemon) {
      const slot = pokemon.findSkillSlot("해수스파우팅");
      if (slot) {
        pokemon.skill[slot] = { ...pokemon.skill[slot], displayName: "바지락조개" };
      }
    },
    // damageCalculate.js에 구현
  },
];

export const POKEMON_ABIL_AUGMENTS = [
  {
    id: "harmfulBird",
    name: "저 새는 해로운 새다",
    desc: "특성 질풍날개의 HP 조건이 삭제됩니다.",
    cost: 3,
    weight: 500,
    shiftUp: true,
    imageOptions: { shiftUp: true, offsetY: -3.5, offsetX: 2.5, scale: 1.15 },
    isEligible: (pokemon) => hasPokemonName(pokemon, "파이어로") && pokemon?.abil?.name === "질풍날개",
  },
  {
    id: "devilOfGen7",
    name: "7세대의 악마",
    screenText: "[증강] 특성 탈이 체력을 소모하지 않게 되었다!",
    desc: "특성 탈이 체력을 소모하지 않습니다.\n추가로 지닌 물건을 기합의 띠와 교체합니다.",
    shortDesc: "특성 탈이 체력을 소모하지 않습니다.",
    selDesc: function (pokemon) {
      const isHolding = pokemon?.item === "기합의띠";
      return isHolding ? this.shortDesc : this.desc;
    },
    logModalText: function (target, prevPokeName, options) {
      const isHolding = target.originalItem === "기합의띠";
      return isHolding ? this.shortDesc : this.desc;
    },
    statusModalText: function (pokemon) {
      const isHolding = pokemon.originalItem === "기합의띠";
      return isHolding ? this.shortDesc : this.desc;
    },
    cost: 1,
    weight: 300,
    shiftUp: true,
    imageOptions: { shiftUp: true, offsetY: -6, offsetX: 2, scale: 1.15 },
    isEligible: (pokemon) => hasPokemonName(pokemon, "따라큐"),
    onApply: function (pokemon, battle, options) {
      pokemon.item = "기합의띠";
    },
  },
  {
    id: "libero",
    name: "리베로",
    desc: "특성 리베로가 매 공격마다 발동됩니다.",
    cost: 0,
    weight: 200,
    shiftUp: true,
    imageOptions: { shiftUp: true, offsetY: -3.5, scale: 1.15 },
    isEligible: (pokemon) => hasCurrentAndOriginalAbil(pokemon, "리베로") && !pokemon?.hasAugment?.("libero"),
    onApply: (pokemon) => {
      if (pokemon?.abil?.name === "리베로") {
        pokemon.abil.used = false;
        pokemon.abil.text = "자신이 사용한 기술과 같은 타입으로 변화한다.";
      }
      if (pokemon?.originalAbil?.name === "리베로") {
        pokemon.originalAbil.used = false;
        pokemon.originalAbil.text = "자신이 사용한 기술과 같은 타입으로 변화한다.";
      }
    },
  },
  {
    id: "protean",
    name: "변환자재",
    desc: "특성 변환자재가 매 공격마다 발동됩니다.",
    cost: 0,
    weight: 200,
    shiftUp: true,
    imageOptions: { shiftUp: true, offsetY: -3.5, scale: 1.15 },
    isEligible: (pokemon) => hasCurrentAndOriginalAbil(pokemon, "변환자재") && !pokemon?.hasAugment?.("protean"),
    onApply: (pokemon) => {
      if (pokemon?.abil?.name === "변환자재") {
        pokemon.abil.used = false;
        pokemon.abil.text = "자신이 사용한 기술과 같은 타입으로 변화한다.";
      }
      if (pokemon?.originalAbil?.name === "변환자재") {
        pokemon.originalAbil.used = false;
        pokemon.originalAbil.text = "자신이 사용한 기술과 같은 타입으로 변화한다.";
      }
    },
  },
  {
    id: "intrepidSword",
    name: "불요의 검",
    desc: "해당 포켓몬이 필드에 등장할 때마다 불요의 검 특성이 발동됩니다.",
    cost: 0,
    weight: 200,
    shiftUp: true,
    imageOptions: { shiftUp: true, offsetY: -3.5, scale: 1.15 },
    isEligible: (pokemon) => hasCurrentAndOriginalAbil(pokemon, "불요의검") && !pokemon?.hasAugment?.("intrepidSword"),
    onApply: (pokemon) => {
      if (pokemon?.abil) {
        pokemon.abil.usedOnce = false;
        if (pokemon.abil.name === "불요의검") pokemon.abil.text = "등장했을 때 공격이 1랭크 올라간다.";
      }
      if (pokemon?.originalAbil) {
        pokemon.originalAbil.usedOnce = false;
        if (pokemon.originalAbil.name === "불요의검") pokemon.originalAbil.text = "등장했을 때 공격이 1랭크 올라간다.";
      }
    },
  },
  {
    id: "megaIntrepidSword",
    name: "불요의 검",
    desc: "메가진화 특성이 불요의검으로 변경됩니다.\n(배틀 중 단 한 번, 등장했을 때 공격이 1랭크 올라갑니다.)",
    cost: 0,
    weight: 500,
    isEligible: (pokemon) => !pokemon?.isMega && pokemon?.uniqueKey === "0998" && pokemon?.item === "드닐레이브나이트" && Boolean(pokemon?.megaData),
    onApply: (pokemon) => {
      if (pokemon?.megaData) {
        pokemon.megaData.abil = "불요의검";
      }
    },
  },
  {
    id: "dauntlessShield",
    name: "불굴의 방패",
    desc: "해당 포켓몬이 필드에 등장할 때마다 불굴의 방패 특성이 발동됩니다.",
    cost: 0,
    weight: 200,
    shiftUp: true,
    imageOptions: { shiftUp: true, offsetY: -3.5, scale: 1.15 },
    isEligible: (pokemon) => hasCurrentAndOriginalAbil(pokemon, "불굴의방패") && !pokemon?.hasAugment?.("dauntlessShield"),
    onApply: (pokemon) => {
      if (pokemon?.abil) {
        pokemon.abil.usedOnce = false;
        if (pokemon.abil.name === "불굴의방패") pokemon.abil.text = "등장했을 때 방어가 1랭크 올라간다.";
      }
      if (pokemon?.originalAbil) {
        pokemon.originalAbil.usedOnce = false;
        if (pokemon.originalAbil.name === "불굴의방패") pokemon.originalAbil.text = "등장했을 때 방어가 1랭크 올라간다.";
      }
    },
  },
];

export const POKEMON_AUGMENTS = [
  {
    id: "woooRiceRiceRice",
    name: "우우우 쌀쌀쌀!",
    desc: "왜인지는 모르겠지만 라운드 승리시 얻는 소지금이 100% 증가합니다.",
    cost: 0,
    weight: 300,
    isEligible: (pokemon) => hasPokemonName(pokemon, "버섯모") || hasPokemonName(pokemon, "사나운버섯") || hasPokemonName(pokemon, "뽀록나"),
    onApply: function (pokemon) {
      if (!pokemon || pokemon.megaed) return;
      if (pokemon.uniqueKey === "0286" || pokemon.dexNo === "0286") {
        pokemon.img_id = "0286-a";
      } else if (pokemon.uniqueKey === "0591" || pokemon.dexNo === "0591") {
        pokemon.img_id = "0591-a";
      } else if (pokemon.uniqueKey === "0986" || pokemon.dexNo === "0986") {
        pokemon.img_id = "0986-a";
      }
    },
  },
  {
    id: "soulDew",
    name: "마음의물방울",
    desc: "지닌 물건을 마음의물방울로 교체합니다.\n라티아스나 라티오스가 지니게 하면 특공과 특방이 1.5배 상승합니다.",
    shortDesc: "라티아스나 라티오스가 지니게 하면 특공과 특방이 1.5배 상승합니다.",
    selDesc: function (pokemon) {
      const isHolding = pokemon?.item === "마음의물방울";
      const header = isHolding ? "마음의물방울이 옛날의 영광을 되찾습니다." : "지닌 물건을 마음의물방울로 교체합니다.";
      return `${header}\n${this.shortDesc}`;
    },
    logModalText: function (target, prevPokeName, options) {
      const isHolding = target.originalItem === "마음의물방울";
      return isHolding ? this.shortDesc : this.desc;
    },
    statusModalText: function (pokemon) {
      const isHolding = pokemon.originalItem === "마음의물방울";
      return isHolding ? this.shortDesc : this.desc;
    },
    cost: 0,
    weight: 200,
    isEligible: (pokemon) => {
      return Boolean(pokemon.name.includes("라티오스") || pokemon.name.includes("라티아스"));
    },
    onApply: function (pokemon, battle, options) {
      pokemon.item = "마음의물방울";
    },
  },
  {
    id: "eternamax",
    name: "무한 다이맥스",
    desc: "무한 다이맥스 상태가 됩니다.",
    screenText: function (target) {
      return josa(`[증강] ${target?.name || "무한다이노"}#{이} 무한다이맥스 상태가 되었다!`);
    },
    logModalText: function (target) {
      return josa(`${target?.name || "무한다이노"}#{이} 무한다이맥스 상태가 되었다!`);
    },
    cost: 5,
    weight: 500,
    shiftUp: false,
    imageOptions: { shiftUp: false, offsetY: 2.5, scale: 1.02 },
    isEligible: (pokemon) => hasPokemonName(pokemon, "무한다이노"),
    onApply: function (pokemon) {
      applyEternamax(pokemon);
    },
  },
];

// --- 내부 헬퍼 함수 ---

// 무한다이노를 무한 다이맥스 상태로 변환하는 함수
function applyEternamax(pokemon) {
  if (!pokemon) return;

  const baseStats = {
    hp: 255,
    atk: 115,
    def: 250,
    catk: 125,
    cdef: 250,
    speed: 130,
  };

  const o = pokemon.o || pokemon;
  const evs = o.evs || { hp: 4, atk: 0, def: 0, catk: 252, cdef: 0, speed: 252 };
  const nature = o.nature || { up: "speed", down: "atk" };

  const evHp = evs.hp ?? 0;
  const ivHp = 31;
  const newMaxHp = Math.floor((baseStats.hp * 2 + Math.floor(evHp / 4) + ivHp) / 2) + 60;

  const oldMaxHp = pokemon.maxHp || o.hp || pokemon.hp || newMaxHp;
  const oldHp = typeof pokemon.hp === "number" ? pokemon.hp : oldMaxHp;
  o.hp = newMaxHp;
  const effectiveNewMaxHp = pokemon.maxHp || newMaxHp;
  const hpRatio = oldMaxHp > 0 ? Math.max(0, Math.min(1, oldHp / oldMaxHp)) : 1;
  pokemon.hp = Math.min(effectiveNewMaxHp, Math.max(oldHp > 0 ? 1 : 0, Math.round(effectiveNewMaxHp * hpRatio)));

  const newStats = {};
  ["atk", "def", "catk", "cdef", "speed"].forEach((statKey) => {
    const baseVal = baseStats[statKey];
    const evVal = evs[statKey] ?? 0;
    const ivVal = 31;
    let val = Math.floor((baseVal * 2 + Math.floor(evVal / 4) + ivVal) / 2) + 5;
    if (nature?.up === statKey) val = Math.floor(val * 1.1);
    if (nature?.down === statKey) val = Math.floor(val * 0.9);
    newStats[statKey] = val;
  });

  o.stat = { ...o.stat, ...newStats };
  o.uniqueKey = "0890-m";
  o.dexNo = "0890";
  o.baseStats = baseStats;
  pokemon.isEternamax = true;
}
