import { getRandomTeam } from "../calc/randomTeam";
import { createBattle } from "../entity/Battle";
import { npcChoice } from "./npc";
import { battleStart, skillUseNpc } from "../service/battleStart";
import { switchPlayer, switchNpc } from "../service/switch";
import { turnEnd } from "../service/turnEnd";
import { isSkillUsable } from "../service/skillCheck/skillDisableCheck";
import { isShadowTagged } from "../calc/shadowTag";
import { findAugmentById } from "../entity/Augment/AugmentData";
import { abilObject, noRandomAbil } from "../entity/Ability";
import { getAllSkillSearch } from "../entity/Skill/skillList";

if (typeof global.structuredClone !== "function") {
  global.structuredClone = (val) => JSON.parse(JSON.stringify(val));
}

const noopQueue = {
  resetQueue: () => {},
  enqueue: () => {},
};

const DIFFICULTIES = ["이지", "노말", "하드", "헬"];
const ABIL_POOL = ["리베로", "변환자재", ...Object.keys(abilObject).filter((name) => !noRandomAbil.includes(name))];
const SKILL_POOL = getAllSkillSearch()
  .map((sk) => sk.name)
  .filter((name) => !["테라버스트", "앙코르", "발버둥"].includes(name));

const pickRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];

const pickRandomSkillsWithFutureSight = () => {
  const skills = { 1: "미래예지" };
  const others = ["방어", "유턴", "볼트체인지", "악의파동"];
  for (let slot = 2; slot <= 4; slot++) {
    if (Math.random() < 0.35) {
      skills[slot] = pickRandom(others);
    } else {
      skills[slot] = pickRandom(SKILL_POOL);
    }
  }
  return skills;
};

const buildFutureSightTeam = () => {
  return getRandomTeam(3).map((sampleName) => ({
    sampleName,
    abil: Math.random() < 0.2 ? pickRandom(["리베로", "변환자재"]) : pickRandom(ABIL_POOL),
    skills: pickRandomSkillsWithFutureSight(),
  }));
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

describe("Future Sight + HotteokFire Fuzz Stress Test", () => {
  test("run 3000 randomized battles using 미래예지 & hotteokFire without uncaught exceptions", () => {
    const origLog = console.log;
    const origWarn = console.warn;
    const origError = console.error;
    console.log = () => {};
    console.warn = () => {};
    console.error = () => {};

    const hotteokAug = findAugmentById("hotteokFire");
    const errorBuckets = new Map();
    const totalBattles = 3000;
    let totalTurns = 0;
    let futureSightSetCount = 0;

    try {
      for (let b = 0; b < totalBattles; b++) {
        const difficulty = DIFFICULTIES[b % DIFFICULTIES.length];
        const round = (b % 10) + 1;
        const pTeam = buildFutureSightTeam();
        const nTeam = buildFutureSightTeam();
        const battle = createBattle(pTeam, nTeam, { difficulty, round, mayhemMode: b % 2 === 0 });

        try {
          if (hotteokAug && b % 2 === 0) {
            const pMembers = [battle.player, battle.playerBench1, battle.playerBench2].filter(Boolean);
            const target = pickRandom(pMembers);
            target.applyAugment(hotteokAug, battle, { enqueue: noopQueue.enqueue, replaceSlot: 1, chosenSlot: 1 });
          }

          for (let t = 0; t < 20; t++) {
            if (battle.getAlivePokemonCount("player") === 0 || battle.getAlivePokemonCount("npc") === 0) break;

            if (battle.player.faint || battle.player.hp <= 0) {
              const aliveBench = ["playerBench1", "playerBench2"].find((k) => battle[k] && !battle[k].faint && battle[k].hp > 0);
              if (!aliveBench) break;
              switchPlayer(battle, aliveBench, noopQueue.enqueue);
            }
            if (battle.npc.faint || battle.npc.hp <= 0) {
              const aliveBench = ["npcBench1", "npcBench2"].find((k) => battle[k] && !battle[k].faint && battle[k].hp > 0);
              if (!aliveBench) break;
              switchNpc(battle, aliveBench, noopQueue.enqueue);
            }

            const pChoices = makePlayerChoices(battle);
            if (pChoices.length === 0) break;

            // 미래예지 사용 빈도를 높여 집중 테스트
            const pChoice = pChoices.includes(1) && Math.random() < 0.45 ? 1 : pickRandom(pChoices);
            const npcAct = npcChoice(battle);
            if (pChoice == null || npcAct == null) break;
            battleStart(battle, pChoice, npcAct, noopQueue);

            if (battle.turn?.switchBySkill) {
              const aliveBench = ["playerBench1", "playerBench2"].find((k) => battle[k] && !battle[k].faint && battle[k].hp > 0);
              if (aliveBench) {
                switchPlayer(battle, aliveBench, noopQueue.enqueue);
              }
              if (battle.turn.fastActUser === "player" && typeof npcAct === "number" && battle.npc && !battle.npc.faint) {
                skillUseNpc(battle, pChoice, npcAct, noopQueue.enqueue);
              }
              turnEnd(battle, noopQueue.enqueue);
            }

            if (battle.field?.player?.futureSight || battle.field?.npc?.futureSight) {
              futureSightSetCount += 1;
            }
            totalTurns += 1;
          }
        } catch (err) {
          const stackLine = (err?.stack || "").split("\n")[1]?.trim() || "";
          const key = `${err?.name || "Error"}: ${err?.message} | ${stackLine}`;
          if (!errorBuckets.has(key)) {
            errorBuckets.set(key, { count: 0, sample: err?.stack || String(err) });
          }
          errorBuckets.get(key).count += 1;
        }
      }
    } finally {
      console.log = origLog;
      console.warn = origWarn;
      console.error = origError;
    }

    if (errorBuckets.size > 0) {
      const summary = Array.from(errorBuckets.entries())
        .map(([k, v]) => `[x${v.count}] ${k}\n${v.sample}`)
        .join("\n---\n");
      throw new Error(`Future Sight Fuzz (${totalBattles} battles, ${totalTurns} turns, ${futureSightSetCount} FS ticks) found ${errorBuckets.size} unique error(s):\n${summary}`);
    }

    expect(errorBuckets.size).toBe(0);
    expect(futureSightSetCount).toBeGreaterThan(0);
  });
});
