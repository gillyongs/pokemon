import React, { useState, useMemo, useEffect } from "react";
import styled from "styled-components";
import { BAG_ITEM_LIST, GEM_BAG_ITEM_IDS, getBagItemDef, getSellPrice, rollShopItems, rollShopSlotItem } from "../../entity/BagItem";
import { KEYBOARD_PRIORITY, useKeyboardLayer } from "../../util/useKeyboardLayer";
import { testmode, subscribeTestMode } from "../../config/testMode";

const POTION_SHOP_ITEM_IDS = [
  "potion",
  "superPotion",
  "hyperPotion",
  "maxPotion",
  "fullRestore",
  "antidote",
  "paralyzeHeal",
  "burnHeal",
  "awakening",
  "iceHeal",
  "fullHeal",
  "elixirOfSorcery",
  "elixirOfWrath",
  "elixirOfIron",
];

const ShopModal = ({ battle, shopType = "merchant", onComplete, onCancel = null }) => {
  const isGemShop = shopType === "gem";
  const isPotionShop = shopType === "potion";
  const isTestShop = shopType === "test";
  const isFixedCatalog = isGemShop || isPotionShop || isTestShop;
  const [activeTab, setActiveTab] = useState("buy");
  const [shopItems, setShopItems] = useState(() => {
    if (isTestShop) {
      return [...BAG_ITEM_LIST].sort((a, b) => (a.name || "").localeCompare(b.name || "", "ko"));
    }
    if (isGemShop) {
      return GEM_BAG_ITEM_IDS.map((id) => getBagItemDef(id))
        .filter(Boolean)
        .sort((a, b) => (a.name || "").localeCompare(b.name || "", "ko"));
    }
    if (isPotionShop) {
      return POTION_SHOP_ITEM_IDS.map((id) => getBagItemDef(id)).filter(Boolean);
    }
    return rollShopItems(5, battle);
  });
  const [localMoney, setLocalMoney] = useState(() => battle?.getMoney?.() ?? 0);
  const [localBag, setLocalBag] = useState(() => {
    const nextBag = { ...(battle?.bag || {}) };
    if (Object.prototype.hasOwnProperty.call(nextBag, "refillablePotion") && nextBag.refillablePotion !== undefined && nextBag.refillablePotion !== null) {
      nextBag.refillablePotion = Math.max(1, Math.floor(Number(nextBag.refillablePotion || 0)));
    }
    return nextBag;
  });
  const [boughtCount, setBoughtCount] = useState(0);
  const [soldCount, setSoldCount] = useState(0);
  const [selectedId, setSelectedId] = useState(null);
  const [isTestMode, setIsTestMode] = useState(() => Boolean(testmode));

  useEffect(() => {
    return subscribeTestMode(({ testmode: tm }) => {
      setIsTestMode(Boolean(tm));
    });
  }, []);

  const hasTransacted = boughtCount > 0 || soldCount > 0;

  const sellEntries = useMemo(() => {
    return Object.entries(localBag)
      .map(([id, count]) => ({
        id,
        def: getBagItemDef(id),
        count: Math.floor(Number(count) || 0),
      }))
      .filter((entry) => entry.def && (isTestShop || entry.def.sellable !== false) && entry.count > 0)
      .sort((a, b) => (a.def.price || 0) - (b.def.price || 0) || (a.def.name || "").localeCompare(b.def.name || "", "ko"));
  }, [localBag, isTestShop]);

  const getBuyPrice = (itemDef) => {
    if (isTestShop) return 0;
    const base = Number(itemDef?.price || 0);
    return isFixedCatalog ? Math.floor(base * 0.9) : base;
  };

  const resolveSellPrice = (itemDef) => (isTestShop ? Number(itemDef?.price || 0) : getSellPrice(itemDef));

  const handleBuy = (itemDef, slotIndex) => {
    const price = getBuyPrice(itemDef);
    if (!itemDef || localMoney < price) return;
    setLocalMoney((prev) => prev - price);
    setLocalBag((prev) => ({
      ...prev,
      [itemDef.id]: Math.floor(Number(prev[itemDef.id] || 0)) + 1,
    }));
    setBoughtCount((prev) => prev + 1);
    if (!isFixedCatalog) {
      setShopItems((prev) => {
        const next = [...prev];
        const excludeIds = [itemDef.id];
        if (slotIndex >= 3) {
          prev.forEach((item, idx) => {
            if (idx >= 3 && idx !== slotIndex && item?.id) {
              excludeIds.push(item.id);
            }
          });
        }
        const replacement = rollShopSlotItem(slotIndex, excludeIds, battle, { isInitial: false });
        if (replacement) {
          next[slotIndex] = replacement;
        }
        return next;
      });
    }
  };

  const handleSell = (entry) => {
    if (!entry?.def || (!isTestShop && entry.def.sellable === false) || entry.count <= 0) return;
    const sellPrice = resolveSellPrice(entry.def);
    setLocalMoney((prev) => prev + sellPrice);
    setLocalBag((prev) => {
      const nextCount = Math.floor(Number(prev[entry.id] || 0)) - 1;
      const next = { ...prev };
      if (nextCount > 0) {
        next[entry.id] = nextCount;
      } else {
        delete next[entry.id];
      }
      return next;
    });
    setSoldCount((prev) => prev + 1);
  };

  const handleFinish = () => {
    if (!hasTransacted && onCancel) {
      onCancel();
      return;
    }
    if (onComplete) {
      onComplete({
        resolvedMoney: localMoney,
        resolvedBag: localBag,
        boughtCount,
        soldCount,
      });
    }
  };

  useKeyboardLayer(
    KEYBOARD_PRIORITY.SHOP_MODAL,
    (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (selectedId) {
          setSelectedId(null);
        } else {
          handleFinish();
        }
        return;
      }

      if (e.key === "Tab" || e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        setActiveTab((prev) => (prev === "buy" ? "sell" : "buy"));
        setSelectedId(null);
        return;
      }

      if (activeTab === "buy") {
        const affordableList = shopItems
          .map((def, slotIndex) => ({ def, slotIndex }))
          .filter(({ def }) => localMoney >= getBuyPrice(def));

        if (e.key >= "1" && e.key <= "9") {
          const idx = Number(e.key) - 1;
          const targetDef = shopItems[idx];
          if (!targetDef || localMoney < getBuyPrice(targetDef)) return;
          e.preventDefault();
          if (selectedId === targetDef.id) {
            handleBuy(targetDef, idx);
            setSelectedId(null);
          } else {
            setSelectedId(targetDef.id);
          }
          return;
        }

        if ((e.key === "ArrowDown" || e.key === "ArrowUp") && affordableList.length > 0) {
          e.preventDefault();
          const curIdx = affordableList.findIndex(({ def }) => def.id === selectedId);
          const nextIdx =
            curIdx === -1
              ? 0
              : e.key === "ArrowDown"
                ? (curIdx + 1) % affordableList.length
                : (curIdx - 1 + affordableList.length) % affordableList.length;
          setSelectedId(affordableList[nextIdx].def.id);
          return;
        }

        if ((e.key === "Enter" || e.key === " ") && selectedId) {
          const found = affordableList.find(({ def }) => def.id === selectedId);
          if (!found) return;
          e.preventDefault();
          handleBuy(found.def, found.slotIndex);
          setSelectedId(null);
        }
        return;
      }

      if (e.key >= "1" && e.key <= "9") {
        const entry = sellEntries[Number(e.key) - 1];
        if (!entry) return;
        e.preventDefault();
        if (selectedId === entry.id) {
          handleSell(entry);
          setSelectedId(null);
        } else {
          setSelectedId(entry.id);
        }
        return;
      }

      if ((e.key === "ArrowDown" || e.key === "ArrowUp") && sellEntries.length > 0) {
        e.preventDefault();
        const curIdx = sellEntries.findIndex((entry) => entry.id === selectedId);
        const nextIdx =
          curIdx === -1
            ? 0
            : e.key === "ArrowDown"
              ? (curIdx + 1) % sellEntries.length
              : (curIdx - 1 + sellEntries.length) % sellEntries.length;
        setSelectedId(sellEntries[nextIdx].id);
        return;
      }

      if ((e.key === "Enter" || e.key === " ") && selectedId) {
        const entry = sellEntries.find((item) => item.id === selectedId);
        if (!entry) return;
        e.preventDefault();
        handleSell(entry);
        setSelectedId(null);
      }
    },
    true,
  );

  return (
    <ModalBackground onClick={(e) => e.stopPropagation()}>
      <ModalContainer onClick={(e) => e.stopPropagation()}>
        <Header>
          <TitleRow>
            <MerchantImg
              src={
                isGemShop
                  ? "/pokemon/img/augment/gemShop.jpg?v=2"
                  : isPotionShop
                    ? "/pokemon/img/augment/potionShop.jpg"
                    : "/pokemon/img/augment/wanderingMerchant.jpg"
              }
              alt={isGemShop ? "보석 상인" : isPotionShop ? "물약 상점" : "떠돌이 상인"}
            />
            <Title>{isTestShop ? "테스트 상점" : isGemShop ? "보석 상인" : isPotionShop ? "물약 상점" : "떠돌이 상인"}</Title>
          </TitleRow>
          <MoneyWrap>
            <MoneyLabel>소지금</MoneyLabel>
            <MoneyBadge>{localMoney.toLocaleString()}원</MoneyBadge>
          </MoneyWrap>
        </Header>

        <TabRow>
          <TabButton
            type="button"
            $active={activeTab === "buy"}
            onClick={() => {
              setActiveTab("buy");
              setSelectedId(null);
            }}
          >
            구매
          </TabButton>
          <TabButton
            type="button"
            $active={activeTab === "sell"}
            onClick={() => {
              setActiveTab("sell");
              setSelectedId(null);
            }}
          >
            판매
          </TabButton>
        </TabRow>

        <ItemList onClick={() => setSelectedId(null)}>
          {activeTab === "buy" ? (
            shopItems.map((def, slotIndex) => {
              const price = getBuyPrice(def);
              const affordable = localMoney >= price;
              const owned = Math.floor(Number(localBag[def.id] || 0));
              const isSelected = Boolean(affordable && selectedId === def.id);
              return (
                <ShopItemCard
                  key={`${slotIndex}-${def.id}`}
                  $enabled={affordable}
                  $isSelected={isSelected}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!affordable) return;
                    setSelectedId((prev) => (prev === def.id ? null : def.id));
                  }}
                >
                  <ItemIconWrap>
                    <ItemImg src={def.image} alt={def.name} $isNormalGem={def.id === "normalGem"} />
                  </ItemIconWrap>
                  <ItemInfo>
                    <ItemTitleRow>
                      <ItemName>{def.name}</ItemName>
                      {owned > 0 && <OwnedBadge>보유 {owned}</OwnedBadge>}
                    </ItemTitleRow>
                    <ItemDesc>{def.desc}</ItemDesc>
                  </ItemInfo>
                  <PriceTag $affordable={affordable}>{price.toLocaleString()}원</PriceTag>
                  {isSelected && (
                    <CardActionOverlay
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedId(null);
                      }}
                    >
                      <CardActionButton
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleBuy(def, slotIndex);
                          setSelectedId(null);
                        }}
                      >
                        구매
                      </CardActionButton>
                    </CardActionOverlay>
                  )}
                </ShopItemCard>
              );
            })
          ) : sellEntries.length === 0 ? (
            <EmptyBox>판매할 수 있는 아이템이 없습니다.</EmptyBox>
          ) : (
            sellEntries.map((entry) => {
              const sellPrice = resolveSellPrice(entry.def);
              const isSelected = selectedId === entry.id;
              return (
                <ShopItemCard
                  key={entry.id}
                  $enabled={true}
                  $isSelected={isSelected}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedId((prev) => (prev === entry.id ? null : entry.id));
                  }}
                >
                  <ItemIconWrap>
                    <ItemImg src={entry.def.image} alt={entry.def.name} $isNormalGem={entry.id === "normalGem"} />
                  </ItemIconWrap>
                  <ItemInfo>
                    <ItemTitleRow>
                      <ItemName>{entry.def.name}</ItemName>
                      <CountBadge>x{entry.count}</CountBadge>
                    </ItemTitleRow>
                    <ItemDesc>{entry.def.desc}</ItemDesc>
                  </ItemInfo>
                  <SellPriceTag>+{sellPrice.toLocaleString()}원</SellPriceTag>
                  {isSelected && (
                    <CardActionOverlay
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedId(null);
                      }}
                    >
                      <CardActionButton
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSell(entry);
                          setSelectedId(null);
                        }}
                      >
                        판매
                      </CardActionButton>
                    </CardActionOverlay>
                  )}
                </ShopItemCard>
              );
            })
          )}
        </ItemList>

        <FooterRow>
          {isTestMode && !isFixedCatalog && activeTab === "buy" && (
            <RerollButton
              type="button"
              onClick={() => {
                setShopItems(rollShopItems(5, battle));
                setSelectedId(null);
              }}
            >
              ↺ 리롤 (테스트)
            </RerollButton>
          )}
          <CompleteButton type="button" onClick={handleFinish}>
            {hasTransacted ? "거래 완료" : onCancel ? "취소" : "닫기"}
          </CompleteButton>
        </FooterRow>
      </ModalContainer>
    </ModalBackground>
  );
};

