import React, { useState } from "react";
import styled from "styled-components";
import { KEYBOARD_PRIORITY, useKeyboardFocus, useKeyboardLayer } from "../../util/useKeyboardLayer";

const DEFAULT_DESCRIPTION = "게임의 난이도 및 옵션을 설정할 수 있습니다.";

const OPTION_DESCRIPTIONS = {
  이지: "매 라운드 적의 모든 능력치가 0.1배 증가합니다. (아수라장 기본 증강 3칸)",
  노말: "매 라운드 적의 모든 능력치가 0.2배 증가합니다. (아수라장 기본 증강 4칸)",
  하드: "매 라운드 적의 모든 능력치가 0.3배 증가합니다. (아수라장 기본 증강 5칸)",
  랜덤: "매 라운드 팀 엔트리가 랜덤하게 바뀝니다.",
  고정: "팀 엔트리가 바뀌지 않습니다.",
  트레이드: "매 라운드마다 상대 팀 엔트리에서 한명을 교환할 수 있습니다.",
  아수라장: `매 라운드 증강을 획득할 수 있습니다.`,
  OFF: `아수라장 모드가 비활성화됩니다.`,
};

const GameOptionModal = ({ difficulty, setDifficulty, teamOption, setTeamOption, mayhemMode, setMayhemMode, onClose }) => {
  const showFocus = useKeyboardFocus();
  const [description, setDescription] = useState(DEFAULT_DESCRIPTION);
  const [isMayhemInfoOpen, setIsMayhemInfoOpen] = useState(false);
  const [focusPos, setFocusPos] = useState({ row: 1, col: 0 }); // row 0: close, 1: difficulty, 2: teamOption, 3: mayhem

  const difficulties = ["이지", "노말", "하드"];
  const teamOptions = ["랜덤", "고정", "트레이드"];

  const handleDifficultySelect = (level) => {
    setDifficulty(level);
    setDescription(OPTION_DESCRIPTIONS[level] || DEFAULT_DESCRIPTION);
  };

  const handleTeamOptionSelect = (opt) => {
    setTeamOption(opt);
    setDescription(OPTION_DESCRIPTIONS[opt] || DEFAULT_DESCRIPTION);
  };

  const handleMayhemSelect = (value) => {
    setMayhemMode?.(value);
    setDescription(value ? OPTION_DESCRIPTIONS.아수라장 : OPTION_DESCRIPTIONS.OFF);
  };

  useKeyboardLayer(
    KEYBOARD_PRIORITY.OVERLAY_MODAL,
    (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (isMayhemInfoOpen) {
          setIsMayhemInfoOpen(false);
        } else {
          onClose?.();
        }
        return;
      }

      if (isMayhemInfoOpen) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setIsMayhemInfoOpen(false);
        }
        return;
      }

      const maxColByRow = { 0: 0, 1: 2, 2: 2, 3: 2 };
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setFocusPos((prev) => {
          const nextRow = Math.max(0, prev.row - 1);
          return { row: nextRow, col: Math.min(prev.col, maxColByRow[nextRow]) };
        });
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setFocusPos((prev) => {
          const nextRow = Math.min(3, prev.row + 1);
          return { row: nextRow, col: Math.min(prev.col, maxColByRow[nextRow]) };
        });
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setFocusPos((prev) => ({ ...prev, col: Math.max(0, prev.col - 1) }));
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setFocusPos((prev) => ({ ...prev, col: Math.min(maxColByRow[prev.row], prev.col + 1) }));
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (focusPos.row === 0) {
          onClose?.();
        } else if (focusPos.row === 1) {
          handleDifficultySelect(difficulties[focusPos.col]);
        } else if (focusPos.row === 2) {
          handleTeamOptionSelect(teamOptions[focusPos.col]);
        } else if (focusPos.row === 3) {
          if (focusPos.col === 2) setIsMayhemInfoOpen(true);
          else handleMayhemSelect(focusPos.col === 1);
        }
      }
    },
    true
  );

  return (
    <ModalOverlay onClick={onClose}>
      <ModalContent onClick={(e) => e.stopPropagation()}>
        <ModalHeader>
          <ModalTitle>게임 옵션</ModalTitle>
          <CloseIcon $isFocused={showFocus && focusPos.row === 0} onClick={onClose}>
            ✕
          </CloseIcon>
        </ModalHeader>

        <ModalSubTitle>난이도</ModalSubTitle>
        <DifficultyContainer>
          {difficulties.map((level, idx) => (
            <DifficultyButton key={level} $active={difficulty === level} $isFocused={showFocus && focusPos.row === 1 && focusPos.col === idx} onClick={() => handleDifficultySelect(level)}>
              {level}
            </DifficultyButton>
          ))}
        </DifficultyContainer>

        <ModalSubTitle>팀 옵션</ModalSubTitle>
        <DifficultyContainer>
          {teamOptions.map((opt, idx) => (
            <DifficultyButton key={opt} $active={teamOption === opt} $isFocused={showFocus && focusPos.row === 2 && focusPos.col === idx} onClick={() => handleTeamOptionSelect(opt)}>
              {opt}
            </DifficultyButton>
          ))}
        </DifficultyContainer>

        <SubTitleRow>
          <ModalSubTitle>아수라장 모드</ModalSubTitle>
          <HelpCircleButton
            type="button"
            $isFocused={showFocus && focusPos.row === 3 && focusPos.col === 2}
            onClick={(e) => {
              e.stopPropagation();
              setIsMayhemInfoOpen(true);
            }}
            aria-label="아수라장 모드 설명 보기"
            title="아수라장 모드 설명"
          >
            ?
          </HelpCircleButton>
        </SubTitleRow>
        <DifficultyContainer>
          {[
            { label: "OFF", value: false },
            { label: "ON", value: true },
          ].map((item, idx) => (
            <DifficultyButton key={item.label} $active={Boolean(mayhemMode) === item.value} $isFocused={showFocus && focusPos.row === 3 && focusPos.col === idx} onClick={() => handleMayhemSelect(item.value)}>
              {item.label}
            </DifficultyButton>
          ))}
        </DifficultyContainer>

        <OptionDescription>{description}</OptionDescription>
      </ModalContent>

      {isMayhemInfoOpen && (
        <InfoModalOverlay
          onClick={(e) => {
            e.stopPropagation();
            setIsMayhemInfoOpen(false);
          }}
        >
          <InfoModalContent onClick={(e) => e.stopPropagation()}>
            <ModalHeader>
              <ModalTitle>아수라장 모드 안내</ModalTitle>
              <CloseIcon onClick={() => setIsMayhemInfoOpen(false)}>✕</CloseIcon>
            </ModalHeader>
            <InfoList>
              <InfoItem>
                <InfoGuideImage src={`${process.env.PUBLIC_URL}/img/ui/mayhem_augment.jpg`} alt="아수라장 모드 증강 선택 예시" />
                <strong>증강</strong> : 배틀 시작 시 한 번, 적을 쓰러뜨리면 또 한 번 랜덤한 증강을 얻습니다.
                <br />
                증강의 최대 개수는 난이도별 <strong>이지 3개, 노말 4개, 하드 5개</strong>입니다.
              </InfoItem>
              <InfoItem>
                <InfoGuideImage src={`${process.env.PUBLIC_URL}/img/ui/mayhem_synergy.jpg`} alt="아수라장 모드 시너지 상세정보 예시" />
                <strong>시너지</strong> : 특정 증강을 일정 개수 이상 모으면 시너지 버프가 발동됩니다.
              </InfoItem>
              <InfoItem>
                <InfoGuideImage src={`${process.env.PUBLIC_URL}/img/ui/mayhem_carryover.jpg`} alt="아수라장 모드 다음 라운드 증강 계승 예시" />
                <strong>계승</strong> : <strong>해당 라운드 × 3</strong>의 포인트를 얻습니다. 해당 한도 내에서 원하는 증강을 지닌 채 다음 라운드로 넘어갈 수 있습니다.
              </InfoItem>
            </InfoList>
            <InfoConfirmButton type="button" onClick={() => setIsMayhemInfoOpen(false)}>
              확인
            </InfoConfirmButton>
          </InfoModalContent>
        </InfoModalOverlay>
      )}
    </ModalOverlay>
  );
};

