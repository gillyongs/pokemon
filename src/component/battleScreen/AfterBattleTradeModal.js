import React, { useEffect, useState } from "react";
import styled from "styled-components";
import { isLegendary } from "../../calc/randomTeam";
import TradeInfoModal from "./TradeInfoModal";
import { AUGMENT_TYPE, findAugmentById, getAugmentDesc, getAugmentType } from "../../entity/Augment/AugmentData";
import { AugmentIcon } from "./augment/AugmentIcon";
import { KEYBOARD_PRIORITY, useKeyboardFocus, useKeyboardLayer } from "../../util/useKeyboardLayer";

const AfterBattleTradeModal = ({ isOpen, battle, onConfirmTrade, onSkipTrade }) => {
  const showFocus = useKeyboardFocus();
  const [tradePlayerIdx, setTradePlayerIdx] = useState(null);
  const [tradeNpcIdx, setTradeNpcIdx] = useState(null);
  const [tradeInfoData, setTradeInfoData] = useState(null);
  const [tradeAlertMessage, setTradeAlertMessage] = useState(null);
  const [selectedAugmentInfo, setSelectedAugmentInfo] = useState(null);
  const [focusState, setFocusState] = useState({ zone: "player", idx: 0 }); // zone: "player" | "playerInfo" | "npc" | "npcInfo" | "skip" | "confirm"

  useEffect(() => {
    if (isOpen) {
      setTradePlayerIdx(null);
      setTradeNpcIdx(null);
      setTradeInfoData(null);
      setTradeAlertMessage(null);
      setSelectedAugmentInfo(null);
      setFocusState({ zone: "player", idx: 0 });
    }
  }, [isOpen, battle?.round]);

  const playerTeamFixed = battle ? [battle.player, battle.playerBench1, battle.playerBench2].filter(Boolean).sort((a, b) => (a.originalIndex ?? 0) - (b.originalIndex ?? 0)) : [];
  const npcTeamFixed = battle ? [battle.npc, battle.npcBench1, battle.npcBench2].filter(Boolean).sort((a, b) => (a.originalIndex ?? 0) - (b.originalIndex ?? 0)) : [];

  const checkIsLegendary = (p) => isLegendary(p);
  const checkIsPureLoveLocked = (p) => Boolean(p?.hasAugment?.("jinanSangae"));

  const canTrade = (playerPoke, npcPoke) => {
    if (!playerPoke || !npcPoke) return false;
    if (checkIsPureLoveLocked(playerPoke)) return false;
    const remainingLegendaryCount = playerTeamFixed.filter((p) => p !== playerPoke && checkIsLegendary(p)).length;
    const incomingLegendaryCount = checkIsLegendary(npcPoke) ? 1 : 0;
    return remainingLegendaryCount + incomingLegendaryCount <= 1;
  };

  useKeyboardLayer(
    KEYBOARD_PRIORITY.POST_BATTLE_MODAL,
    (e) => {
      if (tradeAlertMessage) {
        if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setTradeAlertMessage(null);
        }
        return;
      }
      if (selectedAugmentInfo) {
        if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setSelectedAugmentInfo(null);
        }
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        onSkipTrade?.();
        return;
      }

      const pLen = playerTeamFixed.length;
      const nLen = npcTeamFixed.length;

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setFocusState((prev) => {
          if (prev.zone === "confirm") return { zone: "skip", idx: 0 };
          if (prev.zone === "npcInfo") return { zone: "npc", idx: prev.idx };
          if (prev.zone === "npc") return { zone: "playerInfo", idx: Math.min(prev.idx, Math.max(0, pLen - 1)) };
          if (prev.zone === "playerInfo") return { zone: "player", idx: prev.idx };
          return prev;
        });
        return;
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        setFocusState((prev) => {
          if (prev.zone === "skip") return { zone: "confirm", idx: 0 };
          if (prev.zone === "player") return { zone: "playerInfo", idx: prev.idx };
          if (prev.zone === "playerInfo") return { zone: "npc", idx: Math.min(prev.idx, Math.max(0, nLen - 1)) };
          if (prev.zone === "npc") return { zone: "npcInfo", idx: prev.idx };
          return prev;
        });
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setFocusState((prev) => {
          if (prev.zone === "player" || prev.zone === "playerInfo") {
            if (prev.idx + 1 < pLen) return { ...prev, idx: prev.idx + 1 };
            return { zone: "skip", idx: 0 };
          }
          if (prev.zone === "npc" || prev.zone === "npcInfo") {
            if (prev.idx + 1 < nLen) return { ...prev, idx: prev.idx + 1 };
            return { zone: "confirm", idx: 0 };
          }
          return prev;
        });
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setFocusState((prev) => {
          if (prev.zone === "skip") return { zone: "player", idx: Math.max(0, pLen - 1) };
          if (prev.zone === "confirm") return { zone: "npc", idx: Math.max(0, nLen - 1) };
          if (prev.idx > 0) return { ...prev, idx: prev.idx - 1 };
          return prev;
        });
        return;
      }
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (focusState.zone === "skip") {
          onSkipTrade?.();
        } else if (focusState.zone === "confirm") {
          if (tradePlayerIdx !== null && tradeNpcIdx !== null) {
            const pp = playerTeamFixed[tradePlayerIdx];
            const np = npcTeamFixed[tradeNpcIdx];
            if (canTrade(pp, np)) {
              onConfirmTrade(tradePlayerIdx, tradeNpcIdx);
            }
          }
        } else if (focusState.zone === "player") {
          const p = playerTeamFixed[focusState.idx];
          if (p) handlePlayerCardClick(focusState.idx, p);
        } else if (focusState.zone === "playerInfo") {
          const p = playerTeamFixed[focusState.idx];
          if (p) setTradeInfoData({ pokemon: p, list: playerTeamFixed });
        } else if (focusState.zone === "npc") {
          const p = npcTeamFixed[focusState.idx];
          if (p) handleNpcCardClick(focusState.idx, p);
        } else if (focusState.zone === "npcInfo") {
          const p = npcTeamFixed[focusState.idx];
          if (p) setTradeInfoData({ pokemon: p, list: npcTeamFixed });
        }
      }
    },
    Boolean(isOpen && battle && !tradeInfoData)
  );

  if (!isOpen || !battle) return null;

  const selectedPlayerPoke = tradePlayerIdx !== null ? playerTeamFixed[tradePlayerIdx] : null;
  const selectedNpcPoke = tradeNpcIdx !== null ? npcTeamFixed[tradeNpcIdx] : null;

  // 팀 내 초전설 포켓몬은 최대 1마리까지만 보유 가능
  // (내 초전설을 보내고 일반을 받거나, 일반을 보내고 일반을 받거나, 내 초전설을 보내고 상대 초전설을 받는 것은 모두 가능)
  const isTradeValid = tradePlayerIdx !== null && tradeNpcIdx !== null && canTrade(playerTeamFixed[tradePlayerIdx], npcTeamFixed[tradeNpcIdx]);

  const handlePlayerCardClick = (idx, p) => {
    if (checkIsPureLoveLocked(p)) {
      return;
    }
    if (tradePlayerIdx === idx) {
      setTradePlayerIdx(null);
      return;
    }
    if (selectedNpcPoke && !canTrade(p, selectedNpcPoke)) {
      setTradeAlertMessage("팀 내에 초전설 포켓몬은 최대 1마리까지만 보유할 수 있습니다.");
      return;
    }
    setTradePlayerIdx(idx);
  };

  const handleNpcCardClick = (idx, p) => {
    if (tradeNpcIdx === idx) {
      setTradeNpcIdx(null);
      return;
    }
    if (selectedPlayerPoke && !canTrade(selectedPlayerPoke, p)) {
      setTradeAlertMessage("팀 내에 초전설 포켓몬은 최대 1마리까지만 보유할 수 있습니다.");
      return;
    }
    setTradeNpcIdx(idx);
  };

  const handleSubmit = () => {
    if (!isTradeValid) return;
    onConfirmTrade(tradePlayerIdx, tradeNpcIdx);
  };

  return (
    <ModalOverlay>
      <ModalBox
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "95vw",
          maxWidth: "600px",
          maxHeight: "95vh",
          padding: "15px",
          display: "flex",
          flexDirection: "column",
          gap: "15px",
          justifyContent: "center",
          boxSizing: "border-box",
        }}
      >
        <div>
          <ModalTitle $isWin={true} style={{ fontSize: "2.4rem", margin: "10px 0 5px", wordBreak: "keep-all" }}>
            포켓몬 트레이드
          </ModalTitle>
          <div style={{ textAlign: "center", color: "#aaa", fontSize: "0.85rem" }}>* 초전설 포켓몬은 1마리만 보유할 수 있습니다.</div>
        </div>
        <TradeContainer>
          <TradeColumn>
            <h3 style={{ textAlign: "center", color: "#64ffda", margin: "5px 0" }}>내 엔트리</h3>
            {playerTeamFixed.map((p, idx) => {
              const isPureLoveLocked = checkIsPureLoveLocked(p);
              const isDisabled = isPureLoveLocked || (selectedNpcPoke ? !canTrade(p, selectedNpcPoke) : false);
              const pokeAugments = (p?.augments || []).filter((a) => getAugmentType(a) === AUGMENT_TYPE.NORMAL);
              return (
                <TradeCard key={idx} $selected={tradePlayerIdx === idx} $isFocused={showFocus && focusState.zone === "player" && focusState.idx === idx} $disabled={isDisabled} $pureLoveLocked={isPureLoveLocked} onClick={() => handlePlayerCardClick(idx, p)} title={isPureLoveLocked ? "진안상애 증강 효과로 트레이드할 수 없습니다." : undefined}>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      width: "7vh",
                      overflow: "hidden",
                    }}
                  >
                    <TradeCardImage src={`/pokemon/img/pokemon/${p.img_id || p.uniqueKey}.webp`} />
                    <TradeCardName>{p.baseName || p.name}</TradeCardName>
                  </div>
                  <TradeCardRight>
                    {pokeAugments.length > 0 && (
                      <TradeCardAugmentColumn>
                        {pokeAugments.map((aug, aIdx) => {
                          const augId = typeof aug === "string" ? aug : aug?.id;
                          const augDef = typeof aug === "object" ? aug : findAugmentById(augId);
                          const augName = augDef?.shortName || augDef?.name || augId;
                          const augKey = `player-${idx}-${augId || aIdx}`;
                          const isAugSelected = selectedAugmentInfo?.key === augKey;
                          return (
                            <TradeCardAugmentItem
                              key={augId || aIdx}
                              title={augName}
                              $selected={isAugSelected}
                              onClick={(e) => {
                                e.stopPropagation();
                                const rect = e.currentTarget.getBoundingClientRect();
                                setSelectedAugmentInfo((prev) =>
                                  prev?.key === augKey
                                    ? null
                                    : {
                                        key: augKey,
                                        aug: augDef || { id: augId, name: augName },
                                        pokemon: p,
                                        x: rect.left + rect.width / 2,
                                        y: rect.top,
                                      }
                                );
                              }}
                            >
                              <AugmentIcon id={augId} size="1.9vh" pokemon={p} shiftUp={augDef?.shiftUp} imageOptions={augDef?.imageOptions} />
                            </TradeCardAugmentItem>
                          );
                        })}
                      </TradeCardAugmentColumn>
                    )}
                    <TradeInfoButton
                      $isFocused={showFocus && focusState.zone === "playerInfo" && focusState.idx === idx}
                      onClick={(e) => {
                        e.stopPropagation();
                        setTradeInfoData({ pokemon: p, list: playerTeamFixed });
                      }}
                    >
                      상세
                      <br />
                      정보
                    </TradeInfoButton>
                  </TradeCardRight>
                </TradeCard>
              );
            })}
          </TradeColumn>
          <TradeColumn>
            <h3 style={{ textAlign: "center", color: "#ff5252", margin: "5px 0" }}>상대 엔트리</h3>
            {npcTeamFixed.map((p, idx) => {
              const isDisabled = selectedPlayerPoke ? !canTrade(selectedPlayerPoke, p) : false;
              const pokeAugments = (p?.augments || []).filter((a) => getAugmentType(a) === AUGMENT_TYPE.NORMAL);
              return (
                <TradeCard key={idx} $selected={tradeNpcIdx === idx} $isFocused={showFocus && focusState.zone === "npc" && focusState.idx === idx} $disabled={isDisabled} onClick={() => handleNpcCardClick(idx, p)}>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      width: "7vh",
                      overflow: "hidden",
                    }}
                  >
                    <TradeCardImage src={`/pokemon/img/pokemon/${p.img_id || p.uniqueKey}.webp`} />
                    <TradeCardName>{p.baseName || p.name}</TradeCardName>
                  </div>
                  <TradeCardRight>
                    {pokeAugments.length > 0 && (
                      <TradeCardAugmentColumn>
                        {pokeAugments.map((aug, aIdx) => {
                          const augId = typeof aug === "string" ? aug : aug?.id;
                          const augDef = typeof aug === "object" ? aug : findAugmentById(augId);
                          const augName = augDef?.shortName || augDef?.name || augId;
                          const augKey = `npc-${idx}-${augId || aIdx}`;
                          const isAugSelected = selectedAugmentInfo?.key === augKey;
                          return (
                            <TradeCardAugmentItem
                              key={augId || aIdx}
                              title={augName}
                              $selected={isAugSelected}
                              onClick={(e) => {
                                e.stopPropagation();
                                const rect = e.currentTarget.getBoundingClientRect();
                                setSelectedAugmentInfo((prev) =>
                                  prev?.key === augKey
                                    ? null
                                    : {
                                        key: augKey,
                                        aug: augDef || { id: augId, name: augName },
                                        pokemon: p,
                                        x: rect.left + rect.width / 2,
                                        y: rect.top,
                                      }
                                );
                              }}
                            >
                              <AugmentIcon id={augId} size="1.9vh" pokemon={p} shiftUp={augDef?.shiftUp} imageOptions={augDef?.imageOptions} />
                            </TradeCardAugmentItem>
                          );
                        })}
                      </TradeCardAugmentColumn>
                    )}
                    <TradeInfoButton
                      $isFocused={showFocus && focusState.zone === "npcInfo" && focusState.idx === idx}
                      onClick={(e) => {
                        e.stopPropagation();
                        setTradeInfoData({ pokemon: p, list: npcTeamFixed });
                      }}
                    >
                      상세
                      <br />
                      정보
                    </TradeInfoButton>
                  </TradeCardRight>
                </TradeCard>
              );
            })}
          </TradeColumn>
        </TradeContainer>
        <ModalButtonContainer>
          <ModalButton $isFocused={showFocus && focusState.zone === "skip"} onClick={onSkipTrade}>
            건너뛰기
          </ModalButton>
          <ModalButton
            $primary
            $isWin={true}
            $isFocused={showFocus && focusState.zone === "confirm"}
            onClick={isTradeValid ? handleSubmit : undefined}
            style={{
              backgroundColor: isTradeValid ? "rgba(100, 255, 218, 0.1)" : "rgba(128, 128, 128, 0.1)",
              color: isTradeValid ? "#64ffda" : "#888",
              borderColor: isTradeValid ? "rgba(100, 255, 218, 0.5)" : "rgba(128, 128, 128, 0.5)",
              cursor: isTradeValid ? "pointer" : "not-allowed",
            }}
          >
            교환 및 진행
          </ModalButton>
        </ModalButtonContainer>
      </ModalBox>
      {tradeInfoData && <TradeInfoModal pokemon={tradeInfoData.pokemon} pokemonList={tradeInfoData.list} battle={battle} onClose={() => setTradeInfoData(null)} />}
      {tradeAlertMessage && (
        <ModalOverlay
          onClick={(e) => {
            e.stopPropagation();
            setTradeAlertMessage(null);
          }}
          style={{ zIndex: 1200, backgroundColor: "rgba(0, 0, 0, 0.65)" }}
        >
          <ModalBox
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "85vw",
              maxWidth: "380px",
              padding: "28px 24px",
              display: "flex",
              flexDirection: "column",
              gap: "20px",
              boxSizing: "border-box",
            }}
          >
            <ModalTitle $isWin={false} style={{ fontSize: "1.8rem", margin: "0", wordBreak: "keep-all" }}>
              교환 불가
            </ModalTitle>
            <div style={{ color: "#e0e0e0", fontSize: "1rem", lineHeight: "1.6", wordBreak: "keep-all" }}>{tradeAlertMessage}</div>
            <ModalButtonContainer>
              <ModalButton
                $primary
                $isWin={true}
                onClick={(e) => {
                  e.stopPropagation();
                  setTradeAlertMessage(null);
                }}
                style={{ padding: "12px 0" }}
              >
                확인
              </ModalButton>
            </ModalButtonContainer>
          </ModalBox>
          {selectedAugmentInfo && (
            <AugmentTooltipBackdrop
              onClick={(e) => {
                e.stopPropagation();
                setSelectedAugmentInfo(null);
              }}
            >
              <AugmentTooltipCard
                style={{
                  left: `${Math.min(Math.max(150, selectedAugmentInfo.x), window.innerWidth - 150)}px`,
                  top: `${Math.max(16, selectedAugmentInfo.y - 8)}px`,
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedAugmentInfo(null);
                }}
              >
                <AugmentTooltipTitle>{selectedAugmentInfo.aug?.name || selectedAugmentInfo.aug?.id}</AugmentTooltipTitle>
                <AugmentTooltipDesc>{getAugmentDesc(selectedAugmentInfo.aug, selectedAugmentInfo.pokemon, battle) || "설명 정보가 없습니다."}</AugmentTooltipDesc>
              </AugmentTooltipCard>
            </AugmentTooltipBackdrop>
          )}
        </ModalOverlay>
      )}
      {selectedAugmentInfo && (
        <AugmentTooltipBackdrop
          onClick={(e) => {
            e.stopPropagation();
            setSelectedAugmentInfo(null);
          }}
        >
          <AugmentTooltipCard
            style={{
              left: `${Math.min(Math.max(150, selectedAugmentInfo.x), window.innerWidth - 150)}px`,
              top: `${Math.max(16, selectedAugmentInfo.y - 8)}px`,
            }}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedAugmentInfo(null);
            }}
          >
            <AugmentTooltipTitle>{selectedAugmentInfo.aug?.name || selectedAugmentInfo.aug?.id}</AugmentTooltipTitle>
            <AugmentTooltipDesc>{getAugmentDesc(selectedAugmentInfo.aug, selectedAugmentInfo.pokemon, battle) || "설명 정보가 없습니다."}</AugmentTooltipDesc>
          </AugmentTooltipCard>
        </AugmentTooltipBackdrop>
      )}
    </ModalOverlay>
  );
};

