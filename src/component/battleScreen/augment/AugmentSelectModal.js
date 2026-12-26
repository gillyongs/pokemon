import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import styled, { keyframes } from "styled-components";
import { AugmentIcon, getAugmentCustomColor, getSkillAugmentTypeColor, hexToRgba, renderSkillTypeAccentedText } from "./AugmentIcon";
import { PERM_BUFF_GRANTING_AUGMENTS, BUFF_GRANTING_AUGMENTS } from "./augmentPreviewConstants";
import { AUGMENT_LIST, getAugmentSelDesc, AUGMENT_TYPE, getAugmentType, isPermanentAugment, isLinkageAugment, isReplacementAugment, isSkillAugment, isUltimateSkillAugment, isBattleAugment, isBuffAugment, isItemAugment, isShopAugment, isExclusiveAugment, getAugmentSynergyInfo, getAugmentTopRightBadge, TOP_RIGHT_BADGE_STYLES, getMaxAugmentSlots, getNormalAugmentCount, isAugmentSlotsFull, getBlockedAugmentIdsForPokemon, getSingleOnceSpecialAttackSkills } from "../../../entity/Augment/AugmentData";
import { deleted_augment } from "../../../entity/Augment/deleted_augments_backup";
import { isMaxMoveAugment } from "../../../entity/Skill/DymaxMove";
import { isZMoveAugment } from "../../../entity/Skill/ZMove";
import { rollTeamAugments, getAugmentWeight, isActiveOnlyCategoryAugment } from "../../../entity/Augment/util/augmentRoll";
import { getEligibleAugmentsFromPool } from "../../../entity/Augment/util/augmentRules";
import AugmentPoolSelectView from "./select/AugmentPoolSelectView";
import { isBattlePlayerActive } from "../../../entity/Augment/util/augmentUtils";
import { testmode, testValue, subscribeTestMode } from "../../../config/testMode";
import sampleList from "../../../entity/Pokemon/pokemonSampleList";
import TradeInfoModal from "../TradeInfoModal";
import ShopModal from "../ShopModal";
import AugmentStatusModal from "./AugmentStatusModal";
import AugmentPokemonPreviewModal from "./AugmentPokemonPreviewModal";
import AugmentSynergyPreviewModal from "./AugmentSynergyPreviewModal";
import AugmentGrantPreviewModal from "./AugmentGrantPreviewModal";
import AugmentNoUnfairMissPreviewModal from "./AugmentNoUnfairMissPreviewModal";
import AugmentSwordEnhanceView from "./select/AugmentSwordEnhanceView";
import AugmentArcaneShadeSwordView from "./select/AugmentArcaneShadeSwordView";
import AugmentStarforceView from "./select/AugmentStarforceView";
import AugmentCubeView from "./select/AugmentCubeView";
import AugmentPowerOfKingView from "./select/AugmentPowerOfKingView";
import AugmentRevolutionView from "./select/AugmentRevolutionView";
import AugmentJeabongchimView from "./select/AugmentJeabongchimView";
import AugmentThreeThousandYearsView from "./select/AugmentThreeThousandYearsView";
import AugmentNinjaAppearedView from "./select/AugmentNinjaAppearedView";
import AugmentSoulDiceView from "./select/AugmentSoulDiceView";
import AugmentRouletteView from "./select/AugmentRouletteView";
import AugmentSkillSelectView from "./select/AugmentSkillSelectView";
import AugmentAllSkillModal from "./select/AugmentAllSkillModal";
import AugmentSwitchSelectView from "./select/AugmentSwitchSelectView";
import AugmentAllySelectView from "./select/AugmentAllySelectView";
import AugmentTypeSelectView from "./select/AugmentTypeSelectView";
import AugmentQuizView from "./select/AugmentQuizView";
import AugmentMontyHallView from "./select/AugmentMontyHallView";
import AugmentScoutView from "./select/AugmentScoutView";
import { KEYBOARD_PRIORITY, useKeyboardFocus, useKeyboardLayer } from "../../../util/useKeyboardLayer";
import { fetchUsdKrwRate, getUsdKrwRate, subscribeUsdKrwRate } from "../../../util/exchangeRate";

import { AUGMENT_POKEMON_PREVIEW_MAP, getAugmentGrantInfo } from "./augmentPreviewConstants";
export { AUGMENT_POKEMON_PREVIEW_MAP, getAugmentGrantInfo };

const TEST_FILTER_CYCLE = [
  { key: null, label: "필터: 없음", variant: null },
  { key: "synergy", label: "필터: 시너지", variant: "blue" },
  { key: "linkage", label: "필터: 연계", variant: "cyan" },
  { key: "skill", label: "필터: 기술", variant: "lightGray" },
  { key: "ultimate", label: "필터: 필살기", variant: "lightGray" },
  { key: "battle", label: "필터: 필드", variant: "green" },
  { key: "instant", label: "필터: 즉발", variant: "green" },
  { key: "buff", label: "필터: 버프", variant: "blue" },
  { key: "replacement", label: "필터: 교체", variant: "purple" },
  { key: "item", label: "필터: 아이템", variant: "yellow" },
  { key: "shop", label: "필터: 상점", variant: "blue" },
  { key: "exclusive", label: "필터: 전용", variant: "purple" },
  { key: "etc", label: "필터: etc", variant: "yellow" },
  { key: "deleted", label: "필터: DELETED", variant: "red" },
];

