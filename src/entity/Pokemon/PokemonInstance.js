import { josa } from "josa";
import sampleList from "./pokemonSampleList";
import { cloneWithMethods } from "../../util/cloneWithMethods";

import { PokemonRecover } from "./Methods/PokemonRecover";
import { PokemonAbil } from "./Methods/PokemonAbil.js";
import { PokemonGetDamage } from "./Methods/PokemonGetDamage.js";
import { PokemonRank } from "./Methods/PokemonRank.js";
import { PokemonMega } from "./Methods/PokemonMega.js";
import { PokemonAugment } from "./Methods/PokemonAugment.js";
import { PokemonSkillAccess } from "./Methods/PokemonSkillAccess.js";
import { PokemonInstanceAccess } from "./Methods/PokemonInstanceAccess.js";
import { isMegaStoneItem, isZCrystalItem, isTeraOrbItem, isDynamaxBandItem } from "../Item.js";

export const NPC_ROUND_STEP_BY_DIFFICULTY = {
  이지: 0.1,
  노말: 0.2,
  하드: 0.3,
  테스트: 0,
};

export const getNpcRoundStatMultiplier = (difficulty = "이지", round = 1) => {
  const step = NPC_ROUND_STEP_BY_DIFFICULTY[difficulty] ?? 0.1;
  const roundIndex = Math.max(0, Number(round || 1) - 1);
  return 1.0 + roundIndex * step;
};

