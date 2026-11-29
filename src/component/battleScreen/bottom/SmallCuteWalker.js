import React from "react";
import styled from "styled-components";

const CREATURE_HEIGHTS = {
  smallCuteCreature: 36,
  smallCuteCreature2: 38,
  smallCuteCreature3: 54,
};

/**
 * 배틀 하단(<BOTTOM>) 텍스트창(TextBox) 왼쪽 위 테두리에 나란히 앉아 있는 '먼가 작고 귀여운 녀석'들 컴포넌트.
 */
const SmallCuteWalker = ({ ids = ["smallCuteCreature"] }) => {
  if (!Array.isArray(ids) || ids.length === 0) return null;
  return (
    <RowContainer>
      {ids.map((id) => (
        <CreatureImg
          key={id}
          $height={CREATURE_HEIGHTS[id] || 36}
          src={`/pokemon/img/augment/${id}Walk.png`}
          alt="먼가 작고 귀여운 녀석"
        />
      ))}
    </RowContainer>
  );
};

const RowContainer = styled.div`
  position: absolute;
  bottom: 100%;
  left: 8px;
  transform: translateY(5px);
  display: flex;
  align-items: flex-end;
  gap: 6px;
  z-index: 5;
  pointer-events: none;
`;

const CreatureImg = styled.img`
  height: ${(props) => props.$height}px;
  width: auto;
  transform: scaleX(-1);
  user-select: none;
  -webkit-user-drag: none;
  filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.35));
`;

export default SmallCuteWalker;