export default ShopModal;

const ModalBackground = styled.div`
  position: fixed;
  inset: 0;
  background-color: rgba(0, 0, 0, 0.78);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 10100;
`;

const ModalContainer = styled.div`
  width: 92%;
  max-width: 450px;
  height: 440px;
  max-height: 85vh;
  box-sizing: border-box;
  background-color: #0f172a;
  border: 1.5px solid rgba(56, 189, 248, 0.55);
  border-radius: 12px;
  padding: 16px;
  color: #f8fafc;
  display: flex;
  flex-direction: column;
  gap: 10px;
  box-shadow: 0 14px 36px rgba(0, 0, 0, 0.85);
`;

const Header = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid rgba(255, 255, 255, 0.12);
  padding-bottom: 10px;
  flex-shrink: 0;
`;

const TitleRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const MerchantImg = styled.img`
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 1px solid #38bdf8;
  object-fit: cover;
`;

const Title = styled.div`
  font-size: 18px;
  font-weight: bold;
  color: #38bdf8;
`;

const MoneyWrap = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
`;

const MoneyLabel = styled.span`
  font-size: 13px;
  font-weight: bold;
  color: #cbd5e1;
`;

const MoneyBadge = styled.div`
  font-size: 13px;
  font-weight: bold;
  color: #fde047;
  background: rgba(250, 204, 21, 0.14);
  border: 1px solid rgba(250, 204, 21, 0.45);
  border-radius: 999px;
  padding: 3px 10px;
`;

