// 삭제된 증강 아카이브 (운영 번들에서 제외됨)
import { josa } from "josa";
import { getReplacementAugmentWeight, hasPokemonName, isHpAtLeast, hasPokemonOnTeam } from "./augmentHelpers";
import { replacePokemon } from "./teamBuffSync";
import { findAugmentById } from "./util/augmentRegistry";

// 삭제된 증강 목록
export const deleted_augment = [
  {
    id: "legendaryTitan",
    name: "전설의 거인",
    desc: `현재 포켓몬을 레지기가스와 교체합니다.\n특성과 관련된 증강을 추가로 획득합니다.`,
    screenText: function (target, prevPokeName) {
      const fromName = prevPokeName || "포켓몬";
      return josa(`[증강] ${fromName}#{이} 레지기가스로 교체되었다!`);
    },
    logModalText: function (target, prevPokeName) {
      const fromName = prevPokeName || "포켓몬";
      return josa(`${fromName}#{이} 레지기가스로 교체되었다!`);
    },
    cost: "-",
    weight: (pokemon) => getReplacementAugmentWeight(pokemon),
    shiftUp: true,
    imageOptions: { shiftUp: true, offsetY: -5, scale: 1.15 },
    isEligible: (pokemon, battle, team) => isHpAtLeast(pokemon, 0.5) && !hasPokemonOnTeam(team, "0486"),
    onApply: function (pokemon, battle) {
      replacePokemon(pokemon, "레지기가스", battle, { resetAugments: true });
    },
  },
  {
    id: "fastStarter",
    name: "패스트스타트",
    desc: "현재 포켓몬의 특성을 패스트스타트로 변경합니다.\n(전투에 나오고 5턴 뒤 공격과 스피드가 2배가 됩니다.)",
    cost: "-",
    buf: true,
    permanent: true,
    isRandom: false,
    weight: "-",
    shiftUp: true,
    imageOptions: { shiftUp: true, offsetY: -5, scale: 1.15 },
    isEligible: (pokemon) => hasPokemonName(pokemon, "레지기가스") && (pokemon?.abil?.name || pokemon?.abil) === "슬로스타트",
    onApply: (pokemon) => {
      pokemon.changeAbil("패스트스타트");
    },
  },
  {
    id: "soaring",
    name: '"메가" 플라이곤',
    desc: "현재 포켓몬을 메가진화가 가능한 플라이곤과 교체합니다.",
    screenText: function (target, prevPokeName) {
      const fromName = prevPokeName || "포켓몬";
      return josa(`[증강] ${fromName}#{이} 플라이곤으로 교체되었다!`);
    },
    logModalText: function (target, prevPokeName) {
      const fromName = prevPokeName || "포켓몬";
      return josa(`${fromName}#{이} 플라이곤으로 교체되었다!`);
    },
    cost: "-",
    weight: (pokemon) => getReplacementAugmentWeight(pokemon),
    shiftUp: true,
    imageOptions: { shiftUp: true, offsetY: -3.5, scale: 1.15 },
    isEligible: (pokemon, battle, team) => isHpAtLeast(pokemon, 0.5) && !hasPokemonOnTeam(team, "0330"),
    onApply: function (pokemon, battle) {
      replacePokemon(pokemon, "플라이곤", battle, { resetAugments: true });
    },
  },
  {
    id: "klinklangGear",
    name: "기기기기기기기기기기어르",
    desc: "현재 포켓몬을 조금 특별한 기기기어르와 교체합니다.",
    screenText: function (target, prevPokeName) {
      const fromName = prevPokeName || "포켓몬";
      return josa(`[증강] ${fromName}#{이} 기기기어르로 교체되었다!`);
    },
    logModalText: function (target, prevPokeName) {
      const fromName = prevPokeName || "포켓몬";
      return josa(`${fromName}#{이} 기기기어르로 교체되었다!`);
    },
    cost: "-",
    weight: (pokemon) => getReplacementAugmentWeight(pokemon),
    shiftUp: true,
    imageOptions: { shiftUp: true, offsetY: -3.5, scale: 1.15 },
    isEligible: (pokemon, battle, team) => isHpAtLeast(pokemon, 0.5) && !hasPokemonOnTeam(team, "0601"),
    onApply: function (pokemon, battle) {
      const newPoke = replacePokemon(pokemon, "기기기어르", battle, { resetAugments: true });
      if (newPoke) {
        newPoke.gearStack = 0;
        newPoke.img_id = null;
      }
    },
  },
  {
    id: "mewtwoStrikesBack",
    name: "뮤츠의 역습",
    desc: `현재 포켓몬을 조금 옛날의 뮤츠와 교체합니다. 특정 증강 3개를 추가로 얻습니다.`,
    screenText: function (target, prevPokeName) {
      const fromName = prevPokeName || "포켓몬";
      return josa(`[증강] ${fromName}#{이} 뮤츠로 교체되었다!`);
    },
    logModalText: function (target, prevPokeName) {
      const fromName = prevPokeName || "포켓몬";
      return josa(`${fromName}#{이} 뮤츠로 교체되었다!`);
    },
    cost: "-",
    weight: (pokemon) => getReplacementAugmentWeight(pokemon),
    shiftUp: true,
    imageOptions: { shiftUp: true, offsetY: -3.5, scale: 1.15 },
    isEligible: (pokemon, battle, team) => isHpAtLeast(pokemon, 0.5) && !hasPokemonOnTeam(team, "0150"),
    onApply: function (pokemon, battle, options) {
      const newPoke = replacePokemon(pokemon, "뮤츠 (1세대)", battle, { resetAugments: true });
      if (newPoke) {
        newPoke.img_id = "0150-a";
        const grantIds = ["specialSwordAndShield", "lostTechnologyBlizzard", "lostTechnologyPsychic"];
        const grantOptions = { ...options, replaceSlot: undefined };
        grantIds.forEach((augId) => {
          const targetAug = findAugmentById(augId);
          if (targetAug) {
            newPoke.applyAugment(targetAug, battle, grantOptions);
          }
        });
        newPoke.checkAugmentSynergies?.(battle);
      }
    },
  },
  {
    id: "veteranPrivilege",
    name: "전관예우",
    desc: `현재 포켓몬을 조금 옛날의 켄타로스와 교체합니다. 특정 증강 3개를 추가로 얻습니다.`,
    screenText: function (target, prevPokeName) {
      const fromName = prevPokeName || "포켓몬";
      return josa(`[증강] ${fromName}#{이} 켄타로스로 교체되었다!`);
    },
    logModalText: function (target, prevPokeName) {
      const fromName = prevPokeName || "포켓몬";
      return josa(`${fromName}#{이} 켄타로스로 교체되었다!`);
    },
    cost: "-",
    weight: (pokemon) => getReplacementAugmentWeight(pokemon),
    shiftUp: true,
    imageOptions: { shiftUp: true, offsetY: -3.5, scale: 1.15 },
    isEligible: (pokemon, battle, team) => isHpAtLeast(pokemon, 0.5) && !hasPokemonOnTeam(team, "0128"),
    onApply: function (pokemon, battle, options) {
      const newPoke = replacePokemon(pokemon, "켄타로스 (1세대)", battle, { resetAugments: true });
      if (newPoke) {
        newPoke.img_id = "0128-a";
        const grantIds = ["specialSwordAndShield", "lostTechnologyBlizzard", "lostTechnologyHyperBeam"];
        const grantOptions = { ...options, replaceSlot: undefined };
        grantIds.forEach((augId) => {
          const targetAug = findAugmentById(augId);
          if (targetAug) {
            newPoke.applyAugment(targetAug, battle, grantOptions);
          }
        });
        newPoke.checkAugmentSynergies?.(battle);
      }
    },
  },
  {
    id: "threeThousandYears",
    name: "3000년 만이구나...",
    desc: "현재 포켓몬을 영원의 꽃 플라엣테와 교체합니다.\n지닌 물건을 선택할 수 있습니다.",
    screenText: function (target, prevPokeName) {
      const fromName = prevPokeName || "포켓몬";
      return josa(`[증강] ${fromName}#{이} 영원의 꽃 플라엣테로 교체되었다!`);
    },
    logModalText: function (target, prevPokeName) {
      const fromName = prevPokeName || "포켓몬";
      return josa(`${fromName}#{이} 영원의 꽃 플라엣테로 교체되었다!`);
    },
    cost: "-",
    weight: (pokemon) => getReplacementAugmentWeight(pokemon),
    shiftUp: true,
    imageOptions: { shiftUp: true, offsetY: -3.5, scale: 1.15 },
    isEligible: (pokemon, battle, team) => isHpAtLeast(pokemon, 0.5) && !hasPokemonOnTeam(team, "0670"),
    onApply: function (pokemon, battle, options) {
      const candidateNames = ["플라엣테", "메가플라엣테", "휘석 플라엣테"];
      const picked = options?.selectedSampleName || candidateNames[Math.floor(Math.random() * candidateNames.length)];
      const newPoke = replacePokemon(pokemon, picked, battle, { resetAugments: true });
      if (newPoke && (picked === "휘석 플라엣테" || options?.grantEviolite)) {
        const evioliteAug = findAugmentById("eviolite");
        if (evioliteAug) {
          const grantOptions = { ...options, replaceSlot: undefined };
          newPoke.applyAugment(evioliteAug, battle, grantOptions);
        }
      }
    },
  },
  {
    id: "evioliteShuckle",
    name: "휘석 단단지",
    desc: "현재 포켓몬을 단단지와 교체합니다.\n진화의 휘석 증강을 추가로 획득합니다.",
    screenText: function (target, prevPokeName) {
      const fromName = prevPokeName || "포켓몬";
      return josa(`[증강] ${fromName}#{이} 단단지로 교체되었다!`);
    },
    logModalText: function (target, prevPokeName) {
      const fromName = prevPokeName || "포켓몬";
      return josa(`${fromName}#{이} 단단지로 교체되었다!`);
    },
    cost: "-",
    weight: (pokemon) => getReplacementAugmentWeight(pokemon),
    shiftUp: true,
    imageOptions: { shiftUp: true, offsetY: -3.5, scale: 1.15 },
    isEligible: (pokemon, battle, team) => Boolean(pokemon?.isFirst) && isHpAtLeast(pokemon, 0.5) && !hasPokemonOnTeam(team, "0213"),
    onApply: function (pokemon, battle, options) {
      const newPoke = replacePokemon(pokemon, "단단지", battle, { resetAugments: true });
      if (newPoke) {
        const evioliteAug = findAugmentById("eviolite");
        if (evioliteAug) {
          const grantOptions = { ...options, replaceSlot: undefined };
          newPoke.applyAugment(evioliteAug, battle, grantOptions);
        }
      }
    },
  },
  {
    id: "cyberneticFusionSupport",
    name: "사이버네틱 퓨전 서포트",
    desc: "해당 포켓몬의 최대 HP가 절반으로 감소합니다. 팀의 강철 타입 포켓몬의 숫자 당 공격, 특공이 1.5배 증가합니다.\n해당 포켓몬이 강철 타입일 경우 스피드도 1.5배씩 증가합니다.",
    cost: 3,
    isEligible: (pokemon, battle) => {
      const team = [battle?.player, battle?.playerBench1, battle?.playerBench2].filter(Boolean);
      const list = team.length > 0 ? team : [pokemon].filter(Boolean);
      return list.some((p) => p?.type1 === "강철" || p?.type2 === "강철");
    },
    onApply: (pokemon) => {
      if (pokemon && typeof pokemon.hp === "number") {
        pokemon.hp = Math.min(pokemon.hp, pokemon.maxHp);
      }
    },
  },
  {
    id: "manilaClam",
    name: "바지락조개",
    desc: "해수스파우팅의 위력이 100 이하로 떨어지지 않습니다.",
    cost: 1,
    weight: 200,
    shiftUp: true,
    imageOptions: { shiftUp: true, offsetY: -10, scale: 1.1 },
    isEligible: (pokemon) => pokemon.hasSkill("해수스파우팅"),
    onApply: function (pokemon) {
      const slot = pokemon.findSkillSlot("해수스파우팅");
      if (slot) {
        pokemon.skill[slot] = { ...pokemon.skill[slot], displayName: "바지락조개" };
      }
    },
  },
];

