import React, { useState } from "react";
import styled from "styled-components";
import { KEYBOARD_PRIORITY, useKeyboardFocus, useKeyboardLayer } from "../../util/useKeyboardLayer";

const TestOptionModal = ({ initialConfig, onStart, onClose }) => {
  const showFocus = useKeyboardFocus();
  const [difficulty, setDifficulty] = useState(initialConfig?.difficulty || "테스트");
  const [teamOption, setTeamOption] = useState(initialConfig?.teamOption || "랜덤");
  const [mayhemMode, setMayhemMode] = useState(initialConfig?.mayhemMode ?? true);
  const [autoPreset, setAutoPreset] = useState(initialConfig?.autoPreset ?? true);
  const [fullRandom, setFullRandom] = useState(initialConfig?.fullRandom ?? false);
  const [randomNpcAi, setRandomNpcAi] = useState(initialConfig?.randomNpcAi ?? false);
  const [playerHpMultiplier, setPlayerHpMultiplier] = useState(Number(initialConfig?.playerHpMultiplier || 1));
  const [tickSeconds, setTickSeconds] = useState(Number(initialConfig?.tickSeconds || 0.1));

  const difficulties = ["이지", "노말", "하드", "테스트"];
  const teamOptions = ["랜덤", "고정", "트레이드"];

  const clampHpMultiplier = (val) => {
    const num = Number(val);
    if (!Number.isFinite(num)) return 1;
    return Math.min(100, Math.max(1, Math.round(num)));
  };

  const clampTickSeconds = (val) => {
    const num = Number(val);
    if (!Number.isFinite(num)) return 0.1;
    return Math.min(5, Math.max(0.01, Math.round(num * 100) / 100));
  };

  const handleStart = () => {
    onStart?.({
      difficulty,
      teamOption,
      mayhemMode,
      autoPreset,
      fullRandom,
      randomNpcAi,
      playerHpMultiplier: clampHpMultiplier(playerHpMultiplier),
      tickSeconds: clampTickSeconds(tickSeconds),
    });
  };

  useKeyboardLayer(
    KEYBOARD_PRIORITY.OVERLAY_MODAL,
    (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose?.();
      } else if (e.key === "Enter" && document.activeElement?.tagName !== "INPUT") {
        e.preventDefault();
        handleStart();
      }
    },
    true
  );

  return (
    <ModalOverlay onClick={onClose}>
      <ModalContent onClick={(e) => e.stopPropagation()}>
        <ModalHeader>
          <ModalTitle>테스트 옵션</ModalTitle>
          <CloseIcon $isFocused={showFocus} onClick={onClose}>
            ✕
          </CloseIcon>
        </ModalHeader>

        <ModalSubTitle>난이도</ModalSubTitle>
        <DifficultyContainer>
          {difficulties.map((level) => (
            <DifficultyButton key={level} $active={difficulty === level} onClick={() => setDifficulty(level)}>
              {level}
            </DifficultyButton>
          ))}
        </DifficultyContainer>

        <ModalSubTitle>팀 옵션</ModalSubTitle>
        <DifficultyContainer>
          {teamOptions.map((opt) => (
            <DifficultyButton key={opt} $active={teamOption === opt} onClick={() => setTeamOption(opt)}>
              {opt}
            </DifficultyButton>
          ))}
        </DifficultyContainer>

        <ModalSubTitle>아수라장 모드</ModalSubTitle>
        <DifficultyContainer>
          {[
            { label: "OFF", value: false },
            { label: "ON", value: true },
          ].map((item) => (
            <DifficultyButton key={item.label} $active={Boolean(mayhemMode) === item.value} onClick={() => setMayhemMode(item.value)}>
              {item.label}
            </DifficultyButton>
          ))}
        </DifficultyContainer>

        <ModalSubTitle>테스트 자동 셋팅</ModalSubTitle>
        <DifficultyContainer>
          {[
            { label: "OFF", value: false },
            { label: "ON", value: true },
          ].map((item) => (
            <DifficultyButton
              key={item.label}
              $active={Boolean(autoPreset) === item.value}
              onClick={() => {
                setAutoPreset(item.value);
                if (item.value) setFullRandom(false);
              }}
            >
              {item.label}
            </DifficultyButton>
          ))}
        </DifficultyContainer>

        <ModalSubTitle>완전 랜덤 (포켓몬/특성/기술)</ModalSubTitle>
        <DifficultyContainer>
          {[
            { label: "OFF", value: false },
            { label: "ON", value: true },
          ].map((item) => (
            <DifficultyButton
              key={item.label}
              $active={Boolean(fullRandom) === item.value}
              onClick={() => {
                setFullRandom(item.value);
                if (item.value) setAutoPreset(false);
              }}
            >
              {item.label}
            </DifficultyButton>
          ))}
        </DifficultyContainer>

        <ModalSubTitle>NPC AI 랜덤</ModalSubTitle>
        <DifficultyContainer>
          {[
            { label: "OFF", value: false },
            { label: "ON", value: true },
          ].map((item) => (
            <DifficultyButton key={item.label} $active={Boolean(randomNpcAi) === item.value} onClick={() => setRandomNpcAi(item.value)}>
              {item.label}
            </DifficultyButton>
          ))}
        </DifficultyContainer>

        <SettingRow>
          <SettingHeader>
            <ModalSubTitle>아군 HP 배율</ModalSubTitle>
            <NumberWrap>
              <NumberInput
                type="number"
                min={1}
                max={100}
                step={1}
                value={playerHpMultiplier}
                onChange={(e) => setPlayerHpMultiplier(e.target.value)}
                onBlur={(e) => setPlayerHpMultiplier(clampHpMultiplier(e.target.value))}
              />
              <UnitText>배</UnitText>
            </NumberWrap>
          </SettingHeader>
          <RangeInput
            type="range"
            min={1}
            max={100}
            step={1}
            value={clampHpMultiplier(playerHpMultiplier)}
            onChange={(e) => setPlayerHpMultiplier(Number(e.target.value))}
          />
          <PresetRow>
            {[1, 5, 10, 50, 100].map((v) => (
              <PresetBtn key={v} type="button" $active={clampHpMultiplier(playerHpMultiplier) === v} onClick={() => setPlayerHpMultiplier(v)}>
                {v}배
              </PresetBtn>
            ))}
          </PresetRow>
        </SettingRow>

        <SettingRow>
          <SettingHeader>
            <ModalSubTitle>테스트 행동 간격</ModalSubTitle>
            <NumberWrap>
              <NumberInput
                type="number"
                min={0.01}
                max={5}
                step={0.01}
                value={tickSeconds}
                onChange={(e) => setTickSeconds(e.target.value)}
                onBlur={(e) => setTickSeconds(clampTickSeconds(e.target.value))}
              />
              <UnitText>초</UnitText>
            </NumberWrap>
          </SettingHeader>
          <RangeInput
            type="range"
            min={0.01}
            max={5}
            step={0.01}
            value={clampTickSeconds(tickSeconds)}
            onChange={(e) => setTickSeconds(Number(e.target.value))}
          />
          <PresetRow>
            {[0.01, 0.05, 0.1, 0.5, 1, 5].map((v) => (
              <PresetBtn key={v} type="button" $active={clampTickSeconds(tickSeconds) === v} onClick={() => setTickSeconds(v)}>
                {v}초
              </PresetBtn>
            ))}
          </PresetRow>
        </SettingRow>

        <StartButton type="button" onClick={handleStart}>
          테스트 시작
        </StartButton>
      </ModalContent>
    </ModalOverlay>
  );
};

