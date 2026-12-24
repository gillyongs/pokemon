import React, { useState, useEffect } from "react";
import styled, { createGlobalStyle } from "styled-components";
import "./Main.css";
import { useRecoilValue } from "recoil";
import { defaultOption } from "../config/defaultOption";
import { gameOptionState } from "../store/recoilState";
import { testmode, subscribeTestMode, autoTestActive, autoTestConfig, setAutoTestActive, subscribeAutoTest } from "../config/testMode";
import AutoTestController from "../component/battleScreen/AutoTestController";
import AugmentSelectModal from "../component/battleScreen/augment/AugmentSelectModal";
import AugmentStatusModal from "../component/battleScreen/augment/AugmentStatusModal";
import AugmentCarryoverModal from "../component/battleScreen/augment/AugmentCarryoverModal";
import RoundOptionsModal from "../component/battleScreen/RoundOptionsModal";
import GameResultModal from "../component/battleScreen/GameResultModal";
import TimeRouletteModal from "../component/battleScreen/TimeRouletteModal";
import TestingTools from "../component/battleScreen/TestingTools";
import AfterBattleTradeModal from "../component/battleScreen/AfterBattleTradeModal";
import { useQueue } from "../store/useQueue";
import PokemonInfo from "../component/battleScreen/top/PokemonInfo";
import PokemonImage from "../component/battleScreen/top/PokemonImage";
import ItemImage from "../component/battleScreen/top/ItemImage";
import TriggerBanner from "../component/battleScreen/top/TriggerBanner";
import PlayerAugmentBar from "../component/battleScreen/top/PlayerAugmentBar";
import BagModal from "../component/battleScreen/BagModal";
import ShopModal from "../component/battleScreen/ShopModal";
import FieldStatusModal from "../component/battleScreen/FieldStatusModal";
import LogModal from "../component/battleScreen/LogModal";
import TradeInfoModal from "../component/battleScreen/TradeInfoModal";
import AnnoyingDogWalker from "../component/battleScreen/top/AnnoyingDogWalker";
import SmallCuteWalker from "../component/battleScreen/bottom/SmallCuteWalker";
import BottomSectionSkill from "../component/battleScreen/bottom/skill/Bottom-Skill";
import BottomSectionSwitch from "../component/battleScreen/bottom/switch/Bottom-Switch";
import BottomSectionInfo from "../component/battleScreen/bottom/info/Bottom-Info";
import { useLocation, useNavigate } from "react-router-dom";
import { makeNpcChoice } from "../npc/npc";
import { useBattleStore } from "../store/battleStore";
import { trackRunRound } from "../config/analytics";
import { createRoundContinuationSave } from "../util/battleSave";
import { KEYBOARD_PRIORITY, useKeyboardFocus, useKeyboardLayer } from "../util/useKeyboardLayer";

