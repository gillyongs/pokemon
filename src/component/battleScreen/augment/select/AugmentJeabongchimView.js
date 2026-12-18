import React, { useState } from "react";
import styled from "styled-components";
import { AugmentIcon } from "../AugmentIcon";
import { JEABONGCHIM_LEVELS } from "../../../../entity/Augment/list/normalAugments";
import { HeaderArea, HeaderTopRow, Title, SubTitleText, ActionButton } from "./selectStyles";
import { KEYBOARD_PRIORITY, useKeyboardFocus, useKeyboardLayer } from "../../../../util/useKeyboardLayer";

const MIN_IDX = 0;
const MAX_IDX = JEABONGCHIM_LEVELS.length - 1;

const AugmentJeabongchimView = ({ jeabongchimAug, activePokemon, onSelect, onCancel }) => {
  const showFocus = useKeyboardFocus();
  const [levelIdx, setLevelIdx] = useState(2); // 기본 3배 / 60%
  const [focusZone, setFocusZone] = useState("slider"); // "slider" | "back" | "confirm"
  const currentLevel = JEABONGCHIM_LEVELS[levelIdx] || JEABONGCHIM_LEVELS[0];

  const handleIdxChange = (nextIdx) => {
    const num = Number(nextIdx);
    setLevelIdx(Math.max(MIN_IDX, Math.min(MAX_IDX, Number.isNaN(num) ? MIN_IDX : num)));
  };

  const handleConfirm = (e) => {
    e?.stopPropagation();
    onSelect?.(jeabongchimAug, {
      targetPokemon: activePokemon,
      jeabongchimMultiplier: currentLevel.multiplier,
      jeabongchimRecoilPct: currentLevel.recoilPct,
    });
  };

  const handleCancel = (e) => {
    e?.stopPropagation();
    onCancel?.();
  };

  useKeyboardLayer(
    KEYBOARD_PRIORITY.AUGMENT_SELECT_MODAL + 2,
    (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        handleCancel();
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        if (focusZone === "slider") handleIdxChange(levelIdx - 1);
        else if (focusZone === "confirm") setFocusZone("back");
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        if (focusZone === "slider") handleIdxChange(levelIdx + 1);
        else if (focusZone === "back") setFocusZone("confirm");
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        if (focusZone === "slider") setFocusZone("confirm");
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (focusZone === "back" || focusZone === "confirm") setFocusZone("slider");
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (focusZone === "back") handleCancel();
        else handleConfirm();
      }
    },
    true
  );

  return (
    <ViewContainer onClick={(e) => e.stopPropagation()}>
      <JeabongchimHeaderArea>
        <HeaderTopRow>
          <Title>제아봉침</Title>
        </HeaderTopRow>
        <SubTitleText>능력치 배율을 지정하세요. 배율이 높을수록 공격 시 받는 반동 데미지가 커집니다.</SubTitleText>
      </JeabongchimHeaderArea>

      <ContentBody>
        <InfoSummaryCard>
          <AugmentIcon id="jeabongchim" size={56} />
          <SummaryDetails>
            <SummaryRow>
              <SummaryLabel>능력치</SummaryLabel>
              <MultiplierNumber>{currentLevel.multiplier}배</MultiplierNumber>
            </SummaryRow>
            <SummaryRow>
              <SummaryLabel>반동</SummaryLabel>
              <RecoilNumber>최대 HP {currentLevel.recoilPct}%</RecoilNumber>
            </SummaryRow>
          </SummaryDetails>
        </InfoSummaryCard>

        <CostControl style={{ outline: showFocus && focusZone === "slider" ? "2px solid #fde047" : "none", outlineOffset: "4px", borderRadius: "10px" }}>
          <ControlButton type="button" onClick={() => handleIdxChange(MIN_IDX)} aria-label="최소 배율">
            MIN
          </ControlButton>
          <ControlButton type="button" onClick={() => handleIdxChange(levelIdx - 1)} disabled={levelIdx <= MIN_IDX} aria-label="배율 감소">
            −
          </ControlButton>
          <RangeArea>
            <RangeLabels></RangeLabels>
            <CostRange type="range" min={MIN_IDX} max={MAX_IDX} step={1} value={levelIdx} onChange={(e) => handleIdxChange(e.target.value)} aria-label="제아봉침 배율" />
          </RangeArea>
          <ControlButton type="button" onClick={() => handleIdxChange(levelIdx + 1)} disabled={levelIdx >= MAX_IDX} aria-label="배율 증가">
            +
          </ControlButton>
          <ControlButton type="button" onClick={() => handleIdxChange(MAX_IDX)} aria-label="최대 배율">
            MAX
          </ControlButton>
        </CostControl>
      </ContentBody>

      <FooterArea>
        <ActionButton type="button" $variant="back" $isFocused={showFocus && focusZone === "back"} onClick={handleCancel}>
          취소
        </ActionButton>
        <ActionButton type="button" $isFocused={showFocus && focusZone === "confirm"} onClick={handleConfirm}>
          선택 완료
        </ActionButton>
      </FooterArea>
    </ViewContainer>
  );
};

export default AugmentJeabongchimView;

const ViewContainer = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
  width: 100%;
  box-sizing: border-box;
  padding-top: 8px;
`;

const JeabongchimHeaderArea = styled(HeaderArea)`
  margin-bottom: 4px;
`;

const ContentBody = styled.div`
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  gap: 16px;
  flex: 1;
  width: 100%;
  box-sizing: border-box;
  padding: 45px 2px 10px;
`;

const InfoSummaryCard = styled.div`
  display: flex;
  align-items: center;
  width: 100%;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 12px;
  padding: 12px 16px;
  box-sizing: border-box;
`;

const SummaryDetails = styled.div`
  display: flex;
  flex-direction: column;
  flex: 1;
  gap: 6px;
  margin-left: 14px;
`;

const SummaryRow = styled.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
`;

const SummaryLabel = styled.span`
  font-size: 0.85rem;
  font-weight: 700;
  color: #94a3b8;
`;

const MultiplierNumber = styled.span`
  font-size: 1.5rem;
  font-weight: 900;
  color: #38bdf8;
  line-height: 1.2;
  text-shadow: 0 0 10px rgba(56, 189, 248, 0.45);
`;

const RecoilNumber = styled.span`
  font-size: 1.5rem;
  font-weight: 900;
  color: #f87171;
  line-height: 1.2;
  text-shadow: 0 0 10px rgba(248, 113, 113, 0.45);
`;

const CostControl = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px;
  background: rgba(30, 41, 59, 0.65);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 16px;
`;

const ControlButton = styled.button`
  flex: 0 0 auto;
  min-width: 30px;
  height: 30px;
  padding: 0 7px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  color: #f1f5f9;
  background: rgba(255, 255, 255, 0.08);
  font-size: 0.75rem;
  font-weight: 800;
  cursor: pointer;

  &:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }
`;

const RangeArea = styled.div`
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  gap: 5px;
`;

const RangeLabels = styled.div`
  display: flex;
  justify-content: space-between;
  color: #cbd5e1;
  font-size: 0.68rem;
  font-weight: 700;
`;

const CostRange = styled.input`
  width: 100%;
  height: 18px;
  margin: 0;
  accent-color: #38bdf8;
  cursor: pointer;
`;

const FooterArea = styled.div`
  display: flex;
  width: 100%;
  gap: 10px;
  padding-top: 12px;
  margin-top: auto;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  box-sizing: border-box;
`;
