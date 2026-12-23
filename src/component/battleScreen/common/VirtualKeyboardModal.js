import React, { startTransition, useEffect, useRef, useState } from "react";
import styled, { keyframes } from "styled-components";

const CHOSEONG = [
  "ㄱ", "ㄲ", "ㄴ", "ㄷ", "ㄸ", "ㄹ", "ㅁ", "ㅂ", "ㅃ", "ㅅ",
  "ㅆ", "ㅇ", "ㅈ", "ㅉ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ",
];

const JUNGSEONG = [
  "ㅏ", "ㅐ", "ㅑ", "ㅒ", "ㅓ", "ㅔ", "ㅕ", "ㅖ", "ㅗ", "ㅘ",
  "ㅙ", "ㅚ", "ㅛ", "ㅜ", "ㅝ", "ㅞ", "ㅟ", "ㅠ", "ㅡ", "ㅢ", "ㅣ",
];

const JONGSEONG = [
  "", "ㄱ", "ㄲ", "ㄳ", "ㄴ", "ㄵ", "ㄶ", "ㄷ", "ㄹ", "ㄺ",
  "ㄻ", "ㄼ", "ㄽ", "ㄾ", "ㄿ", "ㅀ", "ㅁ", "ㅂ", "ㅄ", "ㅅ",
  "ㅆ", "ㅇ", "ㅈ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ",
];

const COMPOUND_VOWEL = {
  "ㅗ+ㅏ": "ㅘ",
  "ㅗ+ㅐ": "ㅙ",
  "ㅗ+ㅣ": "ㅚ",
  "ㅜ+ㅓ": "ㅝ",
  "ㅜ+ㅔ": "ㅞ",
  "ㅜ+ㅣ": "ㅟ",
  "ㅡ+ㅣ": "ㅢ",
};

const SPLIT_VOWEL = {
  "ㅘ": ["ㅗ", "ㅏ"],
  "ㅙ": ["ㅗ", "ㅐ"],
  "ㅚ": ["ㅗ", "ㅣ"],
  "ㅝ": ["ㅜ", "ㅓ"],
  "ㅞ": ["ㅜ", "ㅔ"],
  "ㅟ": ["ㅜ", "ㅣ"],
  "ㅢ": ["ㅡ", "ㅣ"],
};

const COMPOUND_JONG = {
  "ㄱ+ㅅ": "ㄳ",
  "ㄴ+ㅈ": "ㄵ",
  "ㄴ+ㅎ": "ㄶ",
  "ㄹ+ㄱ": "ㄺ",
  "ㄹ+ㅁ": "ㄻ",
  "ㄹ+ㅂ": "ㄼ",
  "ㄹ+ㅅ": "ㄽ",
  "ㄹ+ㅌ": "ㄾ",
  "ㄹ+ㅍ": "ㄿ",
  "ㄹ+ㅎ": "ㅀ",
  "ㅂ+ㅅ": "ㅄ",
};

const SPLIT_JONG = {
  "ㄳ": ["ㄱ", "ㅅ"],
  "ㄵ": ["ㄴ", "ㅈ"],
  "ㄶ": ["ㄴ", "ㅎ"],
  "ㄺ": ["ㄹ", "ㄱ"],
  "ㄻ": ["ㄹ", "ㅁ"],
  "ㄼ": ["ㄹ", "ㅂ"],
  "ㄽ": ["ㄹ", "ㅅ"],
  "ㄾ": ["ㄹ", "ㅌ"],
  "ㄿ": ["ㄹ", "ㅍ"],
  "ㅀ": ["ㄹ", "ㅎ"],
  "ㅄ": ["ㅂ", "ㅅ"],
};

const composeSyllable = (choIdx, jungIdx, jongIdx = 0) =>
  String.fromCharCode(0xac00 + choIdx * 21 * 28 + jungIdx * 28 + jongIdx);

const decomposeSyllable = (ch) => {
  const code = ch.charCodeAt(0);
  if (code < 0xac00 || code > 0xd7a3) return null;
  const offset = code - 0xac00;
  const choIdx = Math.floor(offset / (21 * 28));
  const jungIdx = Math.floor((offset % (21 * 28)) / 28);
  const jongIdx = offset % 28;
  return { choIdx, jungIdx, jongIdx };
};

