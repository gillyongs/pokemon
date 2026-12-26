import React, { useEffect, useRef, useState } from "react";
import styled from "styled-components";
import { useBattleStore } from "../../store/battleStore";
import { isShadowTagged } from "../../calc/shadowTag";
import { getBagItemsWithCount } from "../../entity/BagItem";

const DEFAULT_TICK_MS = 100;

const isVisibleElement = (el) => {
  if (!el || !el.isConnected) return false;
  if (el.disabled) return false;
  const style = window.getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
};

const pickVisible = (selector, root = document) => {
  const nodes = Array.from(root.querySelectorAll(selector));
  return nodes.filter(isVisibleElement);
};

const pickRandom = (arr) => {
  if (!arr || arr.length === 0) return null;
  return arr[Math.floor(Math.random() * arr.length)];
};

const getBtnLabel = (el) => (el?.innerText || el?.textContent || "").replace(/\s+/g, " ").trim();

const triggerVisibleClick = (el, intervalMs = 100) => {
  if (!el) return false;
  try {
    const prevOutline = el.style.outline;
    const prevOffset = el.style.outlineOffset;
    el.style.outline = "2px solid #22d3ee";
    el.style.outlineOffset = "2px";
    const clearDelay = Math.min(85, Math.max(10, intervalMs - 2));
    setTimeout(() => {
      if (el.isConnected) {
        el.style.outline = prevOutline;
        el.style.outlineOffset = prevOffset;
      }
    }, clearDelay);
  } catch (_) {}
  el.click();
  return true;
};

const pickAugmentModalButton = (modalEl, enhanceCountRef) => {
  const buttons = pickVisible("button", modalEl);
  if (buttons.length === 0) return null;

  // 1. 명시적 확인/적용/완료 버튼 우선
  const finishBtn = buttons.find((b) => /^(완료|적용|결정|선택 완료|선택)$/.test(getBtnLabel(b)));
  if (finishBtn) return finishBtn;

  // 2. 검 강화 / 미니게임 등: +0일 때 바로 그만두지 않고 강화/굴리기/돌리기 시도
  const stopEnhanceBtn = buttons.find((b) => getBtnLabel(b).startsWith("그만하기"));
  const enhanceBtn = buttons.find((b) => getBtnLabel(b).includes("강화하기"));
  if (enhanceBtn && (!stopEnhanceBtn || getBtnLabel(stopEnhanceBtn).includes("(+0") || enhanceCountRef.current < 3)) {
    enhanceCountRef.current += 1;
    return enhanceBtn;
  }
  if (stopEnhanceBtn) {
    enhanceCountRef.current = 0;
    return stopEnhanceBtn;
  }

  // 3. 기타 미니게임 액션 버튼 (강화, 굴리기, 돌리기, 큐브 사용)
  const actionBtn = buttons.find((b) => /(강화|굴리기|돌리기|큐브 사용)/.test(getBtnLabel(b)));
  if (actionBtn) return actionBtn;

  // 4. 확인 / 닫기 (상세정보, 취소, 흐리게 등 제외)
  const confirmBtn = buttons.find((b) => /^(확인|닫기)$/.test(getBtnLabel(b)));
  if (confirmBtn) return confirmBtn;

  // 5. 최후 수단: 취소/돌아가기류
  const fallbackCancel = buttons.find((b) => /^(취소|되돌아가기)$/.test(getBtnLabel(b)));
  return fallbackCancel || null;
};