export default GameOptionModal;

const ModalOverlay = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.4);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 999;
`;

const ModalContent = styled.div`
  background: white;
  padding: 20px;
  border-radius: 12px;
  width: 320px;
  max-width: 90%;
  max-height: 85vh;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
`;

const ModalHeader = styled.div`
  display: flex;
  align-items: center;
  margin-bottom: 15px;
`;

const ModalTitle = styled.h3`
  margin: 0;
  font-size: 1.1rem;
  margin-right: auto;
`;

const ModalSubTitle = styled.div`
  font-size: 0.95rem;
  font-weight: bold;
  color: #555;
`;

const SubTitleRow = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
`;

const HelpCircleButton = styled.button`
  width: 19px;
  height: 19px;
  padding: 0;
  border-radius: 50%;
  border: 1px solid #bbb;
  background: #f5f5f5;
  color: #555;
  font-size: 0.74rem;
  font-weight: bold;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.15s ease;
  outline: ${({ $isFocused }) => ($isFocused ? "2px solid #f59e0b" : "none")};
  outline-offset: 2px;

  &:hover {
    border-color: #4caf50;
    background: #4caf50;
    color: #fff;
  }
`;

const InfoModalOverlay = styled(ModalOverlay)`
  z-index: 1050;
`;

const InfoModalContent = styled(ModalContent)`
  width: 440px;
  max-width: 92vw;
  max-height: 68vh;
`;