const Battle = () => {
  const showFocus = useKeyboardFocus();
  const location = useLocation();
  const navigate = useNavigate();
  const gameOption = useRecoilValue(gameOptionState);
  const { queueObject } = useQueue();

  // Store 상태 구독 (필요한 slice만 구독)
  const battle = useBattleStore((s) => s.battle);
  const battleLive = useBattleStore((s) => s.battleLive);
  const text = useBattleStore((s) => s.text);
  const bottom = useBattleStore((s) => s.bottom);
  const bench = useBattleStore((s) => s.bench);
  const gameResult = useBattleStore((s) => s.gameResult);
  const selectedNpcChoice = useBattleStore((s) => s.selectedNpcChoice);

  const isTradeModalOpen = useBattleStore((s) => s.isTradeModalOpen);
  const isRoundOptionsOpen = useBattleStore((s) => s.isRoundOptionsOpen);
  const isDebugModalOpen = useBattleStore((s) => s.isDebugModalOpen);
  const isShopModalOpen = useBattleStore((s) => s.isShopModalOpen);
  const [isBagOpen, setIsBagOpen] = useState(false);
  const [isTestShopOpen, setIsTestShopOpen] = useState(false);
  const [isFieldOpen, setIsFieldOpen] = useState(false);
  const [isLogOpen, setIsLogOpen] = useState(false);
  const [detailInfoTarget, setDetailInfoTarget] = useState(null);
  const [skillFocus, setSkillFocus] = useState("textbox");
  const augmentModalOpen = useBattleStore((s) => s.augmentModalOpen);
  const isBattleStartAugment = useBattleStore((s) => s.isBattleStartAugment);
  const isKnockoutAugment = useBattleStore((s) => s.isKnockoutAugment);
  const isTitanSelection = useBattleStore((s) => s.isTitanSelection);
  const augmentChoicesMap = useBattleStore((s) => s.augmentChoicesMap);
  const augmentTargetPoke = useBattleStore((s) => s.augmentTargetPoke);
  const isAugmentStatusOpen = useBattleStore((s) => s.isAugmentStatusOpen);
  const augmentStatusInitialPoke = useBattleStore((s) => s.augmentStatusInitialPoke);
  const isAugmentCarryModalOpen = useBattleStore((s) => s.isAugmentCarryModalOpen);
  const pendingNextTeam = useBattleStore((s) => s.pendingNextTeam);
  const timeRouletteModalData = useBattleStore((s) => s.timeRouletteModalData);

  // Store 액션
  const setText = useBattleStore((s) => s.setText);
  const setBottom = useBattleStore((s) => s.setBottom);
  const setBench = useBattleStore((s) => s.setBench);
  const setIsRoundOptionsOpen = useBattleStore((s) => s.setIsRoundOptionsOpen);
  const setIsDebugModalOpen = useBattleStore((s) => s.setIsDebugModalOpen);
  const setIsTradeModalOpen = useBattleStore((s) => s.setIsTradeModalOpen);
  const openAugmentStatus = useBattleStore((s) => s.openAugmentStatus);
  const closeAugmentStatus = useBattleStore((s) => s.closeAugmentStatus);
  const toggleNpcAction = useBattleStore((s) => s.toggleNpcAction);

  const [isTestMode, setIsTestMode] = useState(() => Boolean(testmode));
  const [autoTestOn, setAutoTestOn] = useState(() => Boolean(location.state?.autoTest || autoTestActive));

  useEffect(() => {
    return subscribeTestMode(({ testmode: tm }) => {
      setIsTestMode(Boolean(tm));
    });
  }, []);

  useEffect(() => {
    if (location.state?.autoTest && !autoTestActive) {
      setAutoTestActive(true);
    }
    return subscribeAutoTest((val) => {
      setAutoTestOn(Boolean(val));
    });
  }, [location.state?.autoTest]);

  useEffect(() => {
    return () => {
      if (autoTestActive) {
        setAutoTestActive(false);
      }
      queueObject.initQueue(); // unmount 시 큐 비우기
      useBattleStore.getState().resetStore();
    };
  }, []);

  useEffect(() => {
    useBattleStore.getState().initBattleRound({
      locationState: location.state,
      gameOption,
      queueObject,
    });
    const curRound = Number(location.state?.round || defaultOption.round || 1);
    trackRunRound({
      round: curRound,
      difficulty: location.state?.difficulty || gameOption.difficulty,
      mayhemMode: location.state?.mayhemMode ?? gameOption.mayhemMode,
      teamOption: location.state?.teamOption || gameOption.teamOption,
      result: "playing",
      isNewRun: curRound === 1,
    });
  }, [location.state]);

  useEffect(() => {
    if (!gameResult) return;
    const curRound = Number(location.state?.round || defaultOption.round || 1);
    trackRunRound({
      round: curRound,
      difficulty: location.state?.difficulty || gameOption.difficulty,
      mayhemMode: location.state?.mayhemMode ?? battle?.mayhemMode ?? gameOption.mayhemMode,
      teamOption: location.state?.teamOption || gameOption.teamOption,
      result: gameResult,
      isNewRun: false,
    });
  }, [gameResult]);

  useEffect(() => {
    useBattleStore.getState().syncFromQueueHead(queueObject);
  }, [queueObject.queue]);

  const handleNextRound = () => {
    const { teamOption = gameOption.teamOption } = location.state || {};
    if (teamOption === "트레이드") {
      setIsTradeModalOpen(true);
      return;
    }
    useBattleStore.getState().openCarryoverOrProceed({
      nextTeam: null,
      locationState: location.state,
      gameOption,
      queueObject,
      navigate,
    });
  };

  const handleCarryoverConfirm = (carriedMap) => {
    useBattleStore.getState().proceedNextRound({
      customTeam1: pendingNextTeam,
      carriedMap,
      locationState: location.state,
      gameOption,
      queueObject,
      navigate,
    });
  };

  const handleSkipTrade = () => {
    setIsTradeModalOpen(false);
    useBattleStore.getState().openCarryoverOrProceed({
      nextTeam: null,
      locationState: location.state,
      gameOption,
      queueObject,
      navigate,
    });
  };

  const submitTrade = (tradePlayerIdx, tradeNpcIdx) => {
    useBattleStore.getState().submitTrade({
      tradePlayerIdx,
      tradeNpcIdx,
      locationState: location.state,
      gameOption,
      queueObject,
      navigate,
    });
  };

  const handleDequeue = () => {
    useBattleStore.getState().handleDequeue(queueObject, isDebugModalOpen);
  };

  useEffect(() => {
    setSkillFocus("textbox");
  }, [bottom]);

  const battleStartBySkillButton = (skillIndex) => {
    useBattleStore.getState().battleStartBySkillButton(skillIndex, queueObject);
  };

  const textSkip = () => {
    useBattleStore.getState().textSkip(queueObject);
  };

  const hasHigherBattleModalOpen = Boolean(isBagOpen || isFieldOpen || isLogOpen || detailInfoTarget || isShopModalOpen || isTestShopOpen || augmentModalOpen || isAugmentStatusOpen || isAugmentCarryModalOpen || isTradeModalOpen || isRoundOptionsOpen || isDebugModalOpen || gameResult || timeRouletteModalData);

  useKeyboardLayer(
    KEYBOARD_PRIORITY.BATTLE_BASE,
    (e) => {
      if (hasHigherBattleModalOpen) {
        return;
      }
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        handleDequeue();
      } else if ((e.key === "s" || e.key === "S") && !queueObject.queueCheck()) {
        e.preventDefault();
        textSkip();
      }
    },
    Boolean(bottom !== "skill" && !hasHigherBattleModalOpen),
  );

  const handleSaveBattle = () => {
    try {
      const currentState = useBattleStore.getState();
      const currentRound = Number(location.state?.round || defaultOption.round);
      const content = createRoundContinuationSave({
        routeState: location.state,
        battle: currentState.battleLive || currentState.battle,
      });
      const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `pokemon_battle_round_${currentRound + 1}.txt`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      window.alert(`저장에 실패했습니다: ${error.message}`);
    }
  };

  const handleSelectAugment = (selectedAugment, options = null) => {
    useBattleStore.getState().handleSelectAugment(selectedAugment, options, queueObject);
  };

  const handleCloseAugment = (screenText) => {
    useBattleStore.getState().handleCloseAugment(queueObject, screenText);
  };

  const handleTestSkipNpc = (e) => {
    e.stopPropagation();
    useBattleStore.getState().handleTestSkipNpc(queueObject);
  };

  const activeBattle = battleLive || battle;
  const isMayhemActive = Boolean(activeBattle?.isMayhem ?? location.state?.mayhemMode ?? gameOption.mayhemMode);
  const activeTriggerBanner = queueObject.queue?.[0]?.text === text ? queueObject.queue?.[0]?.triggerBanner || null : null;
  const hasAnnoyingDog = [activeBattle?.player, activeBattle?.playerBench1, activeBattle?.playerBench2].some((p) => p?.hasAugment?.("annoyingDog"));
  const hasSomehowWorkOut = [activeBattle?.player, activeBattle?.playerBench1, activeBattle?.playerBench2].some((p) => p?.hasAugment?.("somehowWorkOut"));

  return (
    <>
      <GlobalStyle />
      <BATTLE data-autotest="battle-root" onClick={handleDequeue}>
        <TOP>
          <RoundIndicator
            onClick={(e) => {
              e.stopPropagation();
              setIsRoundOptionsOpen(true);
            }}
          >
            Round {location.state?.round || defaultOption.round}
          </RoundIndicator>
          <RoundOptionsModal isOpen={isRoundOptionsOpen} onClose={() => setIsRoundOptionsOpen(false)} difficulty={location.state?.difficulty || gameOption.difficulty} round={location.state?.round || defaultOption.round} teamOption={location.state?.teamOption || gameOption.teamOption} mayhemMode={location.state?.mayhemMode ?? battle?.mayhemMode ?? gameOption.mayhemMode} />
          {testmode &&
            battle?.npc &&
            (() => {
              const validChoices = makeNpcChoice(battle);
              return (
                <NpcActionSelector onClick={(e) => e.stopPropagation()}>
                  {[1, 2, 3, 4].map((num) => {
                    const skill = battle.npc.skill[num];
                    const name = skill?.name || `기술${num}`;
                    const isSelected = selectedNpcChoice === num;
                    const isAvailable = validChoices.includes(num);
                    return (
                      <NpcActionItem key={num} $selected={isSelected} $disabled={!isAvailable} onClick={() => toggleNpcAction(num)}>
                        {name}
                      </NpcActionItem>
                    );
                  })}
                  {validChoices.includes(5) && (
                    <NpcActionItem key={5} $selected={selectedNpcChoice === 5} $disabled={false} onClick={() => toggleNpcAction(5)}>
                      발버둥
                    </NpcActionItem>
                  )}
                  {[1, 2].map((num) => {
                    const benchKey = `npcBench${num}`;
                    const benchPoke = battle[benchKey];
                    const name = `교체(${benchPoke?.name || `포켓몬${num}`})`;
                    const isSelected = selectedNpcChoice === benchKey;
                    const isAvailable = validChoices.includes(benchKey);
                    return (
                      <NpcActionItem key={benchKey} $selected={isSelected} $disabled={!isAvailable} onClick={() => toggleNpcAction(benchKey)}>
                        {name}
                      </NpcActionItem>
                    );
                  })}
                </NpcActionSelector>
              );
            })()}
          <IMAGE>
            <PokemonImage battle={battle} type="npc" />
            <PokemonImage battle={battle} type="plr" />
            <ItemImage battle={battle} type="plr" />
          </IMAGE>
          <PokemonInfo battle={battle} type="npc" />
          <PokemonInfo battle={battle} type="plr" />
          <PlayerAugmentBar battle={activeBattle} />
          {hasAnnoyingDog && <AnnoyingDogWalker />}
          <TriggerBanner banner={activeTriggerBanner} />
        </TOP>
        <BOTTOM>
          {hasSomehowWorkOut && <SmallCuteWalker ids={["smallCuteCreature", "smallCuteCreature2", "smallCuteCreature3"]} />}
          {bottom === "skill" && (
            <BottomSectionSkill
              battle={battle}
              text={text}
              setText={setText}
              setBottom={setBottom}
              queueObject={queueObject}
              battleStartBySkillButton={battleStartBySkillButton}
              textSkip={textSkip}
              btObj={battleLive}
              isMayhemActive={isMayhemActive}
              onOpenBag={() => {
                if (!queueObject.queueCheck()) return;
                setIsBagOpen(true);
              }}
              onOpenInfo={() => {
                setDetailInfoTarget(activeBattle?.player || null);
              }}
              onOpenField={() => {
                setIsFieldOpen(true);
              }}
              onOpenLog={() => {
                setIsLogOpen(true);
              }}
              onOpenAugmentStatus={() => openAugmentStatus(null)}
              skillFocus={skillFocus}
              setSkillFocus={setSkillFocus}
              onDequeueText={handleDequeue}
              isOverlayModalOpen={hasHigherBattleModalOpen}
            />
          )}
          {(bottom === "switch" || bottom === "mustSwitch" || bottom === "switchBySkill") && <BottomSectionSwitch battle={battle} text={text} bottom={bottom} setBottom={setBottom} setBench={setBench} queueObject={queueObject} setText={setText} btObj={battleLive} isOverlayModalOpen={hasHigherBattleModalOpen} />}
          {bottom === "info" && <BottomSectionInfo battle={battle} text={text} setText={setText} setBottom={setBottom} bench={bench} setBench={setBench} onOpenAugmentStatus={(poke) => openAugmentStatus(poke || null)} />}
          {(bottom === "skill" || augmentModalOpen) && (
            <BottomActionBar $cols={isMayhemActive ? 5 : 3} $elevated={Boolean(augmentModalOpen)}>
              <BottomActionButton
                type="button"
                $isFocused={showFocus && bottom === "skill" && skillFocus === "log"}
                onClick={(e) => {
                  e.stopPropagation();
                  setIsLogOpen(true);
                }}
              >
                로그
              </BottomActionButton>
              <BottomActionButton
                type="button"
                $isFocused={showFocus && bottom === "skill" && skillFocus === "info"}
                onClick={(e) => {
                  e.stopPropagation();
                  setDetailInfoTarget(augmentModalOpen ? augmentTargetPoke || activeBattle?.player || null : activeBattle?.player || null);
                }}
              >
                정보
              </BottomActionButton>
              <BottomActionButton
                type="button"
                $isFocused={showFocus && bottom === "skill" && skillFocus === "field"}
                onClick={(e) => {
                  e.stopPropagation();
                  setIsFieldOpen(true);
                }}
              >
                필드
              </BottomActionButton>
              {isMayhemActive && (
                <>
                  <BottomActionButton
                    type="button"
                    data-autotest="open-bag-btn"
                    $isFocused={showFocus && bottom === "skill" && skillFocus === "bag"}
                    $disabled={!queueObject.queueCheck() && !augmentModalOpen}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!queueObject.queueCheck() && !augmentModalOpen) return;
                      setIsBagOpen(true);
                    }}
                  >
                    가방
                  </BottomActionButton>
                  <BottomActionButton
                    type="button"
                    $isFocused={showFocus && bottom === "skill" && skillFocus === "augment"}
                    onClick={(e) => {
                      e.stopPropagation();
                      openAugmentStatus(augmentModalOpen ? augmentTargetPoke || null : null);
                    }}
                  >
                    증강
                  </BottomActionButton>
                </>
              )}
            </BottomActionBar>
          )}
        </BOTTOM>
        <BagModal
          isOpen={isBagOpen}
          battle={activeBattle}
          canAct={queueObject.queueCheck()}
          onClose={() => setIsBagOpen(false)}
          onOpenTestShop={() => {
            if (!testmode && !isTestMode) return;
            setIsTestShopOpen(true);
          }}
          onUseItem={(itemId, targetKey) => {
            setIsBagOpen(false);
            useBattleStore.getState().useBagItemInBattle(itemId, targetKey, queueObject);
          }}
        />
        {(isShopModalOpen || isTestShopOpen) && (
          <ShopModal
            battle={activeBattle}
            shopType={isTestShopOpen ? "test" : "merchant"}
            onComplete={(opts) => {
              useBattleStore.getState().closeShopModal(isTestShopOpen ? { ...opts, silent: true } : opts);
              if (isTestShopOpen) setIsTestShopOpen(false);
            }}
          />
        )}
        <GameResultModal gameResult={!isTradeModalOpen ? gameResult : null} onMainMenu={() => navigate("/")} onNextRound={handleNextRound} onSave={handleSaveBattle} />
        <AfterBattleTradeModal isOpen={isTradeModalOpen} battle={activeBattle} onConfirmTrade={submitTrade} onSkipTrade={handleSkipTrade} />
        {isFieldOpen && <FieldStatusModal battle={activeBattle} onClose={() => setIsFieldOpen(false)} />}
        {isLogOpen && <LogModal log={queueObject.log} onClose={() => setIsLogOpen(false)} />}
        {detailInfoTarget && <TradeInfoModal pokemon={detailInfoTarget} pokemonList={[activeBattle?.player, activeBattle?.playerBench1, activeBattle?.playerBench2].filter(Boolean)} battle={activeBattle} onClose={() => setDetailInfoTarget(null)} />}
        {augmentModalOpen && <AugmentSelectModal team={isTitanSelection && augmentTargetPoke ? [augmentTargetPoke] : [battleLive?.player, battleLive?.playerBench1, battleLive?.playerBench2].filter(Boolean)} initialTarget={augmentTargetPoke || battleLive?.player} initialChoicesMap={augmentChoicesMap} targetPokemon={augmentTargetPoke || battleLive?.player} battle={activeBattle} onSelect={handleSelectAugment} onClose={handleCloseAugment} isTestMode={testmode} isTitanSelection={isTitanSelection} isBattleStartAugment={isBattleStartAugment} isKnockoutAugment={isKnockoutAugment} hasExternalOverlay={Boolean(isBagOpen || isFieldOpen || isLogOpen || detailInfoTarget || isAugmentStatusOpen || isShopModalOpen || isTestShopOpen)} />}
        {isAugmentStatusOpen && <AugmentStatusModal battle={battle} initialPokemon={augmentStatusInitialPoke} onClose={closeAugmentStatus} />}
        {isAugmentCarryModalOpen && <AugmentCarryoverModal battle={battle} round={location.state?.round || defaultOption.round} onConfirm={handleCarryoverConfirm} />}
        <TimeRouletteModal
          isOpen={Boolean(timeRouletteModalData)}
          rouletteData={timeRouletteModalData}
          onComplete={() => useBattleStore.getState().closeTimeRouletteModal(queueObject)}
        />
        <TestingTools
          visible={(testmode || isTestMode) && !gameResult}
          isDebugOpen={isDebugModalOpen}
          setIsDebugOpen={setIsDebugModalOpen}
          onOpenAugment={() => useBattleStore.getState().openTestAugmentModal()}
          onBack={() => {
            queueObject.initQueue();
            if (location.state?.fromCustom) {
              const { team1, team2 } = location.state || {};
              navigate("/custom", { state: { team1, team2 } });
            } else {
              navigate(-1);
            }
          }}
          onSkip={handleTestSkipNpc}
        />
        <AutoTestController
          active={autoTestOn}
          queueObject={queueObject}
          tickSeconds={location.state?.autoTestTickSeconds ?? autoTestConfig.tickSeconds}
          playerHpMultiplier={location.state?.playerHpMultiplier ?? autoTestConfig.playerHpMultiplier}
          onStop={() => setAutoTestActive(false)}
        />
      </BATTLE>
    </>
  );
};