const AugmentSelectModal = ({ team = [], initialChoicesMap = null, targetPokemon = null, initialTarget = null, battle = null, onSelect, onClose, isTestMode: propTestMode = null, isTitanSelection = false, isBattleStartAugment = false, isKnockoutAugment = false, hasExternalOverlay = false }) => {
  const [isTestMode, setIsTestMode] = useState(() => {
    if (typeof propTestMode === "boolean") return propTestMode;
    if (typeof window !== "undefined" && typeof window.testmode === "boolean") return window.testmode;
    return Boolean(testmode);
  });
  const getInitialSearchWord = (tm) => {
    if (!tm) return "";
    if (typeof window !== "undefined" && window.testValue?.searchAugmentWord) {
      return String(window.testValue.searchAugmentWord);
    }
    return String(testValue?.searchAugmentWord || "");
  };
  const [showAllList, setShowAllList] = useState(() => Boolean(isTestMode && !isTitanSelection));
  const [searchTerm, setSearchTerm] = useState(() => getInitialSearchWord(isTestMode));
  const [categoryFilter, setCategoryFilter] = useState(null);
  const [isFilterMenuOpen, setIsFilterMenuOpen] = useState(false);
  const filterDropdownRef = useRef(null);

  useEffect(() => {
    if (!isFilterMenuOpen) return;
    const handleClickOutside = (e) => {
      if (filterDropdownRef.current && !filterDropdownRef.current.contains(e.target)) {
        setIsFilterMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isFilterMenuOpen]);

  useEffect(() => {
    if (!showAllList && isFilterMenuOpen) {
      setIsFilterMenuOpen(false);
    }
  }, [showAllList, isFilterMenuOpen]);

  useEffect(() => {
    if (typeof propTestMode === "boolean") {
      setIsTestMode(propTestMode);
    }
  }, [propTestMode]);

  useEffect(() => {
    return subscribeTestMode(({ testmode: tm }) => {
      setIsTestMode(Boolean(tm));
    });
  }, []);

  const [, setUsdKrwRate] = useState(() => getUsdKrwRate());

  useEffect(() => {
    const unsubscribe = subscribeUsdKrwRate((rate) => {
      setUsdKrwRate(rate);
    });
    fetchUsdKrwRate();
    return unsubscribe;
  }, []);
  const [isPeekMode, setIsPeekMode] = useState(false);
  const [isStatusOpen, setIsStatusOpen] = useState(false);
  const [detailPokemon, setDetailPokemon] = useState(null);
  const [previewInfo, setPreviewInfo] = useState(null);
  const [synergyPreviewInfo, setSynergyPreviewInfo] = useState(null);
  const [grantPreviewInfo, setGrantPreviewInfo] = useState(null);
  const [noUnfairMissPreviewOpen, setNoUnfairMissPreviewOpen] = useState(false);
  const [skillSelectAug, setSkillSelectAug] = useState(null);
  const [switchSelectAug, setSwitchSelectAug] = useState(null);
  const [allySelectAug, setAllySelectAug] = useState(null);
  const [shopAug, setShopAug] = useState(null);
  const [typeSelectAug, setTypeSelectAug] = useState(null);
  const [selectedType, setSelectedType] = useState(null);
  const [allSkillSelectAug, setAllSkillSelectAug] = useState(null);
  const [selectedChangeSkillName, setSelectedChangeSkillName] = useState(null);
  const [poolSelectAug, setPoolSelectAug] = useState(null);
  const resolvedTeam = team && team.length > 0 ? team : [battle?.player, battle?.playerBench1, battle?.playerBench2].filter(Boolean);
  const showFocus = useKeyboardFocus();
  const [isDesktop, setIsDesktop] = useState(() => (typeof window !== "undefined" ? window.innerWidth >= 769 : false));
  const [selectedAugment, setSelectedAugment] = useState(null);
  const [isCarouselMode, setIsCarouselMode] = useState(() => {
    try {
      return localStorage.getItem("augment_select_view_mode") !== "list";
    } catch {
      return true;
    }
  });
  const touchStartPosRef = useRef(null);
  const [augmentActionFocus, setAugmentActionFocus] = useState("confirm"); // "confirm" | "info"
  const [keyboardFocusZone, setKeyboardFocusZone] = useState(() => (!isTitanSelection && resolvedTeam.length > 0 ? "pokemon" : null));
  const searchInputRef = useRef(null);
  const [swordEnhanceAug, setSwordEnhanceAug] = useState(null);
  const [arcaneShadeSwordAug, setArcaneShadeSwordAug] = useState(null);
  const [starforceAug, setStarforceAug] = useState(null);
  const [cleanSlateAug, setCleanSlateAug] = useState(null);
  const [cubeAug, setCubeAug] = useState(null);
  const [powerOfKingAug, setPowerOfKingAug] = useState(null);
  const [revolutionAug, setRevolutionAug] = useState(null);
  const [threeThousandYearsAug, setThreeThousandYearsAug] = useState(null);
  const [ninjaAppearedAug, setNinjaAppearedAug] = useState(null);
  const [soulDiceAug, setSoulDiceAug] = useState(null);
  const [rouletteAug, setRouletteAug] = useState(null);
  const [quizAug, setQuizAug] = useState(null);
  const [montyHallAug, setMontyHallAug] = useState(null);
  const [scoutAug, setScoutAug] = useState(null);
  const [jeabongchimAug, setJeabongchimAug] = useState(null);

  const getPokeKey = (p, idx) => p?.originalIndex ?? p?.sampleName ?? p?.id ?? idx;

  const getPreviewSample = (augId) => {
    const sampleKey = AUGMENT_POKEMON_PREVIEW_MAP[augId];
    if (!sampleKey) return null;
    return sampleList.getDataBySampleName(sampleKey) || null;
  };

  const handleOpenPreview = (e, augId, targetPoke = null) => {
    e?.stopPropagation();
    if (isPeekMode) {
      setIsPeekMode(false);
    }
    if (targetPoke && !isSamePoke(targetPoke, activePokemon)) {
      setActivePokemon(targetPoke);
    }
    if (augId === "noUnfairMiss") {
      setNoUnfairMissPreviewOpen(true);
      return;
    }
    const sample = getPreviewSample(augId);
    if (sample) {
      setPreviewInfo({ augmentId: augId, pokemon: sample });
      return;
    }
    const synergy = getAugmentSynergyInfo(augId);
    if (synergy) {
      setSynergyPreviewInfo({ augmentId: augId, synergy });
      return;
    }
    const grant = getAugmentGrantInfo(augId);
    if (grant) {
      setGrantPreviewInfo({ augmentId: augId, grant });
      return;
    }
  };

  const [activePokemon, setActivePokemon] = useState(() => {
    const preferred = initialTarget || targetPokemon;
    if (preferred) {
      const matched = resolvedTeam.find((p) => p === preferred || (preferred.originalIndex !== undefined && p.originalIndex === preferred.originalIndex) || (preferred.id !== undefined && p.id === preferred.id));
      if (matched) return matched;
    }
    return resolvedTeam[0] || null;
  });

  const checkEligibility = useCallback(
    (aug, pokemon) => {
      if (!pokemon) return false;
      if (isTitanSelection) return true;
      const isSpecialAug = getAugmentType(aug) !== AUGMENT_TYPE.NORMAL || isSkillAugment(aug) || isExclusiveAugment(aug);
      const isInstant = aug.cost === "-";
      if (isAugmentSlotsFull(pokemon, battle) && !isInstant && !isSpecialAug) {
        return false;
      }
      if (pokemon.hasAugment?.(aug.id)) {
        return false;
      }
      const blockedIds = getBlockedAugmentIdsForPokemon(pokemon, resolvedTeam.length > 0 ? resolvedTeam : battle);
      if (blockedIds.has(aug.id)) {
        return false;
      }
      if (isReplacementAugment(aug) && pokemon.hasAugment?.("jinanSangae")) {
        return false;
      }
      if (typeof aug.isEligible === "function") {
        return aug.isEligible(pokemon, battle, resolvedTeam, { isBattleStartAugment });
      }
      return true;
    },
    [isTitanSelection, battle, resolvedTeam, isBattleStartAugment]
  );

  const { allEligible, allIneligible } = useMemo(() => {
    const eligible = [];
    const ineligible = [];
    const cleanSearch = searchTerm.replace(/\s+/g, "").toLowerCase();
    if (!cleanSearch && !categoryFilter) {
      return { allEligible: eligible, allIneligible: ineligible };
    }
    const showAll = !cleanSearch || cleanSearch === "a";
    if (categoryFilter === "deleted") {
      deleted_augment.forEach((aug) => {
        if (!aug) return;
        if (!showAll) {
          const cleanName = (aug.name || "").replace(/\s+/g, "").toLowerCase();
          if (!cleanName.includes(cleanSearch)) {
            return;
          }
        }
        eligible.push(aug);
      });
      eligible.sort(compareAugmentNames);
      return { allEligible: eligible, allIneligible: ineligible };
    }
    AUGMENT_LIST.forEach((aug) => {
      if (!showAll) {
        const cleanName = (aug.name || "").replace(/\s+/g, "").toLowerCase();
        if (!cleanName.includes(cleanSearch)) {
          return;
        }
      }
      const isSynergyOnly = getAugmentType(aug) === AUGMENT_TYPE.SYNERGY;
      const isLinkage = isLinkageAugment(aug);
      const isInstantOnly = isSynergyOnly === false && getAugmentType(aug) === AUGMENT_TYPE.NORMAL && aug?.cost === "-" && !isReplacementAugment(aug) && !isSkillAugment(aug) && !isBattleAugment(aug) && !isBuffAugment(aug) && !isItemAugment(aug) && !isShopAugment(aug);
      if (categoryFilter === "replacement" && !isReplacementAugment(aug)) return;
      if (categoryFilter === "synergy" && !isSynergyOnly) return;
      if (categoryFilter === "linkage" && !isLinkage) return;
      if (categoryFilter === "skill" && (!isSkillAugment(aug) || isUltimateSkillAugment(aug))) return;
      if (categoryFilter === "ultimate" && !isUltimateSkillAugment(aug)) return;
      if (categoryFilter === "battle" && !isBattleAugment(aug)) return;
      if (categoryFilter === "instant" && !isInstantOnly) return;
      if (categoryFilter === "buff" && !isBuffAugment(aug)) return;
      if (categoryFilter === "item" && !isItemAugment(aug)) return;
      if (categoryFilter === "shop" && !isShopAugment(aug)) return;
      if (categoryFilter === "exclusive" && !isExclusiveAugment(aug)) return;
      if (categoryFilter === "etc" && (isReplacementAugment(aug) || isSynergyOnly || isLinkage || isSkillAugment(aug) || isUltimateSkillAugment(aug) || isBattleAugment(aug) || isInstantOnly || isBuffAugment(aug) || isItemAugment(aug) || isShopAugment(aug) || isExclusiveAugment(aug))) return;

      if (checkEligibility(aug, activePokemon)) {
        eligible.push(aug);
      } else {
        ineligible.push(aug);
      }
    });
    eligible.sort(compareAugmentNames);
    ineligible.sort(compareAugmentNames);
    return { allEligible: eligible, allIneligible: ineligible };
  }, [activePokemon, searchTerm, categoryFilter, checkEligibility]);

  // 레지기가스 선택시 고정 증강
  const titanFixedChoices = useMemo(() => {
    return [AUGMENT_LIST.find((a) => a.id === "fastStarter"), AUGMENT_LIST.find((a) => a.id === "hugePower"), AUGMENT_LIST.find((a) => a.id === "randomAbility")].filter(Boolean);
  }, []);

  const [choicesMap, setChoicesMap] = useState(() => {
    if (isTitanSelection) {
      const activeKey = getPokeKey(activePokemon, 0);
      return { [activeKey]: titanFixedChoices };
    }
    if (initialChoicesMap && Object.keys(initialChoicesMap).length > 0) {
      return initialChoicesMap;
    }
    return rollTeamAugments(resolvedTeam, battle, { isBattleStartAugment });
  });

  const handleRerollChoices = (e) => {
    e?.stopPropagation();
    if (!isTestMode || isTitanSelection) return;
    const nextMap = rollTeamAugments(resolvedTeam, battle, { isBattleStartAugment });
    setChoicesMap(nextMap);
    setSelectedAugment(null);
    setPreviewInfo(null);
    setSynergyPreviewInfo(null);
    setGrantPreviewInfo(null);
    if (isCarouselMode && !showAllList) {
      const nextItems = resolvedTeam.flatMap((poke, idx) => {
        const key = getPokeKey(poke, idx);
        return (nextMap?.[key] || []).map((aug) => ({ pokemon: poke, aug }));
      });
      setCarouselIdx(getDefaultCarouselIdxForPokemon(activePokemon, nextItems));
    }
  };

  const getChoicesForPokemon = useCallback(
    (poke, pokeIdx = 0) => {
      const key = getPokeKey(poke, pokeIdx);
      const rawChoices = isTitanSelection ? titanFixedChoices : choicesMap?.[key] || [];
      if (!poke || !isAugmentSlotsFull(poke, battle) || rawChoices.length === 0) {
        return rawChoices;
      }
      const isActivePoke = isBattlePlayerActive(poke, battle);
      const maxLen = isActivePoke ? 4 : 3;
      let insertIdx = 0;
      if (isActivePoke) {
        while (insertIdx < Math.min(1, rawChoices.length) && isActiveOnlyCategoryAugment(rawChoices[insertIdx])) {
          insertIdx += 1;
        }
      }
      const anvilIdx = rawChoices.findIndex((a) => a.id === "anvilStat");
      if (anvilIdx !== -1 && anvilIdx !== insertIdx) {
        const copy = [...rawChoices];
        const [anvil] = copy.splice(anvilIdx, 1);
        const adjustedIdx = anvilIdx < insertIdx ? Math.max(0, insertIdx - 1) : insertIdx;
        copy.splice(adjustedIdx, 0, anvil);
        return copy;
      }
      if (anvilIdx === -1) {
        const anvilAug = AUGMENT_LIST.find((a) => a.id === "anvilStat");
        if (anvilAug) {
          const copy = [...rawChoices];
          if (copy.length >= maxLen) copy.pop();
          copy.splice(Math.min(insertIdx, copy.length), 0, anvilAug);
          return copy;
        }
      }
      return rawChoices;
    },
    [isTitanSelection, titanFixedChoices, choicesMap, battle]
  );

  const currentChoices = useMemo(() => {
    const pokeIdx = resolvedTeam.findIndex((p) => p === activePokemon || p?.id === activePokemon?.id);
    return getChoicesForPokemon(activePokemon, pokeIdx >= 0 ? pokeIdx : 0);
  }, [getChoicesForPokemon, activePokemon, resolvedTeam]);

  const teamWithChoices = useMemo(() => {
    if (isTitanSelection) {
      return activePokemon ? [activePokemon] : [];
    }
    const matched = resolvedTeam.filter((poke, idx) => {
      const key = getPokeKey(poke, idx);
      return Array.isArray(choicesMap?.[key]) && choicesMap[key].length > 0;
    });
    if (matched.length > 0) return matched;
    return activePokemon ? [activePokemon] : resolvedTeam;
  }, [isTitanSelection, resolvedTeam, choicesMap, activePokemon]);

  const dockTeam = showAllList ? resolvedTeam : teamWithChoices;

  const carouselItems = useMemo(() => {
    if (isTitanSelection) {
      return currentChoices.map((aug) => ({ pokemon: activePokemon, aug }));
    }
    return teamWithChoices.flatMap((poke) => {
      const teamIdx = resolvedTeam.findIndex((p) => p === poke || p?.id === poke?.id);
      return getChoicesForPokemon(poke, teamIdx >= 0 ? teamIdx : 0).map((aug) => ({ pokemon: poke, aug }));
    });
  }, [isTitanSelection, currentChoices, activePokemon, teamWithChoices, resolvedTeam, getChoicesForPokemon]);

  const isSamePoke = (a, b) => Boolean(a && b && (a === b || (a.id !== undefined && a.id === b.id)));

  const getDefaultCarouselIdxForPokemon = useCallback(
    (poke, items = carouselItems) => {
      if (!Array.isArray(items) || items.length === 0) return 0;
      const firstIdx = items.findIndex((it) => isSamePoke(it.pokemon, poke));
      if (firstIdx < 0) return 0;
      const isDesktopView = typeof window !== "undefined" ? window.innerWidth >= 769 : false;
      if (!isDesktopView || items.length <= 4) return firstIdx;

      let pokeChoiceCount = 0;
      for (let i = firstIdx; i < items.length; i += 1) {
        if (isSamePoke(items[i].pokemon, poke)) {
          pokeChoiceCount += 1;
        } else {
          break;
        }
      }
      const isField = !isTitanSelection && isBattlePlayerActive(poke, battle);
      const desiredOffset = isField ? 2 : 1;
      const clampedOffset = Math.min(desiredOffset, Math.max(0, pokeChoiceCount - 1));
      return firstIdx + clampedOffset;
    },
    [carouselItems, isTitanSelection, battle]
  );

  const [carouselIdx, setCarouselIdx] = useState(() => getDefaultCarouselIdxForPokemon(activePokemon, carouselItems));

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const handleResize = () => {
      setIsDesktop(window.innerWidth >= 769);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const safeCarouselIdx = carouselItems.length > 0 ? Math.min(carouselIdx, carouselItems.length - 1) : 0;

  useEffect(() => {
    if (!isCarouselMode || showAllList) return;
    const item = carouselItems[safeCarouselIdx];
    if (item?.pokemon && item.pokemon !== activePokemon && item.pokemon?.id !== activePokemon?.id) {
      setActivePokemon(item.pokemon);
    }
  }, [isCarouselMode, showAllList, carouselItems, safeCarouselIdx, activePokemon]);

  const handleToggleViewMode = useCallback(() => {
    setIsCarouselMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("augment_select_view_mode", next ? "carousel" : "list");
      } catch {
        // ignore storage errors
      }
      if (next) {
        setCarouselIdx(getDefaultCarouselIdxForPokemon(activePokemon));
        setSelectedAugment(null);
      }
      return next;
    });
  }, [getDefaultCarouselIdxForPokemon, activePokemon]);

  const handleContainerClick = (e) => {
    e.stopPropagation();
    if (isPeekMode) {
      setIsPeekMode(false);
    }
  };

  const handleSelectPokemon = (poke, nextZone = null) => {
    if (isPeekMode) setIsPeekMode(false);
    setKeyboardFocusZone(nextZone);
    if (isCarouselMode && !showAllList) {
      setCarouselIdx(getDefaultCarouselIdxForPokemon(poke));
    }
    if (poke === activePokemon || poke?.id === activePokemon?.id) return;
    setActivePokemon(poke);
    setPreviewInfo(null);
    setSynergyPreviewInfo(null);
    setGrantPreviewInfo(null);
    setSelectedAugment(null); // 다른 포켓몬 선택 시 증강 선택 상태 초기화
    setSearchTerm((prev) => (isTestMode ? prev || getInitialSearchWord(true) : ""));
    setTypeSelectAug(null);
    setSelectedType(null);
    setAllSkillSelectAug(null);
    setSelectedChangeSkillName(null);
    setSkillSelectAug(null);
    setSwitchSelectAug(null);
    setAllySelectAug(null);
    setShopAug(null);
    setSwordEnhanceAug(null);
    setArcaneShadeSwordAug(null);
    setStarforceAug(null);
    setCleanSlateAug(null);
    setCubeAug(null);
    setPowerOfKingAug(null);
    setRevolutionAug(null);
    setJeabongchimAug(null);
    setThreeThousandYearsAug(null);
    setNinjaAppearedAug(null);
    setSoulDiceAug(null);
    setRouletteAug(null);
    setQuizAug(null);
    setMontyHallAug(null);
    setScoutAug(null);
  };

  const handleCardClick = (e, aug, targetPoke = null) => {
    e.stopPropagation();
    if (isPeekMode) {
      setIsPeekMode(false);
      return;
    }
    setKeyboardFocusZone("augment");
    setAugmentActionFocus("confirm");
    if (targetPoke && !isSamePoke(targetPoke, activePokemon)) {
      setActivePokemon(targetPoke);
      setSelectedAugment(aug);
      return;
    }
    setSelectedAugment((prev) => (prev?.id === aug.id ? null : aug));
  };

  const recordRejectedAugments = (pickedAug, targetPoke = null) => {
    const ownerPoke = targetPoke || activePokemon;
    const ownerIdx = resolvedTeam.findIndex((p) => isSamePoke(p, ownerPoke));
    const ownerChoices = ownerPoke ? getChoicesForPokemon(ownerPoke, ownerIdx >= 0 ? ownerIdx : 0) : currentChoices;
    if (!battle || isTitanSelection || showAllList || !Array.isArray(ownerChoices) || ownerChoices.length === 0) {
      return;
    }
    const pickedId = scoutAug?.id || pickedAug?.id;
    if (!pickedId || !ownerChoices.some((a) => a?.id === pickedId)) {
      return;
    }
    if (!battle.rejectedAugmentCounts) {
      battle.rejectedAugmentCounts = {};
    }
    ownerChoices.forEach((choice) => {
      if (choice?.id && choice.id !== pickedId) {
        battle.rejectedAugmentCounts[choice.id] = (battle.rejectedAugmentCounts[choice.id] || 0) + 1;
      }
    });
  };

  const emitSelect = (aug, options) => {
    recordRejectedAugments(aug, options?.targetPokemon);
    onSelect(aug, options);
  };

  const handleConfirm = (e, aug = null, targetPoke = null) => {
    e?.stopPropagation();
    const targetAug = aug || selectedAugment;
    const resolvedPoke = targetPoke || activePokemon;
    if (!targetAug || !resolvedPoke) return;

    if (targetPoke && !isSamePoke(targetPoke, activePokemon)) {
      setActivePokemon(targetPoke);
    }

    if (targetAug.id === "nigerundayo") {
      setSwitchSelectAug(targetAug);
      return;
    }

    if ((targetAug.id === "changeSkill" || targetAug.id === "oneHitWonder") && resolvedPoke?.skill) {
      setAllSkillSelectAug(targetAug);
      return;
    }
    if (((Boolean(targetAug.replaceSkillName) && !(targetAug.id === "hotteokFire" && resolvedPoke?.hasSkill?.("미래예지"))) || targetAug.id === "choiceAndFocus" || targetAug.id === "chainsOfHeaven" || targetAug.id === "nimbleMoves" || targetAug.id === "rapidFireScarf" || isMaxMoveAugment(targetAug.id) || isZMoveAugment(targetAug.id)) && resolvedPoke?.skill) {
      setSkillSelectAug(targetAug);
      return;
    }

    if (targetAug.id === "nullifyGetto") {
      setTypeSelectAug(targetAug);
      setSelectedType(null);
      return;
    }

    if (targetAug.id === "hiddenPower" || targetAug.id === "terastal" || targetAug.id === "terastalOrb") {
      setTypeSelectAug(targetAug);
      setSelectedType(null);
      return;
    }

    if (targetAug.id === "threeThousandYears") {
      setThreeThousandYearsAug(targetAug);
      return;
    }

    if (targetAug.id === "ninjaAppeared") {
      setNinjaAppearedAug(targetAug);
      return;
    }

    if (targetAug.id === "powerOfKing") {
      setPowerOfKingAug(targetAug);
      return;
    }

    if (targetAug.id === "revolution") {
      setRevolutionAug(targetAug);
      return;
    }

    if (targetAug.id === "swordEnhance") {
      setSwordEnhanceAug(targetAug);
      return;
    }

    if (targetAug.id === "amazingEquipEnhanceScroll") {
      setArcaneShadeSwordAug(targetAug);
      return;
    }

    if (targetAug.id === "starforce") {
      setStarforceAug(targetAug);
      return;
    }

    if (targetAug.id === "cleanSlateScroll") {
      setCleanSlateAug(targetAug);
      return;
    }

    if (targetAug.id === "cube") {
      setCubeAug(targetAug);
      return;
    }

    if (targetAug.id === "soulDice") {
      setSoulDiceAug(targetAug);
      return;
    }

    if (targetAug.id === "pokemonQuiz") {
      setQuizAug(targetAug);
      return;
    }

    if (targetAug.id === "montyHall") {
      setMontyHallAug(targetAug);
      return;
    }

    if (targetAug.id === "scout") {
      setScoutAug(targetAug);
      return;
    }

    if (targetAug.id === "jeabongchim") {
      setJeabongchimAug(targetAug);
      return;
    }

    if (targetAug.id === "youArePoweredUp" || targetAug.id === "bewareOneSoldier" || targetAug.id === "monsterReborn") {
      setAllySelectAug(targetAug);
      return;
    }

    if (targetAug.id === "wanderingMerchant" || targetAug.id === "gemShop" || targetAug.id === "potionShop" || targetAug.id === "bombShop") {
      setShopAug(targetAug);
      return;
    }

    if (["allOrNothing", "russianRoulette", "highRiskHighReturn", "randomAbility", "oddEven", "heartOfBeast"].includes(targetAug.id)) {
      setRouletteAug(targetAug);
      return;
    }

    if (Array.isArray(targetAug.selectFromPoolIds) && targetAug.selectFromPoolIds.length > 0) {
      setPoolSelectAug(targetAug);
      return;
    }

    emitSelect(targetAug, { targetPokemon: resolvedPoke });
  };

  const formatAugmentWeight = (aug, targetPoke = null) => {
    if (!aug || aug.weight === "-" || aug.isRandom === false) return "-";
    const w = getAugmentWeight(aug, targetPoke || activePokemon, battle);
    return Number.isInteger(w) ? String(w) : w.toFixed(1).replace(/\.0$/, "");
  };

  const getRejectedPenaltyLevel = (aug) => {
    const count = battle?.rejectedAugmentCounts?.[aug?.id] || 0;
    if (count >= 2) return 2;
    if (count === 1) return 1;
    return 0;
  };

  const hasAugmentPreview = (aug) => {
    if (!aug) return false;
    const previewSample = getPreviewSample(aug.id);
    const synergyData = getAugmentSynergyInfo(aug.id);
    const grantData = getAugmentGrantInfo(aug.id);
    const isNoUnfairMiss = aug.id === "noUnfairMiss";
    return Boolean(previewSample || synergyData || grantData || isNoUnfairMiss);
  };

  const hasActiveSubOverlay = Boolean(hasExternalOverlay || isStatusOpen || shopAug || detailPokemon || previewInfo || synergyPreviewInfo || grantPreviewInfo || noUnfairMissPreviewOpen || allSkillSelectAug || poolSelectAug || scoutAug || quizAug || montyHallAug || revolutionAug || jeabongchimAug || rouletteAug || allySelectAug || switchSelectAug || soulDiceAug || swordEnhanceAug || cubeAug || cleanSlateAug || starforceAug || arcaneShadeSwordAug || powerOfKingAug || ninjaAppearedAug || threeThousandYearsAug || typeSelectAug || skillSelectAug);

  useKeyboardLayer(
    KEYBOARD_PRIORITY.AUGMENT_SELECT_MODAL,
    (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (isPeekMode) {
          setIsPeekMode(false);
        } else if (selectedAugment || keyboardFocusZone) {
          setSelectedAugment(null);
          setKeyboardFocusZone(null);
        } else if (isTestMode && onClose) {
          onClose();
        }
        return;
      }

      const key = e.key.toLowerCase();
      if (key === "v") {
        e.preventDefault();
        setIsPeekMode((prev) => !prev);
        return;
      }
      if (key === "a" && !isTitanSelection) {
        e.preventDefault();
        setIsStatusOpen(true);
        return;
      }
      if ((key === "q" || key === "e") && dockTeam.length > 1 && !isTitanSelection) {
        e.preventDefault();
        const curIdx = dockTeam.findIndex((p) => p === activePokemon || p?.id === activePokemon?.id);
        const delta = key === "q" ? -1 : 1;
        const nextIdx = (Math.max(0, curIdx) + delta + dockTeam.length) % dockTeam.length;
        handleSelectPokemon(dockTeam[nextIdx], "pokemon");
        return;
      }

      const displayedChoices = showAllList ? allEligible : currentChoices;

      if (e.key === "ArrowUp") {
        e.preventDefault();
        if (isPeekMode) setIsPeekMode(false);
        if (keyboardFocusZone === "status" || keyboardFocusZone === "allList") {
          return;
        }
        if (keyboardFocusZone === "searchInput" || keyboardFocusZone === "filterCycle") {
          if (displayedChoices && displayedChoices.length > 0) {
            setKeyboardFocusZone("augment");
            setSelectedAugment(displayedChoices[displayedChoices.length - 1]);
            setAugmentActionFocus("confirm");
          } else if (!isTitanSelection && resolvedTeam.length > 0) {
            setSelectedAugment(null);
            setAugmentActionFocus("confirm");
            handleSelectPokemon(activePokemon || resolvedTeam[0], "pokemon");
          } else if (!isTitanSelection) {
            setKeyboardFocusZone("status");
          }
          return;
        }
        if (keyboardFocusZone === "pokemon") {
          if (!isTitanSelection) {
            setKeyboardFocusZone("status");
          }
          return;
        }
        const curIdx = displayedChoices ? displayedChoices.findIndex((aug) => aug.id === selectedAugment?.id) : -1;
        if (keyboardFocusZone === "augment" && selectedAugment && curIdx > 0) {
          setSelectedAugment(displayedChoices[curIdx - 1]);
          setAugmentActionFocus("confirm");
        } else if (!isTitanSelection && resolvedTeam.length > 0) {
          setSelectedAugment(null);
          setAugmentActionFocus("confirm");
          handleSelectPokemon(activePokemon || resolvedTeam[0], "pokemon");
        } else if (!isTitanSelection) {
          setSelectedAugment(null);
          setKeyboardFocusZone("status");
        }
        return;
      }

      if (e.key === "ArrowDown") {
        e.preventDefault();
        if (isPeekMode) setIsPeekMode(false);
        if (keyboardFocusZone === "searchInput" || keyboardFocusZone === "filterCycle") {
          return;
        }
        if ((keyboardFocusZone === "status" || keyboardFocusZone === "allList") && !isTitanSelection && resolvedTeam.length > 0) {
          setKeyboardFocusZone("pokemon");
          return;
        }
        if (!displayedChoices || displayedChoices.length === 0) {
          if (showAllList) {
            setSelectedAugment(null);
            setKeyboardFocusZone("searchInput");
          }
          return;
        }
        if (keyboardFocusZone !== "augment" || !selectedAugment) {
          setKeyboardFocusZone("augment");
          setSelectedAugment(displayedChoices[0]);
          setAugmentActionFocus("confirm");
        } else {
          const curIdx = displayedChoices.findIndex((aug) => aug.id === selectedAugment?.id);
          if (curIdx !== -1 && curIdx + 1 < displayedChoices.length) {
            setSelectedAugment(displayedChoices[curIdx + 1]);
            setAugmentActionFocus("confirm");
          } else if (curIdx === -1) {
            setSelectedAugment(displayedChoices[0]);
            setAugmentActionFocus("confirm");
          } else if (showAllList) {
            setSelectedAugment(null);
            setKeyboardFocusZone("searchInput");
          }
        }
        return;
      }

      if (isCarouselMode && !showAllList && carouselItems.length > 0 && keyboardFocusZone !== "status") {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          const delta = e.key === "ArrowLeft" ? -1 : 1;
          setSelectedAugment(null);
          setCarouselIdx((prev) => (prev + delta + carouselItems.length) % carouselItems.length);
          return;
        }
        if (e.key === "Enter" || e.key === " ") {
          const curItem = carouselItems[safeCarouselIdx];
          if (curItem?.aug) {
            e.preventDefault();
            if (selectedAugment?.id === curItem.aug.id) {
              if (augmentActionFocus === "info" && hasAugmentPreview(curItem.aug)) {
                handleOpenPreview(null, curItem.aug.id);
              } else {
                handleConfirm(null, curItem.aug);
              }
            } else {
              setAugmentActionFocus("confirm");
              setSelectedAugment(curItem.aug);
            }
            return;
          }
        }
      }

      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        if (keyboardFocusZone === "status" && isTestMode && !isTitanSelection && e.key === "ArrowLeft") {
          e.preventDefault();
          setKeyboardFocusZone("allList");
        } else if (keyboardFocusZone === "allList" && !isTitanSelection && e.key === "ArrowRight") {
          e.preventDefault();
          setKeyboardFocusZone("status");
        } else if (keyboardFocusZone === "searchInput" && showAllList && e.key === "ArrowRight") {
          e.preventDefault();
          setKeyboardFocusZone("filterCycle");
        } else if (keyboardFocusZone === "filterCycle" && showAllList && e.key === "ArrowLeft") {
          e.preventDefault();
          setKeyboardFocusZone("searchInput");
        } else if (keyboardFocusZone === "pokemon" && dockTeam.length > 1 && !isTitanSelection) {
          e.preventDefault();
          const curIdx = dockTeam.findIndex((p) => p === activePokemon || p?.id === activePokemon?.id);
          const delta = e.key === "ArrowLeft" ? -1 : 1;
          const nextIdx = (Math.max(0, curIdx) + delta + dockTeam.length) % dockTeam.length;
          handleSelectPokemon(dockTeam[nextIdx], "pokemon");
        } else if (keyboardFocusZone === "augment" && selectedAugment) {
          e.preventDefault();
          if (e.key === "ArrowLeft") {
            setAugmentActionFocus("confirm");
          } else if (hasAugmentPreview(selectedAugment)) {
            setAugmentActionFocus("info");
          }
        }
        return;
      }

      if (keyboardFocusZone === "allList" && (e.key === "Enter" || e.key === " ") && isTestMode && !isTitanSelection) {
        e.preventDefault();
        if (isPeekMode) setIsPeekMode(false);
        setShowAllList((prev) => !prev);
        setSelectedAugment(null);
        return;
      }

      if (keyboardFocusZone === "searchInput" && (e.key === "Enter" || e.key === " ") && showAllList) {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (keyboardFocusZone === "filterCycle" && (e.key === "Enter" || e.key === " ") && showAllList) {
        e.preventDefault();
        const currentIdx = TEST_FILTER_CYCLE.findIndex((item) => item.key === categoryFilter);
        const nextItem = TEST_FILTER_CYCLE[(currentIdx === -1 ? 1 : currentIdx + 1) % TEST_FILTER_CYCLE.length];
        setCategoryFilter(nextItem.key);
        setSearchTerm("");
        return;
      }

      if (keyboardFocusZone === "status" && (e.key === "Enter" || e.key === " ") && !isTitanSelection) {
        e.preventDefault();
        if (isPeekMode) setIsPeekMode(false);
        setIsStatusOpen(true);
        return;
      }

      if (keyboardFocusZone === "pokemon" && (e.key === "Enter" || e.key === " " || key === "i") && !isTitanSelection && activePokemon) {
        e.preventDefault();
        if (isPeekMode) setIsPeekMode(false);
        setDetailPokemon(activePokemon);
        return;
      }

      if (!displayedChoices || displayedChoices.length === 0) return;

      if (!showAllList && ["1", "2", "3", "4"].includes(e.key)) {
        const target = displayedChoices[Number(e.key) - 1];
        if (!target) return;
        e.preventDefault();
        if (isPeekMode) {
          setIsPeekMode(false);
          return;
        }
        setKeyboardFocusZone("augment");
        if (selectedAugment?.id === target.id) {
          handleConfirm(null, target);
        } else {
          setAugmentActionFocus("confirm");
          setSelectedAugment(target);
        }
        return;
      }

      if ((e.key === "Enter" || e.key === " ") && selectedAugment) {
        e.preventDefault();
        if (augmentActionFocus === "info" && hasAugmentPreview(selectedAugment)) {
          handleOpenPreview(null, selectedAugment.id);
        } else {
          handleConfirm(null, selectedAugment);
        }
        return;
      }

      if (key === "i" && selectedAugment) {
        const hasPreview = Boolean(getPreviewSample(selectedAugment.id) || getAugmentSynergyInfo(selectedAugment.id) || getAugmentGrantInfo(selectedAugment.id) || selectedAugment.id === "noUnfairMiss");
        if (hasPreview) {
          e.preventDefault();
          handleOpenPreview(e, selectedAugment.id);
        }
      }
    },
    !hasActiveSubOverlay
  );

  const isSubViewOpen = Boolean(scoutAug || quizAug || montyHallAug || revolutionAug || jeabongchimAug || rouletteAug || powerOfKingAug || threeThousandYearsAug || ninjaAppearedAug || arcaneShadeSwordAug || starforceAug || cleanSlateAug || cubeAug || swordEnhanceAug || soulDiceAug || switchSelectAug || allySelectAug || skillSelectAug || typeSelectAug);
  const isDesktopListAll = isDesktop && !isCarouselMode && !showAllList && !isTitanSelection && teamWithChoices.length > 1;
  const isDesktopWideList = isDesktop && !isCarouselMode && (isDesktopListAll || showAllList);

  const renderAugmentListCard = (aug, index, cardPoke, { isCompact = false, forceShowWeight = false } = {}) => {
    const resolvedCardPoke = cardPoke || activePokemon;
    const isCardSelected = selectedAugment?.id === aug.id && isSamePoke(activePokemon, resolvedCardPoke);
    const augType = getAugmentType(aug);
    const isCurse = augType === AUGMENT_TYPE.CURSE;
    const isSynergy = augType === AUGMENT_TYPE.SYNERGY;
    const isBuff = augType === AUGMENT_TYPE.BUFF;
    const isInstant = augType === AUGMENT_TYPE.NORMAL && aug?.cost === "-";
    const topRightBadge = getAugmentTopRightBadge(aug);
    const previewSample = getPreviewSample(aug.id);
    const synergyData = getAugmentSynergyInfo(aug.id);
    const grantData = getAugmentGrantInfo(aug.id);
    const isNoUnfairMiss = aug.id === "noUnfairMiss";
    const hasPreview = Boolean(previewSample || synergyData || grantData || isNoUnfairMiss);
    return (
      <AugmentCard data-autotest="augment-card" key={`${getPokeKey(resolvedCardPoke, 0)}-${aug.id || index}`} ref={isCardSelected ? (el) => el?.scrollIntoView?.({ block: "nearest" }) : undefined} $isCompact={isCompact} $isPeek={isPeekMode} $isSelected={isCardSelected} $isBuff={isBuff} $isBuffGrant={isBuffAugment(aug) && !isBuff} $isReplacement={isReplacementAugment(aug)} $isCurse={isCurse} $isSynergy={isSynergy} $isBattle={isBattleAugment(aug)} $isItem={isItemAugment(aug)} $isShop={isShopAugment(aug)} $customColor={getAugmentCustomColor(aug)} $isUltimate={isUltimateSkillAugment(aug)} $isSkill={isSkillAugment(aug)} onClick={(e) => handleCardClick(e, aug, resolvedCardPoke)}>
        {topRightBadge && (
          <TopRightSynergyBadge $variant={topRightBadge.variant} $typeColor={getAugmentCustomColor(aug) || (isSkillAugment(aug) ? getSkillAugmentTypeColor(aug, resolvedCardPoke) : null)} $isUltimate={isUltimateSkillAugment(aug)}>
            {topRightBadge.label}
          </TopRightSynergyBadge>
        )}
        {(forceShowWeight || isTestMode) && <BottomRightWeightBadge $penaltyLevel={getRejectedPenaltyLevel(aug)}>{formatAugmentWeight(aug, resolvedCardPoke)}</BottomRightWeightBadge>}
        <IconCol $isCompact={isCompact}>
          <IconWrapper>
            <AugmentIcon id={aug.id} size={isCompact ? 30 : 36} pokemon={resolvedCardPoke} shiftUp={aug.shiftUp} imageOptions={aug.imageOptions} />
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
            <SkillBadge $typeColor={getSkillAugmentTypeColor(aug, resolvedCardPoke)} $isUltimate={isUltimateSkillAugment(aug)}>
              기술
            </SkillBadge>
          ) : isInstant ? (
            <InstantBadge>즉발</InstantBadge>
          ) : null}
        </IconCol>
        <CardContent>
          <CardTitleRow $isCompact={isCompact}>
            <CardTitle $isCompact={isCompact} $nameLength={aug.name?.length || 0}>
              {aug.name}
            </CardTitle>
          </CardTitleRow>
          <CardDescription $isCompact={isCompact}>{isSkillAugment(aug) ? renderSkillTypeAccentedText(getAugmentSelDesc(aug, resolvedCardPoke, battle)) : aug?.fixedTeraType ? renderSkillTypeAccentedText(getAugmentSelDesc(aug, resolvedCardPoke, battle), { firstOnly: true }) : getAugmentSelDesc(aug, resolvedCardPoke, battle)}</CardDescription>
        </CardContent>
        {isCardSelected && (
          <CardActionOverlay
            onClick={(e) => {
              e.stopPropagation();
              setSelectedAugment(null);
            }}
          >
            <CardActionButton type="button" data-autotest="augment-confirm" $isCompact={isCompact} $variant="confirm" $isKeyboardFocused={Boolean(showFocus && keyboardFocusZone === "augment" && augmentActionFocus === "confirm")} onClick={(e) => handleConfirm(e, aug, resolvedCardPoke)}>
              선택
            </CardActionButton>
            {hasPreview && (
              <CardActionButton type="button" $isCompact={isCompact} $variant="info" $isKeyboardFocused={Boolean(showFocus && keyboardFocusZone === "augment" && augmentActionFocus === "info")} onClick={(e) => handleOpenPreview(e, aug.id, resolvedCardPoke)} title={isNoUnfairMiss ? "억까 방지 대상 기술 목록 보기" : previewSample ? (aug.id === "eternamax" || aug.id === "blackNight" ? "무한다이맥스 / 무한다이노 상세정보 보기" : `${previewSample.megaData?.name || previewSample.name} 상세정보 보기`) : synergyData ? `${synergyData?.title || "시너지"} 공명 상세정보 보기` : grantData ? `${grantData.modalTitle} 보기` : "상세정보 보기"}>
                {isLinkageAugment(aug) ? "연계정보" : isSynergy ? "시너지정보" : "상세정보"}
              </CardActionButton>
            )}
          </CardActionOverlay>
        )}
      </AugmentCard>
    );
  };

  return (
    <>
      <ModalOverlay
        $isPeek={isPeekMode}
        $isBottomDocked={!isSubViewOpen}
        onClick={() => {
          if (isSubViewOpen) setIsPeekMode((prev) => !prev);
        }}
      >
        <ModalWrapper $isScout={Boolean(scoutAug)} $isBottomDocked={!isSubViewOpen} onClick={(e) => e.stopPropagation()}>
          {!isSubViewOpen && !scoutAug && isPeekMode && (
            <TopFloatingBar $isWideList={isDesktopWideList}>
              <TopFloatingLeftGroup>
                <PeekRestoreButton
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsPeekMode(false);
                  }}
                  title="증강 선택창 선명하게"
                >
                  선명하게 보기
                </PeekRestoreButton>
              </TopFloatingLeftGroup>
            </TopFloatingBar>
          )}
          <ModalContainer
            data-autotest="augment-modal"
            $isPeek={isPeekMode}
            $isScout={Boolean(scoutAug)}
            $isBottomDocked={!isSubViewOpen}
            $isCarousel={isCarouselMode && !showAllList && !isSubViewOpen && !shopAug && !allSkillSelectAug}
            onClickCapture={(e) => {
              if (isPeekMode) {
                e.stopPropagation();
                setIsPeekMode(false);
              }
            }}
            onClick={handleContainerClick}
          >
            {scoutAug ? (
              <AugmentScoutView
                scoutAug={scoutAug}
                team={resolvedTeam}
                battle={battle}
                onSelect={(aug, options) => {
                  emitSelect(aug, options);
                  setScoutAug(null);
                }}
                onCancel={() => {
                  setScoutAug(null);
                  onClose?.("[증강] 스카우트를 포기했다...");
                }}
              />
            ) : quizAug ? (
              <AugmentQuizView
                quizAug={quizAug}
                activePokemon={activePokemon}
                onSelect={(aug, opts) => {
                  emitSelect(aug, opts);
                  setQuizAug(null);
                }}
                onCancel={() => setQuizAug(null)}
              />
            ) : montyHallAug ? (
              <AugmentMontyHallView
                montyHallAug={montyHallAug}
                activePokemon={activePokemon}
                onSelect={(aug, opts) => {
                  emitSelect(aug, opts);
                  setMontyHallAug(null);
                }}
                onCancel={() => setMontyHallAug(null)}
              />
            ) : revolutionAug ? (
              <AugmentRevolutionView
                revolutionAug={revolutionAug}
                activePokemon={activePokemon}
                onSelect={(aug, options) => {
                  setRevolutionAug(null);
                  setJeabongchimAug(null);
                  if (options?.revolutionProbability === 100) {
                    emitSelect(aug, { ...options, revolutionResult: "success" });
                    return;
                  }
                  setRouletteAug({
                    ...aug,
                    revolutionProbability: options?.revolutionProbability,
                    revolutionMultiplier: options?.revolutionMultiplier,
                  });
                }}
                onCancel={() => setRevolutionAug(null)}
              />
            ) : jeabongchimAug ? (
              <AugmentJeabongchimView
                jeabongchimAug={jeabongchimAug}
                activePokemon={activePokemon}
                onSelect={(aug, options) => {
                  setJeabongchimAug(null);
                  emitSelect(aug, options);
                }}
                onCancel={() => setJeabongchimAug(null)}
              />
            ) : rouletteAug ? (
              <AugmentRouletteView
                rouletteAug={rouletteAug}
                activePokemon={activePokemon}
                battle={battle}
                onSelect={(aug, payload) => {
                  emitSelect(aug, payload);
                  setRouletteAug(null);
                }}
                onCancel={() => setRouletteAug(null)}
              />
            ) : powerOfKingAug ? (
              <AugmentPowerOfKingView
                powerOfKingAug={powerOfKingAug}
                activePokemon={activePokemon}
                onSelect={(aug, opts) => {
                  emitSelect(aug, opts);
                  setPowerOfKingAug(null);
                }}
                onCancel={() => setPowerOfKingAug(null)}
              />
            ) : threeThousandYearsAug ? (
              <AugmentThreeThousandYearsView
                threeThousandYearsAug={threeThousandYearsAug}
                activePokemon={activePokemon}
                onSelect={(aug, opts) => {
                  emitSelect(aug, opts);
                  setThreeThousandYearsAug(null);
                }}
                onCancel={() => setThreeThousandYearsAug(null)}
              />
            ) : ninjaAppearedAug ? (
              <AugmentNinjaAppearedView
                ninjaAppearedAug={ninjaAppearedAug}
                activePokemon={activePokemon}
                onSelect={(aug, opts) => {
                  emitSelect(aug, opts);
                  setNinjaAppearedAug(null);
                }}
                onCancel={() => setNinjaAppearedAug(null)}
              />
            ) : arcaneShadeSwordAug ? (
              <AugmentArcaneShadeSwordView
                arcaneShadeSwordAug={arcaneShadeSwordAug}
                activePokemon={activePokemon}
                onSelect={(aug, opts) => {
                  emitSelect(aug, opts);
                  setArcaneShadeSwordAug(null);
                }}
                onCancel={() => setArcaneShadeSwordAug(null)}
              />
            ) : starforceAug ? (
              <AugmentStarforceView
                starforceAug={starforceAug}
                activePokemon={activePokemon}
                onSelect={(aug, opts) => {
                  emitSelect(aug, opts);
                  setStarforceAug(null);
                }}
                onCancel={() => setStarforceAug(null)}
              />
            ) : cleanSlateAug ? (
              <AugmentArcaneShadeSwordView
                arcaneShadeSwordAug={cleanSlateAug}
                activePokemon={activePokemon}
                onSelect={(aug, opts) => {
                  emitSelect(aug, opts);
                  setCleanSlateAug(null);
                }}
                onCancel={() => setCleanSlateAug(null)}
              />
            ) : cubeAug ? (
              <AugmentCubeView
                cubeAug={cubeAug}
                activePokemon={activePokemon}
                onSelect={(aug, opts) => {
                  emitSelect(aug, opts);
                  setCubeAug(null);
                }}
                onCancel={() => setCubeAug(null)}
              />
            ) : swordEnhanceAug ? (
              <AugmentSwordEnhanceView
                swordEnhanceAug={swordEnhanceAug}
                activePokemon={activePokemon}
                onSelect={(aug, opts) => {
                  emitSelect(aug, opts);
                  setSwordEnhanceAug(null);
                }}
                onCancel={() => setSwordEnhanceAug(null)}
              />
            ) : soulDiceAug ? (
              <AugmentSoulDiceView
                soulDiceAug={soulDiceAug}
                activePokemon={activePokemon}
                onSelect={(aug, opts) => {
                  emitSelect(aug, opts);
                  setSoulDiceAug(null);
                }}
                onCancel={() => setSoulDiceAug(null)}
              />
            ) : switchSelectAug ? (
              <AugmentSwitchSelectView
                switchSelectAug={switchSelectAug}
                activePokemon={activePokemon}
                battle={battle}
                onSelect={(aug, opts) => {
                  emitSelect(aug, opts);
                  setSwitchSelectAug(null);
                }}
                onBack={() => {
                  setSwitchSelectAug(null);
                }}
              />
            ) : allySelectAug ? (
              <AugmentAllySelectView
                allySelectAug={allySelectAug}
                battle={battle}
                team={resolvedTeam}
                onSelect={(aug, opts) => {
                  emitSelect(aug, opts);
                  setAllySelectAug(null);
                  setShopAug(null);
                }}
                onCancel={() => {
                  setAllySelectAug(null);
                  setShopAug(null);
                }}
              />
            ) : skillSelectAug ? (
              <AugmentSkillSelectView
                skillSelectAug={skillSelectAug}
                activePokemon={activePokemon}
                battle={battle}
                selectedType={selectedType}
                selectedChangeSkillName={selectedChangeSkillName}
                isPeekMode={isPeekMode}
                setIsPeekMode={setIsPeekMode}
                onSelect={(aug, opts) => {
                  emitSelect(aug, opts);
                  setSkillSelectAug(null);
                  setSwitchSelectAug(null);
                  setAllySelectAug(null);
                  setShopAug(null);
                  setSelectedType(null);
                  setAllSkillSelectAug(null);
                  setSelectedChangeSkillName(null);
                }}
                onBack={() => {
                  if (skillSelectAug?.id === "hiddenPower" || skillSelectAug?.id === "terastal") {
                    setTypeSelectAug(skillSelectAug);
                    setSkillSelectAug(null);
                    setSwitchSelectAug(null);
                    setAllySelectAug(null);
                    setShopAug(null);
                  } else if (skillSelectAug?.id === "changeSkill" || skillSelectAug?.id === "oneHitWonder") {
                    setAllSkillSelectAug(skillSelectAug);
                    setSkillSelectAug(null);
                    setSwitchSelectAug(null);
                    setAllySelectAug(null);
                    setShopAug(null);
                  } else {
                    setSkillSelectAug(null);
                    setSwitchSelectAug(null);
                    setAllySelectAug(null);
                    setShopAug(null);
                  }
                }}
              />
            ) : typeSelectAug ? (
              <AugmentTypeSelectView
                typeSelectAug={typeSelectAug}
                activePokemon={activePokemon}
                selectedType={selectedType}
                setSelectedType={setSelectedType}
                onNext={(type) => {
                  setSelectedType(type);
                  setSkillSelectAug(typeSelectAug);
                  setTypeSelectAug(null);
                }}
                onSelect={(aug, opts) => {
                  emitSelect(aug, opts);
                  setTypeSelectAug(null);
                  setSelectedType(null);
                }}
                onCancel={() => {
                  setTypeSelectAug(null);
                  setSelectedType(null);
                }}
              />
            ) : (
              <>
                <HeaderArea $isWideList={isDesktopWideList}>
                  <HeaderTopRow>
                    <TitleGroup>
                      <Title>{isTitanSelection ? "전설의 거인: 특성 증강 선택" : "증강 선택"}</Title>
                      {activePokemon &&
                        !isTitanSelection &&
                        (dockTeam.length > 1 ? (
                          <HeaderTeamPills>
                            {dockTeam.map((poke, idx) => {
                              const isSelected = isSamePoke(activePokemon, poke);
                              const count = getNormalAugmentCount(poke);
                              const maxSlots = getMaxAugmentSlots(poke, battle);
                              return (
                                <HeaderPokemonPill
                                  key={getPokeKey(poke, idx)}
                                  type="button"
                                  $isSelected={isSelected}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (isSelected) {
                                      if (isPeekMode) setIsPeekMode(false);
                                      setDetailPokemon(poke);
                                    } else {
                                      handleSelectPokemon(poke);
                                    }
                                  }}
                                  title={`${poke.name} (보유 증강 ${count}/${maxSlots})`}
                                >
                                  <HeaderPillImg
                                    src={`/pokemon/img/pokemon/${poke.uniqueKey}.webp`}
                                    alt={poke.name}
                                    onError={(e) => {
                                      e.currentTarget.src = "/pokemon/img/pokemon/0000.webp";
                                    }}
                                  />
                                  <HeaderPillCountBadge $hasAugment={count > 0}>
                                    {count}/{maxSlots}
                                  </HeaderPillCountBadge>
                                </HeaderPokemonPill>
                              );
                            })}
                          </HeaderTeamPills>
                        ) : (
                          <HeaderPokemonPill
                            type="button"
                            $isSelected={false}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (isPeekMode) setIsPeekMode(false);
                              setDetailPokemon(activePokemon);
                            }}
                            title={`${activePokemon.name} (보유 증강 ${getNormalAugmentCount(activePokemon)}/${getMaxAugmentSlots(activePokemon, battle)}) - 클릭하여 상세정보`}
                          >
                            <HeaderPillImg
                              src={`/pokemon/img/pokemon/${activePokemon.uniqueKey}.webp`}
                              alt={activePokemon.name}
                              onError={(e) => {
                                e.currentTarget.src = "/pokemon/img/pokemon/0000.webp";
                              }}
                            />
                            <HeaderPillCountBadge $hasAugment={getNormalAugmentCount(activePokemon) > 0}>
                              {getNormalAugmentCount(activePokemon)}/{getMaxAugmentSlots(activePokemon, battle)}
                            </HeaderPillCountBadge>
                          </HeaderPokemonPill>
                        ))}
                    </TitleGroup>
                    <HeaderRightGroup>
                      {!showAllList && (
                        <HeaderViewToggleButton
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleViewMode();
                          }}
                          title={isCarouselMode ? "목록 보기로 전환" : "카드 크게 보기로 전환"}
                          aria-label={isCarouselMode ? "목록 보기로 전환" : "카드 보기로 전환"}
                        >
                          {isCarouselMode ? (
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round">
                              <line x1="4" y1="7" x2="20" y2="7" />
                              <line x1="4" y1="12" x2="20" y2="12" />
                              <line x1="4" y1="17" x2="20" y2="17" />
                            </svg>
                          ) : (
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                              <rect x="6" y="4" width="12" height="16" rx="2" />
                              <line x1="3" y1="7" x2="3" y2="17" />
                              <line x1="21" y1="7" x2="21" y2="17" />
                            </svg>
                          )}
                        </HeaderViewToggleButton>
                      )}
                      {!isPeekMode && (
                        <HeaderPeekButton
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsPeekMode(true);
                          }}
                          title="모달 흐리게 (필드 확인)"
                        >
                          흐리게
                        </HeaderPeekButton>
                      )}
                      <CloseButton
                        data-autotest="augment-close"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (onClose) onClose();
                        }}
                        title="닫기"
                      >
                        ✕
                      </CloseButton>
                    </HeaderRightGroup>
                  </HeaderTopRow>
                  {showAllList && (
                    <SearchContainer onClick={(e) => e.stopPropagation()}>
                      <SearchInputWrap>
                        <SearchInput
                          ref={searchInputRef}
                          type="text"
                          placeholder="증강 이름으로 검색..."
                          value={searchTerm}
                          style={{ outline: showFocus && keyboardFocusZone === "searchInput" ? "2px solid #fde047" : "none", outlineOffset: "2px" }}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              e.target.blur();
                            }
                          }}
                        />
                        {searchTerm && (
                          <SearchClearButton
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSearchTerm("");
                            }}
                            title="검색어 지우기"
                          >
                            ✕
                          </SearchClearButton>
                        )}
                      </SearchInputWrap>
                      {(() => {
                        const currentIdx = TEST_FILTER_CYCLE.findIndex((item) => item.key === categoryFilter);
                        const activeItem = TEST_FILTER_CYCLE[currentIdx === -1 ? 0 : currentIdx];
                        return (
                          <FilterDropdownWrap ref={filterDropdownRef}>
                            <FilterCycleButton
                              type="button"
                              $active={Boolean(activeItem.key)}
                              $variant={activeItem.variant}
                              style={{ outline: showFocus && keyboardFocusZone === "filterCycle" ? "2px solid #fde047" : "none", outlineOffset: "2px" }}
                              onClick={(e) => {
                                e.stopPropagation();
                                setIsFilterMenuOpen((prev) => !prev);
                              }}
                              title="클릭하여 필터 목록 열기"
                            >
                              <span>{activeItem.label}</span>
                              <span style={{ fontSize: "0.7rem", opacity: 0.85 }}>{isFilterMenuOpen ? "▲" : "▼"}</span>
                            </FilterCycleButton>
                            {isFilterMenuOpen && (
                              <FilterMenu onClick={(e) => e.stopPropagation()}>
                                {TEST_FILTER_CYCLE.map((item) => {
                                  const isActive = item.key === categoryFilter;
                                  return (
                                    <FilterMenuItem
                                      key={item.key || "all"}
                                      type="button"
                                      $selected={isActive}
                                      $active={Boolean(item.key)}
                                      $variant={item.variant}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setCategoryFilter(item.key);
                                        setSearchTerm("");
                                        setIsFilterMenuOpen(false);
                                      }}
                                    >
                                      <span>{item.label.replace(/^필터:\s*/, "")}</span>
                                      {isActive && <span>✓</span>}
                                    </FilterMenuItem>
                                  );
                                })}
                              </FilterMenu>
                            )}
                          </FilterDropdownWrap>
                        );
                      })()}
                    </SearchContainer>
                  )}
                </HeaderArea>

                <ListStageOuter
                  $isWideList={isDesktopWideList}
                  onTouchStart={(e) => {
                    if ((!showAllList && isCarouselMode) || isTitanSelection || dockTeam.length <= 1) return;
                    const t = e.touches?.[0];
                    touchStartPosRef.current = t ? { x: t.clientX, y: t.clientY } : null;
                  }}
                  onTouchCancel={() => {
                    touchStartPosRef.current = null;
                  }}
                  onTouchEnd={(e) => {
                    if ((!showAllList && isCarouselMode) || isTitanSelection || dockTeam.length <= 1 || !touchStartPosRef.current) return;
                    const t = e.changedTouches?.[0];
                    const start = touchStartPosRef.current;
                    touchStartPosRef.current = null;
                    if (!t) return;
                    const diffX = t.clientX - start.x;
                    const diffY = t.clientY - start.y;
                    if (Math.abs(diffX) >= 56 && Math.abs(diffX) > Math.abs(diffY) * 1.6) {
                      const curIdx = dockTeam.findIndex((p) => p === activePokemon || p?.id === activePokemon?.id);
                      const baseIdx = curIdx >= 0 ? curIdx : 0;
                      const nextPokeIdx = diffX > 0 ? (baseIdx - 1 + dockTeam.length) % dockTeam.length : (baseIdx + 1) % dockTeam.length;
                      handleSelectPokemon(dockTeam[nextPokeIdx]);
                    }
                  }}
                >
                  <CardContainer $isAll={showAllList} $isTeamBoard={isDesktopListAll} $teamCount={teamWithChoices.length} $isWideList={isDesktopWideList} $isCarousel={isCarouselMode && !showAllList} $hasBottomRightOverlay={isTestMode && !isTitanSelection && (!isCarouselMode || showAllList)} onClick={() => setSelectedAugment(null)}>
                    {showAllList ? (
                      allEligible.length === 0 && allIneligible.length === 0 ? (
                        <EmptyChoiceText>등록된 증강이 없습니다.</EmptyChoiceText>
                      ) : (
                        <>
                          {categoryFilter === "deleted"
                            ? allEligible.map((aug, index) => {
                                const descText = typeof aug.desc === "function" ? aug.desc(activePokemon) : aug.desc || "";
                                return (
                                  <AugmentCard key={`deleted-${aug.id || index}`} onClick={(e) => e.stopPropagation()} style={{ cursor: "default" }}>
                                    <IconCol>
                                      <IconWrapper>
                                        <AugmentIcon id={aug.id} size={36} pokemon={activePokemon} shiftUp={aug.shiftUp} imageOptions={aug.imageOptions} />
                                      </IconWrapper>
                                    </IconCol>
                                    <CardContent>
                                      <CardTitleRow>
                                        <CardTitle $nameLength={aug.name?.length || 0}>{aug.name}</CardTitle>
                                      </CardTitleRow>
                                      <CardDescription>{descText}</CardDescription>
                                    </CardContent>
                                  </AugmentCard>
                                );
                              })
                            : allEligible.map((aug, index) => renderAugmentListCard(aug, index, activePokemon, { forceShowWeight: true }))}

                          {allIneligible.length > 0 && (
                            <>
                              <IneligibleDivider>
                                <span>선택 불가 증강 ({allIneligible.length})</span>
                              </IneligibleDivider>
                              {allIneligible.map((aug, index) => {
                                const augType = getAugmentType(aug);
                                const isCurse = augType === AUGMENT_TYPE.CURSE;
                                const isSynergy = augType === AUGMENT_TYPE.SYNERGY;
                                const isBuff = augType === AUGMENT_TYPE.BUFF;
                                const isInstant = augType === AUGMENT_TYPE.NORMAL && aug?.cost === "-";
                                const topRightBadge = getAugmentTopRightBadge(aug);
                                return (
                                  <AugmentCard key={`ineligible-${aug.id || index}`} $isPeek={isPeekMode} $disabled={true} $isBuff={isBuff} $isBuffGrant={isBuffAugment(aug) && !isBuff} $isReplacement={isReplacementAugment(aug)} $isCurse={isCurse} $isSynergy={isSynergy} $isBattle={isBattleAugment(aug)} $isItem={isItemAugment(aug)} $isShop={isShopAugment(aug)} $customColor={getAugmentCustomColor(aug)} $isUltimate={isUltimateSkillAugment(aug)} $isSkill={isSkillAugment(aug)} onClick={(e) => e.stopPropagation()} title="이 포켓몬은 해당 증강의 선택 조건을 만족하지 않거나 이미 보유 중입니다.">
                                    {topRightBadge && (
                                      <TopRightSynergyBadge $variant={topRightBadge.variant} $typeColor={getAugmentCustomColor(aug) || (isSkillAugment(aug) ? getSkillAugmentTypeColor(aug, activePokemon) : null)} $isUltimate={isUltimateSkillAugment(aug)}>
                                        {topRightBadge.label}
                                      </TopRightSynergyBadge>
                                    )}
                                    <BottomRightWeightBadge $penaltyLevel={getRejectedPenaltyLevel(aug)}>{formatAugmentWeight(aug)}</BottomRightWeightBadge>
                                    <IconCol>
                                      <IconWrapper>
                                        <AugmentIcon id={aug.id} size={36} pokemon={activePokemon} shiftUp={aug.shiftUp} imageOptions={aug.imageOptions} />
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
                                        <SkillBadge $typeColor={getSkillAugmentTypeColor(aug, activePokemon)} $isUltimate={isUltimateSkillAugment(aug)}>
                                          기술
                                        </SkillBadge>
                                      ) : isInstant ? (
                                        <InstantBadge>즉발</InstantBadge>
                                      ) : null}
                                    </IconCol>
                                    <CardContent>
                                      <CardTitleRow>
                                        <CardTitle $nameLength={aug.name?.length || 0}>{aug.name}</CardTitle>
                                        <IneligibleBadge>선택 불가</IneligibleBadge>
                                      </CardTitleRow>
                                      <CardDescription>{isSkillAugment(aug) ? renderSkillTypeAccentedText(getAugmentSelDesc(aug, activePokemon, battle)) : aug?.fixedTeraType ? renderSkillTypeAccentedText(getAugmentSelDesc(aug, activePokemon, battle), { firstOnly: true }) : getAugmentSelDesc(aug, activePokemon, battle)}</CardDescription>
                                    </CardContent>
                                  </AugmentCard>
                                );
                              })}
                            </>
                          )}
                        </>
                      )
                    ) : isCarouselMode ? (
                      carouselItems.length === 0 ? (
                        <EmptyChoiceText>선택 가능한 증강이 없습니다.</EmptyChoiceText>
                      ) : (
                        (() => {
                          const len = carouselItems.length;
                          const prevIdx = (safeCarouselIdx - 1 + len) % len;
                          const nextIdx = (safeCarouselIdx + 1) % len;
                          const renderBadge = (aug, targetPoke) => {
                            const augType = getAugmentType(aug);
                            const isCurse = augType === AUGMENT_TYPE.CURSE;
                            const isBuff = augType === AUGMENT_TYPE.BUFF;
                            const isInstant = augType === AUGMENT_TYPE.NORMAL && aug?.cost === "-";
                            if (isCurse) return <CurseBadge>{isPermanentAugment(aug) ? "영구 디버프" : "디버프"}</CurseBadge>;
                            if (isBattleAugment(aug)) return <FieldBadge>필드</FieldBadge>;
                            if (isBuff) return <BuffBadge>{isPermanentAugment(aug) ? "영구버프" : "버프"}</BuffBadge>;
                            if (PERM_BUFF_GRANTING_AUGMENTS.has(aug.id)) return <BuffBadge>영구버프</BuffBadge>;
                            if (BUFF_GRANTING_AUGMENTS.has(aug.id)) return <BuffBadge>버프</BuffBadge>;
                            if (isItemAugment(aug)) return <ItemBadge>아이템</ItemBadge>;
                            if (isShopAugment(aug)) return <ShopBadge>상점</ShopBadge>;
                            if (isExclusiveAugment(aug)) return <ExclusiveBadge>전용</ExclusiveBadge>;
                            if (isSkillAugment(aug)) {
                              return (
                                <SkillBadge $typeColor={getSkillAugmentTypeColor(aug, targetPoke)} $isUltimate={isUltimateSkillAugment(aug)}>
                                  기술
                                </SkillBadge>
                              );
                            }
                            if (isInstant) return <InstantBadge>즉발</InstantBadge>;
                            return null;
                          };
                          const renderBigCard = (item, role) => {
                            const { aug, pokemon: cardPoke } = item;
                            const augType = getAugmentType(aug);
                            const isCurse = augType === AUGMENT_TYPE.CURSE;
                            const isSynergy = augType === AUGMENT_TYPE.SYNERGY;
                            const isBuff = augType === AUGMENT_TYPE.BUFF;
                            const topRightBadge = getAugmentTopRightBadge(aug);
                            const previewSample = getPreviewSample(aug.id);
                            const synergyData = getAugmentSynergyInfo(aug.id);
                            const grantData = getAugmentGrantInfo(aug.id);
                            const isNoUnfairMiss = aug.id === "noUnfairMiss";
                            const hasPreview = Boolean(previewSample || synergyData || grantData || isNoUnfairMiss);
                            const isSide = role !== "center";
                            const isCardSelected = !isSide && selectedAugment?.id === aug.id;
                            return (
                              <CarouselBigCard
                                data-autotest={!isSide ? "augment-card" : undefined}
                                key={`${role}-${getPokeKey(cardPoke, 0)}-${aug.id}`}
                                $role={role}
                                $isPeek={isPeekMode}
                                $isSelected={isCardSelected}
                                $isBuff={isBuff}
                                $isBuffGrant={isBuffAugment(aug) && !isBuff}
                                $isReplacement={isReplacementAugment(aug)}
                                $isCurse={isCurse}
                                $isSynergy={isSynergy}
                                $isBattle={isBattleAugment(aug)}
                                $isItem={isItemAugment(aug)}
                                $isShop={isShopAugment(aug)}
                                $customColor={getAugmentCustomColor(aug)}
                                $isUltimate={isUltimateSkillAugment(aug)}
                                $isSkill={isSkillAugment(aug)}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (role === "prev") {
                                    setSelectedAugment(null);
                                    setCarouselIdx(prevIdx);
                                  } else if (role === "next") {
                                    setSelectedAugment(null);
                                    setCarouselIdx(nextIdx);
                                  } else {
                                    handleCardClick(e, aug);
                                  }
                                }}
                              >
                                {!isSide && topRightBadge && (
                                  <TopRightSynergyBadge $variant={topRightBadge.variant} $typeColor={getAugmentCustomColor(aug) || (isSkillAugment(aug) ? getSkillAugmentTypeColor(aug, cardPoke) : null)} $isUltimate={isUltimateSkillAugment(aug)}>
                                    {topRightBadge.label}
                                  </TopRightSynergyBadge>
                                )}
                                {!isSide && isTestMode && (
                                  <BottomRightWeightBadge $isCarousel $penaltyLevel={getRejectedPenaltyLevel(aug)}>
                                    {formatAugmentWeight(aug)}
                                  </BottomRightWeightBadge>
                                )}
                                <CarouselCardBody
                                  onClick={(e) => {
                                    if (!isSide) e.stopPropagation();
                                  }}
                                >
                                  <CarouselIconBox>
                                    <AugmentIcon id={aug.id} size={70} pokemon={cardPoke} shiftUp={aug.shiftUp} imageOptions={aug.imageOptions} />
                                  </CarouselIconBox>
                                  {renderBadge(aug, cardPoke)}
                                  <CarouselCardTitle>{aug.name}</CarouselCardTitle>
                                  <CarouselCardDesc>{isSkillAugment(aug) ? renderSkillTypeAccentedText(getAugmentSelDesc(aug, cardPoke, battle)) : aug?.fixedTeraType ? renderSkillTypeAccentedText(getAugmentSelDesc(aug, cardPoke, battle), { firstOnly: true }) : getAugmentSelDesc(aug, cardPoke, battle)}</CarouselCardDesc>
                                </CarouselCardBody>
                                {!isSide && (
                                  <CarouselCardFooter onClick={(e) => e.stopPropagation()}>
                                    <CarouselFooterButton type="button" data-autotest="augment-confirm" $variant="confirm" $isKeyboardFocused={Boolean(isCardSelected && showFocus && keyboardFocusZone === "augment" && augmentActionFocus === "confirm")} onClick={(e) => handleConfirm(e, aug)}>
                                      선택
                                    </CarouselFooterButton>
                                    {hasPreview && (
                                      <CarouselFooterButton type="button" $variant="info" $isKeyboardFocused={Boolean(isCardSelected && showFocus && keyboardFocusZone === "augment" && augmentActionFocus === "info")} onClick={(e) => handleOpenPreview(e, aug.id)}>
                                        {isLinkageAugment(aug) ? "연계정보" : isSynergy ? "시너지정보" : "상세정보"}
                                      </CarouselFooterButton>
                                    )}
                                  </CarouselCardFooter>
                                )}
                              </CarouselBigCard>
                            );
                          };
                          return (
                            <CarouselWrapper
                              onTouchStart={(e) => {
                                const t = e.touches?.[0];
                                touchStartPosRef.current = t ? { x: t.clientX, y: t.clientY } : null;
                              }}
                              onTouchCancel={() => {
                                touchStartPosRef.current = null;
                              }}
                              onTouchEnd={(e) => {
                                if (len <= 1 || !touchStartPosRef.current) return;
                                const t = e.changedTouches?.[0];
                                const start = touchStartPosRef.current;
                                touchStartPosRef.current = null;
                                if (!t) return;
                                const diffX = t.clientX - start.x;
                                const diffY = t.clientY - start.y;
                                if (Math.abs(diffX) >= 56 && Math.abs(diffX) > Math.abs(diffY) * 1.6) {
                                  setSelectedAugment(null);
                                  setCarouselIdx((prev) => (diffX > 0 ? (prev - 1 + len) % len : (prev + 1) % len));
                                }
                              }}
                            >
                              <CarouselPagination>
                                {carouselItems.map((it, i) => (
                                  <CarouselDot
                                    key={`dot-${i}`}
                                    type="button"
                                    $active={i === safeCarouselIdx}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedAugment(null);
                                      setCarouselIdx(i);
                                    }}
                                    title={`${it.pokemon?.name || ""} - ${it.aug?.name || ""}`}
                                  />
                                ))}
                                <CarouselCounter>
                                  {safeCarouselIdx + 1} / {len}
                                </CarouselCounter>
                              </CarouselPagination>
                              <CarouselStage>
                                {len > 1 && (
                                  <CarouselNavButton
                                    type="button"
                                    $side="left"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedAugment(null);
                                      setCarouselIdx(prevIdx);
                                    }}
                                    title="이전 증강"
                                  >
                                    ‹
                                  </CarouselNavButton>
                                )}
                                {len > 1 && renderBigCard(carouselItems[prevIdx], "prev")}
                                {renderBigCard(carouselItems[safeCarouselIdx], "center")}
                                {len > 1 && renderBigCard(carouselItems[nextIdx], "next")}
                                {len > 1 && (
                                  <CarouselNavButton
                                    type="button"
                                    $side="right"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedAugment(null);
                                      setCarouselIdx(nextIdx);
                                    }}
                                    title="다음 증강"
                                  >
                                    ›
                                  </CarouselNavButton>
                                )}
                              </CarouselStage>
                            </CarouselWrapper>
                          );
                        })()
                      )
                    ) : isDesktopListAll ? (
                      teamWithChoices.map((poke) => {
                        const pokeIdx = resolvedTeam.findIndex((p) => isSamePoke(p, poke));
                        const pokeChoices = getChoicesForPokemon(poke, pokeIdx >= 0 ? pokeIdx : 0);
                        const isColActive = isSamePoke(activePokemon, poke);
                        const isFieldPoke = isBattlePlayerActive(poke, battle);
                        const count = getNormalAugmentCount(poke);
                        const maxSlots = getMaxAugmentSlots(poke, battle);
                        return (
                          <TeamColumn key={getPokeKey(poke, pokeIdx >= 0 ? pokeIdx : 0)} $isActive={isColActive} onClick={(e) => e.stopPropagation()}>
                            <TeamColumnHeader
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSelectPokemon(poke);
                              }}
                              title={`${poke.name} (보유 증강 ${count}/${maxSlots})`}
                            >
                              <TeamColumnPokeInfo>
                                <TeamColumnPokeImg
                                  src={`/pokemon/img/pokemon/${poke.uniqueKey}.webp`}
                                  alt={poke.name}
                                  onError={(e) => {
                                    e.currentTarget.src = "/pokemon/img/pokemon/0000.webp";
                                  }}
                                />
                                <TeamColumnPokeName>{poke.name}</TeamColumnPokeName>
                                {isFieldPoke && <TeamColumnFieldTag>필드</TeamColumnFieldTag>}
                                <HeaderPillCountBadge $hasAugment={count > 0}>
                                  {count}/{maxSlots}
                                </HeaderPillCountBadge>
                              </TeamColumnPokeInfo>
                              <TeamColumnDetailButton
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (isPeekMode) setIsPeekMode(false);
                                  setDetailPokemon(poke);
                                }}
                                title={`${poke.name} 상세정보 보기`}
                              >
                                상세정보
                              </TeamColumnDetailButton>
                            </TeamColumnHeader>
                            <TeamColumnCards>{pokeChoices.length === 0 ? <EmptyChoiceText>선택 가능한 증강이 없습니다.</EmptyChoiceText> : pokeChoices.map((aug, index) => renderAugmentListCard(aug, index, poke, { isCompact: true }))}</TeamColumnCards>
                          </TeamColumn>
                        );
                      })
                    ) : currentChoices.length === 0 ? (
                      <EmptyChoiceText>선택 가능한 증강이 없습니다.</EmptyChoiceText>
                    ) : (
                      currentChoices.map((aug, index) => renderAugmentListCard(aug, index, activePokemon))
                    )}
                  </CardContainer>
                </ListStageOuter>
              {isTestMode && !isTitanSelection && !isPeekMode && (
                <BottomRightFloatingOverlay $isWideList={isDesktopWideList} $isBottomDocked={!isSubViewOpen}>
                  {!showAllList && (
                    <HeaderIconButton type="button" onClick={handleRerollChoices} title="테스트 모드: 팀 증강 추첨 다시 돌리기" aria-label="리롤">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                        <polyline points="21 3 21 9 15 9" />
                      </svg>
                    </HeaderIconButton>
                  )}
                  <HeaderTestPillButton
                    type="button"
                    $active={showAllList}
                    style={{ outline: showFocus && keyboardFocusZone === "allList" ? "2px solid #fde047" : "none", outlineOffset: "2px" }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowAllList((prev) => !prev);
                      setSelectedAugment(null);
                    }}
                    title={showAllList ? "3개 추첨 모드로 전환" : "모든 증강 목록 보기 (글자순)"}
                    aria-label={showAllList ? "추첨 목록으로 이동" : "증강 목록으로 이동"}
                  >
                    test
                  </HeaderTestPillButton>
                </BottomRightFloatingOverlay>
              )}
              </>
            )}
          </ModalContainer>
        </ModalWrapper>
      </ModalOverlay>

      {isStatusOpen && <AugmentStatusModal battle={battle} team={resolvedTeam} onClose={() => setIsStatusOpen(false)} />}
      {shopAug && (
        <ShopModal
          battle={battle}
          shopType={shopAug.id === "gemShop" ? "gem" : shopAug.id === "potionShop" ? "potion" : shopAug.id === "bombShop" ? "bomb" : "merchant"}
          onComplete={(opts) => {
            emitSelect(shopAug, opts);
            setShopAug(null);
          }}
          onCancel={() => setShopAug(null)}
        />
      )}
      {detailPokemon && <TradeInfoModal pokemon={detailPokemon} pokemonList={resolvedTeam} battle={battle} onClose={() => setDetailPokemon(null)} />}
      {previewInfo && <AugmentPokemonPreviewModal augmentId={previewInfo.augmentId} pokemon={previewInfo.pokemon} onClose={() => setPreviewInfo(null)} />}
      {synergyPreviewInfo && <AugmentSynergyPreviewModal synergy={synergyPreviewInfo.synergy} activeAugmentId={synergyPreviewInfo.augmentId} activePokemon={activePokemon} battle={battle} team={resolvedTeam} onClose={() => setSynergyPreviewInfo(null)} />}
      {grantPreviewInfo && <AugmentGrantPreviewModal augmentId={grantPreviewInfo.augmentId} grantInfo={grantPreviewInfo.grant} pokemon={activePokemon} battle={battle} onClose={() => setGrantPreviewInfo(null)} />}
      {noUnfairMissPreviewOpen && <AugmentNoUnfairMissPreviewModal pokemon={activePokemon} battle={battle} onClose={() => setNoUnfairMissPreviewOpen(false)} />}
      {poolSelectAug && (
        <AugmentPoolSelectView
          title={poolSelectAug.name}
          subtitle={poolSelectAug.desc}
          candidates={getEligibleAugmentsFromPool(poolSelectAug.selectFromPoolIds, activePokemon, battle, resolvedTeam)}
          pokemon={activePokemon}
          battle={battle}
          onSelect={(chosenAug) => {
            setPoolSelectAug(null);
            handleConfirm(null, chosenAug, activePokemon);
          }}
          onClose={() => setPoolSelectAug(null)}
        />
      )}
      {allSkillSelectAug && (
        <AugmentAllSkillModal
          activePokemon={activePokemon}
          initialSelectedSkillName={selectedChangeSkillName}
          title={allSkillSelectAug.id === "oneHitWonder" ? "단발 고위력기 선택" : "기술 선택"}
          candidates={allSkillSelectAug.id === "oneHitWonder" ? getSingleOnceSpecialAttackSkills() : null}
          onConfirm={(skillName) => {
            setSelectedChangeSkillName(skillName);
            setSkillSelectAug(allSkillSelectAug);
            setAllSkillSelectAug(null);
          }}
          onClose={() => {
            setAllSkillSelectAug(null);
            setSelectedChangeSkillName(null);
          }}
        />
      )}
    </>
  );
};

