import React, { useState } from "react";
import styled from "styled-components";
import { josa } from "josa";
import { skillTypeCalculate } from "../../../../calc/skillTypeCalculate";
import { getTypeEffectText } from "../../../../calc/typeEffectCalculate";
import { isAttackSkill, getSkillDisplayName } from "../../../../entity/Skill/Skill";
import { isOnceSpecialAttackAugment } from "../../../../entity/Augment/AugmentData";
import { getMaxMoveConfig, getMaxMoveConfigByType, isEligibleBaseSkillForMaxMove, isEligibleBaseSkillForAnyMaxMove, buildMaxMoveFromSkill } from "../../../../entity/Skill/DymaxMove";
import { getZMoveConfig, getZMoveConfigByType, isEligibleBaseSkillForZMove, isEligibleBaseSkillForAnyZMove, buildZMoveFromSkill } from "../../../../entity/Skill/ZMove";
import skillList from "../../../../entity/Skill/skillList";
import { NAIL_PUNCH_OPTIONS } from "../../../../entity/Augment/list/skillChangeAugments";
import { HeaderArea, HeaderTopRow, Title, SubTitleText, CloseButton, ButtonGroup, ActionButton } from "./selectStyles";
import { KEYBOARD_PRIORITY, useKeyboardFocus, useKeyboardLayer } from "../../../../util/useKeyboardLayer";