const appendHangulJamo = (text, jamo) => {
  const isConsonant = CHOSEONG.includes(jamo);
  const isVowel = JUNGSEONG.includes(jamo);
  if (!isConsonant && !isVowel) return text + jamo;

  if (!text) return text + jamo;
  const last = text.slice(-1);
  const rest = text.slice(0, -1);
  const syl = decomposeSyllable(last);

  if (isVowel) {
    const jungIdx = JUNGSEONG.indexOf(jamo);
    // 앞 글자가 단독 자음(초성)인 경우 -> 결합
    const loneChoIdx = CHOSEONG.indexOf(last);
    if (loneChoIdx !== -1) {
      return rest + composeSyllable(loneChoIdx, jungIdx, 0);
    }
    if (syl) {
      // 받침이 없으면 이중모음 결합 시도
      if (syl.jongIdx === 0) {
        const curVowel = JUNGSEONG[syl.jungIdx];
        const merged = COMPOUND_VOWEL[`${curVowel}+${jamo}`];
        if (merged) {
          return rest + composeSyllable(syl.choIdx, JUNGSEONG.indexOf(merged), 0);
        }
        return text + jamo;
      }
      // 받침이 있으면 도깨비불 현상(종성 -> 다음 글자 초성)
      const jongChar = JONGSEONG[syl.jongIdx];
      const split = SPLIT_JONG[jongChar];
      if (split) {
        const [remainJong, nextCho] = split;
        const remainJongIdx = JONGSEONG.indexOf(remainJong);
        const nextChoIdx = CHOSEONG.indexOf(nextCho);
        return rest + composeSyllable(syl.choIdx, syl.jungIdx, remainJongIdx) + composeSyllable(nextChoIdx, jungIdx, 0);
      }
      const nextChoIdx = CHOSEONG.indexOf(jongChar);
      if (nextChoIdx !== -1) {
        return rest + composeSyllable(syl.choIdx, syl.jungIdx, 0) + composeSyllable(nextChoIdx, jungIdx, 0);
      }
    }
    return text + jamo;
  }

  // 자음 입력
  if (syl && syl.jongIdx === 0) {
    const jongIdx = JONGSEONG.indexOf(jamo);
    if (jongIdx > 0) {
      return rest + composeSyllable(syl.choIdx, syl.jungIdx, jongIdx);
    }
  } else if (syl && syl.jongIdx > 0) {
    const curJong = JONGSEONG[syl.jongIdx];
    const mergedJong = COMPOUND_JONG[`${curJong}+${jamo}`];
    if (mergedJong) {
      return rest + composeSyllable(syl.choIdx, syl.jungIdx, JONGSEONG.indexOf(mergedJong));
    }
  }
  return text + jamo;
};

const backspaceHangul = (text) => {
  if (!text) return "";
  const last = text.slice(-1);
  const rest = text.slice(0, -1);
  const syl = decomposeSyllable(last);
  if (!syl) return rest;

  if (syl.jongIdx > 0) {
    const curJong = JONGSEONG[syl.jongIdx];
    const split = SPLIT_JONG[curJong];
    if (split) {
      return rest + composeSyllable(syl.choIdx, syl.jungIdx, JONGSEONG.indexOf(split[0]));
    }
    return rest + composeSyllable(syl.choIdx, syl.jungIdx, 0);
  }

  const curVowel = JUNGSEONG[syl.jungIdx];
  const splitV = SPLIT_VOWEL[curVowel];
  if (splitV) {
    return rest + composeSyllable(syl.choIdx, JUNGSEONG.indexOf(splitV[0]), 0);
  }
  return rest + CHOSEONG[syl.choIdx];
};

const KO_ROWS = [
  ["ㅂ", "ㅈ", "ㄷ", "ㄱ", "ㅅ", "ㅛ", "ㅕ", "ㅑ", "ㅐ", "ㅔ"],
  ["ㅁ", "ㄴ", "ㅇ", "ㄹ", "ㅎ", "ㅗ", "ㅓ", "ㅏ", "ㅣ"],
  ["ㅋ", "ㅌ", "ㅊ", "ㅍ", "ㅠ", "ㅜ", "ㅡ"],
];

