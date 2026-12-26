// 배틀 증강, 필드 위 포켓몬에게만 등장
import { josa } from "josa";
import skillList from "../../Skill/skillList";
import { applyDynamax, isDynamaxAble } from "../../Skill/DymaxMove";
import { isTeraAble, applyTerastal } from "../../Skill/Terastal";
import { getUsdKrwRate } from "../../../util/exchangeRate";
import { findAugmentById } from "../util/augmentRegistry";
import { isPhysicalPokemon } from "../util/augmentUtils";
import { STAT_LABELS, getAugmentedStat } from "../../../calc/getStat";
import { switchNpcAuto } from "../../../service/switch";

const calcSpearThrowDamage = (pokemon, battle) => {
  const opponent = pokemon?.team === "npc" ? battle?.player : battle?.npc;
  const myAtk = Math.max(1, getAugmentedStat(pokemon, "atk", battle) || 1);
  const oppDef = Math.max(1, getAugmentedStat(opponent, "def", battle) || 1);
  return Math.max(1, Math.round((150 * myAtk) / oppDef));
};

export const BATTLE_AUGMENTS = [
  {
    id: "exhaustion",
    name: "탈진",
    desc: "현재 필드 위 상대 포켓몬의 공격, 특공, 스피드를 이번 라운드 동안 70% 감소시킵니다.",
    screenText: function (target) {
      return `[증강] ${target.names("은")} 상대를 탈진시켰다!`;
    },
    cost: "-",
    weight: 50,
    isEligible: (pokemon, battle) => {
      const opponent = pokemon?.team === "npc" ? battle?.player : battle?.npc;
      return Boolean(opponent && !opponent.faint && !opponent.exhaustion);
    },
    onApply: function (pokemon, battle) {
      const opponent = pokemon?.team === "npc" ? battle?.player : battle?.npc;
      if (opponent && !opponent.faint) opponent.exhaustion = true;
    },
  },
  {
    id: "spearThrow",
    name: "투창",
    desc: (pokemon, battle) => {
      if (!pokemon || !battle) return "적에게 창을 던져 물리 피해를 입힙니다.";
      const dmg = calcSpearThrowDamage(pokemon, battle);
      return `적에게 창을 던져 ${dmg}의 물리 피해를 입힙니다.`;
    },
    screenText: function (target) {
      return `[증강 투창] ${target?.names ? target.names("는") : "포켓몬은"} 상대에게 창을 던졌다!`;
    },
    cost: "-",
    weight: (pokemon, battle) => Math.max(1, Math.floor(calcSpearThrowDamage(pokemon, battle) / 2)),
    isEligible: (pokemon, battle) => {
      if (!isPhysicalPokemon(pokemon)) return false;
      const opponent = pokemon?.team === "npc" ? battle?.player : battle?.npc;
      if (!opponent || opponent.faint || opponent.hp <= 0) return false;
      const dmg = calcSpearThrowDamage(pokemon, battle);
      return opponent.hp > dmg;
    },
    onApply: function (pokemon, battle, options) {
      const opponent = pokemon?.team === "npc" ? battle?.player : battle?.npc;
      if (!opponent || opponent.faint || opponent.hp <= 0) return;
      const dmg = calcSpearThrowDamage(pokemon, battle);
      const enqueue = options?.enqueue;
      opponent.getDamage(battle, enqueue, dmg, `[증강 투창] ${opponent.names("는")} 투창에 의해 데미지를 입었다!`);
      if (opponent === battle?.npc && opponent.faint) {
        const hasNpcBench = [battle.npcBench1, battle.npcBench2].some((p) => p && !p.faint);
        if (hasNpcBench) {
          switchNpcAuto(battle, enqueue);
        }
      }
    },
  },
  {
    id: "battleFullRestore",
    name: "회복",
    desc: "해당 포켓몬의 HP를 전부 회복시킵니다.",
    screenText: function (target) {
      return `[증강] ${target?.name || "포켓몬"}의 HP가 모두 회복됐다!`;
    },
    cost: "-",
    isEligible: (pokemon) => {
      if (!pokemon || pokemon.faint || pokemon.hp <= 0) return false;
      const maxHp = pokemon.maxHp;
      const isLowHp = pokemon.hp <= maxHp * 0.5;
      return isLowHp;
    },
    weight: (pokemon) => {
      const maxHp = Number(pokemon?.maxHp || 0);
      const hp = Number(pokemon?.hp || 0);
      if (maxHp <= 0) return 1;
      const currentHpPercent = Math.max(0, Math.min(100, (hp / maxHp) * 100));
      return Math.max(1, 100 - currentHpPercent);
    },
    onApply: function (pokemon) {
      if (!pokemon || typeof pokemon.maxHp !== "number") return;
      pokemon.hp = pokemon.maxHp;
    },
  },
  {
    id: "barrier",
    name: "방어막",
    desc: "400의 데미지를 흡수해주는 방어막을 획득합니다.",
    cost: "-",
    weight: 100,
    isEligible: (pokemon) => !pokemon?.hasAugment?.("barrier"),
    onApply: function (pokemon) {
      if (!pokemon || typeof pokemon.addShield !== "function") return;
      pokemon.addShield({ id: "barrier", name: "방어막", amount: 400, color: "#a8a29e", stripeColor: "#78716c" });
    },
  },
  {
    id: "tailwind",
    name: "순풍",
    desc: "4턴 동안 순풍을 전개합니다. 아군 포켓몬의 스피드가 2배가 됩니다.",
    screenText: function (target) {
      return `[증강] ${target?.name || "포켓몬"}의 순풍!`;
    },
    afterText: "우리 편의 뒤에서 순풍이 불기 시작했다!",
    cost: "-",
    weight: 50,
    isEligible: (pokemon, battle) => {
      const teamSide = pokemon?.team || "player";
      if (battle?.field?.[teamSide]?.tailwind) return false;
      if (pokemon.hasSkill("순풍")) return false;
      return true;
    },
    onApply: function (pokemon, battle) {
      const team = pokemon?.team || "player";
      if (battle?.field?.[team]) {
        battle.field[team].tailwind = 4;
      }
    },
  },
  {
    id: "intimidate",
    name: "위협",
    desc: "상대를 위축시켜 공격을 떨어뜨립니다.",
    screenText: function (target) {
      return `[증강] ${target?.name || "포켓몬"}의 위협!`;
    },
    cost: "-",
    weight: 70,
    isEligible: (pokemon, battle) => {
      const teamSide = pokemon?.team || "player";
      const oppSide = teamSide === "player" ? "npc" : "player";
      const opponent = battle?.[oppSide];
      if (!opponent || opponent.faint) return false;
      if (!isPhysicalPokemon(opponent)) return false;
      const blockedAbils = ["클리어바디", "하얀연기", "괴력집게", "정신력", "둔감", "마이페이스", "배짱", "미러아머", "오기", "승기", "주눅"];
      const oppAbil = opponent.abil?.name;
      if (blockedAbils.includes(oppAbil)) return false;
      return true;
    },
    onApply: function (pokemon, battle, options) {
      const teamSide = pokemon?.team || "player";
      const oppSide = teamSide === "player" ? "npc" : "player";
      const opponent = battle?.[oppSide];
      if (!opponent || opponent.faint) return;
      const enqueue = options?.enqueue;
      opponent.rankUp(battle, enqueue, "atk", -1, "[증강 위협]", true);
    },
  },
  {
    id: "stealthRock",
    name: "스텔스록",
    desc: "상대의 주위에 무수한 바위를 띄워 교체되어 나온 상대 포켓몬에게 데미지를 입힙니다.",
    screenText: function (target) {
      return `[증강] ${target?.name || "포켓몬"}의 스텔스록!`;
    },
    afterText: (target) => {
      const team = target?.team || "player";
      return team === "npc" ? "아군의 주변에 뾰족한 바위가 떠다니기 시작했다!" : "상대의 주변에 뾰족한 바위가 떠다니기 시작했다!";
    },
    cost: "-",
    weight: 70,
    isEligible: (pokemon, battle) => {
      const teamSide = pokemon?.team || "player";
      const oppSide = teamSide === "player" ? "npc" : "player";
      if (battle?.field?.[oppSide]?.sRock) return false;
      if (pokemon.hasSkill("스텔스록")) return false;
      return true;
    },
    onApply: function (pokemon, battle) {
      const team = pokemon?.team || "player";
      const oppSide = team === "player" ? "npc" : "player";
      if (battle?.field?.[oppSide]) {
        battle.field[oppSide].sRock = true;
      }
    },
  },
  {
    id: "stickyWeb",
    name: "끈적끈적네트",
    desc: "상대의 주위에 끈적끈적한 네트를 쳐 교체되어 나온 상대 포켓몬의 스피드를 1랭크 떨어뜨립니다.",
    screenText: function (target) {
      return `[증강] ${target?.name || "포켓몬"}의 끈적끈적네트!`;
    },
    afterText: (target) => {
      const team = target?.team || "player";
      return team === "npc" ? "아군의 발밑에 끈적끈적한 네트가 펼쳐졌다!" : "상대의 발밑에 끈적끈적한 네트가 펼쳐졌다!";
    },
    cost: "-",
    weight: 70,
    isEligible: (pokemon, battle) => {
      const teamSide = pokemon?.team || "player";
      const oppSide = teamSide === "player" ? "npc" : "player";
      const b = battle || (typeof window !== "undefined" && window.__battle) || null;
      if (b?.field?.[oppSide]?.stickyWeb) return false;
      if (pokemon.hasSkill("끈적끈적네트")) return false;
      return true;
    },
    onApply: function (pokemon, battle) {
      const team = pokemon?.team || "player";
      const oppSide = team === "player" ? "npc" : "player";
      const b = battle || (typeof window !== "undefined" && window.__battle) || null;
      if (b?.field?.[oppSide]) {
        b.field[oppSide].stickyWeb = true;
      }
    },
  },
  {
    id: "nigerundayo",
    name: "니게룽다요",
    desc: "현재 포켓몬을 원하는 포켓몬과 교체합니다.",
    screenText: function (target, prevPokeName, options) {
      const fromName = prevPokeName || target?.name || "포켓몬";
      const toName = options?.switchedToName || this?.switchedToName || "다른 포켓몬";
      return josa(`[증강] ${fromName}#{이} 도망치고 ${toName}#{이} 대신 필드에 나왔다!`);
    },
    logModalText: function (target, prevPokeName, options) {
      const fromName = prevPokeName || target?.name || "포켓몬";
      const toName = options?.switchedToName || this?.switchedToName || "다른 포켓몬";
      return josa(`${fromName}#{이} 도망치고 ${toName}#{이} 대신 필드에 나왔다!`);
    },
    cost: "-",
    isEligible: (pokemon, battle) => {
      if (!battle || pokemon?.hasAugment?.("dieStanding") || battle?.duelActive || battle?.domainExpansionActive) return false;
      return Boolean((battle.playerBench1 && !battle.playerBench1.faint) || (battle.playerBench2 && !battle.playerBench2.faint));
    },
    onApply: function (pokemon, battle, options) {
      if (!battle || battle.player !== pokemon) return;
      const aliveBenches = ["playerBench1", "playerBench2"].filter((key) => battle[key] && !battle[key].faint);
      if (aliveBenches.length === 0) return;
      const targetBenchKey = options?.targetBenchKey && aliveBenches.includes(options.targetBenchKey) ? options.targetBenchKey : aliveBenches[Math.floor(Math.random() * aliveBenches.length)];
      const { switchPokemon } = require("../../../service/switch");
      switchPokemon(battle, "player", targetBenchKey, {}, null);
      const switchedName = battle.player?.name || "다른 포켓몬";
      this.switchedToName = switchedName;
      if (options && typeof options === "object") {
        options.switchedToName = switchedName;
      }
    },
  },
  {
    id: "soundBarrier",
    name: "소리 방벽",
    desc: "아군 전체에게 600의 일시적인 추가 HP를 부여합니다. 추가된 HP는 매 턴 200씩 감소합니다.",
    screenText: function (target) {
      const names = target?.names ? target.names("는") : "포켓몬은";
      return `[증강] ${names} 아군 전체에게 소리 방벽을 부여했다!`;
    },
    logModalText: function (target) {
      const names = target?.names ? target.names("는") : "포켓몬은";
      return `${names} 아군 전체에게 소리 방벽을 부여했다!`;
    },
    cost: "-",
    onApply: function (pokemon, battle) {
      const allies = pokemon?.team === "npc" ? [battle?.npc, battle?.npcBench1, battle?.npcBench2] : [battle?.player, battle?.playerBench1, battle?.playerBench2];
      const list = allies.filter(Boolean);
      const targets = list.length > 0 ? list : [pokemon].filter(Boolean);
      targets.forEach((ally) => {
        if (!ally || ally.faint) return;
        ally.addShield?.({
          id: "soundBarrier",
          name: "소리 방벽",
          amount: 600,
          maxAmount: 600,
          decayPerTurn: 200,
          damageScale: 1,
          accepts: "all",
          color: "#38bdf8",
          stripeColor: "#0ea5e9",
          source: pokemon,
        });
      });
    },
  },
  {
    id: "fourDollars",
    name: "4딸라!",
    desc: "4달러를 획득합니다.",
    selDesc: function () {
      const amount = getUsdKrwRate() * 4;
      return `소지금을 ${amount}원 획득합니다.`;
    },
    screenText: function (target, prevPokeName, options) {
      const amount = options && options.gainedMoney !== undefined ? options.gainedMoney : this.gainedMoney !== undefined ? this.gainedMoney : getUsdKrwRate() * 4;
      return `[증강 4딸라!] 소지금을 ${amount}원 획득했다!`;
    },
    logModalText: function (target, prevPokeName, options) {
      const amount = options && options.gainedMoney !== undefined ? options.gainedMoney : this.gainedMoney !== undefined ? this.gainedMoney : getUsdKrwRate() * 4;
      return `소지금을 ${amount}원 획득했다!`;
    },
    cost: "-",
    noCarryover: true,
    noFirst: true,
    onApply: function (pokemon, battle, options) {
      const amount = getUsdKrwRate() * 4;
      this.gainedMoney = amount;
      if (options && typeof options === "object") {
        options.gainedMoney = amount;
      }
      battle.addMoney(amount);
    },
  },
  {
    id: "showMeTheMoney",
    name: "show me the money",
    desc: "소지금을 10,000원 획득합니다.",
    screenText: () => "[증강 show me the money] 소지금을 10,000원 획득했다!",
    logModalText: () => "소지금을 10,000원 획득했다!",
    cost: "-",
    noCarryover: true,
    noFirst: true,
    onApply: function (pokemon, battle) {
      battle?.addMoney?.(10000);
    },
  },
  {
    id: "heroesNeverDie",
    name: "영웅은 죽지 않아요",
    desc: "기절한 모든 아군 포켓몬을 부활시킵니다.",
    screenText: function () {
      return "[증강] 영웅은 죽지 않아요!";
    },
    logModalText: function () {
      return "기절한 모든 아군 포켓몬을 부활시켰습니다.";
    },
    cost: "-",
    weight: (pokemon, battle) => 70 * (battle?.getFaintedCount?.("player") ?? 0),
    isEligible: (pokemon, battle) => (battle?.getFaintedCount?.("player") ?? 0) > 0,
    onApply: function (pokemon, battle, options) {
      [battle?.player, battle?.playerBench1, battle?.playerBench2].filter((ally) => ally && (ally.faint || ally.hp <= 0)).forEach((ally) => ally.handleResurrection(battle, 1, options?.enqueue, options));
    },
  },
  {
    id: "monsterReborn",
    name: "죽은 자의 소생",
    desc: "기절한 아군 포켓몬을 하나 선택하여 부활시킵니다.",
    screenText: function (target, prevPokeName, options) {
      const revived = options?.targetPokemon || target;
      return revived ? josa(`[증강 죽은 자의 소생] ${revived.names("를")} 부활시켰다!`) : "[증강 죽은 자의 소생] 기절한 아군 포켓몬을 부활시켰다!";
    },
    logModalText: function (target, prevPokeName, options) {
      const revived = options?.targetPokemon || target;
      return revived ? josa(`${revived.names("이")} 부활했습니다.`) : "기절한 아군 포켓몬을 부활시켰습니다.";
    },
    cost: "-",
    noCarryover: true,
    isEligible: (pokemon, battle) => (battle?.getFaintedCount?.("player") ?? 0) > 0,
    onApply: function (pokemon, battle, options) {
      const ally = options?.targetPokemon || [battle?.player, battle?.playerBench1, battle?.playerBench2].find((p) => p && (p.faint || p.hp <= 0));
      if (ally && (ally.faint || ally.hp <= 0)) {
        ally.handleResurrection(battle, 1, options?.enqueue, options);
      }
    },
  },
  {
    id: "youArePoweredUp",
    name: "넌 강해졌다 돌격해!",
    desc: "아군 포켓몬 하나를 지정하여 나노강화제를 부여합니다. 해당 포켓몬의 HP를 250 회복시키고 입히는 피해량을 50% 증가, 받는 피해량을 50% 감소시킵니다.",
    screenText: function (pokemon) {
      const targetName = typeof pokemon?.names === "function" ? pokemon.names("는") : `${pokemon?.name || "포켓몬"}은`;
      return `[증강 넌 강해졌다 돌격해!] ${targetName} 나노강화 효과를 받았다!`;
    },
    cost: "-",
    noCarryover: true,
    isEligible: (pokemon, battle) => {
      const isNano = (p) => Boolean(p?.hasAugment?.("nanoEnhancer"));
      const team = [battle?.player, battle?.playerBench1, battle?.playerBench2].filter(Boolean);
      if (team.length > 0) {
        return team.some((ally) => !ally.faint && ally.hp > 0 && !isNano(ally));
      }
      return Boolean(pokemon && !pokemon.faint && pokemon.hp > 0 && !isNano(pokemon));
    },
    onApply: function (pokemon, battle, options) {
      if (!pokemon || pokemon.faint || pokemon.hp <= 0) return;
      const nanoAug = findAugmentById("nanoEnhancer");
      if (nanoAug) {
        pokemon.applyAugment(nanoAug, battle, options);
      }
    },
  },
  {
    id: "bewareOneSoldier",
    name: "병사 한 명을 조심하라고?",
    desc: "아군 포켓몬 하나를 지정하여 이번 라운드 동안 모든 능력치를 1.5배로 만듭니다.",
    screenText: function (pokemon) {
      const targetName = `${pokemon?.name || "포켓몬"}의`;
      return `[증강 병사 한 명을 조심하라고?] ${targetName} 모든 능력치가 1.5배가 되었다!`;
    },
    logModalText: function (pokemon) {
      const targetName = `${pokemon?.name || "포켓몬"}의`;
      return `${targetName} 모든 능력치가 1.5배가 되었다!`;
    },
    cost: "-",
    noCarryover: true,
    isEligible: (pokemon, battle) => {
      const isBuffed = (p) => Boolean(p?.hasAugment?.("bewareOneSoldierBuff"));
      const team = [battle?.player, battle?.playerBench1, battle?.playerBench2].filter(Boolean);
      if (team.length > 0) {
        return team.some((ally) => !ally.faint && ally.hp > 0 && !isBuffed(ally));
      }
      return Boolean(pokemon && !pokemon.faint && pokemon.hp > 0 && !isBuffed(pokemon));
    },
    onApply: function (pokemon, battle, options) {
      if (!pokemon || pokemon.faint || pokemon.hp <= 0) return;
      const buffAug = {
        id: "bewareOneSoldierBuff",
        name: "병사 한 명을 조심하라고?",
        desc: "이번 라운드 동안 모든 능력치가 1.5배가 됩니다.",
        cost: "-",
        buf: true,
        noCarryover: true,
      };
      pokemon.applyAugment?.(buffAug, battle, options);
    },
  },
  {
    id: "furubeYurayura",
    name: "후루베 유라유라",
    desc: "현재 배틀중인 두 포켓몬이 기절합니다.",
    screenText: function (target) {
      return "후루베... 유라유라..!";
    },
    cost: "-",
    weight: 30,
    isEligible: (pokemon, battle) => {
      if (!battle.npc || battle.npc.faint || battle.npc.hp <= 0) return false;
      if (battle.hasAugmentOnTeam?.(pokemon, "butItRefused")) return false;
      return true;
    },
    onApply: function (pokemon, battle, options) {
      if (!battle) return;
      if (battle.npc) {
        battle.npc.hp = 0;
        if (!options?.deferFaint) {
          battle.npc.handleFaint?.(battle, options?.enqueue || (() => {}));
        }
      }
      if (battle.player) {
        battle.player.hp = 0;
        if (!options?.deferFaint) {
          battle.player.handleFaint?.(battle, options?.enqueue || (() => {}));
        }
      }
    },
  },
  {
    id: "fingerSnap",
    name: "핑거스냅",
    desc: "모든 적과 아군 포켓몬 중 절반이 기절합니다.",
    logModalText: function () {
      return "핑거스냅으로 모든 적과 아군 포켓몬 중 절반이 기절했다!";
    },
    cost: "-",
    weight: 30,
    isEligible: (pokemon, battle, team, options) => {
      if (!options?.isBattleStartAugment) return false;
      if (!battle) return false;
      const alivePlayers = [battle.player, battle.playerBench1, battle.playerBench2].filter((p) => p && !p.faint && p.hp > 0);
      const aliveNpcs = [battle.npc, battle.npcBench1, battle.npcBench2].filter((p) => p && !p.faint && p.hp > 0);
      if (alivePlayers.length < 1 || aliveNpcs.length < 1) return false;
      return alivePlayers.length + aliveNpcs.length >= 2;
    },
    onApply: function (pokemon, battle, options) {
      if (!battle) return;
      const alivePlayers = [battle.player, battle.playerBench1, battle.playerBench2].filter((p) => p && !p.faint && p.hp > 0);
      const aliveNpcs = [battle.npc, battle.npcBench1, battle.npcBench2].filter((p) => p && !p.faint && p.hp > 0);
      const totalAlive = alivePlayers.length + aliveNpcs.length;
      if (totalAlive < 2) return;

      const targetTotal = Math.floor(totalAlive / 2);
      const maxPlayerFaint = Math.max(0, alivePlayers.length - 1);
      const maxNpcFaint = Math.max(0, aliveNpcs.length - 1);

      const validPairs = [];
      for (let p = 0; p <= maxPlayerFaint; p += 1) {
        const n = targetTotal - p;
        if (n >= 0 && n <= maxNpcFaint) {
          validPairs.push([p, n]);
        }
      }

      let pCount = 0;
      let nCount = 0;
      if (validPairs.length > 0) {
        [pCount, nCount] = validPairs[Math.floor(Math.random() * validPairs.length)];
      } else {
        pCount = Math.min(alivePlayers.length, Math.floor(targetTotal / 2));
        nCount = Math.min(aliveNpcs.length, targetTotal - pCount);
      }

      const shuffle = (arr) => {
        const copy = [...arr];
        for (let i = copy.length - 1; i > 0; i -= 1) {
          const j = Math.floor(Math.random() * (i + 1));
          [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
      };

      const faintedPlayers = shuffle(alivePlayers).slice(0, pCount);
      const faintedNpcs = shuffle(aliveNpcs).slice(0, nCount);

      if (options && typeof options === "object") {
        options.resolvedFingerSnapFaints = { players: faintedPlayers, npcs: faintedNpcs };
      }

      [...faintedPlayers, ...faintedNpcs].forEach((t) => {
        t.hp = 0;
        if (!options?.deferFaint) {
          t.handleFaint?.(battle, options?.enqueue || (() => {}));
        }
      });
    },
  },
  {
    id: "dynamax",
    name: "다이맥스",
    desc: "3턴동안 다이맥스하여 HP가 2배가 되고 모든 기술이 강화됩니다.",
    screenText: function (target) {
      const names = target?.names ? target.names("는") : "포켓몬은";
      return `[증강] ${names} 다이맥스했다!`;
    },
    logModalText: function (target) {
      const names = target?.names ? target.names("는") : "포켓몬은";
      return `${names} 다이맥스했다!`;
    },
    cost: "-",
    isEligible: (pokemon, battle) => isDynamaxAble(pokemon, battle),
    onApply: function (pokemon, battle) {
      pokemon.isGimmik = true;
      applyDynamax(pokemon, 3, battle);
      if (battle) {
        if (!battle.roundGimmickAugments) {
          battle.roundGimmickAugments = { terastal: false, dynamax: false };
        }
        battle.roundGimmickAugments.dynamax = true;
      }
    },
  },
  {
    id: "terastal",
    name: "테라스탈",
    desc: "원하는 타입으로 테라스탈합니다.",
    screenText: function (target, prevPokeName, options) {
      const chosenType = options?.selectedType || this?.selectedType || target?.teraType || "노말";
      const names = target?.names ? target.names("는") : "포켓몬은";
      return josa(`[증강] ${names} ${chosenType}타입으로 테라스탈했다!`);
    },
    logModalText: function (target, prevPokeName, options) {
      const chosenType = options?.selectedType || this?.selectedType || target?.teraType || "노말";
      const prevSkillName = !options?.skipSkillReplace ? options?.replacedSkillName || this?.replacedSkillName : null;
      const names = target?.names ? target.names("는") : "포켓몬은";
      if (prevSkillName) {
        return josa(`${chosenType}타입으로 테라스탈 후 ${prevSkillName}#{을} 테라버스트와 교체했다!`);
      }
      return josa(`${chosenType}타입으로 테라스탈했다!`);
    },
    cost: "-",
    isEligible: (pokemon, battle) => isTeraAble(pokemon, battle),
    onApply: function (pokemon, battle, options) {
      const chosenType = options?.selectedType || pokemon?.teraType || pokemon?.type1 || "노말";
      this.selectedType = chosenType;
      if (options && typeof options === "object") {
        options.selectedType = chosenType;
      }
      applyTerastal(pokemon, chosenType, battle);
      if (battle) {
        if (!battle.roundGimmickAugments) {
          battle.roundGimmickAugments = { terastal: false, dynamax: false };
        }
        battle.roundGimmickAugments.terastal = true;
      }

      if (!options?.skipSkillReplace && options?.replaceSlot && pokemon?.skill) {
        const slot = Number(options.replaceSlot);
        const prevSkill = pokemon.getBaseSkill ? pokemon.getBaseSkill(slot) : pokemon.skill[slot];
        const prevSkillName = options?.replacedSkillName || prevSkill?.name || "기존 기술";
        const baseTeraBurst = skillList.search("테라버스트");
        if (baseTeraBurst) {
          this.replacedSlot = slot;
          this.replacedSkillName = prevSkillName;
          pokemon.replaceBaseSkill(slot, baseTeraBurst, { overrides: { type: chosenType }, resetPp: true });
        }
      }
    },
  },
  {
    id: "russianRoulette",
    name: "러시안룰렛",
    desc: "현재 필드에 나와있는 두 포켓몬 중 하나가 기절합니다.",
    screenText: function (target, prevPokeName, options) {
      const faintedName = options?.resolvedFaintTargetName || options?.faintedPokemonName;
      return faintedName ? josa(`[증강] 러시안룰렛의 총구는 ${faintedName}#{를} 향했다!`) : "[증강] 러시안룰렛의 총구가 멈췄다!";
    },
    logModalText: function (target, prevPokeName, options) {
      const faintedName = options?.resolvedFaintTargetName || options?.faintedPokemonName;
      return faintedName ? josa(`필드의 두 포켓몬 중 ${faintedName}#{이} 기절했습니다.`) : this.desc;
    },
    statusModalText: function (pokemon, battle, options) {
      const faintedName = options?.resolvedFaintTargetName || options?.faintedPokemonName;
      return faintedName ? josa(`필드의 두 포켓몬 중 ${faintedName}#{이} 기절했습니다.`) : this.desc;
    },
    cost: "-",
    isEligible: (pokemon, battle) => Boolean(battle?.npc && !battle.npc.faint && battle.npc.hp > 0),
    onApply: function (pokemon, battle, options) {
      if (!battle) return;
      const side = options?.faintTarget === "player" || options?.faintTarget === "npc" ? options.faintTarget : Math.random() < 0.5 ? "player" : "npc";
      const faintPoke = side === "npc" ? battle.npc : battle.player;
      if (faintPoke) {
        faintPoke.hp = 0;
        if (!options?.deferFaint) {
          faintPoke.handleFaint?.(battle, options?.enqueue || (() => {}));
        }
      }
      if (options && typeof options === "object") {
        options.resolvedFaintSide = side;
        options.resolvedFaintTarget = faintPoke;
        options.resolvedFaintTargetName = faintPoke?.name || "";
      }
    },
  },
  {
    id: "heartOfBeast",
    name: "야수의 심장",
    desc: "룰렛을 돌려 소지금이 10배가 되거나 전부 잃습니다.",
    selDesc: function (pokemon, battle) {
      const money = battle?.getMoney?.() ?? Number(battle?.money || 0);
      return `룰렛을 돌려 소지금이 10배가 되거나 전부 잃습니다.\n(현재 소지금: ${money.toLocaleString()}원)`;
    },
    cost: "-",
    rejectedPenaltyBase: 0.1,
    weight: (pokemon, battle) => Math.max(0, Number(battle?.money || 0) / 10),
    isEligible: (pokemon, battle) => Number(battle?.money || 0) > 0,
    screenText: function (target, prevPokeName, options) {
      const targetName = typeof target?.names === "function" ? target.names("는") : `${target?.name || "포켓몬"}은`;
      const result = options?.resolvedHeartOfBeastResult || options?.heartOfBeastResult;
      const beforeMoney = Number(options?.resolvedBeforeMoney ?? 0);
      const afterMoney = Number(options?.resolvedAfterMoney ?? 0);
      if (result === "win") {
        return `[증강] 인생 역전! 소지금이 10배가 되었다!`;
      }
      if (result === "lose") {
        return `[증강] ${targetName} 배팅에 실패해 소지금을 전부 잃었다...`;
      }
      return `[증강] ${targetName} 야수의 심장을 선택했다!`;
    },
    logModalText: function (target, prevPokeName, options) {
      const result = options?.resolvedHeartOfBeastResult || options?.heartOfBeastResult;
      const beforeMoney = Number(options?.resolvedBeforeMoney ?? 0);
      const afterMoney = Number(options?.resolvedAfterMoney ?? 0);
      if (result === "win") {
        return `룰렛에 성공해 소지금이 10배가 되었습니다.`;
      }
      if (result === "lose") {
        return `룰렛에 실패해 소지금을 전부 잃었습니다.`;
      }
      return this.desc;
    },
    statusModalText: function (pokemon, battle, options) {
      const result = options?.resolvedHeartOfBeastResult || options?.heartOfBeastResult;
      if (result === "win") return "룰렛에 성공해 소지금이 10배가 되었습니다.";
      if (result === "lose") return "룰렛에 실패해 소지금을 전부 잃었습니다.";
      return this.desc;
    },
    onApply: function (pokemon, battle, options) {
      if (!battle) return;
      const result = options?.heartOfBeastResult === "win" || options?.heartOfBeastResult === "lose" ? options.heartOfBeastResult : Math.random() < 0.5 ? "win" : "lose";
      const beforeMoney = Math.max(0, Math.floor(Number(battle.money || 0)));
      const afterMoney = result === "win" ? beforeMoney * 10 : 0;
      battle.money = afterMoney;
      if (options && typeof options === "object") {
        options.resolvedHeartOfBeastResult = result;
        options.resolvedBeforeMoney = beforeMoney;
        options.resolvedAfterMoney = afterMoney;
      }
    },
  },
  {
    id: "oddEven",
    name: "홀짝",
    desc: "랜덤한 수치의 긍정적인 랭크업을 얻습니다.",
    logModalText: function (target, prevPokeName, options) {
      const statKey = options?.resolvedStat || options?.statKey;
      const delta = options?.resolvedDelta ?? options?.delta;
      const statLabel = STAT_LABELS[statKey];
      if (statLabel && typeof delta === "number" && !Number.isNaN(delta)) {
        const signed = delta > 0 ? `+${delta}` : `${delta}`;
        return `랜덤한 수치의 긍정적인 랭크업을 얻습니다. (${statLabel} ${signed})`;
      }
      return this.desc;
    },
    statusModalText: function (pokemon, battle, options) {
      const statKey = options?.resolvedStat || options?.statKey;
      const delta = options?.resolvedDelta ?? options?.delta;
      const statLabel = STAT_LABELS[statKey];
      if (statLabel && typeof delta === "number" && !Number.isNaN(delta)) {
        const signed = delta > 0 ? `+${delta}` : `${delta}`;
        return `랜덤한 수치의 긍정적인 랭크업을 얻습니다. (${statLabel} ${signed})`;
      }
      return this.desc;
    },
    cost: "-",
    onApply: function (pokemon, battle, options) {
      if (!pokemon) return;
      const statPool = ["atk", "catk", "cdef", "def", "speed"];
      const deltaPool = [1, 2, 3, 4, 5, 6];
      const chosenStat = statPool.includes(options?.statKey) ? options.statKey : statPool[Math.floor(Math.random() * statPool.length)];
      let chosenDelta = Number(options?.delta);
      if (!deltaPool.includes(chosenDelta)) {
        chosenDelta = deltaPool[Math.floor(Math.random() * deltaPool.length)];
      }
      pokemon.rankUp?.(battle, options?.enqueue || (() => {}), chosenStat, chosenDelta, null, false);
      if (options && typeof options === "object") {
        options.resolvedStat = chosenStat;
        options.resolvedDelta = chosenDelta;
      }
    },
  },
  {
    id: "duel",
    name: "일기토",
    desc: "필드 위 두 포켓몬은 한쪽이 쓰러질 때까지 교체할 수 없습니다.\n둘 중 승리한 쪽의 모든 포켓몬의 능력치가 이번 라운드 동안 2배 증가합니다.",
    screenText: () => "[증강 일기토] 필드 위 두 포켓몬의 일기토가 시작되었다!",
    logModalText: () => "필드 위 두 포켓몬이 일기토에 돌입했다!",
    cost: "-",
    noCarryover: true,
    isEligible: (pokemon, battle) => !battle?.duelActive && !battle?.domainExpansionActive,
    onApply: function (pokemon, battle) {
      if (battle) {
        battle.duelActive = true;
      }
    },
  },
  {
    id: "fieldDomainExpansion",
    name: "영역전개",
    desc: "필드 위 두 포켓몬은 한쪽이 쓰러질 때까지 교체할 수 없습니다.\n이번 라운드 동안 필드 위 두 포켓몬의 모든 능력치가 5배가 되고 모든 기술이 필중이 됩니다.",
    screenText: () => "[증강 영역전개] 필드 위 두 포켓몬의 영역이 전개되었다!",
    logModalText: () => "필드 위 두 포켓몬이 영역을 전개했다!",
    cost: "-",
    noCarryover: true,
    isEligible: (pokemon, battle) => !battle?.domainExpansionRoundActive && !battle?.domainExpansionActive && !battle?.duelActive,
    onApply: function (pokemon, battle) {
      if (battle) {
        battle.domainExpansionActive = true;
        battle.domainExpansionRoundActive = true;
      }
    },
  },
];