const AugmentSkillSelectView = ({ skillSelectAug, activePokemon, battle, selectedType, selectedChangeSkillName, isPeekMode, setIsPeekMode, onSelect, onBack }) => {
  const showFocus = useKeyboardFocus();
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [selectedNailHits, setSelectedNailHits] = useState(NAIL_PUNCH_OPTIONS[0].hits);
  const [previewSkill, setPreviewSkill] = useState(null);
  const [focusState, setFocusState] = useState({ zone: "slots", idx: 0 }); // zone: "slots" (idx 0..3) | "back" | "confirm" | "skip"
  const isNailPunch = skillSelectAug?.id === "nailPunch";
  const currentNailOption = NAIL_PUNCH_OPTIONS.find((opt) => opt.hits === selectedNailHits) || NAIL_PUNCH_OPTIONS[0];
  const getNailPunchDesc = (opt) => {
    const atkDesc = opt.hits === 1 ? "공격과 특수공격 중 높은 쪽으로 공격한다." : `공격과 특수공격 중 높은 쪽으로 ${opt.hits}회 연속 공격한다.`;
    return `위력 120 · 명중 100 · PP ${opt.pp}\n${atkDesc}`;
  };
  const maxMoveConfig = getMaxMoveConfig(skillSelectAug);
  const zMoveConfig = getZMoveConfig(skillSelectAug);
  const isDynamaxAttack = skillSelectAug?.id === "dynamaxAttack";
  const isZAttack = skillSelectAug?.id === "zAttack";
  const specialMoveConfig = maxMoveConfig || zMoveConfig;
  const isOnceSpecial = isOnceSpecialAttackAugment(skillSelectAug?.id);
  const isChoiceAndFocus = skillSelectAug?.id === "choiceAndFocus";
  const isChainsOfHeaven = skillSelectAug?.id === "chainsOfHeaven";
  const isNimbleMoves = skillSelectAug?.id === "nimbleMoves";
  const isRapidFireScarf = skillSelectAug?.id === "rapidFireScarf";
  const isEligibleSpecialBase = (sk) => (isDynamaxAttack ? isEligibleBaseSkillForAnyMaxMove(sk) : isZAttack ? isEligibleBaseSkillForAnyZMove(sk) : maxMoveConfig ? isEligibleBaseSkillForMaxMove(sk, maxMoveConfig) : zMoveConfig ? isEligibleBaseSkillForZMove(sk, zMoveConfig) : false);
  const getSlotDisplaySkill = (slot) => {
    if (!slot || !activePokemon) return null;
    if (isOnceSpecial) return activePokemon.getSkill?.(slot) ?? activePokemon.skill?.[slot] ?? null;
    return activePokemon.getBaseSkill?.(slot) ?? activePokemon.skill?.[slot] ?? null;
  };
  const isSlotDisabled = (slot) => {
    const sk = getSlotDisplaySkill(slot);
    if (!sk) return true;
    if (isOnceSpecial) {
      return activePokemon?.canApplyOnceSpecialAttack ? !activePokemon.canApplyOnceSpecialAttack(slot) : Boolean(sk.feature?.once || sk.onceSpecialAttackAugmentId || sk.onceSpecialAttackConsumed);
    }
    if (isChoiceAndFocus) {
      return !isAttackSkill(sk);
    }
    if (isChainsOfHeaven) {
      return !isAttackSkill(sk);
    }
    if (isNimbleMoves || isRapidFireScarf) {
      return false;
    }
    const replaceable = activePokemon?.isReplaceableSlot ? activePokemon.isReplaceableSlot(slot) : !sk.fromAugment;
    if (!replaceable) return true;
    if (specialMoveConfig || isDynamaxAttack || isZAttack) return !isEligibleSpecialBase(sk);
    return false;
  };

  const getSubTitle = () => {
    if (isDynamaxAttack) {
      return "다이맥스 기술로 강화할 공격 기술을 선택해주세요.";
    }
    if (isZAttack) {
      return "Z기술로 강화할 공격 기술을 선택해주세요.";
    }
    if (skillSelectAug?.id === "choiceAndFocus") {
      return "위력을 3배로 강화할 기술을 선택해주세요.";
    }
    if (isChainsOfHeaven) {
      return "위력을 10배로 강화할 공격 기술을 선택해주세요.";
    }
    if (isNimbleMoves) {
      return "우선도를 +1 증가시킬 기술을 선택해주세요.";
    }
    if (isRapidFireScarf) {
      return "사용할 때마다 우선도가 0.1씩 증가할 기술 슬롯을 선택해주세요.";
    }
    if (skillSelectAug?.id === "terastal") {
      return `${selectedType}타입 테라버스트를 획득할 수 있습니다.`;
    }
    if (skillSelectAug?.id === "changeSkill" || skillSelectAug?.id === "oneHitWonder") {
      return selectedChangeSkillName ? `${selectedChangeSkillName}과(와) 교체할 기술을 선택하세요.` : "교체할 기술을 선택하세요.";
    }
    return "";
  };

  const getIncomingSkill = () => {
    if (isDynamaxAttack) {
      const selectedBase = selectedSlot ? getSlotDisplaySkill(selectedSlot) : null;
      if (selectedBase && isEligibleSpecialBase(selectedBase)) {
        const cfg = getMaxMoveConfigByType(selectedBase.type);
        if (cfg) return buildMaxMoveFromSkill(selectedBase, cfg, selectedSlot);
      }
      return {
        name: "다이맥스 기술",
        type: null,
        power: "?",
        stype: null,
        pp: "-",
        isPendingMaxMove: true,
        originText: "선택한 공격기의 타입에 맞는 다이맥스 기술로 강화됩니다.",
      };
    }
    if (isZAttack) {
      const selectedBase = selectedSlot ? getSlotDisplaySkill(selectedSlot) : null;
      if (selectedBase && isEligibleSpecialBase(selectedBase)) {
        const cfg = getZMoveConfigByType(selectedBase.type);
        if (cfg) return buildZMoveFromSkill(selectedBase, cfg, selectedSlot);
      }
      return {
        name: "Z기술",
        type: null,
        power: "?",
        stype: null,
        pp: "-",
        isPendingMaxMove: true,
        originText: "선택한 공격기의 타입에 맞는 Z기술로 강화됩니다.",
      };
    }
    if (specialMoveConfig) {
      const selectedBase = selectedSlot ? getSlotDisplaySkill(selectedSlot) : null;
      if (selectedBase && isEligibleSpecialBase(selectedBase)) {
        return maxMoveConfig ? buildMaxMoveFromSkill(selectedBase, maxMoveConfig, selectedSlot) : buildZMoveFromSkill(selectedBase, zMoveConfig, selectedSlot);
      }
      return {
        name: specialMoveConfig.moveName,
        type: specialMoveConfig.type,
        power: "?",
        stype: null,
        pp: "-",
        isPendingMaxMove: true,
        originText: specialMoveConfig.effectDesc ? `위력 미정 / ${specialMoveConfig.effectDesc}` : "위력 미정",
      };
    }
    if (skillSelectAug?.id === "hiddenPower") {
      const base = skillList.search("잠재파워");
      return base
        ? {
            ...base,
            type: selectedType || "노말",
            power: 140,
            text: "원하는 타입의 공격기. 공격과 특수공격 중 높은 쪽을 사용한다.",
            originText: "원하는 타입의 공격기. 공격과 특수공격 중 높은 쪽을 사용한다.",
          }
        : null;
    }
    if (skillSelectAug?.id === "terastal") {
      const base = skillList.search("테라버스트");
      return base ? { ...base, type: selectedType || "노말" } : null;
    }
    if (skillSelectAug?.id === "hotteokFire") {
      const base = skillList.search("미래호떡");
      return base ? { ...base, name: "미래예지" } : null;
    }
    if (skillSelectAug?.replaceSkillName) {
      const base = skillList.search(skillSelectAug.replaceSkillName);
      if (isNailPunch && base) {
        const hitText = getNailPunchDesc(currentNailOption);
        return {
          ...base,
          pp: currentNailOption.pp,
          text: hitText,
          originText: hitText,
        };
      }
      return base;
    }
    if ((skillSelectAug?.id === "changeSkill" || skillSelectAug?.id === "oneHitWonder") && selectedChangeSkillName) {
      return skillList.search(selectedChangeSkillName);
    }
    return null;
  };

  const incomingSkill = getIncomingSkill();
  const incomingType = incomingSkill ? (skillSelectAug?.id === "hiddenPower" || skillSelectAug?.id === "terastal" ? selectedType || "노말" : incomingSkill.type) : null;
  const incomingEffectText = incomingSkill && incomingType ? getTypeEffectText(battle, activePokemon, incomingSkill, incomingType) || "" : "";

  const handleConfirm = (e) => {
    e?.stopPropagation();
    if (!selectedSlot) return;
    const prevSkill = getSlotDisplaySkill(selectedSlot);
    onSelect(skillSelectAug, {
      chosenSlot: selectedSlot,
      chosenSkillName: prevSkill?.name || "기존 기술",
      replaceSlot: selectedSlot,
      targetPokemon: activePokemon,
      selectedType: selectedType || "노말",
      replacedSkillName: prevSkill?.name || "기존 기술",
      ...(skillSelectAug?.id === "changeSkill" || skillSelectAug?.id === "oneHitWonder" ? { selectedSkillName: selectedChangeSkillName } : {}),
      ...(isNailPunch ? { nailPunchHits: currentNailOption.hits, nailPunchPp: currentNailOption.pp } : {}),
    });
    setSelectedSlot(null);
  };

  const handleSkipSkill = (e) => {
    e?.stopPropagation();
    onSelect(skillSelectAug, {
      targetPokemon: activePokemon,
      selectedType: selectedType || "노말",
      skipSkillReplace: true,
    });
    setSelectedSlot(null);
  };

  const handleBack = (e) => {
    e?.stopPropagation();
    setSelectedSlot(null);
    if (onBack) onBack();
  };

  const availableSlots = [1, 2, 3, 4].filter((slot) => Boolean(activePokemon?.skill?.[slot]));
  const hasSkipBtn = skillSelectAug?.id === "terastal";

  useKeyboardLayer(
    KEYBOARD_PRIORITY.AUGMENT_SELECT_MODAL + 2,
    (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (isPeekMode && setIsPeekMode) {
          setIsPeekMode(false);
        } else {
          handleBack();
        }
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setFocusState((prev) => {
          if (prev.zone === "skip") return { zone: "confirm", idx: 0 };
          if (prev.zone === "confirm") return { zone: "back", idx: 0 };
          if (prev.zone === "slots" && prev.idx > 0) return { zone: "slots", idx: prev.idx - 1 };
          return prev;
        });
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setFocusState((prev) => {
          if (prev.zone === "back") return { zone: "confirm", idx: 0 };
          if (prev.zone === "confirm" && hasSkipBtn) return { zone: "skip", idx: 0 };
          if (prev.zone === "slots" && prev.idx + 1 < availableSlots.length) return { zone: "slots", idx: prev.idx + 1 };
          return prev;
        });
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setFocusState((prev) => {
          if (prev.zone === "back" || prev.zone === "confirm" || prev.zone === "skip") {
            return { zone: "slots", idx: Math.max(0, availableSlots.length - 1) };
          }
          if (prev.zone === "slots") {
            if (prev.idx - 2 >= 0) {
              return { zone: "slots", idx: prev.idx - 2 };
            }
            if (incomingSkill) {
              return { zone: "incoming", idx: 0 };
            }
          }
          return prev;
        });
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setFocusState((prev) => {
          if (prev.zone === "incoming") {
            return { zone: "slots", idx: 0 };
          }
          if (prev.zone === "slots") {
            if (prev.idx + 2 < availableSlots.length) return { zone: "slots", idx: prev.idx + 2 };
            return { zone: selectedSlot ? "confirm" : "back", idx: 0 };
          }
          return prev;
        });
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (focusState.zone === "incoming" && incomingSkill) {
          setPreviewSkill({
            name: incomingSkill.name,
            text: incomingSkill.text || incomingSkill.originText || "",
          });
        } else if (focusState.zone === "back") {
          handleBack();
        } else if (focusState.zone === "confirm") {
          handleConfirm();
        } else if (focusState.zone === "skip" && hasSkipBtn) {
          handleSkipSkill();
        } else if (focusState.zone === "slots") {
          const slot = availableSlots[focusState.idx];
          const sk = getSlotDisplaySkill(slot);
          if (sk) {
            setPreviewSkill({ name: getSkillDisplayName(sk), text: sk.text || sk.originText || "" });
            if (!isSlotDisabled(slot)) {
              setSelectedSlot(slot);
            }
          }
        }
      }
    },
    true,
  );

  return (
    <>
      <HeaderArea>
        <HeaderTopRow>
          <Title>{isDynamaxAttack ? "다이맥스어택" : isZAttack ? "Z어택" : skillSelectAug?.id === "choiceAndFocus" ? "선택과 집중" : isChainsOfHeaven ? "신을 속박하는 하늘의 쇠사슬" : isNimbleMoves ? "민첩한 몸놀림" : isRapidFireScarf ? "연타스카프" : "교체할 기술 선택"}</Title>
          <CloseButton onClick={handleBack} title="되돌아가기">
            ✕
          </CloseButton>
        </HeaderTopRow>
        <SubTitleText>{getSubTitle()}</SubTitleText>
      </HeaderArea>

      <BottomContentStack>
        {incomingSkill && (
          <IncomingSkillSection>
            <IncomingDividerRow>
              <IncomingDividerLine />
              <IncomingBadge>획득 기술</IncomingBadge>
              <IncomingDividerLine />
            </IncomingDividerRow>

            <IncomingCardWrapper $sideBySide={isNailPunch}>
              <IncomingSkillCard
                $isSelected={Boolean((specialMoveConfig || isDynamaxAttack || isZAttack) && selectedSlot)}
                $isFocused={showFocus && focusState.zone === "incoming"}
                $isDimmed={Boolean((specialMoveConfig || isDynamaxAttack || isZAttack) && !selectedSlot)}
                title={incomingSkill.originText || incomingSkill.text || ""}
                onClick={(e) => {
                  e.stopPropagation();
                  setPreviewSkill({
                    name: incomingSkill.name,
                    text: incomingSkill.text || incomingSkill.originText || "",
                  });
                }}
              >
                <SkillTopRow>
                  {incomingType && (
                    <SkillTypeIcon
                      src={`/pokemon/img/type/${incomingType}.svg`}
                      alt={incomingType}
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                  )}
                  <SkillName $len={incomingSkill.name?.length || 0} title={incomingSkill.name}>
                    {incomingSkill.name}
                  </SkillName>
                </SkillTopRow>
                <SkillEffectText>
                  {specialMoveConfig || isDynamaxAttack || isZAttack ? (
                    incomingSkill.isPendingMaxMove ? (
                      <></>
                    ) : (
                      <>
                        위력 {incomingSkill.power} <StatDivider>•</StatDivider> {incomingSkill.stype === "atk" ? "물리" : "특수"}
                      </>
                    )
                  ) : (
                    incomingEffectText || (incomingSkill.stype === "buf" ? "변화기" : incomingSkill.power !== "-" ? `위력 ${incomingSkill.power}` : "")
                  )}
                </SkillEffectText>
              </IncomingSkillCard>

              {isNailPunch && (
                <NailOptionGrid>
                  {NAIL_PUNCH_OPTIONS.map((opt) => {
                    const active = opt.hits === currentNailOption.hits;
                    return (
                      <NailOptionButton
                        key={opt.hits}
                        type="button"
                        $active={active}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedNailHits(opt.hits);
                          setPreviewSkill({
                            name: "대못펀치",
                            text: getNailPunchDesc(opt),
                          });
                        }}
                      >
                        <span>{opt.hits}회</span>
                        <NailPpText $active={active}>PP {opt.pp}</NailPpText>
                      </NailOptionButton>
                    );
                  })}
                </NailOptionGrid>
              )}
            </IncomingCardWrapper>
          </IncomingSkillSection>
        )}

        <ReplaceSkillSection $hasIncoming={Boolean(incomingSkill)}>
          <IncomingDividerRow>
            <IncomingDividerLine />
            <IncomingBadge>{skillSelectAug?.id === "choiceAndFocus" || isChainsOfHeaven || isNimbleMoves || isRapidFireScarf ? "강화할 기술 슬롯" : "교체할 기술"}</IncomingBadge>
            <IncomingDividerLine />
          </IncomingDividerRow>

          <SkillGrid>
            {[1, 2, 3, 4].map((slot) => {
              const sk = getSlotDisplaySkill(slot);
              if (!sk) return null;
              const slotPos = availableSlots.indexOf(slot);
              const displayType = skillTypeCalculate(battle, sk, activePokemon);
              const isSelected = selectedSlot === slot;
              const isFocused = showFocus && focusState.zone === "slots" && focusState.idx === slotPos;
              const isDisabled = isSlotDisabled(slot);

              return (
                <SkillCard
                  data-autotest={!isDisabled ? "sub-option" : undefined}
                  key={slot}
                  $isSelected={isSelected}
                  $isFocused={isFocused}
                  $isPeek={isPeekMode}
                  $disabled={isDisabled}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isPeekMode) {
                      if (setIsPeekMode) setIsPeekMode(false);
                      return;
                    }
                    setPreviewSkill({ name: getSkillDisplayName(sk), text: sk.text || sk.originText || "" });
                    if (isDisabled) return;
                    setSelectedSlot(slot);
                  }}
                >
                  <SkillTopRow>
                    <SkillTypeIcon
                      src={`/pokemon/img/type/${displayType}.svg`}
                      alt={displayType}
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                    <SkillName $len={getSkillDisplayName(sk).length} title={getSkillDisplayName(sk)}>
                      {getSkillDisplayName(sk)}
                    </SkillName>
                  </SkillTopRow>
                </SkillCard>
              );
            })}
          </SkillGrid>
        </ReplaceSkillSection>

        <SkillDescBox>
          {previewSkill ? (
            <>
              <SkillDescName>{previewSkill.name}</SkillDescName>
              <SkillDescText>{previewSkill.text || "설명이 없습니다."}</SkillDescText>
            </>
          ) : (
            <SkillDescPlaceholder>기술을 누르면 설명이 표시됩니다.</SkillDescPlaceholder>
          )}
        </SkillDescBox>
      </BottomContentStack>

      <FooterButtonGroup>
        <ActionButton type="button" $variant="back" $isFocused={showFocus && focusState.zone === "back"} onClick={handleBack}>
          되돌아가기
        </ActionButton>
        <ActionButton type="button" data-autotest="sub-confirm" $variant="confirm" $isFocused={showFocus && focusState.zone === "confirm"} disabled={!selectedSlot} onClick={handleConfirm}>
          {skillSelectAug?.id === "choiceAndFocus" || isChainsOfHeaven || isNimbleMoves || isRapidFireScarf ? "선택" : "교체"}
        </ActionButton>
        {skillSelectAug?.id === "terastal" && (
          <SkipTeraButton type="button" $isFocused={showFocus && focusState.zone === "skip"} onClick={handleSkipSkill}>
            선택하지 않는다
          </SkipTeraButton>
        )}
      </FooterButtonGroup>
    </>
  );
};