export default AugmentSelectModal;

// 증강 이름 정렬 비교 함수 (" 로 시작하는 항목은 맨 뒤로 배치)
const compareAugmentNames = (a, b) => {
  const nameA = typeof a === "string" ? a : a?.name || "";
  const nameB = typeof b === "string" ? b : b?.name || "";
  const aQuote = nameA.startsWith('"') || nameA.startsWith("“");
  const bQuote = nameB.startsWith('"') || nameB.startsWith("“");

  if (aQuote && !bQuote) return 1;
  if (!aQuote && bQuote) return -1;
  return nameA.localeCompare(nameB, "ko");
};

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
  background-color: ${(props) => (props.$isBottomDocked ? "transparent" : props.$isPeek ? "rgba(0, 0, 0, 0.05)" : "rgba(0, 0, 0, 0.6)")};
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
  display: flex;
  justify-content: center;
  align-items: ${(props) => (props.$isBottomDocked ? "flex-end" : "center")};
  z-index: 10000;
  animation: ${fadeIn} 0.2s ease-out;
  padding: ${(props) => (props.$isBottomDocked ? "0" : "16px")};
  box-sizing: border-box;
  transition: background-color 0.2s ease;
  touch-action: pan-y;
  overscroll-behavior: none;
  cursor: ${(props) => (props.$isBottomDocked || props.$isPeek ? "default" : "pointer")};

  @media (max-width: 480px) {
    padding: ${(props) => (props.$isBottomDocked ? "0" : "8px")};
  }