const TabRow = styled.div`
  display: flex;
  gap: 8px;
  flex-shrink: 0;
`;

const TabButton = styled.button`
  flex: 1;
  padding: 8px 0;
  border-radius: 8px;
  border: 1.5px solid ${({ $active }) => ($active ? "#38bdf8" : "rgba(255, 255, 255, 0.14)")};
  background: ${({ $active }) => ($active ? "rgba(56, 189, 248, 0.18)" : "rgba(30, 41, 59, 0.65)")};
  color: ${({ $active }) => ($active ? "#38bdf8" : "#94a3b8")};
  font-size: 14px;
  font-weight: bold;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    color: #e2e8f0;
    border-color: ${({ $active }) => ($active ? "#38bdf8" : "rgba(255, 255, 255, 0.35)")};
  }
`;

const ItemList = styled.div`
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  overflow-y: auto;
  padding-right: 2px;
`;

const EmptyBox = styled.div`
  text-align: center;
  padding: 36px 12px;
  color: #94a3b8;
  font-size: 14px;
  background: rgba(255, 255, 255, 0.03);
  border-radius: 8px;
`;

const ShopItemCard = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 11px;
  background: ${({ $enabled, $isSelected }) => ($isSelected ? "rgba(20, 45, 58, 0.95)" : $enabled ? "rgba(30, 41, 59, 0.85)" : "rgba(15, 23, 42, 0.55)")};
  border: 1.5px solid ${({ $enabled, $isSelected }) => ($isSelected ? "#64ffda" : $enabled ? "rgba(56, 189, 248, 0.38)" : "rgba(100, 116, 139, 0.35)")};
  box-shadow: ${({ $isSelected }) => ($isSelected ? "0 0 12px rgba(100, 255, 218, 0.35)" : "none")};
  border-radius: 10px;
  opacity: ${({ $enabled }) => ($enabled ? 1 : 0.5)};
  filter: ${({ $enabled }) => ($enabled ? "none" : "grayscale(0.75)")};
  cursor: ${({ $enabled }) => ($enabled ? "pointer" : "not-allowed")};
  flex-shrink: 0;
  transition:
    border-color 0.15s ease,
    background 0.15s ease,
    box-shadow 0.15s ease;

  &:hover {
    background: ${({ $enabled, $isSelected }) => ($isSelected ? "rgba(20, 45, 58, 0.95)" : $enabled ? "rgba(40, 55, 78, 0.95)" : "rgba(15, 23, 42, 0.55)")};
    border-color: ${({ $enabled, $isSelected }) => ($isSelected ? "#64ffda" : $enabled ? "rgba(100, 255, 218, 0.7)" : "rgba(100, 116, 139, 0.35)")};
  }
