import { generatePokemonInstance } from "./Pokemon/PokemonInstance";
import { Field } from "./Field/Field";
import { BattleAccess } from "./BattleAccess";

class Battle {
  constructor(player, npc, playerBench1, playerBench2, npcBench1, npcBench2) {
    this.player = player;
    this.npc = npc;
    this.playerBench1 = playerBench1;
    this.npcBench1 = npcBench1;
    this.playerBench2 = playerBench2;
    this.npcBench2 = npcBench2;

    this.turn = {
      fastActUser: null, // 먼저 '행동'한 쪽. 교체도 포함한다.
      // battleStart.js 에서 값을 넣고
      // SkillRequirements.js 에서 기습과 방어 성공여부 체크,
      // SkillEffect.js 에서 도발 턴 계산 (교체로 나온 상대에겐 해당 턴 포함 3턴이 적용된다)
      // Bottom-Switch.js 에서 유턴 교체 후 남은 행동 파악 (선 교체면 npc가 공격을 하고 그 외엔 turnEnd만 호출)
      // damageCalculate.js 에서 아가미물기 데미지 보정 계산
      atk: null, //battle[battle.turn.atk] = player or npc
      def: null,
      atkSN: null,
      defSN: null,
      turnEnd: null,
      // 플레이어가 쓰러졌을때 남은 이벤트(turnend) 마친 다음에 교체 화면이 나오게 하기위해 쓰는 변수
      //if (player.faint && turnEnd) { setBottom("mustSwitch");}
      textFreeze: null, // 텍스트가 넘어가지 않게 막음. "누구로 교체할까?"나 "무엇을 할까?" 텍스트 고정
      switchBySkill: null, // 기술 효과로 인한 플레이어 교체 대기 여부
      batonPass: null, // 플레이어 배턴터치 사용 여부
      playerSwitched: null, // 이번 턴 플레이어 교체 여부 (속이기 판정용)
      npcSwitched: null, // 이번 턴 NPC 교체 여부 (속이기 판정용)
      destinyBondUser: null, // 길동무 발동
      //battleStart.js에서 해당 값이 true면 진행을 끊고 교체화면을 띄운다.
      //선 유턴이면 skillUseNpc를 실행하고 그 외엔 turnEnd를 실행한다
    };
    //turnEnd 같은 변수때문에 턴이 시작될때 = battleStart.js에서 초기화된다
    this.field = new Field();

    this.common = {
      player: {
        teamKr: "우리", // 리플렉터 및 빛의장막, 긴장감(상대편은 긴장해서 열매를 먹을 수 없다!)
        teamKrReverse: "상대",
      },
      npc: {
        teamKr: "상대",
        teamKrReverse: "우리",
      },
    };

    this.turnCount = 1; // "N번째 턴" 로그용
    this.system = {
      megaUsed: { player: false, npc: false }, // 해당 배틀 메가진화 사용 여부
      megaTrigger: { player: false, npc: false }, // 해당 턴 메가진화 선택 여부
      zUsed: { player: false, npc: false }, // 해당 배틀 Z기술 사용 여부
      zTrigger: { player: false, npc: false }, // 해당 턴 Z기술 선택 여부
      teraUsed: { player: false, npc: false }, // 해당 배틀 테라스탈 사용 여부
      teraTrigger: { player: false, npc: false }, // 해당 턴 테라스탈 선택 여부
      dynamaxUsed: { player: false, npc: false }, // 해당 배틀 다이맥스 사용 여부
      dynamaxTrigger: { player: false, npc: false }, // 해당 턴 다이맥스 선택 여부
    };
    this.roundGimmickAugments = { terastal: false, dynamax: false }; // 해당 라운드 테라스탈/다이맥스 증강 획득 여부
    this.hasKnockoutAugmentThisRound = false; // 해당 라운드 적 처치 증강 획득 여부 (최대 1회)
    this.duelActive = false; // [증강 일기토] 현재 일기토 진행 여부
    this.domainExpansionActive = false; // [증강 영역전개] 교체 불가 진행 여부 (기절 시 해제)
    this.domainExpansionRoundActive = false; // [증강 영역전개] 라운드 종료 시까지 유지되는 필중/능력치 5배 효과 여부
    this.duelWinCount = { player: 0, npc: 0 }; // [증강 일기토] 진영별 일기토 승리 횟수
    this.bag = {}; // 가방 아이템 ({ [itemId]: count })
    this.money = 0; // 보유 돈
    this.npcAiHistory = {
      lastChoice: null,
      lastSkillName: null,
      lastActiveIndex: null,
      lastSwitchedOutIndex: null,
      consecutiveSwitches: 0,
      consecutiveRankUps: 0,
      lastTurnCount: 0,
    };

    this._events = {};
    this.initEventListeners();
  }

