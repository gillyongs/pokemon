import React, { useMemo, useState } from "react";
import styled from "styled-components";
import { getAllSkillSearch } from "../../../../entity/Skill/skillList";
import { ALL_POKEMON_TYPES as ALL_TYPES, TYPE_COLORS } from "../../../../entity/TypeData";
import { ButtonGroup as FooterButtonGroup, ActionButton } from "./selectStyles";
import { KEYBOARD_PRIORITY, useKeyboardFocus, useKeyboardLayer } from "../../../../util/useKeyboardLayer";
import VirtualKeyboardModal from "../../common/VirtualKeyboardModal";

const CATEGORIES = ["전체", "물리", "특수", "변화"];
const STYPE_LABEL = { atk: "물리", catk: "특수", natk: "변화", buf: "변화" };
const getNumericPower = (power) => (typeof power === "number" && Number.isFinite(power) ? power : 0);

const AugmentAllSkillModal = ({ activePokemon, initialSelectedSkillName = null, candidates: customCandidates = null, title = "기술 선택", readOnly = false, emptyMessage = "조건에 맞는 기술이 없습니다.", onConfirm, onClose }) => {
  const showFocus = useKeyboardFocus();
  const [searchTerm, setSearchTerm] = useState("");
  const [isSearchKeyboardOpen, setIsSearchKeyboardOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("전체");
  const [selectedType, setSelectedType] = useState("전체");
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [sortByPower, setSortByPower] = useState(false);
  const [onlyPriority, setOnlyPriority] = useState(false);
  const [selectedSkillName, setSelectedSkillName] = useState(initialSelectedSkillName);
  const [focusState, setFocusState] = useState({ zone: "list", idx: 0 }); // zone: "list" | "back" | "confirm"

  const candidates = useMemo(() => (Array.isArray(customCandidates) ? customCandidates : getAllSkillSearch()), [customCandidates]);
  const equippedNames = useMemo(() => {
    const names = new Set();
    [1, 2, 3, 4].forEach((slot) => {
      const name = activePokemon?.skill?.[slot]?.name;
      if (name) names.add(name);
    });
    return names;
  }, [activePokemon]);

  const filteredSkills = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const list = candidates.filter((skill) => {
      if (!readOnly && equippedNames.has(skill.name)) return false;
      if (!customCandidates && activePokemon?.item === "돌격조끼" && (skill.stype === "natk" || skill.stype === "buf")) return false;
      if (term && !skill.name.toLowerCase().includes(term)) return false;
      const category = STYPE_LABEL[skill.stype] || "변화";
      if (selectedCategory !== "전체" && category !== selectedCategory) return false;
      if (selectedType !== "전체" && skill.type !== selectedType) return false;
      if (onlyPriority && !((skill.stype === "atk" || skill.stype === "catk") && Number(skill.prior) >= 1)) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortByPower) {
        const diff = getNumericPower(b.power) - getNumericPower(a.power);
        if (diff !== 0) return diff;
      }
      return a.name.localeCompare(b.name, "ko");
    });
  }, [candidates, equippedNames, readOnly, customCandidates, activePokemon?.item, searchTerm, selectedCategory, selectedType, onlyPriority, sortByPower]);

  const hasFilter = selectedCategory !== "전체" || selectedType !== "전체" || onlyPriority;

  const handleReset = () => {
    setSearchTerm("");
    setSelectedCategory("전체");
    setSelectedType("전체");
    setSortByPower(false);
    setOnlyPriority(false);
  };

  useKeyboardLayer(
    KEYBOARD_PRIORITY.AUGMENT_SELECT_MODAL + 5,
    (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose?.();
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setFocusState((prev) => {
          if (prev.zone === "confirm") return { zone: "back", idx: 0 };
          if (prev.zone === "list" && prev.idx > 0) return { zone: "list", idx: prev.idx - 1 };
          return prev;
        });
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setFocusState((prev) => {
          if (prev.zone === "back") return { zone: "confirm", idx: 0 };
          if (prev.zone === "list" && prev.idx + 1 < filteredSkills.length) return { zone: "list", idx: prev.idx + 1 };
          return prev;
        });
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setFocusState((prev) => {
          if (prev.zone === "back" || prev.zone === "confirm") {
            return { zone: "list", idx: Math.max(0, filteredSkills.length - 1) };
          }
          if (prev.zone === "list" && prev.idx > 0) return { zone: "list", idx: Math.max(0, prev.idx - 2) };
          return prev;
        });
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setFocusState((prev) => {
          if (prev.zone === "list") {
            if (prev.idx + 2 < filteredSkills.length) return { zone: "list", idx: prev.idx + 2 };
            return { zone: selectedSkillName ? "confirm" : "back", idx: 0 };
          }
          return prev;
        });
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (focusState.zone === "back") {
          onClose?.();
        } else if (focusState.zone === "confirm") {
          if (selectedSkillName) onConfirm(selectedSkillName);
        } else if (focusState.zone === "list") {
          const sk = filteredSkills[focusState.idx];
          if (sk) {
            setSelectedSkillName(sk.name);
            setFocusState({ zone: "confirm", idx: 0 });
          }
        }
      }
    },
    true,
  );

  return (
    <ModalOverlay onClick={onClose}>
      <ModalBox data-autotest="all-skill-modal" onClick={(e) => e.stopPropagation()}>
        <CloseButton type="button" onClick={onClose} aria-label="닫기">
          ✕
        </CloseButton>

        <HeaderArea>
          <Title>{title}</Title>

          <SearchFilterRow>
            <SearchInputWrapper>
              <SearchInput
                type="text"
                readOnly
                inputMode="none"
                placeholder="기술 검색"
                value={searchTerm}
                style={{ cursor: "pointer" }}
                onClick={(e) => {
                  e.stopPropagation();
                  setIsSearchKeyboardOpen(true);
                }}
              />
              {searchTerm && (
                <ClearSearchBtn type="button" onClick={() => setSearchTerm("")} aria-label="검색어 지우기">
                  ✕
                </ClearSearchBtn>
              )}
            </SearchInputWrapper>
            <FilterToggleBtn type="button" $hasFilter={hasFilter} onClick={() => setIsFilterOpen((prev) => !prev)}>
              필터 {isFilterOpen ? "▲" : "▼"}
            </FilterToggleBtn>
            <SortToggleBtn type="button" onClick={() => setSortByPower((prev) => !prev)}>
              {sortByPower ? "위력 순" : "이름 순"}
            </SortToggleBtn>
            <ResetFilterBtn type="button" onClick={handleReset} title="검색 및 필터 초기화" aria-label="검색 및 필터 초기화">
              ↺
            </ResetFilterBtn>
          </SearchFilterRow>

          {isFilterOpen && (
            <FilterPanel>
              <FilterSection>
                <FilterSectionTitle>분류</FilterSectionTitle>
                <ButtonGroup>
                  {CATEGORIES.map((cat) => (
                    <CategoryChip key={cat} type="button" $isSelected={selectedCategory === cat} $category={cat} onClick={() => setSelectedCategory(cat)}>
                      {cat === "전체" ? "전체" : `${cat}기`}
                    </CategoryChip>
                  ))}
                </ButtonGroup>
              </FilterSection>

              <FilterSection style={{ marginTop: "10px" }}>
                <FilterSectionTitle>타입</FilterSectionTitle>
                <TypeChipGrid>
                  <TypeChip type="button" $type="전체" $isSelected={selectedType === "전체"} $activeType={selectedType} onClick={() => setSelectedType("전체")}>
                    전체
                  </TypeChip>
                  {ALL_TYPES.map((type) => (
                    <TypeChip key={type} type="button" $type={type} $isSelected={selectedType === type} $activeType={selectedType} onClick={() => setSelectedType(type)}>
                      {type}
                    </TypeChip>
                  ))}
                </TypeChipGrid>
              </FilterSection>

              <PriorityFilterRow>
                <PriorityCheckboxLabel>
                  <input type="checkbox" checked={onlyPriority} onChange={(e) => setOnlyPriority(e.target.checked)} />
                  <span>선공기</span>
                </PriorityCheckboxLabel>
              </PriorityFilterRow>
            </FilterPanel>
          )}
        </HeaderArea>

        <ListArea>
          {filteredSkills.length === 0 ? (
            <EmptyState>{emptyMessage}</EmptyState>
          ) : (
            <Grid>
              {filteredSkills.map((skill, idx) => {
                const category = STYPE_LABEL[skill.stype] || "변화";
                const isSelected = selectedSkillName === skill.name;
                const isFocused = showFocus && focusState.zone === "list" && focusState.idx === idx;
                const descText = skill.text || skill.originText || "";

                return (
                  <SkillCard data-autotest="sub-option" key={skill.name} $isSelected={!readOnly && isSelected} $isFocused={isFocused} onClick={readOnly ? undefined : () => setSelectedSkillName(skill.name)} title={descText || skill.name}>
                    <TypeIconWrapper>
                      <img src={`/pokemon/img/type/${skill.type}.svg`} alt={skill.type} style={{ width: "26px", height: "26px", borderRadius: "4px" }} />
                    </TypeIconWrapper>
                    <InfoCol>
                      <NameRow>
                        <SkillName>{skill.name}</SkillName>
                        <TypeBadge>{skill.type}</TypeBadge>
                        <CategoryBadge $category={category}>{category}</CategoryBadge>
                      </NameRow>
                      <MetaRow>
                        <span>위력: {skill.power ?? "-"}</span>
                        <span>명중: {skill.accur ?? "-"}</span>
                        <span>PP: {skill.pp ?? "-"}</span>
                      </MetaRow>
                      {descText && <DescText>{descText}</DescText>}
                    </InfoCol>
                  </SkillCard>
                );
              })}
            </Grid>
          )}
        </ListArea>

        <FooterBar>
          <FooterButtonGroup style={{ paddingTop: 0 }}>
            <ActionButton type="button" $variant="back" $isFocused={showFocus && focusState.zone === "back"} onClick={onClose}>
              {readOnly ? "닫기" : "되돌아가기"}
            </ActionButton>
            {!readOnly && (
              <ActionButton type="button" data-autotest="sub-confirm" $variant="confirm" $isFocused={showFocus && focusState.zone === "confirm"} disabled={!selectedSkillName} onClick={() => selectedSkillName && onConfirm(selectedSkillName)}>
                선택
              </ActionButton>
            )}
          </FooterButtonGroup>
        </FooterBar>
      </ModalBox>
      <VirtualKeyboardModal
        isOpen={isSearchKeyboardOpen}
        value={searchTerm}
        placeholder="기술 검색"
        onChange={setSearchTerm}
        onClose={() => setIsSearchKeyboardOpen(false)}
      />
    </ModalOverlay>
  );
};

