import sampleList from "../entity/Pokemon/pokemonSampleList";
import { createBattle } from "../entity/Battle";
import { npcChoice } from "./npc";
import { battleStart, skillUseNpc } from "../service/battleStart";
import { switchPlayer, switchNpc } from "../service/switch";
import { turnEnd } from "../service/turnEnd";
import { isSkillUsable } from "../service/skillCheck/skillDisableCheck";
import { isShadowTagged } from "../calc/shadowTag";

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

describe("NPC AI & Battle Fuzz Stress Test", () => {
  test("run 1500 randomized battles and collect all uncaught exceptions", () => {
    const origLog = console.log;
    const origWarn = console.warn;
    console.log = () => {};
    console.warn = () => {};

    const pool = sampleList.items;
    const errorBuckets = new Map();
    const totalBattles = 1500;
    let totalTurns = 0;

    try {
      for (let b = 0; b < totalBattles; b++) {
        const difficulty = DIFFICULTIES[b % DIFFICULTIES.length];
        const round = (b % 10) + 1;
        const pTeam = pickTeam(pool);
        const nTeam = pickTeam(pool);
        const battle = createBattle(pTeam, nTeam, { difficulty, round, mayhemMode: b % 3 === 0 });

        if (b % 5 === 0 && battle.player?.augments) {
          battle.player.augments.push({ id: "friendShield", name: "프렌드실드" });
        }

        for (let t = 0; t < 30; t++) {
          if (battle.getAlivePokemonCount("player") === 0 || battle.getAlivePokemonCount("npc") === 0) break;

          if (battle.player.faint || battle.player.hp <= 0) {
            const aliveBench = ["playerBench1", "playerBench2"].find((k) => battle[k] && !battle[k].faint && battle[k].hp > 0);
            if (!aliveBench) break;
            switchPlayer(battle, aliveBench, noopQueue.enqueue);
          }
          if (battle.npc.faint || battle.npc.hp <= 0) {
            const aliveNpcBench = ["npcBench1", "npcBench2"].find((k) => battle[k] && !battle[k].faint && battle[k].hp > 0);
            if (!aliveNpcBench) break;
            switchNpc(battle, aliveNpcBench, noopQueue.enqueue);
          }

          const pChoices = makePlayerChoices(battle);
          if (pChoices.length === 0) break;
          const playerAct = pickRandom(pChoices);

          if (battle.system?.megaTrigger && Math.random() < 0.3) {
            battle.system.megaTrigger.player = true;
          }

          let phase = "npcChoice";
          let npcAct = null;
          try {
            totalTurns++;
            npcAct = npcChoice(battle, playerAct);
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
                  turn: t,
                  difficulty,
                  player: battle.player?.name,
                  npc: battle.npc?.name,
                  playerAct,
                  npcAct,
                  playerTeam: pTeam.map((x) => x.name),
                  npcTeam: nTeam.map((x) => x.name),
                },
              });
            }
            errorBuckets.get(key).count += 1;
            break;
          }
        }
      }
    } finally {
      console.log = origLog;
      console.warn = origWarn;
    }

    const summary = Array.from(errorBuckets.values());
    console.log(`[AI FUZZ] battles=${totalBattles}, turns=${totalTurns}, uniqueErrors=${summary.length}`);
    if (summary.length > 0) {
      console.log(JSON.stringify(summary, null, 2));
    }
    expect(summary).toEqual([]);
  }, 120000);
});