const InfoList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 16px;
`;

const InfoItem = styled.div`
  background-color: #f9f9f9;
  border: 1px solid #ececec;
  border-radius: 6px;
  padding: 10px 12px;
  color: #444;
  font-size: 0.85rem;
  line-height: 1.48;
  word-break: keep-all;
`;

const InfoGuideImage = styled.img`
  display: block;
  width: 100%;
  height: auto;
  margin-bottom: 8px;
  border-radius: 6px;
  border: 1px solid #e2e8f0;
`;

const InfoConfirmButton = styled.button`
  width: 100%;
  padding: 10px 0;
  border: none;
  border-radius: 6px;
  background-color: #4caf50;
  color: #fff;
  font-size: 0.92rem;
  font-weight: bold;
  cursor: pointer;

  &:hover {
    background-color: #43a047;
  }
`;

const CloseIcon = styled.div`
  cursor: pointer;
  font-size: 1.2rem;
  color: #aaa;
  display: flex;
  align-items: center;
  justify-content: center;
  outline: ${({ $isFocused }) => ($isFocused ? "2px solid #f59e0b" : "none")};
  border-radius: 4px;

  &:hover {
    color: #666;
  }
`;

const DifficultyContainer = styled.div`
  display: flex;
  gap: 10px;
  margin-top: 8px;
  margin-bottom: 16px;
`;

const DifficultyButton = styled.div`
  flex: 1;
  text-align: center;
  padding: 10px 0;
  border: 1px solid ${(props) => (props.$active ? "#4caf50" : "#ccc")};
  background-color: ${(props) => (props.$active ? "#4caf50" : "#fff")};
  color: ${(props) => (props.$active ? "#fff" : "#333")};
  border-radius: 6px;
  cursor: pointer;
  font-weight: ${(props) => (props.$active ? "bold" : "normal")};
  box-shadow: ${(props) => (props.$isFocused ? "0 0 0 2px #f59e0b" : "none")};

  &:hover {
    background-color: ${(props) => (props.$active ? "#4caf50" : "#f5f5f5")};
  }
`;

const OptionDescription = styled.div`
  background-color: #f9f9f9;
  padding: 15px;
  border-radius: 6px;
  color: #666;
  font-size: 0.9rem;
  line-height: 1.5;
  min-height: 48px;
  display: flex;
  align-items: center;
  white-space: pre-line;
  word-break: keep-all;
`;
