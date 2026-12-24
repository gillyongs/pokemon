import sampleList from "../entity/Pokemon/pokemonSampleList";
import { createBattle } from "../entity/Battle";
import { npcChoice } from "./npc";
import { battleStart, skillUseNpc } from "../service/battleStart";
import { switchPlayer, switchNpc } from "../service/switch";
import { turnEnd } from "../service/turnEnd";
import { isSkillUsable } from "../service/skillCheck/skillDisableCheck";
import { isShadowTagged } from "../calc/shadowTag";
import { rollTeamAugments } from "../entity/Augment/util/augmentRoll";
import { isShopAugment, isItemAugment, getAugmentType, AUGMENT_TYPE } from "../entity/Augment/AugmentData";

if (typeof global.structuredClone !== "function") {
  global.structuredClone = (val) => JSON.parse(JSON.stringify(val));
}

const noopQueue = {
  resetQueue: () => {},
  enqueue: () => {},
};

const DIFFICULTIES = ["이지", "노말", "하드", "헬"];

const pickRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];

const pickTeam = (pool) => {
  const res = [];
  const used = new Set();
  while (res.length < 3) {
    const item = pool[Math.floor(Math.random() * pool.length)];
    if (!used.has(item.name)) {
      used.add(item.name);
      res.push(item);
    }
  }
  return res;
};

const makePlayerChoices = (battle) => {
  const p = battle.player;
  if (!p) return [];
  if (p.auto !== null || p.charge !== null || p.recharge !== null) {
    return [p.autoSN];
  }
  let arr = [1, 2, 3, 4, "playerBench1", "playerBench2"];
  if (battle.playerBench1?.faint || battle.playerBench1?.hp <= 0) arr = arr.filter((v) => v !== "playerBench1");
  if (battle.playerBench2?.faint || battle.playerBench2?.hp <= 0) arr = arr.filter((v) => v !== "playerBench2");
  if (p.tempStatus?.switchLock !== null || isShadowTagged(battle, "player") || p.hasAugment?.("dieStanding") || battle.duelActive) {
    arr = arr.filter((v) => v !== "playerBench1" && v !== "playerBench2");
  }
  [1, 2, 3, 4].forEach((sn) => {
    if (!isSkillUsable(p, sn)) {
      arr = arr.filter((v) => v !== sn);
    }
  });
  if (!arr.some((v) => typeof v === "number" && v >= 1 && v <= 4)) {
    arr.unshift(5);
  }
  return arr;
};

const buildAugOptionsForPokemon = (pokemon, aug) => {
  const slots = [1, 2, 3, 4].filter((sn) => {
    const sk = pokemon?.skill?.[sn];
    return sk && !sk.feature?.once;
  });
  const chosenSlot = slots.length > 0 ? pickRandom(slots) : 4;
  return {
    enqueue: noopQueue.enqueue,
    replaceSlot: chosenSlot,
    chosenSlot,
    targetStat: pickRandom(["atk", "catk"]),
    selectedType: pickRandom(["불꽃", "물", "풀", "전기", "얼음", "드래곤", "강철", "악", "격투", "바위"]),
    jeabongchimMultiplier: pickRandom([2, 3, 5]),
    revolutionResult: pickRandom(["success", "fail"]),
    pokemonQuizCorrect: Math.random() < 0.7,
    montyHallCorrect: Math.random() < 0.7,
  };
};

const rollAndApplyRandomAugmentForTeam = (battle, team, isBattleStart = true) => {
  const aliveTeam = team.filter((p) => p && !p.faint && p.hp > 0);
  if (aliveTeam.length === 0) return;

  const choicesMap = rollTeamAugments(aliveTeam, battle, { isBattleStart });
  const target = pickRandom(aliveTeam);
  const key = target.originalIndex ?? target.id ?? 0;
  const rolled = (choicesMap[key] || choicesMap[0] || []).filter((aug) => aug && !isShopAugment(aug) && !isItemAugment(aug) && getAugmentType(aug) !== AUGMENT_TYPE.SHOP);
  if (rolled.length === 0) return;

  const chosen = pickRandom(rolled);
  const augOptions = buildAugOptionsForPokemon(target, chosen);
  target.applyAugment(chosen, battle, augOptions);
};

