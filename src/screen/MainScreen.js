import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import styled, { createGlobalStyle, keyframes } from "styled-components";
import { useRecoilState } from "recoil";
import { defaultOption } from "../config/defaultOption";
import { testmode, subscribeTestMode, autoTestConfig, setAutoTestConfig, setAutoTestActive, getAutoTestPresetTeams, getAutoTestFullRandomTeams } from "../config/testMode";
import { gameOptionState } from "../store/recoilState";
import { getRandomTeam } from "../calc/randomTeam";
import FeedbackModal from "../component/mainScreen/FeedbackModal";
import ReleaseNotesModal from "../component/mainScreen/ReleaseNotesModal";
import GameOptionModal from "../component/customScreen/GameOptionModal";
import TestOptionModal from "../component/mainScreen/TestOptionModal";
import { CURRENT_RELEASE } from "../config/releaseNotes";
import { parseBattleSave } from "../util/battleSave";
import { KEYBOARD_PRIORITY, useKeyboardFocus, useKeyboardLayer } from "../util/useKeyboardLayer";

const MainScreen = () => {
  const showFocus = useKeyboardFocus();
  const navigate = useNavigate();
  const [gameOption, setGameOption] = useRecoilState(gameOptionState);
  const [isTestMode, setIsTestMode] = useState(testmode);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [isOptionModalOpen, setIsOptionModalOpen] = useState(false);
  const [isTestModalOpen, setIsTestModalOpen] = useState(false);
  const [isReleaseOpen, setIsReleaseOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const saveFileInput = useRef(null);
  const [hostIp, setHostIp] = useState(() => {
    if (
      typeof window !== "undefined" &&
      window.location.hostname &&
      window.location.hostname !== "localhost" &&
      window.location.hostname !== "127.0.0.1"
    ) {
      return window.location.hostname;
    }
    return "";
  });

  useEffect(() => {
    setIsTestMode(testmode);
    return subscribeTestMode(({ testmode: nextTestMode }) => {
      setIsTestMode(nextTestMode);
    });
  }, []);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      (window.location.hostname === "localhost" ||
        window.location.hostname === "127.0.0.1")
    ) {
      fetch("/__local_ip")
        .then((res) => res.json())
        .then((data) => {
          if (data?.ip) {
            setHostIp(data.ip);
          }
        })
        .catch(() => {});
    }
  }, []);

  const port =
    (typeof window !== "undefined" && window.location.port) || "3000";
  const qrUrl = hostIp ? `http://${hostIp}:${port}/pokemon` : "";
  const qrImageUrl = qrUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(qrUrl)}`
    : "";

  const handleQuickStart = () => {
    const team1 = getRandomTeam(3);
    const team2 = getRandomTeam(3);
    navigate("/battle", {
      state: {
        team1,
        team2,
        isNew: true,
        difficulty: gameOption.difficulty,
        teamOption: gameOption.teamOption,
        round: defaultOption.round,
        mayhemMode: gameOption.mayhemMode,
      },
    });
  };

  const handleStartAutoTest = (config) => {
    const nextConfig = {
      difficulty: config.difficulty,
      teamOption: config.teamOption,
      mayhemMode: config.mayhemMode,
      autoPreset: Boolean(config.autoPreset),
      fullRandom: Boolean(config.fullRandom),
      randomNpcAi: Boolean(config.randomNpcAi),
      playerHpMultiplier: config.playerHpMultiplier,
      tickSeconds: config.tickSeconds,
    };
    setAutoTestConfig(nextConfig);
    setAutoTestActive(true);
    setIsTestModalOpen(false);
    const presetTeams = nextConfig.fullRandom ? getAutoTestFullRandomTeams() : nextConfig.autoPreset ? getAutoTestPresetTeams() : null;
    const team1 = presetTeams ? presetTeams.team1 : getRandomTeam(3);
    const team2 = presetTeams ? presetTeams.team2 : getRandomTeam(3);
    navigate("/battle", {
      state: {
        team1,
        team2,
        isNew: true,
        difficulty: nextConfig.difficulty,
        teamOption: nextConfig.teamOption,
        mayhemMode: nextConfig.mayhemMode,
        autoPreset: nextConfig.autoPreset,
        fullRandom: nextConfig.fullRandom,
        playerHpMultiplier: nextConfig.playerHpMultiplier,
        autoTestTickSeconds: nextConfig.tickSeconds,
        round: defaultOption.round,
        autoTest: true,
      },
    });
  };

  const handleLoadSave = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".txt")) {
      window.alert("txt 저장 파일을 선택해 주세요.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const savedGame = parseBattleSave(String(reader.result || ""));
        const routeState =
          savedGame.version === 2
            ? {
                ...savedGame.routeState,
                team2: getRandomTeam(3),
                isNew: true,
              }
            : {
                ...savedGame.routeState,
                round: savedGame.round || savedGame.routeState.round,
                savedGame,
              };
        navigate("/battle", {
          state: routeState,
        });
      } catch (error) {
        window.alert(`불러오기에 실패했습니다: ${error.message}`);
      }
    };
    reader.onerror = () => {
      window.alert("저장 파일을 읽지 못했습니다.");
    };
    reader.readAsText(file);
  };

  useKeyboardLayer(
    KEYBOARD_PRIORITY.BATTLE_BASE,
    (e) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setFocusedIndex((prev) => (prev === 1 ? 0 : prev === 3 ? 2 : prev));
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setFocusedIndex((prev) => (prev === 0 ? 1 : prev === 2 ? 3 : prev));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setFocusedIndex((prev) => (prev === 4 ? 3 : prev >= 2 ? prev - 2 : prev));
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setFocusedIndex((prev) => (prev < 2 ? prev + 2 : prev < 4 ? 4 : prev));
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (focusedIndex === 0) handleQuickStart();
        else if (focusedIndex === 1) navigate("/custom");
        else if (focusedIndex === 2) saveFileInput.current?.click();
        else if (focusedIndex === 3) setIsOptionModalOpen(true);
        else if (focusedIndex === 4) setIsFeedbackOpen(true);
      }
    },
    Boolean(!isFeedbackOpen && !isOptionModalOpen && !isReleaseOpen && !isTestModalOpen),
  );

  return (
    <>
      <GlobalStyle />
      <BackgroundWrapper>
        <PokeballBackground />
        <Container>
          <TitleWrapper>
            <Title>
              포켓몬 배틀
              <br className="mobile-break" /> 시뮬레이터
            </Title>
          </TitleWrapper>
          <MenuContainer>
            <MenuButton $isFocused={showFocus && focusedIndex === 0} onMouseEnter={() => setFocusedIndex(0)} onClick={handleQuickStart}>
              <IconWrapper>
                <PokeballIcon />
              </IconWrapper>
              빠른시작
            </MenuButton>
            <MenuButton $isFocused={showFocus && focusedIndex === 1} onMouseEnter={() => setFocusedIndex(1)} onClick={() => navigate("/custom")}>
              <IconWrapper>
                <PokeballIcon />
              </IconWrapper>
              팀엔트리
            </MenuButton>
            <MenuButton $isFocused={showFocus && focusedIndex === 2} onMouseEnter={() => setFocusedIndex(2)} onClick={() => saveFileInput.current?.click()}>
              <IconWrapper>
                <PokeballIcon />
              </IconWrapper>
              불러오기
            </MenuButton>
            <MenuButton $isFocused={showFocus && focusedIndex === 3} onMouseEnter={() => setFocusedIndex(3)} onClick={() => setIsOptionModalOpen(true)}>
              <IconWrapper>
                <PokeballIcon />
              </IconWrapper>
              게임옵션
            </MenuButton>
            <input
              ref={saveFileInput}
              type="file"
              accept=".txt,text/plain"
              style={{ display: "none" }}
              onChange={handleLoadSave}
            />
          </MenuContainer>
        </Container>
        {isTestMode && qrUrl && (
          <QrContainer data-testid="testmode-qr">
            <QrImageWrapper href={qrUrl} target="_blank" rel="noopener noreferrer" title={qrUrl}>
              <QrImage src={qrImageUrl} alt="모바일 접속 QR" />
            </QrImageWrapper>
          </QrContainer>
        )}
        <FeedbackButtonContainer>
          <FeedbackImageButton
            type="button"
            $isFocused={showFocus && focusedIndex === 4}
            onMouseEnter={() => setFocusedIndex(4)}
            onClick={() => setIsFeedbackOpen(true)}
            aria-label="게시판 열기"
            title="게시판"
          >
            <FeedbackButtonImg src="/pokemon/img/ui/feedback_mailbox.png" alt="피드백환영" />
          </FeedbackImageButton>
        </FeedbackButtonContainer>
        {isTestMode && (
          <TestTopLeftContainer>
            <TestTopLeftButton type="button" onClick={() => setIsTestModalOpen(true)}>
              테스트
            </TestTopLeftButton>
          </TestTopLeftContainer>
        )}
        <ReleaseVersionContainer>
          <ReleaseVersionButton type="button" onClick={() => setIsReleaseOpen(true)} title="릴리즈 노트 보기">
            {CURRENT_RELEASE?.version}
          </ReleaseVersionButton>
        </ReleaseVersionContainer>
        {isFeedbackOpen && <FeedbackModal onClose={() => setIsFeedbackOpen(false)} />}
        {isReleaseOpen && <ReleaseNotesModal onClose={() => setIsReleaseOpen(false)} />}
        {isOptionModalOpen && (
          <GameOptionModal
            difficulty={gameOption.difficulty}
            setDifficulty={(level) => setGameOption((prev) => ({ ...prev, difficulty: level }))}
            teamOption={gameOption.teamOption}
            setTeamOption={(opt) => setGameOption((prev) => ({ ...prev, teamOption: opt }))}
            mayhemMode={gameOption.mayhemMode}
            setMayhemMode={(val) => setGameOption((prev) => ({ ...prev, mayhemMode: val }))}
            onClose={() => setIsOptionModalOpen(false)}
          />
        )}
        {isTestMode && isTestModalOpen && (
          <TestOptionModal
            initialConfig={autoTestConfig}
            onStart={handleStartAutoTest}
            onClose={() => setIsTestModalOpen(false)}
          />
        )}
      </BackgroundWrapper>
    </>
  );
};

export default MainScreen;

// --- Keyframes ---
const bgMove = keyframes`
  0% { background-position: 0% 50%; }
  50% { background-position: 100% 50%; }
  100% { background-position: 0% 50%; }
