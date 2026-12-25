import React, { useState } from "react";
import styled, { keyframes } from "styled-components";
import { AugmentIcon } from "./AugmentIcon";
import { getAugmentStatusModalText, AUGMENT_TYPE, getAugmentType, isPermanentAugment, extractSynergyStacks, hasAnySynergyStack } from "../../../entity/Augment/AugmentData";
import { testmode } from "../../../config/testMode";
import { KEYBOARD_PRIORITY, useKeyboardFocus, useKeyboardLayer } from "../../../util/useKeyboardLayer";

// 다음 라운드로 넘길 증강 선택 모달

const AugmentCarryoverModal = ({ battle, onConfirm }) => {
  const showFocus = useKeyboardFocus();
  const [showEmptyConfirm, setShowEmptyConfirm] = useState(false);

  // 팀 포켓몬 목록 (배틀 중 교체/기절로 슬롯이 바뀌어도 원래 엔트리 순서인 originalIndex 기준으로 매핑)
  const teamMembers = [battle?.player, battle?.playerBench1, battle?.playerBench2]
    .filter(Boolean)
    .map((poke, fallbackIdx) => ({
      poke,
      index: poke.originalIndex ?? fallbackIdx,
    }))
    .sort((a, b) => a.index - b.index);

  // 모든 보유 증강 플랫 리스트 [{ pokeIndex, pokemonName, augment, uniqueKey }]
  const allOwnedAugments = [];
  teamMembers.forEach(({ poke, index }) => {
    (poke.augments || []).forEach((aug, augIdx) => {
      if (getAugmentType(aug) !== AUGMENT_TYPE.NORMAL) return;
      allOwnedAugments.push({
        pokeIndex: index,
        pokemon: poke,
        pokemonName: poke.name,
        augment: aug,
        uniqueKey: `${index}-${aug.id}-${augIdx}`,
      });
    });
  });

  const [selectedKeys, setSelectedKeys] = useState(() => new Set(allOwnedAugments.map((item) => item.uniqueKey)));
  const [focusArea, setFocusArea] = useState(() => (allOwnedAugments.length > 0 ? { zone: "list", idx: 0 } : { zone: "confirm", idx: 0 })); // zone: "selectAll" | "list" | "confirm"
  const [emptyConfirmBtn, setEmptyConfirmBtn] = useState("cancel"); // "cancel" | "proceed"

  const toggleSelect = (item) => {
    const next = new Set(selectedKeys);
    if (next.has(item.uniqueKey)) {
      next.delete(item.uniqueKey);
    } else {
      next.add(item.uniqueKey);
    }
    setSelectedKeys(next);
  };

  const isAllSelected = allOwnedAugments.length > 0 && allOwnedAugments.every((item) => selectedKeys.has(item.uniqueKey));

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedKeys(new Set());
    } else {
      const allKeys = new Set(allOwnedAugments.map((item) => item.uniqueKey));
      setSelectedKeys(allKeys);
    }
  };

  const proceedCarryover = () => {
    // 포켓몬별로 선택된 증강 맵핑 { 0: [aug...], 1: [...], 2: [...] }
    const carriedMap = { 0: [], 1: [], 2: [] };
    // 영구 버프/저주/시너지 및 스택은 무조건 같이 넘어감
    teamMembers.forEach(({ poke, index }) => {
      (poke.augments || []).forEach((aug) => {
        const augType = getAugmentType(aug);
        const isPerm = isPermanentAugment(aug);
        const isPermBuf = augType === AUGMENT_TYPE.BUFF && isPerm;
        const isPermCurse = augType === AUGMENT_TYPE.CURSE && isPerm;
        const isSyn = augType === AUGMENT_TYPE.SYNERGY;
        if (aug.noCarryover) return;
        if (isPermBuf || isPermCurse || isSyn) {
          const isArcaneSword = aug.id === "arcaneShadeSword" || aug.id === "arcaneShadeStaff";
          carriedMap[index].push({
            id: aug.id,
            name: aug.name,
            cost: aug.cost,
            buf: isPermBuf,
            permanent: isPermBuf || isPermCurse,
            curse: isPermCurse,
            synergy: isSyn,
            isForced: Boolean(aug.isForced),
            justEasyCount: aug.id === "justEasy" ? Number(poke.justEasyCount ?? aug.justEasyCount ?? 0) : undefined,
            pokemonQuizCorrect: aug.id === "pokemonQuizExpert" ? aug.pokemonQuizCorrect : undefined,
            montyHallCorrect: aug.id === "montyHallResult" ? aug.montyHallCorrect : undefined,
            ...extractSynergyStacks(aug, poke),
            smashDownStage: aug.smashDownStage ?? poke.smashDownStage ?? 0,
            anvilStats: poke.anvilStats ? { ...poke.anvilStats } : undefined,
            ...(isArcaneSword
              ? {
                  arcaneSuccessCount: aug.arcaneSuccessCount ?? poke.arcaneSuccessCount ?? 0,
                  arcaneStarCount: aug.arcaneStarCount ?? poke.arcaneStarCount ?? 0,
                  arcaneScrollAtk: aug.arcaneScrollAtk ?? poke.arcaneScrollAtk ?? 0,
                  arcaneScrollCatk: aug.arcaneScrollCatk ?? poke.arcaneScrollCatk ?? 0,
                  arcaneScrollSpeed: aug.arcaneScrollSpeed ?? poke.arcaneScrollSpeed ?? 0,
                  arcaneSwordName: aug.arcaneSwordName || poke.arcaneSwordName || aug.name,
                  hasGreatTuskSoul: aug.hasGreatTuskSoul ?? poke.hasGreatTuskSoul ?? false,
                  cubeLines: aug.cubeLines || poke.cubeLines || null,
                  cubeStats: aug.cubeStats || poke.cubeStats || null,
                  hasRolledCube: aug.hasRolledCube ?? poke.hasRolledCube ?? false,
                }
              : {}),
          });
        }
      });
      // 비활성화 상태여도 누적 스택이 남아있다면 메타데이터로 다음 라운드에 전달
      const hasAnvil = poke.anvilStats && Object.values(poke.anvilStats).some((v) => Number(v) > 0);
      if (hasAnySynergyStack(poke) && !carriedMap[index].some((a) => a.synergy || getAugmentType(a) === AUGMENT_TYPE.SYNERGY)) {
        carriedMap[index].push({
          id: "__synergy_stacks__",
          isStackMeta: true,
          ...extractSynergyStacks(poke),
          anvilStats: poke.anvilStats ? { ...poke.anvilStats } : undefined,
        });
      }
      if (hasAnvil && !carriedMap[index].some((a) => a.id === "__anvil_stats__" || (a.isStackMeta && a.anvilStats))) {
        carriedMap[index].push({
          id: "__anvil_stats__",
          isStackMeta: true,
          anvilStats: { ...poke.anvilStats },
        });
      }
    });
    allOwnedAugments.forEach((item) => {
      if (selectedKeys.has(item.uniqueKey)) {
        const isArcaneSword = item.augment.id === "arcaneShadeSword" || item.augment.id === "arcaneShadeStaff";
        const isSwordEnhance = item.augment.id === "swordEnhance";
        const isFatalStrike = item.augment.id === "fatalStrike";
        const fatalStrikeSkillNames = isFatalStrike
          ? Array.from(
              new Set([
                ...Object.values(item.pokemon?.skill || {})
                  .filter((s) => s?.fatalStrike && s?.name)
                  .map((s) => s.name),
                ...(Array.isArray(item.augment?.fatalStrikeSkillNames) ? item.augment.fatalStrikeSkillNames : []),
              ]),
            )
          : undefined;
        carriedMap[item.pokeIndex].push({
          id: item.augment.id,
          name: isArcaneSword ? item.augment.arcaneSwordName || item.pokemon?.arcaneSwordName || item.augment.name : isSwordEnhance ? item.augment.swordName || item.augment.name : item.augment.name,
          cost: item.augment.cost,
          replacedSlot: item.augment.replacedSlot,
          selectedType: item.augment.selectedType,
          selectedTypes: Array.isArray(item.augment.selectedTypes) ? [...item.augment.selectedTypes] : undefined,
          allOrNothingResult: item.augment.allOrNothingResult,
          replacedSkillName: item.augment.replacedSkillName,
          selectedSkillName: item.augment.selectedSkillName,
          nailPunchHits: item.augment.nailPunchHits,
          nailPunchPp: item.augment.nailPunchPp,
          justEasyCount: item.augment.id === "justEasy" ? Number(item.pokemon?.justEasyCount ?? item.augment.justEasyCount ?? 0) : undefined,
          swordLevel: isSwordEnhance ? item.augment.swordLevel : undefined,
          swordFailed: isSwordEnhance ? item.augment.swordFailed : undefined,
          swordBonusAtk: isSwordEnhance ? item.augment.swordBonusAtk : undefined,
          swordName: isSwordEnhance ? item.augment.swordName : undefined,
          arcaneSuccessCount: isArcaneSword ? (item.augment.arcaneSuccessCount ?? item.pokemon?.arcaneSuccessCount ?? 0) : undefined,
          arcaneStarCount: isArcaneSword ? (item.augment.arcaneStarCount ?? item.pokemon?.arcaneStarCount ?? 0) : undefined,
          arcaneScrollAtk: isArcaneSword ? (item.augment.arcaneScrollAtk ?? item.pokemon?.arcaneScrollAtk ?? 0) : undefined,
          arcaneScrollCatk: isArcaneSword ? (item.augment.arcaneScrollCatk ?? item.pokemon?.arcaneScrollCatk ?? 0) : undefined,
          arcaneScrollSpeed: isArcaneSword ? (item.augment.arcaneScrollSpeed ?? item.pokemon?.arcaneScrollSpeed ?? 0) : undefined,
          arcaneSwordName: isArcaneSword ? item.augment.arcaneSwordName || item.pokemon?.arcaneSwordName || item.augment.name : undefined,
          hasGreatTuskSoul: isArcaneSword ? item.augment.hasGreatTuskSoul || item.pokemon?.hasGreatTuskSoul || false : undefined,
          cubeLines: isArcaneSword ? item.augment.cubeLines || item.pokemon?.cubeLines || null : undefined,
          cubeStats: isArcaneSword ? item.augment.cubeStats || item.pokemon?.cubeStats || null : undefined,
          hasRolledCube: isArcaneSword ? item.augment.hasRolledCube || item.pokemon?.hasRolledCube || false : undefined,
          pickedAbility: item.augment.pickedAbility || (item.augment.id === "randomAbility" ? item.pokemon?.abil?.name || item.pokemon?.abil : undefined),
          nimbleSkillName: item.augment.nimbleSkillName || item.pokemon?.nimbleSkillName,
          nimbleSlot: item.augment.nimbleSlot ?? item.pokemon?.nimbleSlot,
          choiceAndFocusSkillName: item.augment.choiceAndFocusSkillName || item.pokemon?.choiceAndFocusSkillName,
          choiceAndFocusSlot: item.augment.choiceAndFocusSlot ?? item.augment.chosenSlot ?? item.pokemon?.choiceAndFocusSlot,
          chainsOfHeavenSkillName: item.augment.chainsOfHeavenSkillName || item.pokemon?.chainsOfHeavenSkillName,
          chainsOfHeavenSlot: item.augment.chainsOfHeavenSlot ?? item.augment.chosenSlot ?? item.pokemon?.chainsOfHeavenSlot,
          zeroSumBuffSkillName: item.augment.zeroSumBuffSkillName || item.pokemon?.zeroSumBuffSkillName,
          zeroSumBuffSlot: item.augment.zeroSumBuffSlot ?? item.pokemon?.zeroSumBuffSlot,
          zeroSumBuffSlots: item.augment.zeroSumBuffSlots ?? item.pokemon?.zeroSumBuffSlots,
          zeroSumNerfSkillName: item.augment.zeroSumNerfSkillName || item.pokemon?.zeroSumNerfSkillName,
          zeroSumNerfSlot: item.augment.zeroSumNerfSlot ?? item.pokemon?.zeroSumNerfSlot,
          zeroSumNerfSlots: item.augment.zeroSumNerfSlots ?? item.pokemon?.zeroSumNerfSlots,
          soulDiceStats: item.augment.soulDiceStats || item.pokemon?.soulDiceStats,
          kingTargetKills: item.augment.kingTargetKills ?? item.pokemon?.kingTargetKills,
          kingCurrentKills: item.augment.kingCurrentKills ?? item.pokemon?.kingCurrentKills ?? 0,
          kingStatBonus: item.augment.kingStatBonus ?? item.pokemon?.kingStatBonus,
          revolutionProbability: item.augment.revolutionProbability ?? item.pokemon?.revolutionProbability,
          revolutionMultiplier: item.augment.revolutionMultiplier ?? item.pokemon?.revolutionMultiplier,
          revolutionResult: item.augment.revolutionResult ?? item.pokemon?.revolutionResult,
          jeabongchimMultiplier: item.augment.jeabongchimMultiplier ?? item.pokemon?.jeabongchimMultiplier,
          jeabongchimRecoilPct: item.augment.jeabongchimRecoilPct ?? item.pokemon?.jeabongchimRecoilPct,
          smashDownStage: item.augment.smashDownStage ?? item.pokemon?.smashDownStage ?? 0,
          fatalStrikeSkillNames,
          adaptedSkillNames: item.augment.id === "adaptToAllSkills" ? (Array.isArray(item.pokemon?.adaptedSkillNames) ? [...item.pokemon.adaptedSkillNames] : Array.isArray(item.augment?.adaptedSkillNames) ? [...item.augment.adaptedSkillNames] : []) : undefined,
          witheredFlowerActivated: item.augment.id === "witheredFlowerRegret" ? Boolean(item.pokemon?.witheredFlowerActivated ?? item.augment?.witheredFlowerActivated) : undefined,
          witheredFlowerBonusPct: item.augment.id === "witheredFlowerRegret" ? Number(item.pokemon?.witheredFlowerBonusPct ?? item.augment?.witheredFlowerBonusPct ?? 0) : undefined,
        });
      }
    });
    teamMembers.forEach(({ poke, index }) => {
      if (!poke || !Array.isArray(carriedMap[index])) return;
      const carriedWithered = carriedMap[index].find((a) => (a.id || a) === "witheredFlowerRegret");
      if (carriedWithered && !carriedWithered.witheredFlowerActivated) {
        const lostCount = (poke.augments || []).filter((a) => (typeof a === "string" ? a : a?.id) !== "witheredFlowerRegret").length;
        carriedWithered.witheredFlowerActivated = true;
        carriedWithered.witheredFlowerBonusPct = lostCount * 90;
        carriedMap[index] = carriedMap[index].filter((a) => (a.id || a) === "witheredFlowerRegret");
      }
    });
    onConfirm(carriedMap);
  };

  const handleComplete = () => {
    if (selectedKeys.size === 0 && allOwnedAugments.length > 0) {
      setShowEmptyConfirm(true);
      return;
    }
    proceedCarryover();
  };

  useKeyboardLayer(
    KEYBOARD_PRIORITY.POST_BATTLE_MODAL,
    (e) => {
      if (showEmptyConfirm) {
        if (e.key === "Escape") {
          e.preventDefault();
          setShowEmptyConfirm(false);
        } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          setEmptyConfirmBtn((prev) => (prev === "cancel" ? "proceed" : "cancel"));
        } else if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setShowEmptyConfirm(false);
          if (emptyConfirmBtn === "proceed") {
            proceedCarryover();
          }
        }
        return;
      }

      if (e.key === "ArrowUp") {
        e.preventDefault();
        setFocusArea((prev) => {
          if (allOwnedAugments.length === 0) return { zone: "confirm", idx: 0 };
          if (prev.zone === "confirm") return { zone: "list", idx: allOwnedAugments.length - 1 };
          if (prev.zone === "list") {
            if (prev.idx > 0) return { zone: "list", idx: prev.idx - 1 };
            return { zone: "selectAll", idx: 0 };
          }
          return prev;
        });
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setFocusArea((prev) => {
          if (allOwnedAugments.length === 0) return { zone: "confirm", idx: 0 };
          if (prev.zone === "selectAll") return { zone: "list", idx: 0 };
          if (prev.zone === "list") {
            if (prev.idx + 1 < allOwnedAugments.length) return { zone: "list", idx: prev.idx + 1 };
            return { zone: "confirm", idx: 0 };
          }
          return prev;
        });
        return;
      }
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (focusArea.zone === "selectAll") {
          handleToggleSelectAll();
        } else if (focusArea.zone === "list" && allOwnedAugments[focusArea.idx]) {
          toggleSelect(allOwnedAugments[focusArea.idx]);
        } else if (focusArea.zone === "confirm") {
          setEmptyConfirmBtn("cancel");
          handleComplete();
        }
        return;
      }
      if (e.key.toLowerCase() === "a") {
        e.preventDefault();
        handleToggleSelectAll();
      }
    },
    true,
  );

  return (
    <ModalOverlay>
      <ModalContainer onClick={(e) => e.stopPropagation()}>
        <HeaderArea>
          <Title>다음 라운드 증강 유지</Title>
          <SubTitle>다음 라운드로 유지할 증강을 선택하세요.</SubTitle>
        </HeaderArea>

        <PointBar $isOver={false}>
          <PointText>
            유지할 증강: <HighlightText $isOver={false}>{selectedKeys.size}</HighlightText> / {allOwnedAugments.length}개
          </PointText>
          {allOwnedAugments.length > 0 && (
            <SelectAllButton type="button" $isFocused={showFocus && focusArea.zone === "selectAll"} onClick={handleToggleSelectAll}>
              {isAllSelected ? "전체 해제" : "전체 선택"}
            </SelectAllButton>
          )}
        </PointBar>

        <CardScrollArea>
          {allOwnedAugments.length === 0 ? (
            <EmptyText>현재 보유 중인 증강이 없습니다.</EmptyText>
          ) : (
            teamMembers.map(({ poke, index }) => {
              const pokeAugs = allOwnedAugments.filter((item) => item.pokeIndex === index);
              if (pokeAugs.length === 0) return null;
              return (
                <PokemonSection key={index}>
                  <PokeSectionTitle>{poke.name}</PokeSectionTitle>
                  <AugmentGrid>
                    {pokeAugs.map((item) => {
                      const isSelected = selectedKeys.has(item.uniqueKey);
                      const flatIdx = allOwnedAugments.findIndex((x) => x.uniqueKey === item.uniqueKey);
                      const isFocused = showFocus && focusArea.zone === "list" && focusArea.idx === flatIdx;
                      return (
                        <AugmentCard key={item.uniqueKey} $selected={isSelected} $isFocused={isFocused} onClick={() => toggleSelect(item)}>
                          <IconCol>
                            <AugmentIcon id={item.augment.id} size={36} pokemon={item.pokemon} />
                          </IconCol>
                          <CardContent>
                            <AugName>{item.augment.shortName || item.augment.name}</AugName>
                            <AugDesc>{getAugmentStatusModalText(item.augment, item.pokemon, battle)}</AugDesc>
                          </CardContent>
                        </AugmentCard>
                      );
                    })}
                  </AugmentGrid>
                </PokemonSection>
              );
            })
          )}
        </CardScrollArea>

        <FooterArea>
          <ConfirmButton type="button" data-autotest="carryover-confirm" $isFocused={showFocus && focusArea.zone === "confirm"} onClick={handleComplete}>
            선택 완료
          </ConfirmButton>
        </FooterArea>
      </ModalContainer>
      {showEmptyConfirm && (
        <ConfirmOverlay onClick={() => setShowEmptyConfirm(false)}>
          <ConfirmDialog onClick={(e) => e.stopPropagation()}>
            <ConfirmTitle>유지할 증강 미선택</ConfirmTitle>
            <ConfirmMessage>
              유지할 수 있는 증강이 있습니다.
              {"\n"}증강을 선택하지 않고 다음 라운드로 넘어가시겠습니까?
            </ConfirmMessage>
            <ConfirmActions>
              <CancelBtn type="button" style={{ outline: showFocus && emptyConfirmBtn === "cancel" ? "2px solid #fde047" : "none" }} onClick={() => setShowEmptyConfirm(false)}>
                돌아가기
              </CancelBtn>
              <ProceedBtn
                type="button"
                data-autotest="carryover-empty-confirm"
                style={{ outline: showFocus && emptyConfirmBtn === "proceed" ? "2px solid #fde047" : "none" }}
                onClick={() => {
                  setShowEmptyConfirm(false);
                  proceedCarryover();
                }}
              >
                넘어가기
              </ProceedBtn>
            </ConfirmActions>
          </ConfirmDialog>
        </ConfirmOverlay>
      )}
    </ModalOverlay>
  );
};

