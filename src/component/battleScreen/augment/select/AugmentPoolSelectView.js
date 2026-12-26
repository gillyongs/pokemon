import React, { useState } from "react";
import styled from "styled-components";
import { AugmentIcon } from "../AugmentIcon";
import { getAugmentDesc } from "../../../../entity/Augment/AugmentData";
import { KEYBOARD_PRIORITY, useKeyboardFocus, useKeyboardLayer } from "../../../../util/useKeyboardLayer";

const AugmentPoolSelectView = ({ candidates = [], pokemon, battle, onSelect, onClose }) => {
  const showFocus = useKeyboardFocus();
  const [selectedIdx, setSelectedIdx] = useState(0);

  const selectedAug = candidates[selectedIdx] || null;

  useKeyboardLayer(
    KEYBOARD_PRIORITY.OVERLAY_MODAL,
    (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose?.();
        return;
      }
      if (candidates.length === 0) return;
      if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
        e.preventDefault();
        setSelectedIdx((prev) => (prev - 1 + candidates.length) % candidates.length);
      } else if (e.key === "ArrowDown" || e.key === "ArrowRight") {
        e.preventDefault();
        setSelectedIdx((prev) => (prev + 1) % candidates.length);
      }
    },
    true,
  );

  return (
    <Overlay onClick={onClose}>
      <Panel onClick={(e) => e.stopPropagation()}>
        <Header>
          <Title>증강 선택</Title>
          <Subtitle>다음 증강 중 하나를 선택하세요.</Subtitle>
        </Header>

        <ListWrap>
          {candidates.length === 0 ? (
            <EmptyText>획득 가능한 증강이 없습니다.</EmptyText>
          ) : (
            candidates.map((aug, idx) => {
              const isSelected = idx === selectedIdx;
              const desc = getAugmentDesc(aug, pokemon, battle) || aug.desc || "";
              return (
                <AugmentCard
                  key={aug.id}
                  type="button"
                  $selected={isSelected}
                  $focused={showFocus && isSelected}
                  onClick={() => setSelectedIdx(idx)}
                >
                  <IconWrap>
                    <AugmentIcon id={aug.id} size={42} pokemon={pokemon} battle={battle} />
                  </IconWrap>
                  <InfoWrap>
                    <AugmentName>{aug.name}</AugmentName>
                    <AugmentDesc>{desc}</AugmentDesc>
                  </InfoWrap>
                </AugmentCard>
              );
            })
          )}
        </ListWrap>

        <Footer>
          <CancelButton type="button" onClick={onClose}>
            취소
          </CancelButton>
          <ConfirmButton type="button" disabled={!selectedAug} onClick={() => selectedAug && onSelect?.(selectedAug)}>
            {selectedAug ? `${selectedAug.name} 획득` : "증강을 선택하세요"}
          </ConfirmButton>
        </Footer>
      </Panel>
    </Overlay>
  );
};

export default AugmentPoolSelectView;

const Overlay = styled.div`
  position: fixed;
  inset: 0;
  z-index: 10500;
  background: rgba(5, 10, 20, 0.78);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
`;

const Panel = styled.div`
  width: min(560px, 100%);
  max-height: 82vh;
  display: flex;
  flex-direction: column;
  background: #0f172a;
  border: 1px solid rgba(148, 163, 184, 0.35);
  border-radius: 14px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.65);
  overflow: hidden;
`;

const Header = styled.div`
  padding: 16px 20px 12px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.2);
`;

const Title = styled.div`
  font-size: 1.08rem;
  font-weight: 700;
  color: #f8fafc;
`;

const Subtitle = styled.div`
  margin-top: 4px;
  font-size: 0.84rem;
  color: #94a3b8;
`;

const ListWrap = styled.div`
  flex: 1;
  overflow-y: auto;
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const EmptyText = styled.div`
  text-align: center;
  padding: 28px 12px;
  color: #94a3b8;
  font-size: 0.9rem;
`;

const AugmentCard = styled.button`
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  text-align: left;
  padding: 10px 12px;
  border-radius: 10px;
  cursor: pointer;
  background: ${({ $selected }) => ($selected ? "rgba(56, 189, 248, 0.14)" : "rgba(30, 41, 59, 0.75)")};
  border: 1.5px solid ${({ $selected, $focused }) => ($focused ? "#64ffda" : $selected ? "#38bdf8" : "rgba(148, 163, 184, 0.22)")};
  transition: border-color 0.12s ease, background 0.12s ease;

  &:hover {
    border-color: #38bdf8;
    background: rgba(56, 189, 248, 0.1);
  }
`;

const IconWrap = styled.div`
  flex-shrink: 0;
`;

const InfoWrap = styled.div`
  flex: 1;
  min-width: 0;
`;

const AugmentName = styled.div`
  font-size: 0.94rem;
  font-weight: 700;
  color: #f8fafc;
  margin-bottom: 3px;
`;

const AugmentDesc = styled.div`
  font-size: 0.8rem;
  color: #cbd5e1;
  line-height: 1.38;
  white-space: pre-line;
`;

const Footer = styled.div`
  display: flex;
  gap: 10px;
  padding: 12px 16px;
  border-top: 1px solid rgba(148, 163, 184, 0.2);
  background: rgba(15, 23, 42, 0.95);
`;

const CancelButton = styled.button`
  flex: 1;
  padding: 10px 14px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.35);
  background: transparent;
  color: #cbd5e1;
  font-size: 0.88rem;
  font-weight: 600;
  cursor: pointer;

  &:hover {
    background: rgba(148, 163, 184, 0.12);
  }
`;

const ConfirmButton = styled.button`
  flex: 1;
  padding: 10px 16px;
  border-radius: 8px;
  border: none;
  background: #0284c7;
  color: #ffffff;
  font-size: 0.88rem;
  font-weight: 700;
  cursor: pointer;

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  &:not(:disabled):hover {
    background: #0369a1;
  }
`;