export default AugmentSkillSelectView;

const BottomContentStack = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
  margin-top: auto;
  box-sizing: border-box;
`;

const SkillGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  width: 100%;
  box-sizing: border-box;
`;

const IncomingSkillSection = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  box-sizing: border-box;
`;

const ReplaceSkillSection = styled(IncomingSkillSection)`
  margin-top: ${({ $hasIncoming }) => ($hasIncoming ? "10px" : "0px")};
`;

const IncomingDividerRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  margin-bottom: 6px;
`;

const IncomingDividerLine = styled.div`
  flex: 1;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(100, 255, 218, 0.25), transparent);
`;

const IncomingBadge = styled.span`
  font-size: 0.72rem;
  font-weight: 700;
  color: #64ffda;
  letter-spacing: 0.3px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
`;

const IncomingCardWrapper = styled.div`
  display: flex;
  justify-content: ${({ $sideBySide }) => ($sideBySide ? "space-between" : "center")};
  align-items: ${({ $sideBySide }) => ($sideBySide ? "stretch" : "center")};
  gap: ${({ $sideBySide }) => ($sideBySide ? "10px" : "0")};
  width: 100%;
`;

const IncomingSkillCard = styled.div`
  position: relative;
  width: calc(50% - 5px);
  min-width: 130px;
  background: ${(props) => (props.$isSelected ? "rgba(22, 45, 64, 0.95)" : "rgba(18, 24, 35, 0.85)")};
  border: ${(props) => (props.$isSelected ? "2px solid #64ffda" : "1px solid rgba(255, 255, 255, 0.15)")};
  border-radius: 8px;
  padding: 8px 10px;
  min-height: 58px;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  align-items: flex-start;
  cursor: pointer;
  opacity: ${(props) => (props.$isDimmed ? 0.35 : 1)};
  filter: ${(props) => (props.$isDimmed ? "grayscale(0.85)" : "none")};
  box-sizing: border-box;
  user-select: none;
  transition: all 0.2s ease;
  overflow: hidden;
  outline: ${(props) => (props.$isFocused ? "2px solid #fde047" : "none")};
  outline-offset: 2px;
  box-shadow: ${(props) => (props.$isSelected ? "0 0 14px rgba(100, 255, 218, 0.45), inset 0 0 8px rgba(100, 255, 218, 0.15)" : "0 2px 8px rgba(0, 0, 0, 0.4)")};
`;