const GlobalStyle = createGlobalStyle`
  @font-face {
    font-family: "CustomFont"; /* 폰트 이름 정의 */
    src: url("/pokemon/font/esamanru Medium.ttf") format("truetype"); /* .ttf 파일 경로 지정 */
  }

  body {
    font-family: "CustomFont", sans-serif; /* 기본 폰트로 'CustomFont' 사용 */
  }
`;

const BATTLE = styled.div`
  display: flex;
  flex-direction: column;
  height: 100vh;
`;

const TOP = styled.div`
  width: 100%;
  height: 43%;
  display: flex;
  justify-content: center;
  align-items: center;
  position: relative;
  background-image: url("/pokemon/img/background/top.gif");
  background-size: 100% 100%;
  background-position: center;
  background-repeat: no-repeat;
`;

const IMAGE = styled.div`
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
`;

const BOTTOM = styled.div`
  width: 100vw;
  height: 57vh;
  background-color: #6e7e7c;
  display: flex;
  justify-content: center;
  align-items: center;
  color: white;
  font-size: 20px;
  position: relative;
  background-image: url("/pokemon/img/background/bottom.gif");
  background-size: 100% 100%;
  background-position: center;
  background-repeat: no-repeat;
`;

const RoundIndicator = styled.div`
  position: absolute;
  top: 15px;
  right: 15px;
  background-color: rgba(0, 0, 0, 0.6);
  color: white;
  padding: 6px 16px;
  border-radius: 20px;
  font-weight: bold;
  font-size: 1.1rem;
  z-index: 10;
  border: 1px solid rgba(255, 255, 255, 0.4);
  text-shadow: 1px 1px 2px black;
  cursor: pointer;
  transition: all 0.2s ease;
  &:hover {
    background-color: rgba(0, 0, 0, 0.8);
    transform: scale(1.05);
  }
`;

