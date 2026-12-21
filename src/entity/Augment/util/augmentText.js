import { isOnceSpecialAttackAugment } from "../special/onceSpecialAttack";
import { isSynergyComponentAugment, isLinkageAugment } from "./synergy";
import { findAugmentById } from "./augmentRegistry";
import {
  AUGMENT_TYPE,
  getAugmentId,
  getAugmentType,
  isPermanentAugment,
  isReplacementAugment,
  isBattleAugment,
} from "./augmentRules";

// selectModal 설명문
export const getAugmentSelDesc = (augment, pokemon = null, battle = null) => {
  if (typeof augment.selDesc === "function") return augment.selDesc(pokemon, battle);
  if (augment.selDesc) return augment.selDesc;
  if (typeof augment.desc === "function") return augment.desc(pokemon, battle);
  return augment.desc || "";
};

const formatQuotedName = (name = "") => {
  const trimmed = String(name).trim();
  if (/^["“].*["”]$/.test(trimmed)) return trimmed;
  return `"${trimmed}"`;
};

// 증강 획득 텍스트
export const getAugmentScreenText = (augment, target = null, prevPokeName = "", options = null) => {
  if (typeof augment.screenText === "function") {
    return attachAugmentScreenTag(augment, augment.screenText(target, prevPokeName, options));
  }
  if (augment.screenText) {
    return attachAugmentScreenTag(augment, augment.screenText);
  }

  const names = target ? target.names("는") : "포켓몬은";
  const rawName = (augment.shortName || augment.name || "").trim();
  const quotedName = formatQuotedName(rawName);
  const augType = getAugmentType(augment);
  const isPerm = isPermanentAugment(augment);
  if (augType === AUGMENT_TYPE.SYNERGY) return attachAugmentScreenTag(augment, `3개의 증강이 공명하여 ${quotedName} 시너지가 활성화되었다!`);
  if (augType === AUGMENT_TYPE.CURSE) return attachAugmentScreenTag(augment, `${names} ${quotedName} ${isPerm ? "영구 디버프" : "디버프"}를 얻었다!`);
  if (augType === AUGMENT_TYPE.BUFF) return attachAugmentScreenTag(augment, `${names} ${quotedName} ${isPerm ? "영구 버프" : "버프"}를 얻었다!`);
  return attachAugmentScreenTag(augment, `${names} ${quotedName} 효과를 얻었다!`);
};

// 증강 획득 로그 텍스트
export const getAugmentLogModalText = (augment, target = null, prevPokeName = "", options = null, battle = null) => {
  if (typeof augment.logModalText === "function") return augment.logModalText(target, prevPokeName, options);
  if (augment.logModalText) return augment.logModalText;
  if (typeof augment.desc === "function") return augment.desc(target, battle);
  return augment.desc || "";
};

// 증강 현황 모달 텍스트
export const getAugmentStatusModalText = (augment, pokemon = null, battle = null, options = null) => {
  if (typeof augment.statusModalText === "function") return augment.statusModalText(pokemon, battle, options);
  if (augment.statusModalText) return augment.statusModalText;
  if (typeof augment.desc === "function") return augment.desc(pokemon, battle);
  return augment.desc || "";
};

// =======================================================================================

// 증강 현황 모달에 출력되는 증강 이름
// 쉬었다 떄리기 (준비됨) 하지만 버텨냈다 (사용됨)
export const getAugmentStatusName = (augment, pokemon = null, battle = null, options = null) => {
  if (!augment) return "";
  if (typeof augment.statusName === "function") return augment.statusName(pokemon, battle, options);
  if (augment.statusName) return augment.statusName;
  return getAugmentDisplayName(augment);
};

// 증강 축약명 (그 긴거, 와! 샌즈!)
export const getAugmentDisplayName = (augment, fallback = "") => {
  if (!augment) return fallback;
  const fullName = augment.name || augment.augmentName || "";
  if (fullName.length >= 50 && augment.shortName) {
    return augment.shortName;
  }
  return fullName || augment.shortName || fallback;
};

// =======================================================================================