export default AugmentCarryoverModal;

const ConfirmOverlay = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background: rgba(8, 12, 22, 0.72);
  backdrop-filter: blur(3px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  box-sizing: border-box;
  z-index: 1200;
`;

const ConfirmDialog = styled.div`
  width: 100%;
  max-width: 360px;
  background: #141c2b;
  border: 1px solid rgba(251, 191, 36, 0.45);
  border-radius: 14px;
  padding: 20px 18px 16px;
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.55);
  text-align: center;
  color: #f8fafc;
`;

const ConfirmTitle = styled.h3`
  margin: 0 0 8px;
  font-size: 1.02rem;
  font-weight: 700;
  color: #fde68a;
`;

const ConfirmMessage = styled.p`
  margin: 0 0 18px;
  font-size: 0.86rem;
  line-height: 1.5;
  color: #cbd5e1;
  white-space: pre-line;
`;

const ConfirmActions = styled.div`
  display: flex;
  gap: 10px;
  justify-content: center;
`;

const CancelBtn = styled.button`
  flex: 1;
  padding: 9px 12px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.3);
  background: rgba(30, 41, 59, 0.9);
  color: #e2e8f0;
  font-size: 0.86rem;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;

  &:hover {
    background: rgba(51, 65, 85, 0.95);
  }
