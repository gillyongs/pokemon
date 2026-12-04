import React, { useState, useMemo, useRef } from "react";
import styled from "styled-components";
import PokemonData from "../../../entity/Pokemon/PokemonData";
import { KEYBOARD_PRIORITY, useKeyboardFocus, useKeyboardLayer } from "../../../util/useKeyboardLayer";

export const STAT_KEYS = ["hp", "atk", "def", "catk", "cdef", "speed"];
export const GRID_STAT_KEYS = ["hp", "speed", "atk", "catk", "def", "cdef"];

const STAT_NAMES = {
  hp: "HP",
  atk: "공격",
  def: "방어",
  catk: "특공",
  cdef: "특방",
  speed: "스피드",
};

const NATURE_STAT_OPTIONS = [
  { key: "atk", label: "공격" },
  { key: "def", label: "방어" },
  { key: "catk", label: "특공" },
  { key: "cdef", label: "특방" },
  { key: "speed", label: "스피드" },
];

const NATURE_TABLE = {
  "atk-def": { name: "외로운", text: "공격▲ 방어▼" },
  "atk-catk": { name: "고집", text: "공격▲ 특공▼" },
  "atk-cdef": { name: "개구쟁이", text: "공격▲ 특방▼" },
  "atk-speed": { name: "용감", text: "공격▲ 스피드▼" },

  "def-atk": { name: "대담", text: "방어▲ 공격▼" },
  "def-catk": { name: "장난꾸러기", text: "방어▲ 특공▼" },
  "def-cdef": { name: "촐랑", text: "방어▲ 특방▼" },
  "def-speed": { name: "무사태평", text: "방어▲ 스피드▼" },

  "catk-atk": { name: "조심", text: "특공▲ 공격▼" },
  "catk-def": { name: "의젓", text: "특공▲ 방어▼" },
  "catk-cdef": { name: "덜렁", text: "특공▲ 특방▼" },
  "catk-speed": { name: "냉정", text: "특공▲ 스피드▼" },

  "cdef-atk": { name: "차분", text: "특방▲ 공격▼" },
  "cdef-def": { name: "얌전", text: "특방▲ 방어▼" },
  "cdef-catk": { name: "신중", text: "특방▲ 특공▼" },
  "cdef-speed": { name: "건방", text: "특방▲ 스피드▼" },

  "speed-atk": { name: "겁쟁이", text: "스피드▲ 공격▼" },
  "speed-def": { name: "성급", text: "스피드▲ 방어▼" },
  "speed-catk": { name: "명랑", text: "스피드▲ 특공▼" },
  "speed-cdef": { name: "천진난만", text: "스피드▲ 특방▼" },
};

export const NATURE_LIST = [
  { name: "고집", up: "atk", down: "catk", text: "공격▲ 특공▼" },
  { name: "명랑", up: "speed", down: "catk", text: "스피드▲ 특공▼" },
  { name: "조심", up: "catk", down: "atk", text: "특공▲ 공격▼" },
  { name: "겁쟁이", up: "speed", down: "atk", text: "스피드▲ 공격▼" },
  { name: "대담", up: "def", down: "atk", text: "방어▲ 공격▼" },
  { name: "장난꾸러기", up: "def", down: "catk", text: "방어▲ 특공▼" },
  { name: "차분", up: "cdef", down: "atk", text: "특방▲ 공격▼" },
  { name: "신중", up: "cdef", down: "catk", text: "특방▲ 특공▼" },
  { name: "용감", up: "atk", down: "speed", text: "공격▲ 스피드▼" },
  { name: "냉정", up: "catk", down: "speed", text: "특공▲ 스피드▼" },
  { name: "무사태평", up: "def", down: "speed", text: "방어▲ 스피드▼" },
  { name: "건방", up: "cdef", down: "speed", text: "특방▲ 스피드▼" },
  { name: "천진난만", up: "speed", down: "cdef", text: "스피드▲ 특방▼" },
  { name: "성급", up: "speed", down: "def", text: "스피드▲ 방어▼" },
  { name: "외로운", up: "atk", down: "def", text: "공격▲ 방어▼" },
  { name: "개구쟁이", up: "atk", down: "cdef", text: "공격▲ 특방▼" },
  { name: "덜렁", up: "catk", down: "cdef", text: "특공▲ 특방▼" },
  { name: "의젓", up: "catk", down: "def", text: "특공▲ 방어▼" },
  { name: "얌전", up: "cdef", down: "def", text: "특방▲ 방어▼" },
  { name: "노력 (무보정)", up: null, down: null, text: "효과 없음" },
];