const NpcActionSelector = styled.div`
  position: absolute;
  top: 60px;
  right: 15px;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 3px;
  z-index: 20;
`;

const NpcActionItem = styled.div`
  font-size: 13px;
  color: ${(props) => (props.$selected ? "#111" : props.$disabled ? "#888888" : "#ffffff")};
  background-color: ${(props) => (props.$selected ? "#ffe600" : props.$disabled ? "rgba(30, 30, 30, 0.45)" : "rgba(0, 0, 0, 0.5)")};
  font-weight: ${(props) => (props.$selected ? "bold" : "normal")};
  padding: 2px 8px;
  border-radius: 4px;
  border: 1px solid ${(props) => (props.$selected ? "#d4af37" : props.$disabled ? "rgba(120, 120, 120, 0.3)" : "rgba(255, 255, 255, 0.25)")};
  cursor: pointer;
  user-select: none;
  white-space: nowrap;
  text-shadow: ${(props) => (props.$selected || props.$disabled ? "none" : "1px 1px 2px black")};
  box-shadow: ${(props) => (props.$selected ? "0 0 8px rgba(255, 230, 0, 0.8)" : "none")};
  transition: all 0.15s ease;

  &:hover {
    background-color: ${(props) => (props.$selected ? "#ffe600" : props.$disabled ? "rgba(60, 60, 60, 0.65)" : "rgba(0, 0, 0, 0.75)")};
  }
`;

