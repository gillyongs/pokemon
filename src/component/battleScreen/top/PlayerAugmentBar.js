import React, { useEffect, useState } from "react";
import styled from "styled-components";
import { AUGMENT_LIST, AUGMENT_TYPE, getAugmentDesc, getAugmentDisplayName, getAugmentStatusName, getAugmentStatusModalText, getAugmentType, isExclusiveAugment, isPermanentAugment, isSkillAugment } from "../../../entity/Augment/AugmentData";
import { AugmentIcon, renderTypeListAccentedText } from "../augment/AugmentIcon";
import { isTypeSlayerActive } from "../../../entity/Augment/special/typeSlayer";
import { skillTypeCalculate } from "../../../calc/skillTypeCalculate";

const RANDOM_TYPE_AFFINITY_IDS = new Set(["veryStrong", "veryTough", "superDamage", "flinchStop", "blowAway", "attackTargetLimit"]);

const HIDDEN_SOURCE_BUFF_AUGMENTS = new Set(["hyperBody", "sharpEyes", "haste", "mapleWarrior", "ironWall"]);

function isConditionalAugmentActive(id, pokemon, battle, augObj = null) {
  if (!pokemon) return true;
  if (augObj && (augObj.onceSpecialAttackUsed || augObj.tigerSlashUsed)) {
    return false;
  }
  const side = pokemon.team === "npc" ? "npc" : "player";
  const opponent = battle ? (side === "player" ? battle.npc : battle.player) : null;

  switch (id) {
    case "lastSamurai":
    case "lastManStanding":
    case "lastWarrior":
    case "strongerAlone":
      return Boolean(battle?.isLastPokemon?.(side));
    case "believeInMyself":
      return Boolean(battle?.hasFewerPokemonThanOpponent?.(side));
    case "palermoDuel":
      return Boolean(battle?.isOneOnOne?.());
    case "restAndStrike":
      return Boolean(pokemon.tempStatus?.restAndStrikeReady);
    case "devastatingCharge":
      return (pokemon.tempStatus?.rank?.speed ?? 0) >= 3;
    case "seoncheonJingi": {
      const count = Number(augObj?.seoncheonJingiCount ?? pokemon.augments?.find((a) => a && a.id === "seoncheonJingi")?.seoncheonJingiCount ?? 0);
      return count < 9;
    }
    case "resonantGuard": {
      const used = Boolean(augObj?.resonantGuardUsed ?? pokemon?.agument?.resonantGuardUsed);
      return !used;
    }
    case "mortalWill":
      return Boolean(pokemon?.tempStatus?.spearAndShieldMode);
    case "aThousandBlazingSuns":
      return Boolean(opponent?.ailment?.burn);
    case "dragonSlayer":
    case "yeokcheonGaemyeong":
    case "crowbar":
      return isTypeSlayerActive(pokemon, opponent, id);
    case "adcFound":
      return Boolean(opponent && (pokemon.maxHp || 0) > (opponent.maxHp || 0));
    case "godok":
      return Boolean(opponent?.ailment?.poison || opponent?.ailment?.mpoison);
    case "powerBond":
      return pokemon.type1 === "강철" || pokemon.type2 === "강철";
    case "waterOmotics":
      return ["물", "얼음"].includes(pokemon.type1) || ["물", "얼음"].includes(pokemon.type2);
    case "giantSoldierOfStone":
      return ["바위", "땅"].includes(pokemon.type1) || ["바위", "땅"].includes(pokemon.type2);
    case "salamandra":
      return pokemon.type1 === "불꽃" || pokemon.type2 === "불꽃";
    case "cheonmaSingong":
      return Boolean(pokemon?.turn?.useSkill && skillTypeCalculate(battle, pokemon.turn.useSkill, pokemon) === "악");
    case "cheonmaGunrimbo":
      return Boolean(pokemon.getSkills?.().some((sk) => sk?.type === "악"));
    case "firePunchIsGod":
      return Boolean(pokemon.getSkills?.().some((sk) => sk?.type === "불꽃"));
    case "oneShotToHeaven":
      return Boolean(!pokemon?.usedFirstAttackSkill);
    case "powerOfKing": {
      const aug = pokemon?.augments?.find((a) => a && a.id === "powerOfKing");
      const targetKills = Number(aug?.kingTargetKills ?? pokemon?.kingTargetKills ?? 0);
      const currentKills = Number(aug?.kingCurrentKills ?? pokemon?.kingCurrentKills ?? 0);
      return targetKills > 0 && currentKills >= targetKills;
    }
    case "dragonRoar":
      return (pokemon.hp || 0) >= Math.round((pokemon.maxHp || 1) / 2);
    case "berserk":
      return (pokemon.hp || 0) <= Math.round((pokemon.maxHp || 1) / 2);
    case "revolution": {
      const result = augObj?.revolutionResult ?? pokemon?.revolutionResult;
      return result === "success";
    }
    case "veryStrong":
    case "veryTough":
    case "superDamage":
    case "flinchStop":
    case "blowAway":
    case "attackTargetLimit": {
      if (!opponent) return false;
      const types = Array.isArray(augObj?.selectedTypes) ? augObj.selectedTypes : [];
      return types.includes(opponent.type1) || Boolean(opponent.type2 && types.includes(opponent.type2));
    }
    default:
      return true;
  }
}

