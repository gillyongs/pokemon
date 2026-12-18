import React, { useState, useRef } from "react";
import styled from "styled-components";
import { AugmentIcon } from "../AugmentIcon";
import { HeaderArea, HeaderTopRow, Title, SubTitleText, ActionButton } from "./selectStyles";
import { KEYBOARD_PRIORITY, useKeyboardFocus, useKeyboardLayer } from "../../../../util/useKeyboardLayer";

const MIN_KILLS = 1;
const MAX_KILLS = 10;
const STEP = 1;
const TOTAL_SEGMENTS = 10;

const AugmentPowerOfKingView = ({ powerOfKingAug, activePokemon, onSelect, onCancel }) => {
  const showFocus = useKeyboardFocus();
  const [targetKills, setTargetKills] = useState(1);
  const [focusZone, setFocusZone] = useState("slider"); // "slider" | "back" | "confirm"
  const isDraggingRef = useRef(false);
  const trackRef = useRef(null);
  const bonus = targetKills * 100;

  const updateKillsFromClientX = (clientX) => {
    if (!trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const offsetX = Math.max(0, Math.min(rect.width, clientX - rect.left));
    const ratio = offsetX / rect.width;
    const rawVal = MIN_KILLS + ratio * (MAX_KILLS - MIN_KILLS);
    const steppedVal = Math.round(rawVal / STEP) * STEP;
    const clampedVal = Math.max(MIN_KILLS, Math.min(MAX_KILLS, steppedVal));
    setTargetKills(clampedVal);
  };

  const handleTrackMouseDown = (e) => {
    e.preventDefault();
    e.stopPropagation();
    isDraggingRef.current = true;
    updateKillsFromClientX(e.clientX);

    const handleMouseMove = (moveEvent) => {
      if (!isDraggingRef.current) return;
      updateKillsFromClientX(moveEvent.clientX);
    };

    const handleMouseUp = () => {
      isDraggingRef.current = false;
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
  };

  const handleTrackTouchStart = (e) => {
    e.stopPropagation();
    if (e.touches.length === 0) return;
    isDraggingRef.current = true;
    updateKillsFromClientX(e.touches[0].clientX);

    const handleTouchMove = (moveEvent) => {
      if (!isDraggingRef.current || moveEvent.touches.length === 0) return;
      updateKillsFromClientX(moveEvent.touches[0].clientX);
    };

    const handleTouchEnd = () => {
      isDraggingRef.current = false;
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", handleTouchEnd);
    };

    window.addEventListener("touchmove", handleTouchMove);
    window.addEventListener("touchend", handleTouchEnd);
  };

  const handleDecrease = (e) => {
    e?.stopPropagation();
    setTargetKills((prev) => Math.max(MIN_KILLS, prev - STEP));
  };

  const handleIncrease = (e) => {
    e?.stopPropagation();
    setTargetKills((prev) => Math.min(MAX_KILLS, prev + STEP));
  };

  const handleMin = (e) => {
    e?.stopPropagation();
    setTargetKills(MIN_KILLS);
  };

  const handleMax = (e) => {
    e?.stopPropagation();
    setTargetKills(MAX_KILLS);
  };

  const handleConfirm = (e) => {
    e?.stopPropagation();
    if (onSelect) {
      onSelect(powerOfKingAug, {
        targetPokemon: activePokemon,
        kingTargetKills: targetKills,
        kingCurrentKills: 0,
        kingStatBonus: bonus,
      });
    }
  };

  const handleCancel = (e) => {
    e?.stopPropagation();
    if (onCancel) onCancel();
  };

  // 좌우 방향키로 조작 지원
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
        if (focusZone === "slider") setTargetKills((prev) => Math.max(MIN_KILLS, prev - STEP));
        else if (focusZone === "confirm") setFocusZone("back");
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        if (focusZone === "slider") setTargetKills((prev) => Math.min(MAX_KILLS, prev + STEP));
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

  const activeSegmentsCount = Math.round((targetKills / MAX_KILLS) * TOTAL_SEGMENTS);

  return (
    <ViewContainer onClick={(e) => e.stopPropagation()}>
      <HeaderArea>
        <HeaderTopRow>
          <Title>그 힘이야말로 왕인 까닭이다</Title>
        </HeaderTopRow>
        <SubTitleText>쓰러뜨릴 상대 수를 지정하세요. 달성 시 1마리당 공/특공이 100 증가합니다. (최대 10마리)</SubTitleText>
      </HeaderArea>

      <ContentBody>
        {/* 상단 증강 정보 및 목표/보상 요약 카드 */}
        <InfoSummaryCard>
          <AugmentIcon id="powerOfKing" size={56} />
          <SummaryDetails>
            <SummaryTitleRow>
              <SummaryLabel>목표 처치 수</SummaryLabel>
              <SummaryLabel>달성 시 공/특공</SummaryLabel>
            </SummaryTitleRow>
            <SummaryValueRow>
              <StatBonusNumber>{targetKills}마리</StatBonusNumber>
              <RewardNumber>+{bonus}</RewardNumber>
            </SummaryValueRow>
          </SummaryDetails>
        </InfoSummaryCard>

        {/* 슬라이더 컨트롤러 (드래그 조절 바) */}
        <PokemonSliderContainer style={{ outline: showFocus && focusZone === "slider" ? "2px solid #fde047" : "none", outlineOffset: "4px", borderRadius: "14px" }}>
          <SliderCapsule>
            {/* MIN 버튼 */}
            <TriggerButton type="button" onClick={handleMin} title="최소 (1마리)">
              <ButtonKeyBadge>MIN</ButtonKeyBadge>
            </TriggerButton>

            {/* 좌측 - 버튼 */}
            <CircleArrowButton type="button" onClick={handleDecrease} disabled={targetKills <= MIN_KILLS} title="1마리 감소 (-)">
              <ArrowGlyph>-</ArrowGlyph>
            </CircleArrowButton>

            {/* 중앙 드래그 조절 게이지 바 */}
            <GaugeTrackWrapper ref={trackRef} onMouseDown={handleTrackMouseDown} onTouchStart={handleTrackTouchStart} title="드래그하여 목표 마릿수 조절">
              {/* 세그먼트 게이지 바 */}
              <SegmentList>
                {Array.from({ length: TOTAL_SEGMENTS }, (_, i) => (
                  <SegmentBar key={i} $active={i < activeSegmentsCount} />
                ))}
              </SegmentList>

              {/* 게이지 내부 우측 수치 표시 */}
              <GaugeValueNumber>{targetKills}</GaugeValueNumber>
            </GaugeTrackWrapper>

            {/* 우측 + 버튼 */}
            <CircleArrowButton type="button" onClick={handleIncrease} disabled={targetKills >= MAX_KILLS} title="1마리 증가 (+)">
              <ArrowGlyph>+</ArrowGlyph>
            </CircleArrowButton>

            {/* MAX 버튼 */}
            <TriggerButton type="button" onClick={handleMax} title="최대 (10마리)">
              <ButtonKeyBadge>MAX</ButtonKeyBadge>
            </TriggerButton>
          </SliderCapsule>
        </PokemonSliderContainer>
      </ContentBody>

      {/* 푸터 영역 (모달 하단에 고정) */}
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

export default AugmentPowerOfKingView;

const ViewContainer = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
  width: 100%;
  box-sizing: border-box;
`;

const ContentBody = styled.div`
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 16px;
  flex: 1;
  width: 100%;
  box-sizing: border-box;
  padding: 8px 2px;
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

const StatBonusNumber = styled.span`
  font-size: 1.8rem;
  font-weight: 900;
  color: #ffffff;
  line-height: 1.2;
  text-shadow: 0 0 10px rgba(96, 165, 250, 0.5);
`;

const RewardNumber = styled.span`
  font-size: 1.8rem;
  font-weight: 900;
  color: #fbbf24;
  line-height: 1.2;
  text-shadow: 0 0 10px rgba(251, 191, 36, 0.45);
`;

/* ── 슬라이더 UI ── */
const PokemonSliderContainer = styled.div`
  width: 100%;
  box-sizing: border-box;
`;

const SliderCapsule = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  width: 100%;
  max-width: 100%;
  background: rgba(30, 41, 59, 0.65);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 20px;
  padding: 6px 8px;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.08),
    0 4px 12px rgba(0, 0, 0, 0.35);
  box-sizing: border-box;
  user-select: none;
`;

const TriggerButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  background: none;
  border: none;
  cursor: pointer;
  padding: 0;
  flex-shrink: 0;
  transition: transform 0.15s ease;

  &:hover {
    transform: scale(1.08);
  }

  &:active {
    transform: scale(0.95);
  }
`;

const ButtonKeyBadge = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 4px 7px;
  background: rgba(255, 255, 255, 0.08);
  color: #94a3b8;
  font-size: 0.68rem;
  font-weight: 800;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.15);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
  transition: all 0.15s ease;

  &:hover {
    background: rgba(255, 255, 255, 0.16);
    color: #ffffff;
    border-color: rgba(255, 255, 255, 0.3);
  }
`;

const CircleArrowButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(255, 255, 255, 0.08);
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.3);
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.15s ease;

  &:hover:not(:disabled) {
    transform: scale(1.08);
    background: rgba(255, 255, 255, 0.18);
    border-color: rgba(255, 255, 255, 0.35);
  }

  &:active:not(:disabled) {
    transform: scale(0.92);
  }

  &:disabled {
    opacity: 0.3;
    cursor: not-allowed;
  }
`;

const ArrowGlyph = styled.span`
  color: #f1f5f9;
  font-size: 0.85rem;
  font-weight: 800;
  line-height: 1;
`;

const GaugeTrackWrapper = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
  height: 32px;
  background: rgba(15, 23, 42, 0.9);
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow: inset 0 2px 6px rgba(0, 0, 0, 0.6);
  padding: 3px 6px;
  cursor: pointer;
  user-select: none;
  touch-action: none;
  box-sizing: border-box;
  overflow: hidden;
`;

const SegmentList = styled.div`
  display: flex;
  align-items: center;
  gap: 1.5px;
  flex: 1;
  min-width: 0;
  height: 18px;
  overflow: hidden;
`;

const SegmentBar = styled.div`
  flex: 1;
  min-width: 0;
  height: 100%;
  border-radius: 1px;
  background: ${(props) => (props.$active ? "#facc15" : "rgba(255, 255, 255, 0.08)")};
  box-shadow: ${(props) => (props.$active ? "0 0 2px rgba(250, 204, 21, 0.4)" : "none")};
  box-sizing: border-box;
`;

const GaugeValueNumber = styled.span`
  font-size: 0.88rem;
  font-weight: 900;
  color: #ffffff;
  width: 32px;
  text-align: right;
  letter-spacing: -0.3px;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.8);
  margin-left: 4px;
  flex-shrink: 0;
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