export const getNatureInfo = (up, down) => {
  if (!up && !down) {
    return { name: "노력", text: "무보정", isError: false, isValid: true };
  }
  if (up === down) {
    return { name: "노력", text: "무보정", isError: false, isValid: true };
  }
  if (up && !down) {
    return { name: "하락 미선택", text: "", isError: true, isValid: false };
  }
  if (!up && down) {
    return { name: "상승 미선택", text: "", isError: true, isValid: false };
  }
  const key = `${up}-${down}`;
  if (NATURE_TABLE[key]) {
    return { ...NATURE_TABLE[key], isError: false, isValid: true };
  }
  return {
    name: "사용자 설정",
    text: `${STAT_NAMES[up] || "없음"}▲ ${STAT_NAMES[down] || "없음"}▼`,
    isError: false,
    isValid: true,
  };
};



export const calculateStat = (base, iv, ev, isHp = false, natureUp = false, natureDown = false) => {
  if (isHp) {
    const raw = base * 2 + Math.floor(ev / 4) + iv;
    return Math.floor(raw / 2) + 60;
  }
  const raw = base * 2 + Math.floor(ev / 4) + iv;
  let val = Math.floor(raw / 2) + 5;
  if (natureUp && !natureDown) val = Math.floor(val * 1.1);
  if (natureDown && !natureUp) val = Math.floor(val * 0.9);
  return val;
};