export default AugmentAllSkillModal;

const ModalOverlay = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background: rgba(8, 12, 24, 0.78);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10020;
  padding: 16px;
  box-sizing: border-box;
`;

const ModalBox = styled.div`
  position: relative;
  width: min(860px, 95vw);
  height: 68vh;
  min-height: 68vh;
  max-height: 68vh;
  background: linear-gradient(180deg, #1b2438 0%, #111827 100%);
  border: 1px solid rgba(148, 163, 184, 0.28);
  border-radius: 16px;
  color: #f8fafc;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
`;

const CloseButton = styled.button`
  position: absolute;
  top: 14px;
  right: 16px;
  background: transparent;
  border: none;
  color: #94a3b8;
  font-size: 18px;
  cursor: pointer;
  &:hover {
    color: #fff;
  }
`;

const HeaderArea = styled.div`
  padding: 18px 20px 12px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.16);
`;

const Title = styled.h3`
  margin: 0;
  font-size: 18px;
  font-weight: 700;
`;

const SearchFilterRow = styled.div`
  display: flex;
  gap: 8px;
  margin-top: 12px;
  align-items: center;
`;

const SearchInputWrapper = styled.div`
  position: relative;
  flex: 1;
  max-width: 44%;
  min-width: 120px;
`;

const SearchInput = styled.input`
  width: 100%;
  box-sizing: border-box;
  padding: 8px 30px 8px 10px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.25);
  background: rgba(15, 23, 42, 0.85);
  color: #f8fafc;
  font-size: 13px;
  outline: none;
  &:focus {
    border-color: #60a5fa;
  }