`;

const float = keyframes`
  0% { transform: translateY(0px); }
  50% { transform: translateY(-10px); }
  100% { transform: translateY(0px); }
`;

const spin = keyframes`
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
`;

// --- Global Style ---
const GlobalStyle = createGlobalStyle`
  @font-face {
    font-family: "CustomFont";
    src: url("/pokemon/font/esamanru Medium.ttf") format("truetype");
  }
  body {
    margin: 0;
    padding: 0;
    overflow-x: hidden;
    overflow-y: auto;
    font-family: "CustomFont", sans-serif;
  }
`;

// --- Styled Components ---
const BackgroundWrapper = styled.div`
  position: relative;
  width: 100vw;
  min-height: 100vh;
  min-height: 100dvh;
  /* 기존 그라데이션 배경을 유지하면서 */
  background: linear-gradient(-45deg, #2b5876, #4e4376, #141e30, #243b55);
  background-size: 400% 400%;
  animation: ${bgMove} 15s ease infinite;
  display: flex;
  flex-direction: column;
  overflow-x: hidden;
  overflow-y: auto;
  box-sizing: border-box;
  padding: 2rem 0; /* 상하 여백 보장 */

  @media (max-width: 768px) {
    /* 모바일 브라우저 하단 배너를 스크롤해서 숨길 수 있도록 최소 높이를 살짝 키움 */
    min-height: calc(100vh + 20px);
    min-height: calc(100dvh + 20px);
    padding-bottom: 0;
  }

  /* main.png를 반투명하게 깔아주는 가상 요소 */
  &::before {
    content: "";
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background-image: url("/pokemon/img/background/main.png");
    background-size: cover;
    background-position: center;
    background-repeat: no-repeat;
    opacity: 0.4; /* 반투명 조절 */
    z-index: 0;
    pointer-events: none;
  }
`;

const PokeballBackground = styled.div`
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 80vw;
  height: 80vw;
  max-width: 800px;
  max-height: 800px;
  border-radius: 50%;
  border: 40px solid rgba(255, 255, 255, 0.05);
  background: transparent;
  z-index: 0;
  pointer-events: none;

  &::before {
    content: "";
    position: absolute;
    top: 50%;
    left: 0;
    width: 100%;
    height: 40px;
    background: rgba(255, 255, 255, 0.05);
    transform: translateY(-50%);
  }

  &::after {
    content: "";
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: 150px;
    height: 150px;
    border-radius: 50%;
    border: 40px solid rgba(255, 255, 255, 0.05);
    background: transparent;
  }
`;

const Container = styled.div`
  position: relative;
  z-index: 1;
  margin: auto; /* 내용이 적을 때는 정중앙 배치, 길어지면 위에서부터 스크롤되도록 보장 */
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  background: rgba(255, 255, 255, 0.03);
  backdrop-filter: blur(12px);
  padding: 4rem 6rem;
  border-radius: 20px;
  box-shadow: 0 8px 32px 0 rgba(0, 0, 0, 0.5);
  border: 1px solid rgba(255, 255, 255, 0.18);
  /* 타이틀이 2줄로 접히는 구간(1100px 이하)에서 컨테이너가 글씨 길이에 맞춰 
     정사각형처럼 좁아지지 않도록 너비를 강제로 넓혀줍니다 */
  @media (max-width: 1100px) {
    padding: 3.5rem 4rem;
    width: 85vw;
    max-width: 700px;
  }
  @media (max-width: 768px) {
    width: 90%;
    max-width: 400px;
    border-radius: 20px;
    padding: 3.5rem 1.5rem;\n    transform: translateY(-4vh);
    box-sizing: border-box;
    border: 1px solid rgba(255, 255, 255, 0.18);
  }
`;

const TitleWrapper = styled.div`
  text-align: center;
  margin-bottom: 3rem;
  width: 100%;
  animation: ${float} 4s ease-in-out infinite;

  @media (max-width: 768px) {
    margin-bottom: 2.7rem;
  }
`;

const Title = styled.h1`
  font-size: 4.1rem;
  margin: 0;
  color: #ffcb05; /* Pokemon Yellow */
  -webkit-text-stroke: 2px #3b4cca; /* Pokemon Blue */
  text-shadow:
    4px 4px 0 #3b4cca,
    8px 8px 12px rgba(0, 0, 0, 0.6);
  letter-spacing: 2px;
  line-height: 1.25;
  white-space: nowrap;

  br.mobile-break {
    display: none;
  }

  @media (max-width: 1100px) {
    br.mobile-break {
      display: block;
    }
    white-space: normal;
  }

  @media (max-width: 768px) {
    font-size: 3.6rem;
  }

  @media (max-width: 480px) {
    font-size: 2.64rem;
    -webkit-text-stroke: 1.5px #3b4cca;
    text-shadow:
      3px 3px 0 #3b4cca,
      6px 6px 10px rgba(0, 0, 0, 0.6);
  }
`;

const Subtitle = styled.h2`
  font-size: 1.5rem;
  margin: 10px 0 0 0;
  color: white;
  letter-spacing: 5px;
  text-transform: uppercase;
  text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.8);