`;

const ProceedBtn = styled.button`
  flex: 1;
  padding: 9px 12px;
  border-radius: 8px;
  border: none;
  background: linear-gradient(135deg, #f59e0b, #d97706);
  color: #ffffff;
  font-size: 0.86rem;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;

  &:hover {
    filter: brightness(1.08);
  }
`;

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
  width: 100vw;
  height: 100vh;
  background-color: rgba(0, 0, 0, 0.65);
  backdrop-filter: blur(4px);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 10001;
  animation: ${fadeIn} 0.2s ease-out;
  padding: 16px;
  box-sizing: border-box;
`;

const ModalContainer = styled.div`
  background: rgba(15, 20, 28, 0.96);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 12px;
  padding: 20px 22px;
  width: 90vw;
  max-width: 460px;
  max-height: 70vh;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.8);
  box-sizing: border-box;
  color: #fff;
`;

const HeaderArea = styled.div`
  text-align: center;
  margin-bottom: 12px;
`;

const Title = styled.h2`
  margin: 0;
  font-size: 1.25rem;
  font-weight: bold;
  color: #64ffda;
  letter-spacing: 0.5px;
`;

const SubTitle = styled.div`
  font-size: 0.8rem;
  color: #94a3b8;
  margin-top: 5px;
`;

const PointBar = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: rgba(0, 0, 0, 0.45);
  border: 1px solid ${(props) => (props.$isOver ? "rgba(239, 68, 68, 0.5)" : "rgba(255, 255, 255, 0.1)")};
  padding: 8px 14px;
  border-radius: 8px;
  margin-bottom: 10px;
  transition: border-color 0.2s ease;
`;

const PointText = styled.span`
  font-size: 0.9rem;
  font-weight: bold;
  color: #e2e8f0;
`;

const HighlightText = styled.span`
  color: ${(props) => (props.$isOver ? "#ef4444" : "#64ffda")};
  font-size: 1.05rem;
  font-weight: bold;
  transition: color 0.2s ease;
`;

const SelectAllButton = styled.button`
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.2);
  color: #e2e8f0;
  font-size: 0.78rem;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s ease;
  outline: ${(props) => (props.$isFocused ? "2px solid #fde047" : "none")};
  outline-offset: 2px;

  &:hover {
    background: rgba(100, 255, 218, 0.15);
    border-color: rgba(100, 255, 218, 0.5);
    color: #64ffda;
  }