const KO_SHIFT_MAP = {
  "ㅂ": "ㅃ",
  "ㅈ": "ㅉ",
  "ㄷ": "ㄸ",
  "ㄱ": "ㄲ",
  "ㅅ": "ㅆ",
  "ㅐ": "ㅒ",
  "ㅔ": "ㅖ",
};

const CHEONJIIN_CONSONANT_GROUPS = {
  "ㄱㅋ": ["ㄱ", "ㅋ", "ㄲ"],
  "ㄴㄹ": ["ㄴ", "ㄹ"],
  "ㄷㅌ": ["ㄷ", "ㅌ", "ㄸ"],
  "ㅂㅍ": ["ㅂ", "ㅍ", "ㅃ"],
  "ㅅㅎ": ["ㅅ", "ㅎ", "ㅆ"],
  "ㅈㅊ": ["ㅈ", "ㅊ", "ㅉ"],
  "ㅇㅁ": ["ㅇ", "ㅁ"],
};

const CHEONJIIN_VOWEL_TRANSITION = {
  "ㆍ+ㅣ": "ㅓ",
  "ㆍ+ㅡ": "ㅗ",
  "ㆍㆍ+ㅣ": "ㅕ",
  "ㆍㆍ+ㅡ": "ㅛ",
  "ㅣ+ㆍ": "ㅏ",
  "ㅏ+ㆍ": "ㅑ",
  "ㅏ+ㅣ": "ㅐ",
  "ㅑ+ㅣ": "ㅒ",
  "ㅓ+ㅣ": "ㅔ",
  "ㅕ+ㅣ": "ㅖ",
  "ㅗ+ㅣ": "ㅚ",
  "ㅚ+ㆍ": "ㅘ",
  "ㅘ+ㅣ": "ㅙ",
  "ㅡ+ㅣ": "ㅢ",
  "ㅡ+ㆍ": "ㅜ",
  "ㅜ+ㅣ": "ㅟ",
  "ㅜ+ㆍ": "ㅠ",
  "ㅠ+ㅣ": "ㅝ",
  "ㅝ+ㅣ": "ㅞ",
};

const appendCheonjiinVowel = (text, key) => {
  // 직전이 ㆍㆍ 인 경우
  if (text.endsWith("ㆍㆍ")) {
    const rest = text.slice(0, -2);
    const merged = CHEONJIIN_VOWEL_TRANSITION[`ㆍㆍ+${key}`];
    if (merged) {
      return appendHangulJamo(rest, merged);
    }
    if (key === "ㆍ") {
      return rest + "ㆍ";
    }
    return text + key;
  }

  // 직전이 ㆍ 인 경우
  if (text.endsWith("ㆍ")) {
    const rest = text.slice(0, -1);
    if (key === "ㆍ") {
      return text + "ㆍ";
    }
    const merged = CHEONJIIN_VOWEL_TRANSITION[`ㆍ+${key}`];
    if (merged) {
      return appendHangulJamo(rest, merged);
    }
    return text + key;
  }

  if (!text) return key;
  const last = text.slice(-1);
  const rest = text.slice(0, -1);
  const syl = decomposeSyllable(last);

  if (syl) {
    if (syl.jongIdx === 0) {
      const curVowel = JUNGSEONG[syl.jungIdx];
      const merged = CHEONJIIN_VOWEL_TRANSITION[`${curVowel}+${key}`];
      if (merged) {
        return rest + composeSyllable(syl.choIdx, JUNGSEONG.indexOf(merged), 0);
      }
      return text + key;
    }
    // 받침이 있는 상태에서 모음(ㅣ/ㆍ/ㅡ) 입력 시 도깨비불 현상
    const jongChar = JONGSEONG[syl.jongIdx];
    const split = SPLIT_JONG[jongChar];
    if (split) {
      const [remainJong, nextCho] = split;
      const remainJongIdx = JONGSEONG.indexOf(remainJong);
      const nextChoIdx = CHOSEONG.indexOf(nextCho);
      const base = rest + composeSyllable(syl.choIdx, syl.jungIdx, remainJongIdx) + CHOSEONG[nextChoIdx];
      return key === "ㆍ" ? base + "ㆍ" : appendHangulJamo(base, key);
    }
    const nextChoIdx = CHOSEONG.indexOf(jongChar);
    if (nextChoIdx !== -1) {
      const base = rest + composeSyllable(syl.choIdx, syl.jungIdx, 0) + CHOSEONG[nextChoIdx];
      return key === "ㆍ" ? base + "ㆍ" : appendHangulJamo(base, key);
    }
    return text + key;
  }

  // 단독 모음 뒤에 이어지는 경우
  const loneMerged = CHEONJIIN_VOWEL_TRANSITION[`${last}+${key}`];
  if (loneMerged) {
    return rest + loneMerged;
  }
  return key === "ㆍ" ? text + "ㆍ" : appendHangulJamo(text, key);
};