export const attachAugmentScreenTag = (augment, text) => {
  if (Array.isArray(text)) {
    return text.map((line) => attachAugmentScreenTag(augment, line));
  }
  if (typeof text !== "string" || !text.trim()) return text;
  if (/^\[(?:증강|버프|시너지|디버프|저주|특성|아이템|도구)[:\s]+[^\]]+\]/.test(text)) {
    return text;
  }
  const tag = getAugmentScreenTag(augment);
  if (/^\[(?:증강|버프|시너지|디버프|저주)\]\s*/.test(text)) {
    return text.replace(/^\[(?:증강|버프|시너지|디버프|저주)\]\s*/, `${tag} `);
  }
  return `${tag} ${text}`;
};

export const getAugmentDesc = (augment, pokemon = null, battle = null) => {
  if (typeof augment.desc === "function") return augment.desc(pokemon, battle);
  return augment.desc || "";
};

function getAugmentScreenTag(augment) {
  if (!augment) return "[증강]";
  const rawName = (augment.shortName || augment.name || "")
    .replace(/\s*\n\s*/g, " ")
    .trim();
  const kindMap = {
    [AUGMENT_TYPE.SYNERGY]: "시너지",
    [AUGMENT_TYPE.CURSE]: "디버프",
    [AUGMENT_TYPE.BUFF]: "버프",
  };
  const kind = kindMap[getAugmentType(augment)] || "증강";
  return rawName ? `[${kind} ${rawName}]` : `[${kind}]`;
}

// =======================================================================================
// 증강 카드 우상단 배지 (라벨 & 색상 스타일)

export const TOP_RIGHT_BADGE_STYLES = {
  blue: { color: "#60a5fa", bg: "rgba(37, 99, 235, 0.2)", border: "rgba(96, 165, 250, 0.55)" },
  purple: { color: "#c084fc", bg: "rgba(168, 85, 247, 0.2)", border: "rgba(192, 132, 252, 0.55)" },
  pink: { color: "#f472b6", bg: "rgba(236, 72, 153, 0.2)", border: "rgba(244, 114, 182, 0.55)" },
  orange: { color: "#fb923c", bg: "rgba(249, 115, 22, 0.2)", border: "rgba(251, 146, 60, 0.55)" },
  lightGray: { color: "#e2e8f0", bg: "rgba(226, 232, 240, 0.2)", border: "rgba(226, 232, 240, 0.6)" },
  darkGray: { color: "#9ca3af", bg: "rgba(75, 85, 99, 0.38)", border: "rgba(107, 114, 128, 0.65)" },
  green: { color: "#34d399", bg: "rgba(16, 185, 129, 0.2)", border: "rgba(52, 211, 153, 0.55)" },
  lime: { color: "#a3e635", bg: "rgba(132, 204, 22, 0.2)", border: "rgba(163, 230, 53, 0.55)" },
  red: { color: "#f87171", bg: "rgba(239, 68, 68, 0.2)", border: "rgba(248, 113, 113, 0.55)" },
  cyan: { color: "#22d3ee", bg: "rgba(6, 182, 212, 0.18)", border: "rgba(34, 211, 238, 0.55)" },
  yellow: { color: "#ffd700", bg: "rgba(255, 215, 0, 0.18)", border: "rgba(255, 215, 0, 0.5)" },
};

// 궁극기(1회성 강화 기술) 증강 판정
export const isUltimateSkillAugment = (augment) => {
  const id = getAugmentId(augment);
  return Boolean(id && (isOnceSpecialAttackAugment(id) || id === "thunderclapAndFlashSixfold"));
};

// 증강 카드 우상단 표시 배지(라벨·색상) 결정
export const getAugmentTopRightBadge = (augment, { includeSynergyComponent = true } = {}) => {
  if (!augment) return null;
  const id = getAugmentId(augment);
  if (getAugmentType(augment) === AUGMENT_TYPE.SYNERGY) return { label: "시너지", variant: "yellow" };
  if (includeSynergyComponent && isSynergyComponentAugment(augment)) return { label: "시너지", variant: "blue" };
  if (includeSynergyComponent && isLinkageAugment(augment)) return { label: "연계", variant: "cyan" };
  if (isReplacementAugment(augment)) return { label: "교체", variant: "purple" };
  if (augment?.hideBattleBadge || findAugmentById(id)?.hideBattleBadge) return null;
  if (isBattleAugment(id)) return { label: "배틀", variant: "green" };
  return null;
};
