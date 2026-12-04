import React, { useState, useMemo, useRef } from "react";
import styled from "styled-components";
import { getSkillListForPokemon } from "../../../entity/Skill/PokemonSkillList";
import skillList from "../../../entity/Skill/skillList";
import { ALL_POKEMON_TYPES as ALL_TYPES, TYPE_COLORS } from "../../../entity/TypeData";
import { KEYBOARD_PRIORITY, useKeyboardFocus, useKeyboardLayer } from "../../../util/useKeyboardLayer";



const CATEGORIES = ["전체", "물리", "특수", "변화"];

export const isOnlyPrioritySkillText = (text) => {
  if (!text || typeof text !== "string") return false;
  return /^우선도\s*[+-]?\d+\.?$/i.test(text.trim());
};

const stripSkillPlus = (name) => (typeof name === "string" ? name.replace(/\+$/, "") : "");

const SkillSearchModal = ({ pokemon, equippedSkills = {}, onSave, onSelect, onClose }) => {
  const showFocus = useKeyboardFocus();
  const [selectedSkills, setSelectedSkills] = useState(() => {
    if (Array.isArray(equippedSkills)) {
      return [equippedSkills[0] || null, equippedSkills[1] || null, equippedSkills[2] || null, equippedSkills[3] || null];
    }
    return [equippedSkills[1] || null, equippedSkills[2] || null, equippedSkills[3] || null, equippedSkills[4] || null];
  });

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("전체");
  const [selectedType, setSelectedType] = useState("전체");
  const [onlyCore, setOnlyCore] = useState(false);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [noticeMessage, setNoticeMessage] = useState("");
  const [focusState, setFocusState] = useState({ zone: "list", idx: 0 }); // zone: "close" | "slots" (0..3) | "searchBar" (0..3) | "filterCat" (0..3) | "filterType" (0..18) | "list" | "confirm"
  const searchInputRef = useRef(null);
  const gridRef = useRef(null);

  const allSkills = useMemo(() => {
    return getSkillListForPokemon(pokemon);
  }, [pokemon]);

  const selectedCount = selectedSkills.filter(Boolean).length;

  const handleRemoveSlot = (index) => {
    setSelectedSkills((prev) => {
      const next = [...prev];
      next[index] = null;
      return next;
    });
    setNoticeMessage("");
  };

  const handleToggleSkill = (skillItem) => {
    if (!skillItem.isImplemented) return;

    const targetBaseName = stripSkillPlus(skillItem.name);
    const slotIdx = selectedSkills.findIndex((name) => stripSkillPlus(name) === targetBaseName);
    if (slotIdx !== -1) {
      // 이미 선택된 기술 -> 슬롯에서 제외
      handleRemoveSlot(slotIdx);
    } else {
      // 선택되지 않은 기술 -> 첫 번째 빈 슬롯에 장착
      const emptyIdx = selectedSkills.findIndex((s) => !s);
      if (emptyIdx !== -1) {
        setSelectedSkills((prev) => {
          const next = [...prev];
          next[emptyIdx] = skillItem.name;
          return next;
        });
        setNoticeMessage("");
      } else {
        setNoticeMessage("기술은 최대 4개까지 선택할 수 있습니다. 변경하려면 기존 기술을 먼저 제외해주세요.");
      }
    }
  };

  const handleSave = () => {
    if (selectedCount < 4) return;
    const skillsObj = {
      1: selectedSkills[0] || "",
      2: selectedSkills[1] || "",
      3: selectedSkills[2] || "",
      4: selectedSkills[3] || "",
    };
    if (onSave) onSave(skillsObj);
    if (onSelect) onSelect(skillsObj);
    onClose();
  };

  const filteredSkills = useMemo(() => {
    return allSkills.filter((item) => {
      // 0. 주력 기술 필터
      if (onlyCore && !item.isCore) {
        return false;
      }
      // 1. 이름 검색 필터
      if (searchTerm.trim()) {
        const term = searchTerm.trim().toLowerCase();
        if (!stripSkillPlus(item.name).toLowerCase().includes(term)) {
          return false;
        }
      }

      // 2. 분류 필터 (물리 / 특수 / 변화)
      if (selectedCategory !== "전체") {
        if (item.category !== selectedCategory) {
          return false;
        }
      }

      // 3. 타입 필터
      if (selectedType !== "전체") {
        if (item.type !== selectedType) {
          return false;
        }
      }

      return true;
    });
  }, [allSkills, searchTerm, selectedCategory, selectedType, onlyCore]);

  const hasCategoryOrTypeFilter = selectedCategory !== "전체" || selectedType !== "전체";
  const hasActiveFilter = hasCategoryOrTypeFilter || onlyCore;

  const handleResetFilter = () => {
    setSelectedCategory("전체");
    setSelectedType("전체");
  };

  const handleResetAll = () => {
    setSearchTerm("");
    setOnlyCore(false);
    setSelectedCategory("전체");
    setSelectedType("전체");
  };

  const getGridCols = () => {
    if (!gridRef.current || typeof window === "undefined") return 1;
    const template = window.getComputedStyle(gridRef.current).gridTemplateColumns || "";
    const count = template.split(" ").filter(Boolean).length;
    return Math.max(1, count || 1);
  };

  const typeOptions = ["전체", ...ALL_TYPES];

  useKeyboardLayer(
    KEYBOARD_PRIORITY.BAG_MODAL,
    (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (isFilterOpen) {
          setIsFilterOpen(false);
          setFocusState({ zone: "searchBar", idx: 2 });
        } else {
          onClose?.();
        }
        return;
      }

      const totalSkills = filteredSkills.length;
      const cols = getGridCols();

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setFocusState((prev) => {
          if (prev.zone === "slots" || prev.zone === "searchBar" || prev.zone === "filterCat" || prev.zone === "filterType" || prev.zone === "list") {
            return { ...prev, idx: Math.max(0, prev.idx - 1) };
          }
          return prev;
        });
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setFocusState((prev) => {
          const maxByZone = {
            slots: 3,
            searchBar: 3,
            filterCat: CATEGORIES.length - 1,
            filterType: typeOptions.length - 1,
            list: Math.max(0, totalSkills - 1),
          };
          const maxIdx = maxByZone[prev.zone];
          if (maxIdx !== undefined) {
            return { ...prev, idx: Math.min(maxIdx, prev.idx + 1) };
          }
          return prev;
        });
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setFocusState((prev) => {
          if (prev.zone === "slots") return { zone: "close", idx: 0 };
          if (prev.zone === "searchBar") return { zone: "slots", idx: Math.min(3, prev.idx) };
          if (prev.zone === "filterCat") return { zone: "searchBar", idx: 2 };
          if (prev.zone === "filterType") return { zone: "filterCat", idx: 0 };
          if (prev.zone === "list") {
            if (prev.idx - cols >= 0) return { zone: "list", idx: prev.idx - cols };
            return isFilterOpen ? { zone: "filterType", idx: 0 } : { zone: "searchBar", idx: 0 };
          }
          if (prev.zone === "confirm") {
            if (totalSkills > 0) return { zone: "list", idx: totalSkills - 1 };
            return isFilterOpen ? { zone: "filterType", idx: 0 } : { zone: "searchBar", idx: 0 };
          }
          return prev;
        });
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setFocusState((prev) => {
          if (prev.zone === "close") return { zone: "slots", idx: 0 };
          if (prev.zone === "slots") return { zone: "searchBar", idx: 0 };
          if (prev.zone === "searchBar") {
            if (isFilterOpen) return { zone: "filterCat", idx: 0 };
            return totalSkills > 0 ? { zone: "list", idx: 0 } : { zone: "confirm", idx: 0 };
          }
          if (prev.zone === "filterCat") return { zone: "filterType", idx: 0 };
          if (prev.zone === "filterType") return totalSkills > 0 ? { zone: "list", idx: 0 } : { zone: "confirm", idx: 0 };
          if (prev.zone === "list") {
            if (prev.idx + cols < totalSkills) return { zone: "list", idx: prev.idx + cols };
            return { zone: "confirm", idx: 0 };
          }
          return prev;
        });
      } else if ((e.key === "Backspace" || e.key === "Delete") && focusState.zone === "slots") {
        if (selectedSkills[focusState.idx]) {
          e.preventDefault();
          handleRemoveSlot(focusState.idx);
        }
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (focusState.zone === "close") {
          onClose?.();
        } else if (focusState.zone === "slots") {
          if (selectedSkills[focusState.idx]) {
            handleRemoveSlot(focusState.idx);
          }
        } else if (focusState.zone === "searchBar") {
          if (focusState.idx === 0) searchInputRef.current?.focus();
          else if (focusState.idx === 1) setOnlyCore((prev) => !prev);
          else if (focusState.idx === 2) setIsFilterOpen((prev) => !prev);
          else if (focusState.idx === 3) handleResetAll();
        } else if (focusState.zone === "filterCat") {
          const cat = CATEGORIES[focusState.idx];
          if (cat) setSelectedCategory(cat);
        } else if (focusState.zone === "filterType") {
          const tp = typeOptions[focusState.idx];
          if (tp) setSelectedType(tp);
        } else if (focusState.zone === "list") {
          const item = filteredSkills[focusState.idx];
          if (item) handleToggleSkill(item);
        } else if (focusState.zone === "confirm") {
          handleSave();
        }
      }
    },
    true,
  );

  return (
    <ModalOverlay onClick={onClose}>
      <ModalBox onClick={(e) => e.stopPropagation()}>
        <CloseButton style={{ outline: showFocus && focusState.zone === "close" ? "2px solid #f59e0b" : "none" }} onClick={onClose} aria-label="닫기">
          ✕
        </CloseButton>

        <HeaderArea>
          <TitleRow>
            <Title>기술 선택</Title>
          </TitleRow>

          {/* 상단 선택된 4개 기술 슬롯 영역 */}
          <SlotsArea>
            <SlotsRow>
              {[0, 1, 2, 3].map((idx) => {
                const skillName = selectedSkills[idx];
                const displaySlotName = stripSkillPlus(skillName);
                const skillInfo = skillName ? allSkills.find((s) => s.name === skillName || stripSkillPlus(s.name) === displaySlotName) || skillList.search(skillName) : null;
                const skillType = skillInfo?.type || "노말";

                return (
                  <SlotCard
                    key={idx}
                    $hasSkill={Boolean(skillName)}
                    style={{ outline: showFocus && focusState.zone === "slots" && focusState.idx === idx ? "2px solid #f59e0b" : "none", outlineOffset: "2px" }}
                    onClick={() => {
                      if (skillName) handleRemoveSlot(idx);
                    }}
                    title={skillName ? `${displaySlotName} (클릭하여 슬롯에서 제외)` : `슬롯 ${idx + 1} (비어있음)`}
                  >
                    {skillName ? (
                      <>
                        <RemoveSlotBtn
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveSlot(idx);
                          }}
                          aria-label="제외"
                        >
                          ✕
                        </RemoveSlotBtn>
                        <SlotTypeIcon src={`/pokemon/img/type/${skillType}.svg`} alt={skillType} />
                        <SlotSkillName>{displaySlotName}</SlotSkillName>
                      </>
                    ) : (
                      <EmptySlotText>
                        <PlusSign>+</PlusSign>
                        <EmptySlotLabel>슬롯 {idx + 1}</EmptySlotLabel>
                      </EmptySlotText>
                    )}
                  </SlotCard>
                );
              })}
            </SlotsRow>

            {noticeMessage && <NoticeBanner>{noticeMessage}</NoticeBanner>}
          </SlotsArea>

          <SearchFilterRow>
            <SearchInputWrapper>
              <SearchInput
                ref={searchInputRef}
                type="text"
                placeholder="기술 검색"
                value={searchTerm}
                style={{ outline: showFocus && focusState.zone === "searchBar" && focusState.idx === 0 ? "2px solid #f59e0b" : "none" }}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setFocusState((prev) => (prev.zone === "list" ? { zone: "list", idx: 0 } : prev));
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    e.target.blur();
                    if (filteredSkills.length > 0) setFocusState({ zone: "list", idx: 0 });
                  }
                }}
              />
              {searchTerm && (
                <ClearSearchBtn type="button" onClick={() => setSearchTerm("")} title="검색어 지우기" aria-label="검색어 지우기">
                  ✕
                </ClearSearchBtn>
              )}
            </SearchInputWrapper>
            <CoreToggleBtn type="button" style={{ outline: showFocus && focusState.zone === "searchBar" && focusState.idx === 1 ? "2px solid #f59e0b" : "none", outlineOffset: "2px" }} $isActive={onlyCore} onClick={() => setOnlyCore((prev) => !prev)} title="채용률 10% 이상 주력 기술만 필터링합니다" aria-label={onlyCore ? "★ 주력 기술 ON" : "☆ 주력 기술"}>
              {onlyCore ? "★" : "☆"}
            </CoreToggleBtn>
            <FilterToggleBtn type="button" style={{ outline: showFocus && focusState.zone === "searchBar" && focusState.idx === 2 ? "2px solid #f59e0b" : "none", outlineOffset: "2px" }} $hasFilter={hasCategoryOrTypeFilter} onClick={() => setIsFilterOpen((prev) => !prev)}>
              필터 {isFilterOpen ? "▲" : "▼"}
            </FilterToggleBtn>
            <ResetFilterBtn type="button" style={{ outline: showFocus && focusState.zone === "searchBar" && focusState.idx === 3 ? "2px solid #f59e0b" : "none", outlineOffset: "2px" }} onClick={handleResetAll} title="검색 및 필터 초기화" aria-label="검색 및 필터 초기화">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                <path d="M3 3v5h5" />
              </svg>
            </ResetFilterBtn>
          </SearchFilterRow>

          {isFilterOpen && (
            <FilterPanel>
              <FilterSection>
                <FilterLabelRow>
                  <FilterSectionTitle>분류</FilterSectionTitle>
                </FilterLabelRow>
                <ButtonGroup>
                  {CATEGORIES.map((cat, cIdx) => (
                    <CategoryChip key={cat} type="button" style={{ outline: showFocus && focusState.zone === "filterCat" && focusState.idx === cIdx ? "2px solid #f59e0b" : "none", outlineOffset: "2px" }} $isSelected={selectedCategory === cat} $category={cat} onClick={() => setSelectedCategory(cat)}>
                      {cat === "전체" ? "전체" : `${cat}기`}
                    </CategoryChip>
                  ))}
                </ButtonGroup>
              </FilterSection>

              <FilterSection style={{ marginTop: "10px" }}>
                <FilterLabelRow>
                  <FilterSectionTitle>타입</FilterSectionTitle>
                  {false && hasActiveFilter && (
                    <ResetBtn type="button" onClick={handleResetFilter}>
                      초기화
                    </ResetBtn>
                  )}
                </FilterLabelRow>
                <TypeChipGrid>
                  <TypeChip type="button" style={{ outline: showFocus && focusState.zone === "filterType" && focusState.idx === 0 ? "2px solid #f59e0b" : "none", outlineOffset: "2px" }} $type="전체" $isSelected={selectedType === "전체"} $activeType={selectedType} onClick={() => setSelectedType("전체")}>
                    전체
                  </TypeChip>
                  {ALL_TYPES.map((type, tIdx) => (
                    <TypeChip key={type} type="button" style={{ outline: showFocus && focusState.zone === "filterType" && focusState.idx === tIdx + 1 ? "2px solid #f59e0b" : "none", outlineOffset: "2px" }} $type={type} $isSelected={selectedType === type} $activeType={selectedType} onClick={() => setSelectedType(type)}>
                      {type}
                    </TypeChip>
                  ))}
                </TypeChipGrid>
              </FilterSection>
            </FilterPanel>
          )}
        </HeaderArea>

        <ListArea>
          {filteredSkills.length === 0 ? (
            <EmptyState>조건에 맞는 기술이 없습니다.</EmptyState>
          ) : (
            <Grid ref={gridRef}>
              {filteredSkills.map((item, sIdx) => {
                const displayName = stripSkillPlus(item.name);
                const isSelected = selectedSkills.some((name) => stripSkillPlus(name) === displayName);
                const isClickable = item.isImplemented;
                const isFocused = focusState.zone === "list" && focusState.idx === sIdx;

                const descText = item.originText || item.text;
                const isOnlyPriority = isOnlyPrioritySkillText(descText);

                let tooltip = "";
                if (!item.isImplemented) {
                  tooltip = `${displayName} (미구현 기술로 선택할 수 없습니다)`;
                } else if (isSelected) {
                  tooltip = `${displayName} (클릭하여 슬롯에서 제외)`;
                } else {
                  tooltip = isOnlyPriority || !descText ? displayName : `${displayName}: ${descText}`;
                }

                return (
                  <SkillCard
                    key={item.name}
                    ref={isFocused ? (el) => el?.scrollIntoView?.({ block: "nearest" }) : undefined}
                    style={{ outline: showFocus && isFocused ? "2px solid #f59e0b" : "none", outlineOffset: "2px" }}
                    $isImplemented={item.isImplemented}
                    $isSelected={isSelected}
                    onClick={() => handleToggleSkill(item)}
                    title={tooltip}
                  >
                    <TypeIconWrapper>
                      <img src={`/pokemon/img/type/${item.type}.svg`} alt={item.type} style={{ width: "26px", height: "26px", borderRadius: "4px" }} />
                    </TypeIconWrapper>

                    <InfoCol>
                      <NameRow>
                        <SkillName $isImplemented={item.isImplemented}>{displayName}</SkillName>

                        <TypeBadge>{item.type}</TypeBadge>

                        <CategoryBadge $category={item.category}>{item.category}</CategoryBadge>
                        {item.isCore && <Badge $type="core">★</Badge>}

                        {!item.isImplemented && <Badge $type="unimplemented">미구현</Badge>}
                      </NameRow>

                      <StatRow>
                        <span>
                          위력 <strong>{item.power}</strong>
                        </span>
                        <StatDivider>•</StatDivider>
                        <span>
                          명중 <strong>{item.accur}</strong>
                        </span>
                        <StatDivider>•</StatDivider>
                        <span>
                          PP <strong>{item.pp}</strong>
                        </span>
                        {item.prior !== undefined && item.prior !== 0 && (
                          <>
                            <StatDivider>•</StatDivider>
                            <span>
                              우선도 <strong>{typeof item.prior === "number" ? (item.prior > 0 ? `+${item.prior}` : item.prior) : item.prior === "change" ? "조건부(+1)" : item.prior}</strong>
                            </span>
                          </>
                        )}
                      </StatRow>

                      {!isOnlyPriority && descText && (
                        <SkillDesc $isImplemented={item.isImplemented}>{descText}</SkillDesc>
                      )}
                    </InfoCol>
                  </SkillCard>
                );
              })}
            </Grid>
          )}
        </ListArea>

        <ModalFooter>
          <ConfirmButton type="button" style={{ outline: showFocus && focusState.zone === "confirm" ? "2px solid #fde047" : "none", outlineOffset: "2px" }} disabled={selectedCount < 4} onClick={handleSave}>
            기술 선택 완료
          </ConfirmButton>
        </ModalFooter>
      </ModalBox>
    </ModalOverlay>
  );
};