const StatAdjustmentModal = ({ pokemon, currentHp, currentStat, currentEvs, currentNature, onSave, onClose }) => {
  const showFocus = useKeyboardFocus();
  const [focusState, setFocusState] = useState({ zone: "confirm", idx: 0, subIdx: 3 }); // zone: "close" | "natureUp" | "natureDown" | "presets" | "stats" | "confirm"
  const evInputRefs = useRef({});
  const baseData = useMemo(() => {
    return (
      PokemonData.getPokemonDataByUniqueKey(pokemon.uniqueKey) || {
        hp: 100,
        atk: 100,
        def: 100,
        catk: 100,
        cdef: 100,
        speed: 100,
      }
    );
  }, [pokemon]);

  const defaultEvs = useMemo(() => {
    return (
      currentEvs ||
      pokemon.evs || {
        hp: 0,
        atk: 0,
        def: 0,
        catk: 0,
        cdef: 0,
        speed: 0,
      }
    );
  }, [currentEvs, pokemon]);

  const defaultNature = useMemo(() => {
    return currentNature || pokemon.nature || { up: "atk", down: "catk" };
  }, [currentNature, pokemon]);

  const [evs, setEvs] = useState({ ...defaultEvs });
  const [nature, setNature] = useState({ ...defaultNature });
  const ivs = useMemo(() => ({
    hp: 31,
    atk: 31,
    def: 31,
    catk: 31,
    cdef: 31,
    speed: 31,
  }), []);

  const maxAllowedEv = 508;
  const totalEv = Object.values(evs).reduce((a, b) => a + (Number(b) || 0), 0);
  const remainingEv = maxAllowedEv - totalEv;
  const isOverEv = totalEv > maxAllowedEv;
  const overEv = totalEv - maxAllowedEv;

  const calculatedStats = useMemo(() => {
    const isUp = (key) => nature.up === key && nature.down !== key;
    const isDown = (key) => nature.down === key && nature.up !== key;

    const hp = calculateStat(baseData.hp, ivs.hp, evs.hp || 0, true);
    const stat = {
      atk: calculateStat(baseData.atk, ivs.atk, evs.atk || 0, false, isUp("atk"), isDown("atk")),
      def: calculateStat(baseData.def, ivs.def, evs.def || 0, false, isUp("def"), isDown("def")),
      catk: calculateStat(baseData.catk, ivs.catk, evs.catk || 0, false, isUp("catk"), isDown("catk")),
      cdef: calculateStat(baseData.cdef, ivs.cdef, evs.cdef || 0, false, isUp("cdef"), isDown("cdef")),
      speed: calculateStat(baseData.speed, ivs.speed, evs.speed || 0, false, isUp("speed"), isDown("speed")),
    };

    let megaData = null;
    if (pokemon.megaData) {
      const megaBase = PokemonData.getPokemonDataByUniqueKey(pokemon.megaData.uniqueKey);
      if (megaBase) {
        megaData = {
          ...pokemon.megaData,
          stat: {
            atk: calculateStat(megaBase.atk, ivs.atk, evs.atk || 0, false, isUp("atk"), isDown("atk")),
            def: calculateStat(megaBase.def, ivs.def, evs.def || 0, false, isUp("def"), isDown("def")),
            catk: calculateStat(megaBase.catk, ivs.catk, evs.catk || 0, false, isUp("catk"), isDown("catk")),
            cdef: calculateStat(megaBase.cdef, ivs.cdef, evs.cdef || 0, false, isUp("cdef"), isDown("cdef")),
            speed: calculateStat(megaBase.speed, ivs.speed, evs.speed || 0, false, isUp("speed"), isDown("speed")),
          },
        };
      }
    }

    return { hp, stat, megaData };
  }, [baseData, ivs, evs, nature, pokemon.megaData]);

  const handleEvChange = (statKey, delta) => {
    setEvs((prev) => {
      const current = Number(prev[statKey]) || 0;
      let next = current + delta;
      if (next < 0) next = 0;
      if (next > 252) next = 252;
      return { ...prev, [statKey]: next };
    });
  };

  const handleEvDirectSet = (statKey, targetValue) => {
    setEvs((prev) => {
      let next = Math.max(0, Math.min(252, targetValue));
      return { ...prev, [statKey]: next };
    });
  };

  const handleEvInputChange = (statKey, rawValue) => {
    if (rawValue === "") {
      setEvs((prev) => ({ ...prev, [statKey]: "" }));
      return;
    }
    let num = parseInt(rawValue, 10);
    if (isNaN(num)) num = 0;
    if (num < 0) num = 0;
    if (num > 252) num = 252;
    setEvs((prev) => ({ ...prev, [statKey]: num }));
  };

  const handleEvInputBlur = (statKey) => {
    setEvs((prev) => {
      const val = prev[statKey];
      let num = parseInt(val, 10);
      if (isNaN(num) || num < 0) num = 0;
      if (num > 252) num = 252;
      return { ...prev, [statKey]: num };
    });
  };

  const handleApplyPreset = (presetType) => {
    if (presetType === "sample") {
      setEvs({ ...(pokemon.evs || defaultEvs) });
      setNature({ ...(pokemon.nature || defaultNature) });
    } else if (presetType === "reset") {
      setEvs({ hp: 0, atk: 0, def: 0, catk: 0, cdef: 0, speed: 0 });
    } else if (presetType === "AS252") {
      setEvs({ hp: 4, atk: 252, def: 0, catk: 0, cdef: 0, speed: 252 });
      setNature({ up: "speed", down: "catk" });
    } else if (presetType === "CS252") {
      setEvs({ hp: 4, atk: 0, def: 0, catk: 252, cdef: 0, speed: 252 });
      setNature({ up: "speed", down: "atk" });
    } else if (presetType === "HA252") {
      setEvs({ hp: 252, atk: 252, def: 0, catk: 0, cdef: 4, speed: 0 });
      setNature({ up: "atk", down: "catk" });
    } else if (presetType === "HC252") {
      setEvs({ hp: 252, atk: 0, def: 0, catk: 252, cdef: 4, speed: 0 });
      setNature({ up: "catk", down: "atk" });
    } else if (presetType === "HB252") {
      setEvs({ hp: 252, atk: 0, def: 252, catk: 0, cdef: 4, speed: 0 });
      setNature({ up: "def", down: "atk" });
    } else if (presetType === "HD252") {
      setEvs({ hp: 252, atk: 0, def: 4, catk: 0, cdef: 252, speed: 0 });
      setNature({ up: "cdef", down: "atk" });
    }
  };

  const natureInfo = getNatureInfo(nature.up, nature.down);
  const isNatureIncomplete = !natureInfo.isValid;
  const isCannotConfirm = isNatureIncomplete || isOverEv;

  const handleConfirm = () => {
    if (isCannotConfirm) return;
    if (onSave) {
      const cleanEvs = {};
      STAT_KEYS.forEach((k) => {
        cleanEvs[k] = Number(evs[k]) || 0;
      });

      onSave({
        hp: calculatedStats.hp,
        stat: calculatedStats.stat,
        evs: cleanEvs,
        nature,
        megaData: calculatedStats.megaData || pokemon.megaData,
      });
    }
    onClose();
  };

  const presetKeys = ["sample", "AS252", "CS252", "HA252", "HC252", "HB252", "HD252", "reset"];

  useKeyboardLayer(
    KEYBOARD_PRIORITY.BAG_MODAL,
    (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose?.();
        return;
      }

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setFocusState((prev) => {
          if (prev.zone === "natureUp" || prev.zone === "natureDown" || prev.zone === "presets") {
            return { ...prev, idx: Math.max(0, prev.idx - 1) };
          }
          if (prev.zone === "stats") {
            if (prev.subIdx > 0) return { ...prev, subIdx: prev.subIdx - 1 };
            if (prev.idx > 0) return { zone: "stats", idx: prev.idx - 1, subIdx: 4 };
          }
          return prev;
        });
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setFocusState((prev) => {
          if (prev.zone === "natureUp" || prev.zone === "natureDown") {
            return { ...prev, idx: Math.min(NATURE_STAT_OPTIONS.length - 1, prev.idx + 1) };
          }
          if (prev.zone === "presets") {
            return { ...prev, idx: Math.min(presetKeys.length - 1, prev.idx + 1) };
          }
          if (prev.zone === "stats") {
            if (prev.subIdx < 4) return { ...prev, subIdx: prev.subIdx + 1 };
            if (prev.idx + 1 < GRID_STAT_KEYS.length) return { zone: "stats", idx: prev.idx + 1, subIdx: 0 };
          }
          return prev;
        });
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setFocusState((prev) => {
          if (prev.zone === "natureUp") return { zone: "close", idx: 0, subIdx: 0 };
          if (prev.zone === "natureDown") return { zone: "natureUp", idx: prev.idx, subIdx: 0 };
          if (prev.zone === "presets") return { zone: "natureDown", idx: Math.min(NATURE_STAT_OPTIONS.length - 1, prev.idx), subIdx: 0 };
          if (prev.zone === "stats") {
            if (prev.idx - 2 >= 0) return { zone: "stats", idx: prev.idx - 2, subIdx: prev.subIdx };
            return { zone: "presets", idx: 0, subIdx: 0 };
          }
          if (prev.zone === "confirm") return { zone: "stats", idx: GRID_STAT_KEYS.length - 1, subIdx: 3 };
          return prev;
        });
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setFocusState((prev) => {
          if (prev.zone === "close") return { zone: "natureUp", idx: 0, subIdx: 0 };
          if (prev.zone === "natureUp") return { zone: "natureDown", idx: prev.idx, subIdx: 0 };
          if (prev.zone === "natureDown") return { zone: "presets", idx: 0, subIdx: 0 };
          if (prev.zone === "presets") return { zone: "stats", idx: 0, subIdx: 3 };
          if (prev.zone === "stats") {
            if (prev.idx + 2 < GRID_STAT_KEYS.length) return { zone: "stats", idx: prev.idx + 2, subIdx: prev.subIdx };
            return { zone: "confirm", idx: 0, subIdx: 0 };
          }
          return prev;
        });
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (focusState.zone === "close") {
          onClose?.();
        } else if (focusState.zone === "natureUp") {
          const opt = NATURE_STAT_OPTIONS[focusState.idx];
          if (opt) setNature((prev) => ({ ...prev, up: prev.up === opt.key ? null : opt.key }));
        } else if (focusState.zone === "natureDown") {
          const opt = NATURE_STAT_OPTIONS[focusState.idx];
          if (opt) setNature((prev) => ({ ...prev, down: prev.down === opt.key ? null : opt.key }));
        } else if (focusState.zone === "presets") {
          const pKey = presetKeys[focusState.idx];
          if (pKey) handleApplyPreset(pKey);
        } else if (focusState.zone === "stats") {
          const statKey = GRID_STAT_KEYS[focusState.idx];
          if (statKey) {
            if (focusState.subIdx === 0) handleEvDirectSet(statKey, 0);
            else if (focusState.subIdx === 1) handleEvChange(statKey, -4);
            else if (focusState.subIdx === 2) evInputRefs.current[statKey]?.focus();
            else if (focusState.subIdx === 3) handleEvChange(statKey, 4);
            else if (focusState.subIdx === 4) handleEvDirectSet(statKey, 252);
          }
        } else if (focusState.zone === "confirm") {
          handleConfirm();
        }
      }
    },
    true,
  );

  return (
    <ModalOverlay onClick={onClose}>
      <ModalBox onClick={(e) => e.stopPropagation()}>
        <ModalHeader>
          <Title>능력치 설정</Title>
          <CloseButton style={{ outline: showFocus && focusState.zone === "close" ? "2px solid #f59e0b" : "none" }} onClick={onClose} aria-label="닫기">
            ✕
          </CloseButton>
        </ModalHeader>

        <ModalBody>
          {/* 1. 성격 선택 (맨 위) */}
          <NatureSection>
            <SectionHeader>
              <SectionTitle>성격 설정</SectionTitle>
              <CurrentNatureBadge $isError={natureInfo.isError}>{natureInfo.isError ? natureInfo.name : `${natureInfo.name} (${natureInfo.text})`}</CurrentNatureBadge>
            </SectionHeader>

            <NatureRow>
              <NatureRowLabel $type="up">상승 (▲ +10%)</NatureRowLabel>
              <NatureButtonGroup>
                {NATURE_STAT_OPTIONS.map((opt, idx) => {
                  const isSelected = nature.up === opt.key;
                  return (
                    <NatureSelectBtn
                      key={`up-${opt.key}`}
                      style={{ outline: showFocus && focusState.zone === "natureUp" && focusState.idx === idx ? "2px solid #f59e0b" : "none", outlineOffset: "2px" }}
                      $type="up"
                      $isSelected={isSelected}
                      onClick={() =>
                        setNature((prev) => ({
                          ...prev,
                          up: prev.up === opt.key ? null : opt.key,
                        }))
                      }
                    >
                      {opt.label}
                    </NatureSelectBtn>
                  );
                })}
              </NatureButtonGroup>
            </NatureRow>

            <NatureRow>
              <NatureRowLabel $type="down">하락 (▼ -10%)</NatureRowLabel>
              <NatureButtonGroup>
                {NATURE_STAT_OPTIONS.map((opt, idx) => {
                  const isSelected = nature.down === opt.key;
                  return (
                    <NatureSelectBtn
                      key={`down-${opt.key}`}
                      style={{ outline: showFocus && focusState.zone === "natureDown" && focusState.idx === idx ? "2px solid #f59e0b" : "none", outlineOffset: "2px" }}
                      $type="down"
                      $isSelected={isSelected}
                      onClick={() =>
                        setNature((prev) => ({
                          ...prev,
                          down: prev.down === opt.key ? null : opt.key,
                        }))
                      }
                    >
                      {opt.label}
                    </NatureSelectBtn>
                  );
                })}
              </NatureButtonGroup>
            </NatureRow>
          </NatureSection>



          {/* 3. 총 노력치 프로그레스 및 프리셋 */}
          <EvSummaryBox $isOver={isOverEv}>
            <EvSummaryHeader>
              <span>
                <strong>총 노력치:</strong> {totalEv} / {maxAllowedEv}
              </span>
              <RemainingText $isFull={totalEv === maxAllowedEv} $isOver={isOverEv}>
                {isOverEv ? `초과: +${overEv}` : `남은 노력치: ${remainingEv}`}
              </RemainingText>
            </EvSummaryHeader>
            <EvProgressBar>
              <EvProgressFill $percent={Math.min(100, (totalEv / maxAllowedEv) * 100)} $isOver={isOverEv} />
            </EvProgressBar>
          </EvSummaryBox>

          {/* 프리셋 버튼 */}
          <PresetSection>
            {[
              { key: "sample", label: "샘플 원본" },
              { key: "AS252", label: "AS252" },
              { key: "CS252", label: "CS252" },
              { key: "HA252", label: "HA252" },
              { key: "HC252", label: "HC252" },
              { key: "HB252", label: "HB252" },
              { key: "HD252", label: "HD252" },
              { key: "reset", label: "초기화" },
            ].map((pItem, pIdx) => (
              <PresetBtn
                key={pItem.key}
                style={{ outline: showFocus && focusState.zone === "presets" && focusState.idx === pIdx ? "2px solid #f59e0b" : "none", outlineOffset: "2px" }}
                onClick={() => handleApplyPreset(pItem.key)}
              >
                {pItem.label}
              </PresetBtn>
            ))}
          </PresetSection>

          {/* 4. 능력치 6개 목록 (2*3 그리드) */}
          <StatsListArea>
            {GRID_STAT_KEYS.map((statKey, statIdx) => {
              const isHp = statKey === "hp";
              const finalVal = isHp ? calculatedStats.hp : calculatedStats.stat[statKey];
              const isUp = !isHp && nature.up === statKey && nature.down !== statKey;
              const isDown = !isHp && nature.down === statKey && nature.up !== statKey;
              const isCardFocused = focusState.zone === "stats" && focusState.idx === statIdx;

              return (
                <StatCard key={statKey} ref={isCardFocused ? (el) => el?.scrollIntoView?.({ block: "nearest" }) : undefined}>
                  <StatCardTop>
                    <StatLabelRow>
                      <StatName>{STAT_NAMES[statKey]}</StatName>
                      {isUp && <NatureModifier $type="up">▲</NatureModifier>}
                      {isDown && <NatureModifier $type="down">▼</NatureModifier>}
                    </StatLabelRow>
                    <FinalStatVal $isUp={isUp} $isDown={isDown}>
                      {finalVal}
                    </FinalStatVal>
                  </StatCardTop>

                  <EvControlRow>
                    <StepBtn $wide style={{ outline: showFocus && isCardFocused && focusState.subIdx === 0 ? "2px solid #f59e0b" : "none" }} onClick={() => handleEvDirectSet(statKey, 0)}>0</StepBtn>
                    <StepBtn style={{ outline: showFocus && isCardFocused && focusState.subIdx === 1 ? "2px solid #f59e0b" : "none" }} onClick={() => handleEvChange(statKey, -4)}>-4</StepBtn>
                    <EvInput
                      ref={(el) => {
                        evInputRefs.current[statKey] = el;
                      }}
                      type="number"
                      min="0"
                      max="252"
                      $isMax={(Number(evs[statKey]) || 0) === 252}
                      style={{ outline: showFocus && isCardFocused && focusState.subIdx === 2 ? "2px solid #f59e0b" : "none" }}
                      value={evs[statKey] !== undefined ? evs[statKey] : 0}
                      onChange={(e) => handleEvInputChange(statKey, e.target.value)}
                      onBlur={() => handleEvInputBlur(statKey)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          e.target.blur();
                        }
                      }}
                      aria-label={`${STAT_NAMES[statKey]} 노력치 입력`}
                    />
                    <StepBtn style={{ outline: showFocus && isCardFocused && focusState.subIdx === 3 ? "2px solid #f59e0b" : "none" }} onClick={() => handleEvChange(statKey, 4)}>+4</StepBtn>
                    <StepBtn $wide style={{ outline: showFocus && isCardFocused && focusState.subIdx === 4 ? "2px solid #f59e0b" : "none" }} onClick={() => handleEvDirectSet(statKey, 252)}>252</StepBtn>
                  </EvControlRow>
                </StatCard>
              );
            })}
          </StatsListArea>
        </ModalBody>

        <ModalFooter>
          <ConfirmButton style={{ outline: showFocus && focusState.zone === "confirm" ? "2px solid #fde047" : "none", outlineOffset: "2px" }} disabled={isCannotConfirm} $disabled={isCannotConfirm} onClick={handleConfirm}>
            능력치 설정 완료
          </ConfirmButton>
        </ModalFooter>
      </ModalBox>
    </ModalOverlay>
  );
};

