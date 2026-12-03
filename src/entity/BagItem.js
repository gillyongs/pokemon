import { josa } from "josa";
import { getItemImageSrc } from "./Item";
import { ALL_POKEMON_TYPES } from "./TypeData";
import { skillTypeCalculate } from "../calc/skillTypeCalculate";
import { isAttackSkill } from "./Skill/Skill";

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
    desc: `해당 아이템을 사용한 턴 ${type} 타입 기술의 위력이 50% 증가한다.`,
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

export const BAG_ITEMS = {
  revivePiece: {
    id: "revivePiece",
    name: "기력의 조각",
    desc: "기절해 버린 포켓몬 1마리의 HP를 절반까지 회복한다.",
    image: "/pokemon/img/augment/bagRevivePiece.png",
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
    desc: "기절해 버린 포켓몬 1마리의 HP를 모두 회복한다.",
    image: "/pokemon/img/augment/bagMaxRevive.png",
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
    desc: "포켓몬 1마리의 HP와 상태이상을 모두 치료한다.",
    image: "/pokemon/img/augment/bagFullRestore.png",
    needsTarget: true,
    isTargetEligible: (pokemon) => {
      if (!pokemon || pokemon.faint || pokemon.hp <= 0) return false;
      const needsHeal = pokemon.hp < pokemon.maxHp;
      const hasAilment = Boolean(pokemon.ailment && Object.values(pokemon.ailment).some((v) => v !== null));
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
      if (targetPoke.tempStatus) {
        targetPoke.tempStatus.confuse = null;
      }
      if (enqueue) {
        enqueue(battle, josa(`${targetPoke.names("는")} 체력과 상태이상을 모두 회복했다!`), "heal_full_restore");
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
  if (next > 0) {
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
    .filter((entry) => entry.def && entry.count > 0)
    .sort((a, b) => (a.def.name || "").localeCompare(b.def.name || "", "ko"));
};
