// 배틀 중 포켓몬 기술 사용 화면

import React, { useState, useEffect } from "react";
import SkillButton from "./SkillButton"; // 경로에 맞게 수정
import TextBox from "../common/TextBox";
import SwitchButton from "../common/SwitchButton";
import LogButton from "../common/LogButton";

import styled from "styled-components";
import { isSkillUsable, getSkillUnusableReason } from "../../../../service/skillCheck/skillDisableCheck";
import { KEYBOARD_PRIORITY, useKeyboardFocus, useKeyboardLayer } from "../../../../util/useKeyboardLayer";
import { getZCrystalByItem, isZMoveAble } from "../../../../entity/Skill/ZMove";
import { isTeraAble } from "../../../../entity/Skill/Terastal";
import { isDynamaxAble } from "../../../../entity/Skill/DymaxMove";
import { getItemImageSrc, isTeraOrbItem, isDynamaxBandItem } from "../../../../entity/Item";
import { abilObject } from "../../../../entity/Ability";
import { TYPE_COLORS } from "../../../../entity/TypeData";
import { buildSkillDescriptionNode } from "./skillDescriptionHelper";

const BottomSectionSkill = ({ battle, text, setText, setBottom, queueObject, battleStartBySkillButton, textSkip, btObj, isMayhemActive = false, onOpenBag, onOpenInfo, onOpenField, onOpenLog, onOpenAugmentStatus, skillFocus = "textbox", setSkillFocus, onDequeueText, isOverlayModalOpen = false }) => {
  const showFocus = useKeyboardFocus();
  const [useMega, setUseMega] = useState(false);
  const [useZMove, setUseZMove] = useState(false);
  const [useTera, setUseTera] = useState(false);
  const [useDynamax, setUseDynamax] = useState(false);

  const curBattle = btObj || battle;

  const setTriggerFlag = (key, value) => {
    if (btObj) {
      if (!btObj.system) btObj.system = {};
      if (!btObj.system[key]) btObj.system[key] = { player: false, npc: false };
      btObj.system[key].player = value;
    }
    if (battle?.system?.[key] && !Object.isFrozen(battle.system[key])) {
      battle.system[key].player = value;
    }
  };

  // 1. 다음 라운드 진입, 배틀 변경, 출전 포켓몬 변경 시 기믹 선택 상태 강제 초기화
  useEffect(() => {
    setUseMega(false);
    setUseZMove(false);
    setUseTera(false);
    setUseDynamax(false);
    setTriggerFlag("megaTrigger", false);
    setTriggerFlag("zTrigger", false);
    setTriggerFlag("teraTrigger", false);
    setTriggerFlag("dynamaxTrigger", false);
  }, [curBattle?.round, curBattle?.player?.uniqueKey, curBattle?.player?.name]);

  // 2. 메가진화/Z기술/테라스탈/다이맥스가 이미 사용된 경우 선택 해제
  useEffect(() => {
    if (curBattle?.player?.isMega || curBattle?.system?.megaUsed?.player) {
      setUseMega(false);
      setTriggerFlag("megaTrigger", false);
    }
  }, [curBattle?.player?.isMega, curBattle?.system?.megaUsed?.player]);

  useEffect(() => {
    if (curBattle?.system?.zUsed?.player) {
      setUseZMove(false);
      setTriggerFlag("zTrigger", false);
    }
  }, [curBattle?.system?.zUsed?.player]);

  useEffect(() => {
    if (curBattle?.player?.isTera || curBattle?.system?.teraUsed?.player) {
      setUseTera(false);
      setTriggerFlag("teraTrigger", false);
    }
  }, [curBattle?.player?.isTera, curBattle?.system?.teraUsed?.player]);

  useEffect(() => {
    if (curBattle?.player?.tempStatus?.dynamax > 0 || curBattle?.system?.dynamaxUsed?.player) {
      setUseDynamax(false);
      setTriggerFlag("dynamaxTrigger", false);
    }
  }, [curBattle?.player?.tempStatus?.dynamax, curBattle?.system?.dynamaxUsed?.player]);

  const handleBattleStartBySkillButton = (skillIndex) => {
    setUseMega(false);
    setUseZMove(false);
    setUseTera(false);
    setUseDynamax(false);
    battleStartBySkillButton(skillIndex);
  };

  const isMegaEvolveAble = battle.player.isMegaEvolveAble?.(battle);
  const megaActive = Boolean(isMegaEvolveAble && useMega && curBattle?.system?.megaTrigger?.player);
  const megaAbilName = battle.player?.megaData?.abil || battle.player?.o?.megaData?.abil;
  const megaAbilObj = megaAbilName ? abilObject[megaAbilName] : null;
  const megaSkinType = megaActive && megaAbilObj?.feature?.skin ? megaAbilObj.feature.type : null;
  const zCrystal = getZCrystalByItem(battle.player?.item);
  const isZMoveAvailable = !isMegaEvolveAble && isZMoveAble(battle.player, battle);
  const zMoveActive = Boolean(isZMoveAvailable && useZMove && curBattle?.system?.zTrigger?.player);
  const zTypeColor = TYPE_COLORS[zCrystal?.type] || "#64ffda";

  const isTeraAvailable = !isMegaEvolveAble && !isZMoveAvailable && isTeraOrbItem(battle.player?.item) && isTeraAble(battle.player, battle);
  const teraActive = Boolean(isTeraAvailable && useTera && curBattle?.system?.teraTrigger?.player);
  const teraType = battle.player?.teraType || battle.player?.o?.teraType || battle.player?.type1 || "노말";
  const teraTypeColor = TYPE_COLORS[teraType] || "#64ffda";

  const isDynamaxAvailable = !isMegaEvolveAble && !isZMoveAvailable && !isTeraAvailable && isDynamaxBandItem(battle.player?.item) && isDynamaxAble(battle.player, battle);
  const dynamaxActive = Boolean(isDynamaxAvailable && useDynamax && curBattle?.system?.dynamaxTrigger?.player);

  const isAllSkillsDisabled = dynamaxActive
    ? ![1, 2, 3, 4].some((num) => Boolean(battle.player?.skill?.[num]) && Number(battle.player?.pp?.[num] || 0) > 0)
    : ![1, 2, 3, 4].some((num) => isSkillUsable(battle.player, num));

  const hasGimmick = Boolean(isMegaEvolveAble || (isZMoveAvailable && zCrystal) || isTeraAvailable || isDynamaxAvailable);
  const activeFocus = skillFocus || "textbox";

  useEffect(() => {
    if (activeFocus === "gimmick" && !hasGimmick) {
      setSkillFocus?.("switch");
    } else if (activeFocus === "struggle" && !isAllSkillsDisabled) {
      setSkillFocus?.("skill1");
    }
  }, [activeFocus, hasGimmick, isAllSkillsDisabled, setSkillFocus]);

  const toggleGimmick = () => {
    if (!queueObject.queueCheck()) return;
    if (isMegaEvolveAble) {
      const nextVal = !useMega;
      setUseMega(nextVal);
      setTriggerFlag("megaTrigger", nextVal);
    } else if (isZMoveAvailable && zCrystal) {
      const nextVal = !useZMove;
      setUseZMove(nextVal);
      setTriggerFlag("zTrigger", nextVal);
    } else if (isTeraAvailable) {
      const nextVal = !useTera;
      setUseTera(nextVal);
      setTriggerFlag("teraTrigger", nextVal);
    } else if (isDynamaxAvailable) {
      const nextVal = !useDynamax;
      setUseDynamax(nextVal);
      setTriggerFlag("dynamaxTrigger", nextVal);
    }
  };

  const resetAllTriggers = () => {
    setUseMega(false);
    setUseZMove(false);
    setUseTera(false);
    setUseDynamax(false);
    setTriggerFlag("megaTrigger", false);
    setTriggerFlag("zTrigger", false);
    setTriggerFlag("teraTrigger", false);
    setTriggerFlag("dynamaxTrigger", false);
  };

  const handleSwitchAction = () => {
    if (!queueObject.queueCheck()) return;
    resetAllTriggers();
    setSkillFocus?.("textbox");
    setText(" 누구로 교체할까?");
    setBottom("switch");
  };

  const clearDequeueIfReady = () => {
    if (queueObject.queue.length > 0 && !battle.turn.textFreeze) {
      queueObject.dequeue();
    }
  };

  const handleSkillAction = (num) => {
    clearDequeueIfReady();
    if (!queueObject.queueCheck()) return;
    const skill = battle.player?.skill?.[num];
    const pp = battle.player?.pp?.[num];
    const reason = dynamaxActive ? (!skill || pp <= 0 ? "해당 기술은 더 이상 사용할 수 없다!" : null) : getSkillUnusableReason(battle.player, num);
    if (reason) {
      const p = battle.player;
      if (!p.auto && !p.charge && !p.recharge) {
        queueObject.enqueue(battle, reason, "btn_skill_reject", { allowAct: true, noLog: true });
        setText?.(reason);
      }
      return;
    }
    setSkillFocus?.("textbox");
    handleBattleStartBySkillButton(num);
  };

  const handleStruggleAction = () => {
    clearDequeueIfReady();
    if (!queueObject.queueCheck()) return;
    setSkillFocus?.("textbox");
    handleBattleStartBySkillButton(5);
  };

  const handleTextBoxAction = () => {
    if (onDequeueText) {
      onDequeueText();
      return;
    }
    if (queueObject.queue.length > 0) {
      if (queueObject.queue[0]?.autoActTurn) return;
      if (queueObject.queue[0]?.allowAct) {
        queueObject.dequeue();
      }
    }
    if (!curBattle.player.auto && !curBattle.player.charge && !curBattle.player.recharge) {
      setText?.(curBattle.player.names("는") + " 무엇을 할까?");
    }
  };

  const moveSkillFocus = (direction) => {
    const canSkip = !queueObject.queueCheck();
    const transitions = {
      textbox: {
        ArrowDown: hasGimmick ? "gimmick" : canSkip ? "skip" : "switch",
      },
      skip: {
        ArrowUp: "textbox",
        ArrowDown: isAllSkillsDisabled ? "struggle" : "skill1",
        ArrowRight: hasGimmick ? "gimmick" : "switch",
      },
      gimmick: {
        ArrowUp: "textbox",
        ArrowDown: isAllSkillsDisabled ? "struggle" : "skill1",
        ArrowLeft: canSkip ? "skip" : undefined,
        ArrowRight: "switch",
      },
      switch: {
        ArrowUp: "textbox",
        ArrowDown: isAllSkillsDisabled ? "struggle" : "skill2",
        ArrowLeft: hasGimmick ? "gimmick" : canSkip ? "skip" : undefined,
      },
      skill1: {
        ArrowUp: hasGimmick ? "gimmick" : canSkip ? "skip" : "textbox",
        ArrowDown: "skill3",
        ArrowRight: "skill2",
      },
      skill2: {
        ArrowUp: "switch",
        ArrowDown: "skill4",
        ArrowLeft: "skill1",
      },
      skill3: {
        ArrowUp: "skill1",
        ArrowDown: "info",
        ArrowRight: "skill4",
      },
      skill4: {
        ArrowUp: "skill2",
        ArrowDown: isMayhemActive ? "augment" : "log",
        ArrowLeft: "skill3",
      },
      struggle: {
        ArrowUp: hasGimmick ? "gimmick" : "switch",
        ArrowDown: "field",
        ArrowLeft: "info",
        ArrowRight: isMayhemActive ? "augment" : "log",
      },
      info: {
        ArrowUp: isAllSkillsDisabled ? "struggle" : "skill3",
        ArrowRight: "field",
      },
      field: {
        ArrowUp: isAllSkillsDisabled ? "struggle" : "skill3",
        ArrowLeft: "info",
        ArrowRight: "log",
      },
      log: {
        ArrowUp: isAllSkillsDisabled ? "struggle" : "skill4",
        ArrowLeft: "field",
        ArrowRight: isMayhemActive ? "bag" : undefined,
      },
      bag: {
        ArrowUp: isAllSkillsDisabled ? "struggle" : "skill4",
        ArrowLeft: "log",
        ArrowRight: "augment",
      },
      augment: {
        ArrowUp: isAllSkillsDisabled ? "struggle" : "skill4",
        ArrowLeft: "bag",
      },
    };
    const next = transitions[activeFocus]?.[direction];
    if (next) {
      setSkillFocus?.(next);
    }
  };

  useKeyboardLayer(
    KEYBOARD_PRIORITY.BOTTOM_SKILL,
    (e) => {
      if (e.key === "ArrowUp" || e.key === "ArrowDown" || e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        moveSkillFocus(e.key);
        return;
      }

      if (e.key === "Escape") {
        if (activeFocus !== "textbox") {
          e.preventDefault();
          setSkillFocus?.("textbox");
        }
        return;
      }

      if (e.key === "Enter" || e.key === " ") {
        if (e.shiftKey && activeFocus.startsWith("skill")) {
          const idx = Number(activeFocus.replace("skill", ""));
          const sk = battle.player?.skill?.[idx];
          if (sk?.text) {
            e.preventDefault();
            setText?.(buildSkillDescriptionNode(battle, battle.player, battle.npc, sk));
          }
          return;
        }
        e.preventDefault();
        if (activeFocus === "textbox") {
          handleTextBoxAction();
        } else if (activeFocus === "skip") {
          textSkip?.();
        } else if (activeFocus === "info") {
          onOpenInfo?.();
        } else if (activeFocus === "log") {
          onOpenLog?.();
        } else if (activeFocus === "field") {
          onOpenField?.();
        } else if (activeFocus === "switch") {
          handleSwitchAction();
        } else if (activeFocus === "struggle") {
          handleStruggleAction();
        } else if (activeFocus === "gimmick") {
          toggleGimmick();
        } else if (activeFocus === "augment") {
          onOpenAugmentStatus?.();
        } else if (activeFocus === "bag") {
          onOpenBag?.();
        } else if (activeFocus.startsWith("skill")) {
          const idx = Number(activeFocus.replace("skill", ""));
          if (isAllSkillsDisabled) {
            handleStruggleAction();
          } else {
            handleSkillAction(idx);
          }
        }
        return;
      }

      if ((e.key === "s" || e.key === "S") && !queueObject.queueCheck()) {
        e.preventDefault();
        textSkip?.();
        return;
      }

      const lowerShortcut = e.key.toLowerCase();
      if (lowerShortcut === "f") {
        e.preventDefault();
        onOpenField?.();
        return;
      }
      if (lowerShortcut === "l") {
        e.preventDefault();
        onOpenLog?.();
        return;
      }

      if (!queueObject.queueCheck()) return;

      const digitFromCode = /^Digit([1-4])$/.exec(e.code || "")?.[1] || /^Numpad([1-4])$/.exec(e.code || "")?.[1];
      if (digitFromCode && e.shiftKey) {
        const num = Number(digitFromCode);
        const sk = battle.player?.skill?.[num];
        if (sk?.text) {
          e.preventDefault();
          setText?.(buildSkillDescriptionNode(battle, battle.player, battle.npc, sk));
        }
        return;
      }

      if (e.key === "1" || e.key === "2" || e.key === "3" || e.key === "4" || e.key === "5") {
        e.preventDefault();
        clearDequeueIfReady();
        if (!queueObject.queueCheck()) return;

        if (isAllSkillsDisabled) {
          if (e.key === "1" || e.key === "5") {
            setSkillFocus?.("textbox");
            handleBattleStartBySkillButton(5);
          }
          return;
        }
        if (e.key === "5") return;

        handleSkillAction(Number(e.key));
        return;
      }

      const key = e.key.toLowerCase();
      if (key === "q") {
        e.preventDefault();
        toggleGimmick();
        return;
      }

      if (key === "e") {
        e.preventDefault();
        handleSwitchAction();
        return;
      }

      if (key === "b" && isMayhemActive && onOpenBag) {
        e.preventDefault();
        onOpenBag();
        return;
      }

      if (key === "a" && isMayhemActive && onOpenAugmentStatus) {
        e.preventDefault();
        onOpenAugmentStatus();
        return;
      }
    },
    Boolean(!isOverlayModalOpen),
  );

  return (
    // prettier-ignore
    <div className="bottom-section">
      <TextBox
        text={text}
        isFocused={showFocus && activeFocus === "textbox"}
        onClick={(e) => {
          setSkillFocus?.("textbox");
          if (queueObject.queue.length > 0) {
            if (queueObject.queue[0]?.autoActTurn) return;
            if (queueObject.queue[0]?.allowAct) {
              queueObject.dequeue();
            }
          }
          const curBattle = btObj || battle;
          if (!curBattle.player.auto && !curBattle.player.charge && !curBattle.player.recharge) {
            setText?.(curBattle.player.names("는") + " 무엇을 할까?");
          }
        }}
      />

      <SkillButton battle={battle} skillNumber={1} queueObject={queueObject} setText={setText} battleStartBySkillButton={handleBattleStartBySkillButton} zMoveActive={zMoveActive} zCrystal={zCrystal} teraActive={teraActive} teraType={teraType} dynamaxActive={dynamaxActive} megaSkinType={megaSkinType} isFocused={showFocus && activeFocus === "skill1"} />
      
      <SkillButton battle={battle} skillNumber={2} queueObject={queueObject} setText={setText} battleStartBySkillButton={handleBattleStartBySkillButton} zMoveActive={zMoveActive} zCrystal={zCrystal} teraActive={teraActive} teraType={teraType} dynamaxActive={dynamaxActive} megaSkinType={megaSkinType} isFocused={showFocus && activeFocus === "skill2"} />

      <SkillButton battle={battle} skillNumber={3} queueObject={queueObject} setText={setText} battleStartBySkillButton={handleBattleStartBySkillButton} zMoveActive={zMoveActive} zCrystal={zCrystal} teraActive={teraActive} teraType={teraType} dynamaxActive={dynamaxActive} megaSkinType={megaSkinType} isFocused={showFocus && activeFocus === "skill3"} />

      <SkillButton battle={battle} skillNumber={4} queueObject={queueObject} setText={setText} battleStartBySkillButton={handleBattleStartBySkillButton} zMoveActive={zMoveActive} zCrystal={zCrystal} teraActive={teraActive} teraType={teraType} dynamaxActive={dynamaxActive} megaSkinType={megaSkinType} isFocused={showFocus && activeFocus === "skill4"} />

      {isAllSkillsDisabled && (
        <StruggleButton
          data-autotest="struggle-btn"
          $disabled={!queueObject.queueCheck()}
          $isFocused={showFocus && activeFocus === "struggle"}
          onClick={(e) => {
            e.stopPropagation();
            if (queueObject.queue.length > 0) {
              if (battle.turn.textFreeze) return;
              queueObject.dequeue();
            }
            if (!queueObject.queueCheck()) return;
            setSkillFocus?.("textbox");
            handleBattleStartBySkillButton(5);
          }}>
          <span>발버둥</span>
        </StruggleButton>
      )}

      {isMegaEvolveAble && (
        <MegaButton
          data-autotest="gimmick-btn"
          data-active={Boolean(useMega && curBattle?.system?.megaTrigger?.player) ? "true" : "false"}
          $active={Boolean(useMega && curBattle?.system?.megaTrigger?.player)}
          $disabled={!queueObject.queueCheck()}
          $isFocused={showFocus && activeFocus === "gimmick"}
          onClick={(e) => {
            if (!queueObject.queueCheck()) return;
            e.stopPropagation();
            toggleGimmick();
          }}>
          <MegaIcon src="/pokemon/img/background/mega.webp" alt="mega" />
          <span>메가진화</span>
        </MegaButton>
      )}

      {isZMoveAvailable && zCrystal && (
        <ZMoveButton
          data-autotest="gimmick-btn"
          data-active={zMoveActive ? "true" : "false"}
          $active={zMoveActive}
          $typeColor={zTypeColor}
          $disabled={!queueObject.queueCheck()}
          $isFocused={showFocus && activeFocus === "gimmick"}
          onClick={(e) => {
            if (!queueObject.queueCheck()) return;
            e.stopPropagation();
            toggleGimmick();
          }}>
          <MegaIcon src={getItemImageSrc(zCrystal.itemName)} alt={zCrystal.itemName} />
          <span>Z기술</span>
        </ZMoveButton>
      )}

      {isTeraAvailable && (
        <TerastalButton
          data-autotest="gimmick-btn"
          data-active={teraActive ? "true" : "false"}
          $active={teraActive}
          $typeColor={teraTypeColor}
          $disabled={!queueObject.queueCheck()}
          $isFocused={showFocus && activeFocus === "gimmick"}
          onClick={(e) => {
            if (!queueObject.queueCheck()) return;
            e.stopPropagation();
            toggleGimmick();
          }}>
          <MegaIcon src={`/pokemon/img/type/${teraType}.svg`} alt={teraType} />
          <span>테라스탈</span>
        </TerastalButton>
      )}

      {isDynamaxAvailable && (
        <DynamaxButton
          data-autotest="gimmick-btn"
          data-active={dynamaxActive ? "true" : "false"}
          $active={dynamaxActive}
          $disabled={!queueObject.queueCheck()}
          $isFocused={showFocus && activeFocus === "gimmick"}
          onClick={(e) => {
            if (!queueObject.queueCheck()) return;
            e.stopPropagation();
            toggleGimmick();
          }}>
          <MegaIcon src="/pokemon/img/augment/dynamax.png" alt="다이맥스" />
          <span>다이맥스</span>
        </DynamaxButton>
      )}

      <SwitchButton
        autotest="open-switch-btn"
        disabled={!queueObject.queueCheck()}
        isFocused={showFocus && activeFocus === "switch"}
        onClick={handleSwitchAction}
        innerText={"교체"}
      />

      <LogButton
        isLog={false}
        disabled={queueObject.queueCheck()}
        isFocused={showFocus && activeFocus === "skip"}
        onClick={(e) => {
          if (queueObject.queueCheck()) return;
          e.stopPropagation();
          textSkip();
        }}
        innerText="스킵"
      />
    </div>
  );
};