`;

const ModalWrapper = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  max-width: ${(props) => (props.$isBottomDocked ? "100%" : "430px")};
  gap: ${(props) => (props.$isBottomDocked ? "0" : "12px")};
  position: relative;
  z-index: 10001;

  @media (max-width: 480px) {
    width: ${(props) => (props.$isBottomDocked ? "100%" : "96%")};
    gap: ${(props) => (props.$isBottomDocked ? "0" : "8px")};
  }

  ${(props) =>
    props.$isScout &&
    `
      max-width: 620px;
      @media (max-width: 760px) {
        max-width: 100%;
      }
    `}
`;

const ModalContainer = styled.div`
  background: rgba(15, 20, 28, 0.96);
  border: ${(props) => (props.$isBottomDocked ? "none" : "1px solid rgba(255, 255, 255, 0.12)")};
  border-top: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: ${(props) => (props.$isBottomDocked ? "12px 12px 0 0" : "12px")};
  padding: ${(props) => (props.$isBottomDocked ? "6px 10px calc(7.5vh + 6px)" : "18px 16px")};
  width: 100%;
  max-width: ${(props) => (props.$isBottomDocked ? "100%" : "430px")};
  height: ${(props) => (props.$isBottomDocked ? "57vh" : "500px")};
  max-height: ${(props) => (props.$isBottomDocked ? "57vh" : "74vh")};
  display: flex;
  flex-direction: column;
  align-items: center;
  box-shadow: ${(props) => (props.$isBottomDocked ? "0 -8px 28px rgba(0, 0, 0, 0.8)" : "0 10px 30px rgba(0, 0, 0, 0.8)")};
  position: relative;
  overflow: hidden;
  touch-action: pan-y;
  box-sizing: border-box;
  opacity: ${(props) => (props.$isPeek ? 0.15 : 1)};
  transition:
    opacity 0.2s ease,
    border-color 0.2s ease;
  cursor: ${(props) => (props.$isPeek ? "pointer" : "default")};

  @media (max-width: 480px) {
    padding: ${(props) => (props.$isBottomDocked ? "6px 8px calc(7.5vh + 4px)" : "14px 10px")};
    height: ${(props) => (props.$isBottomDocked ? "57vh" : "460px")};
    max-height: ${(props) => (props.$isBottomDocked ? "57vh" : "76vh")};
  }

  ${(props) =>
    props.$isScout &&
    `
      max-width: 620px;
      height: 64vh;
      max-height: 640px;
      min-height: 0;
      padding: 14px;
      align-items: stretch;
      overflow-x: hidden;
      overflow-y: auto;
      background: linear-gradient(180deg, rgba(15, 23, 42, 0.96), rgba(20, 45, 50, 0.97));
      &::before {
        display: none;
      }
      @media (max-width: 760px) {
        height: 66vh;
        min-height: 0;
        padding: 10px;
      }
    `}
`;

