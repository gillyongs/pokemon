import React, { useState } from "react";
import styled from "styled-components";
import { AugmentIcon } from "../AugmentIcon";
import { getRevolutionMultiplier } from "../../../../entity/Augment/AugmentData";
import { HeaderArea, HeaderTopRow, Title, SubTitleText, ActionButton } from "./selectStyles";
import { KEYBOARD_PRIORITY, useKeyboardFocus, useKeyboardLayer } from "../../../../util/useKeyboardLayer";

const MIN_PROB = 10;
const MAX_PROB = 100;
const PROB_STEP = 10;

const AugmentRevolutionView = ({ revolutionAug, activePokemon, onSelect, onCancel }) => {
  const showFocus = useKeyboardFocus();
  const [probability, setProbability] = useState(50);
  const [focusZone, setFocusZone] = useState("slider"); // "slider" | "back" | "confirm"
  const multiplier = getRevolutionMultiplier(probability);

  const handleProbChange = (nextProb) => {
    const snapped = Math.round(Number(nextProb) / PROB_STEP) * PROB_STEP;
    setProbability(Math.max(MIN_PROB, Math.min(MAX_PROB, snapped || MIN_PROB)));
  };

  const handleConfirm = (e) => {
    e?.stopPropagation();
    onSelect?.(revolutionAug, {
      targetPokemon: activePokemon,
      revolutionProbability: probability,
      revolutionMultiplier: multiplier,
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
        if (focusZone === "slider") handleProbChange(probability - PROB_STEP);
        else if (focusZone === "confirm") setFocusZone("back");
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        if (focusZone === "slider") handleProbChange(probability + PROB_STEP);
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
      <RevolutionHeaderArea>
        <HeaderTopRow>
          <Title>
            실패하면 반역, <br />
            성공하면 혁명 아닙니까!
          </Title>
        </HeaderTopRow>
        <SubTitleText>성공 확률을 지정하세요. 확률이 낮을수록 배율이 커집니다.</SubTitleText>
      </RevolutionHeaderArea>

      <ContentBody>
        <InfoSummaryCard>
          <AugmentIcon id="revolution" size={56} />
          <SummaryDetails>
            <SummaryTitleRow>
              <SummaryLabel>성공 확률</SummaryLabel>
              <SummaryLabel>공/특공 배율</SummaryLabel>
            </SummaryTitleRow>
            <SummaryValueRow>
              <ProbabilityNumber>{probability}%</ProbabilityNumber>
              <MultiplierNumber>{multiplier}배</MultiplierNumber>
            </SummaryValueRow>
          </SummaryDetails>
        </InfoSummaryCard>

        <CostControl style={{ outline: showFocus && focusZone === "slider" ? "2px solid #fde047" : "none", outlineOffset: "4px", borderRadius: "10px" }}>
          <ControlButton type="button" onClick={() => handleProbChange(MIN_PROB)} aria-label="최소 확률">
            MIN
          </ControlButton>
          <ControlButton type="button" onClick={() => handleProbChange(probability - PROB_STEP)} disabled={probability <= MIN_PROB} aria-label="확률 감소">
            −
          </ControlButton>
          <RangeArea>
            <RangeLabels>
              <span>성공 {probability}%</span>
              <span>공/특공 {multiplier}배</span>
            </RangeLabels>
            <CostRange type="range" min={MIN_PROB} max={MAX_PROB} step={PROB_STEP} value={probability} onChange={(e) => handleProbChange(e.target.value)} aria-label="혁명 성공 확률" />
          </RangeArea>
          <ControlButton type="button" onClick={() => handleProbChange(probability + PROB_STEP)} disabled={probability >= MAX_PROB} aria-label="확률 증가">
            +
          </ControlButton>
          <ControlButton type="button" onClick={() => handleProbChange(MAX_PROB)} aria-label="최대 확률">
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

export default AugmentRevolutionView;

const ViewContainer = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
  width: 100%;
  box-sizing: border-box;
  padding-top: 8px;
`;

const RevolutionHeaderArea = styled(HeaderArea)`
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
  margin-left: 14px;
`;

const SummaryTitleRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
`;

const SummaryLabel = styled.span`
  font-size: 0.8rem;
  font-weight: 600;
  color: #94a3b8;
`;

const SummaryValueRow = styled.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  margin-top: 2px;
`;

const ProbabilityNumber = styled.span`
  font-size: 1.8rem;
  font-weight: 900;
  color: #ffffff;
  line-height: 1.2;
  text-shadow: 0 0 10px rgba(96, 165, 250, 0.5);
`;

const MultiplierNumber = styled.span`
  font-size: 1.8rem;
  font-weight: 900;
  color: #fbbf24;
  line-height: 1.2;
  text-shadow: 0 0 10px rgba(251, 191, 36, 0.45);
`;

const OutcomeRow = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
`;

const OutcomeCard = styled.div`
  min-width: 0;
  padding: 12px 10px;
  border-radius: 10px;
  background: ${(props) => (props.$success ? "rgba(13, 148, 136, 0.14)" : "rgba(220, 38, 38, 0.12)")};
  border: 1px solid ${(props) => (props.$success ? "rgba(45, 212, 191, 0.35)" : "rgba(248, 113, 113, 0.3)")};
`;

const OutcomeLabel = styled.div`
  color: #cbd5e1;
  font-size: 0.75rem;
  font-weight: 700;
`;

const OutcomeValue = styled.div`
  margin-top: 5px;
  color: #f8fafc;
  font-size: 0.84rem;
  font-weight: 800;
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