`;

const MenuContainer = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.25rem;
  width: 100%;
  max-width: 680px;

  @media (max-width: 768px) {
    gap: 0.8rem;
  }
`;

const IconWrapper = styled.div`
  display: flex;
  justify-content: center;
  align-items: center;
  margin-right: 12px;
  transition: transform 0.3s ease;

  @media (max-width: 768px) {
    margin-right: 7px;
  }
`;

const PokeballIcon = styled.div`
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 2px solid currentColor;
  position: relative;
  background: linear-gradient(to bottom, currentColor 50%, transparent 50%);

  &::before {
    content: "";
    position: absolute;
    top: 50%;
    left: -2px;
    right: -2px;
    height: 2px;
    background: currentColor;
    transform: translateY(-50%);
  }

  &::after {
    content: "";
    position: absolute;
    top: 50%;
    left: 50%;
    width: 6px;
    height: 6px;
    border-radius: 50%;
    border: 2px solid currentColor;
    background: white; /* inside is always solid */
    transform: translate(-50%, -50%);
  }

  @media (max-width: 768px) {
    width: 17px;
    height: 17px;

    &::after {
      width: 4.3px;
      height: 4.3px;
    }
  }
`;

const MenuButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.2rem 1.5rem;
  font-size: 1.35rem;
  font-family: inherit;
  color: #333;
  background: white;
  border: none;
  border-radius: 50px;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1);
  box-shadow:
    0 4px 6px rgba(0, 0, 0, 0.2),
    inset 0 -4px 0 rgba(0, 0, 0, 0.1);
  font-weight: bold;

  ${({ $isFocused }) =>
    $isFocused &&
    `
    background: #ffcb05;
    color: #3b4cca;
    transform: translateY(-4px);
    box-shadow: 0 0 0 3px #fde047, 0 8px 15px rgba(0, 0, 0, 0.3);
  `}

  @media (max-width: 768px) {
    padding: 0.8rem 0.6rem;
    font-size: 0.92rem;
  }

  &:hover:not(:disabled) {
    background: #ffcb05;
    color: #3b4cca;
    transform: translateY(-4px);
    box-shadow:
      0 8px 15px rgba(0, 0, 0, 0.3),
      inset 0 -4px 0 rgba(0, 0, 0, 0.1);

    ${IconWrapper} {
      animation: ${spin} 1s linear infinite;
    }
  }

  &:active:not(:disabled) {
    transform: translateY(0px);
    box-shadow:
      0 2px 4px rgba(0, 0, 0, 0.2),
      inset 0 -2px 0 rgba(0, 0, 0, 0.1);
  }

  &:disabled {
    background: rgba(255, 255, 255, 0.4);
    color: rgba(0, 0, 0, 0.4);
    cursor: not-allowed;
    box-shadow: none;

    ${PokeballIcon} {
      border-color: rgba(0, 0, 0, 0.4);
      background: linear-gradient(to bottom, rgba(0, 0, 0, 0.4) 50%, transparent 50%);
    }
    ${PokeballIcon}::before {
      background: rgba(0, 0, 0, 0.4);
    }
    ${PokeballIcon}::after {
      border-color: rgba(0, 0, 0, 0.4);
      background: rgba(255, 255, 255, 0.2);
    }
  }