export default BottomSectionSkill;

const StruggleButton = styled.div`
  position: absolute;
  top: 34vh;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 24vw;
  height: 7vh;
  border-radius: 5px;
  background: linear-gradient(135deg, rgba(160, 35, 35, 0.92), rgba(70, 15, 15, 0.92));
  border: 2px solid rgba(255, 110, 110, 0.85);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.65);
  display: flex;
  justify-content: center;
  align-items: center;
  font-size: 18px;
  font-weight: bold;
  color: #fff;
  cursor: ${({ $disabled }) => ($disabled ? "default" : "pointer")};
  z-index: 10;
  user-select: none;
  box-sizing: border-box;
  outline: ${({ $isFocused }) => ($isFocused ? "2px solid #fde047" : "none")};
  outline-offset: 2px;
  transition: all 0.15s ease;

  ${({ $disabled }) =>
    !$disabled &&
    `
    &:hover {
      border-color: #ff9999;
    }
    &:active {
      transform: translate(-50%, -50%) scale(0.96);
    }
  `}

  @media (max-width: 400px) {
    font-size: 15px;
  }
`;

const MegaButton = styled.div`
  position: absolute;
  top: 12vh;
  left: 50%;
  transform: translateX(-50%);
  width: 30vw;
  height: 6vh;
  border-radius: 5px;
  background: ${({ $active }) => ($active ? "linear-gradient(135deg, #ff007f, #7928ca, #0070f3)" : "linear-gradient(135deg, rgba(20, 30, 40, 0.85), rgba(0, 0, 0, 0.7))")};
  border: ${({ $active }) => ($active ? "2px solid #00f0ff" : "1px solid rgba(255, 255, 255, 0.1)")};
  box-shadow: ${({ $active }) => ($active ? "0 0 12px rgba(0, 240, 255, 0.7), 0 0 20px rgba(255, 0, 128, 0.5)" : "0 3px 8px rgba(0, 0, 0, 0.35)")};
  display: flex;
  justify-content: center;
  align-items: center;
  font-size: 16px;
  font-weight: bold;
  color: #fff;
  cursor: ${({ $disabled }) => ($disabled ? "default" : "pointer")};
  z-index: 10;
  user-select: none;
  box-sizing: border-box;
  outline: ${({ $isFocused }) => ($isFocused ? "2px solid #fde047" : "none")};
  outline-offset: 2px;
  transition: all 0.2s ease;

  ${({ $disabled, $active }) =>
    !$disabled &&
    `
    &:hover {
      ${!$active ? "border-color: rgba(100, 255, 218, 0.6);" : ""}
    }
    &:active {
      transform: translateX(-50%) scale(0.97);
    }
  `}

  @media (max-width: 400px) {
    font-size: 14px;
  }
`;