const AutoTestController = ({ active, queueObject, tickSeconds = 0.1, playerHpMultiplier = 1, onStop }) => {
  const clampedTickSec = Math.min(5, Math.max(0.01, Number(tickSeconds || 0.1)));
  const intervalMs = Math.max(10, Math.round(clampedTickSec * 1000) || DEFAULT_TICK_MS);
  const [paused, setPaused] = useState(false);
  const [stepCount, setStepCount] = useState(0);
  const [lastAction, setLastAction] = useState("대기 중");
  const [errorText, setErrorText] = useState(null);
  const enhanceCountRef = useRef(0);
  const lastVoluntarySwitchAtRef = useRef(0);
  const lastBagOpenAtRef = useRef(0);
  const pendingDelayUntilRef = useRef(0);
  const queueRef = useRef(queueObject);
  queueRef.current = queueObject;
  const onStopRef = useRef(onStop);
  onStopRef.current = onStop;

  useEffect(() => {
    if (!active) {
      setErrorText(null);
      setPaused(false);
      return;
    }

    const onWindowError = (event) => {
      const msg = event?.error?.message || event?.message || "Unknown window error";
      setErrorText(msg);
      setPaused(true);
    };
    const onUnhandledRejection = (event) => {
      const reason = event?.reason;
      const msg = reason?.message || (typeof reason === "string" ? reason : "Unhandled rejection");
      setErrorText(msg);
      setPaused(true);
    };

    window.addEventListener("error", onWindowError);
    window.addEventListener("unhandledrejection", onUnhandledRejection);
    return () => {
      window.removeEventListener("error", onWindowError);
      window.removeEventListener("unhandledrejection", onUnhandledRejection);
    };
  }, [active]);

  useEffect(() => {
    if (!active || paused) return undefined;

    const timerId = window.setInterval(() => {
      try {
        if (Date.now() < pendingDelayUntilRef.current) return;

        const recordClick = (el, label) => {
          triggerVisibleClick(el, intervalMs);
          setStepCount((c) => c + 1);
          setLastAction(label);
        };

        const storeState = useBattleStore.getState();
        const curBattle = storeState.battleLive || storeState.battle;
        const canPlayerSwitch = Boolean(
          curBattle &&
            [curBattle.playerBench1, curBattle.playerBench2].some((p) => p && !p.faint && p.hp > 0) &&
            curBattle.player?.tempStatus?.switchLock === null &&
            !isShadowTagged(curBattle, "player") &&
            !curBattle.player?.hasAugment?.("dieStanding") &&
            !curBattle.duelActive &&
            !curBattle.domainExpansionActive
        );

        // 0. 가방 모달 처리 (즉시 사용 확정 -> 대상 선택 -> 아이템 선택 -> 닫기)
        const bagModal = pickVisible('[data-autotest="bag-modal"]')[0];
        if (bagModal) {
          const bagConfirm = pickVisible('[data-autotest="bag-instant-confirm"]', bagModal)[0];
          if (bagConfirm) {
            recordClick(bagConfirm, "가방 아이템 사용 확정");
            return;
          }
          const bagTargets = pickVisible('[data-autotest="bag-target"]', bagModal);
          if (bagTargets.length > 0) {
            recordClick(pickRandom(bagTargets), "가방 아이템 대상 선택");
            return;
          }
          const bagItems = pickVisible('[data-autotest="bag-item"]', bagModal);
          if (bagItems.length > 0) {
            recordClick(pickRandom(bagItems), "가방 아이템 선택");
            return;
          }
          const bagClose = pickVisible('[data-autotest="bag-close"]', bagModal)[0];
          if (bagClose) {
            recordClick(bagClose, "가방 닫기");
            return;
          }
          return;
        }

        // 1. 증강 계승 모달 (Carryover)
        const emptyCarryConfirm = pickVisible('[data-autotest="carryover-empty-confirm"]')[0];
        if (emptyCarryConfirm) {
          recordClick(emptyCarryConfirm, "증강 계승: 넘어가기");
          return;
        }
        const carryConfirm = pickVisible('[data-autotest="carryover-confirm"]')[0];
        if (carryConfirm) {
          recordClick(carryConfirm, "증강 계승: 선택 완료");
          return;
        }

        // 2. 배틀 후 트레이드 모달
        const tradeSkip = pickVisible('[data-autotest="trade-skip"]')[0];
        if (tradeSkip) {
          recordClick(tradeSkip, "트레이드 건너뛰기");
          return;
        }

        // 3. 라운드 결과 모달
        const resultNext = pickVisible('[data-autotest="result-next-round"]')[0];
        if (resultNext) {
          recordClick(resultNext, "다음 라운드 진행");
          return;
        }
        const resultMain = pickVisible('[data-autotest="result-main"]')[0];
        if (resultMain) {
          recordClick(resultMain, "패배: 메인으로 이동");
          onStopRef.current?.();
          return;
        }

        // 4. 상점 모달 (배틀 종료 상점 / 증강 상점 공통)
        const shopComplete = pickVisible('[data-autotest="shop-complete"]')[0];
        if (shopComplete) {
          recordClick(shopComplete, "상점 완료");
          return;
        }

        // 5. 타임룰렛 모달
        const timeRoulette = document.querySelector('[data-autotest="time-roulette"]');
        if (timeRoulette && isVisibleElement(timeRoulette)) {
          if (timeRoulette.getAttribute("data-settled") === "true") {
            recordClick(timeRoulette, "타임룰렛 결과 확인");
          } else {
            setLastAction("타임룰렛 회전 대기");
          }
          return;
        }

        // 6. 전체 기술 선택 모달 (단발 고위력기 등)
        const allSkillModal = pickVisible('[data-autotest="all-skill-modal"]')[0];
        if (allSkillModal) {
          const confirmBtn = pickVisible('[data-autotest="sub-confirm"]', allSkillModal)[0];
          if (confirmBtn) {
            recordClick(confirmBtn, "전체 기술 선택 확정");
            return;
          }
          const opt = pickRandom(pickVisible('[data-autotest="sub-option"]', allSkillModal));
          if (opt) {
            recordClick(opt, "전체 기술 후보 선택");
            return;
          }
        }

        // 7. 증강 선택 모달 및 서브뷰
        const augmentModal = pickVisible('[data-autotest="augment-modal"]')[0];
        if (augmentModal) {
          const subConfirm = pickVisible('[data-autotest="sub-confirm"]', augmentModal)[0];
          if (subConfirm) {
            enhanceCountRef.current = 0;
            recordClick(subConfirm, `서브뷰 확정 (${getBtnLabel(subConfirm) || "확인"})`);
            return;
          }

          const subOption = pickRandom(pickVisible('[data-autotest="sub-option"]', augmentModal));
          if (subOption) {
            recordClick(subOption, "서브뷰 항목 선택");
            return;
          }

          const augmentConfirm = pickVisible('[data-autotest="augment-confirm"]', augmentModal)[0];
          if (augmentConfirm) {
            enhanceCountRef.current = 0;
            recordClick(augmentConfirm, "증강 확정");
            return;
          }

          const augmentCard = pickRandom(pickVisible('[data-autotest="augment-card"]', augmentModal));
          if (augmentCard) {
            enhanceCountRef.current = 0;
            recordClick(augmentCard, "증강 카드 선택");
            return;
          }

          // 미니게임/기타 서브뷰 버튼 탐색
          const modalBtn = pickAugmentModalButton(augmentModal, enhanceCountRef);
          if (modalBtn) {
            recordClick(modalBtn, `증강 액션: ${getBtnLabel(modalBtn)}`);
            return;
          }

          const augmentClose = pickVisible('[data-autotest="augment-close"]', augmentModal)[0];
          if (augmentClose) {
            enhanceCountRef.current = 0;
            recordClick(augmentClose, "증강 모달 닫기");
            return;
          }
          return;
        }

        // 8. 교체 UI (textFreeze 상태여도 먼저 처리)
        const switchBackBtn = pickVisible('[data-autotest="switch-back-btn"]')[0];
        if (switchBackBtn && (!canPlayerSwitch || String(storeState.text || "").includes("교체할 수 없다"))) {
          recordClick(switchBackBtn, "교체 불가: 뒤로가기");
          pendingDelayUntilRef.current = Date.now() + 70;
          return;
        }
        const switchConfirm = pickVisible('[data-autotest="switch-confirm"]')[0];
        if (switchConfirm) {
          recordClick(switchConfirm, "포켓몬 교체 확정");
          return;
        }
        const aliveBench = pickVisible('[data-autotest="switch-card"][data-alive="true"]:not([data-bench-key="player"])');
        if (aliveBench.length > 0) {
          const chosen = pickRandom(aliveBench);
          recordClick(chosen, "교체 대상 선택");
          return;
        }

        // 9. 텍스트 큐 진행
        const q = queueRef.current;
        if (!q || !q.queueCheck()) {
          const rootEl = document.querySelector('[data-autotest="battle-root"]');
          if (rootEl) {
            recordClick(rootEl, "배틀 텍스트 진행");
          }
          return;
        }

        // 10. 플레이어 턴 행동 선택 (가방 10% / 자발적 교체 12% / 기믹 15% / 기술 또는 발버둥)
        const openBagBtn = pickVisible('[data-autotest="open-bag-btn"]')[0];
        const bagReady = Date.now() - lastBagOpenAtRef.current > Math.max(1500, intervalMs * 12);
        const hasUsableBagItem = Boolean(
          curBattle && getBagItemsWithCount(curBattle).some((entry) => entry.count > 0 && entry.def.canUse?.(curBattle))
        );
        if (openBagBtn && hasUsableBagItem && bagReady && openBagBtn.getAttribute("disabled") === null && Math.random() < 0.1) {
          lastBagOpenAtRef.current = Date.now();
          recordClick(openBagBtn, "가방 열기");
          return;
        }

        const openSwitchBtn = pickVisible('[data-autotest="open-switch-btn"]')[0];
        const switchReady = Date.now() - lastVoluntarySwitchAtRef.current > Math.max(1500, intervalMs * 12);
        if (openSwitchBtn && canPlayerSwitch && switchReady && Math.random() < 0.12) {
          lastVoluntarySwitchAtRef.current = Date.now();
          pendingDelayUntilRef.current = Date.now() + 70;
          recordClick(openSwitchBtn, "자발적 교체 선택");
          return;
        }

        const inactiveGimmick = pickVisible('[data-autotest="gimmick-btn"][data-active="false"]')[0];
        if (inactiveGimmick && Math.random() < 0.15) {
          recordClick(inactiveGimmick, `기믹 활성화: ${getBtnLabel(inactiveGimmick)}`);
          return;
        }

        const usableSkills = pickVisible('[data-autotest="skill-btn"][data-usable="true"]');
        if (usableSkills.length > 0) {
          const skillBtn = pickRandom(usableSkills);
          recordClick(skillBtn, `기술 사용: ${getBtnLabel(skillBtn).slice(0, 14)}`);
          return;
        }

        const struggleBtn = pickVisible('[data-autotest="struggle-btn"]')[0];
        if (struggleBtn) {
          recordClick(struggleBtn, "발버둥 사용");
          return;
        }
      } catch (err) {
        setErrorText(err?.message || String(err));
        setPaused(true);
      }
    }, intervalMs);

    return () => window.clearInterval(timerId);
  }, [active, paused, intervalMs]);

  if (!active) return null;

  const tickLabel = clampedTickSec < 0.1 ? clampedTickSec.toFixed(2) : clampedTickSec.toFixed(1);
  const hpMultLabel = Number(playerHpMultiplier) > 1 ? ` · HP x${Number(playerHpMultiplier)}` : "";

  return (
    <HudContainer onClick={(e) => e.stopPropagation()} data-autotest="hud-ignore">
      <HudRow>
        <StatusDot $error={Boolean(errorText)} $paused={paused} />
        <HudTitle>
          {errorText ? "AUTO TEST ERROR" : paused ? "AUTO TEST PAUSED" : `AUTO TEST ${tickLabel}s${hpMultLabel}`}
        </HudTitle>
        <StepBadge>#{stepCount}</StepBadge>
      </HudRow>
      <ActionText title={errorText || lastAction}>{errorText || lastAction}</ActionText>
      <HudControls>
        <HudBtn type="button" onClick={() => setPaused((p) => !p)}>
          {paused ? "재개" : "일시정지"}
        </HudBtn>
        <HudBtn
          type="button"
          $danger
          onClick={() => {
            setErrorText(null);
            onStop?.();
          }}
        >
          중지
        </HudBtn>
      </HudControls>
    </HudContainer>
  );
};

