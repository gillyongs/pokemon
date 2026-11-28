import React, { useEffect, useRef, useState } from "react";
import styled from "styled-components";

const INITIAL_SPEED_MULT = 4;
const CLICK_SPEED_CYCLE = [6, 8, 10, 0];
const BASE_SPEED_PX_PER_SEC = 18;
const DOG_HEIGHT = 46;
const DOG_WIDTH = 54;

/**
 * 배틀 상단 영역(<TOP>)을 상하좌우/대각선으로 자유롭게 돌아다니는 짜증나는 개 컴포넌트.
 * 기본 4배 속도로 움직이며, 클릭 시 6 -> 8 -> 10 -> 0(정지) -> 6 -> 8 -> 10 순서로 순환합니다.
 */
const AnnoyingDogWalker = () => {
  const [clickIdx, setClickIdx] = useState(-1);
  const speedRef = useRef(INITIAL_SPEED_MULT);
  const dogRef = useRef(null);
  const stateRef = useRef({
    initialized: false,
    x: 24,
    y: 0,
    angle: -Math.PI / 6,
    nextTurnAt: 0,
  });

  useEffect(() => {
    speedRef.current = clickIdx < 0 ? INITIAL_SPEED_MULT : CLICK_SPEED_CYCLE[clickIdx];
  }, [clickIdx]);

  useEffect(() => {
    let rafId = null;
    let lastTime = performance.now();

    const pickRandomTurnDelay = (now) => now + 1200 + Math.random() * 2800;

    const step = (now) => {
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      const el = dogRef.current;
      const parent = el?.parentElement;
      if (el && parent) {
        const maxX = Math.max(0, parent.clientWidth - DOG_WIDTH);
        const maxY = Math.max(0, parent.clientHeight - DOG_HEIGHT);
        const s = stateRef.current;

        if (!s.initialized) {
          s.initialized = true;
          s.x = Math.min(maxX, Math.max(0, parent.clientWidth * 0.1));
          s.y = maxY;
          s.angle = -Math.PI / 5 + (Math.random() - 0.5) * 0.6;
          s.nextTurnAt = pickRandomTurnDelay(now);
        }

        const mult = speedRef.current;
        if (mult > 0 && dt > 0) {
          if (now >= s.nextTurnAt) {
            // 불규칙하게 상하좌우/대각선 방향으로 전환
            s.angle = Math.random() * Math.PI * 2;
            s.nextTurnAt = pickRandomTurnDelay(now);
          }

          const speed = BASE_SPEED_PX_PER_SEC * mult;
          let vx = Math.cos(s.angle) * speed;
          let vy = Math.sin(s.angle) * speed;

          s.x += vx * dt;
          s.y += vy * dt;

          if (s.x <= 0) {
            s.x = 0;
            vx = Math.abs(vx);
            s.angle = Math.atan2(vy, vx) + (Math.random() - 0.5) * 0.5;
          } else if (s.x >= maxX) {
            s.x = maxX;
            vx = -Math.abs(vx);
            s.angle = Math.atan2(vy, vx) + (Math.random() - 0.5) * 0.5;
          }

          if (s.y <= 0) {
            s.y = 0;
            vy = Math.abs(vy);
            s.angle = Math.atan2(vy, vx) + (Math.random() - 0.5) * 0.5;
          } else if (s.y >= maxY) {
            s.y = maxY;
            vy = -Math.abs(vy);
            s.angle = Math.atan2(vy, vx) + (Math.random() - 0.5) * 0.5;
          }
        }

        const facingScale = Math.cos(s.angle) >= 0 ? -1 : 1;
        el.style.transform = `translate3d(${s.x}px, ${s.y}px, 0) scaleX(${facingScale})`;
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  const handleClick = (e) => {
    e.stopPropagation();
    setClickIdx((prev) => (prev + 1) % CLICK_SPEED_CYCLE.length);
  };

  return (
    <DogImg
      ref={dogRef}
      src="/pokemon/img/augment/annoyingDogWalk.gif"
      alt="짜증나는 개"
      onClick={handleClick}
    />
  );
};

const DogImg = styled.img`
  position: absolute;
  top: 0;
  left: 0;
  height: ${DOG_HEIGHT}px;
  width: auto;
  image-rendering: pixelated;
  cursor: pointer;
  z-index: 8;
  user-select: none;
  -webkit-user-drag: none;
`;

export default AnnoyingDogWalker;