// 실제 배틀에 사용되는 포켓몬 객체
// samplePokmon 객체를 받아 현재 체력, 상태이상여부, 기절 여부 등 배틀 중에 바뀌는 가변적인 프로퍼티를 추가한다.
// 최대 체력, 도감번호 등 불변 값은 origin에서만 가지고있고 getter로 접근한다.
class PokemonInstance {
  constructor(sample, team, options = { difficulty: "이지", round: 1 }) {
    this.team = team; // "player" or "npc", 인스턴스 만들때 인자로 받는다

    this.o = cloneWithMethods(sample);

    // 테스트 모드 아군 HP 배율 보정 =============================================
    if (team === "player") {
      const playerHpMultiplier = Number(options?.playerHpMultiplier ?? 1);
      if (Number.isFinite(playerHpMultiplier) && playerHpMultiplier > 1) {
        this.o.hp = Math.max(1, Math.floor(this.o.hp * playerHpMultiplier));
      }
    }

    // 난이도 및 라운드에 따른 NPC 스탯 보정 =============================================
    if (team === "npc") {
      const multiplier = getNpcRoundStatMultiplier(options?.difficulty, options?.round);
      if (multiplier !== 1.0) {
        this.o.hp = Math.floor(this.o.hp * multiplier);
        const scaleStatObj = (statObj) => {
          if (!statObj) return;
          statObj.atk = Math.floor(statObj.atk * multiplier);
          statObj.def = Math.floor(statObj.def * multiplier);
          statObj.catk = Math.floor(statObj.catk * multiplier);
          statObj.cdef = Math.floor(statObj.cdef * multiplier);
          statObj.speed = Math.floor(statObj.speed * multiplier);
        };
        scaleStatObj(this.o.stat);
        scaleStatObj(this.o.megaData?.stat);

        //킬가르도 스탯
        scaleStatObj(this.o.stanceData?.shieldStat);
        scaleStatObj(this.o.stanceData?.bladeStat);
      }
    }

    // origin에서 전달받은 값 중 가변 값 ========================================================
    this.name = this.o.name;
    if (team === "npc") {
      this.name = "상대 " + this.name;
    }
    this.instanceId = Math.random().toString(36).substring(2, 9);

    this.hp = this.o.hp; // 현재 체력
    this.type1 = this.o.type1;
    this.type2 = this.o.type2;
    this.item = this.o.item;
    this.abil = {
      ...this.o.abil,
      used: false,
      usedOnce: false,
    };

    this.pp = {
      1: this.o.skill[1].pp,
      2: this.o.skill[2].pp,
      3: this.o.skill[3].pp,
      4: this.o.skill[4].pp,
      5: 9999,
    };

    const isRayquaza = Boolean(this.o.dexNo === "0384");
    const hasDragonAscent = isRayquaza && this.hasSkill("화룡점정");
    this._isGimmik = Boolean(isMegaStoneItem(this.item) || isZCrystalItem(this.item) || isTeraOrbItem(this.item) || isDynamaxBandItem(this.item) || hasDragonAscent);

    // instance에서 새로 추가되는 가변값 ===============================================================

    this.ailment = {
      // 상태이상
      burn: null,
      freeze: null,
      freezeBug: null, //영구동결 (1세대 눈보라 증강)
      poison: null, //독
      mpoison: null, //맹독
      mabi: null,
      sleep: null,
    };

    this.turn = {
      // 매 턴 초기화
      // turnEnd.js에서 초기화된다
      choice: null, // 이번턴 행동 선택 ('1','2','3','4','playerBench1', ...)
      fullDeath: null, // 풀죽음
      jumpKickFail: null, // 무릎차기 실패 여부 -> 1.빗나감 2.방어 3.상성(고스트)
      roost: null, //날개쉬기
      critical: null, // 공격의 급소 여부. damageCalculate 호출 직전에 skillUser에서 계산하여 적용. 연속기에선 매 공격 직전마다 계산
      recentDamageGive: null, // 최근 준 데미지 -> 반동, 흡수 계산에 사용
      recentDamageGet: null, // 최근 받은 데미지 -> 카운터에 사용
      protect: null, //방어
      maxGuard: null, //다이윌
      useSkill: null, //이번턴 사용한 (사용할) 스킬
      substitute: null, // 이번 턴에 대타출동 상태였는지 여부. 대타출동을 깨뜨린 공격의 부가효과도 막기 위함
      lastHitSubstitute: null, // 직전 타격이 대타에 맞았는지 여부 (연속기 타격별 판정용)
      knockedOutNpcThisTurn: null, // 이번 턴 공격기로 상대 포켓몬을 쓰러뜨렸는지 여부
      damagedThisTurn: null, // 이번 턴 실제 HP가 깎였는지 여부 (워모그, 화강암 방패)
      skillLaunched: null, // 이번 턴 기술이 실제로 시전 단계(afterSkillCheck 발동부)에 진입했는지 여부
      butItRefused: null, // [증강] 하지만 버텨냈다: 이번 턴 기절 방지 활성화 여부
      hpBeforeAttack: null, // 공격 기술을 맞기 전 HP (내용물분출)
    };
    this.useItem = {
      // 가방 아이템 사용 상태 (turnEnd.js에서만 초기화)
      gem: null, // 이번 턴 사용한 주얼 타입 ("불꽃", "노말" 등)
    };
    this.tempStatus = {
      //교체시 초기화
      //switch.js(switchPokemon)에서 초기화된다
      rank: {
        // 랭크업
        atk: 0,
        def: 0,
        catk: 0,
        cdef: 0,
        speed: 0,
        critical: 0,
      },
      confuse: null,
      onlySkill: null, // 스카프 등 고정된 스킬
      recentSkillUse: null, // 최근 사용 스킬 -> 연속사용불가스킬 (블러드문) 체크에 사용.
      recentSkillGet: null,
      sameSkillName: null, // [메트로놈] 연속 사용 기술명
      sameSkillCount: null, // [메트로놈] 같은 기술 연속 사용 횟수 (스택)
      hapum: null, //하품
      noSound: null, // 지옥찌르기 -> 소리 기술 사용 금지
      healBlock: null, // 사이코노이즈 -> 회복 봉인 (남은 턴)
      protectUse: null, //방어 연속 사용 횟수 -> 방어 성공률 계산에 사용
      taunt: null, //도발
      protosynthesis: null, //고대활성
      protosynthesisBySun: null, //고대활성 쾌청 여부 -> 쾌청으로 발동된 고대활성은 날씨 바뀌면 꺼진다
      quarkDrive: null, //쿼크차지
      quarkDriveByField: null, //쿼크차지 일렉트릭필드 여부 -> 일렉트릭필드로 발동된 쿼크차지는 필드 바뀌면 꺼진다
      seed: null, //씨뿌리기
      substitute: null, // 대타출동
      substituteHp: null, // 대타출동 인형 남은 체력
      flashFire: null, // 타오르는불꽃
      switchLock: null, // 교체불가 (교체불가로 만든 기술명이 들어간다)
      switchLockTurnRemain: null, // 교체불가 남은 턴
      disable: null, // 저주받은바디/사술묶기로 봉인된 기술명
      disableTurnRemain: null, // 기술 봉인 남은 턴
      glaiveRush: null, // 대검돌격 디메리트
      destinyBond: false, // 길동무 상태
      hitCount: 0, // 피격 횟수 (분노의주먹 위력계산) * 교체하면 초기화되게 너프됐음
      firstTurn: true, // 배틀 등장 첫 턴 여부 (속이기, 만나자마자 성공 판정)
      turnsOnField: 0, // 필드에 나온 턴 수 (슬로스타트)
      unburden: false, // 곡예: 도구 소모/상실 시 true, 교체 시 초기화
      armorBreak: null, // [증강 방어구 부수기] 피격 시 누적 스택 (기본값 null, 첫 피격 시 1, 최대 3)
      concussion: null, // [증강 뇌진탕 펀치 강화] 뇌진탕 남은 턴 (기본값 null, 3턴)
      restAndStrikeReady: null, // [증강 쉬었다 때리기] 다음 턴 공격 데미지 1.5배
      trishulaFrost: 0, // [증강 빙룡창 트리슈라] 서리 중첩
      attackDownRate: null, // [증강 공격력 다운] 공격·특공 감소 비율 (0.75)
      defenseDownRate: null, // [증강 베리어 브레이커] 방어 감소 비율 (0.75)
      spDefDownRate: null, // [증강 실드 브레이커] 특수방어 감소 비율 (0.75)
      speedDownRate: null, // [증강 움직임을 느리게 한다] 스피드 감소 비율 (0.75)
      seismicShardLost: null, // [기술 지진의파편] 빼앗긴 스피드량 (둔화)
      seismicShardLostTurns: null, // [기술 지진의파편] 둔화 남은 턴
      seismicShardGained: null, // [기술 지진의파편] 빼앗은 스피드량 (가속)
      seismicShardGainedTurns: null, // [기술 지진의파편] 가속 남은 턴
      soak: null, // 물붓기 상태
      magnetRise: null, // 전자부유 남은 턴
      dynamax: null, // 다이맥스 남은 턴
      dynamaxOriginSkills: null, // 다이맥스 전 원본 기술 백업
      chemicalDosageBonusHp: 0, // 화학물질투여 최대 HP 증가량
      chemicalDosageTurns: null, // 화학물질투여 턴 종료 회복 남은 턴
    };
    const isStackVisualAbil = this.o.abil?.name === "기어메이킹" || this.o.abil?.name === "천은강림";
    this.img_id = isStackVisualAbil ? null : this.o.img_id || null; // 포켓몬 스프라이트만 바꾸고 싶을때 사용 (1세대 뮤츠 등, 스택형 특성은 원본 이미지로 시작)
    /**
     * 일시적 추가 HP(보호막) 레이어 배열 (PokemonGetDamage.js / PokemonInstanceAccess.js.totalShield)
     * 각 요소 구조:
     * - id: string (고유 식별자, 기본값은 중복 시 갱신 / stack: true면 중첩 추가)
     * - name: string (보호막 이름)
     * - amount: number (현재 남은 보호막 수치)
     * - maxAmount: number (최대 보호막 수치)
     * - decayPerTurn: number (턴 종료 시 감소량, 0이면 감소 없음)
     * - damageScale: number (보호막이 받는 데미지 배율, 기본 1 / 0.5면 데미지를 절반만 소모)
     * - accepts: "all" | "atk" | "catk" | "direct" | ((context) => boolean) (흡수할 피해 조건)
     * - color: string (HP바 세그먼트 및 배지 기본 색상 hex)
     * - stripeColor: string | null (스트라이프 색상 hex, 미지정 시 color 기반 자동 어둡게 처리)
     */
    this.shields = []; // 확장형 일시적 추가 HP(보호막) 레이어
    this.damagedBy = []; // 공격으로 데미지를 입힌 상대 포켓몬 목록 (어시스트 판정용)
    this.faint = null; //기절 여부
    this.isFirst = false; // 라운드 시작 시 선봉(맨 처음 나오는) 포켓몬 여부
    this.isMega = false; //메가진화 여부
    this.isTera = false; // 테라스탈 활성화 여부
    this.teraType = this.o.teraType || this.o.type1 || "노말"; // 테라타입
    this.auto = null; //자동 행동 여부 (역린)
    this.autoSN = null;
    this.charge = null; //충전중 여부 (파워풀허브 없이 충전 기술을 썼을때)
    this.recharge = null; //반동휴식 여부 (파괴광선 등)
    this.exhaustion = false; // 탈진: 상대 증강으로 공격·특공·스피드 70% 감소
    this.augments = [];
    this.justEasyCount = 0;
    this.rudePureLoveWinCount = 0;
    this.agument = {
      dragonKillCount: 0, // 용용죽겠지
      mejaiStack: 0, // 메자이
      practiceCritStack: 0, // 윤탈
      giantBonusHp: 0, // 거인의 흡수
      toothFairyStack: 0, // 이빨요정
      driveLensStack: 0, // 드라이브렌즈
      accelListStack: 0, // 액샐리스트
      aeosCookieStack: 0, // 에오스비스킷
      attackWeightStack: 0, // 맹공덤벨
      spAtkSpecsStack: 0, // 진격안경
      tenacityBeltStack: 0, // 악착벨트
      rapidFireScarfStack: 0, // 연속스카프
      sunThirteenthStack: 0, // 해의 호흡 제13형
      nimbleSkillName: null, // 민첩한 몸놀림으로 강화된 기술명
      nimbleSlot: null, // 민첩한 몸놀림으로 강화된 슬롯 번호
      rapidFireScarfSkillName: null, // 연속스카프로 강화된 기술명
      rapidFireScarfSlot: null, // 연속스카프로 강화된 슬롯 번호
      choiceAndFocusSkillName: null, // 선택과 집중으로 강화된 기술명
      choiceAndFocusSlot: null, // 선택과 집중으로 강화된 슬롯 번호
      chainsOfHeavenSkillName: null, // 신을 속박하는 하늘의 쇠사슬로 선택한 기술명
      chainsOfHeavenSlot: null, // 신을 속박하는 하늘의 쇠사슬로 선택한 슬롯 번호
      zeroSumBuffSkillName: null, // 제로섬게임으로 2배 강화된 기술명
      zeroSumBuffSlot: null, // 제로섬게임으로 5배 강화된 슬롯 번호
      zeroSumBuffSlots: null, // 제로섬게임으로 우선도 +1 강화된 슬롯 번호 목록
      zeroSumNerfSkillName: null, // 제로섬게임으로 절반 약화된 기술명
      zeroSumNerfSlot: null, // 제로섬게임으로 0.1배 약화된 슬롯 번호
      zeroSumNerfSlots: null, // 제로섬게임으로 우선도 -1 약화된 슬롯 번호 목록
      godsProvidenceNailSlots: null, // 신의 안배? 뭐, 그런 거야. 못이 박힌 슬롯 번호 목록
      punishmentStack: 0, // 회개 해야지? 발동 횟수 (라운드 내 누적)
      particleBarrierBonus: 0, // 입자 방벽 흡수 누적 공격/특공 증가량 (라운드 내 누적)
      jeabongchimMultiplier: null, // 제아봉침 능력치 배율
      jeabongchimRecoilPct: null, // 제아봉침 공격 시 반동 비율(%)
      focusOneTarget: null, // [증강] 한놈만: 맨 처음 공격한 상대 이름 (origin name)
      obsessiveTarget: null, // [증강] 집착광공: 처음 마주친 상대 이름 (baseName)
      pickedAbility: null, // 특성 야바위 뽑은 특성 (증강 유지시 필요)
      butItRefusedUsed: false, // [증강] 하지만 버텨냈다: 배틀 중 1회 발동 여부
      nothingHappenedUsed: false, // [증강] 아무일도 없었다...!: 배틀 중 1회 발동 여부
      mandoocornEndureCount: 0, // [증강] 슬프게 하지 않게 하려고 버텼다!: 발동 횟수 (매 발동마다 확률 절반 감소)
      timeRewindUsed: false, // [시너지] 시간역행: 배틀 중 1회 발동 여부
      timeRewindHp: null, // [시너지] 시간역행: 3턴 전 체력
      timeRewindTurns: 0, // [시너지] 시간역행: 경과 턴 수
      timeRewindHpHistory: [], // [시너지] 시간역행: 최근 3턴 체력 기록
      ampItUpTurns: null, // [증강] 볼륨을 높여라!: 남은 턴 수
      swiftStrikeTurns: null, // [증강] 질풍참: 남은 턴 수 ("ready" 또는 1~3)
      airmanEndureChance: 100, // [증강] 에어맨이 쓰러지지 않아: 현재 버티기 확률 (100% 시작, 발동 시 절반 감소)
      smashDownStage: 0, // [증강] 내려찍기 강화 단계
      sword: {
        level: 0, // 검 강화 레벨
        failed: false, // 검 강화 실패 여부
        bonusAtk: 0, // 검 강화 공격/특공 보너스
        name: null, // 검 강화 명칭
      },
      // 아케인셰이드 투핸드소드, 스타포스, 위대한 엄니의 소울, 큐브 관련 프로퍼티
      arcaneSword: {
        successCount: 0, // 주문서 강화 성공 횟수
        starCount: 0, // 스타포스 강화 단계 (0 ~ 25성)
        scrollAtk: 0, // 주문서 공격 보너스
        scrollCatk: 0, // 주문서 특수공격 보너스
        scrollSpeed: 0, // 주문서 스피드 보너스
        name: null, // 전체 무기 명칭
        hasSoul: false, // 위대한 엄니의 소울 장착 여부
        hasRolledCube: false, // 큐브 사용 여부
        cubeLines: null, // 큐브 잠재능력 3줄 객체 배열 [{ type, value, text, color }, ...]
        cubeStats: {
          defIgnore: 0, // 몬스터 방어율 무시 (%)
          atkRate: 0, // 공격 (%)
          catkRate: 0, // 특수공격 (%)
          speedRate: 0, // 스피드 (%)
          defRate: 0, // 방어 (%)
          cdefRate: 0, // 특수방어 (%)
          atkFlat: 0, // 공격 (+)
          catkFlat: 0, // 특수공격 (+)
          defFlat: 0, // 방어 (+)
          cdefFlat: 0, // 특수방어 (+)
          speedFlat: 0, // 스피드 (+)
          damageRate: 0, // 데미지 (%)
          critRate: 0, // 급소 확률 증가 (%)
          poisonRate: 0, // 공격 시 맹독 부여 (%)
          freezeRate: 0, // 공격 시 빙결 부여 (%)
        },
      },
      // 영혼의주사위 스탯
      soulDiceStats: {
        atk: 0,
        def: 0,
        catk: 0,
        cdef: 0,
        speed: 0,
      },
      // 모루능력치 스탯
      anvilStats: {
        atk: 0,
        def: 0,
        catk: 0,
        cdef: 0,
        speed: 0,
      },
    };
    this.log = {
      getStat: {
        atk: null,
        def: null,
        catk: null,
        cdef: null,
        speed: null,
      },
      getAugmentedStat: null, // 증강으로 인한 능력치 변화
      hpCalculate: null, // 증강으로 인한 최대 HP 변화
      damage1: null,
      damage2: null,
      speedCalc: null,
      speedVS: null,
    };
  }