const HeaderArea = styled.div`
  width: 100%;
  max-width: 460px;
  margin-bottom: 2px;
  flex-shrink: 0;

  @media (min-width: 769px) {
    max-width: ${(props) => (props.$isWideList ? "min(1360px, calc(100vw - 24px))" : "920px")};
  }
`;

const HeaderTopRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
`;

const Title = styled.h2`
  margin: 0;
  font-size: 1.09rem;
  font-weight: 700;
  color: #ffffff;
  letter-spacing: 0.4px;
`;

const HeaderIconButton = styled.button`
  width: 34px;
  height: 34px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(15, 23, 42, 0.94);
  border: 1px solid rgba(148, 163, 184, 0.45);
  color: #e2e8f0;
  cursor: pointer;
  padding: 0;
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.55);
  transition: all 0.15s ease;

  &:hover {
    border-color: #64ffda;
    color: #64ffda;
    transform: scale(1.05);
  }

  &:active {
    transform: scale(0.95);
  }
`;

const HeaderTestPillButton = styled.button`
  height: 34px;
  padding: 0 13px;
  border-radius: 17px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.82rem;
  font-weight: 800;
  font-family: inherit;
  letter-spacing: 0.3px;
  background: ${(props) => (props.$active ? "rgba(20, 184, 166, 0.94)" : "rgba(15, 23, 42, 0.94)")};
  border: 1px solid ${(props) => (props.$active ? "#64ffda" : "rgba(148, 163, 184, 0.45)")};
  color: ${(props) => (props.$active ? "#0f172a" : "#e2e8f0")};
  cursor: pointer;
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.55);
  transition: all 0.15s ease;

  &:hover {
    border-color: #64ffda;
  }

  &:active {
    transform: scale(0.95);
  }
