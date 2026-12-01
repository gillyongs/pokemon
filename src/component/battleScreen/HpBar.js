import React from "react";
import styled from "styled-components";

const HpBar = ({ hp, maxHp, shield = 0 }) => {
  const safeMaxHp = Math.max(1, maxHp || 1);
  const safeHp = Math.max(0, hp || 0);
  const safeShield = Math.max(0, Math.floor(Number(shield || 0)));

  // 총 표시 기준: 기본 maxHp와 (현재 HP + 추가 HP) 중 큰 값
  const effectiveMax = Math.max(safeMaxHp, safeHp + safeShield);
  const hpRatio = Math.max(0, safeHp / safeMaxHp);
  const hpWidth = Math.min(100, (safeHp / effectiveMax) * 100);
  const shieldWidth = safeShield > 0 ? Math.min(100 - hpWidth, (safeShield / effectiveMax) * 100) : 0;
  const baseMaxMarkLeft = safeHp + safeShield > safeMaxHp ? (safeMaxHp / effectiveMax) * 100 : null;

  // 색상 결정 (초록 → 노랑 → 빨강)
  let barColor = "#81ff47"; // 기본: 초록
  if (hpRatio <= 0.25) barColor = "#ff4747"; // 빨강
  else if (hpRatio <= 0.5) barColor = "#ffd447"; // 노랑

  return (
    <HpBarWrapper>
      <BarTrack>
        <CurrentHp style={{ width: `${hpWidth}%`, backgroundColor: barColor }} />
        {shieldWidth > 0 && <ShieldSegment style={{ left: `${hpWidth}%`, width: `${shieldWidth}%` }} />}
        {baseMaxMarkLeft !== null && <BaseMaxDivider style={{ left: `${baseMaxMarkLeft}%` }} />}
      </BarTrack>
      {safeShield > 0 && <ShieldPill>+{safeShield}</ShieldPill>}
      <HpBarText>
        <HpBarTextMargin>
          {hp}/{maxHp}
        </HpBarTextMargin>
      </HpBarText>
    </HpBarWrapper>
  );
};

export default HpBar;

// Styled Components

const HpBarWrapper = styled.div`
  position: absolute;
  width: 18vh;
  height: 3.5vh;
  background-color: #ffffff;
  transform: translate(4%, 7.5vh);
  border: 2px solid #665f5f;
`;

const HpBarText = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  z-index: 3;
  width: 18vh;
  height: 3.5vh;
  margin-right: 1.5vw;
  margin-bottom: 0.5vh;
  color: black;
  text-align: right;
  display: flex;
  justify-content: flex-end;
  align-items: flex-end;
  font-size: 2vh;
`;

const HpBarTextMargin = styled.div`
  margin-right: 2%;
  margin-bottom: 2%;
`;

const BarTrack = styled.div`
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
`;

const CurrentHp = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  height: 100%;
  transition: width 0.3s ease, background-color 0.3s ease; /* 부드러운 변화 */
`;

const ShieldSegment = styled.div`
  position: absolute;
  top: 0;
  height: 100%;
  background: repeating-linear-gradient(
    -45deg,
    #38bdf8,
    #38bdf8 4px,
    #0ea5e9 4px,
    #0ea5e9 8px
  );
  border-left: 1.5px solid #ffffff;
  box-sizing: border-box;
  transition: left 0.3s ease, width 0.3s ease;
`;

const BaseMaxDivider = styled.div`
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1.5px;
  background: rgba(15, 23, 42, 0.65);
  z-index: 2;
`;

const ShieldPill = styled.div`
  position: absolute;
  top: -2.2vh;
  right: -2px;
  padding: 0.1vh 0.6vh;
  border-radius: 999px;
  background: linear-gradient(135deg, #0284c7, #38bdf8);
  border: 1px solid #e0f2fe;
  color: #ffffff;
  font-size: 1.45vh;
  font-weight: 800;
  line-height: 1.25;
  box-shadow: 0 2px 6px rgba(14, 165, 233, 0.45);
  pointer-events: none;
  z-index: 3;
`;