  names(postposition) {
    if (!postposition) return this.name || "";
    try {
      return josa(`${this.name}#{${postposition}}`);
    } catch {
      return `${this.name || ""}${postposition}`;
    }
  }

  // 원본 이름 기반 조사 헬퍼 (로그 출력 시 "상대 " 접두사 방지 등)
  baseNames(postposition) {
    if (!postposition) return this.o?.name || "";
    try {
      return josa(`${this.o.name}#{${postposition}}`);
    } catch {
      return `${this.o?.name || ""}${postposition}`;
    }
  }

  // 도구 소모/상실 전용 메서드 (곡예 특성 발동 포함)
  consumeItem() {
    if (!this.item) return null;
    const lostItem = this.item;
    this.item = null;
    if (this.abil?.name === "곡예" && this.tempStatus) {
      this.tempStatus.unburden = true;
    }
    return lostItem;
  }

  // --- 원본 복원 전용 메서드 ---
  // 메가진화할떄 o.abil이랑 o.type까지 덮어씌우므로 신경 안 써도 됨
  resetType() {
    if (this.isTera && this.teraType) {
      this.type1 = this.teraType;
      this.type2 = null;
      return;
    }
    this.type1 = this.o.type1;
    this.type2 = this.o.type2;
  }

  resetAbil() {
    this.abil = {
      ...this.o.abil,
      used: false,
      usedOnce: Boolean(this.o.abil?.usedOnce),
    };
  }

