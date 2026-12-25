import React from "react";
import styled, { keyframes } from "styled-components";
import { AugmentIcon, getAugmentCustomColor, getSkillAugmentTypeColor, hexToRgba, renderSkillTypeAccentedText } from "./AugmentIcon";
import { PERM_BUFF_GRANTING_AUGMENTS, BUFF_GRANTING_AUGMENTS } from "./augmentPreviewConstants";
import { getAugmentDesc } from "../../../entity/Augment/AugmentData";
import { AUGMENT_LIST, AUGMENT_TYPE, getAugmentType, isPermanentAugment, isBattleAugment, isBuffAugment, isReplacementAugment, isItemAugment, isShopAugment, isExclusiveAugment, isSkillAugment, isUltimateSkillAugment, isStatusSkillAugment, MUTUALLY_EXCLUSIVE_MAP, getBlockedAugmentIdsForPokemon, hasPokemonAnyGimmick, isGimmickAugmentBlocked } from "../../../entity/Augment/AugmentData";
import { getAugmentWeight } from "../../../entity/Augment/util/augmentRoll";
import { KEYBOARD_PRIORITY, useKeyboardFocus, useKeyboardLayer } from "../../../util/useKeyboardLayer";

export const getSynergyAugmentUnobtainableReason = (aug, pokemon, battle = null, team = null) => {
  if (!pokemon || !aug) return null;

  // 1. 이미 보유 중인 경우
  if (pokemon.hasAugment?.(aug.id)) return null;

  const fullAug = AUGMENT_LIST.find((a) => a.id === aug.id) || aug;

  // 2. 기믹(메가진화·Z기술·다이맥스·테라스탈) 중복 제한
  if (isGimmickAugmentBlocked(pokemon, fullAug.id, battle, team)) {
    if (hasPokemonAnyGimmick(pokemon)) {
      return "이미 다른 배틀 기믹을 보유 중입니다.";
    }
    return "다른 팀원이 이미 해당 기믹을 보유 중입니다.";
  }

  // 3. 본인/팀원 보유 중복 및 타 팀원 시너지 차단 (교차 시너지 예외 포함)
  const blockedIds = getBlockedAugmentIdsForPokemon(pokemon, team || battle);
  if (blockedIds.has(fullAug.id)) {
    return "다른 팀원이 이미 보유 중이거나 같은 시너지 증강을 보유 중입니다.";
  }

  // 3. 상호 배타적 증강을 이미 보유한 경우
  if (Array.isArray(pokemon.augments)) {
    const exclusiveId = pokemon.augments.map((owned) => (typeof owned === "string" ? owned : owned?.id)).find((ownedId) => Boolean(MUTUALLY_EXCLUSIVE_MAP?.[fullAug.id]?.has?.(ownedId)));
    if (exclusiveId) {
      const exclusiveAug = AUGMENT_LIST.find((a) => a.id === exclusiveId);
      return `${exclusiveAug?.name || exclusiveId} 증강과 함께 보유할 수 없습니다.`;
    }
  }

  // 4. 돌격조끼 착용 중 변화기 기술 증강 차단
  if (pokemon?.item === "돌격조끼" && isStatusSkillAugment(fullAug)) {
    return "돌격조끼를 지니지 않을 때 등장";
  }

  // 5. 증강 고유의 자격 조건(isEligible) 미충족 시
  if (typeof fullAug.isEligible === "function") {
    try {
      if (!fullAug.isEligible(pokemon, battle, team)) {
        return fullAug.unlockCondition || "현재 포켓몬은 이 증강의 등장 조건을 충족하지 못했습니다.";
      }
    } catch (e) {
      return fullAug.unlockCondition || "현재 포켓몬은 이 증강의 등장 조건을 충족하지 못했습니다.";
    }
  }

  // 5. 랜덤 등장 불가 또는 조건부 가중치 0인 경우
  if (fullAug.isRandom === false) {
    return fullAug.unlockCondition || "랜덤 증강 선택지에서는 등장하지 않습니다.";
  }
  if (getAugmentWeight(fullAug, pokemon, battle, { ignoreNoFirst: true }) <= 0) {
    return fullAug.unlockCondition || "등장 가중치 조건을 충족해야 등장합니다.";
  }

  return null;
};

