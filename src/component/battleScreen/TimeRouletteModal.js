import React, { useState, useEffect, useRef } from "react";
import styled, { keyframes } from "styled-components";
import { KEYBOARD_PRIORITY, useKeyboardLayer } from "../../util/useKeyboardLayer";

const formatWheelLabel = (name) => {
  if (!name) return "";
  return name.length > 8 ? `${name.slice(0, 7)}..` : name;
};

const TimeRouletteModal = ({ isOpen, rouletteData, onComplete }) => {
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [settled, setSettled] = useState(false);
  const spinTimerRef = useRef(null);
  const completeTimerRef = useRef(null);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const clearTimers = () => {
    if (spinTimerRef.current) {
      clearTimeout(spinTimerRef.current);
      spinTimerRef.current = null;
    }
    if (completeTimerRef.current) {
      clearTimeout(completeTimerRef.current);
      completeTimerRef.current = null;
    }
  };

  const finishOnce = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    clearTimers();
    onCompleteRef.current?.();
  };

  useKeyboardLayer(
    KEYBOARD_PRIORITY.POST_BATTLE_MODAL,
    (e) => {
      if (e.key === "Enter" || e.key === " " || e.key === "Escape") {
        e.preventDefault();
        finishOnce();
      }
    },
    Boolean(isOpen && rouletteData),
  );

  useEffect(() => {
    if (!isOpen || !rouletteData) {
      clearTimers();
      setSpinning(false);
      setRotation(0);
      setSettled(false);
      completedRef.current = false;
      return undefined;
    }

    completedRef.current = false;
    setSettled(false);
    setSpinning(false);
    setRotation(0);

    const side = rouletteData.side === "npc" ? "npc" : "player";
    const hitAngle = side === "npc" ? 30 + Math.random() * 120 : 210 + Math.random() * 120;
    const alignRotation = (360 - (hitAngle % 360)) % 360;
    const extraTurns = (5 + Math.floor(Math.random() * 3)) * 360;
    const finalRotation = extraTurns + alignRotation;

    const startTimer = setTimeout(() => {
      setSpinning(true);
      setRotation(finalRotation);

      spinTimerRef.current = setTimeout(() => {
        setSpinning(false);
        setSettled(true);
        spinTimerRef.current = null;

        completeTimerRef.current = setTimeout(() => {
          if (completedRef.current) return;
          completedRef.current = true;
          clearTimers();
          onCompleteRef.current?.();
        }, 1200);
      }, 2950);
    }, 100);

    return () => {
      clearTimeout(startTimer);
      clearTimers();
    };
  }, [isOpen, rouletteData]);

  if (!isOpen || !rouletteData) return null;

  const { side, playerPoke, npcPoke } = rouletteData;
  const playerPokeId = playerPoke?.uniqueKey || "0025";
  const npcPokeId = npcPoke?.uniqueKey || "0000";
  const playerLabel = formatWheelLabel(playerPoke?.name || "내 포켓몬");
  const npcLabel = formatWheelLabel(npcPoke?.name || "상대");
  const targetName = side === "npc" ? npcPoke?.name || "상대 포켓몬" : playerPoke?.name || "내 포켓몬";

  const cx = 110;
  const cy = 110;
  const r = 98;

  return (
    <ModalOverlay
      onClick={(e) => {
        e.stopPropagation();
        if (settled) finishOnce();
      }}
    >
      <ModalCard
        data-autotest="time-roulette"
        data-settled={settled ? "true" : "false"}
        onClick={(e) => {
          e.stopPropagation();
          if (settled) finishOnce();
        }}
      >
        <ModalTitle>타임룰렛</ModalTitle>
        <SubTitle>{spinning ? "운명의 시계바늘이 돌아가는 중..." : settled ? "운명이 결정되었다!" : "필드의 두 포켓몬 중 하나가 기절합니다."}</SubTitle>

        <RouletteWheelBox>
          <RoulettePointer aria-hidden="true">
            <svg viewBox="0 0 20 18" width="18" height="16" xmlns="http://www.w3.org/2000/svg">
              <polygon points="10,17 1,1 19,1" fill="#f8fafc" stroke="#0f172a" strokeWidth="2" strokeLinejoin="round" />
            </svg>
          </RoulettePointer>
          <RouletteDisc style={{ transform: `rotate(${rotation}deg)` }}>
            <svg viewBox="0 0 220 220" width="212" height="212" xmlns="http://www.w3.org/2000/svg">
              <circle cx={cx} cy={cy} r="105" fill="#182130" stroke="#475569" strokeWidth="2.5" />
              <path d={`M ${cx} ${cy} L ${cx} ${cy + r} A ${r} ${r} 0 0 1 ${cx} ${cy - r} Z`} fill="#2b5b9e" stroke="#0f172a" strokeWidth="2" />
              <path d={`M ${cx} ${cy} L ${cx} ${cy - r} A ${r} ${r} 0 0 1 ${cx} ${cy + r} Z`} fill="#c94a4a" stroke="#0f172a" strokeWidth="2" />
              <g>
                <circle cx="60" cy="96" r="23" fill="rgba(15, 23, 42, 0.55)" stroke="rgba(191, 219, 254, 0.45)" strokeWidth="1.2" />
                <image href={`/pokemon/img/pokemon/${playerPokeId}.webp`} x="42" y="78" width="36" height="36" preserveAspectRatio="xMidYMid meet" />
                <text x="60" y="133" textAnchor="middle" fill="#f8fafc" fontSize="10" fontWeight="700">
                  {playerLabel}
                </text>
              </g>
              <g>
                <circle cx="160" cy="96" r="23" fill="rgba(15, 23, 42, 0.55)" stroke="rgba(254, 202, 202, 0.45)" strokeWidth="1.2" />
                <image href={`/pokemon/img/pokemon/${npcPokeId}.webp`} x="142" y="78" width="36" height="36" preserveAspectRatio="xMidYMid meet" />
                <text x="160" y="133" textAnchor="middle" fill="#f8fafc" fontSize="10" fontWeight="700">
                  {npcLabel}
                </text>
              </g>
              <line x1={cx} y1={cy - r} x2={cx} y2={cy + r} stroke="#0f172a" strokeWidth="2.5" />
              <circle cx={cx} cy={cy} r={r} fill="none" stroke="#0f172a" strokeWidth="2" />
            </svg>
          </RouletteDisc>
          <RouletteHub />
        </RouletteWheelBox>

        {settled && <OutcomeText>{targetName} 기절!</OutcomeText>}
      </ModalCard>
    </ModalOverlay>
  );
};