  // 상태이상 초기화
  // 기절, 부활, 초승달춤, 치유소원, 회복약 (증강)
  resetAilment() {
    // 초승달춤에서도 사용
    Object.keys(this.ailment).forEach((key) => {
      if (key === "burn" && this.hasAugment?.("iWillBecomeFirePunch")) {
        this.ailment.burn = this.ailment.burn || 1;
        return;
      }
      this.ailment[key] = null;
    });
  }

  // 턴 종료시 turn 초기화
  resetTurn() {
    const t = this.turn;
    Object.keys(t).forEach((key) => {
      t[key] = null;
    });
  }

  // 턴 종료시 가방 사용 아이템 상태 초기화
  resetUseItem() {
    if (!this.useItem) {
      this.useItem = { gem: null };
      return;
    }
    Object.keys(this.useItem).forEach((key) => {
      this.useItem[key] = null;
    });
  }

  // 교체시 tempStatus 초기화
  resetTempStatus() {
    const ts = this.tempStatus;
    Object.keys(ts).forEach((key) => {
      if (key === "firstTurn") {
        ts[key] = true;
      } else if (key === "confuse" && this.hasAugment?.("soConfused") && !this.faint) {
        ts[key] = ts[key] || 999;
      } else if (key !== "rank") {
        ts[key] = null;
      } else {
        Object.keys(ts.rank).forEach((rk) => {
          ts.rank[rk] = 0;
        });
      }
    });
  }

