// AugmentData.js에서 모든 증강들을 모아 만든 AUGMENT_LIST를 관리하는 경량 저장소

let augmentListRef = [];
let battleIdSet = new Set();
let buffIdSet = new Set();
let itemIdSet = new Set();
let shopIdSet = new Set();
let skillIdSet = new Set();
let replacementIdSet = new Set();
let exclusiveIdSet = new Set();

// AUGMENT_LIST를 맨 처음 1회 등록해 이후 순환 참조를 방지
export const initAugmentRegistry = (list) => {
  augmentListRef = list;
  battleIdSet = new Set();
  buffIdSet = new Set();
  itemIdSet = new Set();
  shopIdSet = new Set();
  skillIdSet = new Set();
  replacementIdSet = new Set();
  exclusiveIdSet = new Set();

  list.forEach((aug) => {
    if (!aug || !aug.id) return;
    const cats = Array.isArray(aug.categories) ? aug.categories : [];
    if (cats.includes("battle") || aug.isBattle) battleIdSet.add(aug.id);
    if (cats.includes("buff") || aug.isBuff) buffIdSet.add(aug.id);
    if (cats.includes("item") || aug.isItem) itemIdSet.add(aug.id);
    if (cats.includes("shop") || aug.isShop) shopIdSet.add(aug.id);
    if (cats.includes("skill") || aug.isSkill) skillIdSet.add(aug.id);
    if (cats.includes("replacement") || aug.isReplacement) replacementIdSet.add(aug.id);
    if (cats.includes("exclusive") || aug.isExclusive) exclusiveIdSet.add(aug.id);
  });
};

export const getAugmentList = () => augmentListRef;

export const findAugmentById = (id) => augmentListRef.find((a) => a.id === id);

export const getCategorySets = () => ({
  battleIdSet,
  buffIdSet,
  itemIdSet,
  shopIdSet,
  skillIdSet,
  replacementIdSet,
  exclusiveIdSet,
});