export default TimeRouletteModal;

const fadeIn = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;

const ModalOverlay = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background-color: rgba(0, 0, 0, 0.72);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 10050;
  padding: 16px;
  box-sizing: border-box;
  animation: ${fadeIn} 0.16s ease-out;
`;

const ModalCard = styled.div`
  width: 100%;
  max-width: 340px;
  background: rgba(15, 23, 42, 0.98);
  border: 1.5px solid rgba(100, 255, 218, 0.4);
  border-radius: 16px;
  padding: 20px 18px 22px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  color: #e2e8f0;
  box-shadow:
    0 18px 40px rgba(0, 0, 0, 0.88),
    0 0 24px rgba(100, 255, 218, 0.2);
`;

const ModalTitle = styled.h3`
  margin: 0;
  font-size: 1.15rem;
  font-weight: 800;
  color: #f8fafc;
`;

const SubTitle = styled.p`
  margin: 0 0 6px;
  font-size: 0.82rem;
  color: #94a3b8;
  text-align: center;
`;

const RouletteWheelBox = styled.div`
  position: relative;
  width: 212px;
  height: 212px;
  display: flex;
  align-items: center;
  justify-content: center;
  filter: drop-shadow(0 6px 14px rgba(0, 0, 0, 0.55));
`;

const RoulettePointer = styled.div`
  position: absolute;
  top: -7px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 4;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  user-select: none;
`;

const RouletteDisc = styled.div`
  width: 212px;
  height: 212px;
  display: flex;
  align-items: center;
  justify-content: center;
  transform-origin: center center;
  transition: transform 2.9s cubic-bezier(0.1, 0.88, 0.16, 1);
  will-change: transform;
`;

const RouletteHub = styled.div`
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 26px;
  height: 26px;
  border-radius: 50%;
  z-index: 3;
  background: #1e293b;
  border: 2.5px solid #94a3b8;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.65);
  pointer-events: none;

  &::after {
    content: "";
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #e2e8f0;
  }
`;

const OutcomeText = styled.div`
  margin-top: 4px;
  padding: 6px 14px;
  border-radius: 999px;
  background: rgba(239, 68, 68, 0.18);
  border: 1px solid rgba(248, 113, 113, 0.55);
  color: #fecaca;
  font-size: 0.92rem;
  font-weight: 800;
`;