export default SkillSearchModal;

const ModalOverlay = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background: rgba(0, 0, 0, 0.5);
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
  padding: 16px 14px;
  width: 92vw;
  max-width: 580px;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
  color: #333;
  box-sizing: border-box;
  overflow: hidden;

  @media (max-width: 480px) {
    padding: 14px 10px;
    width: 95vw;
    height: 85vh;
    height: 85dvh;
    min-height: 85vh;
    min-height: 85dvh;
    max-height: 85vh;
    max-height: 85dvh;
  }
`;

const CloseButton = styled.button`
  position: absolute;
  top: 14px;
  right: 14px;
  background: transparent;
  border: none;
  font-size: 1.3rem;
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

const HeaderArea = styled.div`
  display: flex;
  flex-direction: column;
  margin-bottom: 8px;
  text-align: left;
  flex-shrink: 0;
`;

const TitleRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
`;

const Title = styled.h3`
  margin: 0;
  font-size: 1.2rem;
  color: #222;
  display: flex;
  align-items: center;
  gap: 8px;
`;

const SlotsArea = styled.div`
  background: #f8f9fa;
  border: 1px solid #e9ecef;
  border-radius: 10px;
  padding: 10px 10px 8px 10px;
  margin-bottom: 10px;
`;

const SlotsHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
`;