export default StatAdjustmentModal;

const ModalOverlay = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background: rgba(0, 0, 0, 0.55);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1300;
  backdrop-filter: blur(2px);
`;

const ModalBox = styled.div`
  position: relative;
  background: white;
  border-radius: 14px;
  width: 92vw;
  max-width: 500px;
  max-height: 88vh;
  display: flex;
  flex-direction: column;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
  color: #333;
  box-sizing: border-box;
  overflow: hidden;
`;

const ModalHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 14px 10px;
  border-bottom: 1px solid #f1f3f5;
  background: #ffffff;
`;

const Title = styled.h3`
  margin: 0;
  font-size: 1.15rem;
  color: #222;
`;

const CloseButton = styled.button`
  background: transparent;
  border: none;
  font-size: 1.25rem;
  line-height: 1;
  color: #888;
  cursor: pointer;
  padding: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;

  &:hover {
    color: #333;
    background: #f0f0f0;
  }
`;

const ModalBody = styled.div`
  flex: 1;
  overflow-y: auto;
  padding: 10px 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  box-sizing: border-box;

  &::-webkit-scrollbar {
    width: 6px;
  }
  &::-webkit-scrollbar-thumb {
    background: #ced4da;
    border-radius: 3px;
  }
  &::-webkit-scrollbar-thumb:hover {
    background: #adb5bd;
  }
`;

const SectionHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 5px;
`;

const SectionTitle = styled.span`
  font-size: 0.85rem;
  font-weight: bold;
  color: #444;
`;

const NatureSection = styled.div`
  background: #fdfdfd;
  border: 1px solid #e9ecef;
  border-radius: 8px;
  padding: 8px 10px 9px;
  text-align: left;
`;

const CurrentNatureBadge = styled.span`
  font-size: 0.78rem;
  font-weight: bold;
  color: ${({ $isError }) => ($isError ? "#c92a2a" : "#2b8a3e")};
  background: ${({ $isError }) => ($isError ? "#fff5f5" : "#ebfbee")};
  padding: 3px 9px;
  border-radius: 12px;
  border: 1px solid ${({ $isError }) => ($isError ? "#ffc9c9" : "#d3f9d8")};
  transition: all 0.2s ease;
`;

const NatureRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-top: 6px;
`;

const NatureRowLabel = styled.span`
  font-size: 0.74rem;
  font-weight: bold;
  color: ${({ $type }) => ($type === "up" ? "#d9480f" : "#1971c2")};
  white-space: nowrap;
  flex-shrink: 0;

  @media (max-width: 480px) {
    font-size: 0.68rem;
  }
`;

const NatureButtonGroup = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 3px;
  flex: 1;
  flex-wrap: nowrap;