export default AfterBattleTradeModal;

const ModalOverlay = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  height: 100dvh;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1000;
  touch-action: none;
  overscroll-behavior: none;
  backdrop-filter: blur(4px);
`;

const ModalBox = styled.div`
  max-height: 60vh;
  overflow-y: auto;
  box-sizing: border-box;
  background: rgba(15, 20, 28, 0.85);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 20px;
  padding: 45px 40px;
  text-align: center;
  box-shadow:
    0 20px 50px rgba(0, 0, 0, 0.6),
    inset 0 0 20px rgba(255, 255, 255, 0.05);
  animation: fadeInScale 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
  min-width: 320px;
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);

  @keyframes fadeInScale {
    0% {
      transform: scale(0.95);
      opacity: 0;
    }
    100% {
      transform: scale(1);
      opacity: 1;
    }
  }
`;

const ModalTitle = styled.h2`
  font-size: 3.2rem;
  color: ${(props) => (props.$isWin ? "#64ffda" : "#ff5252")};
  margin-top: 0;
  margin-bottom: 35px;
  font-family: "CustomFont", sans-serif;
  text-shadow: 0 0 15px ${(props) => (props.$isWin ? "rgba(100, 255, 218, 0.5)" : "rgba(255, 82, 82, 0.5)")};
  letter-spacing: 2px;
