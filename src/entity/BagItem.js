import { josa } from "josa";
import { getItemImageSrc } from "./Item";
import { ALL_POKEMON_TYPES } from "./TypeData";
import { skillTypeCalculate } from "../calc/skillTypeCalculate";
import { isAttackSkill } from "./Skill/Skill";
import { switchNpc } from "../service/switch";

export const GEM_ID_BY_TYPE = {
  노말: "normalGem",
  불꽃: "fireGem",
  물: "waterGem",
  풀: "grassGem",
  전기: "electricGem",
  얼음: "iceGem",
  격투: "fightingGem",
  독: "poisonGem",
  땅: "groundGem",
  비행: "flyingGem",
  에스퍼: "psychicGem",
  벌레: "bugGem",
  바위: "rockGem",
  고스트: "ghostGem",
  드래곤: "dragonGem",
  악: "darkGem",
  강철: "steelGem",
  페어리: "fairyGem",
};

export const GEM_BAG_ITEM_IDS = ALL_POKEMON_TYPES.map((type) => GEM_ID_BY_TYPE[type]).filter(Boolean);

const createGemBagItem = (type) => {
  const id = GEM_ID_BY_TYPE[type];
  const name = `${type}주얼`;
  return {
    id,
    name,
    gemType: type,
    price: 50,
    desc: `해당 아이템을 사용한 턴 ${type}타입 기술의 위력이 50% 증가한다.`,
    image: getItemImageSrc(name),
    instant: true,
    needsTarget: false,
    canUse: (battle) => {
      const p = battle?.player;
      if (!p || p.faint || p.hp <= 0) return false;
      if (p.useItem?.gem) return false;
      return [1, 2, 3, 4].some((slot) => {
        const skill = p.skill?.[slot];
        return skill && isAttackSkill(skill) && skillTypeCalculate(battle, skill, p) === type;
      });
    },
    apply: (battle) => {
      if (!battle?.player || battle.player.faint || battle.player.hp <= 0) return false;
      if (!battle.player.useItem) battle.player.useItem = { gem: null };
      battle.player.useItem.gem = type;
      return true;
    },
  };
};

const GEM_BAG_ITEMS = ALL_POKEMON_TYPES.reduce((acc, type) => {
  const item = createGemBagItem(type);
  acc[item.id] = item;
  return acc;
}, {});

const createPotionBagItem = ({ id, name, price, healAmount = 0, fullHp = false, image, shopBuyable = true }) => {
  const isTargetEligible = (pokemon) => Boolean(pokemon && !pokemon.faint && pokemon.hp > 0 && pokemon.hp < pokemon.maxHp);
  return {
    id,
    name,
    price,
    ...(shopBuyable === false ? { shopBuyable: false } : {}),
    desc: fullHp ? "포켓몬 1마리의 HP를 모두 회복한다." : `포켓몬 1마리의 HP를 ${healAmount} 회복한다.`,
    image,
    instant: true,
    needsTarget: true,
    isTargetEligible,
    canUse: (battle) => {
      if (!battle?.player || battle.player.faint || battle.player.hp <= 0) return false;
      const party = [battle.player, battle.playerBench1, battle.playerBench2].filter(Boolean);
      return party.some((p) => isTargetEligible(p));
    },
    apply: (battle, targetPoke, enqueue) => {
      if (!isTargetEligible(targetPoke)) return false;
      targetPoke.hp = fullHp ? targetPoke.maxHp : Math.min(targetPoke.maxHp, Math.floor(targetPoke.hp + healAmount));
      if (enqueue) {
        enqueue(battle, fullHp ? josa(`${targetPoke.names("는")} 체력을 모두 회복했다!`) : josa(`${targetPoke.names("는")} 체력을 ${healAmount} 회복했다!`), `heal_${id}`);
      }
      return true;
    },
  };
};

