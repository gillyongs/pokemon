import { getAugmentedStat } from "../../calc/getStat.js";
import { getMultiplier } from "../../calc/rankStat.js";
import { handleOnKnockout } from "./onKnockout.js";

/**
 * 공격 기술 사용 후 별도 추가 타격을 가하는 증강 4종 처리
 * - 달팽이 세마리 (threeSnails)
 * - 질풍참 (swiftStrike)
 * - 우주류 검술 (wujuStyle)
 * - 루덴의 메아리 (ludensEcho)
 * 추가 타격으로 상대를 기절시킨 경우에도 자기과신 및 처치 증강이 발동한다.
 */
export function applyExtraHitAugments({ battle, enqueue, atkPokemon, def, skill }) {
  if (!battle || !atkPokemon || !def || !skill) return;
  if (skill.stype !== "atk" && skill.stype !== "catk") return;

  const dealExtraHit = (damageValue, text) => {
    if (!def || def.faint || (def.hp !== undefined && def.hp <= 0)) return false;

    const wasDestinyBond = Boolean(def.tempStatus?.destinyBond && !atkPokemon.faint && !(atkPokemon.tempStatus?.dynamax > 0));
    const destinyUserName = wasDestinyBond ? def.names("는") : null;

    def.getDamage(battle, enqueue, damageValue, text);

    if (def.faint || def.hp <= 0) {
      if (wasDestinyBond && destinyUserName && !battle.turn.destinyBondUser) {
        battle.turn.destinyBondUser = destinyUserName;
      }
      handleOnKnockout({
        battle,
        enqueue,
        atkPokemon,
        defPokemon: def,
        useSkill: skill,
        skipDefFaint: true,
        isExtraHit: true,
        wasDefAlive: true,
      });
    }
    return true;
  };

  // [증강: 달팽이 세마리] 공격 후 적에게 추가 고정 데미지 (10/25/40)
  if (atkPokemon?.hasAugment?.("threeSnails")) {
    const roll = Math.random();
    let shellColor = "초록";
    let shellDamage = 10;
    if (roll < 1 / 3) {
      shellColor = "초록";
      shellDamage = 10;
    } else if (roll < 2 / 3) {
      shellColor = "파란";
      shellDamage = 25;
    } else {
      shellColor = "빨간";
      shellDamage = 40;
    }
    const text = `[증강 달팽이세마리] ${def.names("는")} ${shellColor} 달팽이 껍질에 맞았다!`;
    dealExtraHit(shellDamage, text);
  }

  // [증강: 질풍참] 3턴에 한번 공격 후 적에게 120의 추가 고정 데미지 (적 처치 시 재사용 대기시간 초기화)
  if (atkPokemon?.hasAugment?.("swiftStrike") && atkPokemon.agument?.swiftStrikeTurns === "ready" && def && !def.faint && (def.hp === undefined || def.hp > 0)) {
    if (!atkPokemon.agument) atkPokemon.agument = {};
    atkPokemon.agument.swiftStrikeTurns = 3;
    const text = `[증강 질풍참] ${def.names("는")} 질풍참에 베였다!`;
    dealExtraHit(120, text);
  }

  // [버프: 우주류 검술] 공격 후 적에게 30의 추가 고정 데미지
  if (atkPokemon?.hasAugment?.("wujuStyle")) {
    const text = `[버프 우주류 검술] ${def.name}에게 추가 데미지를 입혔다!`;
    dealExtraHit(30, text);
  }

  // [증강: 루덴의 메아리] 공격 후 적에게 특수공격의 5%에 해당하는 추가 데미지
  if (atkPokemon?.hasAugment?.("ludensEcho")) {
    const rankCatk = Number(atkPokemon?.tempStatus?.rank?.catk ?? 0);
    const curCatk = Math.floor(getAugmentedStat(atkPokemon, "catk", battle) * getMultiplier(rankCatk));
    const ludenDamage = Math.floor(curCatk * 0.05);
    if (ludenDamage > 0) {
      const text = `[증강 루덴의 메아리] ${def.names("는")} 메아리에 맞았다!`;
      dealExtraHit(ludenDamage, text);
    }
  }
}