const SlotsTitle = styled.div`
  font-size: 0.88rem;
  font-weight: bold;
  color: #333;
  display: flex;
  align-items: center;
  gap: 6px;
`;

const CountBadge = styled.span`
  background: #4caf50;
  color: white;
  font-size: 0.72rem;
  padding: 1px 6px;
  border-radius: 10px;
  font-weight: bold;
`;

const SlotsSubText = styled.span`
  font-size: 0.72rem;
  color: #888;
`;

const SlotsRow = styled.div`
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
`;

const SlotCard = styled.div`
  position: relative;
  height: 52px;
  background: ${({ $hasSkill }) => ($hasSkill ? "#ffffff" : "#f1f3f5")};
  border: ${({ $hasSkill }) => ($hasSkill ? "1.5px solid #4caf50" : "1.5px dashed #ced4da")};
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  cursor: pointer;
  padding: 4px;
  box-sizing: border-box;
  overflow: hidden;
  transition: all 0.2s;

  &:hover {
    ${({ $hasSkill }) => ($hasSkill ? "border-color: #f44336; background: #fff5f5;" : "border-color: #adb5bd;")}
  }
`;

const RemoveSlotBtn = styled.button`
  position: absolute;
  top: 2px;
  right: 2px;
  width: 15px;
  height: 15px;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.45);
  color: white;
  border: none;
  font-size: 9px;
  line-height: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  padding: 0;
  transition: background 0.2s;

  &:hover {
    background: #f44336;
  }
`;

