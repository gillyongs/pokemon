// 특정 포켓몬 전용 증강
import { josa } from "josa";
import { hasPokemonName, hasCurrentAndOriginalAbil, createSkillChangeAugment, isPhysicalPokemon } from "../util/augmentUtils";

export const POKEMON_SKILL_AUGMENTS = [
  createSkillChangeAugment({
    id: "nameIsSalamence",
    name: "보 만 다 지 진 !!",
    skillName: "지진",
    desc: "지닌 기술 중 하나를 지진과 교체합니다.\n추가로 지진의 위력이 2배 증가합니다.",
    extraEffectDesc: "지진의 위력이 2배 증가합니다.",
    cost: 0,
    shiftUp: true,
    imageOptions: { shiftUp: true, offsetY: -5.5, scale: 1.15 },
    weight: 300,
    isEligible: (pokemon) => hasPokemonName(pokemon, "보만다") && !pokemon.hasSkill("지진"),
  }),
  createSkillChangeAugment({
    id: "danceOfGarchomp",
    name: "춤춰라 한카리아스",
    skillName: "용의춤",
    desc: "지닌 기술 중 하나를 용의춤으로 변경합니다.",
    cost: 0,
    weight: 300,
    isEligible: (pokemon) => hasPokemonName(pokemon, "한카리아스") && isPhysicalPokemon(pokemon) && !pokemon.hasSkill("용의춤"),
  }),
  createSkillChangeAugment({
    id: "giveMeKnockOff",
    name: "뭐야 내 탁떨 돌려줘요",
    skillName: "탁쳐서떨구기",
    desc: "기술 중 하나를 탁쳐서떨구기와 교체합니다.\n추가로 탁쳐서떨구기의 위력이 2배 증가합니다.",
    extraEffectDesc: "탁쳐서떨구기의 위력이 2배 증가합니다.",
    cost: 0,
    weight: 300,
    isEligible: (pokemon) => hasPokemonName(pokemon, "대도각참") && !pokemon.hasSkill("탁쳐서떨구기"),
  }),
];

