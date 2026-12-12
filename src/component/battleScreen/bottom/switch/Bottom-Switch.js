// 배틀중 포켓몬 교체 화면

import React, { useState } from "react";
import TextBox from "../common/TextBox";
import SwitchButton from "../common/SwitchButton";
import FieldButton from "../common/FieldButton";
import LogButton from "../common/LogButton";
import BenchPokemon from "./BenchPokemon";
import LogModal from "../../LogModal";
import FieldStatusModal, { hasAnyFieldOrStatusActive } from "../../FieldStatusModal";
import { battleStart, skillUseNpc } from "../../../../service/battleStart";
import { switchPlayer, switchBothFaint } from "../../../../service/switch";
import { turnEnd } from "../../../../service/turnEnd";

import { npcChoice } from "../../../../npc/npc";
import { isShadowTagged } from "../../../../calc/shadowTag";
import { KEYBOARD_PRIORITY, useKeyboardFocus, useKeyboardLayer } from "../../../../util/useKeyboardLayer";
const BottomSectionSwitch = ({ battle, text, bottom, setBottom, setBench, queueObject, setText, btObj, isOverlayModalOpen = false }) => {
  const showFocus = useKeyboardFocus();
  const slotKeys = ["player", "playerBench1", "playerBench2"].filter((k) => battle?.[k]);
  const [selected, setSelected] = useState(() => (bottom === "switch" ? null : slotKeys.find((k) => k !== "player" && !battle?.[k]?.faint) || slotKeys[0] || null));
  const [topFocus, setTopFocus] = useState(() => (bottom === "switch" ? "back" : null));
  const [subBtnFocus, setSubBtnFocus] = useState(() => {
    const first = slotKeys.find((k) => k !== "player" && !battle?.[k]?.faint) || slotKeys[0] || null;
    return first && first !== "player" && !battle?.[first]?.faint ? "switch" : "info";
  });
  const [logOpen, setLogOpen] = useState(false);
  const [fieldOpen, setFieldOpen] = useState(false);
  const handleSelected = (bench) => {
    setTopFocus(null);
    setSubBtnFocus(bench !== "player" && !battle?.[bench]?.faint ? "switch" : "info");
    setSelected((prev) => (prev === bench ? null : bench));
  };

  let handleSwitch;
  if (bottom === "mustSwitch") {
    // 포켓몬이 쓰러져서 교체하는 화면
    handleSwitch = (index) => {
      setBottom("skill");
      if (btObj.npc.faint) {
        // npc만 쓰러졌을 경우 turnEnd.js에서 처리하지만
        // 양측 포켓몬이 동시에 쓰러졌을경우 플레이어 포켓몬 교체 UI를 띄운 다음 NPC 교체가 진행되어야 하기에
        // bottomSwitch에서 교체한다.

        // 맞교체는 필드 위 포켓몬이 '교체' 행동을 한 것이므로 필드 위 스피드의 포켓몬을 따르지만
        // 양쪽 다 기절하여 교체한 경우 스피드를 비교할 포켓몬이 필드 위에 없기에 그냥 랜덤으로 나온다.
        // 이후 아이템/특성은 스피드가 빠른쪽이 먼저 발동된다
        switchBothFaint(btObj, index, queueObject.enqueue);
      } else {
        switchPlayer(btObj, index, queueObject.enqueue);
      }
      queueObject.dequeue(); // "누구로 교체할까?"를 dequeue를 막아놨기에 직접 해줘야함
    };
  } else if (bottom === "switchBySkill") {
    // 유턴 사용시 교체 화면
    handleSwitch = (index) => {
      setBottom("skill");
      btObj.turn.switchBySkill = null;
      const isBatonPass = Boolean(btObj.turn.batonPass);
      btObj.turn.batonPass = null;
      switchPlayer(btObj, index, queueObject.enqueue, { batonPass: isBatonPass });
      queueObject.dequeue(); // "누구로 교체할까?"를 dequeue를 막아놨기에 직접 해줘야함
      if (
        btObj.turn.fastActUser === "npc" || // npc가 더 빠른 경우 = 이미 행동을 한 경우
        btObj.npc.faint // npc가 유턴을 맞고 기절한 경우
      ) {
        turnEnd(btObj, queueObject.enqueue);
      } else if (btObj.turn.fastActUser === "player") {
        // 플레이어가 더 빠른 경우
        // 교체를 진행 하고 npc 행동 재개
        // battleStart.js에서 플레이어가 유턴을 쓰면 그냥 리턴 떄려버리고 여기서 마저 진행하는 구조
        skillUseNpc(btObj, btObj.player.turn.choice, btObj.npc.turn.choice, queueObject.enqueue);
        turnEnd(btObj, queueObject.enqueue);
      }
    };
  } else if (bottom === "switch") {
    // 행동으로 교체를 고른 경우
    handleSwitch = (index) => {
      if (battle.player.tempStatus.switchLock !== null || isShadowTagged(battle, "player") || battle.player.hasAugment?.("dieStanding")) {
        // 교체불가 상태 (마그마스톰, 그림자밟기, 엎드려 살지 마라)
        setText("교체할 수 없다!");
        return;
      }
      setBottom("skill");
      battleStart(btObj, index, npcChoice(btObj, index), queueObject);
    };
  }

  const topItems = bottom === "switch" ? ["log", "field", "back"] : ["log", "field"];

  const selectPokemonSlot = (slotKey) => {
    setTopFocus(null);
    setSelected(slotKey);
    setSubBtnFocus(slotKey !== "player" && !battle?.[slotKey]?.faint ? "switch" : "info");
  };

  useKeyboardLayer(
    KEYBOARD_PRIORITY.BOTTOM_SWITCH,
    (e) => {
      if (e.key === "1" || e.key === "2" || e.key === "3") {
        const targetKey = slotKeys[Number(e.key) - 1];
        if (!targetKey) return;
        e.preventDefault();
        if (!topFocus && selected === targetKey && targetKey !== "player" && !battle[targetKey]?.faint) {
          handleSwitch(targetKey);
        } else {
          selectPokemonSlot(targetKey);
        }
        return;
      }

      if (e.key === "ArrowDown") {
        e.preventDefault();
        if (topFocus) {
          if (slotKeys.length > 0) selectPokemonSlot(slotKeys[0]);
          return;
        }
        if (slotKeys.length === 0) return;
        const curIdx = slotKeys.indexOf(selected);
        const nextIdx = curIdx === -1 ? 0 : Math.min(slotKeys.length - 1, curIdx + 1);
        selectPokemonSlot(slotKeys[nextIdx]);
        return;
      }

      if (e.key === "ArrowUp") {
        e.preventDefault();
        if (topFocus) return;
        const curIdx = slotKeys.indexOf(selected);
        if (curIdx <= 0) {
          setTopFocus(bottom === "switch" ? "back" : "log");
        } else {
          selectPokemonSlot(slotKeys[curIdx - 1]);
        }
        return;
      }

      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        const delta = e.key === "ArrowLeft" ? -1 : 1;
        if (topFocus) {
          const curIdx = topItems.indexOf(topFocus);
          const nextIdx = (Math.max(0, curIdx) + delta + topItems.length) % topItems.length;
          setTopFocus(topItems[nextIdx]);
          return;
        }
        if (selected && selected !== "player" && !battle[selected]?.faint) {
          setSubBtnFocus((prev) => (prev === "switch" ? "info" : "switch"));
        }
        return;
      }

      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (topFocus === "log") {
          setLogOpen(true);
        } else if (topFocus === "field") {
          setFieldOpen(true);
        } else if (topFocus === "back" && bottom === "switch") {
          if (!battle.player.auto && !battle.player.charge && !battle.player.recharge) {
            setText(battle.player.names("는") + " 무엇을 할까?");
          }
          setBottom("skill");
        } else if (selected) {
          if (subBtnFocus === "switch" && selected !== "player" && !battle[selected]?.faint) {
            handleSwitch(selected);
          } else {
            setBench(selected);
            setBottom("info");
          }
        }
        return;
      }

      const key = e.key.toLowerCase();
      if (key === "i") {
        e.preventDefault();
        const targetKey = selected || slotKeys[0] || "player";
        setBench(targetKey);
        setBottom("info");
        return;
      }
      if (key === "f") {
        e.preventDefault();
        setFieldOpen(true);
        return;
      }
      if (key === "l") {
        e.preventDefault();
        setLogOpen(true);
        return;
      }
      if ((e.key === "Escape" || e.key === "Backspace") && bottom === "switch") {
        e.preventDefault();
        if (!battle.player.auto && !battle.player.charge && !battle.player.recharge) {
          setText(battle.player.names("는") + " 무엇을 할까?");
        }
        setBottom("skill");
      }
    },
    Boolean(!logOpen && !fieldOpen && !isOverlayModalOpen),
  );

  return (
    <>
      <TextBox text={text} />
      <BenchPokemon battle={battle} index={"player"} selected={selected} handleSelected={handleSelected} setBench={setBench} setBottom={setBottom} handleSwitch={handleSwitch} focusSubBtn={showFocus && !topFocus && selected === "player" ? subBtnFocus : null} />
      <BenchPokemon battle={battle} index={"playerBench1"} selected={selected} handleSelected={handleSelected} setBench={setBench} setBottom={setBottom} handleSwitch={handleSwitch} focusSubBtn={showFocus && !topFocus && selected === "playerBench1" ? subBtnFocus : null} />
      <BenchPokemon battle={battle} index={"playerBench2"} selected={selected} handleSelected={handleSelected} setBench={setBench} setBottom={setBottom} handleSwitch={handleSwitch} focusSubBtn={showFocus && !topFocus && selected === "playerBench2" ? subBtnFocus : null} />
      {bottom === "switch" && (
        <SwitchButton
          // 교체 -> 기술 화면으로 되돌아가는 뒤로가기 버튼
          isFocused={showFocus && topFocus === "back"}
          onClick={() => {
            if (!battle.player.auto && !battle.player.charge && !battle.player.recharge) {
              setText(battle.player.names("는") + " 무엇을 할까?");
            }
            setBottom("skill");
          }}
          innerText={"뒤로가기"}
        />
      )}

      <FieldButton
        innerText={"필드"}
        isFocused={showFocus && topFocus === "field"}
        hasActive={hasAnyFieldOrStatusActive(battle)}
        onClick={(e) => {
          e.stopPropagation();
          setFieldOpen(true);
        }}
      />

      {/* 교체 화면에서는 스킵할 텍스트가 없으므로(큐에 "누구로 교체 할까?"가 남아있어도) 항상 로그 버튼을 보여준다 */}
      <LogButton
        isLog={true}
        isFocused={showFocus && topFocus === "log"}
        onClick={() => {
          setLogOpen(true);
        }}
        innerText={"로그"}
      />

      {logOpen && <LogModal log={queueObject.log} onClose={() => setLogOpen(false)} />}
      {fieldOpen && <FieldStatusModal battle={battle} onClose={() => setFieldOpen(false)} />}
    </>
  );
};

export default BottomSectionSwitch;
