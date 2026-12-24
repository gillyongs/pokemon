/**
 * [스탯 단일화(치환) 증강 4종 모듈]
 * - swordAndShield (공격/방어), specialSwordAndShield (특공/특방 + 과거의 영광 시너지 구성),
 *   ksante (방어/특방), hhgghgg (모든 스탯 중 최고값)
 * - 4종은 상호 배타적으로 동시에 등장 및 보유 불가
 * - 실제 스탯 치환 효과는 calc/damageCalculate.js 및 calc/speedCheck.js에 구현
 */
import { josa } from "josa";
import { getAugmentedStat, getHighestStatInfo } from "../../../calc/getStat";
import { getMultiplier } from "../../../calc/rankStat";
import { getHalfStatDiffWeight, isPhysicalPokemon, isSpecialPokemon } from "../util/augmentUtils";

// 스탯 치환 증강 4종 중 이미 보유 중인 항목이 없는지 확인
const canPickStatSwapAugment = (pokemon) => !STAT_SWAP_AUGMENT_IDS.some((id) => pokemon.hasAugment?.(id));

export const STAT_SWAP_AUGMENTS = [
  {
    id: "swordAndShield",
    name: "오른손엔 방패 왼손엔 검",
    desc: function (pokemon, battle) {
      return getStatSumDesc(pokemon, "atk", "def", battle);
    },
    isEligible: (pokemon, battle) => canPickStatSwapAugment(pokemon) && isPhysicalPokemon(pokemon),
    // getStat.js에 구현
  },
  {
    id: "specialSwordAndShield",
    name: "로스트 테크놀로지",
    desc: function (pokemon, battle) {
      return getStatSumDesc(pokemon, "catk", "cdef", battle);
    },
    cost: 2,
    unlockCondition: "특수형 포켓몬에게만 등장",
    isEligible: (pokemon, battle) => canPickStatSwapAugment(pokemon) && isSpecialPokemon(pokemon),
    // getStat.js에 구현
  },
  {
    id: "ksante",
    name: "체력 4700 방어력 329 마저201 인 챔피언👤이 저지불가🚫, 쉴드🛡, 벽🧱 넘기는 거 있고요. 에어본🌪 있고, 심지어 쿨타임은 1️⃣초밖에 안되고 마나🧙♂️는 1️⃣5️⃣ 들고 w는 심지어 변신💫하면 쿨 초기화에다가 패시브는 고정피해🗡가 들어가며 그 다음에 방마저🥋 올리면📈 올릴수록📈 스킬 가속⏰이 생기고! q에 스킬가속⏰이 생기고 스킬 속도🚀가 빨라지고📈 그 다음에 공격력🗡 계수가 있어가지고 W가 그 이익-으아아아악😱",
    desc: function (pokemon, battle) {
      return getStatSumDesc(pokemon, "def", "cdef", battle);
    },
    cost: 3,
    shortName: "그 긴거",
    isEligible: (pokemon, battle) => canPickStatSwapAugment(pokemon) && !pokemon?.hasAugment?.("allOut"),
    // getStat.js에 구현
  },
  {
    id: "hhgghgg",
    name: "H.H.G.G.H.G.G",
    desc: function (pokemon, battle) {
      const highest = getHighestStatInfo(pokemon, battle);
      if (highest) {
        return `모든 공격과 방어, 스피드 계산에 항상 가장 높은 값의 능력치를 사용합니다.\n(${highest.label} ${highest.displayValue})`;
      }
      return "항상 가장 높은 값의 능력치를 사용합니다.";
    },
    cost: 10,
    weight: 30,
    isEligible: (pokemon) => canPickStatSwapAugment(pokemon) && !pokemon?.hasAugment?.("excessiveDedication"),
    // damageCalculate.js, speedCheck.js에 구현
  },
];

// rules에서 참조
export const STAT_SWAP_AUGMENT_IDS = ["swordAndShield", "specialSwordAndShield", "ksante", "hhgghgg"];

// 두 스탯 간 비율 차이가 지정 배수(기본 1.5배) 이상인지 확인
const hasStatRatioDiff = (pokemon, statKey1, statKey2, ratio = 1.5, battle = null) => {
  const val1 = getAugmentedStat(pokemon, statKey1, battle);
  const val2 = getAugmentedStat(pokemon, statKey2, battle);
  if (!val1 || !val2 || val1 <= 0 || val2 <= 0) return false;
  const max = Math.max(val1, val2);
  const min = Math.min(val1, val2);
  return max >= min * ratio - 1e-9;
};

// 두 스탯 합산 설명문 생성
const getStatSumDesc = (pokemon, stat1, stat2, battle = null, label1 = null, label2 = null) => {
  const defaultLabels = {
    atk: "공격",
    def: "방어",
    catk: "특공",
    cdef: stat1 === "def" ? "특수방어" : "특방",
  };
  const name1 = label1 || defaultLabels[stat1] || stat1;
  const name2 = label2 || defaultLabels[stat2] || stat2;
  const stat = pokemon?.stat;
  if (stat && typeof stat[stat1] === "number" && typeof stat[stat2] === "number") {
    const val1 = getAugmentedStat(pokemon, stat1, battle, { skipStatSum: true });
    const val2 = getAugmentedStat(pokemon, stat2, battle, { skipStatSum: true });
    const sumVal = val1 + val2;
    return josa(`${name1}(${val1})#{와} ${name2}(${val2})#{를} 합산(${sumVal})하여 ${name1}#{와} ${name2}#{으로} 사용합니다.`);
  }
  return josa(`${name1}#{와} ${name2}#{를} 합산하여 ${name1}#{와} ${name2}#{으로} 사용합니다.`);
};