const SlotTypeIcon = styled.img`
  width: 15px;
  height: 15px;
  border-radius: 3px;
  margin-bottom: 2px;
`;

const SlotSkillName = styled.span`
  font-size: 0.68rem;
  font-weight: bold;
  color: #333;
  width: 100%;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  padding: 0 2px;
  box-sizing: border-box;
`;

const EmptySlotText = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #adb5bd;
`;

const PlusSign = styled.span`
  font-size: 0.9rem;
  font-weight: bold;
  line-height: 1;
`;

const EmptySlotLabel = styled.span`
  font-size: 0.62rem;
  margin-top: 2px;
`;

const NoticeBanner = styled.div`
  margin-top: 6px;
  padding: 5px 8px;
  background: #fff3cd;
  color: #856404;
  border: 1px solid #ffeeba;
  border-radius: 6px;
  font-size: 0.75rem;
  text-align: center;
`;

const SearchFilterRow = styled.div`
  display: flex;
  gap: 6px;
  align-items: center;
  width: 100%;
  box-sizing: border-box;

  @media (max-width: 480px) {
    gap: 4px;
  }
`;

const SearchInputWrapper = styled.div`
  position: relative;
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  align-items: center;
`;

const SearchInput = styled.input`
  width: 100%;
  padding: 9px 30px 9px 12px;
  border: 1px solid #ddd;
  border-radius: 8px;
  font-size: 0.92rem;
  outline: none;
  transition: border-color 0.2s;
  box-sizing: border-box;

  &:focus {
    border-color: #4caf50;
    box-shadow: 0 0 0 2px rgba(76, 175, 80, 0.2);
  }

  @media (max-width: 480px) {
    padding: 7px 26px 7px 8px;
    font-size: 0.82rem;
  }