const createAilmentHealBagItem = ({ id, name, ailmentKeys, statusLabel, image }) => {
  const isTargetEligible = (pokemon) => Boolean(pokemon && !pokemon.faint && pokemon.hp > 0 && pokemon.ailment && ailmentKeys.some((k) => !(k === "burn" && pokemon.hasAugment?.("iWillBecomeFirePunch")) && pokemon.ailment[k] !== null && pokemon.ailment[k] !== undefined));
  return {
    id,
    name,
    price: 100,
    desc: `포켓몬 1마리의 ${statusLabel} 상태를 회복한다.`,
    image,
    instant: true,
    needsTarget: true,
    isTargetEligible,
    canUse: (battle) => {
      if (!battle?.player || battle.player.faint || battle.player.hp <= 0) return false;
      const party = [battle.player, battle.playerBench1, battle.playerBench2].filter(Boolean);
      return party.some((p) => isTargetEligible(p));
    },
    apply: (battle, targetPoke, enqueue) => {
      if (!isTargetEligible(targetPoke)) return false;
      ailmentKeys.forEach((k) => {
        if (k === "burn" && targetPoke.hasAugment?.("iWillBecomeFirePunch")) return;
        if (targetPoke.ailment && k in targetPoke.ailment) {
          targetPoke.ailment[k] = null;
        }
      });
      if (enqueue) {
        enqueue(battle, josa(`${targetPoke.names("는")} ${statusLabel} 상태에서 회복되었다!`), `heal_${id}`);
      }
      return true;
    },
  };
};

const createElixirBagItem = ({ id, name, statKey, statLabel, price = 300, bonus = 100, image }) => {
  const isTargetEligible = (pokemon) => Boolean(pokemon && !pokemon.faint && pokemon.hp > 0 && !(pokemon.elixirStats?.[statKey] > 0));
  return {
    id,
    name,
    price,
    desc: `이번 라운드 동안 포켓몬 1마리의 ${josa(`${statLabel}#{을}`)} ${bonus} 상승시킨다.`,
    image,
    instant: true,
    needsTarget: true,
    isTargetEligible,
    canUse: (battle) => {
      if (!battle?.player || battle.player.faint || battle.player.hp <= 0) return false;
      const party = [battle.player, battle.playerBench1, battle.playerBench2].filter(Boolean);
      return party.some((p) => isTargetEligible(p));
    },
    apply: (battle, targetPoke, enqueue) => {
      if (!isTargetEligible(targetPoke)) return false;
      if (!targetPoke.elixirStats || typeof targetPoke.elixirStats !== "object") {
        targetPoke.elixirStats = {};
      }
      targetPoke.elixirStats[statKey] = bonus;
      if (enqueue) {
        enqueue(battle, josa(`${targetPoke.names("는")} ${name}#{을} 마셔 ${statLabel}이 ${bonus} 상승했다!`), `elixir_${id}`);
      }
      return true;
    },
  };
};