  // 턴 초기화 (battle.turn 및 필드/벤치 포켓몬 6마리의 turn 전부 초기화)
  resetBattleTurn() {
    const t = this.turn;
    Object.keys(t).forEach((key) => {
      t[key] = null;
    });
    [this.player, this.playerBench1, this.playerBench2, this.npc, this.npcBench1, this.npcBench2].forEach((p) => {
      p?.resetTurn?.();
    });
  }

  // 해당 진영("player" | "npc")의 필드 포켓몬이 팀에서 유일하게 생존한 마지막 포켓몬인지 여부
  isLastPokemon(side) {
    if (side !== "npc" && side !== "player") return false;
    const active = side === "npc" ? this.npc : this.player;
    if (!active || active.faint || active.hp <= 0) return false;
    const benches = side === "npc" ? [this.npcBench1, this.npcBench2].filter(Boolean) : [this.playerBench1, this.playerBench2].filter(Boolean);
    return benches.length > 0 && benches.every((p) => p.faint || p.hp <= 0);
  }

  // 해당 진영("player" | "npc")에서 생존(미기절 & hp > 0) 중인 포켓몬 수
  getAlivePokemonCount(side) {
    if (side !== "npc" && side !== "player") return 0;
    return this.getTeam(side).filter((p) => p && !p.faint && p.hp > 0).length;
  }

  // 아군과 상대 모두 생존 포켓몬이 1마리씩만 남은 상태(1대1 결투) 여부
  isOneOnOne() {
    return this.getAlivePokemonCount("player") === 1 && this.getAlivePokemonCount("npc") === 1;
  }

  // 진영("player" | "npc") 또는 포켓몬 인스턴스로 해당 팀 멤버 배열 반환
  getTeam(sideOrPokemon) {
    if (sideOrPokemon === "npc" || sideOrPokemon?.team === "npc") {
      return [this.npc, this.npcBench1, this.npcBench2].filter(Boolean);
    }
    if (sideOrPokemon === "player" || sideOrPokemon?.team === "player") {
      return [this.player, this.playerBench1, this.playerBench2].filter(Boolean);
    }
    const playerTeam = [this.player, this.playerBench1, this.playerBench2].filter(Boolean);
    if (playerTeam.includes(sideOrPokemon)) return playerTeam;
    const npcTeam = [this.npc, this.npcBench1, this.npcBench2].filter(Boolean);
    if (npcTeam.includes(sideOrPokemon)) return npcTeam;
    return [];
  }

  // 해당 진영("player" | "npc") 또는 포켓몬이 속한 팀에 특정 증강 보유 여부
  hasAugmentOnTeam(sideOrPokemon, nameOrId) {
    if (typeof sideOrPokemon === "object" && sideOrPokemon?.hasAugment?.(nameOrId)) {
      return true;
    }
    return this.getTeam(sideOrPokemon).some((p) => p.hasAugment?.(nameOrId));
  }

  // 해당 진영("player" | "npc")의 기절한 포켓몬 수 반환
  getFaintedCount(side = "player") {
    return this.getTeam(side).filter((p) => p.faint || p.hp <= 0).length;
  }

  // 해당 진영("player" | "npc")의 남은 생존 포켓몬 수가 상대보다 적은지 여부
  hasFewerPokemonThanOpponent(side) {
    if (side !== "npc" && side !== "player") return false;
    const mySide = this.getTeam(side);
    const oppSide = this.getTeam(side === "npc" ? "player" : "npc");
    const myCount = mySide.filter((p) => !p.faint && p.hp > 0).length;
    const oppCount = oppSide.filter((p) => !p.faint && p.hp > 0).length;
    return myCount < oppCount;
  }
}

Object.defineProperties(Battle.prototype, Object.getOwnPropertyDescriptors(BattleAccess));

export function createBattle(playerArray, npcArray, options = { difficulty: "이지", round: 1 }) {
  const player = generatePokemonInstance(playerArray[0], "player", options);
  player.originalIndex = 0;
  player.isFirst = true;
  const npc = generatePokemonInstance(npcArray[0], "npc", options);
  npc.originalIndex = 0;
  npc.isFirst = true;

  const playerBench1 = generatePokemonInstance(playerArray[1], "player", options);
  playerBench1.originalIndex = 1;
  const npcBench1 = generatePokemonInstance(npcArray[1], "npc", options);
  npcBench1.originalIndex = 1;

  const playerBench2 = generatePokemonInstance(playerArray[2], "player", options);
  playerBench2.originalIndex = 2;
  const npcBench2 = generatePokemonInstance(npcArray[2], "npc", options);
  npcBench2.originalIndex = 2;

  const b = new Battle(player, npc, playerBench1, playerBench2, npcBench1, npcBench2);
  b.difficulty = options?.difficulty || "이지";
  b.isMayhem = Boolean(options?.mayhemMode);
  b.teamOption = options?.teamOption || null;
  b.playerHpMultiplier = Number(options?.playerHpMultiplier ?? 1);
  return b;
}