`;

const NatureSelectBtn = styled.button`
  padding: 3px 7px;
  font-size: 0.71rem;
  border-radius: 5px;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
  border: 1px solid ${({ $isSelected, $type }) => ($isSelected ? ($type === "up" ? "#ff8787" : "#74c0fc") : "#dee2e6")};
  background: ${({ $isSelected, $type }) => ($isSelected ? ($type === "up" ? "#ffe3e3" : "#e7f5ff") : "#ffffff")};
  color: ${({ $isSelected, $type }) => ($isSelected ? ($type === "up" ? "#c92a2a" : "#1864ab") : "#495057")};
  font-weight: ${({ $isSelected }) => ($isSelected ? "bold" : "normal")};

  @media (max-width: 480px) {
    padding: 2px 4px;
    font-size: 0.65rem;
  }

  &:hover {
    background: ${({ $isSelected, $type }) => ($isSelected ? ($type === "up" ? "#ffc9c9" : "#d0ebff") : "#f1f3f5")};
  }
`;



const EvSummaryBox = styled.div`
  background: ${({ $isOver }) => ($isOver ? "#fff5f5" : "#f8f9fa")};
  border: 1px solid ${({ $isOver }) => ($isOver ? "#ffc9c9" : "#e9ecef")};
  border-radius: 8px;
  padding: 7px 10px;
  transition: all 0.2s ease;
