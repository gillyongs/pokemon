import React, { useState } from "react";
import styled from "styled-components";
import { HeaderArea, HeaderTopRow, Title, SubTitleText, CloseButton, ButtonGroup, ActionButton } from "./selectStyles";
import { KEYBOARD_PRIORITY, useKeyboardFocus, useKeyboardLayer } from "../../../../util/useKeyboardLayer";

const AugmentAllySelectView = ({ allySelectAug, battle, team = [], onSelect, onCancel }) => {
  const showFocus = useKeyboardFocus();
  const [selectedIndex, setSelectedIndex] = useState(null);
  const [focusState, setFocusState] = useState({ zone: "list", idx: 0 }); // zone: "list" | "back" | "confirm"

  const rawTeam = team && team.length > 0 ? team : [battle?.player, battle?.playerBench1, battle?.playerBench2].filter(Boolean);

  const allyEntries = rawTeam.map((poke, idx) => ({
    key: poke?.originalIndex ?? poke?.id ?? idx,
    poke,
    isActive: battle?.player ? poke === battle.player || poke?.originalIndex === battle.player.originalIndex : idx === 0,
  }));

  const selectedEntry = selectedIndex !== null ? allyEntries[selectedIndex] : null;

  const handleConfirm = (e) => {
    e?.stopPropagation();
    if (!selectedEntry?.poke) return;
    onSelect(allySelectAug, {
      targetPokemon: selectedEntry.poke,
    });
    setSelectedIndex(null);
  };

  const handleCancel = (e) => {
    e?.stopPropagation();
    setSelectedIndex(null);
    if (onCancel) onCancel();
  };

  const isReviveMode = allySelectAug?.id === "monsterReborn";

  useKeyboardLayer(
    KEYBOARD_PRIORITY.AUGMENT_SELECT_MODAL + 2,
    (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        handleCancel();
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setFocusState((prev) => {
          if (prev.zone === "back" || prev.zone === "confirm") {
            return { zone: "list", idx: Math.max(0, allyEntries.length - 1) };
          }
          if (prev.idx > 0) return { zone: "list", idx: prev.idx - 1 };
          return prev;
        });
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setFocusState((prev) => {
          if (prev.zone === "list") {
            if (prev.idx + 1 < allyEntries.length) return { zone: "list", idx: prev.idx + 1 };
            return { zone: selectedIndex !== null ? "confirm" : "back", idx: 0 };
          }
          return prev;
        });
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setFocusState((prev) => (prev.zone === "confirm" ? { zone: "back", idx: 0 } : prev));
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setFocusState((prev) => (prev.zone === "back" ? { zone: "confirm", idx: 0 } : prev));
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (focusState.zone === "back") {
          handleCancel();
        } else if (focusState.zone === "confirm") {
          handleConfirm();
        } else if (focusState.zone === "list") {
          const entry = allyEntries[focusState.idx];
          if (entry) {
            const p = entry.poke;
            const fainted = Boolean(p.faint || p.hp <= 0);
            const already = Boolean(p.hasAugment?.("nanoEnhancer"));
            const disabled = isReviveMode ? !fainted : fainted || already;
            if (!disabled) {
              setSelectedIndex(focusState.idx);
              setFocusState({ zone: "confirm", idx: 0 });
            }
          }
        }
      }
    },
    true,
  );

  return (
    <>
      <HeaderArea>
        <HeaderTopRow>
          <Title>{allySelectAug?.name || "아군 포켓몬 선택"}</Title>
          <CloseButton onClick={handleCancel} title="취소">
            ✕
          </CloseButton>
        </HeaderTopRow>
        <SubTitleText>{isReviveMode ? "부활시킬 기절한 아군 포켓몬을 선택하세요." : "나노강화제를 부여할 아군 포켓몬을 선택하세요."}</SubTitleText>
      </HeaderArea>

      <AllyList>
        {allyEntries.map(({ key, poke, isActive }, idx) => {
          const isFainted = Boolean(poke.faint || poke.hp <= 0);
          const alreadyEnhanced = Boolean(poke.hasAugment?.("nanoEnhancer"));
          const isDisabled = isReviveMode ? !isFainted : isFainted || alreadyEnhanced;
          const isSelected = selectedIndex === idx;
          const maxHp = poke.maxHp || 1;
          const hpRatio = Math.max(0, Math.min(100, Math.round((poke.hp / maxHp) * 100)));
          const hpColor = hpRatio > 50 ? "#22c55e" : hpRatio > 20 ? "#eab308" : "#ef4444";

          return (
            <AllyCard
              data-autotest={!isDisabled ? "sub-option" : undefined}
              key={key}
              $isSelected={isSelected}
              $isFocused={showFocus && focusState.zone === "list" && focusState.idx === idx}
              $disabled={isDisabled}
              onClick={(e) => {
                e.stopPropagation();
                if (!isDisabled) setSelectedIndex(idx);
              }}
            >
              <SpriteBox>
                <PokemonImg
                  src={`/pokemon/img/pokemon/${poke.img_id || poke.uniqueKey}.webp`}
                  alt={poke.name}
                  $fainted={isFainted}
                  onError={(e) => {
                    e.currentTarget.src = "/pokemon/img/pokemon/0000.webp";
                  }}
                />
              </SpriteBox>
              <InfoCol>
                <TopRow>
                  <NameGroup>
                    <PokeName>{poke.name}</PokeName>
                    {isActive && <ActiveBadge>출전중</ActiveBadge>}
                  </NameGroup>
                  <TypeRow>
                    {[poke.type1, poke.type2].filter(Boolean).map((type) => (
                      <TypeBadge key={type} src={`/pokemon/img/type/${type}.svg`} alt={type} title={type} />
                    ))}
                  </TypeRow>
                </TopRow>
                <HpBarTrack>
                  <HpBarFill $ratio={hpRatio} $color={hpColor} />
                </HpBarTrack>
                <BottomRow>
                  <HpText>
                    HP {Math.max(0, poke.hp)} / {maxHp}
                  </HpText>
                  <MetaText>
                    {poke.abil?.name || "-"} · {poke.item || "없음"}
                  </MetaText>
                </BottomRow>
              </InfoCol>
              {isReviveMode ? (
                isFainted ? <StatusBadge $variant="fainted">기절</StatusBadge> : <StatusBadge $variant="applied">생존</StatusBadge>
              ) : isFainted ? (
                <StatusBadge $variant="fainted">기절</StatusBadge>
              ) : alreadyEnhanced ? (
                <StatusBadge $variant="applied">적용됨</StatusBadge>
              ) : null}
            </AllyCard>
          );
        })}
      </AllyList>

      <ButtonGroup>
        <ActionButton $variant="back" $isFocused={showFocus && focusState.zone === "back"} onClick={handleCancel}>
          취소
        </ActionButton>
        <ActionButton data-autotest="sub-confirm" $variant="confirm" $isFocused={showFocus && focusState.zone === "confirm"} disabled={!selectedEntry?.poke} onClick={handleConfirm}>
          선택
        </ActionButton>
      </ButtonGroup>
    </>
  );
};