const MegaIcon = styled.img`
  width: 20px;
  height: 20px;
  object-fit: contain;
  margin-left: -10px;
  margin-right: 8px;

  @media (max-width: 400px) {
    width: 17px;
    height: 17px;
    margin-left: -10px;
    margin-right: 8px;
  }
`;

const ZMoveButton = styled(MegaButton)`
  background: ${({ $active, $typeColor }) => ($active ? $typeColor : "linear-gradient(135deg, rgba(20, 30, 40, 0.85), rgba(0, 0, 0, 0.7))")};
  border: ${({ $active }) => ($active ? "2px solid #ffffff" : "1px solid rgba(255, 255, 255, 0.1)")};
  box-shadow: ${({ $active, $typeColor }) => ($active ? `0 0 14px ${$typeColor}, 0 0 22px rgba(255, 255, 255, 0.35)` : "0 3px 8px rgba(0, 0, 0, 0.35)")};
`;

const TerastalButton = styled(ZMoveButton)``;

const DynamaxButton = styled(MegaButton)`
  background: ${({ $active }) => ($active ? "linear-gradient(135deg, #e11d48, #be185d, #9333ea)" : "linear-gradient(135deg, rgba(20, 30, 40, 0.85), rgba(0, 0, 0, 0.7))")};
  border: ${({ $active }) => ($active ? "2px solid #fda4af" : "1px solid rgba(255, 255, 255, 0.1)")};
  box-shadow: ${({ $active }) => ($active ? "0 0 14px rgba(244, 63, 94, 0.8), 0 0 22px rgba(251, 113, 133, 0.45)" : "0 3px 8px rgba(0, 0, 0, 0.35)")};
`;