`;

const BottomRightFloatingOverlay = styled.div`
  position: absolute;
  bottom: ${(props) => (props.$isBottomDocked ? "calc(7.5vh + 10px)" : "12px")};
  right: 12px;
  display: flex;
  align-items: center;
  gap: 8px;
  z-index: 25;
  pointer-events: auto;

  @media (max-width: 480px) {
    bottom: ${(props) => (props.$isBottomDocked ? "calc(7.5vh + 8px)" : "10px")};
    right: 10px;
  }

  @media (min-width: 769px) {
    right: ${(props) =>
      props.$isBottomDocked
        ? `max(16px, calc((100% - ${props.$isWideList ? "1360px" : "920px"}) / 2 + 8px))`
        : "14px"};
  }
`;

const TopFloatingBar = styled.div`
  position: absolute;
  bottom: calc(100% + 6px);
  left: 8px;
  right: 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  pointer-events: none;
  z-index: 10002;

  @media (min-width: 769px) {
    left: 50%;
    right: auto;
    width: ${(props) => (props.$isWideList ? "calc(100% - 24px)" : "calc(100% - 32px)")};
    max-width: ${(props) => (props.$isWideList ? "1360px" : "920px")};
    transform: translateX(-50%);
  }
`;

const TopFloatingLeftGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  pointer-events: auto;
`;

const PeekRestoreButton = styled.button`
  background: rgba(15, 20, 28, 0.95);
  border: 1px solid #64ffda;
  border-radius: 16px;
  color: #64ffda;
  font-size: 0.78rem;
  font-weight: 700;
  font-family: inherit;
  padding: 5px 14px;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.6);
  transition: all 0.15s ease;
  user-select: none;

  &:hover {
    background: #64ffda;
    color: #0f172a;
  }

  &:active {
    transform: scale(0.96);
  }
`;

const HeaderPeekButton = styled.button`
  height: 26px;
  padding: 0 10px;
  border-radius: 13px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: rgba(30, 41, 59, 0.9);
  border: 1px solid rgba(148, 163, 184, 0.4);
  color: #cbd5e1;
  font-size: 0.72rem;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
  user-select: none;

  &:hover {
    border-color: #64ffda;
    color: #64ffda;
  }

  &:active {
    transform: scale(0.96);
  }
`;

const HeaderRightGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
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

const HeaderViewToggleButton = styled.button`
  width: 26px;
  height: 26px;
  border-radius: 50%;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(30, 41, 59, 0.9);
  border: 1px solid rgba(148, 163, 184, 0.4);
  color: #e2e8f0;
  cursor: pointer;
  padding: 0;
  transition: all 0.15s ease;

  &:hover {
    border-color: #64ffda;
    color: #64ffda;
    transform: scale(1.05);
  }

  &:active {
    transform: scale(0.95);
  }
`;

const HeaderTeamPills = styled.div`
  display: flex;
  align-items: center;
  gap: 5px;
`;

const HeaderPokemonPill = styled.button`
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  min-width: 44px;
  min-height: 44px;
  padding: 3px 6px;
  border-radius: 8px;
  background: ${(props) => (props.$isSelected ? "rgba(20, 48, 64, 0.95)" : "rgba(15, 23, 42, 0.72)")};
  border: ${(props) => (props.$isSelected ? "1.5px solid #64ffda" : "1px solid rgba(148, 163, 184, 0.28)")};
  cursor: pointer;
  user-select: none;
  box-sizing: border-box;
  transition: all 0.15s ease;

  &:hover {
    border-color: rgba(100, 255, 218, 0.65);
    background: rgba(20, 48, 64, 0.85);
  }

  &:active {
    transform: scale(0.97);
  }

  @media (max-width: 480px) {
    min-width: 40px;
    min-height: 40px;
    gap: 1px;
    padding: 2px 5px;
  }
`;

const HeaderPillImg = styled.img`
  width: 24px;
  height: 24px;
  object-fit: contain;
  flex-shrink: 0;

  @media (max-width: 480px) {
    width: 22px;
    height: 22px;
  }
`;

const HeaderPillCountBadge = styled.span`
  font-size: 0.65rem;
  font-weight: 700;
  color: ${(props) => (props.$hasAugment ? "#64ffda" : "#cbd5e1")};
  background: ${(props) => (props.$hasAugment ? "rgba(100, 255, 218, 0.14)" : "rgba(255, 255, 255, 0.08)")};
  padding: 1px 5px;
  border-radius: 4px;
  line-height: 1.05;

  @media (max-width: 480px) {
    font-size: 0.6rem;
    padding: 1px 4px;
  }
`;

const ListStageOuter = styled.div`
  position: relative;
  width: 100%;
  max-width: 460px;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;

  @media (min-width: 769px) {
    max-width: ${(props) => (props.$isWideList ? "min(1360px, calc(100vw - 24px))" : "920px")};
  }
`;

const CardContainer = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
  max-width: 460px;
  box-sizing: border-box;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: ${(props) => (props.$hasBottomRightOverlay ? "0 2px 42px" : "0 2px")};
  margin-bottom: 0;

  @media (min-width: 769px) {
    max-width: ${(props) => (props.$isWideList ? "min(1360px, calc(100vw - 24px))" : "920px")};
    ${(props) =>
      props.$isTeamBoard
        ? `
        display: grid;
        grid-template-columns: repeat(${Math.max(1, props.$teamCount || 3)}, minmax(0, 1fr));
        gap: 10px;
        align-items: stretch;
        overflow: hidden;
      `
        : !props.$isCarousel &&
          `
        display: grid;
        grid-template-columns: repeat(${props.$isAll ? 3 : 2}, minmax(0, 1fr));
        gap: 8px;
        align-content: start;
      `}
  }

  &::-webkit-scrollbar {
    width: 6px;
  }
  &::-webkit-scrollbar-track {
    background: rgba(255, 255, 255, 0.04);
    border-radius: 4px;
  }
  &::-webkit-scrollbar-thumb {
    background: rgba(100, 255, 218, 0.35);
    border-radius: 4px;
  }
  &::-webkit-scrollbar-thumb:hover {
    background: rgba(100, 255, 218, 0.65);
  }
