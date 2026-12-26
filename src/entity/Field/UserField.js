import { getAccuracy } from "../../calc/accuracyCalculate";
import { criticalCalculate } from "../../calc/criticalCalculate";
import { typeCheckOnBattle } from "../../calc/typeEffectCalculate";
import { random } from "../../util/randomCheck";
import { attackDamage } from "../../service/damage/damage";

// 고속스핀 등으로 인해 없어지지 않는 필드 요소 목록
export const NO_CLEAN_FIELD_KEYS = new Set(["team", "toxicZone", "frostZone", "healingWish", "lunarDance", "wish", "futureSight", "reflect", "lightScreen", "auroraVeil", "unbreakableShield", "tailwind", "dragonStrikeTurns", "equalizer"]);

export class userField {
  constructor(team) {
    this.team = team; // player or npc
    this.sRock = null; // 스텔스록
    this.spikes = null; // 압정뿌리기
    this.poisonSpikes = null; // 독압정 (1 = 독, 2 = 맹독)
    this.stickyWeb = null; // 끈적끈적네트
    this.eventHorizon = null; // 사건의 지평선
    this.toxicZone = null; // 맹독지대 (null 또는 누적 단계 숫자)
    this.frostZone = null; // 서리지대 (true / null)
    this.healingWish = null; // 치유소원 -> 필드에 적용 후 교체해 나올 때 = field.js에서 처리
    this.lunarDance = null; // 초승달춤
    this.wish = null; // 희망사항 -> 다음턴 종료시 필드에 있는 포켓몬 = turnEnd.js에서 처리
    this.futureSight = null; // 미래예지 -> 2턴 뒤 턴 종료 시 상대 필드 포켓몬 공격 = turnEnd.js에서 처리
    this.reflect = null; // 리플렉터
    this.lightScreen = null; // 빛의장막
    this.auroraVeil = null; // 오로라베일
    this.unbreakableShield = null; // 불굴의방패
    this.tailwind = null; // 순풍 (남은 턴 수)
    this.dragonStrikeTurns = null; // 용의일격 (남은 턴 수)
    this.equalizer = null; // 이퀄라이저 미사일 (남은 턴 수)
  }

  // 고속스핀 등으로 제거 가능한 장판만 초기화 (NO_CLEAN_FIELD_KEYS 제외)
  clearHazards() {
    let removed = false;
    Object.keys(this).forEach((key) => {
      if (NO_CLEAN_FIELD_KEYS.has(key)) return;
      if (this[key] !== null && this[key] !== undefined) {
        this[key] = null;
        removed = true;
      }
    });
    return removed;
  }

  handleWish(battle, enqueue, obj) {
    this.wish = obj;
    // 희망사항의 회복량은 시전자 체력의 절반
    // {name: '맘복치', amount: 120, turnRemain: 1}
  }

  handleWishTurnEnd(battle, enqueue) {
    const wish = this.wish;
    if (wish === null) return;

    const target = battle[this.team];
    if (wish.turnRemain === 0) {
      this.wish = null;
      if (target.hp < target.maxHp && !target.faint) {
        // 풀피면 아예 발동 안하고 사라짐
        target.recover(battle, Math.floor(wish.amount), enqueue, `${wish.name}의 희망사항이 이루어졌다!`, { skipRescueHood: Boolean(wish.skipRescueHood) });
      }
    } else if (wish.turnRemain === 1) {
      wish.turnRemain = 0;
    }
  }

  handleFutureSightTurnEnd(battle, enqueue) {
    const fs = this.futureSight;
    if (!fs) return;
    if (fs.turnRemain > 0) {
      fs.turnRemain -= 1;
      return;
    }

    this.futureSight = null;
    const target = battle[this.team];
    if (!target || target.faint || target.hp <= 0) return;

    const casterTeam = battle.getTeam?.(fs.casterSide) || [];
    const casterPoke = casterTeam.find((p) => p && (p.originalIndex ?? 0) === fs.casterIndex) || battle[fs.casterSide];
    if (!casterPoke) return;

    const prevAtkSide = battle.turn.atk;
    const prevDefSide = battle.turn.def;
    const prevCasterSkill = casterPoke.turn?.useSkill;
    const prevCasterCritical = casterPoke.turn?.critical;
    const prevDefProtect = target.turn?.protect;
    const prevDefMaxGuard = target.turn?.maxGuard;

    try {
      battle.turn.atk = fs.casterSide;
      battle.turn.def = this.team;
      const resolvedSkill = { ...fs.skill, type: "에스퍼", stype: "catk" };
      if (!casterPoke.turn) casterPoke.turn = {};
      casterPoke.turn.useSkill = resolvedSkill;
      casterPoke.turn.critical = null;
      if (target.turn) {
        target.turn.protect = null;
        target.turn.maxGuard = null;
      }

      enqueue(battle, `${casterPoke.name}의 미래예지!`, "field_future_sight_hit");

      const acc = getAccuracy(battle, resolvedSkill, casterPoke);
      if (acc !== "-" && !random(acc)) {
        enqueue(battle, "하지만 빗나갔다!", "field_future_sight_miss");
        return;
      }

      const typeDamage = typeCheckOnBattle(battle, resolvedSkill, casterPoke, target);
      if (typeDamage === 0) {
        enqueue(battle, `${target.name}에겐 효과가 없는 것 같다...`, "field_future_sight_immune");
        return;
      }

      const cri = casterPoke.tempStatus?.rank?.critical || 0;
      if (criticalCalculate(cri, casterPoke)) {
        casterPoke.turn.critical = true;
      }
      attackDamage(battle, enqueue, null, false, {
        atkPokemon: casterPoke,
        defPokemon: target,
        skill: resolvedSkill,
      });
    } finally {
      battle.turn.atk = prevAtkSide;
      battle.turn.def = prevDefSide;
      if (casterPoke.turn) {
        casterPoke.turn.useSkill = prevCasterSkill;
        casterPoke.turn.critical = prevCasterCritical;
      }
      if (target.turn) {
        target.turn.protect = prevDefProtect;
        target.turn.maxGuard = prevDefMaxGuard;
      }
    }
  }

  handleHealingWish(battle, enqueue) {
    // 연속 사용해도 실패하지 않는다 (하지만 효과가 중첩되지는 않는다)
    this.healingWish = true;
    battle[this.team].handleFaint(battle, enqueue);
  }

  handleLunarDance(battle, enqueue) {
    this.lunarDance = true;
    battle[this.team].handleFaint(battle, enqueue);
  }

  // 리플렉터, 빛의장막, 오로라베일 턴 카운트
  handleWallTurnEnd(battle, enqueue) {
    const teamText = battle.common[this.team].teamKr;
    const walls = [
      { key: "reflect", name: "리플렉터" },
      { key: "lightScreen", name: "빛의장막" },
      { key: "auroraVeil", name: "오로라베일" },
      { key: "unbreakableShield", name: "불굴의방패" },
    ];
    walls.forEach(({ key, name }) => {
      if (this[key] === null) return;
      this[key]--;
      if (this[key] <= 0) {
        this[key] = null;
        enqueue(battle, `${teamText} 편의 ${name} 효과가 사라졌다!`, "field_wall_end");
      }
    });
  }

  handleTailwindTurnEnd(battle, enqueue) {
    if (this.tailwind === null) return;
    this.tailwind--;
    if (this.tailwind <= 0) {
      this.tailwind = null;
      const teamText = battle.common[this.team].teamKr;
      enqueue(battle, `${teamText} 편의 순풍이 멎었다!`, "field_tailwind_end");
    }
  }
}
