import React, { useState } from "react";
import styled, { keyframes } from "styled-components";
import { AugmentIcon, getAugmentCustomColor, getSkillAugmentTypeColor, hexToRgba, renderSkillTypeAccentedText } from "./AugmentIcon";
import { AUGMENT_POKEMON_PREVIEW_MAP, PERM_BUFF_GRANTING_AUGMENTS, BUFF_GRANTING_AUGMENTS, getAugmentGrantInfo } from "./augmentPreviewConstants";
import AugmentGrantPreviewModal from "./AugmentGrantPreviewModal";
import AugmentNoUnfairMissPreviewModal from "./AugmentNoUnfairMissPreviewModal";
import AugmentPokemonPreviewModal from "./AugmentPokemonPreviewModal";
import AugmentSynergyPreviewModal from "./AugmentSynergyPreviewModal";
import sampleList from "../../../entity/Pokemon/pokemonSampleList";
import TradeInfoModal from "../TradeInfoModal";
import { getAugmentStatusName, getAugmentStatusModalText, AUGMENT_TYPE, getAugmentType, isPermanentAugment, isBattleAugment, isBuffAugment, isReplacementAugment, isItemAugment, isShopAugment, isExclusiveAugment, isSkillAugment, isUltimateSkillAugment, getAugmentSynergyInfo, getAugmentTopRightBadge, TOP_RIGHT_BADGE_STYLES, hasAnvilStats, getAnvilStatsStatusDesc, getMaxAugmentSlots, getNormalAugmentCount, findAugmentById, getOnceSpecialAttackSkillName } from "../../../entity/Augment/AugmentData";
import { KEYBOARD_PRIORITY, useKeyboardFocus, useKeyboardLayer } from "../../../util/useKeyboardLayer";

