import React from "react";
import styled from "styled-components";

const BAG_ITEM_ICON_CONFIG = {
  refillablePotion: {
    fullCover: true,
    bg: "#09131a",
    border: "#facc15",
  },
  bomb: {
    fullCover: true,
    scale: 1.12,
    bg: "#1a0808",
    border: "#ef4444",
  },
  portableExplosive: {
    fullCover: true,
    scale: 1.12,
    bg: "#1c0905",
    border: "#f97316",
  },
  hextechMinefield: {
    fullCover: true,
    scale: 1.12,
    bg: "#1a0808",
    border: "#ef4444",
  },
  hellfireBomb: {
    fullCover: true,
    scale: 1.12,
    bg: "#1c0503",
    border: "#f97316",
  },
  ripTire: {
    fullCover: true,
    scale: 1.12,
    bg: "#0f172a",
    border: "#f59e0b",
  },
  equalizerMissile: {
    fullCover: true,
    scale: 1.12,
    bg: "#1a0808",
    border: "#f97316",
  },
  elixirOfIron: {
    fullCover: true,
    bg: "#1c1405",
    border: "#f59e0b",
  },
  elixirOfSorcery: {
    fullCover: true,
    bg: "#1a0b2e",
    border: "#a855f7",
  },
  elixirOfWrath: {
    fullCover: true,
    bg: "#240707",
    border: "#ef4444",
  },
  normalGem: {
    scale: 0.75,
  },
  tigerMarkBullet: {
    scale: 0.9,
  },
};

const BagItemIcon = ({ item, size = 40 }) => {
  if (!item) return null;
  const cfg = BAG_ITEM_ICON_CONFIG[item.id] || {};
  return (
    <IconWrap $size={size} $bg={cfg.bg} $border={cfg.border}>
      <IconImg src={item.image} alt={item.name} $fullCover={Boolean(cfg.fullCover)} $scale={cfg.scale} />
    </IconWrap>
  );
};

const IconWrap = styled.div`
  width: ${({ $size }) => `${$size}px`};
  height: ${({ $size }) => `${$size}px`};
  border-radius: 50%;
  background: ${({ $bg }) => $bg || "rgba(15, 23, 42, 0.85)"};
  border: 1.5px solid ${({ $border }) => $border || "rgba(250, 204, 21, 0.55)"};
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  flex-shrink: 0;
`;

const IconImg = styled.img`
  width: ${({ $fullCover }) => ($fullCover ? "100%" : "78%")};
  height: ${({ $fullCover }) => ($fullCover ? "100%" : "78%")};
  object-fit: ${({ $fullCover }) => ($fullCover ? "cover" : "contain")};
  transform: ${({ $scale }) => ($scale ? `scale(${$scale})` : "none")};
`;

export default BagItemIcon;