export const BAG_ITEMS = {
  potion: createPotionBagItem({
    id: "potion",
    name: "상처약",
    price: 50,
    healAmount: 20,
    image: "/pokemon/img/item/bag/상처약.png",
    shopBuyable: false,
  }),
  superPotion: createPotionBagItem({
    id: "superPotion",
    name: "좋은상처약",
    price: 150,
    healAmount: 60,
    image: "/pokemon/img/item/bag/좋은상처약.png",
  }),
  hyperPotion: createPotionBagItem({
    id: "hyperPotion",
    name: "고급상처약",
    price: 300,
    healAmount: 120,
    image: "/pokemon/img/item/bag/고급상처약.png",
  }),
  maxPotion: createPotionBagItem({
    id: "maxPotion",
    name: "풀회복약",
    price: 500,
    fullHp: true,
    image: "/pokemon/img/item/bag/풀회복약.png",
  }),
  antidote: createAilmentHealBagItem({
    id: "antidote",
    name: "해독제",
    ailmentKeys: ["poison", "mpoison"],
    statusLabel: "독",
    image: "/pokemon/img/item/bag/해독제.png",
  }),
  paralyzeHeal: createAilmentHealBagItem({
    id: "paralyzeHeal",
    name: "마비치료제",
    ailmentKeys: ["mabi"],
    statusLabel: "마비",
    image: "/pokemon/img/item/bag/마비치료제.png",
  }),
  burnHeal: createAilmentHealBagItem({
    id: "burnHeal",
    name: "화상치료제",
    ailmentKeys: ["burn"],
    statusLabel: "화상",
    image: "/pokemon/img/item/bag/화상치료제.png",
  }),
  awakening: createAilmentHealBagItem({
    id: "awakening",
    name: "잠깨는약",
    ailmentKeys: ["sleep"],
    statusLabel: "잠듦",
    image: "/pokemon/img/item/bag/잠깨는약.png",
  }),
  iceHeal: createAilmentHealBagItem({
    id: "iceHeal",
    name: "얼음치료제",
    ailmentKeys: ["freeze", "freezeBug"],
    statusLabel: "얼음",
    image: "/pokemon/img/item/bag/얼음치료제.png",
  }),
  fullHeal: {
    id: "fullHeal",
    name: "만병통치제",
    price: 300,
    desc: "포켓몬 1마리의 상태이상과 혼란을 모두 회복한다.",
    image: "/pokemon/img/item/bag/만병통치제.png",
    instant: true,
    needsTarget: true,
    isTargetEligible: (pokemon) => {
      if (!pokemon || pokemon.faint || pokemon.hp <= 0) return false;
      const hasAilment = Boolean(pokemon.ailment && Object.entries(pokemon.ailment).some(([k, v]) => v !== null && !(k === "burn" && pokemon.hasAugment?.("iWillBecomeFirePunch"))));
      const hasConfuse = Boolean(pokemon.tempStatus?.confuse);
      return hasAilment || hasConfuse;
    },
    canUse: (battle) => {
      if (!battle?.player || battle.player.faint || battle.player.hp <= 0) return false;
      const party = [battle.player, battle.playerBench1, battle.playerBench2].filter(Boolean);
      return party.some((p) => BAG_ITEMS.fullHeal.isTargetEligible(p));
    },
    apply: (battle, targetPoke, enqueue) => {
      if (!BAG_ITEMS.fullHeal.isTargetEligible(targetPoke)) return false;
      targetPoke.resetAilment?.();
      if (targetPoke.tempStatus && !targetPoke.hasAugment?.("soConfused")) {
        targetPoke.tempStatus.confuse = null;
      }
      if (enqueue) {
        enqueue(battle, josa(`${targetPoke.names("는")} 상태이상을 모두 회복했다!`), "heal_fullHeal");
      }
      return true;
    },
  },
  revivePiece: {
    id: "revivePiece",
    name: "기력의 조각",
    price: 1000,
    desc: "기절해 버린 포켓몬 1마리의 HP를 절반까지 회복한다.",
    image: "/pokemon/img/item/bag/기력의조각.png",
    instant: true,
    needsTarget: true,
    isTargetEligible: (pokemon) => Boolean(pokemon && (pokemon.faint || pokemon.hp <= 0)),
    canUse: (battle) => {
      if (!battle?.player || battle.player.faint || battle.player.hp <= 0) return false;
      const party = [battle.player, battle.playerBench1, battle.playerBench2].filter(Boolean);
      return party.some((p) => p.faint || p.hp <= 0);
    },
    apply: (battle, targetPoke, enqueue) => {
      if (!targetPoke || (!targetPoke.faint && targetPoke.hp > 0)) return false;
      targetPoke.handleResurrection?.(battle, 0.5, enqueue, {
        text: josa(`${targetPoke.names("는")} 기력을 되찾고 다시 싸울 수 있게 되었다!`),
      });
      return true;
    },
  },
  maxRevive: {
    id: "maxRevive",
    name: "기력의 덩어리",
    price: 1500,
    desc: "기절해 버린 포켓몬 1마리의 HP를 모두 회복한다.",
    image: "/pokemon/img/item/bag/기력의덩어리.png",
    instant: true,
    needsTarget: true,
    isTargetEligible: (pokemon) => Boolean(pokemon && (pokemon.faint || pokemon.hp <= 0)),
    canUse: (battle) => {
      if (!battle?.player || battle.player.faint || battle.player.hp <= 0) return false;
      const party = [battle.player, battle.playerBench1, battle.playerBench2].filter(Boolean);
      return party.some((p) => p.faint || p.hp <= 0);
    },
    apply: (battle, targetPoke, enqueue) => {
      if (!targetPoke || (!targetPoke.faint && targetPoke.hp > 0)) return false;
      targetPoke.handleResurrection?.(battle, 1.0, enqueue, {
        text: josa(`${targetPoke.names("는")} 기력을 되찾고 다시 싸울 수 있게 되었다!`),
      });
      return true;
    },
  },
  fullRestore: {
    id: "fullRestore",
    name: "회복약",
    price: 700,
    desc: "포켓몬 1마리의 HP와 상태이상을 모두 치료한다.",
    image: "/pokemon/img/item/bag/회복약.png",
    instant: true,
    needsTarget: true,
    isTargetEligible: (pokemon) => {
      if (!pokemon || pokemon.faint || pokemon.hp <= 0) return false;
      const needsHeal = pokemon.hp < pokemon.maxHp;
      const hasAilment = Boolean(pokemon.ailment && Object.entries(pokemon.ailment).some(([k, v]) => v !== null && !(k === "burn" && pokemon.hasAugment?.("iWillBecomeFirePunch"))));
      const hasConfuse = Boolean(pokemon.tempStatus?.confuse);
      return needsHeal || hasAilment || hasConfuse;
    },
    canUse: (battle) => {
      if (!battle?.player || battle.player.faint || battle.player.hp <= 0) return false;
      const party = [battle.player, battle.playerBench1, battle.playerBench2].filter(Boolean);
      return party.some((p) => BAG_ITEMS.fullRestore.isTargetEligible(p));
    },
    apply: (battle, targetPoke, enqueue) => {
      if (!targetPoke || targetPoke.faint || targetPoke.hp <= 0) return false;
      targetPoke.hp = targetPoke.maxHp;
      targetPoke.resetAilment?.();
      if (targetPoke.tempStatus && !targetPoke.hasAugment?.("soConfused")) {
        targetPoke.tempStatus.confuse = null;
      }
      if (enqueue) {
        enqueue(battle, josa(`${targetPoke.names("는")} 체력과 상태이상을 모두 회복했다!`), "heal_full_restore");
      }
      return true;
    },
  },
  goldenOrb: {
    id: "goldenOrb",
    name: "금구슬",
    price: 10000,
    shopBuyable: false,
    desc: "상점에 판매하면 5,000원을 획득한다.",
    image: "/pokemon/img/item/bag/금구슬.png",
    needsTarget: false,
    canUse: () => false,
    apply: () => false,
  },
  bomb: {
    id: "bomb",
    name: "폭탄",
    price: 300,
    desc: "상대 포켓몬에게 100의 데미지를 준다.",
    image: "/pokemon/img/item/bag/bomb.jpg?v=1",
    needsTarget: false,
    instant: true,
    requiresEnqueue: true,
    canUse: (battle) => Boolean(battle?.npc && !battle.npc.faint && battle.npc.hp > 0),
    apply: (battle, targetPoke, enqueue) => {
      const opponent = battle?.npc;
      if (!opponent || opponent.faint || opponent.hp <= 0) return false;
      opponent.getDamage(battle, enqueue, 100, josa(`${opponent.names("는")} 폭탄으로 인해 데미지를 입었다!`));
      return true;
    },
  },
  portableExplosive: {
    id: "portableExplosive",
    name: "휴대용 폭약",
    price: 500,
    desc: "상대 포켓몬에게 50의 데미지를 주고 다른 포켓몬과 교체시킨다.",
    image: "/pokemon/img/item/bag/휴대용폭약.jpg?v=1",
    needsTarget: false,
    instant: true,
    requiresEnqueue: true,
    canUse: (battle) => Boolean(battle?.npc && !battle.npc.faint && battle.npc.hp > 0),
    apply: (battle, targetPoke, enqueue) => {
      const opponent = battle?.npc;
      if (!opponent || opponent.faint || opponent.hp <= 0) return false;
      opponent.getDamage(battle, enqueue, 50, josa(`${opponent.names("는")} 휴대용 폭약으로 인해 데미지를 입었다!`));
      if (!opponent.faint) {
        const aliveBenches = ["npcBench1", "npcBench2"].filter((k) => battle?.[k] && battle[k].faint !== true);
        if (aliveBenches.length > 0) {
          const choice = aliveBenches[Math.floor(Math.random() * aliveBenches.length)];
          switchNpc(battle, choice, enqueue, true);
        }
      }
      return true;
    },
  },
  hextechMinefield: {
    id: "hextechMinefield",
    name: "마법공학 지뢰밭",
    price: 500,
    desc: "상대 필드를 지뢰밭으로 만들어 교체로 나온 상대 포켓몬에게 50의 데미지를 준다.",
    image: "/pokemon/img/item/bag/마법공학지뢰밭.jpg?v=1",
    needsTarget: false,
    instant: true,
    requiresEnqueue: true,
    canUse: (battle) => Boolean(battle?.field?.npc && !battle.field.npc.minefield),
    apply: (battle, targetPoke, enqueue) => {
      if (!battle?.field?.npc || battle.field.npc.minefield) return false;
      battle.field.npc.minefield = true;
      enqueue?.(battle, "상대 필드를 지뢰밭으로 만들었다!", "item_hextech_minefield");
      return true;
    },
  },
  equalizerMissile: {
    id: "equalizerMissile",
    name: "이퀄라이저 미사일",
    price: 1000,
    desc: "상대방 필드에 불타는 궤적을 깔아 5턴간 100의 데미지를 준다.",
    image: "/pokemon/img/item/bag/이퀄라이저미사일.jpg",
    needsTarget: false,
    instant: true,
    requiresEnqueue: true,
    canUse: (battle) => Boolean(battle?.field?.npc && !battle.field.npc.equalizer),
    apply: (battle, targetPoke, enqueue) => {
      if (!battle?.field?.npc || battle.field.npc.equalizer) return false;
      battle.field.npc.equalizer = 5;
      enqueue?.(battle, "상대방 필드에 불타는 궤적을 깔았다!", "item_equalizer_missile");
      return true;
    },
  },
  hellfireBomb: {
    id: "hellfireBomb",
    name: "지옥화염폭탄",
    price: 3000,
    desc: "모든 상대 포켓몬에게 300의 데미지를 준다.",
    image: "/pokemon/img/item/bag/지옥화염폭탄.jpg?v=1",
    needsTarget: false,
    instant: true,
    requiresEnqueue: true,
    canUse: (battle) => [battle?.npc, battle?.npcBench1, battle?.npcBench2].some((p) => p && !p.faint && p.hp > 0),
    apply: (battle, targetPoke, enqueue) => {
      const enemies = [battle?.npc, battle?.npcBench1, battle?.npcBench2].filter((p) => p && !p.faint && p.hp > 0);
      if (enemies.length === 0) return false;
      enemies.forEach((enemy) => {
        enemy.getDamage(battle, enqueue, 300, josa(`${enemy.names("는")} 지옥화염폭탄으로 인해 데미지를 입었다!`));
      });
      return true;
    },
  },
  ripTire: {
    id: "ripTire",
    name: "죽이는 타이어",
    price: 1500,
    desc: "상대 포켓몬 하나를 지정하여 600의 데미지를 준다.",
    image: "/pokemon/img/item/bag/죽이는타이어.jpg?v=1",
    instant: true,
    requiresEnqueue: true,
    needsTarget: true,
    targetSide: "enemy",
    noBackOnTarget: true,
    isTargetEligible: (pokemon) => Boolean(pokemon && !pokemon.faint && pokemon.hp > 0),
    canUse: (battle) => [battle?.npc, battle?.npcBench1, battle?.npcBench2].some((p) => p && !p.faint && p.hp > 0),
    apply: (battle, targetPoke, enqueue) => {
      if (!targetPoke || targetPoke.faint || targetPoke.hp <= 0) return false;
      targetPoke.getDamage(battle, enqueue, 600, josa(`${targetPoke.names("는")} 죽이는 타이어로 인해 데미지를 입었다!`));
      return true;
    },
  },
  merchantTicket: {
    id: "merchantTicket",
    name: "떠돌이 상인 호출권",
    price: 1000,
    desc: "사용 시 떠돌이 상인 상점을 연다.",
    image: "/pokemon/img/item/bag/떠돌이상인호출권.png",
    instant: true,
    opensShop: true,
    needsTarget: false,
    canUse: () => true,
    apply: () => true,
  },
  tigerMarkBullet: {
    id: "tigerMarkBullet",
    name: "맹호표탄",
    price: 0,
    shopBuyable: false,
    sellable: false,
    desc: "상대를 공격할 때 자동으로 1개 소모하여 데미지를 100% 증가시킨다.",
    image: "/pokemon/img/item/bag/맹호표탄.png",
    needsTarget: false,
    canUse: () => false,
    apply: () => false,
  },
  refillablePotion: {
    ...createPotionBagItem({
      id: "refillablePotion",
      name: "충전형 물약",
      price: 0,
      healAmount: 100,
      image: "/pokemon/img/augment/refillablePotion.jpg",
      shopBuyable: false,
    }),
    sellable: false,
    keepZeroInBag: true, // 사용하고 인벤토리에 남아있는 경우
    desc: "포켓몬 1마리의 HP를 100 회복한다.\n(상점 방문 또는 다음 라운드 진행 시 충전)",
    canUse: (battle) => {
      if (getBagItemCount(battle, "refillablePotion") <= 0) return false;
      if (!battle?.player || battle.player.faint || battle.player.hp <= 0) return false;
      const party = [battle.player, battle.playerBench1, battle.playerBench2].filter(Boolean);
      return party.some((p) => p && !p.faint && p.hp > 0 && p.hp < p.maxHp);
    },
  },
  elixirOfSorcery: createElixirBagItem({
    id: "elixirOfSorcery",
    name: "마법의 영약",
    statKey: "catk",
    statLabel: "특수공격",
    price: 500,
    bonus: 100,
    image: "/pokemon/img/item/bag/마법의영약.jpg?v=1",
  }),
  elixirOfWrath: createElixirBagItem({
    id: "elixirOfWrath",
    name: "분노의 영약",
    statKey: "atk",
    statLabel: "공격",
    price: 500,
    bonus: 100,
    image: "/pokemon/img/item/bag/분노의영약.jpg?v=1",
  }),
  elixirOfIron: {
    id: "elixirOfIron",
    name: "강철의 영약",
    price: 500,
    desc: "이번 라운드 동안 포켓몬 1마리의 최대 HP를 1.5배 증가시킨다.",
    image: "/pokemon/img/item/bag/강철의영약.jpg?v=1",
    instant: true,
    needsTarget: true,
    isTargetEligible: (pokemon) => Boolean(pokemon && !pokemon.faint && pokemon.hp > 0 && !pokemon.elixirHp),
    canUse: (battle) => {
      if (!battle?.player || battle.player.faint || battle.player.hp <= 0) return false;
      const party = [battle.player, battle.playerBench1, battle.playerBench2].filter(Boolean);
      return party.some((p) => BAG_ITEMS.elixirOfIron.isTargetEligible(p));
    },
    apply: (battle, targetPoke, enqueue) => {
      if (!BAG_ITEMS.elixirOfIron.isTargetEligible(targetPoke)) return false;
      targetPoke.elixirHp = true;
      if (typeof targetPoke.hp === "number") {
        targetPoke.hp = Math.min(targetPoke.maxHp, Math.round(targetPoke.hp * 1.5));
      }
      return true;
    },
  },
  ...GEM_BAG_ITEMS,
};