const EN_ROWS = [
  ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"],
  ["a", "s", "d", "f", "g", "h", "j", "k", "l"],
  ["z", "x", "c", "v", "b", "n", "m"],
];

const NUM_ROW = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];

const VirtualKeyboardModal = ({
  isOpen,
  value = "",
  placeholder = "검색어를 입력하세요...",
  onChange,
  onClose,
}) => {
  const [lang, setLang] = useState("ko");
  const [isShift, setIsShift] = useState(false);
  const [koLayout, setKoLayout] = useState(() => {
    try {
      return localStorage.getItem("virtual_kb_ko_layout") === "cheonjiin" ? "cheonjiin" : "qwerty";
    } catch {
      return "qwerty";
    }
  });
  const cheonjiinCycleRef = useRef({ groupKey: null, step: 0, time: 0 });
  const [draftValue, setDraftValue] = useState(value);
  const draftRef = useRef(value);
  const syncTimerRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      draftRef.current = value;
      setDraftValue(value);
    }
    return () => {
      if (syncTimerRef.current) {
        clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
    };
  }, [isOpen, value]);

  const commitValue = (nextText, immediate = false) => {
    draftRef.current = nextText;
    setDraftValue(nextText);
    if (syncTimerRef.current) {
      clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    if (immediate) {
      onChange?.(nextText);
      return;
    }
    syncTimerRef.current = setTimeout(() => {
      syncTimerRef.current = null;
      startTransition(() => {
        onChange?.(draftRef.current);
      });
    }, 55);
  };

  const handleClose = () => {
    if (syncTimerRef.current) {
      clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
      onChange?.(draftRef.current);
    }
    onClose?.();
  };

  const toggleKoLayout = () => {
    setKoLayout((prev) => {
      const next = prev === "qwerty" ? "cheonjiin" : "qwerty";
      try {
        localStorage.setItem("virtual_kb_ko_layout", next);
      } catch {}
      cheonjiinCycleRef.current = { groupKey: null, step: 0, time: 0 };
      setIsShift(false);
      return next;
    });
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === "Escape" || e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        handleClose();
        return;
      }
      if (e.key === "Backspace") {
        e.preventDefault();
        e.stopPropagation();
        commitValue(backspaceHangul(draftRef.current));
        return;
      }
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        e.stopPropagation();
        commitValue(appendHangulJamo(draftRef.current, e.key));
      }
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  const handleKeyPress = (char) => {
    cheonjiinCycleRef.current = { groupKey: null, step: 0, time: 0 };
    const cur = draftRef.current;
    if (lang === "ko") {
      const nextChar = isShift && KO_SHIFT_MAP[char] ? KO_SHIFT_MAP[char] : char;
      commitValue(appendHangulJamo(cur, nextChar));
    } else {
      const nextChar = isShift ? char.toUpperCase() : char;
      commitValue(cur + nextChar);
    }
    if (isShift) setIsShift(false);
  };

  const handleCheonjiinConsonant = (groupKey) => {
    const group = CHEONJIIN_CONSONANT_GROUPS[groupKey];
    if (!group) return;
    const cur = draftRef.current;
    const now = Date.now();
    const prev = cheonjiinCycleRef.current;
    const isSameGroup = prev.groupKey === groupKey && now - prev.time < 900;

    if (isSameGroup && cur.length > 0) {
      const nextStep = (prev.step + 1) % group.length;
      const nextChar = group[nextStep];
      const last = cur.slice(-1);
      const rest = cur.slice(0, -1);

      // 단독 초성 순환
      if (last === group[prev.step]) {
        cheonjiinCycleRef.current = { groupKey, step: nextStep, time: now };
        commitValue(rest + nextChar);
        return;
      }

      // 종성 순환
      const syl = decomposeSyllable(last);
      if (syl && syl.jongIdx > 0 && JONGSEONG[syl.jongIdx] === group[prev.step]) {
        const nextJongIdx = JONGSEONG.indexOf(nextChar);
        if (nextJongIdx > 0) {
          cheonjiinCycleRef.current = { groupKey, step: nextStep, time: now };
          commitValue(rest + composeSyllable(syl.choIdx, syl.jungIdx, nextJongIdx));
          return;
        }
        // ㄸ/ㅃ/ㅉ 등 종성 불가 자음은 한 칸 더 넘김
        const skipStep = (nextStep + 1) % group.length;
        const skipJongIdx = JONGSEONG.indexOf(group[skipStep]);
        if (skipJongIdx > 0) {
          cheonjiinCycleRef.current = { groupKey, step: skipStep, time: now };
          commitValue(rest + composeSyllable(syl.choIdx, syl.jungIdx, skipJongIdx));
          return;
        }
      }
    }

    cheonjiinCycleRef.current = { groupKey, step: 0, time: now };
    commitValue(appendHangulJamo(cur, group[0]));
  };

  const handleCheonjiinVowel = (vowelKey) => {
    cheonjiinCycleRef.current = { groupKey: null, step: 0, time: 0 };
    commitValue(appendCheonjiinVowel(draftRef.current, vowelKey));
  };

  const rows = lang === "ko" ? KO_ROWS : EN_ROWS;
  const isCheonjiin = lang === "ko" && koLayout === "cheonjiin";

  return (
    <Overlay
      onClick={(e) => {
        e.stopPropagation();
        handleClose();
      }}
    >
      <Sheet onClick={(e) => e.stopPropagation()}>
        <PreviewBar>
          <PreviewText $empty={!draftValue}>{draftValue || placeholder}</PreviewText>
          {lang === "ko" && (
            <LayoutToggleBtn
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                toggleKoLayout();
              }}
              title="한글 키보드 배열 전환"
            >
              {koLayout === "cheonjiin" ? "천지인" : "두벌식"}
            </LayoutToggleBtn>
          )}
          {draftValue && (
            <ClearBtn
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                cheonjiinCycleRef.current = { groupKey: null, step: 0, time: 0 };
                commitValue("", true);
              }}
              title="전체 지우기"
            >
              전체삭제
            </ClearBtn>
          )}
          <DoneBtn
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              handleClose();
            }}
          >
            완료
          </DoneBtn>
        </PreviewBar>

        <KeyRow>
          {NUM_ROW.map((num) => (
            <NumKey
              key={num}
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                cheonjiinCycleRef.current = { groupKey: null, step: 0, time: 0 };
                commitValue(draftRef.current + num);
              }}
            >
              {num}
            </NumKey>
          ))}
        </KeyRow>

        {isCheonjiin ? (
          <>
            <KeyRow>
              <CheonjiinKey
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  handleCheonjiinVowel("ㅣ");
                }}
              >
                ㅣ
              </CheonjiinKey>
              <CheonjiinKey
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  handleCheonjiinVowel("ㆍ");
                }}
              >
                ㆍ
              </CheonjiinKey>
              <CheonjiinKey
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  handleCheonjiinVowel("ㅡ");
                }}
              >
                ㅡ
              </CheonjiinKey>
              <CheonjiinSideKey
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  cheonjiinCycleRef.current = { groupKey: null, step: 0, time: 0 };
                  commitValue(backspaceHangul(draftRef.current));
                }}
                title="지우기"
              >
                ⌫
              </CheonjiinSideKey>
            </KeyRow>

            <KeyRow>
              <CheonjiinKey
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  handleCheonjiinConsonant("ㄱㅋ");
                }}
              >
                ㄱㅋ
              </CheonjiinKey>
              <CheonjiinKey
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  handleCheonjiinConsonant("ㄴㄹ");
                }}
              >
                ㄴㄹ
              </CheonjiinKey>
              <CheonjiinKey
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  handleCheonjiinConsonant("ㄷㅌ");
                }}
              >
                ㄷㅌ
              </CheonjiinKey>
              <CheonjiinSideKey
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  cheonjiinCycleRef.current = { groupKey: null, step: 0, time: 0 };
                  commitValue(draftRef.current + " ");
                }}
              >
                띄어
              </CheonjiinSideKey>
            </KeyRow>

            <KeyRow>
              <CheonjiinKey
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  handleCheonjiinConsonant("ㅂㅍ");
                }}
              >
                ㅂㅍ
              </CheonjiinKey>
              <CheonjiinKey
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  handleCheonjiinConsonant("ㅅㅎ");
                }}
              >
                ㅅㅎ
              </CheonjiinKey>
              <CheonjiinKey
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  handleCheonjiinConsonant("ㅈㅊ");
                }}
              >
                ㅈㅊ
              </CheonjiinKey>
              <CheonjiinSideKey
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  cheonjiinCycleRef.current = { groupKey: null, step: 0, time: 0 };
                  setLang("en");
                  setIsShift(false);
                }}
              >
                한/영
              </CheonjiinSideKey>
            </KeyRow>

            <KeyRow>
              <CheonjiinSideKey
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  toggleKoLayout();
                }}
              >
                두벌식
              </CheonjiinSideKey>
              <CheonjiinKey
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  handleCheonjiinConsonant("ㅇㅁ");
                }}
              >
                ㅇㅁ
              </CheonjiinKey>
              <CheonjiinSideKey
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  cheonjiinCycleRef.current = { groupKey: null, step: 0, time: 0 };
                  commitValue("", true);
                }}
              >
                초기화
              </CheonjiinSideKey>
              <CheonjiinConfirmKey
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  handleClose();
                }}
              >
                검색
              </CheonjiinConfirmKey>
            </KeyRow>
          </>
        ) : (
          <>
            <KeyRow>
              {rows[0].map((ch) => {
                const display = lang === "ko" ? (isShift && KO_SHIFT_MAP[ch] ? KO_SHIFT_MAP[ch] : ch) : isShift ? ch.toUpperCase() : ch;
                return (
                  <KeyBtn
                    key={ch}
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      handleKeyPress(ch);
                    }}
                  >
                    {display}
                  </KeyBtn>
                );
              })}
            </KeyRow>

            <KeyRow $pad>
              {rows[1].map((ch) => {
                const display = lang === "ko" ? ch : isShift ? ch.toUpperCase() : ch;
                return (
                  <KeyBtn
                    key={ch}
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      handleKeyPress(ch);
                    }}
                  >
                    {display}
                  </KeyBtn>
                );
              })}
            </KeyRow>

            <KeyRow>
              <ActionKey
                type="button"
                $active={isShift}
                onPointerDown={(e) => {
                  e.preventDefault();
                  setIsShift((prev) => !prev);
                }}
                title="쌍자음 / 대문자"
              >
                ⇧
              </ActionKey>
              {rows[2].map((ch) => {
                const display = lang === "ko" ? ch : isShift ? ch.toUpperCase() : ch;
                return (
                  <KeyBtn
                    key={ch}
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      handleKeyPress(ch);
                    }}
                  >
                    {display}
                  </KeyBtn>
                );
              })}
              <ActionKey
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  commitValue(backspaceHangul(draftRef.current));
                }}
                title="지우기"
              >
                ⌫
              </ActionKey>
            </KeyRow>

            <KeyRow>
              <ModeKey
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  setLang((prev) => (prev === "ko" ? "en" : "ko"));
                  setIsShift(false);
                }}
              >
                {lang === "ko" ? "한/영" : "영/한"}
              </ModeKey>
              <SpaceKey
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  commitValue(draftRef.current + " ");
                }}
              >
                띄어쓰기
              </SpaceKey>
              <ConfirmKey
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  handleClose();
                }}
              >
                검색
              </ConfirmKey>
            </KeyRow>
          </>
        )}
      </Sheet>
    </Overlay>
  );
};