export default TestOptionModal;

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
  width: 340px;
  max-width: 92%;
  max-height: 88vh;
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

const CloseIcon = styled.div`
  cursor: pointer;
  font-size: 1.2rem;
  color: #aaa;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;

  &:hover {
    color: #666;
  }
`;

const DifficultyContainer = styled.div`
  display: flex;
  gap: 8px;
  margin-top: 8px;
  margin-bottom: 14px;
`;

const DifficultyButton = styled.div`
  flex: 1;
  text-align: center;
  padding: 9px 0;
  border: 1px solid ${(props) => (props.$active ? "#4caf50" : "#ccc")};
  background-color: ${(props) => (props.$active ? "#4caf50" : "#fff")};
  color: ${(props) => (props.$active ? "#fff" : "#333")};
  border-radius: 6px;
  cursor: pointer;
  font-weight: ${(props) => (props.$active ? "bold" : "normal")};
  font-size: 0.9rem;

  &:hover {
    background-color: ${(props) => (props.$active ? "#4caf50" : "#f5f5f5")};
  }
`;

const SettingRow = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 14px;
  padding: 10px 12px;
  background: #f9f9f9;
  border: 1px solid #ececec;
  border-radius: 8px;
`;

const SettingHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
`;

const NumberWrap = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
`;

const NumberInput = styled.input`
  width: 60px;
  padding: 4px 6px;
  border: 1px solid #ccc;
  border-radius: 6px;
  font-family: inherit;
  font-size: 0.9rem;
  font-weight: bold;
  text-align: right;
  color: #222;
  background: #fff;
`;

const UnitText = styled.span`
  font-size: 0.85rem;
  color: #555;
  font-weight: bold;
`;

const RangeInput = styled.input`
  width: 100%;
  accent-color: #4caf50;
  cursor: pointer;
`;

const PresetRow = styled.div`
  display: flex;
  gap: 5px;
`;

const PresetBtn = styled.button`
  flex: 1;
  padding: 4px 0;
  border-radius: 5px;
  border: 1px solid ${(props) => (props.$active ? "#4caf50" : "#d4d4d4")};
  background: ${(props) => (props.$active ? "#4caf50" : "#fff")};
  color: ${(props) => (props.$active ? "#fff" : "#444")};
  font-family: inherit;
  font-size: 0.78rem;
  font-weight: ${(props) => (props.$active ? "bold" : "normal")};
  cursor: pointer;

  &:hover {
    background: ${(props) => (props.$active ? "#4caf50" : "#f1f5f9")};
  }
`;

const StartButton = styled.button`
  width: 100%;
  margin-top: 2px;
  padding: 11px 0;
  border: none;
  border-radius: 8px;
  background-color: #4caf50;
  color: #fff;
  font-family: inherit;
  font-size: 0.98rem;
  font-weight: bold;
  cursor: pointer;

  &:hover {
    background-color: #43a047;
  }
`;