`;

const ModalButtonContainer = styled.div`
  display: flex;
  justify-content: space-between;
  gap: 15px;
`;

const ModalButton = styled.button`
  flex: 1;
  padding: 16px 0;
  font-size: 1.1rem;
  font-family: "CustomFont", sans-serif;
  border: 1px solid ${(props) => (props.$primary ? (props.$isWin ? "rgba(100, 255, 218, 0.5)" : "rgba(255, 82, 82, 0.5)") : "rgba(255, 255, 255, 0.2)")};
  border-radius: 12px;
  cursor: pointer;
  background: ${(props) => (props.$primary ? (props.$isWin ? "rgba(100, 255, 218, 0.1)" : "rgba(255, 82, 82, 0.1)") : "rgba(255, 255, 255, 0.05)")};
  color: ${(props) => (props.$primary ? (props.$isWin ? "#64ffda" : "#ff5252") : "#e0e0e0")};
  font-weight: bold;
  transition: all 0.3s ease;
  outline: ${(props) => (props.$isFocused ? "2px solid #fde047" : "none")};
  outline-offset: 2px;

  &:hover {
    background: ${(props) => (props.$primary ? (props.$isWin ? "rgba(100, 255, 218, 0.25)" : "rgba(255, 82, 82, 0.25)") : "rgba(255, 255, 255, 0.15)")};
    transform: translateY(-2px);
    box-shadow: 0 5px 15px ${(props) => (props.$primary ? (props.$isWin ? "rgba(100, 255, 218, 0.2)" : "rgba(255, 82, 82, 0.2)") : "rgba(0, 0, 0, 0.3)")};
  }

  &:active {
    transform: translateY(0);
  }
