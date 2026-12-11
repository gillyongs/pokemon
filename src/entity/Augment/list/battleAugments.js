// 배틀 증강, 필드 위 포켓몬에게만 등장
import { josa } from "josa";
import skillList from "../../Skill/skillList";
import { applyDynamax, isDynamaxAble } from "../../Skill/DymaxMove";
import { isTeraAble, applyTerastal } from "../../Skill/Terastal";
import { getUsdKrwRate } from "../../../util/exchangeRate";
import { isGimmickAugmentBlocked } from "../augmentGimmick";
import { isBattlePlayerActive, getFaintedPlayerCount, hasSkill, isPhysicalPokemon } from "../augmentHelpers";

export const BATTLE_AUGMENTS = [
  {
    id: "tailwind",
    name: "순풍",
    desc: "4턴 동안 자신 편의 포켓몬의 스피드를 2배로 올리는 순풍을 전개한다.",
    screenText: function (target) {
      return `[증강] ${target?.name || "포켓몬"}의 순풍!`;
    },
    afterText: "우리 편의 뒤에서 순풍이 불기 시작했다!",
    cost: "-",
    weight: 50,
    isEligible: (pokemon, battle) => {
      if (!isBattlePlayerActive(pokemon, battle)) return false;
      const teamSide = pokemon?.team || "player";
      if (battle?.field?.[teamSide]?.tailwind) return false;
      if (hasSkill(pokemon, "순풍")) return false;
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
      if (!isBattlePlayerActive(pokemon, battle)) return false;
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
      if (!isBattlePlayerActive(pokemon, battle)) return false;
      const teamSide = pokemon?.team || "player";
      const oppSide = teamSide === "player" ? "npc" : "player";
      if (battle?.field?.[oppSide]?.sRock) return false;
      if (hasSkill(pokemon, "스텔스록")) return false;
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
      if (!isBattlePlayerActive(pokemon, battle)) return false;
      const teamSide = pokemon?.team || "player";
      const oppSide = teamSide === "player" ? "npc" : "player";
      const b = battle || (typeof window !== "undefined" && window.__battle) || null;
      if (b?.field?.[oppSide]?.stickyWeb) return false;
      if (hasSkill(pokemon, "끈적끈적네트")) return false;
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
      if (!battle) return false;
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
    name: "비트에 몸을 맡겨라!",
    desc: "아군 전체에게 600의 일시적인 추가 HP를 부여합니다.\n추가된 HP는 매 턴 200씩 감소합니다.",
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
          name: "비트에 몸을 맡겨라!",
          amount: 600,
          maxAmount: 600,
          decayPerTurn: 200,
          damageScale: 1,
          accepts: "all",
          color: "#38bdf8",
          stripeColor: "#0ea5e9",
        });
      });
    },
  },
  {
    id: "oneDollar",
    name: "1달러",
    desc: "1달러를 얻습니다.",
    selDesc: function () {
      const amount = getUsdKrwRate();
      return `소지금을 ${amount}원 얻습니다.`;
    },
    screenText: function (target, prevPokeName, options) {
      const amount = options && options.gainedMoney !== undefined ? options.gainedMoney : this.gainedMoney !== undefined ? this.gainedMoney : getUsdKrwRate();
      return `[증강 1달러] 소지금을 ${amount}원 얻었다!`;
    },
    logModalText: function (target, prevPokeName, options) {
      const amount = options && options.gainedMoney !== undefined ? options.gainedMoney : this.gainedMoney !== undefined ? this.gainedMoney : getUsdKrwRate();
      return `소지금을 ${amount}원 얻었다!`;
    },
    cost: "-",
    noCarryover: true,
    isEligible: (pokemon, battle) => isBattlePlayerActive(pokemon, battle),
    onApply: function (pokemon, battle, options) {
      const amount = getUsdKrwRate();
      this.gainedMoney = amount;
      if (options && typeof options === "object") {
        options.gainedMoney = amount;
      }
      battle.addMoney(amount);
    },
  },
  {
    id: "fourDollars",
    name: "4딸라!",
    desc: "4달러를 얻습니다.",
    selDesc: function () {
      const amount = getUsdKrwRate() * 4;
      return `소지금을 ${amount}원 얻습니다.`;
    },
    screenText: function (target, prevPokeName, options) {
      const amount = options && options.gainedMoney !== undefined ? options.gainedMoney : this.gainedMoney !== undefined ? this.gainedMoney : getUsdKrwRate() * 4;
      return `[증강 4딸라!] 소지금을 ${amount}원 얻었다!`;
    },
    logModalText: function (target, prevPokeName, options) {
      const amount = options && options.gainedMoney !== undefined ? options.gainedMoney : this.gainedMoney !== undefined ? this.gainedMoney : getUsdKrwRate() * 4;
      return `소지금을 ${amount}원 얻었다!`;
    },
    cost: "-",
    noCarryover: true,
    isEligible: (pokemon, battle) => isBattlePlayerActive(pokemon, battle),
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
    weight: (pokemon, battle) => 70 * getFaintedPlayerCount(battle),
    isEligible: (pokemon, battle) => isBattlePlayerActive(pokemon, battle) && getFaintedPlayerCount(battle) > 0,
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
    isEligible: (pokemon, battle) => isBattlePlayerActive(pokemon, battle) && getFaintedPlayerCount(battle) > 0,
    onApply: function (pokemon, battle, options) {
      const ally = options?.targetPokemon || [battle?.player, battle?.playerBench1, battle?.playerBench2].find((p) => p && (p.faint || p.hp <= 0));
      if (ally && (ally.faint || ally.hp <= 0)) {
        ally.handleResurrection(battle, 1, options?.enqueue, options);
      }
    },
  },
  {
    id: "nanoEnhancer",
    name: "나노강화제",
    desc: "해당 포켓몬의 체력을 250 회복하고\n8턴 동안 입히는 피해량이 50% 증가,\n받는 피해량이 50% 감소합니다.",
    screenText: function (pokemon) {
      return `[증강 나노강화제] ${pokemon?.names?.("는")} 나노강화 효과를 받았다!`;
    },
    cost: "-",
    buf: true,
    noCarryover: true,
    isEligible: (pokemon, battle) => isBattlePlayerActive(pokemon, battle) && !(pokemon.tempStatus?.nanoEnhancerTurns > 0) && !pokemon.hasAugment?.("youArePoweredUp"),
    onApply: function (pokemon, battle) {
      if (!pokemon || !battle || pokemon.faint || pokemon.hp <= 0) return;
      pokemon.hp = Math.min(pokemon.maxHp, pokemon.hp + 250);
      pokemon.tempStatus.nanoEnhancerTurns = 8;
    },
  },
  {
    id: "youArePoweredUp",
    name: "넌 강해졌다 돌격해!",
    desc: "아군 포켓몬에게 나노강화제를 부여합니다.\n해당 포켓몬의 체력을 250 회복하고\n입히는 피해량이 50% 증가,\n받는 피해량이 50% 감소합니다.",
    screenText: function (pokemon) {
      const targetName = typeof pokemon?.names === "function" ? pokemon.names("는") : `${pokemon?.name || "포켓몬"}은`;
      return `[증강 넌 강해졌다 돌격해!] ${targetName} 나노강화 효과를 받았다!`;
    },
    statusModalText: function () {
      return "이번 라운드 동안 입히는 피해량이 50% 증가하고 받는 피해량이 50% 감소합니다.";
    },
    cost: "-",
    buf: true,
    noCarryover: true,
    isEligible: (pokemon, battle) => {
      if (!isBattlePlayerActive(pokemon, battle)) return false;
      const isNano = (p) => Boolean(p?.tempStatus?.nanoEnhancerTurns > 0 || p?.hasAugment?.("youArePoweredUp"));
      if (isNano(pokemon)) return false;
      const team = [battle?.player, battle?.playerBench1, battle?.playerBench2].filter(Boolean);
      if (team.length > 0) {
        return team.some((ally) => !ally.faint && ally.hp > 0 && !isNano(ally));
      }
      return Boolean(pokemon && !pokemon.faint && pokemon.hp > 0);
    },
    onApply: function (pokemon) {
      if (!pokemon || pokemon.faint || pokemon.hp <= 0) return;
      pokemon.hp = Math.min(pokemon.maxHp, pokemon.hp + 250);
    },
  },
  {
    id: "rush",
    name: "돌진",
    desc: "몬스터의 공격력을 라운드 종료시까지 70 올린다.",
    cost: "-",
    buf: true,
    noCarryover: true,
    isEligible: (pokemon) => isPhysicalPokemon(pokemon) && !pokemon?.hasAugment?.("rush"),
  },
  {
    id: "growUp",
    name: "커져라!",
    desc: "이번 라운드 동안 해당 포켓몬의 체력이 1.5배 증가합니다.",
    cost: "-",
    buf: true,
    noCarryover: true,
    isEligible: (pokemon) => !pokemon?.hasAugment?.("growUp") && pokemon?.hp >= pokemon?.maxHp,
    onApply: (pokemon) => {
      if (pokemon && typeof pokemon.hp === "number") {
        pokemon.hp = Math.min(pokemon.maxHp, Math.round(pokemon.hp * 1.5));
      }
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
      if (!isBattlePlayerActive(pokemon, battle)) return false;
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
    id: "dynamax",
    name: "다이맥스",
    desc: "3턴동안 다이맥스하여 체력이 2배가 되고 모든 기술이 강화됩니다.",
    screenText: function (target) {
      const names = target?.names ? target.names("는") : "포켓몬은";
      return `[증강] ${names} 다이맥스했다!`;
    },
    logModalText: function (target) {
      const names = target?.names ? target.names("는") : "포켓몬은";
      return `${names} 다이맥스했다!`;
    },
    cost: "-",
    isEligible: (pokemon, battle, team) => {
      if (!isBattlePlayerActive(pokemon, battle)) return false;
      if (!isDynamaxAble(pokemon, battle)) return false;
      if (isGimmickAugmentBlocked(pokemon, "dynamax", battle, team)) return false;
      return true;
    },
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
      return josa(`[증강] ${names} ${chosenType} 타입으로 테라스탈했다!`);
    },
    logModalText: function (target, prevPokeName, options) {
      const chosenType = options?.selectedType || this?.selectedType || target?.teraType || "노말";
      const prevSkillName = !options?.skipSkillReplace ? options?.replacedSkillName || this?.replacedSkillName : null;
      const names = target?.names ? target.names("는") : "포켓몬은";
      if (prevSkillName) {
        return josa(`${chosenType} 타입으로 테라스탈 후 ${prevSkillName}#{을} 테라버스트와 교체했다!`);
      }
      return josa(`${chosenType} 타입으로 테라스탈했다!`);
    },
    cost: "-",
    isEligible: (pokemon, battle, team) => {
      if (!isBattlePlayerActive(pokemon, battle)) return false;
      if (!isTeraAble(pokemon, battle)) return false;
      if (isGimmickAugmentBlocked(pokemon, "terastal", battle, team)) return false;
      return true;
    },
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
        const prevSkill = pokemon.skill[slot];
        const prevSkillName = options?.replacedSkillName || prevSkill?.name || "기존 기술";
        const baseTeraBurst = skillList.search("테라버스트");
        if (baseTeraBurst) {
          this.replacedSlot = slot;
          this.replacedSkillName = prevSkillName;
          const teraBurst = {
            ...baseTeraBurst,
            type: chosenType,
            skillNumber: slot,
          };
          pokemon.skill[slot] = teraBurst;
          if (pokemon.pp) {
            pokemon.pp[slot] = teraBurst.pp;
          }
        }
      }
    },
  },
];
