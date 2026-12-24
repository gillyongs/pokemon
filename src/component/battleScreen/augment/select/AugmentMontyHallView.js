import React, { useMemo, useState } from "react";
import styled from "styled-components";
import { HeaderArea, HeaderTopRow, Title, SubTitleText, ButtonGroup, ActionButton } from "./selectStyles";
import { KEYBOARD_PRIORITY, useKeyboardFocus, useKeyboardLayer } from "../../../../util/useKeyboardLayer";

const DOORS = [0, 1, 2];
const ORDINAL_LABELS = ["첫 번째", "두 번째", "세 번째"];

const AugmentMontyHallView = ({ montyHallAug, activePokemon, onSelect, onCancel }) => {
  const showFocus = useKeyboardFocus();
  const prizeDoor = useMemo(() => Math.floor(Math.random() * 3), []);

  const [stage, setStage] = useState("pick"); // "pick" | "switch" | "result"
  const [initialPick, setInitialPick] = useState(null);
  const [revealedDoor, setRevealedDoor] = useState(null);
  const [finalPick, setFinalPick] = useState(null);
  const [focusedDoor, setFocusedDoor] = useState(0);

  const otherClosedDoor = useMemo(() => {
    if (initialPick === null || revealedDoor === null) return null;
    return DOORS.find((d) => d !== initialPick && d !== revealedDoor) ?? null;
  }, [initialPick, revealedDoor]);

  const isSuccess = finalPick !== null && finalPick === prizeDoor;

  const handleInitialPick = (doorIdx) => {
    if (stage !== "pick") return;
    const goatCandidates = DOORS.filter((d) => d !== doorIdx && d !== prizeDoor);
    const revealed = goatCandidates[Math.floor(Math.random() * goatCandidates.length)];
    const remaining = DOORS.find((d) => d !== doorIdx && d !== revealed);
    setInitialPick(doorIdx);
    setRevealedDoor(revealed);
    setStage("switch");
    setFocusedDoor(remaining ?? doorIdx);
  };

  const handleFinalChoice = (doorIdx) => {
    if (stage !== "switch") return;
    if (doorIdx === revealedDoor) return;
    setFinalPick(doorIdx);
    setStage("result");
  };

  const handleConfirm = (e) => {
    e?.stopPropagation();
    if (stage !== "result") return;
    onSelect?.(montyHallAug, {
      targetPokemon: activePokemon,
      isSuccess,
    });
  };

  const handleCancel = (e) => {
    e?.stopPropagation();
    if (stage !== "pick") return;
    onCancel?.();
  };

  useKeyboardLayer(
    KEYBOARD_PRIORITY.AUGMENT_SELECT_MODAL + 2,
    (e) => {
      if (e.key === "Escape") {
        if (stage === "pick") {
          e.preventDefault();
          handleCancel();
        }
        return;
      }

      if (stage === "pick") {
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          setFocusedDoor((prev) => (prev + 2) % 3);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          setFocusedDoor((prev) => (prev + 1) % 3);
        } else if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleInitialPick(focusedDoor);
        }
        return;
      }

      if (stage === "switch") {
        const selectable = [initialPick, otherClosedDoor].filter((d) => d !== null).sort((a, b) => a - b);
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          const idx = selectable.indexOf(focusedDoor);
          const next = selectable[(idx + 1) % selectable.length];
          if (next !== undefined) setFocusedDoor(next);
        } else if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          if (selectable.includes(focusedDoor)) {
            handleFinalChoice(focusedDoor);
          }
        }
        return;
      }

      if (stage === "result") {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleConfirm();
        }
      }
    },
    true
  );

  const subTitle =
    stage === "pick"
      ? "3개의 문 중 하나를 선택하세요."
      : stage === "switch"
        ? `${ORDINAL_LABELS[revealedDoor] || `${revealedDoor + 1}번째`} 문에는 고고트가 있었습니다!\n기존 선택을 유지하거나 다른 문으로 바꾸세요!`
        : isSuccess
          ? "성공! 이번 라운드 동안 모든 능력치가 2배 증가합니다!"
          : "실패하였습니다...";

  return (
    <ViewContainer onClick={(e) => e.stopPropagation()}>
      <MontyHeaderArea>
        <HeaderTopRow>
          <Title>몬티 홀 문제</Title>
        </HeaderTopRow>
        <MontySubTitle>{subTitle}</MontySubTitle>
      </MontyHeaderArea>

      <ContentBody>
        <DoorsGrid>
          {DOORS.map((doorIdx) => {
            const isRevealedGoat = stage !== "pick" && doorIdx === revealedDoor;
            const isInitial = stage !== "pick" && doorIdx === initialPick;
            const isFinal = stage === "result" && doorIdx === finalPick;
            const isOpened = stage === "result" || isRevealedGoat;
            const isPrize = doorIdx === prizeDoor;
            const isFocused = showFocus && stage !== "result" && focusedDoor === doorIdx && !isRevealedGoat;
            const isClickable = stage === "pick" || (stage === "switch" && !isRevealedGoat);

            return (
              <DoorCard
                data-autotest={isClickable ? "sub-option" : undefined}
                key={doorIdx}
                type="button"
                disabled={!isClickable}
                $isOpened={isOpened}
                $isPrize={isOpened && isPrize}
                $isInitial={isInitial}
                $isFinal={isFinal}
                $isFocused={isFocused}
                onClick={() => {
                  if (stage === "pick") handleInitialPick(doorIdx);
                  else if (stage === "switch" && !isRevealedGoat) handleFinalChoice(doorIdx);
                }}
              >
                <DoorNumber>{doorIdx + 1}번 문</DoorNumber>

                {isOpened ? (
                  <OpenedContent $isPrize={isPrize}>
                    {isPrize ? <DoorEmoji>🏆</DoorEmoji> : <GogoatImg src="/pokemon/img/pokemon/0673.webp" alt="고고트" />}
                    <ResultLabel $isPrize={isPrize}>{isPrize ? "능력치 2배" : "고고트"}</ResultLabel>
                  </OpenedContent>
                ) : (
                  <ClosedContent>
                    <DoorImg src="/pokemon/img/augment/montyHallDoor.png" alt={`${doorIdx + 1}번 문`} />
                  </ClosedContent>
                )}

                <DoorBadgeRow>
                  {stage === "switch" && isInitial && <StatusBadge $variant="keep">유지하기</StatusBadge>}
                  {stage === "switch" && doorIdx === otherClosedDoor && <StatusBadge $variant="switch">바꾸기</StatusBadge>}
                  {stage === "switch" && isRevealedGoat && <StatusBadge $variant="revealed">공개됨</StatusBadge>}
                  {stage === "result" && isFinal && <StatusBadge $variant={isSuccess ? "win" : "lose"}>최종 선택</StatusBadge>}
                </DoorBadgeRow>
              </DoorCard>
            );
          })}
        </DoorsGrid>
      </ContentBody>

      <ButtonGroup>
        <ActionButton type="button" $variant="back" disabled={stage !== "pick"} onClick={handleCancel}>
          뒤로가기
        </ActionButton>
        <ActionButton type="button" data-autotest={stage === "result" ? "sub-confirm" : undefined} disabled={stage !== "result"} onClick={handleConfirm}>
          확인
        </ActionButton>
      </ButtonGroup>
    </ViewContainer>
  );
};