`;

const ClearSearchBtn = styled.button`
  position: absolute;
  right: 6px;
  background: none;
  border: none;
  color: #999;
  font-size: 0.9rem;
  cursor: pointer;
  padding: 4px;
  display: flex;
  align-items: center;
  justify-content: center;

  &:hover {
    color: #666;
  }
`;

const CoreToggleBtn = styled.button`
  flex-shrink: 0;
  padding: 9px 12px;
  border-radius: 8px;
  border: 1px solid ${({ $isActive }) => ($isActive ? "#f59e0b" : "#ddd")};
  background-color: ${({ $isActive }) => ($isActive ? "#fffbeb" : "#fff")};
  color: ${({ $isActive }) => ($isActive ? "#b45309" : "#666")};
  font-weight: bold;
  font-size: 0.85rem;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s;

  &:hover {
    background-color: ${({ $isActive }) => ($isActive ? "#fef3c7" : "#f5f5f5")};
  }

  @media (max-width: 480px) {
    padding: 7px 8px;
    font-size: 0.8rem;
  }
`;

const FilterToggleBtn = styled.button`
  flex-shrink: 0;
  padding: 9px 12px;
  border-radius: 8px;
  border: 1px solid ${({ $hasFilter }) => ($hasFilter ? "#4caf50" : "#ddd")};
  background-color: ${({ $hasFilter }) => ($hasFilter ? "#e8f5e9" : "#fff")};
  color: ${({ $hasFilter }) => ($hasFilter ? "#2e7d32" : "#555")};
  font-weight: bold;
  font-size: 0.85rem;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s;

  &:hover {
    background-color: ${({ $hasFilter }) => ($hasFilter ? "#c8e6c9" : "#f5f5f5")};
  }

  @media (max-width: 480px) {
    padding: 7px 8px;
    font-size: 0.8rem;
  }