export const POKEMON_ABIL_AUGMENTS = [
  {
    id: "harmfulBird",
    name: "저 새는 해로운 새다",
    desc: "특성 질풍날개의 HP 조건이 삭제됩니다.",
    cost: 3,
    shiftUp: true,
    imageOptions: { shiftUp: true, offsetY: -3.5, offsetX: 2.5, scale: 1.15 },
    isEligible: (pokemon) => hasPokemonName(pokemon, "파이어로") && pokemon?.abil?.name === "질풍날개",
  },
  {
    id: "devilOfGen7",
    name: "7세대의 악마",
    screenText: "[증강] 특성 탈이 HP를 소모하지 않게 되었다!",
    desc: "특성 탈이 HP를 소모하지 않습니다.\n추가로 지닌 물건을 기합의 띠와 교체합니다.",
    shortDesc: "특성 탈이 HP를 소모하지 않습니다.",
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
    shiftUp: true,
    weight: 300,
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
    shiftUp: true,
    weight: 300,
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
    weight: 300,
    cost: 0,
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
    weight: 300,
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
    weight: 1000,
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
    weight: 500,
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
    isEligible: (pokemon) => {
      return Boolean(pokemon.name.includes("라티오스") || pokemon.name.includes("라티아스"));
    },
    onApply: function (pokemon, battle, options) {
      pokemon.item = "마음의물방울";
    },
  },
  {
    id: "lostTechnologySpecial",
    name: "과거의 영광 (특수)",
    desc: "특수공격과 특수방어 중 더 높은 쪽의 능력치를 사용합니다.",
    screenText: function () {
      return `[증강] 특수공격과 특수방어가 과거의 위상을 되찾았다!`;
    },
    cost: 0,
    isRandom: false,
    unlockCondition: "켄타로스, 뮤츠 전용 증강",
    isEligible: (pokemon) => hasPokemonName(pokemon, "켄타로스") || hasPokemonName(pokemon, "뮤츠"),
    // damageCalculate.js에 구현
  },
  {
    id: "lostTechnologyCritical",
    name: "과거의 영광 (급소)",
    desc: "과거의 급소 확률 공식을 사용합니다.\n급소 확률이 스피드 종족값에 비례합니다.",
    screenText: function (target) {
      const names = target ? target.names("는") : "포켓몬은";
      return `[증강] ${names} 과거의 급소 확률 공식을 되찾았다!`;
    },
    cost: 0,
    isRandom: false,
    unlockCondition: "켄타로스, 뮤츠 전용 증강",
    isEligible: (pokemon) => hasPokemonName(pokemon, "켄타로스") || hasPokemonName(pokemon, "뮤츠"),
    // criticalCalculate.js에 구현
  },
  {
    id: "lostTechnologyMewtwoPsychic",
    name: "과거의 영광 (에스퍼)",
    desc: "고스트타입 공격을 무효로 받습니다.\n추가로 강철, 악타입과 모든 상성 계산이 1배로 적용됩니다.",
    screenText: function () {
      return `[증강] 에스퍼타입이 과거의 위상을 되찾았다!`;
    },
    cost: 0,
    isRandom: false,
    unlockCondition: "뮤츠 전용 증강",
    isEligible: (pokemon) => hasPokemonName(pokemon, "뮤츠"),
    // typeEffectCalculate.js에 구현
  },
  {
    id: "eviolite",
    name: "진화의 휘석",
    desc: "지닌 물건을 진화의 휘석과 교체합니다.\n해당 포켓몬이 진화의 휘석 효과를 받습니다.",
    cost: 0,
    isRandom: false,
    weight: "-",
    isEligible: () => false,
    onApply: function (pokemon) {
      if (pokemon) {
        pokemon.item = "진화의휘석";
      }
    },
  },
  {
    id: "strongestMagikarp",
    name: "최강의 잉어킹",
    desc: "체력을 제외한 모든 능력치가 999로 고정됩니다.",
    cost: 0,
    isRandom: false,
    weight: "-",
    isEligible: (pokemon) => hasPokemonName(pokemon, "잉어킹"),
    // getStat.js, pokemonSample.js에 구현
  },
  {
    id: "fastStarter",
    name: "패스트스타트",
    desc: "현재 포켓몬의 특성을 패스트스타트로 변경합니다.\n(전투에 나오고 5턴 뒤 공격과 스피드가 2배가 됩니다.)",
    cost: 0,
    isRandom: false,
    weight: "-",
    shiftUp: true,
    imageOptions: { shiftUp: true, offsetY: -5, scale: 1.15 },
    isEligible: (pokemon) => hasPokemonName(pokemon, "레지기가스") && (pokemon?.abil?.name || pokemon?.abil) === "슬로스타트",
    onApply: (pokemon) => {
      pokemon.changeAbil("패스트스타트");
    },
  },
  {
    id: "abilityInversion",
    name: "특성의 역전",
    desc: function (pokemon) {
      const baseAbil = this?.baseAbilName || pokemon?.abil?.name || pokemon?.abil;
      const megaAbil = this?.megaAbilName || pokemon?.megaData?.abil;
      if (baseAbil && megaAbil) {
        const gw = josa(`${baseAbil}#{과}`).slice(baseAbil.length);
        const eul = josa(`${megaAbil}#{을}`).slice(megaAbil.length);
        return `기본 특성(${baseAbil})${gw} 메가진화 특성(${megaAbil})${eul} 교환합니다.`;
      }
      return "기본 특성과 메가진화 특성을 교환합니다.";
    },
    screenText: function (target) {
      return `[증강] ${target?.name}의 기본 특성과 메가진화 특성이 뒤바뀌었다!`;
    },
    cost: 0,
    weight: 10000,
    // 선파워 리자몽Y와 예리함 엘레이드
    isEligible: (pokemon) => {
      const isCharizardY = (hasPokemonName(pokemon, "리자몽") || pokemon?.sampleName?.includes("리자몽")) && pokemon?.item === "리자몽나이트Y";
      const isGallade = (hasPokemonName(pokemon, "엘레이드") || pokemon?.sampleName?.includes("엘레이드")) && pokemon?.item === "엘레이드나이트";
      return isCharizardY || isGallade;
    },
    onApply: function (pokemon) {
      if (!pokemon || !pokemon.megaData) return;
      const baseAbilName = pokemon.abil.name;
      const megaAbilName = pokemon.megaData.abil;
      this.baseAbilName = baseAbilName;
      this.megaAbilName = megaAbilName;
      pokemon.changeAbil(megaAbilName);
      pokemon.megaAbil = baseAbilName;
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
    weight: 300,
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