`;

const CardActionOverlay = styled.div`
  position: absolute;
  inset: 0;
  background: rgba(15, 23, 42, 0.65);
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 9px;
  z-index: 5;
`;

const CardActionButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 36px;
  width: 92px;
  padding: 6px 0;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
  background: rgba(15, 23, 42, 0.95);
  color: #64ffda;
  border: 1.5px solid #64ffda;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.6);
  transition: all 0.15s ease;

  &:hover {
    background: #64ffda;
    color: #0f172a;
    box-shadow: 0 4px 18px rgba(100, 255, 218, 0.6);
    transform: scale(1.04);
  }

  &:active {
    transform: scale(0.97);
  }
`;

const ItemIconWrap = styled.div`
  width: 38px;
  height: 38px;
  border-radius: 8px;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(250, 204, 21, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
`;

const ItemImg = styled.img`
  width: 30px;
  height: 30px;
  object-fit: contain;
  transform: ${({ $isNormalGem }) => ($isNormalGem ? "scale(0.75)" : "none")};
`;

const ItemInfo = styled.div`
  flex: 1;
  min-width: 0;
`;

const ItemTitleRow = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
`;

const ItemName = styled.div`
  font-size: 14px;
  font-weight: bold;
  color: #f8fafc;
`;

const OwnedBadge = styled.span`
  font-size: 11px;
  color: #64ffda;
  background: rgba(100, 255, 218, 0.12);
  border: 1px solid rgba(100, 255, 218, 0.35);
  border-radius: 999px;
  padding: 1px 6px;
