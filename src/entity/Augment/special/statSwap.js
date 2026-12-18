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
      return getStatCompareDesc(pokemon, "atk", "def", battle);
    },
    cost: 2,
    weight: getHalfStatDiffWeight("atk", "def"),
    isEligible: (pokemon, battle) => canPickStatSwapAugment(pokemon) && isPhysicalPokemon(pokemon) && hasStatRatioDiff(pokemon, "atk", "def", 1.5, battle),
    // damageCalculate.js에 구현
  },
  {
    id: "specialSwordAndShield",
    name: "과거의 영광 (특수)",
    desc: function (pokemon, battle) {
      return getStatCompareDesc(pokemon, "catk", "cdef", battle);
    },
    cost: 2,
    weight: getHalfStatDiffWeight("catk", "cdef"),
    unlockCondition: "특수형 포켓몬에게만 등장",
    isEligible: (pokemon, battle) => canPickStatSwapAugment(pokemon) && isSpecialPokemon(pokemon) && hasStatRatioDiff(pokemon, "catk", "cdef", 1.5, battle),
    // damageCalculate.js에 구현
  },
  {
    id: "ksante",
    name: "체력 4700 방어력 329 마저201 인 챔피언👤이 저지불가🚫, 쉴드🛡, 벽🧱 넘기는 거 있고요. 에어본🌪 있고, 심지어 쿨타임은 1️⃣초밖에 안되고 마나🧙♂️는 1️⃣5️⃣ 들고 w는 심지어 변신💫하면 쿨 초기화에다가 패시브는 고정피해🗡가 들어가며 그 다음에 방마저🥋 올리면📈 올릴수록📈 스킬 가속⏰이 생기고! q에 스킬가속⏰이 생기고 스킬 속도🚀가 빨라지고📈 그 다음에 공격력🗡 계수가 있어가지고 W가 그 이익-으아아아악😱",
    desc: function (pokemon, battle) {
      return getStatCompareDesc(pokemon, "def", "cdef", battle);
    },
    cost: 3,
    weight: getHalfStatDiffWeight("def", "cdef"),
    shortName: "그 긴거",
    isEligible: (pokemon, battle) => canPickStatSwapAugment(pokemon) && !pokemon?.hasAugment?.("allOut") && hasStatRatioDiff(pokemon, "def", "cdef", 1.5, battle),
    // damageCalculate.js에 구현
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
    isEligible: canPickStatSwapAugment,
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

// 두 스탯 비교 설명문 생성 (현재 랭크업 반영 수치 포함)
const getStatCompareDesc = (pokemon, stat1, stat2, battle = null, label1 = null, label2 = null) => {
  const defaultLabels = {
    atk: "공격",
    def: "방어",
    catk: "특공",
    cdef: stat1 === "def" ? "특수방어" : "특방",
    speed: "스피드",
  };
  const name1 = label1 || defaultLabels[stat1] || stat1;
  const name2 = label2 || defaultLabels[stat2] || stat2;
  const stat = pokemon?.stat;
  if (stat && typeof stat[stat1] === "number" && typeof stat[stat2] === "number") {
    const rank1 = Number(pokemon?.tempStatus?.rank?.[stat1] ?? 0);
    const rank2 = Number(pokemon?.tempStatus?.rank?.[stat2] ?? 0);
    const val1 = Math.floor(getAugmentedStat(pokemon, stat1, battle) * getMultiplier(rank1));
    const val2 = Math.floor(getAugmentedStat(pokemon, stat2, battle) * getMultiplier(rank2));
    return josa(`항상 ${name1}(${val1})#{와} ${name2}(${val2}) 중 더 유리한 수치를 사용합니다.`);
  }
  return josa(`항상 ${name1}#{와} ${name2} 중 더 유리한 수치를 사용합니다.`);
};