`;

const TeamColumn = styled.div`
  display: flex;
  flex-direction: column;
  min-height: 0;
  min-width: 0;
  background: ${(props) => (props.$isActive ? "rgba(20, 40, 56, 0.62)" : "rgba(15, 23, 42, 0.52)")};
  border: 1px solid ${(props) => (props.$isActive ? "rgba(100, 255, 218, 0.55)" : "rgba(148, 163, 184, 0.2)")};
  border-radius: 10px;
  padding: 5px 7px;
  box-sizing: border-box;
  overflow: hidden;
  transition:
    border-color 0.2s ease,
    background 0.2s ease;
`;

const TeamColumnHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-shrink: 0;
  padding: 2px 3px 5px;
  margin-bottom: 5px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.18);
  cursor: pointer;
  user-select: none;
`;

const TeamColumnPokeInfo = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
`;

const TeamColumnPokeImg = styled.img`
  width: 26px;
  height: 26px;
  object-fit: contain;
  flex-shrink: 0;
`;

const TeamColumnPokeName = styled.span`
  font-size: 0.82rem;
  font-weight: 700;
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const TeamColumnFieldTag = styled.span`
  font-size: 0.64rem;
  font-weight: 700;
  color: #34d399;
  background: rgba(16, 185, 129, 0.18);
  border: 1px solid rgba(52, 211, 153, 0.45);
  border-radius: 4px;
  padding: 1px 4px;
  flex-shrink: 0;
`;

const TeamColumnDetailButton = styled.button`
  height: 22px;
  padding: 0 8px;
  border-radius: 5px;
  background: rgba(15, 23, 42, 0.82);
  border: 1px solid rgba(100, 255, 218, 0.45);
  color: #64ffda;
  font-size: 0.7rem;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
  flex-shrink: 0;
  white-space: nowrap;
  transition: all 0.15s ease;

  &:hover {
    background: #64ffda;
    color: #0f172a;
  }
`;

const TeamColumnCards = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding-right: 1px;

  &::-webkit-scrollbar {
    width: 4px;
  }
  &::-webkit-scrollbar-track {
    background: transparent;
  }
  &::-webkit-scrollbar-thumb {
    background: rgba(100, 255, 218, 0.3);
    border-radius: 4px;
  }
`;

const TitleGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const AllListButton = styled.button`
  background: ${(props) => (props.$active ? "rgba(100, 255, 218, 0.2)" : "rgba(255, 255, 255, 0.08)")};
  border: 1px solid ${(props) => (props.$active ? "rgba(100, 255, 218, 0.6)" : "rgba(255, 255, 255, 0.2)")};
  border-radius: 6px;
  color: ${(props) => (props.$active ? "#64ffda" : "#cbd5e1")};
  font-size: 0.76rem;
  font-weight: 700;
  font-family: inherit;
  padding: 4px 9px;
  cursor: pointer;
  transition: all 0.2s ease;
  user-select: none;
  white-space: nowrap;
  outline: ${(props) => (props.$isKeyboardFocused ? "2px solid #fde047" : "none")};
  outline-offset: 2px;
  box-shadow: ${(props) => (props.$isKeyboardFocused ? "0 0 12px rgba(253, 224, 71, 0.55)" : "none")};

  &:hover {
    background: rgba(100, 255, 218, 0.25);
    border-color: #64ffda;
    color: #ffffff;
    box-shadow: 0 0 10px rgba(100, 255, 218, 0.3);
  }

  &:active {
    transform: translateY(1px);
  }
`;

const IneligibleDivider = styled.div`
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  margin: 12px 0 6px;
  width: 100%;

  &::before,
  &::after {
    content: "";
    flex: 1;
    height: 1px;
    background: rgba(255, 255, 255, 0.12);
  }

  span {
    padding: 0 10px;
    font-size: 0.72rem;
    font-weight: 700;
    color: #f87171;
    letter-spacing: -0.2px;
  }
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
  top: 5px;
  right: 5px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 1.5px 7px;
  font-size: 0.68rem;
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

const InstantBadge = styled.span`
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

const SkillBadge = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 1px 4px;
  font-size: 0.62rem;
  font-weight: 700;
  color: ${(props) => (props.$typeColor ? "#ffffff" : "#cbd5e1")};
  background: ${(props) => (props.$typeColor ? hexToRgba(props.$typeColor, 0.55) : "rgba(148, 163, 184, 0.2)")};
  border: 1px solid ${(props) => (props.$typeColor ? props.$typeColor : "rgba(148, 163, 184, 0.55)")};
  ${(props) => (props.$typeColor ? "text-shadow: 0 1px 2px rgba(0, 0, 0, 0.65);" : "")}
  border-radius: 4px;
  white-space: nowrap;
`;

const IneligibleBadge = styled.span`
  font-size: 0.65rem;
  font-weight: 700;
  color: #f87171;
  background: rgba(239, 68, 68, 0.12);
  border: 1px solid rgba(239, 68, 68, 0.3);
  border-radius: 4px;
  padding: 1px 5px;
  margin-left: 6px;
  flex-shrink: 0;
`;

const CardTitleRow = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  width: 100%;
  box-sizing: border-box;
  margin-bottom: ${(props) => (props.$isCompact ? "2px" : "4px")};
  padding-right: 52px;

  @media (max-width: 480px) {
    margin-bottom: 2px;
  }
`;

const CardActionOverlay = styled.div`
  position: absolute;
  inset: 0;
  background: rgba(15, 23, 42, 0.65);
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  border-radius: 7px;
  z-index: 5;
  animation: ${fadeIn} 0.15s ease-out;
`;

const CardActionButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: ${(props) => (props.$isCompact ? "34px" : "44px")};
  width: ${(props) => (props.$isCompact ? "88px" : "100px")};
  padding: ${(props) => (props.$isCompact ? "6px 0" : "10px 0")};
  border-radius: 8px;
  font-size: ${(props) => (props.$isCompact ? "0.85rem" : "0.95rem")};
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
  user-select: none;
  white-space: nowrap;
  outline: ${(props) => (props.$isKeyboardFocused ? "2px solid #fde047" : "none")};
  outline-offset: 2px;
  box-shadow: ${(props) => (props.$isKeyboardFocused ? "0 0 12px rgba(253, 224, 71, 0.55)" : "none")};
  box-sizing: border-box;
  transition: all 0.2s ease;
  background: rgba(15, 23, 42, 0.95);
  color: #64ffda;
  border: 1.5px solid #64ffda;
  outline: ${(props) => (props.$isKeyboardFocused ? "2px solid #fde047" : "none")};
  outline-offset: 2px;
  box-shadow: ${(props) => (props.$isKeyboardFocused ? "0 0 14px rgba(253, 224, 71, 0.65), 0 4px 14px rgba(0, 0, 0, 0.6)" : "0 4px 14px rgba(0, 0, 0, 0.6)")};

  &:hover {
    background: #64ffda;
    color: #0f172a;
    box-shadow: 0 4px 18px rgba(100, 255, 218, 0.6);
    transform: scale(1.04);
  }

  &:active {
    transform: scale(0.97);
  }

  @media (max-width: 480px) {
    min-height: 38px;
    width: 86px;
    font-size: 0.86rem;
    padding: 8px 0;
  }
`;

const SearchContainer = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  margin-top: 4px;
  box-sizing: border-box;
`;

const SearchInputWrap = styled.div`
  position: relative;
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  box-sizing: border-box;
`;

const FilterDropdownWrap = styled.div`
  position: relative;
  flex: 0 0 35%;
  width: 35%;
  min-width: 0;
`;

const FilterCycleButton = styled.button`
  width: 100%;
  min-width: 0;
  height: 38px;
  padding: 0 10px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  font-size: 0.84rem;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
  color: ${(props) => (props.$active ? (TOP_RIGHT_BADGE_STYLES[props.$variant] || TOP_RIGHT_BADGE_STYLES.yellow).color : "#94a3b8")};
  background: ${(props) => (props.$active ? (TOP_RIGHT_BADGE_STYLES[props.$variant] || TOP_RIGHT_BADGE_STYLES.yellow).bg : "rgba(15, 23, 42, 0.85)")};
  border: 1.5px solid ${(props) => (props.$active ? (TOP_RIGHT_BADGE_STYLES[props.$variant] || TOP_RIGHT_BADGE_STYLES.yellow).border : "rgba(255, 255, 255, 0.15)")};

  &:hover {
    color: ${(props) => (props.$active ? (TOP_RIGHT_BADGE_STYLES[props.$variant] || TOP_RIGHT_BADGE_STYLES.yellow).color : "#e2e8f0")};
    border-color: ${(props) => (props.$active ? (TOP_RIGHT_BADGE_STYLES[props.$variant] || TOP_RIGHT_BADGE_STYLES.yellow).border : "rgba(100, 255, 218, 0.45)")};
  }

  @media (max-width: 480px) {
    font-size: 0.76rem;
    padding: 0 6px;
  }
`;

const FilterMenu = styled.div`
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  min-width: 100%;
  width: max-content;
  max-height: 36vh;
  overflow-y: auto;
  z-index: 60;
  background: rgba(15, 23, 42, 0.97);
  border: 1.5px solid rgba(148, 163, 184, 0.35);
  border-radius: 10px;
  padding: 5px;
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.6);
  display: flex;
  flex-direction: column;
  gap: 3px;
`;

const FilterMenuItem = styled.button`
  width: 100%;
  min-width: 112px;
  padding: 7px 10px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 0.82rem;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
  white-space: nowrap;
  text-align: left;
  transition: all 0.12s ease;
  color: ${(props) => (props.$active ? (TOP_RIGHT_BADGE_STYLES[props.$variant] || TOP_RIGHT_BADGE_STYLES.yellow).color : "#cbd5e1")};
  background: ${(props) => (props.$selected ? (props.$active ? (TOP_RIGHT_BADGE_STYLES[props.$variant] || TOP_RIGHT_BADGE_STYLES.yellow).bg : "rgba(100, 255, 218, 0.14)") : "transparent")};
  border: 1px solid ${(props) => (props.$selected ? (props.$active ? (TOP_RIGHT_BADGE_STYLES[props.$variant] || TOP_RIGHT_BADGE_STYLES.yellow).border : "rgba(100, 255, 218, 0.45)") : "transparent")};

  &:hover {
    background: ${(props) => (props.$active ? (TOP_RIGHT_BADGE_STYLES[props.$variant] || TOP_RIGHT_BADGE_STYLES.yellow).bg : "rgba(255, 255, 255, 0.08)")};
  }
`;

const SearchInput = styled.input`
  width: 100%;
  height: 38px;
  background: rgba(15, 23, 42, 0.85);
  border: 1.5px solid rgba(255, 255, 255, 0.15);
  border-radius: 8px;
  color: #f8fafc;
  font-size: 0.9rem;
  padding: 0 34px 0 12px;
  box-sizing: border-box;
  outline: none;
  transition: all 0.2s ease;

  &:focus {
    border-color: #64ffda;
    box-shadow: 0 0 10px rgba(100, 255, 218, 0.3);
  }

  &::placeholder {
    color: #64748b;
  }
`;

const SearchClearButton = styled.button`
  position: absolute;
  right: 10px;
  top: 50%;
  transform: translateY(-50%);
  background: none;
  border: none;
  color: #94a3b8;
  font-size: 0.95rem;
  cursor: pointer;
  padding: 4px;
  display: flex;
  align-items: center;
  justify-content: center;

  &:hover {
    color: #f8fafc;
  }
`;

const EmptyChoiceText = styled.div`
  grid-column: 1 / -1;
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.9rem;
  color: #94a3b8;
  padding: 24px 0;
  text-align: center;
`;

const IconCol = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: ${(props) => (props.$isCompact ? "38px" : "48px")};
  min-width: ${(props) => (props.$isCompact ? "38px" : "48px")};
  margin-right: ${(props) => (props.$isCompact ? "9px" : "13px")};
  flex-shrink: 0;
  gap: ${(props) => (props.$isCompact ? "2px" : "4px")};

  @media (max-width: 480px) {
    width: 42px;
    min-width: 42px;
    margin-right: 10px;
  }
`;

const IconWrapper = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  transition:
    transform 0.2s ease,
    filter 0.2s ease;