const IncomingNewPill = styled.span`
  font-size: 0.6rem;
  font-weight: 800;
  color: #0f172a;
  background: #64ffda;
  padding: 1px 4px;
  border-radius: 3px;
  letter-spacing: 0.5px;
  line-height: 1.2;
  flex-shrink: 0;
`;

const SkillCard = styled.div`
  position: relative;
  width: 100%;
  min-width: 0;
  background: ${(props) => (props.$isSelected ? "rgba(22, 45, 64, 0.95)" : "rgba(18, 24, 35, 0.85)")};
  border: ${(props) => (props.$isSelected ? "2px solid #64ffda" : "1px solid rgba(255, 255, 255, 0.15)")};
  border-radius: 8px;
  padding: 8px 10px;
  min-height: 44px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: flex-start;
  cursor: pointer;
  cursor: ${(props) => (props.$disabled ? "not-allowed" : "pointer")};
  opacity: ${(props) => (props.$disabled ? 0.35 : 1)};
  filter: ${(props) => (props.$disabled ? "grayscale(0.85)" : "none")};
  box-sizing: border-box;
  user-select: none;
  transition: all 0.2s ease;
  overflow: hidden;
  outline: ${(props) => (props.$isFocused ? "2px solid #fde047" : "none")};
  outline-offset: 2px;
  box-shadow: ${(props) => (props.$isSelected ? "0 0 14px rgba(100, 255, 218, 0.45), inset 0 0 8px rgba(100, 255, 218, 0.15)" : "0 2px 8px rgba(0, 0, 0, 0.4)")};

  &:hover {
    transform: ${(props) => (props.$isPeek || props.$disabled ? "none" : "translateY(-2px)")};
    border-color: ${(props) => (props.$disabled ? "rgba(255, 255, 255, 0.15)" : props.$isSelected ? "#64ffda" : "rgba(100, 255, 218, 0.5)")};
    background: ${(props) => (props.$disabled ? "rgba(18, 24, 35, 0.85)" : props.$isSelected ? "rgba(22, 45, 64, 0.98)" : "rgba(20, 30, 44, 0.8)")};
  }

  &:active {
    transform: ${(props) => (props.$disabled ? "none" : "scale(0.98)")};
  }
`;

