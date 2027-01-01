import { isPhysicalPokemon, isSpecialPokemon, isTankPokemon } from "../util/augmentUtils";
import { HEAL_AUGMENT_IDS, SHIELD_AUGMENT_IDS, getEligibleAugmentsFromPool, POKEMON_UNITE_AUGMENT_IDS } from "../util/augmentRules";

export const UNITE_AUGMENTS = [
  {
    id: "chargeCharm",
    name: "충전참",
    desc: "해당 포켓몬이 교체로 들어가거나 기술을 사용할 때마다 에너지를 100 충전합니다.\n상대를 공격 시 모든 에너지를 소모하고 해당 수치만큼 공격 기술의 위력이 증가합니다.\n연속기의 경우 절반만 증가합니다.",
    statusModalText: function (pokemon) {
      const charmAug = Array.isArray(pokemon?.augments) ? pokemon.augments.find((a) => a && a.id === "chargeCharm") : null;
      const energy = Number(charmAug?.chargeEnergy || 0);
      return `${this.desc}\n(현재 에너지 충전량: ${energy})`;
    },
    cost: 2,
    isEligible: (pokemon) => Boolean(pokemon?.hasAttackSkill?.()) && !pokemon?.hasAugment?.("chargeCharm"),
  },
  {
    id: "resonantGuard",
    name: "공격가드",
    statusName: function (pokemon) {
      const aug = Array.isArray(pokemon?.augments) ? pokemon.augments.find((a) => a && a.id === "resonantGuard") : null;
      const used = Boolean(aug?.resonantGuardUsed ?? pokemon?.agument?.resonantGuardUsed);
      return used ? `${this.name} (발동됨)` : this.name;
    },
    desc: "해당 포켓몬이 맨 처음 상대에게 데미지를 입힌 턴에, 해당 수치 만큼 아군 전원에게 보호막을 부여합니다.",
    cost: 2,
    isEligible: (pokemon) => Boolean(pokemon?.hasAttackSkill?.()) && !pokemon?.hasAugment?.("resonantGuard"),
    // SkillEffect.js, damage.js, augmentRules.js에 구현
  },
  {
    id: "driveLens",
    name: "드라이브렌즈",
    desc: "상대 팀의 포켓몬을 KO 시키면 중첩을 2개 얻습니다. 어시스트하면 중첩을 1개 얻습니다.\n누적된 중첩 당 특수공격이 15% 증가합니다.",
    statusModalText: function (pokemon) {
      const stack = Number(pokemon?.driveLensStack ?? this?.driveLensStack ?? 0);
      return `${this.desc}\n(현재 특수공격 +${stack * 15}%)`;
    },
    getDesc: (pokemon) => {
      const aug = pokemon?.augments?.find((a) => a.id === "driveLens");
      const stack = Number(pokemon?.driveLensStack ?? aug?.driveLensStack ?? 0);
      return `상대 팀의 포켓몬을 KO 시키면 중첩을 2개 얻습니다. 어시스트하면 중첩을 1개 얻습니다.\n누적된 중첩당 특수공격이 15% 증가합니다.\n(현재 특수공격 +${stack * 15}%)`;
    },
    cost: 2,
    noFirst: true,
    weight: (pokemon) => (isTankPokemon(pokemon) ? 30 : 100),
    unlockCondition: "특수형 포켓몬에게만 등장",
    isEligible: (pokemon) => isSpecialPokemon(pokemon) && !pokemon?.hasAugment?.("driveLens"),
    onApply: function (pokemon, battle, options) {
      const stack = Number(options?.driveLensStack ?? pokemon?.driveLensStack ?? this.driveLensStack ?? 0);
      if (pokemon) pokemon.driveLensStack = stack;
      this.driveLensStack = stack;
    },
  },
  {
    id: "accelList",
    name: "액샐리스트",
    desc: "상대 팀의 포켓몬을 KO 시키면 중첩을 2개 얻습니다. 어시스트하면 중첩을 1개 얻습니다.\n누적된 중첩 당 공격이 15% 증가합니다.",
    statusModalText: function (pokemon) {
      const stack = Number(pokemon?.accelListStack ?? this?.accelListStack ?? 0);
      return `${this.desc}\n(현재 공격 +${stack * 15}%)`;
    },
    getDesc: (pokemon) => {
      const aug = pokemon?.augments?.find((a) => a.id === "accelList");
      const stack = Number(pokemon?.accelListStack ?? aug?.accelListStack ?? 0);
      return `상대 팀의 포켓몬을 KO 시키면 중첩을 2개 얻습니다. 어시스트하면 중첩을 1개 얻습니다.\n중첩당 공격이 15% 증가합니다.\n(현재 공격 +${stack * 15}%)`;
    },
    cost: 2,
    noFirst: true,
    weight: (pokemon) => (isTankPokemon(pokemon) ? 30 : 100),
    unlockCondition: "물리형 포켓몬에게만 등장",
    isEligible: (pokemon) => isPhysicalPokemon(pokemon) && !pokemon?.hasAugment?.("accelList"),
    onApply: function (pokemon, battle, options) {
      const stack = Number(options?.accelListStack ?? pokemon?.accelListStack ?? this.accelListStack ?? 0);
      if (pokemon) pokemon.accelListStack = stack;
      this.accelListStack = stack;
    },
  },
  {
    id: "aeosCookie",
    name: "에오스비스킷",
    desc: "적을 쓰러뜨릴 때마다 최대 HP가 영구적으로 100 증가합니다. 최대 6번 증가합니다.",
    statusModalText: function (pokemon) {
      const stack = Math.min(6, Number(pokemon?.aeosCookieStack ?? this?.aeosCookieStack ?? 0));
      return `${this.desc}\n(현재 HP 증가량: ${stack * 100})`;
    },
    cost: 2,
    noFirst: true,
    isEligible: (pokemon) => !pokemon?.hasAugment?.("aeosCookie"),
    onApply: function (pokemon, battle, options) {
      const stack = Math.min(6, Number(options?.aeosCookieStack ?? pokemon?.aeosCookieStack ?? this.aeosCookieStack ?? 0));
      if (pokemon) {
        pokemon.aeosCookieStack = stack;
        if (options?.isCarryover && typeof pokemon.hp === "number" && pokemon.hp > 0) {
          pokemon.hp = pokemon.maxHp;
        }
      }
      this.aeosCookieStack = stack;
    },
  },
  {
    id: "attackWeight",
    name: "맹공덤벨",
    desc: "적을 쓰러뜨릴 때마다 공격이 영구적으로 50 증가합니다.",
    statusModalText: function (pokemon) {
      const stack = Number(pokemon?.attackWeightStack ?? this?.attackWeightStack ?? 0);
      return `${this.desc}\n(현재 공격 +${stack * 50})`;
    },
    getDesc: (pokemon) => {
      const aug = pokemon?.augments?.find((a) => a.id === "attackWeight");
      const stack = Number(pokemon?.attackWeightStack ?? aug?.attackWeightStack ?? 0);
      return `적을 쓰러뜨릴 때마다 공격이 영구적으로 50 증가합니다.\n(현재 공격 +${stack * 50})`;
    },
    cost: 2,
    noFirst: true,
    weight: (pokemon) => (isTankPokemon(pokemon) ? 30 : 100),
    unlockCondition: "물리형 포켓몬에게만 등장",
    isEligible: (pokemon) => isPhysicalPokemon(pokemon) && !pokemon?.hasAugment?.("attackWeight"),
    onApply: function (pokemon, battle, options) {
      const stack = Number(options?.attackWeightStack ?? pokemon?.attackWeightStack ?? this.attackWeightStack ?? 0);
      if (pokemon) pokemon.attackWeightStack = stack;
      this.attackWeightStack = stack;
    },
  },
  {
    id: "spAtkSpecs",
    name: "진격안경",
    desc: "적을 쓰러뜨릴 때마다 특수공격이 영구적으로 50 증가합니다.",
    statusModalText: function (pokemon) {
      const stack = Number(pokemon?.spAtkSpecsStack ?? this?.spAtkSpecsStack ?? 0);
      return `${this.desc}\n(현재 특수공격 +${stack * 50})`;
    },
    getDesc: (pokemon) => {
      const aug = pokemon?.augments?.find((a) => a.id === "spAtkSpecs");
      const stack = Number(pokemon?.spAtkSpecsStack ?? aug?.spAtkSpecsStack ?? 0);
      return `적을 쓰러뜨릴 때마다 특수공격이 영구적으로 50 증가합니다.\n(현재 특수공격 +${stack * 50})`;
    },
    cost: 2,
    noFirst: true,
    weight: (pokemon) => (isTankPokemon(pokemon) ? 30 : 100),
    unlockCondition: "특수형 포켓몬에게만 등장",
    isEligible: (pokemon) => isSpecialPokemon(pokemon) && !pokemon?.hasAugment?.("spAtkSpecs"),
    onApply: function (pokemon, battle, options) {
      const stack = Number(options?.spAtkSpecsStack ?? pokemon?.spAtkSpecsStack ?? this.spAtkSpecsStack ?? 0);
      if (pokemon) pokemon.spAtkSpecsStack = stack;
      this.spAtkSpecsStack = stack;
    },
  },
  {
    id: "tenacityBelt",
    name: "악착벨트",
    noFirst: true,
    desc: "상대의 공격을 맞을 때마다 방어와 특수방어가 영구적으로 10 증가합니다.",
    statusModalText: function (pokemon) {
      const stack = Number(pokemon?.tenacityBeltStack ?? this?.tenacityBeltStack ?? 0);
      return `${this.desc}\n(현재 증가량: ${stack * 10})`;
    },
    getDesc: (pokemon) => {
      const aug = pokemon?.augments?.find((a) => a.id === "tenacityBelt");
      const stack = Number(pokemon?.tenacityBeltStack ?? aug?.tenacityBeltStack ?? 0);
      return `상대의 공격을 맞을 때마다 방어와 특수방어가 영구적으로 10 증가합니다. (중첩은 다음 라운드로 유지)\n(현재 중첩: ${stack} / 방어·특수방어 +${stack * 10})`;
    },
    cost: 2,
    weight: (pokemon) => (isTankPokemon(pokemon) ? 150 : 60),
    isEligible: (pokemon) => !pokemon?.hasAugment?.("tenacityBelt"),
    onApply: function (pokemon, battle, options) {
      const stack = Number(options?.tenacityBeltStack ?? pokemon?.tenacityBeltStack ?? this.tenacityBeltStack ?? 0);
      if (pokemon) pokemon.tenacityBeltStack = stack;
      this.tenacityBeltStack = stack;
    },
  },
  {
    id: "healingCrown",
    name: "치유왕관",
    desc: "HP + 100\n적에게 입힌 공격 데미지의 70%만큼 HP를 회복합니다.",
    cost: 2,
    isEligible: (pokemon) => !pokemon?.hasAugment?.("healingCrown"),
    onApply: function (pokemon, battle, options) {
      if (!pokemon || typeof pokemon.hp !== "number" || pokemon.hp <= 0) return;
      if (options?.isCarryover) {
        pokemon.hp = pokemon.maxHp;
      } else if (!pokemon._healingCrownHpApplied) {
        pokemon._healingCrownHpApplied = true;
        pokemon.hp = Math.min(pokemon.maxHp, pokemon.hp + 100);
      }
    },
  },
  {
    id: "slickSpoon",
    name: "틈새포착스푼",
    desc: "상대방의 특수방어를 70% 무시합니다.",
    cost: 2,
    weight: (pokemon) => (isTankPokemon(pokemon) ? 30 : 100),
    unlockCondition: "특수형 포켓몬에게만 등장",
    isEligible: (pokemon) => isSpecialPokemon(pokemon) && !pokemon?.hasAugment?.("slickSpoon"),
    // damageCalculate.js에 구현
  },
  {
    id: "rapidFireScarf",
    name: "연타스카프",
    desc: "기술 슬롯을 하나 강화합니다.\n해당 슬롯의 기술을 사용할 때마다 해당 슬롯 기술의 우선도가 0.1 증가합니다.",
    statusModalText: function (pokemon) {
      const slot = Number(pokemon?.rapidFireScarfSlot ?? this?.rapidFireScarfSlot ?? 0);
      const stack = Number(pokemon?.rapidFireScarfStack ?? this?.rapidFireScarfStack ?? 0);
      const bonus = Number((stack * 0.1).toFixed(1));
      return slot > 0 ? `${slot}번 기술 슬롯을 사용할 때마다 우선도가 0.1 증가합니다.\n(현재 우선도 +${bonus})` : this.desc;
    },
    getDesc: (pokemon) => {
      const aug = pokemon?.augments?.find((a) => a.id === "rapidFireScarf");
      const slot = Number(pokemon?.rapidFireScarfSlot ?? aug?.rapidFireScarfSlot ?? 0);
      const stack = Number(pokemon?.rapidFireScarfStack ?? aug?.rapidFireScarfStack ?? 0);
      const bonus = Number((stack * 0.1).toFixed(1));
      return slot > 0 ? `기술 슬롯을 하나 강화합니다.\n해당 슬롯의 기술을 사용할 때마다 해당 슬롯 기술의 우선도가 0.1 증가합니다.\n(${slot}번 슬롯 / 현재 우선도 +${bonus})` : "기술 슬롯을 하나 강화합니다.\n해당 슬롯의 기술을 사용할 때마다 해당 슬롯 기술의 우선도가 0.1 증가합니다.";
    },
    cost: 2,
    isEligible: (pokemon) => !pokemon?.hasAugment?.("rapidFireScarf"),
    onApply: function (pokemon, battle, options) {
      if (!pokemon?.skill) return;
      const validSlots = [1, 2, 3, 4].filter((slot) => pokemon.skill[slot]);
      if (validSlots.length === 0) return;

      const skillName = options?.rapidFireScarfSkillName || options?.chosenSkillName || options?.replacedSkillName;
      let targetSlot = Number(options?.rapidFireScarfSlot || options?.chosenSlot || options?.replaceSlot);
      if ((!targetSlot || !pokemon.skill[targetSlot]) && skillName) {
        targetSlot = validSlots.find((s) => pokemon.skill[s]?.name === skillName) || 0;
      }
      if (!targetSlot || !pokemon.skill[targetSlot]) {
        targetSlot = validSlots[Math.floor(Math.random() * validSlots.length)];
      }
      const targetSkill = pokemon.skill[targetSlot];
      if (!targetSkill) return;

      const stack = Number(options?.rapidFireScarfStack ?? pokemon?.rapidFireScarfStack ?? this.rapidFireScarfStack ?? 0);
      pokemon.rapidFireScarfSlot = targetSlot;
      pokemon.rapidFireScarfSkillName = targetSkill.name;
      pokemon.rapidFireScarfStack = stack;
      this.rapidFireScarfSlot = targetSlot;
      this.rapidFireScarfSkillName = targetSkill.name;
      this.rapidFireScarfStack = stack;
      if (options && typeof options === "object") {
        options.rapidFireScarfSlot = targetSlot;
        options.rapidFireScarfSkillName = targetSkill.name;
      }
    },
  },
  {
    id: "rescueHood",
    name: "레스큐후드",
    desc: "해당 포켓몬이 자신 및 아군에게 부여하는 보호막 및 회복 효과가 2배가 됩니다.",
    cost: 2,
    weight: (pokemon) => {
      const halfHealSkills = ["HP회복", "알낳기", "게으름피우기", "아침햇살", "달빛", "광합성", "날개쉬기", "희망사항"];
      const hasHalfHeal = pokemon?.getSkills?.().some((sk) => sk && halfHealSkills.includes(sk.name));
      const extraSupportIds = ["resonantGuard", "iAmYourShield", "ampItUp"];
      const healAugCount = HEAL_AUGMENT_IDS.filter((id) => pokemon?.hasAugment?.(id)).length;
      const shieldAugCount = SHIELD_AUGMENT_IDS.filter((id) => pokemon?.hasAugment?.(id)).length;
      const extraSupportCount = extraSupportIds.filter((id) => pokemon?.hasAugment?.(id)).length;
      return (hasHalfHeal ? 30 : 0) + (healAugCount + shieldAugCount) * 50 + extraSupportCount * 50;
    },
    isEligible: function (pokemon) {
      return !pokemon?.hasAugment?.("rescueHood") && !pokemon?.hasAugment?.("spiritVisage") && !pokemon?.hasAugment?.("forgetGettingHit") && this.weight(pokemon) > 0;
    },
  },
  {
    id: "pokemonUniteSafe",
    name: "포켓몬 유나이트는 안전합니다!",
    desc: "포켓몬 유나이트의 증강 중 하나를 선택하여 획득합니다.",
    cost: "-",
    selectFromPoolIds: POKEMON_UNITE_AUGMENT_IDS,
    isEligible: (pokemon, battle, team) => getEligibleAugmentsFromPool(POKEMON_UNITE_AUGMENT_IDS, pokemon, battle, team).length > 0,
  },
];