const AugmentStatusModal = ({ battle, team = [], initialPokemon = null, onClose }) => {
  const [detailPokemon, setDetailPokemon] = useState(null);
  const [previewInfo, setPreviewInfo] = useState(null);
  const [synergyPreviewInfo, setSynergyPreviewInfo] = useState(null);
  const [grantPreviewInfo, setGrantPreviewInfo] = useState(null);
  const [noUnfairMissPreviewOpen, setNoUnfairMissPreviewOpen] = useState(false);
  const [selectedAugId, setSelectedAugId] = useState(null);
  const showFocus = useKeyboardFocus();
  const [focusTarget, setFocusTarget] = useState("cards"); // "cards" | "close"

  const handleCardClick = (e, aug) => {
    e.stopPropagation();
    setFocusTarget("cards");
    setSelectedAugId((prev) => (prev === aug.id ? null : aug.id));
  };
  const resolvedTeam = team && team.length > 0 ? team : [battle?.player, battle?.playerBench1, battle?.playerBench2].filter(Boolean);

  const [activePokemon, setActivePokemon] = useState(() => {
    if (initialPokemon) {
      const found = resolvedTeam.find((p) => p === initialPokemon || p?.id === initialPokemon?.id || p?.originalIndex === initialPokemon?.originalIndex);
      if (found) return found;
    }
    return resolvedTeam[0] || null;
  });

  const currentAugments = [...(activePokemon?.augments || [])];
  if (hasAnvilStats(activePokemon) && !currentAugments.some((a) => (typeof a === "string" ? a === "anvilStat" : a?.id === "anvilStat"))) {
    currentAugments.push({
      id: "anvilStat",
      name: "모루 능력치",
      desc: getAnvilStatsStatusDesc(activePokemon),
      buf: true,
      cost: "-",
    });
  }
  const getAugmentSortCategory = (aug) => {
    const type = getAugmentType(aug);
    if (type === AUGMENT_TYPE.SYNERGY) return 0.5;
    if (type === AUGMENT_TYPE.BUFF) return isPermanentAugment(aug) ? 2 : 1;
    if (type === AUGMENT_TYPE.CURSE) return 3;
    if (isExclusiveAugment(aug)) return 5;
    if (isSkillAugment(aug)) return 4;
    return 0;
  };
  const baseSortedAugments = [...currentAugments].sort((a, b) => {
    const catA = getAugmentSortCategory(a);
    const catB = getAugmentSortCategory(b);
    if (catA !== catB) return catA - catB;

    const orderA = a.acquiredOrder ?? currentAugments.indexOf(a);
    const orderB = b.acquiredOrder ?? currentAugments.indexOf(b);
    return orderA - orderB;
  });

  // 기술강화 증강이 강화 대상 기술을 부여하는 증강 바로 아래에 배치되도록 정렬
  const getEnhanceSkillName = (aug) => aug?.enhanceSkillName || findAugmentById(aug?.id)?.enhanceSkillName || null;
  const getGrantedSkillName = (aug) => {
    const def = findAugmentById(aug?.id);
    return aug?.selectedSkillName || aug?.replaceSkillName || def?.replaceSkillName || getOnceSpecialAttackSkillName?.(aug?.id) || null;
  };
  const enhanceAugs = [];
  const nonEnhanceAugs = [];
  for (const aug of baseSortedAugments) {
    const targetSkill = getEnhanceSkillName(aug);
    if (targetSkill && baseSortedAugments.some((other) => other !== aug && getGrantedSkillName(other) === targetSkill)) {
      enhanceAugs.push({ aug, targetSkill, placed: false });
    } else {
      nonEnhanceAugs.push(aug);
    }
  }
  const sortedAugments = [];
  for (const aug of nonEnhanceAugs) {
    sortedAugments.push(aug);
    const grantedSkill = getGrantedSkillName(aug);
    if (grantedSkill) {
      for (const item of enhanceAugs) {
        if (item.targetSkill === grantedSkill && !item.placed) {
          item.placed = true;
          sortedAugments.push(item.aug);
        }
      }
    }
  }
  for (const item of enhanceAugs) {
    if (!item.placed) sortedAugments.push(item.aug);
  }

  const openAugmentPreview = (aug) => {
    if (!aug) return;
    const sampleKey = AUGMENT_POKEMON_PREVIEW_MAP[aug.id];
    const previewSample = sampleKey ? sampleList.getDataBySampleName(sampleKey) : null;
    const synergyData = getAugmentSynergyInfo(aug.id);
    const grantData = getAugmentGrantInfo(aug.id);
    if (aug.id === "noUnfairMiss") {
      setNoUnfairMissPreviewOpen(true);
    } else if (previewSample) {
      setPreviewInfo({ augmentId: aug.id, pokemon: previewSample });
    } else if (synergyData) {
      setSynergyPreviewInfo({ augmentId: aug.id, synergy: synergyData });
    } else if (grantData) {
      setGrantPreviewInfo({ augmentId: aug.id, grant: grantData });
    }
  };

  const hasChildOverlay = Boolean(detailPokemon || previewInfo || synergyPreviewInfo || grantPreviewInfo || noUnfairMissPreviewOpen);

  useKeyboardLayer(
    KEYBOARD_PRIORITY.AUGMENT_STATUS_MODAL,
    (e) => {
      if (e.key === "Escape" || e.key.toLowerCase() === "a") {
        e.preventDefault();
        if (selectedAugId && e.key === "Escape") {
          setSelectedAugId(null);
        } else {
          onClose?.();
        }
        return;
      }
      if ((e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key.toLowerCase() === "q" || e.key.toLowerCase() === "e") && resolvedTeam.length > 1) {
        e.preventDefault();
        const curIdx = resolvedTeam.findIndex((p) => p === activePokemon || (activePokemon?.sampleName || activePokemon?.id) === (p.sampleName || p.id));
        const delta = e.key === "ArrowLeft" || e.key.toLowerCase() === "q" ? -1 : 1;
        const nextIdx = (Math.max(0, curIdx) + delta + resolvedTeam.length) % resolvedTeam.length;
        setActivePokemon(resolvedTeam[nextIdx]);
        setSelectedAugId(null);
        setFocusTarget("cards");
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        if (sortedAugments.length === 0) {
          setFocusTarget("close");
          return;
        }
        if (focusTarget === "close") return;
        const curIdx = sortedAugments.findIndex((a) => a.id === selectedAugId);
        if (curIdx === -1) {
          setSelectedAugId(sortedAugments[0].id);
        } else if (curIdx + 1 < sortedAugments.length) {
          setSelectedAugId(sortedAugments[curIdx + 1].id);
        } else {
          setSelectedAugId(null);
          setFocusTarget("close");
        }
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        if (sortedAugments.length === 0) {
          setFocusTarget("close");
          return;
        }
        if (focusTarget === "close") {
          setFocusTarget("cards");
          setSelectedAugId(sortedAugments[sortedAugments.length - 1].id);
          return;
        }
        const curIdx = sortedAugments.findIndex((a) => a.id === selectedAugId);
        if (curIdx > 0) {
          setSelectedAugId(sortedAugments[curIdx - 1].id);
        } else if (curIdx === 0) {
          setSelectedAugId(null);
        }
        return;
      }
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (focusTarget === "close") {
          onClose?.();
        } else if (selectedAugId) {
          const targetAug = sortedAugments.find((a) => a.id === selectedAugId);
          openAugmentPreview(targetAug);
        }
      }
    },
    Boolean(resolvedTeam && resolvedTeam.length > 0 && !hasChildOverlay)
  );

  if (!resolvedTeam || resolvedTeam.length === 0) return null;

  return (
    <ModalOverlay onClick={onClose}>
      <ModalContainer onClick={(e) => e.stopPropagation()}>
        <HeaderArea>
          <HeaderTopRow>
            <Title>증강 현황</Title>
            <CloseButton onClick={onClose} title="닫기">
              ✕
            </CloseButton>
          </HeaderTopRow>
        </HeaderArea>

        {resolvedTeam.length > 0 && (
          <EntryContainer>
            {resolvedTeam.map((poke, idx) => {
              const isSelected = activePokemon === poke || (activePokemon?.sampleName || activePokemon?.id) === (poke.sampleName || poke.id);
              const pokeId = poke.uniqueKey;
              const count = getNormalAugmentCount(poke);
              const maxSlots = getMaxAugmentSlots(poke, battle);
              return (
                <EntryCard
                  key={poke.originalIndex ?? poke.sampleName ?? poke.id ?? idx}
                  $isSelected={isSelected}
                  onClick={() => {
                    setActivePokemon(poke);
                    setSelectedAugId(null);
                  }}
                  title={`${poke.name} (보유 증강 ${count}/${maxSlots})`}
                >
                  <EntryPokemonImg
                    src={`/pokemon/img/pokemon/${pokeId}.webp`}
                    alt={poke.name}
                    onError={(e) => {
                      e.currentTarget.src = "/pokemon/img/pokemon/0000.webp";
                    }}
                  />
                  <EntryPokemonName>{poke.name}</EntryPokemonName>
                  <EntryCountBadge $hasAugment={count > 0}>
                    {count}/{maxSlots}
                  </EntryCountBadge>
                  {false && isSelected && (
                    <EntryDetailOverlay>
                      <EntryDetailButton
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDetailPokemon(poke);
                        }}
                        title={`${poke.name} 상세정보 보기`}
                      >
                        상세정보
                      </EntryDetailButton>
                    </EntryDetailOverlay>
                  )}
                </EntryCard>
              );
            })}
          </EntryContainer>
        )}

        <CardContainer onClick={() => setSelectedAugId(null)}>
          {sortedAugments.length === 0 ? (
            <EmptyChoiceText>보유 중인 증강이 없습니다.</EmptyChoiceText>
          ) : (
            sortedAugments.map((aug, index) => {
              const isCardSelected = selectedAugId === aug.id;
              const augType = getAugmentType(aug);
              const isCurse = augType === AUGMENT_TYPE.CURSE;
              const isSynergy = augType === AUGMENT_TYPE.SYNERGY;
              const isBuff = augType === AUGMENT_TYPE.BUFF;
              const topRightBadge = getAugmentTopRightBadge(aug, { includeSynergyComponent: false });
              const customColor = getAugmentCustomColor(aug);
              const skillTypeColor = getSkillAugmentTypeColor(aug, activePokemon);
              const sampleKey = AUGMENT_POKEMON_PREVIEW_MAP[aug.id];
              const previewSample = sampleKey ? sampleList.getDataBySampleName(sampleKey) : null;
              const synergyData = getAugmentSynergyInfo(aug.id);
              const grantData = getAugmentGrantInfo(aug.id);
              const isNoUnfairMiss = aug.id === "noUnfairMiss";
              const hasPreview = Boolean(previewSample || synergyData || grantData || isNoUnfairMiss);
              return (
                <AugmentCard key={aug.id || index} $isSelected={isCardSelected} $isBuff={isBuff} $isBuffGrant={isBuffAugment(aug) && !isBuff} $isReplacement={isReplacementAugment(aug)} $isCurse={isCurse} $isSynergy={isSynergy} $isBattle={isBattleAugment(aug)} $isItem={isItemAugment(aug)} $isShop={isShopAugment(aug)} $customColor={customColor} $skillTypeColor={skillTypeColor} $isUltimate={isUltimateSkillAugment(aug)} $isSkill={isSkillAugment(aug)} onClick={(e) => handleCardClick(e, aug)}>
                  {topRightBadge && (
                    <TopRightSynergyBadge $variant={topRightBadge.variant} $typeColor={customColor || (isSkillAugment(aug) ? skillTypeColor : null)} $isUltimate={isUltimateSkillAugment(aug)}>
                      {topRightBadge.label}
                    </TopRightSynergyBadge>
                  )}
                  <IconCol>
                    <IconWrapper>
                      <AugmentIcon id={aug.id} size={38} pokemon={activePokemon} shiftUp={aug.shiftUp} imageOptions={aug.imageOptions} />
                    </IconWrapper>
                    {isCurse ? (
                      <CurseBadge>{isPermanentAugment(aug) ? "영구 디버프" : "디버프"}</CurseBadge>
                    ) : isBattleAugment(aug) ? (
                      <FieldBadge>필드</FieldBadge>
                    ) : isBuff ? (
                      <BuffBadge>{isPermanentAugment(aug) ? "영구버프" : "버프"}</BuffBadge>
                    ) : PERM_BUFF_GRANTING_AUGMENTS.has(aug.id) ? (
                      <BuffBadge>영구버프</BuffBadge>
                    ) : BUFF_GRANTING_AUGMENTS.has(aug.id) ? (
                      <BuffBadge>버프</BuffBadge>
                    ) : isItemAugment(aug) ? (
                      <ItemBadge>아이템</ItemBadge>
                    ) : isShopAugment(aug) ? (
                      <ShopBadge>상점</ShopBadge>
                    ) : isExclusiveAugment(aug) ? (
                      <ExclusiveBadge>전용</ExclusiveBadge>
                    ) : isSkillAugment(aug) ? (
                      <SkillBadge $typeColor={skillTypeColor} $isUltimate={isUltimateSkillAugment(aug)}>
                        기술
                      </SkillBadge>
                    ) : null}
                  </IconCol>
                  <CardContent>
                    <CardTitleRow>
                      <CardTitle>{getAugmentStatusName(aug, activePokemon, battle)}</CardTitle>
                    </CardTitleRow>
                    <CardDescription>{isSkillAugment(aug) ? renderSkillTypeAccentedText(getAugmentStatusModalText(aug, activePokemon, battle, { showCurrentStats: true })) : getAugmentStatusModalText(aug, activePokemon, battle, { showCurrentStats: true })}</CardDescription>
                  </CardContent>
                  {isCardSelected && hasPreview && (
                    <CardPreviewOverlay>
                      <PreviewInfoButton
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (aug.id === "noUnfairMiss") {
                            setNoUnfairMissPreviewOpen(true);
                          } else if (previewSample) {
                            setPreviewInfo({ augmentId: aug.id, pokemon: previewSample });
                          } else if (synergyData) {
                            setSynergyPreviewInfo({ augmentId: aug.id, synergy: synergyData });
                          } else if (grantData) {
                            setGrantPreviewInfo({ augmentId: aug.id, grant: grantData });
                          }
                        }}
                        title={isNoUnfairMiss ? "억까 방지 대상 기술 목록 보기" : previewSample ? (aug.id === "eternamax" || aug.id === "blackNight" ? "무한다이맥스 / 무한다이노 상세정보 보기" : `${previewSample.megaData?.name || previewSample.name} 상세정보 보기`) : synergyData ? `${synergyData?.title || "시너지"} 공명 상세정보 보기` : grantData ? `${grantData.modalTitle} 보기` : "상세정보 보기"}
                      >
                        상세정보
                      </PreviewInfoButton>
                    </CardPreviewOverlay>
                  )}
                </AugmentCard>
              );
            })
          )}
        </CardContainer>

        <ButtonGroup>
          <CloseActionButton type="button" $isFocused={showFocus && focusTarget === "close"} onClick={onClose}>
            닫기
          </CloseActionButton>
        </ButtonGroup>
      </ModalContainer>
      {previewInfo && <AugmentPokemonPreviewModal augmentId={previewInfo.augmentId} pokemon={previewInfo.pokemon} onClose={() => setPreviewInfo(null)} />}
      {synergyPreviewInfo && <AugmentSynergyPreviewModal synergy={synergyPreviewInfo.synergy} activeAugmentId={synergyPreviewInfo.augmentId} activePokemon={activePokemon} battle={battle} team={resolvedTeam} onClose={() => setSynergyPreviewInfo(null)} />}
      {grantPreviewInfo && <AugmentGrantPreviewModal augmentId={grantPreviewInfo.augmentId} grantInfo={grantPreviewInfo.grant} pokemon={activePokemon} battle={battle} onClose={() => setGrantPreviewInfo(null)} />}
      {noUnfairMissPreviewOpen && <AugmentNoUnfairMissPreviewModal pokemon={activePokemon} battle={battle} onClose={() => setNoUnfairMissPreviewOpen(false)} />}
      {detailPokemon && <TradeInfoModal pokemon={detailPokemon} pokemonList={resolvedTeam} battle={battle} onClose={() => setDetailPokemon(null)} />}
    </ModalOverlay>
  );
};