  // 떠있음 여부 체크
  // 그래스필드 회복(terrian.js), 필드 데미지 보정 (damageCalculate.js)
  // 미스트필드 상태이상 방지 (ailment.js)
  // 일렉트릭필드 잠듦 가능여부(ailment.js), 일렉트릭필드 하품 가능 여부(skillEffect.js),
  // 압정, 독압정, 끈적끈적네트(field.js), 교체시 장판 체크 (npc/easy.js),
  // 땅타입 상성 계산(typeEffectCalculate.js)에서 사용
  isFlying(battle, isSkill) {
    // isSkill: 상대방의 기술에 의한것인지 여부. 특성 틀깨기로 인한 부유 차단을 위해 사용
    // 땅타입 상성계산, 장판기, 하품 및 상태이상 가능 여부 체크할때 true
    const pokemon = this;
    const enemy = pokemon.team === "player" ? battle.npc : battle.player;

    // 부유 특성
    if (pokemon.abil?.name === "부유") {
      if (isSkill && enemy?.abil?.feature?.tgg === true) {
        // 상대 특성이 틀깨기이면 압정, 독압정, 끈적끈적네트에 맞는다. (압정을 깐 포켓몬이 아니라, 압정을 밟았을때 상대 포켓몬이 틀깨기여야한다.)
        // 일렉트릭필드일때 상대(틀깨기)가 하품/최면술을 쓴다 = 부유 판정 못받음 = 필드 효과 받음 = 잠들지 않음
      } else {
        // 필드 데미지 보정, 그래스필드 회복은 틀깨기 적용 안됨 = 부유 판정 받음 = 필드 효과 못받음
        return true;
      }
    }

    // 틀깨기 적용: 압정, 독압정, 끈적끈적네트
    // 틀깨기 미적용: 그래스필드 회복,

    // 풍선
    if (pokemon.item === "풍선") {
      return true;
    }

    // 전자부유
    if (pokemon.tempStatus?.magnetRise > 0) {
      return true;
    }

    // 비행 타입
    if (pokemon.type1 === "비행" || pokemon.type2 === "비행") {
      if (pokemon.turn.roost) {
        return false; // 날개쉬기 사용 중이면 지상으로 간주 ==========================================================
      }
      return true;
    }

    // 그 외에는 지상
    return false;
  }