export default AugmentMontyHallView;

const ViewContainer = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
  width: 100%;
  box-sizing: border-box;
  padding-top: 8px;
`;

const MontyHeaderArea = styled(HeaderArea)`
  margin-bottom: 4px;
`;

const MontySubTitle = styled(SubTitleText)`
  white-space: pre-line;
`;

const ContentBody = styled.div`
  flex: 1;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px 0;
  box-sizing: border-box;
`;

const DoorsGrid = styled.div`
  width: 100%;
  max-width: 560px;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;

  @media (max-width: 520px) {
    gap: 8px;
  }
`;

const DoorCard = styled.button`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  min-height: 195px;
  padding: 14px 10px;
  border-radius: 14px;
  border: 2px solid
    ${({ $isFinal, $isInitial, $isOpened, $isPrize }) =>
      $isFinal
        ? $isPrize
          ? "#facc15"
          : "#f87171"
        : $isInitial
          ? "#38bdf8"
          : $isOpened
            ? $isPrize
              ? "#eab308"
              : "#475569"
            : "rgba(244, 114, 182, 0.45)"};
  background: ${({ $isOpened, $isPrize }) =>
    $isOpened
      ? $isPrize
        ? "linear-gradient(180deg, rgba(250, 204, 21, 0.2) 0%, rgba(15, 23, 42, 0.95) 100%)"
        : "linear-gradient(180deg, rgba(51, 65, 85, 0.45) 0%, rgba(15, 23, 42, 0.95) 100%)"
      : "rgba(15, 23, 42, 0.65)"};
  color: #f8fafc;
  cursor: ${({ disabled }) => (disabled ? "default" : "pointer")};
  transition: transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease;
  outline: ${({ $isFocused }) => ($isFocused ? "3px solid #fde047" : "none")};
  outline-offset: 3px;

  &:hover:not(:disabled) {
    transform: translateY(-3px);
    box-shadow: 0 10px 22px rgba(244, 114, 182, 0.28);
  }

  @media (max-width: 520px) {
    min-height: 155px;
    padding: 10px 6px;
  }
`;

const DoorNumber = styled.span`
  font-size: 13px;
  font-weight: 700;
  color: #e2e8f0;
`;

const ClosedContent = styled.div`
  position: relative;
  width: 100%;
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 6px 0;
`;

const DoorImg = styled.img`
  width: 112px;
  height: 112px;
  object-fit: contain;
  filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.45));

  @media (max-width: 520px) {
    width: 82px;
    height: 82px;
  }
`;

const OpenedContent = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
`;

const DoorEmoji = styled.span`
  font-size: 44px;
  line-height: 1;
`;

const GogoatImg = styled.img`
  width: 68px;
  height: 68px;
  object-fit: contain;
  filter: drop-shadow(0 3px 6px rgba(0, 0, 0, 0.5));

  @media (max-width: 520px) {
    width: 52px;
    height: 52px;
  }
`;

const ResultLabel = styled.span`
  font-size: 13px;
  font-weight: 800;
  color: ${({ $isPrize }) => ($isPrize ? "#fde047" : "#cbd5e1")};
`;

const DoorBadgeRow = styled.div`
  min-height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
`;

const StatusBadge = styled.span`
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 800;
  background: ${({ $variant }) =>
    $variant === "keep"
      ? "rgba(56, 189, 248, 0.25)"
      : $variant === "switch"
        ? "rgba(250, 204, 21, 0.25)"
        : $variant === "win"
          ? "rgba(34, 197, 94, 0.3)"
          : $variant === "lose"
            ? "rgba(248, 113, 113, 0.3)"
            : "rgba(100, 116, 139, 0.35)"};
  color: ${({ $variant }) =>
    $variant === "keep"
      ? "#7dd3fc"
      : $variant === "switch"
        ? "#fde047"
        : $variant === "win"
          ? "#86efac"
          : $variant === "lose"
            ? "#fca5a5"
            : "#cbd5e1"};
`;