const PlayerAugmentBar = ({ battle }) => {
  const [selectedIdx, setSelectedIdx] = useState(null);
  const pokemon = battle?.player;
  const augments = Array.isArray(pokemon?.augments) ? pokemon.augments : [];

  useEffect(() => {
    setSelectedIdx(null);
  }, [pokemon]);

  const team = battle?.getTeam?.(pokemon) || [];
  const teamHeavenHolder = !pokemon?.hasAugment?.("heavenAndEarth") ? team.find((p) => p && p.hasAugment?.("heavenAndEarth")) : null;
  const hasDomainExpansion = Boolean(battle?.domainExpansionRoundActive);

  if (!pokemon || (augments.length === 0 && !teamHeavenHolder && !hasDomainExpansion)) return null;

  const getAugmentSortCategory = (aug) => {
    const type = getAugmentType(aug);
    if (isExclusiveAugment(aug)) return 0;
    if (type === AUGMENT_TYPE.SYNERGY) return 3;
    if (type === AUGMENT_TYPE.BUFF) return isPermanentAugment(aug) ? 4.5 : 4;
    if (type === AUGMENT_TYPE.CURSE) return 5;
    if (isSkillAugment(aug)) return 2;
    return 1;
  };

  const resolvedAugments = augments
    .map((aug, idx) => {
      const id = typeof aug === "string" ? aug : aug?.id;
      if (!id || HIDDEN_SOURCE_BUFF_AUGMENTS.has(id)) return null;
      const baseAug = AUGMENT_LIST.find((a) => a.id === id) || (typeof aug === "object" ? aug : null);
      const merged = baseAug ? { ...baseAug, ...(typeof aug === "object" ? aug : {}) } : aug;
      if (isSkillAugment(merged)) return null;
      const name = getAugmentStatusName?.(merged, pokemon, battle) || getAugmentDisplayName?.(merged, pokemon) || merged?.name || id;
      const desc = getAugmentStatusModalText?.(merged, pokemon, battle) || getAugmentDesc?.(merged, pokemon, battle) || "";
      const isActive = isConditionalAugmentActive(id, pokemon, battle, typeof aug === "object" ? aug : null);
      const sortCategory = getAugmentSortCategory(merged);
      const sortOrder = merged?.acquiredOrder ?? idx;
      return { key: `${id}-${idx}`, id, name, desc, isActive, sortCategory, sortOrder };
    })
    .filter(Boolean);

  if (teamHeavenHolder) {
    resolvedAugments.push({
      key: "team-heavenAndEarth",
      id: "heavenAndEarth",
      name: "천상천하 유아독존",
      desc: "해당 포켓몬의 모든 능력치가 절반으로 감소합니다.",
      isActive: true,
      sortCategory: 3,
      sortOrder: 9998,
    });
  }

  if (hasDomainExpansion) {
    resolvedAugments.push({
      key: "field-domainExpansion",
      id: "fieldDomainExpansion",
      name: "영역전개",
      desc: battle?.domainExpansionActive
        ? "모든 능력치가 5배가 되고 모든 기술이 필중이 됩니다.\n한쪽이 쓰러질 때까지 교체할 수 없습니다."
        : "모든 능력치가 5배가 되고 모든 기술이 필중이 됩니다.",
      isActive: true,
      sortCategory: 4,
      sortOrder: 9999,
    });
  }

  resolvedAugments.sort((a, b) => {
    if (a.sortCategory !== b.sortCategory) return a.sortCategory - b.sortCategory;
    return a.sortOrder - b.sortOrder;
  });

  if (resolvedAugments.length === 0) return null;

  const selectedAug = selectedIdx !== null ? resolvedAugments[selectedIdx] || null : null;

  return (
    <Wrapper onClick={(e) => e.stopPropagation()}>
      {selectedAug && (
        <TooltipCard onClick={() => setSelectedIdx(null)}>
          <TooltipTitle $inactive={!selectedAug.isActive}>
            {selectedAug.name}
            {!selectedAug.isActive && !selectedAug.name.includes("(발동됨)") ? " (비활성화)" : ""}
          </TooltipTitle>
          <TooltipDesc>{RANDOM_TYPE_AFFINITY_IDS.has(selectedAug.id) ? renderTypeListAccentedText(selectedAug.desc, battle?.npc) : selectedAug.desc}</TooltipDesc>
        </TooltipCard>
      )}
      <IconRow>
        {resolvedAugments.map((aug, idx) => (
          <IconButton key={aug.key} type="button" title={aug.isActive ? aug.name : `${aug.name} (비활성화)`} $selected={selectedIdx === idx} $inactive={!aug.isActive} onClick={() => setSelectedIdx((prev) => (prev === idx ? null : idx))}>
            <AugmentIcon id={aug.id} size={21} pokemon={pokemon} battle={battle} noGlow />
          </IconButton>
        ))}
      </IconRow>
    </Wrapper>
  );
};