`;

const ClearSearchBtn = styled.button`
  position: absolute;
  right: 8px;
  top: 50%;
  transform: translateY(-50%);
  background: transparent;
  border: none;
  color: #94a3b8;
  cursor: pointer;
  font-size: 13px;
`;

const FilterToggleBtn = styled.button`
  height: 36px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid ${(p) => (p.$hasFilter ? "#60a5fa" : "rgba(148, 163, 184, 0.25)")};
  background: ${(p) => (p.$hasFilter ? "rgba(59, 130, 246, 0.2)" : "rgba(15, 23, 42, 0.85)")};
  color: #e2e8f0;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
`;

const SortToggleBtn = styled.button`
  height: 36px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.25);
  background: rgba(15, 23, 42, 0.85);
  color: #e2e8f0;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
`;

const ResetFilterBtn = styled.button`
  width: 36px;
  height: 36px;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.25);
  background: rgba(15, 23, 42, 0.85);
  color: #cbd5e1;
  font-size: 15px;
  cursor: pointer;
`;

const FilterPanel = styled.div`
  width: 100%;
  max-height: 115px;
  overflow-y: auto;
  box-sizing: border-box;
  margin-top: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.16);
`;

const PriorityFilterRow = styled.div`
  margin-top: 8px;
  display: flex;
  align-items: center;