export default VirtualKeyboardModal;

const slideUp = keyframes`
  from {
    transform: translateY(20px);
    opacity: 0;
  }
  to {
    transform: translateY(0);
    opacity: 1;
  }
`;

const Overlay = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background: rgba(0, 0, 0, 0.38);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  z-index: 10200;
  touch-action: none;
  overscroll-behavior: none;
`;

const Sheet = styled.div`
  width: 100%;
  max-width: 480px;
  background: rgba(15, 23, 42, 0.98);
  border-top: 1.5px solid rgba(100, 255, 218, 0.35);
  border-radius: 14px 14px 0 0;
  padding: 10px 8px calc(10px + env(safe-area-inset-bottom, 0px));
  display: flex;
  flex-direction: column;
  gap: 6px;
  box-shadow: 0 -10px 30px rgba(0, 0, 0, 0.75);
  animation: ${slideUp} 0.16s ease-out;
  box-sizing: border-box;
  user-select: none;
  touch-action: manipulation;
`;

const PreviewBar = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  background: rgba(30, 41, 59, 0.9);
  border: 1px solid rgba(100, 255, 218, 0.35);
  border-radius: 8px;
  padding: 6px 8px;
`;

const PreviewText = styled.div`
  flex: 1;
  min-width: 0;
  font-size: 0.9rem;
  font-weight: 600;
  color: ${(props) => (props.$empty ? "#64748b" : "#f8fafc")};
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const LayoutToggleBtn = styled.button`
  padding: 4px 8px;
  border-radius: 6px;
  border: 1px solid rgba(56, 189, 248, 0.5);
  background: rgba(56, 189, 248, 0.16);
  color: #7dd3fc;
  font-size: 0.72rem;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
  flex-shrink: 0;