`;

const QrContainer = styled.div`
  position: fixed;
  left: 16px;
  bottom: 16px;
  z-index: 10;
  display: flex;
  flex-direction: column;
  align-items: center;
`;

const QrImageWrapper = styled.a`
  display: inline-flex;
  padding: 5px;
  background: white;
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35);
  transition: transform 0.2s ease;

  &:hover {
    transform: scale(1.06);
  }
`;

const QrImage = styled.img`
  width: 56px;
  height: 56px;
  display: block;

  @media (max-width: 768px) {
    width: 48px;
    height: 48px;
  }
`;

const FeedbackButtonContainer = styled.div`
  position: fixed;
  right: 18px;
  bottom: 16px;
  z-index: 10;
`;

const FeedbackImageButton = styled.button`
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.2s ease, filter 0.2s ease;
  filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.35));
  outline: ${({ $isFocused }) => ($isFocused ? "3px solid #fde047" : "none")};
  border-radius: 12px;

  &:hover {
    transform: translateY(-3px) scale(1.06);
    filter: drop-shadow(0 8px 16px rgba(0, 0, 0, 0.45));
  }

  &:active {
    transform: scale(0.97);
  }
`;

const FeedbackButtonImg = styled.img`
  width: 92px;
  height: auto;
  display: block;

  @media (max-width: 768px) {
    width: 74px;
  }
