import { createStore } from "./createStore";
import { createBattle } from "../entity/Battle";
import { defaultOption } from "../config/defaultOption";
import { testmode, setSelectedNpcAct, getAutoTestPresetTeams, getAutoTestFullRandomTeams } from "../config/testMode";
import { consoleLog } from "../util/consoleLog";
import { rollTeamAugments } from "../entity/Augment/util/augmentRoll";
import { AUGMENT_LIST, AUGMENT_SYNERGY_MAP, attachAugmentScreenTag, getAugmentScreenText, getAugmentLogModalText, getAugmentStatusModalText, getAugmentSelDesc, AUGMENT_TYPE, getAugmentType, isPermanentAugment, isReplacementAugment, extractSynergyStacks, restoreSynergyStacks, hasAnySynergyStack } from "../entity/Augment/AugmentData";
import { generatePokemonInstance } from "../entity/Pokemon/PokemonInstance";
import { switchNpcAuto } from "../service/switch";
import { speedCheck } from "../calc/speedCheck";
import { battleStart } from "../service/battleStart";
import { npcChoice } from "../npc/npc";
import { cloneWithMethods } from "../util/cloneWithMethods";
import { applyAbilityEffects } from "../entity/Ability";
import { getRandomTeam } from "../calc/randomTeam";
import { restoreBattleSave } from "../util/battleSave";
import { josa } from "josa";
import { getBagItemDef, consumeBagItem } from "../entity/BagItem";

const initialBattle = createBattle(["갸라도스", "어써러셔", "어써러셔"], ["코터스", "어써러셔", "어써러셔"]);

const ROUND_CLEAR_MONEY_BY_DIFFICULTY = {
  이지: 100,
  노말: 200,
  하드: 300,
  테스트: 200,
};

// 배틀 승리 시 증강 효과 처리
export const applyWinAugments = (...battles) => {
  const seen = new Set();
  for (const b of battles) {
    if (!b || seen.has(b) || b._winAugmentProcessed) continue;
    seen.add(b);
    b._winAugmentProcessed = true;
    const baseRewardMoney = ROUND_CLEAR_MONEY_BY_DIFFICULTY[b.difficulty] ?? 100;
    const team = [b.player, b.playerBench1, b.playerBench2].filter(Boolean);
    const riceBonusCount = team.reduce((sum, p) => sum + (Array.isArray(p?.augments) ? p.augments.filter((a) => a?.id === "woooRiceRiceRice").length : p?.hasAugment?.("woooRiceRiceRice") ? 1 : 0), 0);
    const rewardMoney = baseRewardMoney * (1 + riceBonusCount);
    b.addMoney?.(rewardMoney);
    team.forEach((pokemon) => {
      if (pokemon.hasAugment?.("rudePureLove")) {
        pokemon.rudePureLoveWinCount = Number(pokemon.rudePureLoveWinCount || 0) + 1;
      }
    });
    const allAlive = team.length > 0 && team.every((p) => !p.faint && p.hp > 0);
    if (!allAlive) continue;
    team.forEach((pokemon) => {
      if (pokemon.hasAugment?.("justEasy")) {
        pokemon.justEasyCount = Number(pokemon.justEasyCount || 0) + 1;
      }
    });
  }
};

const getInitialDataState = () => ({
  battle: initialBattle,
  battleLive: initialBattle,
  isTradeModalOpen: false,
  isRoundOptionsOpen: false,
  isDebugModalOpen: false,
  isShopModalOpen: false,
  augmentModalOpen: false,
  isBattleStartAugment: false,
  isKnockoutAugment: false,
  isTitanSelection: false,
  isTitanPendingStart: false,
  augmentChoicesMap: null,
  augmentTargetPoke: null,
  isAugmentStatusOpen: false,
  augmentStatusInitialPoke: null,
  isAugmentCarryModalOpen: false,
  pendingNextTeam: null,
  timeRouletteModalData: null,
  text: "",
  bottom: "skill",
  selectedNpcChoice: null,
  gameResult: null,
  bench: null,
});