`;

const AlertBox = styled.div`
  background: rgba(239, 68, 68, 0.15);
  border: 1px solid rgba(239, 68, 68, 0.4);
  color: #fca5a5;
  font-size: 0.8rem;
  padding: 6px 10px;
  border-radius: 6px;
  margin-bottom: 10px;
  text-align: center;
`;

const CardScrollArea = styled.div`
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-right: 4px;
  margin-bottom: 14px;
  max-height: 60vh;

  &::-webkit-scrollbar {
    width: 6px;
  }
  &::-webkit-scrollbar-thumb {
    background: rgba(100, 255, 218, 0.3);
    border-radius: 4px;
  }
`;

const PokemonSection = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const PokeSectionTitle = styled.div`
  font-size: 0.85rem;
  font-weight: bold;
  color: #cbd5e1;
  padding-left: 2px;
`;

const AugmentGrid = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const AugmentCard = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  background: ${(props) =>
    props.$selected
      ? "linear-gradient(135deg, rgba(20, 66, 78, 0.96), rgba(12, 40, 56, 0.98))"
      : "rgba(0, 0, 0, 0.45)"};
  border: 1.5px solid ${(props) => (props.$selected ? "#64ffda" : "rgba(255, 255, 255, 0.1)")};
  border-left: 4px solid ${(props) => (props.$selected ? "#64ffda" : "rgba(255, 255, 255, 0.2)")};
  box-shadow: ${(props) =>
    props.$selected ? "0 0 14px rgba(100, 255, 218, 0.26), inset 0 0 14px rgba(100, 255, 218, 0.12)" : "none"};
  border-radius: 8px;
  padding: 10px 12px;
  cursor: pointer;
  transition: all 0.15s ease;
  outline: ${(props) => (props.$isFocused ? "2px solid #fde047" : "none")};
  outline-offset: 2px;

  &:hover {
    border-color: ${(props) => (props.$selected ? "#64ffda" : "rgba(100, 255, 218, 0.6)")};
    background: ${(props) =>
      props.$selected
        ? "linear-gradient(135deg, rgba(24, 76, 90, 0.98), rgba(15, 48, 66, 0.98))"
        : "rgba(255, 255, 255, 0.06)"};
  }
`;