export default PlayerAugmentBar;

const Wrapper = styled.div`
  position: absolute;
  left: 3px;
  bottom: 2px;
  z-index: 30;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
`;

const IconRow = styled.div`
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 2px;
  padding: 0;
  background: transparent;
  border: none;
`;

const IconButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border-radius: 5px;
  cursor: pointer;
  flex-shrink: 0;
  background: transparent;
  border: 1.5px solid ${({ $selected }) => ($selected ? "#64ffda" : "transparent")};
  filter: ${({ $inactive }) => ($inactive ? "grayscale(100%)" : "none")};
  transition:
    transform 0.12s ease,
    border-color 0.12s ease,
    filter 0.12s ease;

  &:hover {
    transform: translateY(-1px);
    border-color: #64ffda;
  }
`;

const TooltipCard = styled.div`
  min-width: 190px;
  max-width: 280px;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(10, 15, 25, 0.94);
  border: 1px solid rgba(100, 255, 218, 0.55);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.65);
  cursor: pointer;
`;

const TooltipTitle = styled.div`
  font-size: 0.78rem;
  font-weight: bold;
  color: ${({ $inactive }) => ($inactive ? "#94a3b8" : "#64ffda")};
  margin-bottom: 3px;
`;

const TooltipDesc = styled.div`
  font-size: 0.72rem;
  color: #e2e8f0;
  line-height: 1.38;
  white-space: pre-line;
`;