export default AugmentAllySelectView;

const AllyList = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 14px;
  width: 100%;
  margin: 0;
`;

const AllyCard = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 16px;
  border-radius: 12px;
  background: ${(props) => (props.$isSelected ? "rgba(56, 189, 248, 0.16)" : "rgba(15, 23, 42, 0.72)")};
  border: 1.5px solid ${(props) => (props.$isSelected ? "#38bdf8" : "rgba(148, 163, 184, 0.25)")};
  outline: ${(props) => (props.$isFocused ? "2px solid #fde047" : "none")};
  outline-offset: 2px;
  box-shadow: ${(props) => (props.$isSelected ? "0 0 14px rgba(56, 189, 248, 0.28)" : "none")};
  cursor: ${(props) => (props.$disabled ? "not-allowed" : "pointer")};
  opacity: ${(props) => (props.$disabled ? 0.5 : 1)};
  transition: all 0.18s ease;

  &:hover {
    ${(props) =>
      !props.$disabled &&
      `
      border-color: ${props.$isSelected ? "#38bdf8" : "rgba(148, 163, 184, 0.55)"};
      background: ${props.$isSelected ? "rgba(56, 189, 248, 0.2)" : "rgba(30, 41, 59, 0.85)"};
    `}
  }
`;

const SpriteBox = styled.div`
  width: 56px;
  height: 56px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.8);
  border: 1px solid rgba(148, 163, 184, 0.2);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  overflow: hidden;
`;

const PokemonImg = styled.img`
  width: 50px;
  height: 50px;
  object-fit: contain;
  filter: ${(props) => (props.$fainted ? "grayscale(100%)" : "none")};
`;

const InfoCol = styled.div`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const TopRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`;

const NameGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
`;

const PokeName = styled.span`
  font-size: 15px;
  font-weight: 700;
  color: #f8fafc;
`;

const ActiveBadge = styled.span`
  padding: 2px 6px;
  border-radius: 5px;
  background: rgba(56, 189, 248, 0.18);
  border: 1px solid rgba(56, 189, 248, 0.45);
  color: #7dd3fc;
  font-size: 10px;
  font-weight: 700;
`;

const TypeRow = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
`;

const TypeBadge = styled.img`
  width: 18px;
  height: 18px;
`;

const HpBarTrack = styled.div`
  width: 100%;
  height: 7px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.22);
  overflow: hidden;
`;

const HpBarFill = styled.div`
  width: ${(props) => props.$ratio}%;
  height: 100%;
  background: ${(props) => props.$color};
  transition: width 0.2s ease;
`;

const BottomRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  color: #cbd5e1;
`;

const HpText = styled.span`
  font-weight: 600;
  color: #e2e8f0;
`;

const MetaText = styled.span`
  color: #94a3b8;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const StatusBadge = styled.span`
  padding: 2px 8px;
  border-radius: 6px;
  background: ${(props) => (props.$variant === "applied" ? "rgba(56, 189, 248, 0.2)" : "rgba(239, 68, 68, 0.2)")};
  border: 1px solid ${(props) => (props.$variant === "applied" ? "rgba(56, 189, 248, 0.5)" : "rgba(239, 68, 68, 0.5)")};
  color: ${(props) => (props.$variant === "applied" ? "#7dd3fc" : "#fca5a5")};
  font-size: 11px;
  font-weight: 700;
`;
