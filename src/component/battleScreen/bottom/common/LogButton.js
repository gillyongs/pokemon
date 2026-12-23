import React from "react";
import styled from "styled-components";

const LogButtonContainer = styled.div`
  position: absolute;
  top: 12vh;
  left: 1vw;
  font-size: 20px;
  width: 30vw;
  height: 6vh;
  border-radius: 5px;
  background: ${({ $isLog }) => ($isLog ? "rgba(0, 0, 0, 0.7)" : "linear-gradient(135deg, rgba(20, 30, 40, 0.85), rgba(0, 0, 0, 0.7))")};
  border: ${({ $isLog }) => ($isLog ? "none" : "1px solid rgba(255, 255, 255, 0.1)")};
  box-shadow: ${({ $isLog }) => ($isLog ? "none" : "0 3px 8px rgba(0, 0, 0, 0.35)")};
  box-sizing: border-box;
  outline: ${({ $isFocused }) => ($isFocused ? "2px solid #fde047" : "none")};
  outline-offset: 2px;
  opacity: ${({ $disabled }) => ($disabled ? 0.45 : 1)};
  cursor: ${({ $disabled }) => ($disabled ? "not-allowed" : "pointer")};
  user-select: none;
  -webkit-tap-highlight-color: transparent;
  transition: all 0.2s ease;

  ${({ $isLog, $disabled }) =>
    !$isLog &&
    !$disabled &&
    `
    &:hover {
      border-color: rgba(100, 255, 218, 0.6);
    }
    &:active {
      transform: scale(0.97);
    }
  `}

  display: flex;
  justify-content: center;
  align-items: center;
`;

const LogButton = ({ onClick, innerText, isLog, isFocused = false, disabled = false }) => {
  return (
    <LogButtonContainer
      $isLog={isLog}
      $isFocused={isFocused}
      $disabled={disabled}
      onClick={(e) => {
        if (disabled) return;
        onClick?.(e);
      }}
    >
      {innerText}
    </LogButtonContainer>
  );
};

export default LogButton;