export const BAG_ITEM_LIST = Object.values(BAG_ITEMS);

export const getBagItemDef = (itemId) => BAG_ITEMS[itemId] || null;

export const getBagItemCount = (battle, itemId) => {
  const count = Number(battle?.bag?.[itemId] || 0);
  return Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
};

export const addBagItem = (battle, itemId, amount = 1) => {
  if (!battle || !itemId) return 0;
  if (!battle.bag || typeof battle.bag !== "object") {
    battle.bag = {};
  }
  const add = Math.max(0, Math.floor(Number(amount) || 0));
  battle.bag[itemId] = getBagItemCount(battle, itemId) + add;
  return battle.bag[itemId];
};

export const consumeBagItem = (battle, itemId, amount = 1) => {
  if (!battle || !itemId) return false;
  const current = getBagItemCount(battle, itemId);
  const use = Math.max(1, Math.floor(Number(amount) || 1));
  if (current < use) return false;
  if (!battle.bag || typeof battle.bag !== "object") {
    battle.bag = {};
  }
  const next = current - use;
  const def = getBagItemDef(itemId);
  if (next > 0 || def?.keepZeroInBag) {
    battle.bag[itemId] = next;
  } else {
    delete battle.bag[itemId];
  }
  return true;
};

export const getBagItemsWithCount = (battle) => {
  if (!battle?.bag || typeof battle.bag !== "object") return [];
  return Object.entries(battle.bag)
    .map(([id, count]) => ({
      def: getBagItemDef(id),
      id,
      count: Math.floor(Number(count) || 0),
    }))
    .filter((entry) => entry.def && (entry.count > 0 || entry.def.keepZeroInBag))
    .sort((a, b) => (a.def.name || "").localeCompare(b.def.name || "", "ko"));
};