`;

const TradeContainer = styled.div`
  display: flex;
  width: 100%;
  gap: 2vw;
  box-sizing: border-box;
`;

const TradeColumn = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 1vh;
`;

const TradeCard = styled.div`
  position: relative;
  width: 100%;
  height: 9vh;
  border-radius: 5px;
  background-color: ${(props) => (props.$pureLoveLocked ? "rgba(255, 68, 102, 0.22)" : props.$selected ? "rgba(100, 255, 218, 0.15)" : "rgba(0, 0, 0, 0.7)")};
  overflow: hidden;
  cursor: ${(props) => (props.$disabled ? "not-allowed" : "pointer")};
  opacity: ${(props) => (props.$pureLoveLocked ? 0.7 : props.$disabled ? 0.35 : 1)};
  filter: ${(props) => (props.$pureLoveLocked ? "none" : props.$disabled ? "grayscale(0.7)" : "none")};
  border: ${(props) => (props.$pureLoveLocked ? "1px solid rgba(255, 82, 82, 0.45)" : props.$selected ? "2px solid #64ffda" : "2px solid transparent")};
  transition: all 0.2s ease;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 1vh;
  box-sizing: border-box;
  outline: ${(props) => (props.$isFocused ? "2px solid #fde047" : "none")};
  outline-offset: 2px;
`;