`;

const TestTopLeftContainer = styled.div`
  position: fixed;
  top: 18px;
  left: 20px;
  z-index: 20;

  @media (max-width: 768px) {
    top: 14px;
    left: 14px;
  }
`;

const TestTopLeftButton = styled.button`
  padding: 7px 14px;
  border-radius: 999px;
  border: 1px solid rgba(52, 211, 153, 0.55);
  background: rgba(6, 78, 59, 0.72);
  backdrop-filter: blur(8px);
  color: #a7f3d0;
  font-family: inherit;
  font-size: 0.85rem;
  font-weight: 700;
  letter-spacing: 0.4px;
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.3);
  transition: background 0.15s ease, border-color 0.15s ease, transform 0.15s ease;

  &:hover {
    background: rgba(16, 185, 129, 0.38);
    border-color: rgba(110, 231, 183, 0.85);
    color: #ffffff;
    transform: translateY(-1px);
  }

  &:active {
    transform: scale(0.97);
  }
`;

const ReleaseVersionContainer = styled.div`
  position: fixed;
  top: 18px;
  right: 20px;
  z-index: 20;

  @media (max-width: 768px) {
    top: 14px;
    right: 14px;
  }
`;

const ReleaseVersionButton = styled.button`
  padding: 7px 14px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.22);
  background: rgba(15, 23, 42, 0.58);
  backdrop-filter: blur(8px);
  color: #e2e8f0;
  font-family: inherit;
  font-size: 0.85rem;
  font-weight: 700;
  letter-spacing: 0.4px;
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.3);
  transition: background 0.15s ease, border-color 0.15s ease, transform 0.15s ease;

  &:hover {
    background: rgba(56, 189, 248, 0.22);
    border-color: rgba(56, 189, 248, 0.65);
    color: #ffffff;
    transform: translateY(-1px);
  }

  &:active {
    transform: scale(0.97);
  }
`;