export const getSellPrice = (itemDef) => Math.floor(Number(itemDef?.price || 0) / 2);

const AILMENT_CURE_IDS = new Set(["antidote", "paralyzeHeal", "burnHeal", "awakening", "iceHeal"]);
const BASIC_POTION_IDS = new Set(["potion", "superPotion", "hyperPotion"]);

export const getShopSlotPool = (slotIndex) => {
  if (slotIndex === 0) {
    return BAG_ITEM_LIST.filter((item) => item && item.gemType);
  }
  if (slotIndex === 1) {
    return BAG_ITEM_LIST.filter((item) => item && AILMENT_CURE_IDS.has(item.id));
  }
  if (slotIndex === 2) {
    return BAG_ITEM_LIST.filter((item) => item && BASIC_POTION_IDS.has(item.id));
  }
  return BAG_ITEM_LIST.filter((item) => item && item.shopBuyable !== false && !item.gemType && !AILMENT_CURE_IDS.has(item.id) && !BASIC_POTION_IDS.has(item.id));
};

const getAttackSkillTypes = (battle, pokes) => {
  const types = new Set();
  pokes.filter(Boolean).forEach((poke) => {
    [1, 2, 3, 4].forEach((slot) => {
      const skill = poke.skill?.[slot];
      if (skill && isAttackSkill(skill)) {
        const type = skillTypeCalculate(battle, skill, poke);
        if (type) types.add(type);
      }
    });
  });
  return Array.from(types);
};