const SkillTopRow = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-width: 0;
`;

const SkillTypeIcon = styled.img`
  width: 26px;
  height: 26px;
  border-radius: 5px;
  object-fit: contain;
  flex-shrink: 0;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.4);
`;

const SkillName = styled.span`
  flex: 1;
  min-width: 0;
  font-size: ${({ $len }) => ($len >= 9 ? "0.68rem" : $len >= 7 ? "0.78rem" : $len >= 6 ? "0.84rem" : "0.95rem")};
  font-weight: 700;
  color: #ffffff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  letter-spacing: -0.2px;
`;

const SkillEffectText = styled.div`
  font-size: 0.85rem;
  font-weight: 700;
  color: #ffffff;
  margin-top: 6px;
  min-height: 18px;
  line-height: 1.2;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.8);
  width: 100%;
  min-width: 0;
  word-break: break-all;
`;

const StatDivider = styled.span`
  color: #ccc;
  font-size: 0.7rem;
`;

const SkillDescBox = styled.div`
  width: 100%;
  min-height: 76px;
  max-height: 140px;
  overflow-y: auto;
  padding: 9px 11px;
  border-radius: 8px;
  background: rgba(10, 15, 24, 0.85);
  border: 1px solid rgba(255, 255, 255, 0.14);
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 2px;
`;

const SkillDescName = styled.div`
  font-size: 0.78rem;
  font-weight: 700;
  color: #64ffda;
