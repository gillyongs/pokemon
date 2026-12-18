/**
 * 어시스트 및 KO/어시스트 후처리 유틸리티
 *
 * 어시스트 정의:
 * - 상대 포켓몬이 기절했을 때, 그 포켓몬에게 공격으로 데미지를 입힌 적이 있는 아군 포켓몬
 *   (직접 마무리한 KO 주체는 어시스트에서 제외)
 */

/**
 * 공격으로 데미지를 입혔을 때 피격 포켓몬의 damagedBy 배열에 공격자 인스턴스 기록
 */
export function recordAttackDamageForAssist(atkPokemon, defPokemon) {
  if (!atkPokemon || !defPokemon) return;
  if (atkPokemon.team && defPokemon.team && atkPokemon.team === defPokemon.team) return;

  if (!Array.isArray(defPokemon.damagedBy)) {
    defPokemon.damagedBy = [];
  }
  if (!defPokemon.damagedBy.includes(atkPokemon)) {
    defPokemon.damagedBy.push(atkPokemon);
  }
}

/**
 * 피격 포켓몬의 어시스트 기록 초기화
 */
export function clearAssistRecords(pokemon) {
  if (!pokemon) return;
  pokemon.damagedBy = [];
}

/**
 * 기절한 포켓몬을 기준으로 어시스트 조건을 만족하는 포켓몬 인스턴스 목록 반환
 */
export function getAssistTeamMembers({ faintedPokemon, killerPokemon = null }) {
  if (!faintedPokemon || !Array.isArray(faintedPokemon.damagedBy)) return [];
  return faintedPokemon.damagedBy.filter((member) => member && member !== killerPokemon);
}

const addStackToAugment = (pokemon, augId, stackKey, amount) => {
  if (!pokemon || !pokemon.hasAugment?.(augId) || amount <= 0) return 0;
  const aug = pokemon.augments?.find((a) => a && a.id === augId);
  const nextStack = Number(pokemon[stackKey] ?? aug?.[stackKey] ?? 0) + amount;
  pokemon[stackKey] = nextStack;
  if (aug) {
    aug[stackKey] = nextStack;
  }
  return nextStack;
};

/**
 * 포켓몬 기절 시 KO / 어시스트 공통 후처리
 */
export function processKoAndAssist({ battle, enqueue, faintedPokemon, killerPokemon = null }) {
  if (!battle || !faintedPokemon) return { killer: null, assists: [] };

  const assists = getAssistTeamMembers({ faintedPokemon, killerPokemon });
  const koParticipants = [...(killerPokemon ? [{ pokemon: killerPokemon, isKo: true, delta: 2 }] : []), ...assists.map((member) => ({ pokemon: member, isKo: false, delta: 1 }))];

  for (const { pokemon, isKo, delta } of koParticipants) {
    if (pokemon.hasAugment?.("driveLens")) {
      const next = addStackToAugment(pokemon, "driveLens", "driveLensStack", delta);
      enqueue?.(battle, `[증강 드라이브렌즈] ${pokemon.names("는")} ${isKo ? "KO" : "어시스트"}로 중첩을 ${delta} 얻었다! (현재 ${next}중첩)`, isKo ? "ko_drive_lens" : "assist_drive_lens", { triggerPokemon: pokemon });
    }

    if (pokemon.hasAugment?.("accelList")) {
      const next = addStackToAugment(pokemon, "accelList", "accelListStack", delta);
      enqueue?.(battle, `[증강 액샐리스트] ${pokemon.names("는")} ${isKo ? "KO" : "어시스트"}로 중첩을 ${delta} 얻었다! (현재 ${next}중첩)`, isKo ? "ko_accel_list" : "assist_accel_list", { triggerPokemon: pokemon });
    }
  }

  return { killer: killerPokemon, assists };
}