export default AutoTestController;

const HudContainer = styled.div`
  position: fixed;
  top: 10px;
  left: 10px;
  z-index: 99999;
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 8px 11px;
  min-width: 190px;
  max-width: 280px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.92);
  border: 1px solid rgba(56, 189, 248, 0.55);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.45);
  color: #f8fafc;
  font-size: 12px;
  backdrop-filter: blur(6px);
`;

const HudRow = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
`;

const StatusDot = styled.span`
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: ${({ $error, $paused }) => ($error ? "#ef4444" : $paused ? "#facc15" : "#22c55e")};
  box-shadow: 0 0 6px ${({ $error, $paused }) => ($error ? "#ef4444" : $paused ? "#facc15" : "#22c55e")};
  flex-shrink: 0;
`;

const HudTitle = styled.span`
  font-weight: 800;
  letter-spacing: 0.4px;
  color: #38bdf8;
  font-size: 11px;
`;

const StepBadge = styled.span`
  margin-left: auto;
  font-weight: 700;
  color: #cbd5e1;
  font-size: 11px;
`;

const ActionText = styled.div`
  font-size: 11px;
  color: #e2e8f0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const HudControls = styled.div`
  display: flex;
  gap: 6px;
  margin-top: 2px;
`;

const HudBtn = styled.button`
  flex: 1;
  padding: 3px 6px;
  border-radius: 6px;
  border: 1px solid ${({ $danger }) => ($danger ? "rgba(239, 68, 68, 0.55)" : "rgba(148, 163, 184, 0.45)")};
  background: ${({ $danger }) => ($danger ? "rgba(239, 68, 68, 0.18)" : "rgba(255, 255, 255, 0.08)")};
  color: ${({ $danger }) => ($danger ? "#fca5a5" : "#f1f5f9")};
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;

  &:hover {
    filter: brightness(1.15);
  }
`;
