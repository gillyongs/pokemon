import React, { useState, useEffect } from "react";
import styled from "styled-components";
import { josa } from "josa";
import { getBagItemsWithCount } from "../../entity/BagItem";

const PARTY_SLOTS = [
  { key: "player", label: "출전", isActive: true },
  { key: "playerBench1", label: "대기", isActive: false },
  { key: "playerBench2", label: "대기", isActive: false },
];

const BagModal = ({ isOpen, battle, canAct, onClose, onUseItem }) => {
  const [selectedItemId, setSelectedItemId] = useState(null);

  useEffect(() => {
    if (!isOpen) {
      setSelectedItemId(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const items = getBagItemsWithCount(battle);
  const sortedItems = [...items].sort((a, b) => {
    const aUsable = Boolean(canAct && a.def.canUse?.(battle));
    const bUsable = Boolean(canAct && b.def.canUse?.(battle));
    if (aUsable !== bUsable) return aUsable ? -1 : 1;
    return (a.def.name || "").localeCompare(b.def.name || "", "ko");
  });
  const selectedEntry = items.find((entry) => entry.id === selectedItemId) || null;

  return (
    <ModalBackground
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <ModalContainer onClick={(e) => e.stopPropagation()}>
        <Header>
          <Title>가방</Title>
          <HeaderCloseButton type="button" onClick={onClose} aria-label="닫기">
            ✕
          </HeaderCloseButton>
        </Header>

        {selectedEntry ? (
          <TargetSection>
            <TargetHeader>
              <TargetTitle>
                <ItemThumb src={selectedEntry.def.image} alt={selectedEntry.def.name} />
                <span>{josa(`${selectedEntry.def.name}#{을} 누구에게 사용할까?`)}</span>
              </TargetTitle>
            </TargetHeader>
            <PartyList>
              {PARTY_SLOTS.map(({ key, label, isActive }) => {
                const poke = battle?.[key];
                if (!poke) return null;
                const eligible = Boolean(selectedEntry.def.isTargetEligible?.(poke, battle));
                const isFaint = Boolean(poke.faint || poke.hp <= 0);
                const imgId = poke.img_id || poke.uniqueKey || "0001";
                return (
                  <PartyCard
                    key={key}
                    $disabled={!eligible}
                    onClick={() => {
                      if (!eligible) return;
                      onUseItem(selectedEntry.id, key);
                    }}
                  >
                    <PokeSprite src={`/pokemon/img/pokemon/${imgId}.webp`} alt={poke.name} $faint={isFaint} />
                    <PokeInfo>
                      <PokeTopRow>
                        <SlotBadge $isActive={isActive}>{label}</SlotBadge>
                        <PokeName>{poke.baseName || poke.name}</PokeName>
                        {isFaint && <FaintBadge>기절</FaintBadge>}
                      </PokeTopRow>
                      <HpText>
                        HP {Math.max(0, Math.floor(poke.hp || 0))} / {poke.maxHp || 0}
                      </HpText>
                    </PokeInfo>
                  </PartyCard>
                );
              })}
            </PartyList>
          </TargetSection>
        ) : (
          <ItemList>
            {sortedItems.length === 0 ? (
              <EmptyBox>가방이 비어 있습니다.</EmptyBox>
            ) : (
              sortedItems.map(({ id, def, count }) => {
                const usable = Boolean(canAct && def.canUse?.(battle));
                return (
                  <ItemCard
                    key={id}
                    $usable={usable}
                    onClick={() => {
                      if (!usable) return;
                      if (def.needsTarget) {
                        setSelectedItemId(id);
                      } else {
                        onUseItem(id, null);
                      }
                    }}
                  >
                    <ItemIconWrap>
                      <ItemImg src={def.image} alt={def.name} />
                    </ItemIconWrap>
                    <ItemInfo>
                      <ItemTitleRow>
                        <ItemName>{def.name}</ItemName>
                        <CountBadge>x{count}</CountBadge>
                      </ItemTitleRow>
                      <ItemDesc>{def.desc}</ItemDesc>
                    </ItemInfo>
                  </ItemCard>
                );
              })
            )}
          </ItemList>
        )}

        <FooterRow>
          {selectedEntry ? (
            <BackButton onClick={() => setSelectedItemId(null)}>뒤로</BackButton>
          ) : (
            <CloseButton onClick={onClose}>닫기</CloseButton>
          )}
        </FooterRow>
      </ModalContainer>
    </ModalBackground>
  );
};

export default BagModal;

const ModalBackground = styled.div`
  position: fixed;
  inset: 0;
  background-color: rgba(0, 0, 0, 0.72);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1200;
`;

const ModalContainer = styled.div`
  width: 90%;
  max-width: 440px;
  height: 370px;
  max-height: 82vh;
  box-sizing: border-box;
  background-color: #0f172a;
  border: 1.5px solid rgba(100, 255, 218, 0.4);
  border-radius: 12px;
  padding: 18px 16px;
  color: #f8fafc;
  display: flex;
  flex-direction: column;
  gap: 12px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.75);
`;

const Header = styled.div`
  position: relative;
  text-align: center;
  border-bottom: 1px solid rgba(255, 255, 255, 0.12);
  padding-bottom: 10px;
  flex-shrink: 0;
`;

const HeaderCloseButton = styled.button`
  position: absolute;
  top: -2px;
  right: 0;
  width: 28px;
  height: 28px;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(30, 41, 59, 0.85);
  color: #cbd5e1;
  font-size: 14px;
  font-weight: bold;
  line-height: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;

  &:hover {
    color: #ffffff;
    border-color: rgba(100, 255, 218, 0.55);
    background: rgba(51, 65, 85, 0.95);
  }
`;

const Title = styled.div`
  font-size: 20px;
  font-weight: bold;
  color: #64ffda;
`;

const ItemList = styled.div`
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  overflow-y: auto;
  padding-right: 2px;
`;

const EmptyBox = styled.div`
  text-align: center;
  padding: 28px 12px;
  color: #94a3b8;
  font-size: 14px;
  background: rgba(255, 255, 255, 0.03);
  border-radius: 8px;
`;

const ItemCard = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  background: ${({ $usable }) => ($usable ? "rgba(30, 41, 59, 0.8)" : "rgba(15, 23, 42, 0.55)")};
  border: 1.5px solid ${({ $usable }) => ($usable ? "rgba(34, 197, 94, 0.8)" : "rgba(100, 116, 139, 0.4)")};
  border-radius: 10px;
  opacity: ${({ $usable }) => ($usable ? 1 : 0.5)};
  filter: ${({ $usable }) => ($usable ? "none" : "grayscale(0.85)")};
  cursor: ${({ $usable }) => ($usable ? "pointer" : "not-allowed")};
  flex-shrink: 0;
  transition:
    border-color 0.15s ease,
    background 0.15s ease;

  &:hover {
    background: ${({ $usable }) => ($usable ? "rgba(40, 55, 78, 0.95)" : "rgba(15, 23, 42, 0.55)")};
    border-color: ${({ $usable }) => ($usable ? "rgba(74, 222, 128, 0.95)" : "rgba(100, 116, 139, 0.4)")};
  }
`;

const ItemIconWrap = styled.div`
  width: 42px;
  height: 42px;
  border-radius: 8px;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(250, 204, 21, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
`;

const ItemImg = styled.img`
  width: 34px;
  height: 34px;
  object-fit: contain;
`;

const ItemInfo = styled.div`
  flex: 1;
  min-width: 0;
`;

const ItemTitleRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const ItemName = styled.div`
  font-size: 15px;
  font-weight: bold;
  color: #f8fafc;
`;

const CountBadge = styled.span`
  font-size: 12px;
  font-weight: bold;
  color: #fde047;
  background: rgba(250, 204, 21, 0.14);
  border: 1px solid rgba(250, 204, 21, 0.4);
  border-radius: 999px;
  padding: 1px 7px;
`;

const ItemDesc = styled.div`
  font-size: 12px;
  color: #cbd5e1;
  margin-top: 4px;
  line-height: 1.35;
`;

const TargetSection = styled.div`
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const TargetHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-shrink: 0;
`;

const TargetTitle = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: bold;
  color: #fde047;
`;

const ItemThumb = styled.img`
  width: 24px;
  height: 24px;
  object-fit: contain;
`;

const PartyList = styled.div`
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  overflow-y: auto;
  padding-right: 2px;
`;

const PartyCard = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  border-radius: 9px;
  background: ${({ $disabled }) => ($disabled ? "rgba(15, 23, 42, 0.65)" : "rgba(30, 41, 59, 0.9)")};
  border: 1.5px solid ${({ $disabled }) => ($disabled ? "rgba(239, 68, 68, 0.8)" : "rgba(34, 197, 94, 0.8)")};
  opacity: ${({ $disabled }) => ($disabled ? 0.65 : 1)};
  cursor: ${({ $disabled }) => ($disabled ? "not-allowed" : "pointer")};

  &:hover {
    background: ${({ $disabled }) => ($disabled ? "rgba(15, 23, 42, 0.65)" : "rgba(40, 55, 78, 0.95)")};
    border-color: ${({ $disabled }) => ($disabled ? "rgba(239, 68, 68, 0.9)" : "rgba(74, 222, 128, 0.95)")};
  }
`;

const PokeSprite = styled.img`
  width: 40px;
  height: 40px;
  object-fit: contain;
  filter: ${({ $faint }) => ($faint ? "grayscale(0.75)" : "none")};
`;

const PokeInfo = styled.div`
  flex: 1;
  min-width: 0;
`;

const PokeTopRow = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
`;

const SlotBadge = styled.span`
  font-size: 11px;
  font-weight: ${({ $isActive }) => ($isActive ? "bold" : "normal")};
  color: ${({ $isActive }) => ($isActive ? "#64ffda" : "#94a3b8")};
  background: ${({ $isActive }) => ($isActive ? "rgba(100, 255, 218, 0.14)" : "rgba(148, 163, 184, 0.15)")};
  border-radius: 4px;
  padding: 1px 5px;
`;

const PokeName = styled.span`
  font-size: 14px;
  font-weight: bold;
  color: #f8fafc;
`;

const FaintBadge = styled.span`
  font-size: 11px;
  font-weight: bold;
  color: #fca5a5;
  background: rgba(239, 68, 68, 0.2);
  border: 1px solid rgba(239, 68, 68, 0.45);
  border-radius: 4px;
  padding: 1px 5px;
`;

const HpText = styled.div`
  font-size: 12px;
  color: #cbd5e1;
  margin-top: 3px;
`;

const FooterRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  margin-top: auto;
  flex-shrink: 0;
`;

const BackButton = styled.button`
  flex: 1;
  padding: 10px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.25);
  background: rgba(51, 65, 85, 0.75);
  color: #e2e8f0;
  font-size: 15px;
  font-weight: bold;
  cursor: pointer;

  &:hover {
    background: rgba(71, 85, 105, 0.9);
  }
`;

const CloseButton = styled.button`
  flex: 1;
  padding: 10px;
  border-radius: 8px;
  border: 1px solid rgba(100, 255, 218, 0.4);
  background: rgba(20, 40, 50, 0.85);
  color: #64ffda;
  font-size: 15px;
  font-weight: bold;
  cursor: pointer;

  &:hover {
    background: rgba(30, 60, 72, 0.95);
  }
`;