`;

const ClearBtn = styled.button`
  padding: 4px 8px;
  border-radius: 6px;
  border: 1px solid rgba(248, 113, 113, 0.45);
  background: rgba(239, 68, 68, 0.15);
  color: #fca5a5;
  font-size: 0.72rem;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
  flex-shrink: 0;
`;

const DoneBtn = styled.button`
  padding: 4px 10px;
  border-radius: 6px;
  border: 1px solid rgba(100, 255, 218, 0.65);
  background: rgba(20, 184, 166, 0.25);
  color: #64ffda;
  font-size: 0.76rem;
  font-weight: 800;
  font-family: inherit;
  cursor: pointer;
  flex-shrink: 0;
`;

const KeyRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: ${(props) => (props.$pad ? "0 14px" : "0")};
`;

const KeyBtn = styled.button`
  flex: 1;
  min-width: 0;
  height: 40px;
  border-radius: 7px;
  border: 1px solid rgba(148, 163, 184, 0.25);
  background: rgba(30, 41, 59, 0.95);
  color: #f8fafc;
  font-size: 1rem;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  touch-action: manipulation;
  transition: transform 0.06s ease, background 0.1s ease;

  &:active {
    transform: scale(0.94);
    background: rgba(100, 255, 218, 0.25);
    border-color: #64ffda;
  }
`;

