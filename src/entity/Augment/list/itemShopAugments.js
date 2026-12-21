/**
 * [아이템 / 상점 증강 공통 규칙]
 * -> 아이템·상점 증강은 합쳐서 최대 1개만 등장
 * -> 필드 위 포켓몬에게만 등장
 *
 * - 상점 가중치 특이사항:
 *   - weight = floor((소지금 + 금구슬개수 × 5000) / 10)
 *   - 소지금과 금구슬이 모두 0이면 가중치 0이 되어 등장하지 않음
 */
import { josa } from "josa";
import { addBagItem, getBagItemCount, GEM_BAG_ITEM_IDS } from "../../BagItem";

const createBagItemAugment = ({ id, name, itemId, itemDesc, count = 1, minCount = null, maxCount = null, weight, ...rest }) => {
  const isRange = minCount !== null && maxCount !== null;
  const descAcquireText = isRange ? josa(`${name}#{을} ${minCount}~${maxCount}개`) : josa(`${name}#{을} ${count}개`);
  return {
    id,
    name,
    desc: `${descAcquireText} 획득합니다.\n${josa(`${name}#{은}`)} ${itemDesc}`,
    screenText: function (target, prevPokeName, options) {
      const resolvedCount = isRange ? (options?.gainedCount ?? this?.gainedCount ?? minCount) : count;
      return `[증강 ${name}] ${josa(`${name}#{을} ${resolvedCount}개`)} 획득했다!`;
    },
    logModalText: function (target, prevPokeName, options) {
      const resolvedCount = isRange ? (options?.gainedCount ?? this?.gainedCount ?? minCount) : count;
      return `${josa(`${name}#{을} ${resolvedCount}개`)} 획득했습니다.`;
    },
    cost: "-",
    noCarryover: true,
    ...(weight !== undefined ? { weight } : {}),
    onApply: function (pokemon, battle, options) {
      const resolvedCount = isRange ? Math.floor(Math.random() * (maxCount - minCount + 1)) + minCount : count;
      this.gainedCount = resolvedCount;
      if (options && typeof options === "object") {
        options.gainedCount = resolvedCount;
      }
      addBagItem(battle, itemId, resolvedCount);
    },
    ...rest,
  };
};

export const ITEM_AUGMENTS = [
  createBagItemAugment({
    id: "bagRevivePiece",
    name: "기력의 조각",
    itemId: "revivePiece",
    itemDesc: "기절해 버린 포켓몬 1마리의 HP를 절반 회복시킵니다.",
    minCount: 1,
    maxCount: 3,
  }),
  createBagItemAugment({
    id: "bagMaxRevive",
    name: "기력의 덩어리",
    itemId: "maxRevive",
    itemDesc: "기절한 포켓몬 1마리를 회복시킵니다.",
    minCount: 1,
    maxCount: 3,
  }),
  createBagItemAugment({
    id: "bagFullRestore",
    name: "회복약",
    itemId: "fullRestore",
    itemDesc: "포켓몬 1마리의 HP와 상태이상을 모두 치료합니다.",
    minCount: 1,
    maxCount: 3,
  }),
  createBagItemAugment({
    id: "bagGoldenOrb",
    name: "금구슬",
    itemId: "goldenOrb",
    itemDesc: "상점에서 판매 시 5,000원을 획득할 수 있습니다.",
    weight: 80,
    noFirst: true,
  }),
  createBagItemAugment({
    id: "bagMerchantTicket",
    name: "떠돌이 상인 호출권",
    itemId: "merchantTicket",
    itemDesc: "원하는 타이밍에 아이템을 구매할 수 있습니다.",
    weight: 80,
    noFirst: true,
  }),
  {
    id: "refillablePotion",
    name: "충전형 물약",
    desc: "사용 시 100의 HP를 회복시키는 충전형 물약을 획득합니다.\n상점에 들리거나 다음 라운드로 넘어갈 경우 충전되어 다시 사용할 수 있습니다.",
    screenText: () => "[증강 충전형 물약] 충전형 물약을 획득했다!",
    logModalText: () => "충전형 물약을 획득했습니다.",
    cost: "-",
    noCarryover: true,
    isEligible: (pokemon, battle) => !Object.prototype.hasOwnProperty.call(battle?.bag || {}, "refillablePotion"),
    onApply: function (pokemon, battle) {
      if (!battle) return;
      if (!battle.bag || typeof battle.bag !== "object") {
        battle.bag = {};
      }
      battle.bag.refillablePotion = Math.max(1, getBagItemCount(battle, "refillablePotion"));
    },
  },

  {
    id: "rainbowAllOutAttack",
    name: "무지개색 총공격이다!",
    desc: "모든 타입의 주얼을 7개씩 획득합니다.\n주얼을 사용한 턴 해당 타입의 기술의 위력이 50% 증가합니다.",
    screenText: () => "[증강 무지개색 총공격이다!] 모든 타입의 주얼을 획득했다!",
    logModalText: () => "모든 타입의 주얼을 7개씩 획득했다!",
    cost: "-",
    noCarryover: true,
    onApply: (pokemon, battle) => {
      GEM_BAG_ITEM_IDS.forEach((gemId) => {
        addBagItem(battle, gemId, 7);
      });
    },
  },
];

// 상점 ===============================================================================================================================

const getShopAugmentWeight = (pokemon, battle) => {
  const effectiveMoney = (battle?.getMoney?.() ?? 0) + getBagItemCount(battle, "goldenOrb") * 5000;
  return Math.floor(effectiveMoney / 10);
};

const applyShopTransaction = (pokemon, battle, options) => {
  if (options?.resolvedBag && typeof options.resolvedBag === "object") {
    battle.bag = { ...options.resolvedBag };
  }
  if (options?.resolvedMoney !== undefined && Number.isFinite(Number(options.resolvedMoney))) {
    battle.money = Math.max(0, Math.floor(Number(options.resolvedMoney)));
  }
};

const createShopAugment = ({ id, name, merchantName, desc, selDescBody = desc }) => {
  const withMerchant = josa(`${merchantName}#{와}`);
  return {
    id,
    name,
    desc,
    selDesc: (pokemon, battle) => {
      const money = battle?.getMoney?.() ?? 0;
      return `${selDescBody}\n(현재 소지금: ${money.toLocaleString()}원)`;
    },
    screenText: () => `[증강 ${name}] ${withMerchant} 거래를 마쳤다!`,
    logModalText: () => `${withMerchant} 거래했다.`,
    cost: "-",
    noCarryover: true,
    weight: getShopAugmentWeight,
    onApply: applyShopTransaction,
  };
};

export const SHOP_AUGMENTS = [
  createShopAugment({
    id: "wanderingMerchant",
    name: "떠돌이 상인",
    merchantName: "떠돌이 상인",
    desc: "떠돌이 상인에게서 다양한 아이템을 구매할 수 있습니다.",
  }),
  createShopAugment({
    id: "gemShop",
    name: "주얼 상점",
    merchantName: "보석 상인",
    desc: "주얼을 구매할 수 있습니다.",
    selDescBody: "주얼을 구매할 수 있습니다.\n주얼을 사용한 턴 해당 타입의 기술의 위력이 50% 증가합니다.",
  }),
  createShopAugment({
    id: "potionShop",
    name: "물약 상점",
    merchantName: "물약 상인",
    desc: "회복약을 구매할 수 있습니다.",
  }),
  createShopAugment({
    id: "bombShop",
    name: "폭탄 세일!",
    merchantName: "폭탄 상인",
    desc: "폭탄을 구매할 수 있습니다.",
  }),
];