`;

const ResetFilterBtn = styled.button`
  display: flex;
  justify-content: center;
  align-items: center;
  background-color: #fff;
  border: 1px solid #ccc;
  border-radius: 4px;
  width: 36px;
  height: 36px;
  cursor: pointer;
  color: #555;
  padding: 0;
  flex-shrink: 0;
  box-sizing: border-box;
  transition: background-color 0.15s;

  &:hover {
    background-color: #f5f5f5;
  }

  @media (max-width: 480px) {
    width: 32px;
    height: 32px;
  }
`;

const FilterPanel = styled.div`
  margin-top: 8px;
  padding: 8px 10px;
  background-color: #f9f9f9;
  border-radius: 8px;
  border: 1px solid #eee;
  max-height: 230px;
  overflow-y: auto;

  &::-webkit-scrollbar {
    width: 4px;
  }
  &::-webkit-scrollbar-thumb {
    background: #ccc;
    border-radius: 2px;
  }
`;

const FilterSection = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const FilterLabelRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
`;

const FilterSectionTitle = styled.span`
  font-size: 0.78rem;
  font-weight: bold;
  color: #666;
`;

const ResetBtn = styled.button`
  background: none;
  border: none;
  font-size: 0.72rem;
  color: #d32f2f;
  cursor: pointer;
  padding: 0;
  text-decoration: underline;
`;

