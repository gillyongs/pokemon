import React from "react";
import styled from "styled-components";

const darkenHex = (hex, factor = 0.78) => {
  if (typeof hex !== "string" || !hex.startsWith("#") || (hex.length !== 7 && hex.length !== 4)) {
    return "#0ea5e9";
  }
  const full = hex.length === 4 ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex;
  const r = Math.max(0, Math.round(parseInt(full.slice(1, 3), 16) * factor));
  const g = Math.max(0, Math.round(parseInt(full.slice(3, 5), 16) * factor));
  const b = Math.max(0, Math.round(parseInt(full.slice(5, 7), 16) * factor));
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
};

const HpBar = ({ hp, maxHp, shield = 0, shields = [] }) => {
  const safeMaxHp = Math.max(1, maxHp || 1);
  const safeHp = Math.max(0, hp || 0);
  const activeShields = Array.isArray(shields) ? shields.filter((s) => s && Number(s.amount) > 0) : [];
  const shieldFromList = activeShields.reduce((sum, s) => sum + Math.floor(Number(s.amount || 0)), 0);
  const safeShield = Math.max(0, shieldFromList > 0 ? shieldFromList : Math.floor(Number(shield || 0)));

  // 총 표시 기준: 기본 maxHp와 (현재 HP + 추가 HP) 중 큰 값
  const effectiveMax = Math.max(safeMaxHp, safeHp + safeShield);
  const hpRatio = Math.max(0, safeHp / safeMaxHp);
  const hpWidth = Math.min(100, (safeHp / effectiveMax) * 100);
  const baseMaxMarkLeft = safeHp + safeShield > safeMaxHp ? (safeMaxHp / effectiveMax) * 100 : null;

  const segments = [];
  if (activeShields.length > 0) {
    let cursor = hpWidth;
    for (const s of activeShields) {
      const amt = Math.floor(Number(s.amount || 0));
      const w = Math.min(100 - cursor, (amt / effectiveMax) * 100);
      if (w <= 0) continue;
      const baseColor = s.color || "#38bdf8";
      const stripeColor = s.stripeColor || darkenHex(baseColor);
      segments.push({ key: s.id || cursor, left: cursor, width: w, baseColor, stripeColor });
      cursor += w;
    }
  } else if (safeShield > 0) {
    const w = Math.min(100 - hpWidth, (safeShield / effectiveMax) * 100);
    if (w > 0) {
      segments.push({ key: "default", left: hpWidth, width: w, baseColor: "#38bdf8", stripeColor: "#0ea5e9" });
    }
  }

  const pillColor = segments[0]?.baseColor || "#38bdf8";
  const pillDark = segments[0]?.stripeColor || "#0284c7";

  // 색상 결정 (초록 → 노랑 → 빨강)
  let barColor = "#81ff47"; // 기본: 초록
  if (hpRatio <= 0.25) barColor = "#ff4747"; // 빨강
  else if (hpRatio <= 0.5) barColor = "#ffd447"; // 노랑

  return (
    <HpBarWrapper>
      <BarTrack>
        <CurrentHp style={{ width: `${hpWidth}%`, backgroundColor: barColor }} />
        {segments.map((seg) => (
          <ShieldSegment
            key={seg.key}
            $baseColor={seg.baseColor}
            $stripeColor={seg.stripeColor}
            style={{ left: `${seg.left}%`, width: `${seg.width}%` }}
          />
        ))}
        {baseMaxMarkLeft !== null && <BaseMaxDivider style={{ left: `${baseMaxMarkLeft}%` }} />}
      </BarTrack>
      {safeShield > 0 && (
        <ShieldPill $baseColor={pillColor} $darkColor={pillDark}>
          +{safeShield}
        </ShieldPill>
      )}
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
  background: ${(p) => `repeating-linear-gradient(
    -45deg,
    ${p.$baseColor || "#38bdf8"},
    ${p.$baseColor || "#38bdf8"} 4px,
    ${p.$stripeColor || "#0ea5e9"} 4px,
    ${p.$stripeColor || "#0ea5e9"} 8px
  )`};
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
  background: ${(p) => `linear-gradient(135deg, ${p.$darkColor || "#0284c7"}, ${p.$baseColor || "#38bdf8"})`};
  border: 1px solid #ffffff;
  color: #ffffff;
  font-size: 1.45vh;
  font-weight: 800;
  line-height: 1.25;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.35);
  pointer-events: none;
  z-index: 3;
`;