describe("NPC AI & Battle With Augment Fuzz Stress Test", () => {
  test("run 800 randomized battles with random rolled augments and collect all uncaught exceptions", () => {
    const origLog = console.log;
    const origWarn = console.warn;
    console.log = () => {};
    console.warn = () => {};

    const pool = sampleList.items;
    const errorBuckets = new Map();
    const totalBattles = 800;
    let totalTurns = 0;
    let totalAugmentsApplied = 0;

    try {
      for (let b = 0; b < totalBattles; b++) {
        const difficulty = DIFFICULTIES[b % DIFFICULTIES.length];
        const round = (b % 10) + 1;
        const pTeam = pickTeam(pool);
        const nTeam = pickTeam(pool);
        const battle = createBattle(pTeam, nTeam, { difficulty, round, mayhemMode: b % 2 === 0 });

        let phase = "rollAugment";
        try {
          const initialPicks = (b % 3) + 1; // 시작 시 1~3회 증강 뽑기
          for (let k = 0; k < initialPicks; k++) {
            const pMembers = [battle.player, battle.playerBench1, battle.playerBench2].filter(Boolean);
            const beforeCount = pMembers.reduce((sum, p) => sum + (p.augments?.length || 0), 0);
            rollAndApplyRandomAugmentForTeam(battle, pMembers, k === 0);
            const afterCount = pMembers.reduce((sum, p) => sum + (p.augments?.length || 0), 0);
            if (afterCount > beforeCount) totalAugmentsApplied += afterCount - beforeCount;
          }

          for (let t = 0; t < 25; t++) {
            if (battle.getAlivePokemonCount("player") === 0 || battle.getAlivePokemonCount("npc") === 0) break;

            if (battle.player.faint || battle.player.hp <= 0) {
              const aliveBench = ["playerBench1", "playerBench2"].find((k) => battle[k] && !battle[k].faint && battle[k].hp > 0);
              if (!aliveBench) break;
              switchPlayer(battle, aliveBench, noopQueue.enqueue);
            }
            if (battle.npc.faint || battle.npc.hp <= 0) {
              // 상대 쓰러뜨린 직후 증강 추첨도 간헐적으로 시뮬레이션
              if (!battle.hasKnockoutAugmentThisRound && Math.random() < 0.5) {
                phase = "knockoutRollAugment";
                rollAndApplyRandomAugmentForTeam(battle, [battle.player, battle.playerBench1, battle.playerBench2], false);
                battle.hasKnockoutAugmentThisRound = true;
              }
              const aliveNpcBench = ["npcBench1", "npcBench2"].find((k) => battle[k] && !battle[k].faint && battle[k].hp > 0);
              if (!aliveNpcBench) break;
              switchNpc(battle, aliveNpcBench, noopQueue.enqueue);
            }

            const pChoices = makePlayerChoices(battle);
            if (pChoices.length === 0) break;
            const playerAct = pickRandom(pChoices);

            if (battle.system?.megaTrigger && Math.random() < 0.3) battle.system.megaTrigger.player = true;
            if (battle.system?.teraTrigger && Math.random() < 0.2) battle.system.teraTrigger.player = true;
            if (battle.system?.dynamaxTrigger && Math.random() < 0.2) battle.system.dynamaxTrigger.player = true;

            phase = "npcChoice";
            totalTurns++;
            const npcAct = npcChoice(battle, playerAct);

            phase = "battleStart";
            battleStart(battle, playerAct, npcAct, noopQueue);

            if (battle.turn?.switchBySkill && battle.getAlivePokemonCount("player") > 1) {
              phase = "switchBySkill";
              const swBench = ["playerBench1", "playerBench2"].find((k) => battle[k] && !battle[k].faint && battle[k].hp > 0);
              if (swBench) {
                switchPlayer(battle, swBench, noopQueue.enqueue, { batonPass: Boolean(battle.turn.batonPass) });
                if (battle.turn.fastActUser === "player" && typeof npcAct === "number") {
                  skillUseNpc(battle, playerAct, npcAct, noopQueue.enqueue);
                }
                turnEnd(battle, noopQueue.enqueue);
              }
            }
          }
        } catch (err) {
          const lines = String(err?.stack || err?.message || err).split("\n").slice(0, 6).join("\n");
          const key = `${phase}::${err?.message}::${lines.split("\n")[1] || ""}`;
          if (!errorBuckets.has(key)) {
            errorBuckets.set(key, {
              count: 0,
              phase,
              message: err?.message || String(err),
              stack: lines,
              sample: {
                battleIdx: b,
                difficulty,
                player: battle.player?.name,
                playerAugs: (battle.player?.augments || []).map((a) => a.id),
                npc: battle.npc?.name,
                playerTeam: pTeam.map((x) => x.name),
                npcTeam: nTeam.map((x) => x.name),
              },
            });
          }
          errorBuckets.get(key).count += 1;
        }
      }
    } finally {
      console.log = origLog;
      console.warn = origWarn;
    }

    const summary = Array.from(errorBuckets.values());
    console.log(`[AI+AUGMENT FUZZ] battles=${totalBattles}, turns=${totalTurns}, augmentsApplied=${totalAugmentsApplied}, uniqueErrors=${summary.length}`);
    if (summary.length > 0) {
      console.log(JSON.stringify(summary, null, 2));
    }
    expect(summary).toEqual([]);
  }, 120000);
});