`;

const EvSummaryHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.82rem;
  margin-bottom: 5px;
`;

const RemainingText = styled.span`
  font-size: 0.75rem;
  font-weight: bold;
  color: ${({ $isOver, $isFull }) => ($isOver ? "#d32f2f" : $isFull ? "#388e3c" : "#1976d2")};
`;

const EvProgressBar = styled.div`
  width: 100%;
  height: 6px;
  background: #e0e0e0;
  border-radius: 3px;
  overflow: hidden;
`;

const EvProgressFill = styled.div`
  height: 100%;
  width: ${({ $percent }) => $percent}%;
  background: ${({ $isOver }) => ($isOver ? "#f44336" : "#4caf50")};
  transition: width 0.2s ease;
`;

const PresetSection = styled.div`
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
`;

const PresetBtn = styled.button`
  background: #ffffff;
  border: 1px solid #ced4da;
  border-radius: 12px;
  padding: 3px 8px;
  font-size: 0.7rem;
  color: #495057;
  cursor: pointer;
  transition: all 0.15s;

  &:hover {
    background: #e8f5e9;
    border-color: #4caf50;
    color: #2e7d32;
  }
`;

const StatsListArea = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;

  @media (max-width: 480px) {
    gap: 6px;
  }
`;

const StatCard = styled.div`
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 8px 6px;
  background: #fafafa;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  box-sizing: border-box;
  min-height: 66px;

  @media (max-width: 480px) {
    padding: 6px 4px;
    min-height: 62px;
  }