const checkSynergyAugmentUnobtainable = (aug, pokemon, battle = null, team = null) => {
  return Boolean(getSynergyAugmentUnobtainableReason(aug, pokemon, battle, team));
};

const fadeIn = keyframes`
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
`;

const slideUp = keyframes`
  from {
    opacity: 0;
    transform: translateY(14px) scale(0.98);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
`;

const AugmentSynergyPreviewModal = ({ synergy, activeAugmentId = null, activePokemon = null, battle = null, team = null, onClose }) => {
  const showFocus = useKeyboardFocus();
  const [activeTabIdx, setActiveTabIdx] = React.useState(0);
  const [focusArea, setFocusArea] = React.useState("close"); // "tab" | "close"
  const tabCount = Array.isArray(synergy?.synergies) && synergy.synergies.length > 0 ? synergy.synergies.length : 1;

  useKeyboardLayer(
    KEYBOARD_PRIORITY.SUB_PREVIEW_MODAL,
    (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose?.();
        return;
      }
      if (tabCount > 1 && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        e.preventDefault();
        if (e.key === "ArrowRight") {
          if (focusArea === "close") {
            setFocusArea("tab");
            setActiveTabIdx(0);
          } else if (activeTabIdx + 1 < tabCount) {
            setActiveTabIdx(activeTabIdx + 1);
          } else {
            setFocusArea("close");
          }
        } else {
          if (focusArea === "close") {
            setFocusArea("tab");
            setActiveTabIdx(tabCount - 1);
          } else if (activeTabIdx > 0) {
            setActiveTabIdx(activeTabIdx - 1);
          } else {
            setFocusArea("close");
          }
        }
        return;
      }
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (focusArea === "tab" && tabCount > 1) {
          setFocusArea("close");
        } else {
          onClose?.();
        }
      }
    },
    Boolean(synergy)
  );

  React.useEffect(() => {
    setActiveTabIdx(0);
    setFocusArea("close");
  }, [activeAugmentId, synergy]);

  if (!synergy) return null;

  const synergyList = Array.isArray(synergy.synergies) && synergy.synergies.length > 0 ? synergy.synergies : [synergy];
  const currentSynergy = synergyList[activeTabIdx] || synergyList[0];
  const { kind = "synergy", buffAugment, requiredAugments = [], threshold = requiredAugments.length, title } = currentSynergy;
  const isLinkage = kind === "linkage";

  const activeAugmentObj = activeAugmentId ? AUGMENT_LIST.find((a) => a.id === activeAugmentId) : null;
  const headerTitle = activeAugmentObj?.name || title;

  // Count how many required augments activePokemon currently owns
  const ownedCount = requiredAugments.filter((a) => Boolean(activePokemon?.hasAugment?.(a.id))).length;
  const isSynergyActive = Boolean(buffAugment && (activePokemon?.hasAugment?.(buffAugment?.id) || ownedCount >= threshold));

  // 선택 중 -> 보유 중 -> 미보유 -> 획득 불가 순으로 정렬
  const sortedRequiredAugments = [...requiredAugments].sort((a, b) => {
    const getPriority = (aug) => {
      const isOwned = Boolean(activePokemon?.hasAugment?.(aug.id));
      const isViewing = aug.id === activeAugmentId;
      const isUnobtainable = !isOwned && !isViewing && checkSynergyAugmentUnobtainable(aug, activePokemon, battle, team);
      if (isViewing) return 0;
      if (isOwned) return 1;
      if (!isUnobtainable) return 2;
      return 3;
    };
    return getPriority(a) - getPriority(b);
  });

  const subtitleText = isLinkage ? "해당 증강 보유 시 높은 확률로 연계 증강이 등장합니다." : `해당 증강 보유 시 다른 시너지 증강의 등장확률이 증가하며, ${threshold}개 이상 보유 시 시너지 버프가 활성화됩니다.`;

  return (
    <ModalOverlay
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <ModalContainer onClick={(e) => e.stopPropagation()}>
        <HeaderArea>
          <HeaderTopRow>
            <TitleRow>
              <TitleCol>
                <SynergyTitle>{isLinkage ? "연계 상세정보" : "시너지 상세정보"}</SynergyTitle>
                <HeaderNotice>{subtitleText}</HeaderNotice>
              </TitleCol>
            </TitleRow>
          </HeaderTopRow>
        </HeaderArea>

        <RequiredGrid>
          {sortedRequiredAugments.map((aug) => {
            const isOwned = Boolean(activePokemon?.hasAugment?.(aug.id));
            const isViewing = aug.id === activeAugmentId;
            const unobtainableReason = !isOwned && !isViewing ? getSynergyAugmentUnobtainableReason(aug, activePokemon, battle, team) : null;
            const isUnobtainable = Boolean(unobtainableReason);
            const statusLabel = isOwned ? "보유 중" : isViewing ? "선택 중" : isUnobtainable ? "획득 불가" : "미보유";
            const augType = getAugmentType(aug);
            const isCurse = augType === AUGMENT_TYPE.CURSE;
            const isSynergy = augType === AUGMENT_TYPE.SYNERGY;
            const isBuff = augType === AUGMENT_TYPE.BUFF;
            const isInstant = augType === AUGMENT_TYPE.NORMAL && aug?.cost === "-";
            const customColor = getAugmentCustomColor(aug);
            const skillTypeColor = getSkillAugmentTypeColor(aug, activePokemon);

            return (
              <AugmentRowCard key={aug.id} $isSelected={isViewing} $isOwned={isOwned} $isViewing={isViewing} $isUnobtainable={isUnobtainable} $isBuff={isBuff} $isBuffGrant={isBuffAugment(aug) && !isBuff} $isReplacement={isReplacementAugment(aug)} $isCurse={isCurse} $isSynergy={isSynergy} $isBattle={isBattleAugment(aug)} $isItem={isItemAugment(aug)} $isShop={isShopAugment(aug)} $customColor={customColor} title={unobtainableReason || undefined}>
                <StatusBadge $isOwned={isOwned} $isViewing={isViewing} $isUnobtainable={isUnobtainable}>
                  {statusLabel}
                </StatusBadge>
                <IconCol>
                  <AugmentIcon id={aug.id} size={36} pokemon={activePokemon} shiftUp={aug.shiftUp} imageOptions={aug.imageOptions} />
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
                  ) : isInstant ? (
                    <InstantBadge>즉발</InstantBadge>
                  ) : null}
                </IconCol>
                <AugmentMeta>
                  <AugNameRow>
                    <AugName>{aug.name}</AugName>
                  </AugNameRow>
                  <AugDesc>{isSkillAugment(aug) ? renderSkillTypeAccentedText(getAugmentDesc(aug)) : aug?.fixedTeraType ? renderSkillTypeAccentedText(getAugmentDesc(aug), { firstOnly: true }) : getAugmentDesc(aug)}</AugDesc>
                  {isUnobtainable && unobtainableReason && <UnobtainableHint>{unobtainableReason}</UnobtainableHint>}
                </AugmentMeta>
              </AugmentRowCard>
            );
          })}
        </RequiredGrid>

        <FixedFooterArea>
          {buffAugment && (
            <>
              <ConnectorRow>
                <ConnectorLine />
                <ConnectorBadge>✨ 증강 {threshold}개 이상 보유시 활성화 ✨</ConnectorBadge>
                <ConnectorLine />
              </ConnectorRow>

              <BuffRewardCard $active={isSynergyActive}>
                <BuffPill>시너지</BuffPill>
                <BuffHeader>
                  <IconCol>
                    <AugmentIcon id={buffAugment.id} size={36} pokemon={activePokemon} shiftUp={buffAugment.shiftUp} imageOptions={buffAugment.imageOptions} />
                  </IconCol>
                  <BuffMeta>
                    <BuffNameRow>
                      <BuffName>{buffAugment.name}</BuffName>
                    </BuffNameRow>
                    <BuffDesc>{getAugmentDesc(buffAugment)}</BuffDesc>
                  </BuffMeta>
                </BuffHeader>
              </BuffRewardCard>
            </>
          )}

          <FooterRow>
            {synergyList.length > 1 ? (
              <SynergyTabRow>
                {synergyList.map((item, idx) => (
                  <SynergyTabButton key={item.buffId || idx} type="button" style={{ outline: showFocus && focusArea === "tab" && idx === activeTabIdx ? "2px solid #fde047" : "none", outlineOffset: "2px" }} $active={idx === activeTabIdx} $isLong={String(item.title || "").length >= 7} onClick={() => setActiveTabIdx(idx)}>
                    {item.title}
                  </SynergyTabButton>
                ))}
              </SynergyTabRow>
            ) : (
              <div />
            )}
            <ConfirmCloseButton type="button" style={{ outline: showFocus && focusArea === "close" ? "2px solid #fde047" : "none", outlineOffset: "2px" }} onClick={onClose}>
              닫기
            </ConfirmCloseButton>
          </FooterRow>
        </FixedFooterArea>
      </ModalContainer>
    </ModalOverlay>
  );
};