`;

const CountBadge = styled.span`
  font-size: 11px;
  font-weight: bold;
  color: #fde047;
  background: rgba(250, 204, 21, 0.14);
  border: 1px solid rgba(250, 204, 21, 0.4);
  border-radius: 999px;
  padding: 1px 6px;
`;

const ItemDesc = styled.div`
  font-size: 11px;
  color: #cbd5e1;
  margin-top: 3px;
  line-height: 1.3;
`;

const PriceTag = styled.div`
  font-size: 13px;
  font-weight: bold;
  color: ${({ $affordable }) => ($affordable ? "#fde047" : "#f87171")};
  white-space: nowrap;
  flex-shrink: 0;
`;

const SellPriceTag = styled.div`
  font-size: 13px;
  font-weight: bold;
  color: #4ade80;
  white-space: nowrap;
  flex-shrink: 0;
`;

const FooterRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  margin-top: auto;
  flex-shrink: 0;
`;

const CompleteButton = styled.button`
  flex: 1;
  padding: 10px;
  border-radius: 8px;
  border: 1px solid rgba(56, 189, 248, 0.55);
  background: rgba(14, 116, 144, 0.45);
  color: #38bdf8;
  font-size: 14px;
  font-weight: bold;
  cursor: pointer;

  &:hover {
    background: rgba(14, 116, 144, 0.65);
  }
`;

const RerollButton = styled.button`
  padding: 10px 14px;
  border-radius: 8px;
  border: 1px solid rgba(250, 204, 21, 0.55);
  background: rgba(161, 98, 7, 0.35);
  color: #fde047;
  font-size: 13px;
  font-weight: bold;
  white-space: nowrap;
  cursor: pointer;

  &:hover {
    background: rgba(161, 98, 7, 0.55);
  }
`;