const IconCol = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  min-width: 46px;
`;

const CardContent = styled.div`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
`;

const AugName = styled.span`
  font-size: 0.88rem;
  font-weight: bold;
  color: #fff;
  word-break: keep-all;
`;

const CostTag = styled.span`
  font-size: 0.68rem;
  font-weight: 600;
  padding: 1px 6px;
  border-radius: 4px;
  background: ${(props) => (props.$selected ? "rgba(100, 255, 218, 0.22)" : "rgba(100, 255, 218, 0.08)")};
  color: #64ffda;
  border: 1px solid ${(props) => (props.$selected ? "rgba(100, 255, 218, 0.55)" : "rgba(100, 255, 218, 0.25)")};
  white-space: nowrap;
  text-align: center;
`;

const AugDesc = styled.div`
  font-size: 0.75rem;
  color: #cbd5e1;
  line-height: 1.35;
  word-break: keep-all;
  white-space: pre-wrap;
`;

const EmptyText = styled.div`
  text-align: center;
  color: #94a3b8;
  padding: 24px 0;
  font-size: 0.85rem;
`;

const FooterArea = styled.div`
  display: flex;
  justify-content: center;
  padding-top: 10px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
`;

const ConfirmButton = styled.button`
  width: 100%;
  padding: 11px;
  border-radius: 8px;
  border: 1px solid rgba(100, 255, 218, 0.5);
  background: rgba(100, 255, 218, 0.12);
  color: #64ffda;
  font-size: 0.98rem;
  font-weight: bold;
  cursor: pointer;
  transition: all 0.2s ease;
  outline: ${(props) => (props.$isFocused ? "2px solid #fde047" : "none")};
  outline-offset: 2px;

  &:hover:not(:disabled) {
    background: rgba(100, 255, 218, 0.25);
    box-shadow: 0 4px 14px rgba(100, 255, 218, 0.2);
  }

  &:disabled {
    opacity: 0.4;
    cursor: not-allowed;
    background: rgba(100, 255, 218, 0.04);
    border-color: rgba(255, 255, 255, 0.15);
    color: #64748b;
    box-shadow: none;
  }
`;
