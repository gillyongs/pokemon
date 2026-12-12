/**
 * [모루 능력치(anvilStat) 전용 모듈]
 * - 일반 증강 슬롯이 가득 찼을 때(isAugmentSlotsFull)만 등장하며 0번 슬롯 최상단 확정 + 중복 획득 허용
 * - 누적 능력치(pokemon.anvilStats)는 라운드 간 __anvil_stats__ 메타데이터로 보존
 */
import { josa } from "josa";
import { isAugmentSlotsFull } from "../util/augmentRules";

const ANVIL_STAT_KEYS = ["atk", "def", "catk", "cdef", "speed"];
const ANVIL_STAT_LABELS = {
  atk: "공격",
  catk: "특공",
  def: "방어",
  cdef: "특방",
  speed: "스피드",
};

export const hasAnvilStats = (pokemon) => {
  if (!pokemon) return false;
  const stats = pokemon.anvilStats;
  if (!stats) return false;
  return Object.values(stats).some((v) => Number(v) > 0);
};

export const getAnvilStatsStatusDesc = (pokemon) => {
  const stats = pokemon?.anvilStats;
  if (!stats) return "누적되는 추가 능력치를 획득합니다.";
  const parts = [];
  ANVIL_STAT_KEYS.forEach((k) => {
    const val = Number(stats[k] || 0);
    if (val > 0) {
      parts.push(`${ANVIL_STAT_LABELS[k]}: ${val}`);
    }
  });
  if (parts.length > 0) {
    return `누적되는 추가 능력치를 획득합니다.\n${parts.join("  ")}`;
  }
  return "누적되는 추가 능력치를 획득합니다.";
};

export const ANVIL_STAT_AUGMENTS = [
  {
    id: "anvilStat",
    name: "모루 능력치",
    desc: "누적되는 추가 능력치를 획득합니다.",
    selDesc: function () {
      return "누적되는 추가 능력치를 획득합니다.";
    },
    screenText: function (target, prevPokeName, options) {
      const pickedStat = options?.pickedStat || this?.pickedStat;
      const pickedAmount = options?.pickedAmount || this?.pickedAmount;
      const statLabel = ANVIL_STAT_LABELS[pickedStat] || "능력치";
      const pokeName = target?.name || "포켓몬";
      return pickedStat && pickedAmount ? josa(`[증강] 능력치 파편으로 ${pokeName}의 ${statLabel}#{이} ${pickedAmount} 올랐다!`) : `[증강] ${target ? target.names("는") : "포켓몬은"} 모루 능력치를 획득했다!`;
    },
    logModalText: function (target, prevPokeName, options) {
      const pickedStat = options?.pickedStat || this?.pickedStat;
      const pickedAmount = options?.pickedAmount || this?.pickedAmount;
      const statLabel = ANVIL_STAT_LABELS[pickedStat] || "능력치";
      return pickedStat && pickedAmount ? josa(`능력치 파편으로 ${statLabel}#{이} ${pickedAmount} 올랐습니다.`) : "누적되는 추가 능력치를 획득합니다.";
    },
    statusModalText: function (pokemon) {
      return getAnvilStatsStatusDesc(pokemon);
    },
    cost: "-",
    isEligible: (pokemon, battle) => isAugmentSlotsFull(pokemon, battle),
    onApply: function (pokemon, battle, options) {
      if (!pokemon) return;
      if (!pokemon.anvilStats) {
        pokemon.anvilStats = { atk: 0, def: 0, catk: 0, cdef: 0, speed: 0 };
      }

      const pickedStat = options?.pickedStat || ANVIL_STAT_KEYS[Math.floor(Math.random() * ANVIL_STAT_KEYS.length)];
      const pickedAmount = Number(options?.pickedAmount !== undefined ? options.pickedAmount : Math.floor(Math.random() * 6) + 5);
      pokemon.anvilStats[pickedStat] = (pokemon.anvilStats[pickedStat] || 0) + pickedAmount;

      if (options) {
        options.pickedStat = pickedStat;
        options.pickedAmount = pickedAmount;
      }
      this.pickedStat = pickedStat;
      this.pickedAmount = pickedAmount;
    },
  },
];