const ButtonGroup = styled.div`
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
`;

const CategoryChip = styled.button`
  padding: 4px 10px;
  font-size: 0.8rem;
  border-radius: 14px;
  border: 1px solid
    ${({ $isSelected, $category }) => {
      if (!$isSelected) return "#ddd";
      if ($category === "물리") return "#c62828";
      if ($category === "특수") return "#1565c0";
      if ($category === "변화") return "#455a64";
      return "#4caf50";
    }};
  background-color: ${({ $isSelected, $category }) => {
    if (!$isSelected) return "#fff";
    if ($category === "물리") return "#ffebee";
    if ($category === "특수") return "#e3f2fd";
    if ($category === "변화") return "#eceff1";
    return "#e8f5e9";
  }};
  color: ${({ $isSelected, $category }) => {
    if (!$isSelected) return "#666";
    if ($category === "물리") return "#c62828";
    if ($category === "특수") return "#1565c0";
    if ($category === "변화") return "#37474f";
    return "#2e7d32";
  }};
  font-weight: ${({ $isSelected }) => ($isSelected ? "bold" : "normal")};
  cursor: pointer;
  transition: all 0.15s;

  &:hover {
    background-color: #f0f0f0;
  }
`;

const TypeChipGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 5px;

  @media (max-width: 480px) {
    grid-template-columns: repeat(5, 1fr);
    gap: 4px;
  }
`;

const TypeChip = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 28px;
  box-sizing: border-box;
  font-size: 0.76rem;
  border-radius: 6px;
  border: 1px solid
    ${({ $isSelected, $type }) => {
      if ($isSelected) return "#222";
      if ($type === "전체") return "#ddd";
      return "transparent";
    }};
  background-color: ${({ $isSelected, $type }) => {
    if ($type === "전체") {
      return $isSelected ? "#374151" : "#f1f3f5";
    }
    return TYPE_COLORS[$type] || "#A0A29F";
  }};
  color: ${({ $isSelected, $type }) => {
    if ($type === "전체") {
      return $isSelected ? "#ffffff" : "#495057";
    }
    return "#ffffff";
  }};
  font-weight: ${({ $isSelected }) => ($isSelected ? "bold" : "600")};
  text-shadow: ${({ $type }) => ($type === "전체" ? "none" : "0 1px 2px rgba(0, 0, 0, 0.25)")};
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease-in-out;
  opacity: ${({ $isSelected, $activeType }) => {
    if ($isSelected) return 1;
    if ($activeType === "전체") return 0.85;
    return 0.38;
  }};
  box-shadow: ${({ $isSelected }) => ($isSelected ? "0 0 0 2px #222" : "none")};
  transform: ${({ $isSelected }) => ($isSelected ? "scale(1.02)" : "scale(1)")};

  &:hover {
    opacity: 1;
  }

  @media (max-width: 480px) {
    height: 26px;
    font-size: 0.72rem;
    padding: 0;
  }
`;