export const useBattleStore = createStore((set, get) => ({
  ...getInitialDataState(),

  setText: (next) => set((s) => ({ text: typeof next === "function" ? next(s.text) : next })),
  setBottom: (next) => set((s) => ({ bottom: typeof next === "function" ? next(s.bottom) : next })),
  setBench: (next) => set((s) => ({ bench: typeof next === "function" ? next(s.bench) : next })),
  setGameResult: (gameResult) => set({ gameResult }),
  setIsRoundOptionsOpen: (isRoundOptionsOpen) => set({ isRoundOptionsOpen }),
  setIsDebugModalOpen: (isDebugModalOpen) => set({ isDebugModalOpen }),
  setIsTradeModalOpen: (isTradeModalOpen) => set({ isTradeModalOpen }),
  setIsAugmentCarryModalOpen: (isAugmentCarryModalOpen) => set({ isAugmentCarryModalOpen }),

  openAugmentStatus: (poke = null) => set({ augmentStatusInitialPoke: poke, isAugmentStatusOpen: true }),
  closeAugmentStatus: () => set({ isAugmentStatusOpen: false }),
  openTestAugmentModal: () => {
    const curBattle = get().battleLive || get().battle;
    if (!curBattle) return;
    set({
      augmentChoicesMap: null,
      augmentModalOpen: true,
      isBattleStartAugment: (curBattle.currentTurnCount ?? curBattle.turnCount ?? 1) === 1,
      isKnockoutAugment: false,
      isTitanSelection: false,
      augmentTargetPoke: curBattle.player || null,
    });
  },

  toggleNpcAction: (act) => {
    const next = get().selectedNpcChoice === act ? null : act;
    set({ selectedNpcChoice: next });
    setSelectedNpcAct(next);
  },

  enqueueBattleStart: (bt, queueObject, options = {}) => {
    if (!options.skipStartText) {
      queueObject.enqueue(bt, "배틀 시작!", "bs_battle_start");
    }
    if (!options.skipAbilities) {
      const fastUser = speedCheck(bt);
      const slowUser = fastUser === "player" ? "npc" : "player";
      applyAbilityEffects(bt, fastUser, queueObject.enqueue);
      applyAbilityEffects(bt, slowUser, queueObject.enqueue);
    }
  },

  initBattleRound: ({ locationState, gameOption, queueObject }) => {
    if (locationState?.savedGame) {
      const restored = restoreBattleSave(locationState.savedGame);
      queueObject.restore(restored.queue, restored.log);
      set({
        battleLive: restored.battleLive,
        battle: restored.battleLive,
        text: restored.text,
        bottom: restored.bottom,
        selectedNpcChoice: restored.selectedNpcChoice,
        gameResult: restored.gameResult,
        isTradeModalOpen: false,
        isAugmentCarryModalOpen: false,
        pendingNextTeam: null,
      });
      return;
    }

    const { team1, team2, difficulty = gameOption.difficulty, teamOption = gameOption.teamOption, round = defaultOption.round, mayhemMode = gameOption.mayhemMode, playerHpMultiplier = 1, carriedAugments, carriedAnvilStats, carriedExtraAugmentSlots, carriedRejectedAugmentCounts, carriedBag, carriedMoney } = locationState || {};

    queueObject.initQueue();
    set({
      bottom: "skill",
      bench: null,
      isTradeModalOpen: false,
      isAugmentCarryModalOpen: false,
      pendingNextTeam: null,
      gameResult: null,
      selectedNpcChoice: null,
      timeRouletteModalData: null,
    });

    const isMayhem = mayhemMode !== undefined ? mayhemMode : gameOption.mayhemMode;
    const nextBattle = createBattle(team1, team2, { difficulty, round, mayhemMode: isMayhem, teamOption, playerHpMultiplier });
    if (carriedRejectedAugmentCounts && typeof carriedRejectedAugmentCounts === "object") {
      nextBattle.rejectedAugmentCounts = { ...carriedRejectedAugmentCounts };
    }
    if (carriedBag && typeof carriedBag === "object") {
      nextBattle.bag = { ...carriedBag };
    }
    if (carriedMoney !== undefined && Number.isFinite(Number(carriedMoney))) {
      nextBattle.money = Math.max(0, Math.floor(Number(carriedMoney)));
    } else if (testmode) {
      nextBattle.money = 10000;
    }
    set({ battleLive: nextBattle, battle: nextBattle });

    // 모루 능력치(carriedAnvilStats) 및 추가 증강 슬롯(carriedExtraAugmentSlots) 선복원
    const teamPokes = [nextBattle.player, nextBattle.playerBench1, nextBattle.playerBench2];
    if (carriedExtraAugmentSlots) {
      teamPokes.forEach((p, idx) => {
        const targetIdx = p?.originalIndex ?? idx;
        const extra = Number(carriedExtraAugmentSlots[targetIdx] ?? carriedExtraAugmentSlots[String(targetIdx)] ?? 0);
        if (p && Number.isFinite(extra) && extra > 0) {
          p.extraAugmentSlots = extra;
        }
      });
    }
    if (carriedAnvilStats) {
      teamPokes.forEach((p, idx) => {
        const targetIdx = p?.originalIndex ?? idx;
        const saved = carriedAnvilStats[targetIdx] || carriedAnvilStats[String(targetIdx)];
        if (saved && p) {
          p.anvilStats = {
            atk: Number(saved.atk || 0),
            def: Number(saved.def || 0),
            catk: Number(saved.catk || 0),
            cdef: Number(saved.cdef || 0),
            speed: Number(saved.speed || 0),
          };
        }
      });
    }

    if (isMayhem && carriedAugments) {
      // 이전 라운드에서 선택하여 유지한 증강 복원

      // 1. 포켓몬 객체에 스택 필드 선복원 (시너지 조건 만족 시 즉시 기존 누적 스택 반영)
      teamPokes.forEach((p, idx) => {
        const targetIdx = p?.originalIndex ?? idx;
        if (p && Array.isArray(carriedAugments[targetIdx])) {
          carriedAugments[targetIdx].forEach((savedAug) => {
            restoreSynergyStacks(p, savedAug);
            if (savedAug?.smashDownStage !== undefined) {
              p.smashDownStage = Math.max(Number(p.smashDownStage || 0), Number(savedAug.smashDownStage || 0));
            }
            if (savedAug?.anvilStats) {
              if (!p.anvilStats) {
                p.anvilStats = { atk: 0, def: 0, catk: 0, cdef: 0, speed: 0 };
              }
              Object.keys(savedAug.anvilStats).forEach((k) => {
                p.anvilStats[k] = Math.max(Number(p.anvilStats[k] || 0), Number(savedAug.anvilStats[k] || 0));
              });
            }
            if (savedAug?.id === "arcaneShadeSword") {
              if (savedAug?.cubeLines) {
                p.cubeLines = savedAug.cubeLines;
                p.cubeStats = savedAug.cubeStats;
                p.hasRolledCube = true;
              }
              if (savedAug?.arcaneSuccessCount !== undefined) {
                p.arcaneSuccessCount = savedAug.arcaneSuccessCount;
                p.arcaneStarCount = savedAug.arcaneStarCount;
                p.arcaneScrollAtk = savedAug.arcaneScrollAtk ?? 0;
                p.arcaneScrollCatk = savedAug.arcaneScrollCatk ?? 0;
                p.arcaneScrollSpeed = savedAug.arcaneScrollSpeed ?? 0;
                p.arcaneSwordName = savedAug.arcaneSwordName;
                p.hasGreatTuskSoul = savedAug.hasGreatTuskSoul;
              }
            }
          });
        }
      });

      // 2. 버프/저주 복원 후 일반 증강 복원 (일반 증강이 복원되면서 checkAugmentSynergies에 의해 시너지가 스택을 유지하며 활성화됨)
      [true, false].forEach((isBufPass) => {
        teamPokes.forEach((p, idx) => {
          const targetIdx = p?.originalIndex ?? idx;
          if (p && Array.isArray(carriedAugments[targetIdx])) {
            carriedAugments[targetIdx].forEach((savedAug, augIdx) => {
              if (savedAug?.isStackMeta || savedAug?.id === "__synergy_stacks__") return;
              const savedAugId = typeof savedAug === "string" ? savedAug : savedAug?.id;
              const augId = savedAugId === "montyHallSuccess" || savedAugId === "montyHallFail" ? "montyHallResult" : savedAugId;
              const fullAug = AUGMENT_LIST.find((a) => a.id === augId);
              if (fullAug && getAugmentType(fullAug) === AUGMENT_TYPE.SYNERGY) {
                if (savedAug?.isForced && isBufPass) {
                  p.applyAugment(fullAug, nextBattle, {
                    replaceSlot: savedAug?.replacedSlot,
                    selectedType: savedAug?.selectedType,
                    selectedTypes: Array.isArray(savedAug?.selectedTypes) ? [...savedAug.selectedTypes] : undefined,
                    targetStat: savedAug?.allOrNothingResult,
                    replacedSkillName: savedAug?.replacedSkillName,
                    selectedSkillName: savedAug?.selectedSkillName,
                    nailPunchHits: savedAug?.nailPunchHits,
                    nailPunchPp: savedAug?.nailPunchPp,
                    justEasyCount: savedAug?.justEasyCount,
                    swordLevel: savedAug?.swordLevel,
                    swordFailed: savedAug?.swordFailed,
                    swordBonusAtk: savedAug?.swordBonusAtk,
                    swordName: savedAug?.swordName,
                    arcaneSuccessCount: savedAug?.arcaneSuccessCount,
                    arcaneStarCount: savedAug?.arcaneStarCount,
                    arcaneScrollAtk: savedAug?.arcaneScrollAtk ?? 0,
                    arcaneScrollCatk: savedAug?.arcaneScrollCatk ?? 0,
                    arcaneScrollSpeed: savedAug?.arcaneScrollSpeed ?? 0,
                    arcaneSwordName: savedAug?.arcaneSwordName,
                    hasGreatTuskSoul: savedAug?.hasGreatTuskSoul,
                    cubeLines: savedAug?.cubeLines,
                    cubeStats: savedAug?.cubeStats,
                    hasRolledCube: savedAug?.hasRolledCube,
                    pickedAbility: savedAug?.pickedAbility,
                    nimbleSkillName: savedAug?.nimbleSkillName,
                    nimbleSlot: savedAug?.nimbleSlot,
                    rapidFireScarfSkillName: savedAug?.rapidFireScarfSkillName,
                    rapidFireScarfSlot: savedAug?.rapidFireScarfSlot,
                    choiceAndFocusSkillName: savedAug?.choiceAndFocusSkillName,
                    choiceAndFocusSlot: savedAug?.choiceAndFocusSlot,
                    chainsOfHeavenSkillName: savedAug?.chainsOfHeavenSkillName,
                    chainsOfHeavenSlot: savedAug?.chainsOfHeavenSlot,
                    zeroSumBuffSkillName: savedAug?.zeroSumBuffSkillName,
                    zeroSumBuffSlot: savedAug?.zeroSumBuffSlot,
                    zeroSumBuffSlots: savedAug?.zeroSumBuffSlots,
                    zeroSumNerfSkillName: savedAug?.zeroSumNerfSkillName,
                    zeroSumNerfSlot: savedAug?.zeroSumNerfSlot,
                    zeroSumNerfSlots: savedAug?.zeroSumNerfSlots,
                    ...extractSynergyStacks(savedAug, p, { withDefaults: false }),
                    soulDiceStats: savedAug?.soulDiceStats,
                    kingTargetKills: savedAug?.kingTargetKills,
                    kingCurrentKills: savedAug?.kingCurrentKills,
                    kingStatBonus: savedAug?.kingStatBonus,
                    revolutionProbability: savedAug?.revolutionProbability,
                    revolutionMultiplier: savedAug?.revolutionMultiplier,
                    revolutionResult: savedAug?.revolutionResult,
                    jeabongchimMultiplier: savedAug?.jeabongchimMultiplier,
                    jeabongchimRecoilPct: savedAug?.jeabongchimRecoilPct,
                    kingCost: savedAug?.cost,
                    isForced: true,
                    isCarryover: true,
                    acquiredOrder: savedAug?.acquiredOrder ?? augIdx,
                  });
                }
                return;
              }
              const fullAugType = fullAug ? getAugmentType(fullAug) : null;
              const isBufOrCurse = fullAug ? fullAugType === AUGMENT_TYPE.BUFF || fullAugType === AUGMENT_TYPE.CURSE : Boolean(savedAug?.buf || savedAug?.curse);
              if (fullAug && isBufOrCurse === isBufPass) {
                const isDynamicNamedAug = fullAug.id === "arcaneShadeSword" || fullAug.id === "arcaneShadeStaff" || fullAug.id === "swordEnhance";
                const augToApply = fullAug.id === "pokemonQuizExpert" ? { ...fullAug, pokemonQuizCorrect: savedAug?.pokemonQuizCorrect } : fullAug.id === "montyHallResult" ? { ...fullAug, montyHallCorrect: savedAug?.montyHallCorrect ?? savedAugId === "montyHallSuccess" } : isDynamicNamedAug && savedAug?.name ? { ...fullAug, name: savedAug.name } : fullAug;
                const isArcaneFull = fullAug.id === "arcaneShadeSword" || fullAug.id === "arcaneShadeStaff";
                p.applyAugment(augToApply, nextBattle, {
                  replaceSlot: savedAug?.replacedSlot,
                  selectedType: savedAug?.selectedType,
                    selectedTypes: Array.isArray(savedAug?.selectedTypes) ? [...savedAug.selectedTypes] : undefined,
                  targetStat: savedAug?.allOrNothingResult,
                  replacedSkillName: savedAug?.replacedSkillName,
                  selectedSkillName: savedAug?.selectedSkillName,
                  nailPunchHits: savedAug?.nailPunchHits,
                  nailPunchPp: savedAug?.nailPunchPp,
                  justEasyCount: savedAug?.justEasyCount,
                  swordLevel: savedAug?.swordLevel,
                  swordFailed: savedAug?.swordFailed,
                  swordBonusAtk: savedAug?.swordBonusAtk,
                  swordName: savedAug?.swordName,
                  arcaneSuccessCount: isArcaneFull ? savedAug?.arcaneSuccessCount : undefined,
                  arcaneStarCount: isArcaneFull ? savedAug?.arcaneStarCount : undefined,
                  arcaneScrollAtk: isArcaneFull ? savedAug?.arcaneScrollAtk : undefined,
                  arcaneScrollCatk: isArcaneFull ? savedAug?.arcaneScrollCatk : undefined,
                  arcaneScrollSpeed: isArcaneFull ? savedAug?.arcaneScrollSpeed : undefined,
                  arcaneSwordName: isArcaneFull ? savedAug?.arcaneSwordName || savedAug?.name : undefined,
                  hasGreatTuskSoul: isArcaneFull ? savedAug?.hasGreatTuskSoul : undefined,
                  cubeLines: isArcaneFull ? savedAug?.cubeLines : undefined,
                  cubeStats: isArcaneFull ? savedAug?.cubeStats : undefined,
                  hasRolledCube: isArcaneFull ? savedAug?.hasRolledCube : undefined,
                  pickedAbility: savedAug?.pickedAbility,
                  nimbleSkillName: savedAug?.nimbleSkillName,
                  nimbleSlot: savedAug?.nimbleSlot,
                  rapidFireScarfSkillName: savedAug?.rapidFireScarfSkillName,
                  rapidFireScarfSlot: savedAug?.rapidFireScarfSlot,
                  choiceAndFocusSkillName: savedAug?.choiceAndFocusSkillName,
                  choiceAndFocusSlot: savedAug?.choiceAndFocusSlot,
                  chainsOfHeavenSkillName: savedAug?.chainsOfHeavenSkillName,
                  chainsOfHeavenSlot: savedAug?.chainsOfHeavenSlot,
                  zeroSumBuffSkillName: savedAug?.zeroSumBuffSkillName,
                  zeroSumBuffSlot: savedAug?.zeroSumBuffSlot,
                  zeroSumBuffSlots: savedAug?.zeroSumBuffSlots,
                  zeroSumNerfSkillName: savedAug?.zeroSumNerfSkillName,
                  zeroSumNerfSlot: savedAug?.zeroSumNerfSlot,
                  zeroSumNerfSlots: savedAug?.zeroSumNerfSlots,
                  fatalStrikeSkillNames: savedAug?.fatalStrikeSkillNames,
                  adaptedSkillNames: savedAug?.adaptedSkillNames,
                  witheredFlowerActivated: savedAug?.witheredFlowerActivated,
                  witheredFlowerBonusPct: savedAug?.witheredFlowerBonusPct,
                  ...extractSynergyStacks(savedAug, p, { withDefaults: false }),
                  smashDownStage: savedAug?.smashDownStage ?? p.smashDownStage,
                  soulDiceStats: savedAug?.soulDiceStats,
                  kingTargetKills: savedAug?.kingTargetKills,
                  kingCurrentKills: savedAug?.kingCurrentKills,
                  kingStatBonus: savedAug?.kingStatBonus,
                  revolutionProbability: savedAug?.revolutionProbability,
                  revolutionMultiplier: savedAug?.revolutionMultiplier,
                  revolutionResult: savedAug?.revolutionResult,
                  jeabongchimMultiplier: savedAug?.jeabongchimMultiplier,
                  jeabongchimRecoilPct: savedAug?.jeabongchimRecoilPct,
                  kingCost: savedAug?.cost,
                  isCarryover: true,
                  acquiredOrder: savedAug?.acquiredOrder ?? augIdx,
                });
              }
            });
          }
        });
      });

      teamPokes.forEach((p) => {
        if (Array.isArray(p?.augments)) {
          p.augments.sort((a, b) => (a.acquiredOrder ?? 0) - (b.acquiredOrder ?? 0));
        }
      });
    }

    if (isMayhem) {
      const presetTargets = carriedAugments ? [nextBattle.npc, nextBattle.npcBench1, nextBattle.npcBench2] : [nextBattle.player, nextBattle.playerBench1, nextBattle.playerBench2, nextBattle.npc, nextBattle.npcBench1, nextBattle.npcBench2];
      presetTargets.forEach((p) => {
        const presetIds = p?.o?.presetAugments;
        if (!p || !Array.isArray(presetIds) || presetIds.length === 0) return;
        presetIds.forEach((augId) => {
          if (!p.hasAugment?.(augId)) {
            p.applyAugment?.(augId, nextBattle, { isPreset: true });
          }
        });
      });
    }

    const initialSnapshot = cloneWithMethods(nextBattle);
    set({ battleLive: initialSnapshot, battle: initialSnapshot });

    if (isMayhem) {
      // 무조건 "배틀시작!"이 먼저 나오고 그 다음에 "증강을 선택하세요"가 나옴
      get().enqueueBattleStart(nextBattle, queueObject, { skipAbilities: true });
      queueObject.enqueue(nextBattle, "증강을 선택하세요.", "bs_start_augment", {
        logText: "증강을 선택하지 않았습니다.",
        isAugment: true,
        isBattleStartAugment: true,
      });
    } else {
      get().enqueueBattleStart(nextBattle, queueObject);
    }
  },

  syncFromQueueHead: (queueObject) => {
    const queue = queueObject.queue;
    if (queue[0]) {
      if (queue[0].onlyLog) {
        // "N번쨰 턴" 로그는 화면에 출력하지 않고 로그 기록에만 남게
        queueObject.dequeue();
        return;
      }

      const clonedLive = cloneWithMethods(queue[0].battle);
      set({ battleLive: clonedLive, battle: queue[0].battle });

      if (queue[0].autoActTurn) {
        queueObject.dequeue();
        if (clonedLive.player.auto || clonedLive.player.charge || clonedLive.player.recharge) {
          battleStart(clonedLive, clonedLive.player.autoSN, npcChoice(clonedLive, clonedLive.player.autoSN), queueObject);
        }
        return;
      }

      set({ text: queue[0].text });
      consoleLog(queue);
      const player = queue[0].battle.player;
      const turnEnd = queue[0].battle.turn.turnEnd;
      if (queue[0].bottomMode) {
        set({ bottom: queue[0].bottomMode });
      }
      if (!queue[0].bottomMode && player.faint && turnEnd) {
        set({ bottom: "mustSwitch" });
      }
      if (!queue[0].bottomMode && queue[0].battle.turn.switchBySkill) {
        set({ bottom: "switchBySkill" });
      }

      if (queue[0].isTimeRoulette) {
        const curB = get().battleLive;
        set({
          timeRouletteModalData: {
            side: queue[0].timeRouletteSide || "player",
            playerPoke: curB?.player || null,
            npcPoke: curB?.npc || null,
          },
        });
        return;
      }

      if (queue[0].isAugment) {
        const curB = get().battleLive;
        const team = curB.getTeam("player");
        const target = curB.player || team.find((p) => !p.faint) || curB.player;
        const isStart = Boolean(queue[0]?.isBattleStartAugment);
        const isKnockout = Boolean(queue[0]?.isKnockoutAugment);
        if (target) {
          const choicesMap = rollTeamAugments(team, curB, { isBattleStartAugment: isStart });
          const hasChoices = Object.values(choicesMap).some((list) => Array.isArray(list) && list.length > 0);
          if (hasChoices) {
            set({
              augmentChoicesMap: choicesMap,
              augmentTargetPoke: target,
              augmentModalOpen: true,
              isBattleStartAugment: isStart,
              isKnockoutAugment: isKnockout,
            });
          } else {
            queueObject.dequeue();
            if (isStart) {
              const fastUser = speedCheck(curB);
              const slowUser = fastUser === "player" ? "npc" : "player";
              applyAbilityEffects(curB, fastUser, queueObject.enqueue);
              applyAbilityEffects(curB, slowUser, queueObject.enqueue);
            }
          }
        } else {
          queueObject.dequeue();
          if (isStart) {
            const fastUser = speedCheck(curB);
            const slowUser = fastUser === "player" ? "npc" : "player";
            applyAbilityEffects(curB, fastUser, queueObject.enqueue);
            applyAbilityEffects(curB, slowUser, queueObject.enqueue);
          }
        }
      }

      const qBattle = queue[0].battle;
      const npcAllFaint = qBattle.npc.faint && qBattle.npcBench1.faint && qBattle.npcBench2.faint;
      const playerAllFaint = qBattle.player.faint && qBattle.playerBench1.faint && qBattle.playerBench2.faint;
      if (npcAllFaint && queue.length === 1) {
        applyWinAugments(qBattle, get().battleLive);
        set({ gameResult: "win" });
      } else if (playerAllFaint && queue.length === 1) {
        set({ gameResult: "lose" });
      }
      // 일단 무승부 없애고 플레이어 승리로 처리
    } else {
      const curBattle = get().battleLive;
      if (curBattle && (curBattle.player.auto || curBattle.player.charge || curBattle.player.recharge)) {
        battleStart(curBattle, curBattle.player.autoSN, npcChoice(curBattle, curBattle.player.autoSN), queueObject);
      } else if (curBattle) {
        set({ text: curBattle.player.names("는") + " 무엇을 할까?" });
      }
    }
  },

  handleDequeue: (queueObject, isTestModeOpen) => {
    const { augmentModalOpen, isTitanSelection, timeRouletteModalData, battle, bottom, battleLive } = get();
    if (augmentModalOpen || isTitanSelection || timeRouletteModalData || isTestModeOpen || queueObject.queue[0]?.isAugment || queueObject.queue[0]?.isTimeRoulette) return;

    if (queueObject.queue.length > 0) {
      if (battle.turn.textFreeze || queueObject.queue[0]?.waitInput) {
        return;
      }
      if (queueObject.queue[0]?.autoActTurn) {
        return;
      }
      queueObject.dequeue();
    } else if (bottom === "skill") {
      if (battleLive && !battleLive.player.auto && !battleLive.player.charge && !battleLive.player.recharge) {
        set({ text: battleLive.player.names("는") + " 무엇을 할까?" });
      }
    }
  },

  battleStartBySkillButton: (skillIndex, queueObject) => {
    const { battleLive, battle } = get();
    battleStart(battleLive, skillIndex, npcChoice(battle, skillIndex), queueObject);
    set({ selectedNpcChoice: null });
  },

  useBagItemInBattle: (itemId, targetKey, queueObject) => {
    const { battleLive, battle } = get();
    if (!battleLive) return;
    const itemDef = getBagItemDef(itemId);
    if (!itemDef) return;

    if (itemDef.instant) {
      if (itemDef.canUse && !itemDef.canUse(battleLive)) return;
      const targetPoke = targetKey ? battleLive?.[targetKey] : battleLive.player;
      if (!consumeBagItem(battleLive, itemId, 1)) return;
      const queueHeadText = queueObject.queue[0]?.text;
      if (itemDef.requiresEnqueue && queueHeadText?.includes("무엇을 할까?")) {
        queueObject.dequeue();
      }
      itemDef.apply?.(battleLive, targetPoke, queueObject.enqueue);
      if (itemDef.requiresEnqueue && battleLive.npc?.faint && !battleLive.player?.faint) {
        switchNpcAuto(battleLive, queueObject.enqueue);
      }
      const updated = cloneWithMethods(battleLive);
      const useText = itemDef.needsTarget && targetPoke ? josa(`${targetPoke.name || "포켓몬"}에게 ${itemDef.name}#{을} 사용했다!`) : josa(`${battleLive.player?.names?.("는") || "플레이어는"} ${itemDef.name}#{을} 사용했다!`);
      set({
        battleLive: updated,
        battle: updated,
        isShopModalOpen: Boolean(itemDef.opensShop),
        text: useText,
      });
      return;
    }

    if (battleLive.system) {
      ["megaTrigger", "zTrigger", "teraTrigger", "dynamaxTrigger"].forEach((k) => {
        if (battleLive.system[k]) battleLive.system[k].player = false;
      });
    }
    battleStart(battleLive, { type: "bagItem", itemId, targetKey }, npcChoice(battle, 1), queueObject);
    set({ selectedNpcChoice: null });
  },

  closeShopModal: (options) => {
    const { battleLive } = get();
    if (!battleLive) {
      set({ isShopModalOpen: false });
      return;
    }
    if (options?.resolvedBag && typeof options.resolvedBag === "object") {
      battleLive.bag = { ...options.resolvedBag };
    }
    if (options?.resolvedMoney !== undefined && Number.isFinite(Number(options.resolvedMoney))) {
      battleLive.money = Math.max(0, Math.floor(Number(options.resolvedMoney)));
    }
    const updated = cloneWithMethods(battleLive);
    const bought = Number(options?.boughtCount || 0);
    const sold = Number(options?.soldCount || 0);
    set({
      battleLive: updated,
      battle: updated,
      isShopModalOpen: false,
      ...(!options?.silent && (bought > 0 || sold > 0) ? { text: `떠돌이 상인과 거래를 마쳤다! (구매 ${bought}회 / 판매 ${sold}회)` } : {}),
    });
  },

  textSkip: (queueObject) => {
    const q = [...queueObject.queue];
    let found = null;

    while (q.length > 0) {
      const cur = q.shift();
      const b = cur.battle;

      const condition1 = b.player.faint && b.turn.turnEnd;
      const condition2 = b.turn.switchBySkill;
      const condition3 = b.npc.faint && b.npcBench1.faint && b.npcBench2.faint;
      const condition4 = b.player.faint && b.playerBench1.faint && b.playerBench2.faint;

      const isInputPending = cur.waitInput || cur.isAugment || cur.bottomMode === "mustSwitch" || cur.bottomMode === "switchBySkill" || condition1 || condition2;
      const keepInQueue = isInputPending && !condition3 && !condition4;
      if (!keepInQueue) queueObject.dequeue();

      if (isInputPending || condition3 || condition4 || q.length === 0) {
        found = cur;
        break;
      }
    }

    const last = found;
    if (!last) return;

    const nextLive = cloneWithMethods(last.battle);
    set({ battleLive: nextLive, battle: nextLive });

    if (!last.autoActTurn) {
      set({ text: last.text });
    }
    if (last.bottomMode) {
      set({ bottom: last.bottomMode });
    } else if (last.battle.player.faint && last.battle.turn.turnEnd) {
      set({ bottom: "mustSwitch" });
    } else if (last.battle.turn.switchBySkill) {
      set({ bottom: "switchBySkill" });
    }

    const b = last.battle;
    if (b.npc.faint && b.npcBench1.faint && b.npcBench2.faint) {
      applyWinAugments(b, nextLive);
      set({ gameResult: "win" });
    }
    if (b.player.faint && b.playerBench1.faint && b.playerBench2.faint) set({ gameResult: "lose" });
  },

  closeTimeRouletteModal: (queueObject) => {
    set({ timeRouletteModalData: null });
    queueObject.dequeue();
  },

  handleSelectAugment: (selectedAugment, options = null, queueObject) => {
    set({ augmentModalOpen: false, augmentChoicesMap: null, isBattleStartAugment: false, isKnockoutAugment: false });
    const { battleLive: curBattle, augmentTargetPoke, isTitanSelection, isTitanPendingStart } = get();
    if (!curBattle) return;

    const head = queueObject.queue[0];
    const isStartAugment = Boolean(head?.isBattleStartAugment);
    const isKnockoutPrompt = Boolean(head?.isKnockoutAugment || (head?.isAugment && !head?.isBattleStartAugment));
    if (isKnockoutPrompt) {
      curBattle.hasKnockoutAugmentThisRound = true;
    }

    const teamPokes = [curBattle.player, curBattle.playerBench1, curBattle.playerBench2].filter(Boolean);
    const targetCandidate = options?.targetPokemon || augmentTargetPoke;
    const target = (targetCandidate && teamPokes.find((p) => p && (p.originalIndex === targetCandidate.originalIndex || p.id === targetCandidate.id || p.name === targetCandidate.name))) || curBattle.player;
    const prevPokeName = target.name || "";
    const prevAbilName = target.abil?.name;

    const synergyBuffIds = Object.keys(AUGMENT_SYNERGY_MAP);
    const hadSynergyBefore = {};
    synergyBuffIds.forEach((buffId) => {
      hadSynergyBefore[buffId] = Boolean(target.hasAugment?.(buffId));
    });

    const followUpItems = [];
    const collectEnqueue = (battle, text, id, option = {}) => {
      followUpItems.push(cloneWithMethods({ battle, text, id, ...option }));
    };
    const shouldDeferFaint = selectedAugment?.id === "russianRoulette" || selectedAugment?.id === "furubeYurayura" || selectedAugment?.id === "fingerSnap";
    const augOptions = {
      ...(options || {}),
      enqueue: collectEnqueue,
      ...(shouldDeferFaint ? { deferFaint: true } : {}),
    };

    target.applyAugment(selectedAugment, curBattle, augOptions);
    set({ augmentTargetPoke: target });

    const appliedAug = augOptions?.resolvedGrantedAug || target.augments?.find((a) => a.id === selectedAugment.id) || selectedAugment;

    const headBattle = cloneWithMethods(curBattle);
    const rawGainText = getAugmentScreenText(appliedAug, target, prevPokeName, augOptions);
    const gainTexts = Array.isArray(rawGainText) ? rawGainText : [rawGainText];
    const gainText = gainTexts[0];
    const gainLogText = gainText;

    const rawAfterText = selectedAugment?.afterText ?? AUGMENT_LIST.find((a) => a.id === selectedAugment?.id)?.afterText;
    const resolvedAfterText = typeof rawAfterText === "function" ? rawAfterText(target, curBattle, augOptions) : rawAfterText;
    if (resolvedAfterText) {
      const taggedAfterText = attachAugmentScreenTag(appliedAug, resolvedAfterText);
      collectEnqueue(curBattle, taggedAfterText, `bs_aug_after_${selectedAugment.id}`, {
        logText: taggedAfterText,
        triggerPokemon: target,
      });
    }

    synergyBuffIds.forEach((buffId) => {
      const buffAug = AUGMENT_LIST.find((a) => a.id === buffId || a.name === buffId);
      const buffName = (buffAug?.shortName || buffAug?.name || buffId).trim();
      if (!hadSynergyBefore[buffId] && target.hasAugment?.(buffId) && selectedAugment.id !== buffId) {
        const quotedBuffName = /^["“].*["”]$/.test(buffName) ? buffName : `"${buffName}"`;
        const synergyText = `[시너지 ${buffName}] 3개의 증강이 공명하여 ${quotedBuffName} 시너지가 활성화되었다!`;
        collectEnqueue(curBattle, synergyText, `bs_synergy_gain_${buffId}`, {
          logText: synergyText,
          triggerPokemon: target,
          augmentData: {
            targetName: target.name,
            augment: {
              id: buffAug?.id || buffId,
              name: buffAug?.name || buffName,
              desc: buffAug?.desc || "",
              synergy: true,
            },
          },
        });
        if (buffAug?.synergyEffectText) {
          const effText = attachAugmentScreenTag(buffAug, buffAug.synergyEffectText);
          collectEnqueue(curBattle, effText, `bs_synergy_eff_${buffId}`, {
            logText: effText,
            triggerPokemon: target,
          });
        }
      } else if (selectedAugment.id === buffId && buffAug?.synergyEffectText) {
        const effText = attachAugmentScreenTag(buffAug, buffAug.synergyEffectText);
        collectEnqueue(curBattle, effText, `bs_synergy_sel_${buffId}`, {
          logText: effText,
          triggerPokemon: target,
        });
      }
    });

    const isTitanSecond = isTitanSelection;
    set({ isTitanSelection: false });

    let dropRemaining = false;
    let handledStartAbilities = false;

    if (selectedAugment.id === "russianRoulette" && augOptions.resolvedFaintTarget) {
      const faintTarget = augOptions.resolvedFaintTarget;
      const faintSide = augOptions.resolvedFaintSide;
      if (faintSide === "player" && curBattle.turn) {
        curBattle.turn.turnEnd = null;
      }
      faintTarget.handleFaint?.(curBattle, collectEnqueue);

      const shouldTriggerStart = isStartAugment || (isTitanSecond && isTitanPendingStart);
      if (faintSide === "npc") {
        const hasNpcBench = [curBattle.npcBench1, curBattle.npcBench2].some((p) => p && !p.faint);
        if (hasNpcBench) {
          switchNpcAuto(curBattle, collectEnqueue);
          if (shouldTriggerStart) {
            applyAbilityEffects(curBattle, "player", collectEnqueue);
            handledStartAbilities = true;
            set({ isTitanPendingStart: false });
          }
        } else {
          dropRemaining = true;
          if (shouldTriggerStart) {
            handledStartAbilities = true;
            set({ isTitanPendingStart: false });
          }
        }
      } else if (faintSide === "player") {
        dropRemaining = true;
        const hasPlayerBench = [curBattle.playerBench1, curBattle.playerBench2].some((p) => p && !p.faint);
        if (hasPlayerBench) {
          if (shouldTriggerStart) {
            if (curBattle.npc && !curBattle.npc.faint) {
              applyAbilityEffects(curBattle, "npc", collectEnqueue);
            }
            handledStartAbilities = true;
            set({ isTitanPendingStart: false });
          }
          curBattle.turn.turnEnd = true;
          curBattle.turn.textFreeze = true;
          collectEnqueue(curBattle, "누구로 교체할까?", "bs_roulette_switch", {
            bottomMode: "mustSwitch",
            waitInput: true,
          });
        } else if (shouldTriggerStart) {
          handledStartAbilities = true;
          set({ isTitanPendingStart: false });
        }
      }
    } else if (selectedAugment.id === "furubeYurayura") {
      if (curBattle.turn) {
        curBattle.turn.turnEnd = null;
      }
      curBattle.npc?.handleFaint?.(curBattle, collectEnqueue);
      curBattle.player?.handleFaint?.(curBattle, collectEnqueue);

      const shouldTriggerStart = isStartAugment || (isTitanSecond && isTitanPendingStart);
      if (shouldTriggerStart) {
        handledStartAbilities = true;
        set({ isTitanPendingStart: false });
      }

      dropRemaining = true;

      const hasNpcBench = [curBattle.npcBench1, curBattle.npcBench2].some((p) => p && !p.faint);
      const hasPlayerBench = [curBattle.playerBench1, curBattle.playerBench2].some((p) => p && !p.faint);

      if (hasPlayerBench) {
        curBattle.turn.turnEnd = true;
        curBattle.turn.textFreeze = true;
        collectEnqueue(curBattle, "누구로 교체할까?", "bs_furube_switch", {
          bottomMode: "mustSwitch",
          waitInput: true,
        });
      } else if (hasNpcBench) {
        switchNpcAuto(curBattle, collectEnqueue);
      }
    } else if (selectedAugment.id === "fingerSnap" && augOptions.resolvedFingerSnapFaints) {
      const { players: faintedPlayers = [], npcs: faintedNpcs = [] } = augOptions.resolvedFingerSnapFaints;
      const activePlayerFainted = faintedPlayers.includes(curBattle.player);
      const activeNpcFainted = faintedNpcs.includes(curBattle.npc);

      if (activePlayerFainted && curBattle.turn) {
        curBattle.turn.turnEnd = null;
      }

      [...faintedPlayers, ...faintedNpcs].forEach((t) => {
        t?.handleFaint?.(curBattle, collectEnqueue);
      });

      const shouldTriggerStart = isStartAugment || (isTitanSecond && isTitanPendingStart);
      if (activeNpcFainted) {
        const hasNpcBench = [curBattle.npcBench1, curBattle.npcBench2].some((p) => p && !p.faint);
        if (hasNpcBench) {
          switchNpcAuto(curBattle, collectEnqueue);
        }
      }

      if (activePlayerFainted) {
        dropRemaining = true;
        const hasPlayerBench = [curBattle.playerBench1, curBattle.playerBench2].some((p) => p && !p.faint);
        if (hasPlayerBench) {
          if (shouldTriggerStart) {
            if (curBattle.npc && !curBattle.npc.faint) {
              applyAbilityEffects(curBattle, "npc", collectEnqueue);
            }
            handledStartAbilities = true;
            set({ isTitanPendingStart: false });
          }
          curBattle.turn.turnEnd = true;
          curBattle.turn.textFreeze = true;
          collectEnqueue(curBattle, "누구로 교체할까?", "bs_fingersnap_switch", {
            bottomMode: "mustSwitch",
            waitInput: true,
          });
        } else if (shouldTriggerStart) {
          handledStartAbilities = true;
          set({ isTitanPendingStart: false });
        }
      } else if (activeNpcFainted && shouldTriggerStart) {
        applyAbilityEffects(curBattle, "player", collectEnqueue);
        handledStartAbilities = true;
        set({ isTitanPendingStart: false });
      }
    }

    if (!handledStartAbilities) {
      const shouldTriggerStart = isStartAugment || (isTitanSecond && isTitanPendingStart);
      if (shouldTriggerStart) {
        const fastUser = speedCheck(curBattle);
        const slowUser = fastUser === "player" ? "npc" : "player";
        applyAbilityEffects(curBattle, fastUser, collectEnqueue);
        applyAbilityEffects(curBattle, slowUser, collectEnqueue);
        set({ isTitanPendingStart: false });
      } else {
        const userSide = target.team === "npc" ? "npc" : "player";
        const activeSidePoke = curBattle[userSide];
        const isActivePoke = activeSidePoke === target || activeSidePoke?.originalIndex === target.originalIndex;
        const enemySide = userSide === "player" ? "npc" : "player";
        const enemyPoke = curBattle[enemySide];
        const isReplacement = isReplacementAugment(selectedAugment);
        if (isActivePoke && (target.abil?.name !== prevAbilName || isReplacement)) {
          curBattle.emit("pokemonChange", {
            target,
            prevAbilName,
            prevPokeName,
            enqueue: collectEnqueue,
            reason: "augment",
          });
        }
        if (isActivePoke && activeSidePoke && !activeSidePoke.faint && enemyPoke && !enemyPoke.faint) {
          if (target.abil?.name !== prevAbilName || isReplacement || isTitanSecond) {
            applyAbilityEffects(curBattle, userSide, collectEnqueue);
          }
        }
      }
    }

    const isReplacement = isReplacementAugment(selectedAugment);
    const logTargetName = isReplacement ? prevPokeName : target.name;

    const appliedType = getAugmentType(appliedAug);
    const isSelectedCurse = appliedType === AUGMENT_TYPE.CURSE;
    const isSelectedSynergy = appliedType === AUGMENT_TYPE.SYNERGY;
    const isSelectedBuf = appliedType === AUGMENT_TYPE.BUFF;
    const augmentData = {
      targetName: logTargetName,
      augment: {
        id: appliedAug.id,
        name: appliedAug.name,
        shortName: appliedAug.shortName,
        desc: getAugmentLogModalText(appliedAug, target, prevPokeName, augOptions, curBattle),
        logModalText: getAugmentLogModalText(appliedAug, target, prevPokeName, augOptions, curBattle),
        screenText: Array.isArray(rawGainText) ? rawGainText.join("\n") : gainText,
        statusModalText: getAugmentStatusModalText(appliedAug, target, curBattle, augOptions),
        selDesc: getAugmentSelDesc(appliedAug, target, curBattle),
        cost: appliedAug.cost,
        buf: isSelectedBuf,
        curse: isSelectedCurse,
        synergy: isSelectedSynergy,
      },
    };

    const headAugmentData = gainTexts.length > 1 ? undefined : augmentData;
    if (gainTexts.length > 1) {
      for (let i = gainTexts.length - 1; i >= 1; i--) {
        followUpItems.unshift(
          cloneWithMethods({
            battle: headBattle,
            text: gainTexts[i],
            id: `bs_aug_gain_extra_${appliedAug.id}_${i}`,
            logText: gainTexts[i],
            triggerPokemon: target,
            augmentData: i === 1 ? augmentData : undefined,
          })
        );
      }
    }

    if (isTitanSecond) {
      const secondItem = {
        battle: headBattle,
        text: gainText,
        id: "bs_titan_second",
        logText: gainLogText,
        triggerPokemon: target,
        augmentData: headAugmentData,
      };
      queueObject.insertAfterHead([secondItem, ...followUpItems]);
    } else if (queueObject.queue[0]?.isAugment) {
      queueObject.updateHead(
        (prev) => ({
          ...prev,
          battle: headBattle,
          text: gainText,
          logText: gainLogText,
          triggerPokemon: target,
          augmentData: headAugmentData,
          isAugment: false,
          isKnockoutAugment: false,
        }),
        curBattle,
        followUpItems,
        { dropRemaining }
      );
      set({ text: gainText });
    } else if (queueObject.queue[0]?.id === "end_next_turn") {
      const nextTurnPrompt = {
        battle: headBattle,
        text: headBattle.player.names("는") + " 무엇을 할까?",
        id: "end_next_turn",
        bottomMode: "skill",
        waitInput: true,
        allowAct: true,
        noLog: true,
      };
      queueObject.updateHead(
        () => ({
          battle: headBattle,
          text: gainText,
          id: "bs_aug_gain",
          logText: gainLogText,
          triggerPokemon: target,
          augmentData: headAugmentData,
        }),
        curBattle,
        [...followUpItems, nextTurnPrompt],
        { dropRemaining }
      );
      set({ text: gainText });
    } else {
      queueObject.enqueue(headBattle, gainText, "bs_aug_gain", {
        logText: gainLogText,
        triggerPokemon: target,
        augmentData: headAugmentData,
      });
      followUpItems.forEach(({ battle, text, id, ...option }) => queueObject.enqueue(battle, text, id, option));
    }

    set({ battle: cloneWithMethods(headBattle) });
  },

  handleCloseAugment: (queueObject, screenText) => {
    const { isTitanSelection, isTitanPendingStart, battleLive: curBattle } = get();
    set({ augmentModalOpen: false, augmentChoicesMap: null, isBattleStartAugment: false, isKnockoutAugment: false, isTitanSelection: false });
    if (!curBattle) return;

    const head = queueObject.queue[0];
    if (!head?.isAugment && !isTitanPendingStart && !screenText) {
      return;
    }

    const headBattle = cloneWithMethods(curBattle);

    if (!isTitanSelection && (head?.isKnockoutAugment || (head?.isAugment && !head?.isBattleStartAugment))) {
      curBattle.hasKnockoutAugmentThisRound = false;
    }
    const shouldTriggerStart = Boolean(head?.isBattleStartAugment) || isTitanPendingStart;
    set({ isTitanPendingStart: false });
    const followUpItems = [];
    const collectEnqueue = (battle, text, id, option = {}) => {
      followUpItems.push(cloneWithMethods({ battle, text, id, ...option }));
    };

    if (shouldTriggerStart) {
      const fastUser = speedCheck(curBattle);
      const slowUser = fastUser === "player" ? "npc" : "player";
      applyAbilityEffects(curBattle, fastUser, collectEnqueue);
      applyAbilityEffects(curBattle, slowUser, collectEnqueue);
    }

    const noAugText = screenText || "증강을 선택하지 않았습니다.";

    if (head?.isAugment) {
      queueObject.updateHead(
        (prev) => ({
          ...prev,
          battle: headBattle,
          text: noAugText,
          logText: noAugText,
          isAugment: false,
          isKnockoutAugment: false,
        }),
        curBattle,
        followUpItems
      );
      set({ text: noAugText });
    } else {
      queueObject.enqueue(headBattle, noAugText, "bs_aug_skip", {
        logText: noAugText,
      });
      followUpItems.forEach(({ battle, text, id, ...option }) => queueObject.enqueue(battle, text, id, option));
    }
    set({ battle: cloneWithMethods(headBattle) });
  },

  openCarryoverOrProceed: ({ nextTeam = null, locationState, gameOption, queueObject, navigate }) => {
    set({ pendingNextTeam: nextTeam, gameResult: null });
    get().proceedNextRound({ customTeam1: nextTeam, carriedMap: null, locationState, gameOption, queueObject, navigate });
  },

  proceedNextRound: ({ customTeam1 = null, carriedMap = null, locationState, gameOption, queueObject, navigate }) => {
    set({
      gameResult: null,
      isTradeModalOpen: false,
      isAugmentCarryModalOpen: false,
      pendingNextTeam: null,
    });
    queueObject.initQueue();

    const { team1, difficulty = gameOption.difficulty, teamOption = gameOption.teamOption, round = defaultOption.round, fromCustom, mayhemMode = gameOption.mayhemMode } = locationState || {};

    const curBattle = get().battleLive;
    const curPlayerTeam = [curBattle?.player, curBattle?.playerBench1, curBattle?.playerBench2].filter(Boolean).sort((a, b) => (a.originalIndex ?? 0) - (b.originalIndex ?? 0));

    const useFullRandom = Boolean(locationState?.fullRandom);
    const useAutoPreset = !useFullRandom && Boolean(locationState?.autoPreset);
    const presetTeams = useFullRandom ? getAutoTestFullRandomTeams() : useAutoPreset ? getAutoTestPresetTeams() : null;

    let nextTeam1 = presetTeams
      ? presetTeams.team1
      : customTeam1
        ? customTeam1
        : teamOption === "랜덤"
          ? getRandomTeam(3)
          : curPlayerTeam.map((p, idx) => {
              const originalCustom = Array.isArray(team1) ? team1[p.originalIndex ?? idx] : null;
              const sName = p.sampleName || p.id;
              if (originalCustom && typeof originalCustom === "object" && (originalCustom.sampleName === sName || originalCustom.id === sName)) {
                return originalCustom;
              }
              return sName;
            });

    const nextTeam2 = presetTeams ? presetTeams.team2 : getRandomTeam(3);

    const effectiveCarriedMap = carriedMap ? { ...carriedMap } : { 0: [], 1: [], 2: [] };
    curPlayerTeam.forEach((p, idx) => {
      const pIdx = p.originalIndex ?? idx;
      if (!effectiveCarriedMap[pIdx]) effectiveCarriedMap[pIdx] = [];
      (p.augments || []).forEach((aug) => {
        const augType = getAugmentType(aug);
        const isPerm = isPermanentAugment(aug);
        const isPermBuf = augType === AUGMENT_TYPE.BUFF && isPerm;
        const isPermCurse = augType === AUGMENT_TYPE.CURSE && isPerm;
        const isSyn = augType === AUGMENT_TYPE.SYNERGY;
        const isAutoNormal = !carriedMap && augType === AUGMENT_TYPE.NORMAL;
        if (aug.noCarryover) return;
        if ((isPermBuf || isPermCurse || isSyn || isAutoNormal) && !effectiveCarriedMap[pIdx].some((a) => (a.id || a) === aug.id)) {
          const isArcaneSword = aug.id === "arcaneShadeSword" || aug.id === "arcaneShadeStaff";
          const isSwordEnhance = aug.id === "swordEnhance";
          const isFatalStrike = aug.id === "fatalStrike";
          const fatalStrikeSkillNames = isFatalStrike
            ? Array.from(
                new Set([
                  ...Object.values(p?.skill || {})
                    .filter((s) => s?.fatalStrike && s?.name)
                    .map((s) => s.name),
                  ...(Array.isArray(aug?.fatalStrikeSkillNames) ? aug.fatalStrikeSkillNames : []),
                ])
              )
            : undefined;
          effectiveCarriedMap[pIdx].push({
            id: aug.id,
            name: isArcaneSword ? aug.arcaneSwordName || p.arcaneSwordName || aug.name : isSwordEnhance ? aug.swordName || aug.name : aug.name,
            cost: aug.cost,
            buf: isPermBuf,
            permanent: isPermBuf || isPermCurse,
            curse: isPermCurse,
            synergy: isSyn,
            isForced: Boolean(aug.isForced),
            replacedSlot: aug.replacedSlot,
            selectedType: aug.selectedType,
            selectedTypes: Array.isArray(aug.selectedTypes) ? [...aug.selectedTypes] : undefined,
            targetStat: aug.targetStat ?? aug.allOrNothingResult,
            allOrNothingResult: aug.allOrNothingResult,
            replacedSkillName: aug.replacedSkillName,
            selectedSkillName: aug.selectedSkillName,
            nailPunchHits: aug.nailPunchHits,
            nailPunchPp: aug.nailPunchPp,
            swordLevel: isSwordEnhance ? aug.swordLevel : undefined,
            swordFailed: isSwordEnhance ? aug.swordFailed : undefined,
            swordBonusAtk: isSwordEnhance ? aug.swordBonusAtk : undefined,
            swordName: isSwordEnhance ? aug.swordName : undefined,
            pickedAbility: aug.pickedAbility || (aug.id === "randomAbility" ? p?.abil?.name || p?.abil : undefined),
            nimbleSkillName: aug.nimbleSkillName || p?.nimbleSkillName,
            nimbleSlot: aug.nimbleSlot ?? p?.nimbleSlot,
            rapidFireScarfSkillName: aug.rapidFireScarfSkillName || p?.rapidFireScarfSkillName,
            rapidFireScarfSlot: aug.rapidFireScarfSlot ?? p?.rapidFireScarfSlot,
            choiceAndFocusSkillName: aug.choiceAndFocusSkillName || p?.choiceAndFocusSkillName,
            choiceAndFocusSlot: aug.choiceAndFocusSlot ?? aug.chosenSlot ?? p?.choiceAndFocusSlot,
            chainsOfHeavenSkillName: aug.chainsOfHeavenSkillName || p?.chainsOfHeavenSkillName,
            chainsOfHeavenSlot: aug.chainsOfHeavenSlot ?? aug.chosenSlot ?? p?.chainsOfHeavenSlot,
            zeroSumBuffSkillName: aug.zeroSumBuffSkillName || p?.zeroSumBuffSkillName,
            zeroSumBuffSlot: aug.zeroSumBuffSlot ?? p?.zeroSumBuffSlot,
            zeroSumBuffSlots: aug.zeroSumBuffSlots ?? p?.zeroSumBuffSlots,
            zeroSumNerfSkillName: aug.zeroSumNerfSkillName || p?.zeroSumNerfSkillName,
            zeroSumNerfSlot: aug.zeroSumNerfSlot ?? p?.zeroSumNerfSlot,
            zeroSumNerfSlots: aug.zeroSumNerfSlots ?? p?.zeroSumNerfSlots,
            soulDiceStats: aug.soulDiceStats || p?.soulDiceStats,
            kingTargetKills: aug.kingTargetKills ?? p?.kingTargetKills,
            kingCurrentKills: aug.kingCurrentKills ?? p?.kingCurrentKills ?? 0,
            kingStatBonus: aug.kingStatBonus ?? p?.kingStatBonus,
            revolutionProbability: aug.revolutionProbability ?? p?.revolutionProbability,
            revolutionMultiplier: aug.revolutionMultiplier ?? p?.revolutionMultiplier,
            revolutionResult: aug.revolutionResult ?? p?.revolutionResult,
            jeabongchimMultiplier: aug.jeabongchimMultiplier ?? p?.jeabongchimMultiplier,
            jeabongchimRecoilPct: aug.jeabongchimRecoilPct ?? p?.jeabongchimRecoilPct,
            justEasyCount: aug.id === "justEasy" ? Number(p.justEasyCount ?? aug.justEasyCount ?? 0) : undefined,
            pokemonQuizCorrect: aug.id === "pokemonQuizExpert" ? aug.pokemonQuizCorrect : undefined,
            montyHallCorrect: aug.id === "montyHallResult" ? aug.montyHallCorrect : undefined,
            fatalStrikeSkillNames,
            adaptedSkillNames: aug.id === "adaptToAllSkills" ? (Array.isArray(p.adaptedSkillNames) ? [...p.adaptedSkillNames] : Array.isArray(aug.adaptedSkillNames) ? [...aug.adaptedSkillNames] : []) : undefined,
            witheredFlowerActivated: aug.id === "witheredFlowerRegret" ? Boolean(p.witheredFlowerActivated ?? aug.witheredFlowerActivated) : undefined,
            witheredFlowerBonusPct: aug.id === "witheredFlowerRegret" ? Number(p.witheredFlowerBonusPct ?? aug.witheredFlowerBonusPct ?? 0) : undefined,
            ...extractSynergyStacks(aug, p),
            smashDownStage: aug.smashDownStage ?? p.smashDownStage ?? 0,
            ...(isArcaneSword
              ? {
                  arcaneSuccessCount: aug.arcaneSuccessCount ?? p.arcaneSuccessCount ?? 0,
                  arcaneStarCount: aug.arcaneStarCount ?? p.arcaneStarCount ?? 0,
                  arcaneScrollAtk: aug.arcaneScrollAtk ?? p.arcaneScrollAtk ?? 0,
                  arcaneScrollCatk: aug.arcaneScrollCatk ?? p.arcaneScrollCatk ?? 0,
                  arcaneScrollSpeed: aug.arcaneScrollSpeed ?? p.arcaneScrollSpeed ?? 0,
                  arcaneSwordName: aug.arcaneSwordName || p.arcaneSwordName || aug.name,
                  hasGreatTuskSoul: aug.hasGreatTuskSoul ?? p.hasGreatTuskSoul ?? false,
                  cubeLines: aug.cubeLines || p.cubeLines || null,
                  cubeStats: aug.cubeStats || p.cubeStats || null,
                  hasRolledCube: aug.hasRolledCube ?? p.hasRolledCube ?? false,
                }
              : {}),
          });
        }
      });
      // 비활성화 상태여도 누적 스택이 있다면 보존
      const hasAnvil = p.anvilStats && Object.values(p.anvilStats).some((v) => Number(v) > 0);
      if (hasAnySynergyStack(p) && !effectiveCarriedMap[pIdx].some((a) => a.synergy || getAugmentType(a) === AUGMENT_TYPE.SYNERGY)) {
        effectiveCarriedMap[pIdx].push({
          id: "__synergy_stacks__",
          isStackMeta: true,
          ...extractSynergyStacks(p),
          anvilStats: p.anvilStats ? { ...p.anvilStats } : undefined,
        });
      }
      if (hasAnvil && !effectiveCarriedMap[pIdx].some((a) => a.id === "__anvil_stats__" || (a.isStackMeta && a.anvilStats))) {
        effectiveCarriedMap[pIdx].push({
          id: "__anvil_stats__",
          isStackMeta: true,
          anvilStats: { ...p.anvilStats },
        });
      }
    });

    curPlayerTeam.forEach((p, idx) => {
      const pIdx = p.originalIndex ?? idx;
      if (!Array.isArray(effectiveCarriedMap[pIdx])) return;
      const carriedWithered = effectiveCarriedMap[pIdx].find((a) => (a.id || a) === "witheredFlowerRegret");
      if (carriedWithered && !carriedWithered.witheredFlowerActivated) {
        const lostCount = (p.augments || []).filter((a) => (typeof a === "string" ? a : a?.id) !== "witheredFlowerRegret").length;
        carriedWithered.witheredFlowerActivated = true;
        carriedWithered.witheredFlowerBonusPct = lostCount * 90;
        effectiveCarriedMap[pIdx] = effectiveCarriedMap[pIdx].filter((a) => (a.id || a) === "witheredFlowerRegret");
      }
    });

    const serializedCarried = Object.entries(effectiveCarriedMap).reduce((acc, [idx, augs]) => {
      acc[idx] = (augs || []).map((aug, augIdx) => {
        const augId = aug.id || aug;
        const isArcaneSword = augId === "arcaneShadeSword" || augId === "arcaneShadeStaff";
        const isSwordEnhance = augId === "swordEnhance";
        return {
          id: augId,
          name: isArcaneSword ? aug.arcaneSwordName || aug.name : isSwordEnhance ? aug.swordName || aug.name : aug.name,
          buf: Boolean(aug.buf),
          permanent: Boolean(aug.permanent || isPermanentAugment(aug)),
          curse: Boolean(aug.curse),
          synergy: Boolean(aug.synergy),
          isForced: Boolean(aug.isForced),
          isStackMeta: Boolean(aug.isStackMeta),
          acquiredOrder: aug.acquiredOrder !== undefined ? aug.acquiredOrder : augIdx,
          replacedSlot: aug.replacedSlot,
          selectedType: aug.selectedType,
            selectedTypes: Array.isArray(aug.selectedTypes) ? [...aug.selectedTypes] : undefined,
          targetStat: aug.targetStat ?? aug.allOrNothingResult,
          allOrNothingResult: aug.allOrNothingResult,
          replacedSkillName: aug.replacedSkillName,
          selectedSkillName: aug.selectedSkillName,
          nailPunchHits: aug.nailPunchHits,
          nailPunchPp: aug.nailPunchPp,
          swordLevel: isSwordEnhance ? aug.swordLevel : undefined,
          swordFailed: isSwordEnhance ? aug.swordFailed : undefined,
          swordBonusAtk: isSwordEnhance ? aug.swordBonusAtk : undefined,
          swordName: isSwordEnhance ? aug.swordName : undefined,
          arcaneSuccessCount: isArcaneSword ? aug.arcaneSuccessCount : undefined,
          arcaneStarCount: isArcaneSword ? aug.arcaneStarCount : undefined,
          arcaneScrollAtk: isArcaneSword ? aug.arcaneScrollAtk : undefined,
          arcaneScrollCatk: isArcaneSword ? aug.arcaneScrollCatk : undefined,
          arcaneScrollSpeed: isArcaneSword ? aug.arcaneScrollSpeed : undefined,
          arcaneSwordName: isArcaneSword ? aug.arcaneSwordName : undefined,
          hasGreatTuskSoul: isArcaneSword ? aug.hasGreatTuskSoul : undefined,
          cubeLines: isArcaneSword ? aug.cubeLines : undefined,
          cubeStats: isArcaneSword ? aug.cubeStats : undefined,
          hasRolledCube: isArcaneSword ? aug.hasRolledCube : undefined,
          pickedAbility: aug.pickedAbility,
          nimbleSkillName: aug.nimbleSkillName,
          nimbleSlot: aug.nimbleSlot,
          rapidFireScarfSkillName: aug.rapidFireScarfSkillName,
          rapidFireScarfSlot: aug.rapidFireScarfSlot,
          choiceAndFocusSkillName: aug.choiceAndFocusSkillName,
          choiceAndFocusSlot: aug.choiceAndFocusSlot ?? aug.chosenSlot,
          chainsOfHeavenSkillName: aug.chainsOfHeavenSkillName,
          chainsOfHeavenSlot: aug.chainsOfHeavenSlot ?? aug.chosenSlot,
          zeroSumBuffSkillName: aug.zeroSumBuffSkillName,
          zeroSumBuffSlot: aug.zeroSumBuffSlot,
          zeroSumBuffSlots: aug.zeroSumBuffSlots,
          zeroSumNerfSkillName: aug.zeroSumNerfSkillName,
          zeroSumNerfSlot: aug.zeroSumNerfSlot,
          zeroSumNerfSlots: aug.zeroSumNerfSlots,
          fatalStrikeSkillNames: Array.isArray(aug.fatalStrikeSkillNames) ? [...aug.fatalStrikeSkillNames] : undefined,
          adaptedSkillNames: Array.isArray(aug.adaptedSkillNames) ? [...aug.adaptedSkillNames] : undefined,
          witheredFlowerActivated: aug.witheredFlowerActivated,
          witheredFlowerBonusPct: aug.witheredFlowerBonusPct,
          ...extractSynergyStacks(aug, null, { withDefaults: false }),
          smashDownStage: aug.smashDownStage,
          anvilStats: aug.anvilStats ? { ...aug.anvilStats } : undefined,
          soulDiceStats: aug.soulDiceStats ? { ...aug.soulDiceStats } : undefined,
          kingTargetKills: aug.kingTargetKills,
          kingCurrentKills: aug.kingCurrentKills,
          kingStatBonus: aug.kingStatBonus,
          revolutionProbability: aug.revolutionProbability,
          revolutionMultiplier: aug.revolutionMultiplier,
          revolutionResult: aug.revolutionResult,
          jeabongchimMultiplier: aug.jeabongchimMultiplier,
          jeabongchimRecoilPct: aug.jeabongchimRecoilPct,
          justEasyCount: aug.id === "justEasy" ? Number(aug.justEasyCount || 0) : undefined,
          pokemonQuizCorrect: aug.pokemonQuizCorrect,
          montyHallCorrect: aug.montyHallCorrect,
          cost: aug.cost,
        };
      });
      return acc;
    }, {});

    const serializedAnvilStats = {};
    const serializedExtraSlots = {};
    curPlayerTeam.forEach((p, idx) => {
      const pIdx = p.originalIndex ?? idx;
      if (p.anvilStats) {
        serializedAnvilStats[pIdx] = { ...p.anvilStats };
      }
      const extraSlots = Math.max(0, Number(p?.extraAugmentSlots || 0));
      if (extraSlots > 0) {
        serializedExtraSlots[pIdx] = extraSlots;
      }
    });

    const carriedRejectedCounts = curBattle?.rejectedAugmentCounts || get().battle?.rejectedAugmentCounts;
    const carriedBag = curBattle?.bag ? { ...curBattle.bag } : {};
    if (Object.prototype.hasOwnProperty.call(carriedBag, "refillablePotion") && carriedBag.refillablePotion !== undefined && carriedBag.refillablePotion !== null) {
      carriedBag.refillablePotion = Math.max(1, Math.floor(Number(carriedBag.refillablePotion || 0)));
    }

    navigate("/battle", {
      state: {
        team1: nextTeam1,
        team2: nextTeam2,
        isNew: true,
        difficulty,
        teamOption,
        round: round + 1,
        fromCustom,
        mayhemMode,
        ...(useAutoPreset ? { autoPreset: true } : {}),
        ...(useFullRandom ? { fullRandom: true } : {}),
        ...(locationState?.autoTest ? { autoTest: true } : {}),
        ...(Number(locationState?.playerHpMultiplier || curBattle?.playerHpMultiplier || 1) > 1
          ? { playerHpMultiplier: Number(locationState?.playerHpMultiplier || curBattle?.playerHpMultiplier) }
          : {}),
        ...(locationState?.autoTestTickSeconds ? { autoTestTickSeconds: locationState.autoTestTickSeconds } : {}),
        carriedAugments: serializedCarried,
        carriedAnvilStats: serializedAnvilStats,
        carriedExtraAugmentSlots: serializedExtraSlots,
        carriedRejectedAugmentCounts: carriedRejectedCounts ? { ...carriedRejectedCounts } : undefined,
        carriedBag,
        carriedMoney: Math.max(0, Number(curBattle?.money || 0)),
      },
      replace: true,
    });
  },

  submitTrade: ({ tradePlayerIdx, tradeNpcIdx, locationState, gameOption, queueObject, navigate }) => {
    if (tradePlayerIdx === null || tradeNpcIdx === null) return;
    const curBattle = get().battleLive || get().battle;
    const playerTeamFixed = [curBattle.player, curBattle.playerBench1, curBattle.playerBench2].sort((a, b) => (a.originalIndex ?? 0) - (b.originalIndex ?? 0));
    const npcTeamFixed = [curBattle.npc, curBattle.npcBench1, curBattle.npcBench2].sort((a, b) => (a.originalIndex ?? 0) - (b.originalIndex ?? 0));

    const playerPoke = playerTeamFixed[tradePlayerIdx];
    if (!playerPoke) return;

    const { team1 } = locationState || {};
    let nextTeam1 = playerTeamFixed.length === 3 ? playerTeamFixed.map((p) => p.sampleName || p.id) : [...team1];
    const npcIds = npcTeamFixed.map((p) => p.sampleName || p.id);
    const tradedId = npcIds[tradeNpcIdx];
    nextTeam1[tradePlayerIdx] = tradedId;

    const newPoke = generatePokemonInstance(tradedId, "player");
    newPoke.originalIndex = playerPoke.originalIndex ?? tradePlayerIdx;
    newPoke.augments = [];

    if (curBattle.player === playerPoke) {
      curBattle.player = newPoke;
    } else if (curBattle.playerBench1 === playerPoke) {
      curBattle.playerBench1 = newPoke;
    } else if (curBattle.playerBench2 === playerPoke) {
      curBattle.playerBench2 = newPoke;
    }

    set({
      battle: cloneWithMethods(curBattle),
      isTradeModalOpen: false,
    });
    get().openCarryoverOrProceed({ nextTeam: nextTeam1, locationState, gameOption, queueObject, navigate });
  },

  handleTestSkipNpc: (queueObject) => {
    const curBattle = get().battleLive;
    if (!curBattle) return;

    ["npc", "npcBench1", "npcBench2"].forEach((key) => {
      if (curBattle[key]) {
        curBattle[key].hp = 0;
        curBattle[key].faint = true;
      }
    });

    applyWinAugments(curBattle);
    const updated = cloneWithMethods(curBattle);
    queueObject.resetQueue();
    set({
      battleLive: updated,
      battle: updated,
      gameResult: "win",
    });
  },

  resetStore: () => set(getInitialDataState()),
}));