`;

const AugmentCard = styled.div`
  position: relative;
  width: 100%;
  background: ${(props) => (props.$disabled ? "rgba(15, 23, 42, 0.35)" : props.$customColor ? (props.$isSelected ? `linear-gradient(${hexToRgba(props.$customColor, 0.52)}, ${hexToRgba(props.$customColor, 0.52)}), rgba(10, 14, 22, 0.98)` : hexToRgba(props.$customColor, 0.28)) : props.$isCurse ? (props.$isSelected ? "rgba(68, 22, 26, 0.96)" : "rgba(239, 68, 68, 0.12)") : props.$isSynergy ? (props.$isSelected ? "rgba(50, 42, 16, 0.98)" : "rgba(255, 215, 0, 0.12)") : props.$isBuff || props.$isBuffGrant ? (props.$isSelected ? "rgba(14, 45, 68, 0.98)" : "rgba(56, 189, 248, 0.12)") : props.$isReplacement ? (props.$isSelected ? "rgba(48, 22, 74, 0.98)" : "rgba(168, 85, 247, 0.14)") : props.$isItem ? (props.$isSelected ? "rgba(62, 50, 14, 0.98)" : "rgba(234, 179, 8, 0.14)") : props.$isShop ? (props.$isSelected ? "rgba(23, 32, 84, 0.98)" : "rgba(30, 41, 107, 0.35)") : props.$isBattle ? (props.$isSelected ? "rgba(16, 56, 32, 0.98)" : "rgba(34, 197, 94, 0.14)") : props.$isSelected ? "rgba(22, 45, 64, 0.98)" : "rgba(0, 0, 0, 0.45)")};
  border: ${(props) => (props.$disabled ? "1px solid rgba(255, 255, 255, 0.14)" : props.$customColor ? (props.$isSelected ? `1.5px solid ${props.$customColor}` : `1.5px solid ${hexToRgba(props.$customColor, 0.85)}`) : props.$isCurse ? (props.$isSelected ? "1.5px solid #ef4444" : "1.5px solid rgba(239, 68, 68, 0.68)") : props.$isSynergy ? (props.$isSelected ? "1.5px solid #ffd700" : "1.5px solid rgba(255, 215, 0, 0.65)") : props.$isBuff || props.$isBuffGrant ? (props.$isSelected ? "1.5px solid #38bdf8" : "1.5px solid rgba(56, 189, 248, 0.68)") : props.$isReplacement ? (props.$isSelected ? "1.5px solid #c084fc" : "1.5px solid rgba(192, 132, 252, 0.68)") : props.$isItem ? (props.$isSelected ? "1.5px solid #facc15" : "1.5px solid rgba(250, 204, 21, 0.68)") : props.$isShop ? (props.$isSelected ? "1.5px solid #818cf8" : "1.5px solid rgba(99, 102, 241, 0.68)") : props.$isBattle ? (props.$isSelected ? "1.5px solid #22c55e" : "1.5px solid rgba(34, 197, 94, 0.68)") : props.$isSelected ? "1.5px solid #64ffda" : "1.5px solid rgba(148, 163, 184, 0.5)")};
  border-radius: 8px;
  padding: ${(props) => (props.$isCompact ? "6px 10px" : "12px 14px")};
  display: flex;
  flex-direction: row;
  align-items: center;
  cursor: ${(props) => (props.$disabled ? "not-allowed" : "pointer")};
  pointer-events: ${(props) => (props.$disabled ? "none" : "auto")};
  opacity: ${(props) => (props.$disabled ? 0.45 : 1)};
  filter: ${(props) => (props.$disabled ? "grayscale(0.65)" : "none")};
  transition: all 0.2s ease;
  box-sizing: border-box;
  box-shadow: ${(props) => (props.$isSelected ? (props.$customColor ? `0 0 16px ${hexToRgba(props.$customColor, 0.55)}, inset 0 0 10px ${hexToRgba(props.$customColor, 0.24)}` : props.$isCurse ? "0 0 14px rgba(239, 68, 68, 0.45), inset 0 0 8px rgba(239, 68, 68, 0.15)" : props.$isSynergy ? "0 0 14px rgba(255, 215, 0, 0.45), inset 0 0 8px rgba(255, 215, 0, 0.15)" : props.$isBuff || props.$isBuffGrant ? "0 0 14px rgba(56, 189, 248, 0.45), inset 0 0 8px rgba(56, 189, 248, 0.15)" : props.$isReplacement ? "0 0 14px rgba(168, 85, 247, 0.45), inset 0 0 8px rgba(168, 85, 247, 0.15)" : props.$isItem ? "0 0 14px rgba(250, 204, 21, 0.45), inset 0 0 8px rgba(250, 204, 21, 0.15)" : props.$isShop ? "0 0 14px rgba(99, 102, 241, 0.45), inset 0 0 8px rgba(99, 102, 241, 0.15)" : props.$isBattle ? "0 0 14px rgba(34, 197, 94, 0.45), inset 0 0 8px rgba(34, 197, 94, 0.15)" : "0 0 14px rgba(100, 255, 218, 0.45), inset 0 0 8px rgba(100, 255, 218, 0.15)") : "none")};

  @media (max-width: 480px) {
    padding: 10px 10px;
  }

  ${(props) =>
    !props.$disabled &&
    `
    &:hover {
      transform: none;
      border-color: ${props.$isSelected ? (props.$customColor ? props.$customColor : props.$isCurse ? "#ef4444" : props.$isSynergy ? "#ffd700" : props.$isBuff || props.$isBuffGrant ? "#38bdf8" : props.$isReplacement ? "#c084fc" : props.$isItem ? "#facc15" : props.$isShop ? "#818cf8" : props.$isBattle ? "#22c55e" : "#64ffda") : props.$customColor ? hexToRgba(props.$customColor, 0.95) : props.$isCurse ? "rgba(239, 68, 68, 0.85)" : props.$isSynergy ? "rgba(255, 215, 0, 0.85)" : props.$isBuff || props.$isBuffGrant ? "rgba(56, 189, 248, 0.85)" : props.$isReplacement ? "rgba(192, 132, 252, 0.85)" : props.$isItem ? "rgba(250, 204, 21, 0.85)" : props.$isShop ? "rgba(129, 140, 248, 0.85)" : props.$isBattle ? "rgba(34, 197, 94, 0.85)" : "rgba(100, 255, 218, 0.78)"};
      background: ${props.$isSelected ? (props.$customColor ? `linear-gradient(${hexToRgba(props.$customColor, 0.58)}, ${hexToRgba(props.$customColor, 0.58)}), rgba(10, 14, 22, 0.98)` : props.$isCurse ? "rgba(68, 22, 26, 0.98)" : props.$isSynergy ? "rgba(50, 42, 16, 0.98)" : props.$isBuff || props.$isBuffGrant ? "rgba(14, 45, 68, 0.98)" : props.$isReplacement ? "rgba(48, 22, 74, 0.98)" : props.$isItem ? "rgba(62, 50, 14, 0.98)" : props.$isShop ? "rgba(23, 32, 84, 0.98)" : props.$isBattle ? "rgba(16, 56, 32, 0.98)" : "rgba(22, 45, 64, 0.98)") : props.$customColor ? hexToRgba(props.$customColor, 0.38) : props.$isCurse ? "rgba(68, 22, 26, 0.3)" : props.$isSynergy ? "rgba(50, 42, 16, 0.3)" : props.$isBuff || props.$isBuffGrant ? "rgba(14, 45, 68, 0.3)" : props.$isReplacement ? "rgba(68, 30, 102, 0.35)" : props.$isItem ? "rgba(62, 50, 14, 0.35)" : props.$isShop ? "rgba(30, 41, 107, 0.5)" : props.$isBattle ? "rgba(20, 62, 36, 0.4)" : "rgba(20, 30, 44, 0.75)"};
      box-shadow: 0 4px 12px ${props.$customColor ? hexToRgba(props.$customColor, 0.32) : props.$isCurse ? "rgba(239, 68, 68, 0.25)" : props.$isSynergy ? "rgba(255, 215, 0, 0.25)" : props.$isBuff || props.$isBuffGrant ? "rgba(56, 189, 248, 0.25)" : props.$isReplacement ? "rgba(168, 85, 247, 0.25)" : props.$isItem ? "rgba(250, 204, 21, 0.25)" : props.$isShop ? "rgba(99, 102, 241, 0.28)" : props.$isBattle ? "rgba(34, 197, 94, 0.25)" : "rgba(0, 0, 0, 0.4)"};

      ${IconWrapper} {
        transform: ${props.$isPeek ? "none" : "scale(1.05)"};
        filter: drop-shadow(
          0 0 6px ${props.$customColor ? hexToRgba(props.$customColor, 0.55) : props.$isCurse ? "rgba(239, 68, 68, 0.5)" : props.$isSynergy ? "rgba(255, 215, 0, 0.5)" : props.$isBuff || props.$isBuffGrant ? "rgba(56, 189, 248, 0.5)" : props.$isReplacement ? "rgba(192, 132, 252, 0.5)" : props.$isItem ? "rgba(250, 204, 21, 0.5)" : props.$isShop ? "rgba(129, 140, 248, 0.5)" : props.$isBattle ? "rgba(34, 197, 94, 0.5)" : "rgba(100, 255, 218, 0.4)"}
        );
      }
    }

    &:active {
      transform: ${props.$isSelected ? "none" : "scale(0.98)"};
    }
  `}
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
  margin: 0;
  font-size: ${(props) => {
    const len = props.$nameLength ?? (typeof props.children === "string" ? props.children.length : 0);
    if (props.$isCompact) {
      if (len >= 20) return "0.69rem";
      if (len >= 13) return "0.75rem";
      if (len >= 9) return "0.80rem";
      return "0.84rem";
    }
    if (len >= 20) return "0.72rem";
    if (len >= 13) return "0.79rem";
    if (len >= 9) return "0.85rem";
    return "0.90rem";
  }};
  font-weight: 700;
  color: #ffffff;
  word-break: keep-all;
  white-space: pre-line;
  line-height: ${(props) => {
    const len = props.$nameLength ?? (typeof props.children === "string" ? props.children.length : 0);
    return len >= 13 ? "1.22" : "1.3";
  }};

  @media (max-width: 480px) {
    font-size: ${(props) => {
      const len = props.$nameLength ?? (typeof props.children === "string" ? props.children.length : 0);
      if (len >= 20) return "0.67rem";
      if (len >= 13) return "0.72rem";
      if (len >= 9) return "0.77rem";
      return "0.82rem";
    }};
    letter-spacing: -0.3px;
  }
`;

const CostBadge = styled.span`
  width: 46px;
  min-width: 46px;
  box-sizing: border-box;
  padding: 0 4px;
  height: 18px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: ${(props) => (props.$isLong ? "0.58rem" : "0.65rem")};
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
    width: 42px;
    min-width: 42px;
    max-width: 42px;
    height: 16px;
    font-size: ${(props) => (props.$isLong ? "0.55rem" : "0.61rem")};
  }
`;

const BottomRightWeightBadge = styled.span`
  position: absolute;
  ${(props) => (props.$isCarousel ? "top: 8px; left: 8px;" : "bottom: 5px; right: 5px;")}
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 1.5px 7px;
  font-size: 0.7rem;
  font-weight: 700;
  color: ${(props) => (props.$penaltyLevel >= 2 ? "#7c3aed" : props.$penaltyLevel === 1 ? "#dc2626" : "#111827")};
  background: #ffffff;
  border: 1px solid ${(props) => (props.$penaltyLevel >= 2 ? "rgba(124, 58, 237, 0.45)" : props.$penaltyLevel === 1 ? "rgba(220, 38, 38, 0.45)" : "rgba(15, 23, 42, 0.2)")};
  border-radius: 4px;
  letter-spacing: 0.3px;
  z-index: 2;
  pointer-events: none;
`;

const CardDescription = styled.p`
  margin: 0;
  font-size: ${(props) => (props.$isCompact ? "0.71rem" : "0.76rem")};
  color: #cbd5e1;
  line-height: ${(props) => (props.$isCompact ? "1.3" : "1.38")};
  word-break: keep-all;
  white-space: pre-wrap;

  @media (max-width: 480px) {
    font-size: 0.72rem;
    line-height: 1.33;
  }
`;

const CarouselWrapper = styled.div`
  width: 100%;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  gap: 2px;
  padding: 0;
  user-select: none;
`;

const CarouselStage = styled.div`
  position: relative;
  width: 100%;
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  overflow: hidden;
  padding: 0 4px;
  box-sizing: border-box;

  @media (min-width: 769px) {
    gap: 20px;
    padding: 0 56px;
  }
`;

const CarouselNavButton = styled.button`
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  ${(props) => (props.$side === "left" ? "left: 4px;" : "right: 4px;")}
  width: 31px;
  height: 52px;
  background: rgba(15, 23, 42, 0.78);
  border: 1px solid rgba(100, 255, 218, 0.4);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.6);
  border-radius: 6px;
  color: #64ffda;
  font-size: 24px;
  line-height: 1;
  display: flex;
  justify-content: center;
  align-items: center;
  cursor: pointer;
  z-index: 15;
  user-select: none;
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  transition: all 0.2s ease;

  @media (min-width: 769px) {
    width: 38px;
    height: 64px;
    font-size: 26px;
    ${(props) => (props.$side === "left" ? "left: 8px;" : "right: 8px;")}
  }

  &:hover {
    background: rgba(30, 41, 59, 0.95);
    border-color: #64ffda;
    color: #ffffff;
    box-shadow: 0 0 12px rgba(100, 255, 218, 0.5);
    transform: translateY(-50%) scale(1.05);
  }

  &:active {
    transform: translateY(-50%) scale(0.95);
  }

  @media (max-width: 480px) {
    width: 26px;
    height: 46px;
    font-size: 20px;
    ${(props) => (props.$side === "left" ? "left: 2px;" : "right: 2px;")}
  }
`;

const CarouselBigCard = styled.div`
  position: relative;
  flex: 0 0 ${(props) => (props.$role === "center" ? "min(290px, 72vw)" : "min(190px, 44vw)")};
  height: ${(props) => (props.$role === "center" ? "100%" : "86%")};
  max-height: ${(props) => (props.$role === "center" ? "330px" : "280px")};
  margin-left: ${(props) => (props.$role === "prev" ? "-125px" : "0")};
  margin-right: ${(props) => (props.$role === "next" ? "-125px" : "0")};
  transform: ${(props) => (props.$role === "center" ? "scale(1)" : "scale(0.88)")};
  opacity: ${(props) => (props.$role === "center" ? 1 : 0.45)};
  z-index: ${(props) => (props.$role === "center" ? 5 : 1)};
  border-radius: 14px;
  padding: 12px 14px 10px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  overflow: hidden;
  box-sizing: border-box;
  cursor: pointer;
  transition:
    transform 0.2s ease,
    opacity 0.2s ease,
    box-shadow 0.2s ease;
  background: ${(props) => (props.$customColor ? `linear-gradient(${hexToRgba(props.$customColor, 0.44)}, ${hexToRgba(props.$customColor, 0.24)}), rgba(10, 15, 25, 0.96)` : props.$isCurse ? "rgba(68, 22, 26, 0.94)" : props.$isSynergy ? "rgba(50, 42, 16, 0.94)" : props.$isBuff || props.$isBuffGrant ? "rgba(14, 45, 68, 0.94)" : props.$isReplacement ? "rgba(48, 22, 74, 0.94)" : props.$isItem ? "rgba(62, 50, 14, 0.94)" : props.$isShop ? "rgba(23, 32, 84, 0.94)" : props.$isBattle ? "rgba(16, 56, 32, 0.94)" : "rgba(15, 23, 42, 0.94)")};
  border: ${(props) => (props.$customColor ? `2px solid ${props.$customColor}` : props.$isCurse ? "2px solid #ef4444" : props.$isSynergy ? "2px solid #ffd700" : props.$isBuff || props.$isBuffGrant ? "2px solid #38bdf8" : props.$isReplacement ? "2px solid #c084fc" : props.$isItem ? "2px solid #facc15" : props.$isShop ? "2px solid #818cf8" : props.$isBattle ? "2px solid #22c55e" : "2px solid rgba(100, 255, 218, 0.7)")};
  box-shadow: ${(props) => (props.$role === "center" ? "0 12px 28px rgba(0, 0, 0, 0.55)" : "none")};

  @media (min-width: 769px) {
    flex: 0 0 ${(props) => (props.$role === "center" ? "330px" : "200px")};
    max-height: ${(props) => (props.$role === "center" ? "360px" : "300px")};
    margin-left: 0;
    margin-right: 0;
    transform: ${(props) => (props.$role === "center" ? "scale(1)" : "scale(0.92)")};
    opacity: ${(props) => (props.$role === "center" ? 1 : 0.6)};
    padding: 14px 16px 12px;
  }

  @media (max-width: 480px) {
    flex: 0 0 ${(props) => (props.$role === "center" ? "min(256px, 74vw)" : "min(165px, 42vw)")};
    height: ${(props) => (props.$role === "center" ? "100%" : "86%")};
    max-height: ${(props) => (props.$role === "center" ? "310px" : "265px")};
    margin-left: ${(props) => (props.$role === "prev" ? "-115px" : "0")};
    margin-right: ${(props) => (props.$role === "next" ? "-115px" : "0")};
    padding: 10px 12px 8px;
  }
`;

const CarouselCardBody = styled.div`
  flex: 1;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  text-align: center;
  gap: 8px;
  padding: 6px 4px 8px;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  touch-action: pan-y;
  -webkit-overflow-scrolling: touch;

  &::-webkit-scrollbar {
    width: 4px;
  }

  &::-webkit-scrollbar-track {
    background: transparent;
  }

  &::-webkit-scrollbar-thumb {
    background: rgba(148, 163, 184, 0.38);
    border-radius: 999px;
  }
`;

const CarouselIconBox = styled.div`
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-top: 6px;
  filter: drop-shadow(0 4px 12px rgba(0, 0, 0, 0.45));
`;

const CarouselCardTitle = styled.div`
  flex-shrink: 0;
  font-size: 1.05rem;
  font-weight: 800;
  color: #ffffff;
  line-height: 1.25;
  word-break: keep-all;
`;

const CarouselCardDesc = styled.p`
  margin: 0;
  width: 100%;
  font-size: 0.82rem;
  color: #e2e8f0;
  line-height: 1.48;
  word-break: keep-all;
  white-space: pre-wrap;
`;

const CarouselCardFooter = styled.div`
  flex-shrink: 0;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding-top: 10px;
  margin-top: 4px;
  border-top: 1px solid rgba(255, 255, 255, 0.14);
`;

const CarouselFooterButton = styled.button`
  flex: 1;
  min-height: 36px;
  padding: 0 10px;
  border-radius: 8px;
  font-size: 0.85rem;
  font-weight: 800;
  font-family: inherit;
  cursor: pointer;
  user-select: none;
  white-space: nowrap;
  transition: all 0.16s ease;
  outline: ${(props) => (props.$isKeyboardFocused ? "2px solid #fde047" : "none")};
  outline-offset: 2px;
  box-shadow: ${(props) => (props.$isKeyboardFocused ? "0 0 12px rgba(253, 224, 71, 0.55)" : "none")};
  background: ${(props) => (props.$variant === "confirm" ? "rgba(20, 184, 166, 0.22)" : "rgba(56, 189, 248, 0.16)")};
  color: ${(props) => (props.$variant === "confirm" ? "#64ffda" : "#7dd3fc")};
  border: 1.5px solid ${(props) => (props.$variant === "confirm" ? "#64ffda" : "rgba(125, 211, 252, 0.7)")};

  &:hover {
    background: ${(props) => (props.$variant === "confirm" ? "#64ffda" : "#38bdf8")};
    color: #0f172a;
  }

  &:active {
    transform: scale(0.97);
  }
`;

const CarouselPagination = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  flex-wrap: wrap;
  margin: 6px 0 2px;
  flex-shrink: 0;
`;

const CarouselDot = styled.button`
  width: ${(props) => (props.$active ? "18px" : "7px")};
  height: 7px;
  padding: 0;
  border: none;
  border-radius: 999px;
  background: ${(props) => (props.$active ? "#64ffda" : "rgba(148, 163, 184, 0.4)")};
  cursor: pointer;
  transition: all 0.18s ease;
`;

const CarouselCounter = styled.span`
  margin-left: 4px;
  font-size: 0.74rem;
  font-weight: 700;
  color: #94a3b8;
`;
