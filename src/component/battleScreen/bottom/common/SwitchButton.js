import React from "react";
import styled from "styled-components";

const SwitchButtonContainer = styled.div`
  position: absolute;
  top: 12vh;
  right: 1vw;
  font-size: 20px;
  width: 30vw;
  height: 6vh;
  border-radius: 5px;
  background: linear-gradient(135deg, rgba(20, 30, 40, 0.85), rgba(0, 0, 0, 0.7));
  border: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow: 0 3px 8px rgba(0, 0, 0, 0.35);
  box-sizing: border-box;
  outline: ${({ $isFocused }) => ($isFocused ? "2px solid #fde047" : "none")};
  outline-offset: 2px;
  cursor: ${({ disabled }) => (disabled ? "default" : "pointer")};
  transition: all 0.2s ease;

  ${({ disabled }) => !disabled && `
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

const SwitchButton = ({ onClick, innerText, disabled, isFocused = false, autotest }) => {
  const handleClick = (e) => {
    if (disabled) return;
    setTimeout(() => {
      if (onClick) onClick(e);
    }, 50);
  };
  return <SwitchButtonContainer data-autotest={autotest} disabled={disabled} $isFocused={isFocused} onClick={handleClick}>{innerText}</SwitchButtonContainer>;
};

export default SwitchButton;