const BottomActionBar = styled.div`
  position: absolute;
  top: 49.5vh;
  left: 1vw;
  right: 1vw;
  height: 6vh;
  display: grid;
  grid-template-columns: repeat(${({ $cols }) => $cols || 5}, minmax(0, 1fr));
  gap: 1vw;
  z-index: ${({ $elevated }) => ($elevated ? 10005 : 10)};
  pointer-events: auto;
`;

const BottomActionButton = styled.button`
  width: 100%;
  height: 100%;
  border-radius: 5px;
  background: linear-gradient(135deg, rgba(20, 30, 40, 0.85), rgba(0, 0, 0, 0.7));
  border: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow: 0 3px 8px rgba(0, 0, 0, 0.35);
  display: flex;
  justify-content: center;
  align-items: center;
  font-family: inherit;
  font-size: 13px;
  font-weight: bold;
  color: #cbd5e1;
  outline: ${({ $isFocused }) => ($isFocused ? "2px solid #fde047" : "none")};
  outline-offset: 2px;
  opacity: ${({ $disabled }) => ($disabled ? 0.45 : 1)};
  cursor: ${({ $disabled }) => ($disabled ? "not-allowed" : "pointer")};
  user-select: none;
  box-sizing: border-box;
  padding: 0 4px;
  white-space: nowrap;
  transition: all 0.2s ease;

  ${({ $disabled }) =>
    !$disabled &&
    `
    &:hover {
      background: linear-gradient(135deg, rgba(30, 45, 60, 0.95), rgba(10, 15, 20, 0.9));
      border-color: rgba(100, 255, 218, 0.5);
      color: #64ffda;
    }
    &:active {
      transform: scale(0.97);
    }
  `}

  @media (max-width: 480px) {
    font-size: 11px;
    padding: 0 2px;
  }
`;

export default Battle;