export const rollShopSlotItem = (slotIndex, excludeIds = [], battle = null, options = {}) => {
  const excluded = new Set(excludeIds);
  const pool = getShopSlotPool(slotIndex);
  if (pool.length === 0) return null;

  if (slotIndex === 0 && battle) {
    if (options.isInitial) {
      const playerTypes = new Set(getAttackSkillTypes(battle, [battle.player]));
      const preferred = pool.filter((item) => playerTypes.has(item.gemType));
      if (preferred.length > 0) {
        const preferredCandidates = preferred.filter((item) => !excluded.has(item.id));
        const source = preferredCandidates.length > 0 ? preferredCandidates : preferred;
        return source[Math.floor(Math.random() * source.length)];
      }
    } else {
      const teamTypes = new Set(getAttackSkillTypes(battle, [battle.player, battle.playerBench1, battle.playerBench2]));
      const preferred = pool.filter((item) => teamTypes.has(item.gemType));
      if (preferred.length > 0 && Math.random() < 0.8) {
        const preferredCandidates = preferred.filter((item) => !excluded.has(item.id));
        const source = preferredCandidates.length > 0 ? preferredCandidates : preferred;
        return source[Math.floor(Math.random() * source.length)];
      }
    }
  }

  const candidates = pool.filter((item) => !excluded.has(item.id));
  const source = candidates.length > 0 ? candidates : pool;
  return source[Math.floor(Math.random() * source.length)];
};

export const rollShopItems = (count = 5, battle = null) => {
  const result = [];
  for (let i = 0; i < count; i += 1) {
    const excludeIds =
      i >= 3
        ? result
            .slice(3)
            .map((item) => item?.id)
            .filter(Boolean)
        : [];
    const picked = rollShopSlotItem(i, excludeIds, battle, { isInitial: i === 0 });
    if (picked) result.push(picked);
  }
  return result;
};