const TradeCardImage = styled.img`
  height: 5vh;
  width: 5vh;
  object-fit: contain;
  flex-shrink: 0;
`;

const TradeCardName = styled.div`
  font-size: 1.3vh;
  color: white;
  font-weight: bold;
  text-align: center;
  white-space: nowrap;
  width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-top: 0.3vh;
`;

const TradeCardRight = styled.div`
  display: flex;
  align-items: center;
  gap: 0.8vh;
  flex-shrink: 0;
  z-index: 5;
`;

const TradeCardAugmentColumn = styled.div`
  display: grid;
  grid-template-columns: repeat(2, auto);
  align-items: center;
  justify-content: center;
  gap: 0.1vh;
`;

const TradeCardAugmentItem = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border-radius: 4px;
  border: 1px solid ${({ $selected }) => ($selected ? "#64ffda" : "transparent")};
  cursor: pointer;
  transition:
    transform 0.15s ease,
    border-color 0.15s ease;

  &:hover {
    transform: scale(1.12);
    border-color: #64ffda;
  }
`;

const AugmentTooltipBackdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: 1200;
`;

const AugmentTooltipCard = styled.div`
  position: fixed;
  transform: translate(-50%, -100%);
  min-width: 190px;
  max-width: 280px;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(10, 15, 25, 0.94);
  border: 1px solid rgba(100, 255, 218, 0.55);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.65);
  cursor: pointer;
`;

const AugmentTooltipTitle = styled.div`
  font-size: 0.78rem;
  font-weight: bold;
  color: #64ffda;
  margin-bottom: 3px;
`;

const AugmentTooltipDesc = styled.div`
  font-size: 0.72rem;
  color: #e2e8f0;
  line-height: 1.38;
  white-space: pre-line;
  word-break: keep-all;
`;

const TradeInfoButton = styled.div`
  flex-shrink: 0;
  width: 5.8vh;
  height: 5.8vh;
  padding: 0;
  background-color: rgba(0, 0, 0, 0.7);
  border-radius: 6px;
  display: flex;
  justify-content: center;
  align-items: center;
  text-align: center;
  line-height: 1.1;
  color: white;
  font-weight: bold;
  font-size: 1.78vh;
  z-index: 5;
  border: 1px solid rgba(255, 255, 255, 0.2);
  cursor: pointer;
  transition: all 0.2s ease;
  outline: ${(props) => (props.$isFocused ? "2px solid #fde047" : "none")};
  outline-offset: 2px;

  &:hover {
    background-color: rgba(0, 0, 0, 0.9);
  }
`;