`;

const SkillDescText = styled.div`
  font-size: 0.74rem;
  line-height: 1.4;
  color: #e2e8f0;
  white-space: pre-line;
  word-break: keep-all;
  overflow-wrap: anywhere;
`;

const SkillDescPlaceholder = styled.div`
  margin: auto 0;
  font-size: 0.76rem;
  color: #94a3b8;
  text-align: center;
`;

const FooterButtonGroup = styled(ButtonGroup)`
  margin-top: 10px;
  padding-top: 0;
`;

const SkipTeraButton = styled(ActionButton)`
  flex: 1.25;
  padding: 10px 6px;
  font-size: 0.82rem;
  white-space: nowrap;
  background: linear-gradient(135deg, #dc2626, #991b1b);
  border: 1px solid #f87171;
  color: #ffffff;
  cursor: pointer;
  box-shadow: 0 0 12px rgba(239, 68, 68, 0.35);

  &:hover {
    background: linear-gradient(135deg, #ef4444, #b91c1c);
    box-shadow: 0 0 16px rgba(248, 113, 113, 0.55);
    transform: translateY(-1px);
  }

  &:active {
    transform: translateY(1px);
  }
`;

const NailOptionGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  grid-template-rows: repeat(2, 1fr);
  gap: 5px;
  flex: 1;
  min-width: 0;
`;

const NailOptionButton = styled.button`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  padding: 4px 3px;
  border-radius: 7px;
  border: 1px solid ${({ $active }) => ($active ? "#38bdf8" : "rgba(255, 255, 255, 0.16)")};
  background: ${({ $active }) => ($active ? "rgba(56, 189, 248, 0.22)" : "rgba(15, 23, 42, 0.85)")};
  color: ${({ $active }) => ($active ? "#e0f2fe" : "#cbd5e1")};
  font-size: 0.72rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
  white-space: nowrap;

  &:hover {
    border-color: #38bdf8;
  }
`;

const NailPpText = styled.span`
  font-size: 0.62rem;
  font-weight: 600;
  color: ${({ $active }) => ($active ? "#7dd3fc" : "#94a3b8")};
`;