export default AugmentStatusModal;

const fadeIn = keyframes`
  from {
    opacity: 0;
    transform: scale(0.95);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
`;

const ModalOverlay = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.65);
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 10010;
  animation: ${fadeIn} 0.2s ease-out;
  padding: 16px;
  box-sizing: border-box;
  cursor: pointer;

  @media (max-width: 480px) {
    padding: 8px;
  }
`;

const ModalContainer = styled.div`
  height: 70vh;
  max-height: 70vh;
  background: rgba(15, 20, 28, 0.96);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 12px;
  padding: 18px 16px;
  width: 100%;
  max-width: 430px;
  display: flex;
  flex-direction: column;
  align-items: center;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.85);
  position: relative;
  overflow: hidden;
  box-sizing: border-box;
  cursor: default;

  @media (max-width: 480px) {
    padding: 14px 10px;
    width: 96%;
  }

  &::before {
    content: "";
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 3px;
    background: linear-gradient(90deg, #64ffda, #38bdf8, #64ffda);
  }
`;

const HeaderArea = styled.div`
  width: 100%;
  margin-bottom: 12px;
`;

const HeaderTopRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
`;

const Title = styled.h2`
  margin: 0;
  font-size: 1.15rem;
  font-weight: 700;
  color: #ffffff;
  letter-spacing: 0.5px;
`;

const CloseButton = styled.div`
  width: 26px;
  height: 26px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.95rem;
  color: #94a3b8;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.1);
  cursor: pointer;
  transition: all 0.2s ease;
  flex-shrink: 0;

  &:hover {
    color: #fff;
    background: rgba(239, 68, 68, 0.6);
    border-color: rgba(239, 68, 68, 0.8);
  }
`;

const EntryContainer = styled.div`
  display: flex;
  gap: 8px;
  width: 100%;
  margin-bottom: 12px;
  box-sizing: border-box;

  @media (max-width: 480px) {
    gap: 6px;
    margin-bottom: 10px;
  }
`;

const EntryCard = styled.div`
  position: relative;
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 8px 4px;
  background: ${(props) => (props.$isSelected ? "rgba(20, 48, 64, 0.95)" : "rgba(255, 255, 255, 0.05)")};
  border: ${(props) => (props.$isSelected ? "2px solid #64ffda" : "1px solid rgba(255, 255, 255, 0.12)")};
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s ease;
  box-shadow: ${(props) => (props.$isSelected ? "0 0 10px rgba(100, 255, 218, 0.35)" : "none")};
  user-select: none;
  min-width: 0;

  @media (max-width: 480px) {
    padding: 6px 2px;
  }

  &:hover {
    ${(props) =>
      !props.$isSelected &&
      `
      background: rgba(255, 255, 255, 0.09);
      border-color: rgba(100, 255, 218, 0.4);
    `}
  }
`;

const EntryDetailOverlay = styled.div`
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  z-index: 4;
  pointer-events: none;
`;

const EntryDetailButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 6px 12px;
  background: rgba(15, 23, 42, 0.72);
  border: 1.5px solid rgba(100, 255, 218, 0.85);
  border-radius: 6px;
  color: #64ffda;
  font-size: 0.78rem;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
  pointer-events: auto;
  user-select: none;
  white-space: nowrap;
  box-shadow:
    0 2px 10px rgba(0, 0, 0, 0.6),
    0 0 8px rgba(100, 255, 218, 0.25);
  transition: all 0.15s ease;
  animation: ${fadeIn} 0.15s ease-out;

  &:hover {
    background: rgba(100, 255, 218, 0.85);
    color: #0f172a;
    box-shadow: 0 2px 14px rgba(100, 255, 218, 0.55);
    transform: scale(1.04);
  }

  &:active {
    transform: scale(0.96);
  }

  @media (max-width: 480px) {
    padding: 5px 9px;
    font-size: 0.72rem;
  }
`;

const EntryPokemonImg = styled.img`
  width: 28px;
  height: 28px;
  object-fit: contain;
  flex-shrink: 0;
`;

const EntryPokemonName = styled.span`
  font-size: 0.8rem;
  font-weight: 700;
  color: #ffffff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
  text-align: center;

  @media (max-width: 480px) {
    font-size: 0.74rem;
  }
`;

const EntryCountBadge = styled.span`
  font-size: 0.65rem;
  font-weight: 700;
  color: ${(props) => (props.$hasAugment ? "#64ffda" : "#94a3b8")};
  background: ${(props) => (props.$hasAugment ? "rgba(100, 255, 218, 0.12)" : "rgba(255, 255, 255, 0.06)")};
  padding: 1px 5px;
  border-radius: 4px;
  line-height: 1.2;
`;

const CardContainer = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  box-sizing: border-box;
  padding-right: 4px;

  &::-webkit-scrollbar {
    width: 6px;
  }
  &::-webkit-scrollbar-thumb {
    background: rgba(100, 255, 218, 0.3);
    border-radius: 4px;
  }
`;

const EmptyChoiceText = styled.div`
  font-size: 0.85rem;
  color: #94a3b8;
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  width: 100%;
  padding: 32px 0;
`;

const IconCol = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 50px;
  min-width: 50px;
  margin-right: 14px;
  flex-shrink: 0;
  gap: 4px;

  @media (max-width: 480px) {
    width: 44px;
    min-width: 44px;
    margin-right: 10px;
  }
`;

const IconWrapper = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
`;

const AugmentCard = styled.div`
  position: relative;
  width: 100%;
  cursor: pointer;
  user-select: none;
  background: ${(props) => (props.$customColor ? (props.$isSelected ? `linear-gradient(${hexToRgba(props.$customColor, 0.52)}, ${hexToRgba(props.$customColor, 0.52)}), rgba(10, 14, 22, 0.98)` : hexToRgba(props.$customColor, 0.28)) : props.$isCurse ? (props.$isSelected ? "rgba(68, 22, 26, 0.96)" : "rgba(239, 68, 68, 0.12)") : props.$isSynergy ? (props.$isSelected ? "rgba(50, 42, 16, 0.98)" : "rgba(255, 215, 0, 0.12)") : props.$isBuff || props.$isBuffGrant ? (props.$isSelected ? "rgba(14, 45, 68, 0.98)" : "rgba(56, 189, 248, 0.12)") : props.$isReplacement ? (props.$isSelected ? "rgba(48, 22, 74, 0.98)" : "rgba(168, 85, 247, 0.14)") : props.$isItem ? (props.$isSelected ? "rgba(62, 50, 14, 0.98)" : "rgba(234, 179, 8, 0.14)") : props.$isShop ? (props.$isSelected ? "rgba(23, 32, 84, 0.98)" : "rgba(30, 41, 107, 0.35)") : props.$skillTypeColor ? (props.$isSelected ? `linear-gradient(${hexToRgba(props.$skillTypeColor, 0.65)}, ${hexToRgba(props.$skillTypeColor, 0.65)}), rgba(10, 14, 22, 0.98)` : hexToRgba(props.$skillTypeColor, 0.45)) : props.$isUltimate || props.$isSkill ? (props.$isSelected ? "rgba(39, 44, 52, 0.98)" : "rgba(75, 85, 99, 0.36)") : props.$isBattle ? (props.$isSelected ? "rgba(16, 56, 32, 0.98)" : "rgba(34, 197, 94, 0.14)") : props.$isSelected ? "rgba(22, 45, 64, 0.98)" : "rgba(0, 0, 0, 0.45)")};
  border: ${(props) => (props.$customColor ? (props.$isSelected ? `1.5px solid ${props.$customColor}` : `1.5px solid ${hexToRgba(props.$customColor, 0.85)}`) : props.$isCurse ? (props.$isSelected ? "1.5px solid #ef4444" : "1.5px solid rgba(239, 68, 68, 0.68)") : props.$isSynergy ? (props.$isSelected ? "1.5px solid #ffd700" : "1.5px solid rgba(255, 215, 0, 0.65)") : props.$isBuff || props.$isBuffGrant ? (props.$isSelected ? "1.5px solid #38bdf8" : "1.5px solid rgba(56, 189, 248, 0.68)") : props.$isReplacement ? (props.$isSelected ? "1.5px solid #c084fc" : "1.5px solid rgba(192, 132, 252, 0.68)") : props.$isItem ? (props.$isSelected ? "1.5px solid #facc15" : "1.5px solid rgba(250, 204, 21, 0.68)") : props.$isShop ? (props.$isSelected ? "1.5px solid #818cf8" : "1.5px solid rgba(99, 102, 241, 0.68)") : props.$skillTypeColor ? (props.$isSelected ? `1.5px solid ${props.$skillTypeColor}` : `1.5px solid ${hexToRgba(props.$skillTypeColor, 0.96)}`) : props.$isUltimate || props.$isSkill ? (props.$isSelected ? "1.5px solid #9ca3af" : "1.5px solid rgba(107, 114, 128, 0.78)") : props.$isBattle ? (props.$isSelected ? "1.5px solid #22c55e" : "1.5px solid rgba(34, 197, 94, 0.68)") : props.$isSelected ? "1.5px solid #64ffda" : "1.5px solid rgba(148, 163, 184, 0.5)")};
  border-left: 4px solid ${(props) => (props.$customColor ? props.$customColor : props.$isCurse ? "#ef4444" : props.$isSynergy ? "#ffd700" : props.$isBuff || props.$isBuffGrant ? "#38bdf8" : props.$isReplacement ? "#c084fc" : props.$isItem ? "#facc15" : props.$isShop ? "#818cf8" : props.$skillTypeColor ? props.$skillTypeColor : props.$isUltimate || props.$isSkill ? "#6b7280" : props.$isBattle ? "#22c55e" : props.$isSelected ? "#38bdf8" : "#64ffda")};
  border-radius: 8px;
  padding: 12px 14px;
  display: flex;
  flex-direction: row;
  align-items: center;
  box-sizing: border-box;
  transition: all 0.2s ease;
  box-shadow: ${(props) => (props.$isSelected ? (props.$customColor ? `0 0 16px ${hexToRgba(props.$customColor, 0.55)}, inset 0 0 10px ${hexToRgba(props.$customColor, 0.24)}` : props.$isCurse ? "0 0 14px rgba(239, 68, 68, 0.45), inset 0 0 8px rgba(239, 68, 68, 0.15)" : props.$isSynergy ? "0 0 14px rgba(255, 215, 0, 0.45), inset 0 0 8px rgba(255, 215, 0, 0.15)" : props.$isBuff || props.$isBuffGrant ? "0 0 14px rgba(56, 189, 248, 0.45), inset 0 0 8px rgba(56, 189, 248, 0.15)" : props.$isReplacement ? "0 0 14px rgba(168, 85, 247, 0.45), inset 0 0 8px rgba(168, 85, 247, 0.15)" : props.$isItem ? "0 0 14px rgba(250, 204, 21, 0.45), inset 0 0 8px rgba(250, 204, 21, 0.15)" : props.$isShop ? "0 0 14px rgba(99, 102, 241, 0.45), inset 0 0 8px rgba(99, 102, 241, 0.15)" : props.$skillTypeColor ? `0 0 18px ${hexToRgba(props.$skillTypeColor, 0.68)}, inset 0 0 12px ${hexToRgba(props.$skillTypeColor, 0.34)}` : props.$isUltimate || props.$isSkill ? "0 0 14px rgba(107, 114, 128, 0.45), inset 0 0 8px rgba(107, 114, 128, 0.18)" : props.$isBattle ? "0 0 14px rgba(34, 197, 94, 0.45), inset 0 0 8px rgba(34, 197, 94, 0.15)" : "0 0 14px rgba(100, 255, 218, 0.45), inset 0 0 8px rgba(100, 255, 218, 0.15)") : "none")};

  @media (max-width: 480px) {
    padding: 10px 10px;
  }

  &:hover {
    transform: translateY(-2px);
    border-color: ${(props) => (props.$isSelected ? (props.$customColor ? props.$customColor : props.$isCurse ? "#ef4444" : props.$isSynergy ? "#ffd700" : props.$isBuff || props.$isBuffGrant ? "#38bdf8" : props.$isReplacement ? "#c084fc" : props.$isItem ? "#facc15" : props.$isShop ? "#818cf8" : props.$skillTypeColor ? props.$skillTypeColor : props.$isUltimate || props.$isSkill ? "#9ca3af" : props.$isBattle ? "#22c55e" : "#64ffda") : props.$customColor ? hexToRgba(props.$customColor, 0.95) : props.$isCurse ? "rgba(239, 68, 68, 0.85)" : props.$isSynergy ? "rgba(255, 215, 0, 0.85)" : props.$isBuff || props.$isBuffGrant ? "rgba(56, 189, 248, 0.85)" : props.$isReplacement ? "rgba(192, 132, 252, 0.85)" : props.$isItem ? "rgba(250, 204, 21, 0.85)" : props.$isShop ? "rgba(129, 140, 248, 0.85)" : props.$skillTypeColor ? hexToRgba(props.$skillTypeColor, 0.96) : props.$isUltimate || props.$isSkill ? "rgba(156, 163, 175, 0.85)" : props.$isBattle ? "rgba(34, 197, 94, 0.85)" : "rgba(100, 255, 218, 0.78)")};
    border-left: 4px solid ${(props) => (props.$customColor ? props.$customColor : props.$isCurse ? "#ef4444" : props.$isSynergy ? "#ffd700" : props.$isBuff || props.$isBuffGrant ? "#38bdf8" : props.$isReplacement ? "#c084fc" : props.$isItem ? "#facc15" : props.$isShop ? "#818cf8" : props.$skillTypeColor ? props.$skillTypeColor : props.$isUltimate || props.$isSkill ? "#6b7280" : props.$isBattle ? "#22c55e" : "#64ffda")};
    background: ${(props) => (props.$isSelected ? (props.$customColor ? `linear-gradient(${hexToRgba(props.$customColor, 0.58)}, ${hexToRgba(props.$customColor, 0.58)}), rgba(10, 14, 22, 0.98)` : props.$isCurse ? "rgba(68, 22, 26, 0.98)" : props.$isSynergy ? "rgba(50, 42, 16, 0.98)" : props.$isBuff || props.$isBuffGrant ? "rgba(14, 45, 68, 0.98)" : props.$isReplacement ? "rgba(48, 22, 74, 0.98)" : props.$isItem ? "rgba(62, 50, 14, 0.98)" : props.$isShop ? "rgba(23, 32, 84, 0.98)" : props.$skillTypeColor ? `linear-gradient(${hexToRgba(props.$skillTypeColor, 0.7)}, ${hexToRgba(props.$skillTypeColor, 0.7)}), rgba(10, 14, 22, 0.98)` : props.$isUltimate || props.$isSkill ? "rgba(39, 44, 52, 0.98)" : props.$isBattle ? "rgba(16, 56, 32, 0.98)" : "rgba(22, 45, 64, 0.98)") : props.$customColor ? hexToRgba(props.$customColor, 0.38) : props.$isCurse ? "rgba(68, 22, 26, 0.3)" : props.$isSynergy ? "rgba(50, 42, 16, 0.3)" : props.$isBuff || props.$isBuffGrant ? "rgba(14, 45, 68, 0.3)" : props.$isReplacement ? "rgba(68, 30, 102, 0.35)" : props.$isItem ? "rgba(62, 50, 14, 0.35)" : props.$isShop ? "rgba(30, 41, 107, 0.5)" : props.$skillTypeColor ? hexToRgba(props.$skillTypeColor, 0.55) : props.$isUltimate || props.$isSkill ? "rgba(75, 85, 99, 0.5)" : props.$isBattle ? "rgba(20, 62, 36, 0.4)" : "rgba(20, 30, 44, 0.75)")};
    box-shadow: 0 4px 12px ${(props) => (props.$customColor ? hexToRgba(props.$customColor, 0.32) : props.$isCurse ? "rgba(239, 68, 68, 0.25)" : props.$isSynergy ? "rgba(255, 215, 0, 0.25)" : props.$isBuff || props.$isBuffGrant ? "rgba(56, 189, 248, 0.25)" : props.$isReplacement ? "rgba(168, 85, 247, 0.25)" : props.$isItem ? "rgba(250, 204, 21, 0.25)" : props.$isShop ? "rgba(99, 102, 241, 0.28)" : props.$skillTypeColor ? hexToRgba(props.$skillTypeColor, 0.28) : props.$isUltimate || props.$isSkill ? "rgba(107, 114, 128, 0.28)" : props.$isBattle ? "rgba(34, 197, 94, 0.25)" : "rgba(0, 0, 0, 0.4)")};

    ${IconWrapper} {
      transform: scale(1.05);
      filter: drop-shadow(0 0 6px ${(props) => (props.$customColor ? hexToRgba(props.$customColor, 0.55) : props.$isCurse ? "rgba(239, 68, 68, 0.5)" : props.$isSynergy ? "rgba(255, 215, 0, 0.5)" : props.$isBuff || props.$isBuffGrant ? "rgba(56, 189, 248, 0.5)" : props.$isReplacement ? "rgba(192, 132, 252, 0.5)" : props.$isItem ? "rgba(250, 204, 21, 0.5)" : props.$isShop ? "rgba(129, 140, 248, 0.5)" : props.$skillTypeColor ? hexToRgba(props.$skillTypeColor, 0.55) : props.$isUltimate || props.$isSkill ? "rgba(156, 163, 175, 0.5)" : props.$isBattle ? "rgba(34, 197, 94, 0.5)" : "rgba(100, 255, 218, 0.4)")});
    }
  }

  &:active {
    transform: scale(0.98);
  }
`;

const CardTitleRow = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
  padding-right: 48px;
  box-sizing: border-box;
`;

const BuffBadge = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 1px 4px;
  font-size: 0.62rem;
  font-weight: 700;
  color: #38bdf8;
  background: rgba(56, 189, 248, 0.18);
  border: 1px solid rgba(56, 189, 248, 0.5);
  border-radius: 4px;
  white-space: nowrap;
`;

const TopRightSynergyBadge = styled.span`
  position: absolute;
  top: 9px;
  right: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 1.5px 7px;
  font-size: 0.72rem;
  font-weight: 700;
  color: ${(props) => (props.$typeColor ? "#ffffff" : (TOP_RIGHT_BADGE_STYLES[props.$variant] || TOP_RIGHT_BADGE_STYLES.yellow).color)};
  background: ${(props) => (props.$typeColor ? hexToRgba(props.$typeColor, props.$isUltimate ? 0.55 : 0.45) : (TOP_RIGHT_BADGE_STYLES[props.$variant] || TOP_RIGHT_BADGE_STYLES.yellow).bg)};
  border: 1px solid ${(props) => (props.$typeColor ? props.$typeColor : (TOP_RIGHT_BADGE_STYLES[props.$variant] || TOP_RIGHT_BADGE_STYLES.yellow).border)};
  ${(props) => (props.$typeColor ? "text-shadow: 0 1px 2px rgba(0, 0, 0, 0.65);" : "")}
  border-radius: 4px;
  letter-spacing: 0.5px;
  z-index: 2;
  pointer-events: none;
`;

const CurseBadge = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 1px 4px;
  font-size: 0.62rem;
  font-weight: 700;
  color: #f87171;
  background: rgba(239, 68, 68, 0.18);
  border: 1px solid rgba(239, 68, 68, 0.5);
  border-radius: 4px;
  white-space: nowrap;
`;

const ItemBadge = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 1px 4px;
  font-size: 0.62rem;
  font-weight: 700;
  color: #facc15;
  background: rgba(234, 179, 8, 0.18);
  border: 1px solid rgba(250, 204, 21, 0.55);
  border-radius: 4px;
  white-space: nowrap;
`;

const ShopBadge = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 1px 4px;
  font-size: 0.62rem;
  font-weight: 700;
  color: #a5b4fc;
  background: rgba(49, 46, 129, 0.45);
  border: 1px solid rgba(129, 140, 248, 0.6);
  border-radius: 4px;
  white-space: nowrap;
`;

const ExclusiveBadge = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 1px 4px;
  font-size: 0.62rem;
  font-weight: 700;
  color: #cbd5e1;
  background: rgba(148, 163, 184, 0.2);
  border: 1px solid rgba(148, 163, 184, 0.55);
  border-radius: 4px;
  white-space: nowrap;
`;

const FieldBadge = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 1px 4px;
  font-size: 0.62rem;
  font-weight: 700;
  color: #34d399;
  background: rgba(16, 185, 129, 0.2);
  border: 1px solid rgba(52, 211, 153, 0.55);
  border-radius: 4px;
  white-space: nowrap;
`;

const SkillBadge = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 1px 4px;
  font-size: 0.62rem;
  font-weight: 700;
  color: ${(props) => (props.$typeColor ? "#ffffff" : "#cbd5e1")};
  background: ${(props) => (props.$typeColor ? hexToRgba(props.$typeColor, 0.55) : "rgba(75, 85, 99, 0.45)")};
  border: 1px solid ${(props) => (props.$typeColor ? props.$typeColor : "rgba(107, 114, 128, 0.72)")};
  ${(props) => (props.$typeColor ? "text-shadow: 0 1px 2px rgba(0, 0, 0, 0.65);" : "")}
  border-radius: 4px;
  white-space: nowrap;
`;

const CardContent = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  text-align: left;
  flex: 1;
  min-width: 0;
`;

const CardTitle = styled.h3`
  margin: 0 0 4px 0;
  font-size: 0.95rem;
  font-weight: 700;
  color: #ffffff;
  word-break: keep-all;
  line-height: 1.3;

  @media (max-width: 480px) {
    font-size: 0.86rem;
    letter-spacing: -0.3px;
    margin-bottom: 2px;
  }
`;

const CostBadge = styled.span`
  width: 48px;
  min-width: 48px;
  box-sizing: border-box;
  padding: 0 4px;
  height: 18px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: ${(props) => (props.$isLong ? "0.61rem" : "0.68rem")};
  letter-spacing: ${(props) => (props.$isLong ? "-0.4px" : "normal")};
  font-weight: 600;
  border-radius: 4px;
  background: rgba(100, 255, 218, 0.08);
  color: #64ffda;
  border: 1px solid rgba(100, 255, 218, 0.25);
  white-space: nowrap;
  text-align: center;
  box-sizing: border-box;

  @media (max-width: 480px) {
    width: 44px;
    min-width: 44px;
    max-width: 44px;
    height: 16px;
    font-size: ${(props) => (props.$isLong ? "0.58rem" : "0.64rem")};
  }
`;

const CardDescription = styled.p`
  margin: 0;
  font-size: 0.8rem;
  color: #cbd5e1;
  line-height: 1.4;
  word-break: keep-all;
  white-space: pre-wrap;

  @media (max-width: 480px) {
    font-size: 0.76rem;
    line-height: 1.35;
  }
`;

const ButtonGroup = styled.div`
  display: flex;
  width: 100%;
  margin-top: 14px;
  box-sizing: border-box;
`;

const CloseActionButton = styled.button`
  width: 100%;
  padding: 10px 0;
  border-radius: 8px;
  font-size: 0.95rem;
  font-weight: 700;
  font-family: inherit;
  transition: all 0.2s ease;
  user-select: none;
  background: linear-gradient(135deg, #0d9488, #0284c7);
  border: 1px solid #64ffda;
  color: #ffffff;
  cursor: pointer;
  outline: ${({ $isFocused }) => ($isFocused ? "2px solid #fde047" : "none")};
  outline-offset: 2px;
  box-shadow: ${({ $isFocused }) => ($isFocused ? "0 0 14px rgba(253, 224, 71, 0.55)" : "0 0 12px rgba(100, 255, 218, 0.35)")};

  &:hover {
    background: linear-gradient(135deg, #14b8a6, #0284c7);
    box-shadow: 0 0 16px rgba(100, 255, 218, 0.55);
    transform: translateY(-1px);
  }

  &:active {
    transform: translateY(1px);
  }
`;

const CardPreviewOverlay = styled.div`
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 5;
  pointer-events: none;
`;

const PreviewInfoButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 52px;
  min-width: 96px;
  padding: 14px 26px;
  background: rgba(15, 23, 42, 0.96);
  border: 1.5px solid #64ffda;
  border-radius: 8px;
  color: #64ffda;
  font-size: 0.95rem;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
  pointer-events: auto;
  transition: all 0.2s ease;
  user-select: none;
  white-space: nowrap;
  box-shadow:
    0 4px 18px rgba(0, 0, 0, 0.85),
    0 0 14px rgba(100, 255, 218, 0.4);
  animation: ${fadeIn} 0.15s ease-out;

  &:hover {
    background: #64ffda;
    color: #0f172a;
    box-shadow:
      0 4px 22px rgba(0, 0, 0, 0.9),
      0 0 18px rgba(100, 255, 218, 0.7);
    transform: scale(1.04);
  }

  &:active {
    transform: scale(0.97);
  }

  @media (max-width: 480px) {
    min-height: 44px;
    min-width: 84px;
    font-size: 0.86rem;
    padding: 10px 18px;
  }
`;
