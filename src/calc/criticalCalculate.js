import PokemonData from "../entity/Pokemon/PokemonData";
import { hasSomehowWorkOut } from "../util/randomCheck";

export const criticalCalculate = (input, pokemon = null) => {
  let probability = 0;
  switch (input) {
    case 0:
      if (pokemon?.hasAugment?.("lostTechnologyCritical")) {
        const baseSpeed = getBaseSpeedStat(pokemon);
        probability = baseSpeed / 512;
      } else {
        probability = 1 / 24;
      }
      break;
    case 1:
      if (pokemon?.hasAugment?.("lostTechnologyCritical")) {
        const baseSpeed = getBaseSpeedStat(pokemon);
        probability = baseSpeed / 64;
      } else {
        probability = 1 / 8;
      }
      break;
    case 2:
      probability = 1 / 2;
      break;
    default:
      probability = 1;
      break;
  }

  // 증강 무한의 대검
  if (pokemon?.hasAugment?.("infinityEdge")) {
    probability += 0.5;
  }

  // 증강 징수의 총: 급소 확률 50% 증가
  if (pokemon?.hasAugment?.("collector")) {
    probability += 0.5;
  }

  // 증강 샤프 아이즈: 급소 확률 25% 증가
  if (pokemon?.hasAugment?.("sharpEyesBuff")) {
    probability += 0.25;
  }

  // 증강 연습이 치명타를 낳는다: 중첩당 급소 확률 10% 상승
  if (pokemon?.hasAugment?.("practiceMakesCritical")) {
    const practiceAug = pokemon.augments?.find((a) => a.id === "practiceMakesCritical");
    const stack = Number(pokemon.practiceCritStack ?? practiceAug?.practiceCritStack ?? 0);
    if (stack > 0) {
      probability += stack * 0.1;
    }
  }

  // 아케인셰이드 투핸드소드 큐브 잠재능력: 급소 확률 증가
  const cubeStats = pokemon?.cubeStats;
  if (cubeStats?.critRate > 0) {
    probability += cubeStats.critRate / 100;
  }

  // 증강 치명적인 일격: 급소 확률 10% 고정
  if (pokemon?.hasAugment?.("fatalStrike")) {
    probability = 0.1;
  }

  // 증강 크리티컬: 급소 확률 70% 고정
  if (pokemon?.hasAugment?.("critical")) {
    probability = 0.7;
  }

  if (probability >= 1) return true;
  if (probability <= 0) return false;
  if (hasSomehowWorkOut(pokemon)) return true;
  return Math.random() < probability;
};

// 포켓몬의 스피드 종족값을 가져오는 함수
// 과거 1세대 급소 확률 계산 증강
const getBaseSpeedStat = (pokemon) => {
  if (!pokemon) return 100;
  const pId = pokemon.uniqueKey || pokemon.id;
  if (pId) {
    const speed = PokemonData.getPokemonDataByUniqueKeyAndColumn(pId, "speed");
    if (typeof speed === "number") return speed;
  }
};
