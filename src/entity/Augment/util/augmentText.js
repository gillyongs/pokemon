import { AUGMENT_TYPE, getAugmentType, isPermanentAugment } from "../augmentRules";

// selectModal 설명문
export const getAugmentSelDesc = (augment, pokemon = null, battle = null) => {
  if (typeof augment.selDesc === "function") return augment.selDesc(pokemon, battle);
  if (augment.selDesc) return augment.selDesc;
  if (typeof augment.desc === "function") return augment.desc(pokemon);
  return augment.desc || "";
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
  const augType = getAugmentType(augment);
  const isPerm = isPermanentAugment(augment);
  if (augType === AUGMENT_TYPE.SYNERGY) return attachAugmentScreenTag(augment, `3개의 증강이 공명하여 "${rawName}" 시너지가 활성화되었다!`);
  if (augType === AUGMENT_TYPE.CURSE) return attachAugmentScreenTag(augment, `${names} "${rawName}" ${isPerm ? "영구 디버프" : "디버프"}를 얻었다!`);
  if (augType === AUGMENT_TYPE.BUFF) return attachAugmentScreenTag(augment, `${names} "${rawName}" ${isPerm ? "영구 버프" : "버프"}를 얻었다!`);
  return attachAugmentScreenTag(augment, `${names} "${rawName}" 효과를 얻었다!`);
};

// 증강 획득 로그 텍스트
export const getAugmentLogModalText = (augment, target = null, prevPokeName = "", options = null) => {
  if (typeof augment.logModalText === "function") return augment.logModalText(target, prevPokeName, options);
  if (augment.logModalText) return augment.logModalText;
  if (typeof augment.desc === "function") return augment.desc(target);
  return augment.desc || "";
};

// 증강 현황 모달 텍스트
export const getAugmentStatusModalText = (augment, pokemon = null, battle = null, options = null) => {
  if (typeof augment.statusModalText === "function") return augment.statusModalText(pokemon, battle, options);
  if (augment.statusModalText) return augment.statusModalText;
  if (typeof augment.desc === "function") return augment.desc(pokemon);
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
  if (typeof augment.desc === "function") return augment.desc(pokemon);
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
