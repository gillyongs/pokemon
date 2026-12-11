// 곰 포켓몬 관련 상수 및 판정
export const BEAR_POKEMON_NAMES = ["다투곰", "달투곰", "악라오스", "물라오스", "툰베어", "이븐곰"];
export const BEAR_DEX_NOS = ["0614", "0760", "0892", "0901"];

export const isBearPokemon = (pokemon) => {
  if (!pokemon) return false;
  const rawDex = pokemon.dexNo || (pokemon.uniqueKey ? String(pokemon.uniqueKey).split("-")[0] : null) || (pokemon.id ? String(pokemon.id).split("-")[0] : null);
  const cleanDex = rawDex ? String(rawDex).split("-")[0] : "";
  if (cleanDex && BEAR_DEX_NOS.includes(cleanDex)) return true;
  const name = pokemon.name || pokemon.sampleName || pokemon.id || "";
  return BEAR_POKEMON_NAMES.some((bName) => name && name.includes(bName));
};

const getTeamForBear = (pokemon, battle) => {
  if (!battle) return [];
  if (typeof battle.getTeam === "function") return battle.getTeam(pokemon);
  const side = pokemon?.team === "npc" ? "npc" : "player";
  return (side === "npc" ? [battle.npc, battle.npcBench1, battle.npcBench2] : [battle.player, battle.playerBench1, battle.playerBench2]).filter(Boolean);
};

export const getBearMultiplier = (pokemon, battle) => {
  if (!battle) return 1.1;
  const count = getTeamForBear(pokemon, battle).filter(isBearPokemon).length;
  return count >= 3 ? 1.5 : count === 2 ? 1.3 : 1.1;
};

const formatBearHouseStatusText = (pokemon, battle) => {
  const b = battle || (typeof window !== "undefined" && window.__battle) || null;
  const team = getTeamForBear(pokemon, b);
  const count = team.length > 0 ? Math.min(3, Math.max(1, team.filter(isBearPokemon).length)) : 1;
  const mult = count >= 3 ? "1.5" : count === 2 ? "1.3" : "1.1";
  return `팀에 곰 포켓몬이 ${count}마리 있어 능력치가 ${mult}배 상승합니다.`;
};

export const createThreeBearsAugments = (createReplacementAugment, pickUniqueReplacementCandidate) => [
  createReplacementAugment({
    id: "threeBears",
    name: "곰은 사람을 찢어",
    desc: "현재 포켓몬을 곰 포켓몬 중 한마리와 교체합니다. 곰 포켓몬의 수에 따라 능력치가 증가하는 증강을 추가로 획득합니다.",
    isEligible: (pokemon) => !isBearPokemon(pokemon),
    pickTarget: (pokemon, battle) => {
      const candidates = [
        { sampleName: "다투곰", dexNo: "0901" },
        { sampleName: "달투곰", dexNo: "0901" },
        { sampleName: "악라오스", dexNo: "0892" },
        { sampleName: "물라오스", dexNo: "0892" },
        { sampleName: "툰베어", dexNo: "0614" },
        { sampleName: "이븐곰", dexNo: "0760" },
      ];
      const otherTeammates = getTeamForBear(pokemon, battle).filter((p) => p !== pokemon);
      const picked = pickUniqueReplacementCandidate(candidates, otherTeammates);
      return picked ? picked.sampleName : null;
    },
    grantAugmentId: "threeBearsHouse",
  }),
  {
    id: "threeBearsHouse",
    name: "곰 세마리가 한 집에 있어",
    desc: "팀의 곰 포켓몬 수에 따라 모든 능력치가 증가합니다.",
    screenText: function (target) {
      return `[증강] ${target ? target.names("는") : "포켓몬은"} 팀의 곰 포켓몬 수에 따라 모든 능력치가 증가했다!`;
    },
    statusModalText: (pokemon, battle) => formatBearHouseStatusText(pokemon, battle),
    getDesc: (pokemon, battle, options = null) => (options?.showCurrentStats ? formatBearHouseStatusText(pokemon, battle) : "팀의 곰 포켓몬 수에 따라 모든 능력치가 증가합니다."),
    cost: 0,
    weight: (pokemon, battle) => {
      const bearCount = getTeamForBear(pokemon, battle).filter(isBearPokemon).length;
      if (bearCount <= 1) return 100;
      if (bearCount === 2) return 300;
      return 500;
    },
    isEligible: (pokemon) => isBearPokemon(pokemon) && !pokemon?.hasAugment?.("threeBearsHouse"),
    // getStat.js에 구현
  },
];