export default AugmentSynergyPreviewModal;

const ModalOverlay = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background-color: rgba(0, 0, 0, 0.76);
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 10020;
  animation: ${fadeIn} 0.16s ease-out;
  padding: 14px;
  box-sizing: border-box;
  cursor: pointer;

  @media (max-width: 480px) {
    padding: 8px;
  }
`;

const ModalContainer = styled.div`
  background: rgba(15, 23, 42, 0.98);
  border: 1.5px solid rgba(100, 255, 218, 0.35);
  border-radius: 14px;
  padding: 22px 20px 16px;
  width: 100%;
  max-width: 480px;
  max-height: 80vh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  box-shadow:
    0 16px 36px rgba(0, 0, 0, 0.9),
    0 0 24px rgba(100, 255, 218, 0.2);
  position: relative;
  box-sizing: border-box;
  cursor: default;
  color: #e2e8f0;
  animation: ${slideUp} 0.2s cubic-bezier(0.16, 1, 0.3, 1);

  &::before {
    content: "";
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 3px;
    background: linear-gradient(90deg, #64ffda, #a855f7, #ffd700);
    border-radius: 14px 14px 0 0;
  }

  @media (max-width: 480px) {
    padding: 17px 12px 14px;
    max-height: 80vh;
  }
`;

const HeaderArea = styled.div`
  width: 100%;
  margin-bottom: 8px;
  flex-shrink: 0;
`;

const HeaderTopRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
  margin-bottom: 0;
`;

const TitleRow = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
`;

const SynergyEmoji = styled.span`
  font-size: 1.7rem;
  line-height: 1;
  filter: drop-shadow(0 0 6px rgba(255, 255, 255, 0.4));
`;

const TitleCol = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
`;

const SynergyTitle = styled.h2`
  margin: 0;
  font-size: 1.15rem;
  font-weight: 800;
  color: #ffffff;
  letter-spacing: -0.3px;

  @media (max-width: 480px) {
    font-size: 1.05rem;
  }
`;

const CloseButton = styled.button`
  background: transparent;
  border: none;
  color: #94a3b8;
  font-size: 1.2rem;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 6px;
  transition: all 0.2s ease;

  &:hover {
    color: #ffffff;
    background: rgba(255, 255, 255, 0.1);
  }
`;

const SynergyTabRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
`;

const SynergyTabButton = styled.button`
  padding: 5px 5px;
  border-radius: 8px;
  font-size: ${(props) => (props.$isLong ? "0.7rem" : "0.82rem")};
  font-weight: 700;
  cursor: pointer;
  transition: all 0.18s ease;
  background: ${(props) => (props.$active ? "rgba(100, 255, 218, 0.16)" : "rgba(30, 41, 59, 0.65)")};
  color: ${(props) => (props.$active ? "#64ffda" : "#94a3b8")};
  border: ${(props) => (props.$active ? "1.5px solid #64ffda" : "1px solid rgba(255, 255, 255, 0.12)")};
  box-shadow: ${(props) => (props.$active ? "0 0 10px rgba(100, 255, 218, 0.22)" : "none")};

  &:hover {
    color: ${(props) => (props.$active ? "#64ffda" : "#e2e8f0")};
    border-color: ${(props) => (props.$active ? "#64ffda" : "rgba(255, 255, 255, 0.28)")};
  }
`;

const HeaderNotice = styled.p`
  margin: 4px 0 0 0;
  font-size: 0.8rem;
  color: #94a3b8;
  line-height: 1.45;

  strong {
    color: #ffd700;
  }
`;

const RequiredGrid = styled.div`
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin-bottom: 6px;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding-right: 4px;
`;

const FixedFooterArea = styled.div`
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  padding-top: 2px;
`;

const AugmentRowCard = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 8px;
  background: ${(props) => (props.$isUnobtainable ? "rgba(15, 23, 42, 0.35)" : props.$customColor ? (props.$isSelected ? `linear-gradient(${hexToRgba(props.$customColor, 0.52)}, ${hexToRgba(props.$customColor, 0.52)}), rgba(10, 14, 22, 0.98)` : hexToRgba(props.$customColor, 0.28)) : props.$isCurse ? (props.$isSelected ? "rgba(68, 22, 26, 0.96)" : "rgba(239, 68, 68, 0.12)") : props.$isSynergy ? (props.$isSelected ? "rgba(50, 42, 16, 0.98)" : "rgba(255, 215, 0, 0.12)") : props.$isBuff || props.$isBuffGrant ? (props.$isSelected ? "rgba(14, 45, 68, 0.98)" : "rgba(56, 189, 248, 0.12)") : props.$isReplacement ? (props.$isSelected ? "rgba(48, 22, 74, 0.98)" : "rgba(168, 85, 247, 0.14)") : props.$isItem ? (props.$isSelected ? "rgba(62, 50, 14, 0.98)" : "rgba(234, 179, 8, 0.14)") : props.$isShop ? (props.$isSelected ? "rgba(23, 32, 84, 0.98)" : "rgba(30, 41, 107, 0.35)") : props.$isBattle ? (props.$isSelected ? "rgba(16, 56, 32, 0.98)" : "rgba(34, 197, 94, 0.14)") : props.$isSelected ? "rgba(22, 45, 64, 0.98)" : "rgba(0, 0, 0, 0.45)")};
  border: ${(props) => (props.$isUnobtainable ? "1px solid rgba(255, 255, 255, 0.14)" : props.$customColor ? (props.$isSelected ? `1.5px solid ${props.$customColor}` : `1.5px solid ${hexToRgba(props.$customColor, 0.85)}`) : props.$isCurse ? (props.$isSelected ? "1.5px solid #ef4444" : "1.5px solid rgba(239, 68, 68, 0.68)") : props.$isSynergy ? (props.$isSelected ? "1.5px solid #ffd700" : "1.5px solid rgba(255, 215, 0, 0.65)") : props.$isBuff || props.$isBuffGrant ? (props.$isSelected ? "1.5px solid #38bdf8" : "1.5px solid rgba(56, 189, 248, 0.68)") : props.$isReplacement ? (props.$isSelected ? "1.5px solid #c084fc" : "1.5px solid rgba(192, 132, 252, 0.68)") : props.$isItem ? (props.$isSelected ? "1.5px solid #facc15" : "1.5px solid rgba(250, 204, 21, 0.68)") : props.$isShop ? (props.$isSelected ? "1.5px solid #818cf8" : "1.5px solid rgba(99, 102, 241, 0.68)") : props.$isBattle ? (props.$isSelected ? "1.5px solid #22c55e" : "1.5px solid rgba(34, 197, 94, 0.68)") : props.$isSelected ? "1.5px solid #64ffda" : "1.5px solid rgba(148, 163, 184, 0.5)")};
  box-shadow: ${(props) => (props.$isSelected ? (props.$customColor ? `0 0 16px ${hexToRgba(props.$customColor, 0.55)}, inset 0 0 10px ${hexToRgba(props.$customColor, 0.24)}` : props.$isCurse ? "0 0 14px rgba(239, 68, 68, 0.45), inset 0 0 8px rgba(239, 68, 68, 0.15)" : props.$isSynergy ? "0 0 14px rgba(255, 215, 0, 0.45), inset 0 0 8px rgba(255, 215, 0, 0.15)" : props.$isBuff || props.$isBuffGrant ? "0 0 14px rgba(56, 189, 248, 0.45), inset 0 0 8px rgba(56, 189, 248, 0.15)" : props.$isReplacement ? "0 0 14px rgba(168, 85, 247, 0.45), inset 0 0 8px rgba(168, 85, 247, 0.15)" : props.$isItem ? "0 0 14px rgba(250, 204, 21, 0.45), inset 0 0 8px rgba(250, 204, 21, 0.15)" : props.$isShop ? "0 0 14px rgba(99, 102, 241, 0.45), inset 0 0 8px rgba(99, 102, 241, 0.15)" : props.$isBattle ? "0 0 14px rgba(34, 197, 94, 0.45), inset 0 0 8px rgba(34, 197, 94, 0.15)" : "0 0 14px rgba(100, 255, 218, 0.45), inset 0 0 8px rgba(100, 255, 218, 0.15)") : "none")};
  opacity: ${(props) => (props.$isUnobtainable ? 0.45 : 1)};
  filter: ${(props) => (props.$isUnobtainable ? "grayscale(0.65)" : "none")};
  transition: all 0.2s ease;
`;

const IconCol = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  width: 44px;
  min-width: 44px;
  flex-shrink: 0;
`;

const BuffBadge = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 1px 4px;
  font-size: 0.6rem;
  font-weight: 700;
  color: #38bdf8;
  background: rgba(56, 189, 248, 0.18);
  border: 1px solid rgba(56, 189, 248, 0.5);
  border-radius: 4px;
  white-space: nowrap;
`;

const CurseBadge = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 1px 4px;
  font-size: 0.6rem;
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
  font-size: 0.6rem;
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
  font-size: 0.6rem;
  font-weight: 700;
  color: #a5b4fc;
  background: rgba(49, 46, 129, 0.45);
  border: 1px solid rgba(129, 140, 248, 0.6);
  border-radius: 4px;
  white-space: nowrap;
`;

const FieldBadge = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 1px 4px;
  font-size: 0.6rem;
  font-weight: 700;
  color: #34d399;
  background: rgba(16, 185, 129, 0.2);
  border: 1px solid rgba(52, 211, 153, 0.55);
  border-radius: 4px;
  white-space: nowrap;
`;

const ExclusiveBadge = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 1px 4px;
  font-size: 0.6rem;
  font-weight: 700;
  color: #cbd5e1;
  background: rgba(148, 163, 184, 0.2);
  border: 1px solid rgba(148, 163, 184, 0.55);
  border-radius: 4px;
  white-space: nowrap;
`;

const InstantBadge = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 1px 4px;
  font-size: 0.6rem;
  font-weight: 700;
  color: #cbd5e1;
  background: rgba(148, 163, 184, 0.2);
  border: 1px solid rgba(148, 163, 184, 0.55);
  border-radius: 4px;
  white-space: nowrap;
`;

const SkillBadge = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 1px 4px;
  font-size: 0.6rem;
  font-weight: 700;
  color: ${(props) => (props.$typeColor ? "#ffffff" : "#cbd5e1")};
  background: ${(props) => (props.$typeColor ? hexToRgba(props.$typeColor, 0.55) : "rgba(148, 163, 184, 0.2)")};
  border: 1px solid ${(props) => (props.$typeColor ? props.$typeColor : "rgba(148, 163, 184, 0.55)")};
  ${(props) => (props.$typeColor ? "text-shadow: 0 1px 2px rgba(0, 0, 0, 0.65);" : "")}
  border-radius: 4px;
  white-space: nowrap;
`;

const CostTag = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  box-sizing: border-box;
  text-align: center;
  font-size: 0.65rem;
  font-weight: 600;
  color: #64ffda;
  background: rgba(100, 255, 218, 0.1);
  padding: 1px 0;
  border-radius: 3px;
  white-space: nowrap;
`;

const AugmentMeta = styled.div`
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  text-align: left;
`;

const AugNameRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 2px;
  padding-right: 52px;
`;

const AugName = styled.span`
  font-size: 0.86rem;
  font-weight: 700;
  color: #ffffff;
  word-break: keep-all;
`;

const StatusBadge = styled.span`
  position: absolute;
  top: 0;
  right: 0;
  padding: 2px 7px;
  font-size: 0.64rem;
  font-weight: 700;
  border-radius: 0 7px 0 6px;
  white-space: nowrap;
  z-index: 2;
  pointer-events: none;
  ${(props) =>
    props.$isOwned
      ? `
      background: rgba(100, 255, 218, 0.18);
      color: #64ffda;
      border-bottom: 1px solid rgba(100, 255, 218, 0.45);
      border-left: 1px solid rgba(100, 255, 218, 0.45);
    `
      : props.$isViewing
        ? `
      background: rgba(255, 215, 0, 0.18);
      color: #ffd700;
      border-bottom: 1px solid rgba(255, 215, 0, 0.45);
      border-left: 1px solid rgba(255, 215, 0, 0.45);
    `
        : props.$isUnobtainable
          ? `
      background: rgba(244, 63, 94, 0.18);
      color: #fda4af;
      border-bottom: 1px solid rgba(244, 63, 94, 0.45);
      border-left: 1px solid rgba(244, 63, 94, 0.45);
    `
          : `
      background: rgba(148, 163, 184, 0.16);
      color: #cbd5e1;
      border-bottom: 1px solid rgba(148, 163, 184, 0.35);
      border-left: 1px solid rgba(148, 163, 184, 0.35);
    `}
`;

const AugDesc = styled.p`
  margin: 0;
  font-size: 0.74rem;
  color: #94a3b8;
  line-height: 1.35;
  white-space: pre-wrap;
  word-break: keep-all;
`;

const UnobtainableHint = styled.p`
  margin: 4px 0 0;
  font-size: 0.72rem;
  font-weight: 600;
  color: #fca5a5;
  line-height: 1.35;
  word-break: keep-all;
`;

const ConnectorRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 6px 0 10px;
`;

const ConnectorLine = styled.div`
  flex: 1;
  height: 1px;
  background: linear-gradient(90deg, rgba(255, 215, 0, 0.1), rgba(255, 215, 0, 0.5), rgba(255, 215, 0, 0.1));
`;

const ConnectorBadge = styled.span`
  font-size: 0.72rem;
  font-weight: 700;
  color: #ffd700;
  letter-spacing: 0.3px;
  white-space: nowrap;
`;

const BuffRewardCard = styled.div`
  position: relative;
  padding: 12px;
  border-radius: 10px;
  background: ${(props) => (props.$active ? "linear-gradient(135deg, rgba(50, 42, 16, 0.95) 0%, rgba(22, 45, 64, 0.95) 100%)" : "linear-gradient(135deg, rgba(30, 24, 48, 0.8) 0%, rgba(15, 23, 42, 0.9) 100%)")};
  border: ${(props) => (props.$active ? "1.5px solid #ffd700" : "1.5px solid rgba(192, 132, 252, 0.45)")};
  box-shadow: ${(props) => (props.$active ? "0 0 16px rgba(255, 215, 0, 0.3), inset 0 0 8px rgba(255, 215, 0, 0.15)" : "0 4px 12px rgba(0, 0, 0, 0.4)")};
  margin-bottom: 14px;
  text-align: left;
`;

const BuffHeader = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 12px;
`;

const BuffMeta = styled.div`
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
`;

const BuffNameRow = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 4px;
  padding-right: 50px;
  box-sizing: border-box;
`;

const BuffName = styled.h3`
  margin: 0;
  font-size: 0.98rem;
  font-weight: 800;
  color: #fef08a;
  word-break: keep-all;
`;

const BuffPill = styled.span`
  position: absolute;
  top: 10px;
  right: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 1.5px 7px;
  font-size: 0.72rem;
  font-weight: 700;
  color: #ffd700;
  background: rgba(255, 215, 0, 0.18);
  border: 1px solid rgba(255, 215, 0, 0.5);
  border-radius: 4px;
  letter-spacing: 0.5px;
  z-index: 2;
  pointer-events: none;
`;

const BuffDesc = styled.p`
  margin: 0;
  font-size: 0.78rem;
  color: #cbd5e1;
  line-height: 1.4;
  white-space: pre-wrap;
  word-break: keep-all;
`;

const FooterRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  width: 100%;
`;

const ConfirmCloseButton = styled.button`
  padding: 8px 24px;
  background: rgba(100, 255, 218, 0.14);
  border: 1.5px solid #64ffda;
  border-radius: 8px;
  color: #64ffda;
  font-size: 0.88rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s ease;

  &:hover {
    background: #64ffda;
    color: #0f172a;
    box-shadow: 0 0 12px rgba(100, 255, 218, 0.5);
  }
`;
