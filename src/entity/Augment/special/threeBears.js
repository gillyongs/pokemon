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
];