`;

const StatCardTop = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  width: 100%;
  margin-bottom: 5px;
`;

const StatLabelRow = styled.div`
  display: flex;
  align-items: baseline;
  gap: 4px;
`;

const StatName = styled.span`
  font-size: 0.88rem;
  font-weight: bold;
  color: #333;
`;

const NatureModifier = styled.span`
  font-size: 0.72rem;
  font-weight: bold;
  color: ${({ $type }) => ($type === "up" ? "#d32f2f" : "#1971c2")};
`;

const FinalStatVal = styled.span`
  font-size: 1.05rem;
  font-weight: 800;
  color: ${({ $isUp, $isDown }) => ($isUp ? "#c62828" : $isDown ? "#1565c0" : "#222")};
`;

const EvControlRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 3px;
  width: 100%;
`;

const EvInput = styled.input`
  width: 38px;
  height: 26px;
  margin: 0 1px;
  padding: 0;
  border: 1px solid ${({ $isMax }) => ($isMax ? "#ff8787" : "#ced4da")};
  border-radius: 4px;
  font-size: 0.82rem;
  font-weight: bold;
  text-align: center;
  color: ${({ $isMax }) => ($isMax ? "#e03131" : "#2e7d32")};
  background: ${({ $isMax }) => ($isMax ? "#fff5f5" : "#ffffff")};
  outline: none;
  box-sizing: border-box;
  transition: all 0.15s ease;

  &:focus {
    border-color: ${({ $isMax }) => ($isMax ? "#fa5252" : "#4caf50")};
    box-shadow: 0 0 0 2px ${({ $isMax }) => ($isMax ? "rgba(250, 82, 82, 0.2)" : "rgba(76, 175, 80, 0.2)")};
  }

  &::-webkit-inner-spin-button,
  &::-webkit-outer-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }
  -moz-appearance: textfield;

  @media (max-width: 480px) {
    width: 34px;
    height: 24px;
    font-size: 0.78rem;
  }
`;

const StepBtn = styled.button`
  flex: ${({ $wide }) => ($wide ? "1.25" : "1")};
  min-width: ${({ $wide }) => ($wide ? "25px" : "20px")};
  background: #ffffff;
  border: 1px solid #ced4da;
  border-radius: 4px;
  height: 26px;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.72rem;
  font-weight: 600;
  color: #495057;
  cursor: pointer;
  box-sizing: border-box;
  transition: all 0.15s ease;

  &:hover {
    background: #f0f0f0;
    border-color: #adb5bd;
  }

  @media (max-width: 480px) {
    height: 24px;
    font-size: 0.68rem;
    min-width: ${({ $wide }) => ($wide ? "21px" : "16px")};
  }
`;

const ModalFooter = styled.div`
  padding: 10px 14px;
  background: #ffffff;
  border-top: 1px solid #f1f3f5;
  box-sizing: border-box;
  flex-shrink: 0;
`;

const ConfirmButton = styled.button`
  width: 100%;
  padding: 9px 0;
  font-size: 0.95rem;
  font-weight: bold;
  border: none;
  border-radius: 8px;
  cursor: ${({ $disabled }) => ($disabled ? "not-allowed" : "pointer")};
  background: ${({ $disabled }) => ($disabled ? "#ced4da" : "#4caf50")};
  color: ${({ $disabled }) => ($disabled ? "#868e96" : "white")};
  transition: all 0.2s;

  ${({ $disabled }) =>
    !$disabled &&
    `
    &:hover {
      background: #43a047;
      box-shadow: 0 4px 12px rgba(76, 175, 80, 0.25);
    }
  `}
`;