const NumKey = styled(KeyBtn)`
  height: 32px;
  font-size: 0.85rem;
  background: rgba(15, 23, 42, 0.9);
  color: #cbd5e1;
`;

const ActionKey = styled(KeyBtn)`
  flex: 1.35;
  background: ${(props) => (props.$active ? "rgba(20, 184, 166, 0.35)" : "rgba(51, 65, 85, 0.92)")};
  border-color: ${(props) => (props.$active ? "#64ffda" : "rgba(148, 163, 184, 0.3)")};
  color: ${(props) => (props.$active ? "#64ffda" : "#e2e8f0")};
  font-size: 0.95rem;
`;

const ModeKey = styled(ActionKey)`
  flex: 1.4;
  font-size: 0.82rem;
`;

const SpaceKey = styled(KeyBtn)`
  flex: 3.4;
  font-size: 0.82rem;
  color: #cbd5e1;
`;

const ConfirmKey = styled(ActionKey)`
  flex: 1.4;
  background: rgba(20, 184, 166, 0.28);
  border-color: rgba(100, 255, 218, 0.6);
  color: #64ffda;
  font-size: 0.84rem;
`;

const CheonjiinKey = styled(KeyBtn)`
  height: 44px;
  font-size: 1.05rem;
`;

const CheonjiinSideKey = styled(ActionKey)`
  flex: 1;
  height: 44px;
  font-size: 0.82rem;
`;

const CheonjiinConfirmKey = styled(ConfirmKey)`
  flex: 1;
  height: 44px;
`;