`;

const PriorityCheckboxLabel = styled.label`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: #e2e8f0;
  cursor: pointer;
  user-select: none;
  input {
    cursor: pointer;
    accent-color: #3b82f6;
  }
`;

const FilterSection = styled.div``;

const FilterSectionTitle = styled.div`
  font-size: 12px;
  font-weight: 700;
  color: #94a3b8;
  margin-bottom: 6px;
`;

const ButtonGroup = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
`;

const CategoryChip = styled.button`
  padding: 5px 10px;
  border-radius: 6px;
  border: 1px solid ${(p) => (p.$isSelected ? "#60a5fa" : "rgba(148, 163, 184, 0.25)")};
  background: ${(p) => (p.$isSelected ? "rgba(59, 130, 246, 0.28)" : "rgba(30, 41, 59, 0.7)")};
  color: #f8fafc;
  font-size: 12px;
  cursor: pointer;
`;

const TypeChipGrid = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
`;

const TypeChip = styled.button`
  padding: 4px 9px;
  border-radius: 6px;
  border: 1px solid ${(p) => (p.$isSelected ? "#fff" : "rgba(148, 163, 184, 0.2)")};
  background: ${(p) => (p.$isSelected ? TYPE_COLORS?.[p.$type] || "#475569" : "rgba(30, 41, 59, 0.7)")};
  color: #fff;
  font-size: 12px;
  cursor: pointer;
`;

const ListArea = styled.div`
  flex: 1;
  overflow-y: auto;
  padding: 14px 20px;
`;

const EmptyState = styled.div`
  text-align: center;
  color: #94a3b8;
  padding: 40px 0;
  font-size: 14px;
`;

const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 10px;
`;

const SkillCard = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid ${(p) => (p.$isSelected ? "#60a5fa" : "rgba(148, 163, 184, 0.2)")};
  background: ${(p) => (p.$isSelected ? "rgba(59, 130, 246, 0.22)" : "rgba(30, 41, 59, 0.65)")};
  opacity: ${(p) => (p.$disabled ? 0.45 : 1)};
  cursor: ${(p) => (p.$disabled ? "not-allowed" : "pointer")};
  transition:
    border-color 0.15s ease,
    background 0.15s ease;
  outline: ${(p) => (p.$isFocused ? "2px solid #fde047" : "none")};
  outline-offset: 2px;
  &:hover {
    border-color: ${(p) => (p.$disabled ? "rgba(148, 163, 184, 0.2)" : "#93c5fd")};
  }
`;

const TypeIconWrapper = styled.div`
  flex-shrink: 0;
  padding-top: 2px;
`;

const InfoCol = styled.div`
  flex: 1;
  min-width: 0;
`;

const NameRow = styled.div`
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
`;

const SkillName = styled.span`
  font-weight: 700;
  font-size: 14px;
  color: #f8fafc;
`;

const TypeBadge = styled.span`
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 4px;
  background: rgba(148, 163, 184, 0.2);
  color: #e2e8f0;
`;

const CategoryBadge = styled.span`
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 4px;
  background: ${(p) => (p.$category === "물리" ? "rgba(239, 68, 68, 0.22)" : p.$category === "특수" ? "rgba(59, 130, 246, 0.22)" : "rgba(148, 163, 184, 0.22)")};
  color: #e2e8f0;
`;

const MetaRow = styled.div`
  display: flex;
  gap: 10px;
  margin-top: 4px;
  font-size: 12px;
  color: #94a3b8;
`;

const DescText = styled.div`
  margin-top: 4px;
  font-size: 11px;
  color: #cbd5e1;
  line-height: 1.4;
  word-break: keep-all;
  overflow-wrap: anywhere;
`;

const FooterBar = styled.div`
  padding: 12px 20px 14px;
  border-top: 1px solid rgba(148, 163, 184, 0.16);
  background: rgba(15, 23, 42, 0.65);
`;