  leftOver(battle, enqueue) {
    if (this.faint) return;
    const maxHp = this.maxHp;

    if (this.item === "먹다남은음식") {
      if (this.hp < maxHp) {
        this.recover(battle, Math.floor(maxHp / 16), enqueue, `[아이템 먹다남은음식] ${this.names("는")} 먹다남은음식으로 인해 조금 회복했다!`);
      }
    } else if (this.item === "검은진흙") {
      const isPoison = this.type1 === "독" || this.type2 === "독";
      if (isPoison) {
        if (this.hp < maxHp) {
          this.recover(battle, Math.floor(maxHp / 16), enqueue, `[아이템 검은진흙] ${this.names("는")} 검은진흙으로 인해 조금 회복했다!`);
        }
      } else {
        const text = `[아이템 검은진흙] ${this.names("는")} 검은진흙으로 인해 데미지를 입었다!`;
        this.getDamage(battle, enqueue, Math.floor(maxHp / 8), text);
      }
    }

    // 증강: 회복 (매 턴 최대 HP의 1/5만큼 회복)
    if (this.hasAugment("recovery")) {
      if (this.hp < maxHp) {
        this.recover(battle, Math.floor(maxHp / 5), enqueue, `[증강 회복] ${this.names("는")} 체력을 회복했다!`);
      }
    }
  }
}

Object.assign(PokemonInstance.prototype, PokemonRecover, PokemonAbil, PokemonGetDamage, PokemonRank, PokemonMega, PokemonAugment, PokemonSkillAccess);
Object.defineProperties(PokemonInstance.prototype, Object.getOwnPropertyDescriptors(PokemonInstanceAccess));

// entry: sampleName 문자열 또는 커스텀 슬롯 엔트리 객체
export function generatePokemonInstance(entry, team = "player", options = { difficulty: "노말", round: 1 }) {
  return new PokemonInstance(sampleList.buildSample(entry), team, options);
}

export default PokemonInstance;