const ListArea = styled.div`
  flex: 1;
  overflow-y: auto;
  padding: 4px 4px 4px 2px;
  min-height: 0;

  &::-webkit-scrollbar {
    width: 6px;
  }
  &::-webkit-scrollbar-thumb {
    background: #ccc;
    border-radius: 3px;
  }
`;

const EmptyState = styled.div`
  padding: 40px 0;
  color: #888;
  font-size: 0.95rem;
`;

const Grid = styled.div`
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 3px 0;
`;

const SkillCard = styled.div`
  display: flex;
  align-items: center;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1.5px solid
    ${({ $isSelected, $isImplemented }) => {
      if (!$isImplemented) return "#e0e0e0";
      if ($isSelected) return "#4caf50";
      return "#eee";
    }};
  background-color: ${({ $isSelected, $isImplemented }) => {
    if (!$isImplemented) return "#f8f9fa";
    if ($isSelected) return "#f1f8e9";
    return "#ffffff";
  }};
  cursor: ${({ $isImplemented }) => ($isImplemented ? "pointer" : "not-allowed")};
  opacity: ${({ $isImplemented }) => ($isImplemented ? 1 : 0.6)};
  transition: all 0.15s ease-in-out;
  text-align: left;
  user-select: none;

  ${({ $isImplemented }) =>
    $isImplemented &&
    `
    &:hover {
      transform: translateY(-1px);
      box-shadow: 0 3px 8px rgba(0, 0, 0, 0.08);
      border-color: #4caf50;
    }
  `}
`;

const TypeIconWrapper = styled.div`
  flex: 0 0 30px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 10px;
`;

const InfoCol = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
`;

const NameRow = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
`;

const SkillName = styled.span`
  font-size: 0.95rem;
  font-weight: bold;
  color: ${({ $isImplemented }) => ($isImplemented ? "#222" : "#888")};
`;

const TypeBadge = styled.span`
  font-size: 0.72rem;
  padding: 2px 6px;
  border-radius: 4px;
  background-color: #f0f0f0;
  color: #555;
  font-weight: bold;
`;

const CategoryBadge = styled.span`
  font-size: 0.72rem;
  padding: 2px 6px;
  border-radius: 4px;
  font-weight: bold;
  color: ${({ $category }) => {
    if ($category === "물리") return "#c62828";
    if ($category === "특수") return "#1565c0";
    return "#37474f";
  }};
  background-color: ${({ $category }) => {
    if ($category === "물리") return "#ffebee";
    if ($category === "특수") return "#e3f2fd";
    return "#eceff1";
  }};
`;

const Badge = styled.span`
  font-size: 0.7rem;
  padding: 2px 6px;
  border-radius: 4px;
  font-weight: bold;
  color: white;
  background-color: ${({ $type }) => {
    if ($type === "equipped") return "#2e7d32";
    if ($type === "ready") return "#4caf50";
    if ($type === "core") return "#d97706";
    return "#9e9e9e";
  }};
`;

const StatRow = styled.div`
  font-size: 0.78rem;
  color: #666;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;

  strong {
    color: #333;
  }
`;

const StatDivider = styled.span`
  color: #ccc;
  font-size: 0.7rem;
`;

const SkillDesc = styled.span`
  font-size: 0.78rem;
  color: ${({ $isImplemented }) => ($isImplemented ? "#666" : "#aaa")};
  line-height: 1.35;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
`;

const ModalFooter = styled.div`
  margin-top: 10px;
  display: flex;
  justify-content: center;
  flex-shrink: 0;
`;

const ConfirmButton = styled.button`
  width: 100%;
  padding: 10px 0;
  font-size: 1rem;
  font-weight: bold;
  border: none;
  border-radius: 8px;
  cursor: ${({ disabled }) => (disabled ? "not-allowed" : "pointer")};
  background: ${({ disabled }) => (disabled ? "#ccc" : "#4caf50")};
  color: white;
  transition: all 0.2s;

  &:hover {
    ${({ disabled }) => !disabled && "background: #43a047; box-shadow: 0 4px 12px rgba(76, 175, 80, 0.25);"}
  }
`;
