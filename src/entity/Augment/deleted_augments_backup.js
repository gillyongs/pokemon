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
  {
    id: "finalFusion",
    name: "결전융합-파이널 퓨전",
    desc: "해당 포켓몬이 상대의 공격으로 기절했을 때, 해당 포켓몬의 공격력 수치만큼 상대에게 데미지를 줍니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
  },
  {
    id: "futureFusion",
    name: "미래융합－퓨처 퓨전",
    desc: "팀의 강철 또는 드래곤 타입 포켓몬의 숫자 당\n공격과 특공, 스피드가 0.5배씩 상승합니다.",
    cost: 5,
    unlockCondition: "아군에 강철 또는 드래곤 타입 포켓몬이 있을 때 등장",
    isEligible: (pokemon, battle) => {
      const team = [battle?.player, battle?.playerBench1, battle?.playerBench2].filter(Boolean);
      const list = team.length > 0 ? team : [pokemon].filter(Boolean);
      return list.some((p) => ["강철", "드래곤"].includes(p?.type1) || ["강철", "드래곤"].includes(p?.type2));
    },
    // getStat.js에 구현
  },
  {
    id: "pacheonSingong",
    name: "파천신공",
    desc: "비행 타입을 상대로 모든 능력치가 2배 증가합니다.",
    cost: 1,
    weight: 10,
    // speedCheck.js(speedCalculate), damageCalculate.js에 구현
  },
  {
    id: "berserk",
    name: "버서크",
    desc: "HP가 절반 이하일때 적에게 입히는 데미지가 2배로 증가합니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
  },
  {
    id: "powerStrike",
    name: "파워 스트라이크",
    desc: "공격 후 적에게 입힌 데미지의 10%에 해당하는 추가 고정 데미지를 입힙니다.",
    cost: 1,
  },
  {
    id: "dragonDie",
    name: "용용 죽겠지",
    desc: "드래곤 타입 포켓몬을 2마리 쓰러뜨릴 때마다 모든 능력치가 0.1배 상승합니다.",
    statusModalText: function (pokemon) {
      const count = Number(pokemon?.dragonKillCount ?? this?.dragonKillCount ?? 0);
      return `${this.desc}\n(현재 드래곤 처치: ${count}마리)`;
    },
    getDesc: (pokemon) => {
      const aug = pokemon?.augments?.find((a) => a.id === "dragonDie");
      const count = Number(pokemon?.dragonKillCount ?? aug?.dragonKillCount ?? 0);
      return `드래곤 타입 포켓몬을 2마리 쓰러뜨릴 때마다 모든 능력치가 0.1배 상승합니다.\n(현재 쓰러뜨린 드래곤 포켓몬: ${count}마리)`;
    },
    synergy: true,
    isRandom: false,
    weight: "-",
    onApply: function (pokemon, battle, options) {
      const count = Number(options?.dragonKillCount ?? pokemon?.dragonKillCount ?? this.dragonKillCount ?? 0);
      if (pokemon) {
        pokemon.dragonKillCount = count;
      }
      this.dragonKillCount = count;
    },
  },
  {
    id: "dragonHunter",
    name: "용 사냥꾼",
    desc: "드래곤 타입을 상대로 모든 능력치가 2배 증가합니다.",
    cost: 1,
    // weight: (pokemon, battle) => (hasActiveEnemyType(pokemon, battle, "드래곤") ? 300 : 10),
    // speedCheck.js(speedCalculate), damageCalculate.js에 구현
  },
  {
    id: "dragonKiller",
    name: "용살자",
    desc: "드래곤 타입 포켓몬에게 2배 데미지를 입힙니다.",
    cost: 0,
    // damageCalculate.js에 구현
  },
  {
    id: "threeBearsHouse",
    name: "곰 세마리가 한 집에 있어",
    desc: "팀의 곰 포켓몬 수에 따라 모든 능력치가 증가합니다.",
    screenText: function (target) {
      return `[증강] ${target ? target.names("는") : "포켓몬은"} 팀의 곰 포켓몬 수에 따라 모든 능력치가 증가했다!`;
    },
    cost: 0,
    // isEligible: (pokemon) => isBearPokemon(pokemon) && !pokemon?.hasAugment?.("threeBearsHouse"),
    // getStat.js에 구현
  },
  {
    id: "doransBow",
    name: "도란의 활",
    desc: "공격 + 50, 특공 + 50, 스피드 + 50",
    cost: 3,
    // getStat.js에 구현
  },
  {
    id: "doransHelm",
    name: "도란의 투구",
    desc: "방어 + 100, 특방 + 100, 체력 + 100",
    cost: 2,
    onApply: function (pokemon) {
      if (pokemon && !pokemon._doransHelmHpApplied && typeof pokemon.hp === "number" && pokemon.hp > 0) {
        pokemon._doransHelmHpApplied = true;
        pokemon.hp = Math.min(pokemon.maxHp, pokemon.hp + 100);
      }
    },
    // hpCalculate.js, getStat.js에 구현
  },
  {
    id: "gamblingAddict",
    name: "도박 중독",
    desc: "도박과 관련된 증강이 추가로 나오게 됩니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
  },
  {
    id: "thunderBreathing",
    name: "번개의 호흡",
    desc: "전기타입 베기 기술의 위력이 1.5배 증가합니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
  },
  {
    id: "breathingOfTheSun",
    name: "해의 호흡",
    desc: "기술 중 하나를 원무와 교체합니다.\n위력 100의 불꽃 타입 베기 기술이며, 공격과 특수공격 중 높은 쪽을 사용합니다. 기술을 사용할 때마다 위력이 10 증가합니다.",
    cost: 2,
  },
  {
    id: "waltzFlash",
    name: "원무일섬",
    desc: "불꽃타입 베기 기술을 사용한 턴 스피드가 2배가 됩니다.",
    cost: 2,
  },
  {
    id: "praiseTheSun",
    name: "태양 만세",
    desc: "해당 포켓몬의 최대 HP가 1.5배 증가합니다.\n상대가 화상 데미지를 입었을 경우 해당 수치만큼 체력을 회복합니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
    onApply: function (pokemon) {
      if (pokemon && !pokemon._praiseTheSunHpApplied && typeof pokemon.hp === "number" && pokemon.hp > 0) {
        pokemon._praiseTheSunHpApplied = true;
        pokemon.hp = Math.min(pokemon.maxHp, Math.round(pokemon.hp * 1.5));
      }
    },
  },
  {
    id: "sunBreathing",
    name: "태양신에게 바치는 춤",
    desc: "상대에게 중첩하여 화상을 걸 수 있습니다.\n화상은 중첩될수록 데미지가 강해지며\n추가로 적에게 치유 감소 효과를 부여합니다.",
    cost: 1,
  },
  {
    id: "symphonyFor100Metronomes",
    name: "100개의 메트로놈을 위한 교향시",
    desc: "메트로놈의 스택이 초기화되지 않습니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
  },
  {
    id: "reverseCursedTechnique",
    name: "반전술식",
    skillName: "반전술식",
    desc: "기술 중 하나를 반전술식과 교체합니다.\n체력을 반전시켜 최대 HP에서 현재 HP를 뺀 수치가 됩니다. 현재 체력이 절반 이상이면 실패합니다.",
    cost: 1,
  },
  {
    id: "ekzahar",
    name: "빙결용윤 에크하자르",
    desc: "상대를 중첩하여 얼릴 수 있습니다. 중첩 시 빙결 지속 턴이 누적하여 증가합니다.",
    synergy: true,
    isRandom: false,
    weight: "-",
  },
  ...["smallCuteCreature", "smallCuteCreature2", "smallCuteCreature3"].map((id, idx, arr) => ({
    id,
    name: "먼가 작고 귀여운 녀석",
    desc: "먼가 작고 귀여운 녀석입니다.\n별건 없고 귀엽습니다.",
    cost: 0,
    ...(idx > 0 ? { unlockCondition: `시너지 내 다른 증강 ${idx}개 보유 시 등장` } : {}),
    isEligible: (pokemon) => (idx > 0 ? Boolean(pokemon?.hasAugment?.(arr[idx - 1])) : true),
  })),
  {
    id: "meteor",
    name: "메테오",
    type: "바위",
    category: "all",
    isSerial: true,
    cost: 3,
  },
  {
    id: "heartOfWinter",
    name: "혹한의 심장",
    desc: "모든 아군 포켓몬이 상태이상에 면역이 됩니다.",
    cost: "-",
    buf: true,
    permanent: true,
  },
  {
    id: "jeodolMaengjin",
    name: "저돌맹진",
    type: "격투",
    category: "all",
  },
  {
    id: "annoyingDog",
    name: "짜증나는 개",
    desc: "화면에 짜증나는 개가 나타납니다.\n딱히 특별한 효과는 없습니다.",
    cost: 10,
    unlockCondition: "시너지 내 다른 두 증강 보유 시 등장",
    isEligible: (pokemon) => Boolean(pokemon?.hasAugment?.("strongestAttackFirst") && pokemon?.hasAugment?.("butItRefused")),
    // BattleScreen.js에 구현
  },
  {
    id: "nothingHappened",
    name: "아무일도 없었다...!",
    statusName: function (pokemon) {
      const used = Boolean(pokemon?.agument?.nothingHappenedUsed);
      return `${this.name} (${used ? "사용됨" : "사용 가능"})`;
    },
    desc: "기절할 데미지를 받을 때 한번 HP 1로 버팁니다.",
    cost: 1,
    // PokemonGetDamage.js에 구현
  },
  {
    id: "revivePiece",
    name: "기력의 조각",
    desc: "기절한 포켓몬의 HP를 절반 회복하고 부활시킵니다.",
    screenText: function (target) {
      return `[증강] ${target?.name || "포켓몬"}에게 기력의 조각을 사용했다!`;
    },
    logModalText: function (target) {
      return josa(`${target?.name || "포켓몬"}#{이} HP를 절반 회복하고 부활했습니다.`);
    },
    statusModalText: function (pokemon) {
      return josa(`${pokemon?.name || "포켓몬"}#{이} HP를 절반 회복하고 부활했습니다.`);
    },
    cost: "-",
    weight: 70,
    isEligible: (pokemon) => Boolean(pokemon && (pokemon.faint || pokemon.hp <= 0)),
    onApply: function (pokemon, battle, options) {
      pokemon.handleResurrection(battle, 0.5, options?.enqueue, options);
    },
  },
  {
    id: "maxRevive",
    name: "기력의 덩어리",
    desc: "기절한 포켓몬의 HP를 전부 회복하고 부활시킵니다.",
    screenText: function (target) {
      return `[증강] ${target?.name || "포켓몬"}에게 기력의 덩어리를 사용했다!`;
    },
    logModalText: function (target) {
      return josa(`${target?.name || "포켓몬"}#{이} HP를 최대로 회복하고 부활했습니다.`);
    },
    statusModalText: function (pokemon) {
      return josa(`${pokemon?.name || "포켓몬"}#{이} HP를 최대로 회복하고 부활했습니다.`);
    },
    cost: "-",
    weight: 50,
    isEligible: (pokemon) => Boolean(pokemon && (pokemon.faint || pokemon.hp <= 0)),
    onApply: function (pokemon, battle, options) {
      pokemon.handleResurrection(battle, 1.0, options?.enqueue, options);
    },
  },
  {
    id: "fullRestore",
    name: "회복약",
    desc: "해당 포켓몬의 HP를 모두 회복하고 모든 상태이상을 치료합니다.",
    screenText: function (target) {
      return josa(`[증강] ${target?.name || "포켓몬"}#{은} 회복약으로 건강해졌다!`);
    },
    logModalText: function (target) {
      return josa(`${target?.name || "포켓몬"}#{이} 체력과 상태이상을 모두 회복했습니다.`);
    },
    statusModalText: function (pokemon) {
      return josa(`${pokemon?.name || "포켓몬"}#{이} 체력과 상태이상을 모두 회복했습니다.`);
    },
    cost: "-",
    isEligible: (pokemon) => {
      if (!pokemon || pokemon.faint || pokemon.hp <= 0) return false;
      const maxHp = pokemon.maxHp;
      const isLowHp = pokemon.hp <= maxHp * 0.5;
      const hasAilment = Boolean(pokemon.ailment && Object.values(pokemon.ailment).some((v) => v !== null));
      return isLowHp || hasAilment;
    },
    onApply: function (pokemon) {
      if (!pokemon) return;
      pokemon.hp = pokemon.maxHp;
      pokemon.resetAilment();
      pokemon.tempStatus.confuse = null;
    },
  },
  {
    id: "oneDollar",
    name: "Give me a One Dollar!",
    desc: "1달러를 획득합니다.",
    selDesc: function () {
      const amount = getUsdKrwRate();
      return `소지금을 ${amount}원 획득합니다.`;
    },
    screenText: function (target, prevPokeName, options) {
      const amount = options && options.gainedMoney !== undefined ? options.gainedMoney : this.gainedMoney !== undefined ? this.gainedMoney : getUsdKrwRate();
      return `[증강 Give me a One Dollar!] 소지금을 ${amount}원 획득했다!`;
    },
    logModalText: function (target, prevPokeName, options) {
      const amount = options && options.gainedMoney !== undefined ? options.gainedMoney : this.gainedMoney !== undefined ? this.gainedMoney : getUsdKrwRate();
      return `소지금을 ${amount}원 획득했다!`;
    },
    cost: "-",
    noCarryover: true,
    noFirst: true,
    onApply: function (pokemon, battle, options) {
      const amount = getUsdKrwRate();
      this.gainedMoney = amount;
      if (options && typeof options === "object") {
        options.gainedMoney = amount;
      }
      battle.addMoney(amount);
    },
  },
  // 단발 고위력기 자유 선택 증강
  {
    id: "oneHitWonder",
    name: "원 히트 원더",
    desc: "해당 포켓몬의 기술 중 하나를 위력 500의 강력한 공격기로 교체합니다.\n한번 사용 후 원래 기술로 되돌아갑니다.",
    screenText: function (target, prevPokeName, options) {
      const prevSkillName = options?.replacedSkillName || this?.replacedSkillName || "기존 기술";
      const nextSkillName = options?.selectedSkillName || this?.selectedSkillName || "단발 고위력기";
      const names = target?.names ? target.names("는") : "포켓몬은";
      return josa(`[증강] ${names} ${prevSkillName}#{을} ${nextSkillName}#{으로} 강화했다!`);
    },
    logModalText: function (target, prevPokeName, options) {
      const prevSkillName = options?.replacedSkillName || this?.replacedSkillName || "기존 기술";
      const nextSkillName = options?.selectedSkillName || this?.selectedSkillName || "단발 고위력기";
      const names = target?.names ? target.names("는") : "포켓몬은";
      return josa(`${names} ${prevSkillName}#{을} ${nextSkillName}#{으로} 강화했다!`);
    },
    statusModalText: function (pokemon, battle, options) {
      const augOnPoke = pokemon?.augments?.find((a) => a && a.id === "oneHitWonder");
      const prevSkillName = options?.replacedSkillName || this?.replacedSkillName || augOnPoke?.replacedSkillName;
      const nextSkillName = options?.selectedSkillName || this?.selectedSkillName || augOnPoke?.selectedSkillName;
      if (prevSkillName && nextSkillName) {
        return josa(`${prevSkillName}#{을} ${nextSkillName}#{으로} 강화했습니다.\n한번 사용 후 원래 기술로 되돌아갑니다.`);
      }
      return this.desc;
    },
    cost: 3,
    isEligible: (pokemon) => Boolean(pokemon?.hasOnceSpecialAttackSlot?.()),
    onApply: function (pokemon, battle, options) {
      if (!pokemon?.skill || options?.onceSpecialAttackUsed || this?.onceSpecialAttackUsed) return;
      const slot = Number(options?.replaceSlot || options?.chosenSlot || this?.replacedSlot) || 4;
      const prevSkill = pokemon.skill[slot];
      const nextSkillName = options?.selectedSkillName || this?.selectedSkillName;
      if (!prevSkill || !nextSkillName || !pokemon.canApplyOnceSpecialAttack?.(slot)) return;
      const prevSkillName = options?.replacedSkillName || prevSkill?.name || "기존 기술";
      const prevPp = pokemon.pp?.[slot];

      this.replacedSlot = slot;
      this.replacedSkillName = prevSkillName;
      this.selectedSkillName = nextSkillName;
      const augOnPoke = pokemon.augments?.find((a) => a && a.id === "oneHitWonder");
      if (augOnPoke) {
        augOnPoke.replacedSlot = slot;
        augOnPoke.replacedSkillName = prevSkillName;
        augOnPoke.selectedSkillName = nextSkillName;
      }

      pokemon.replaceSkill(slot, nextSkillName, {
        onceSpecialAttackAugmentId: "oneHitWonder",
        baseSkillSnapshot: { ...prevSkill },
        prevPpSnapshot: typeof prevPp === "number" ? prevPp : prevSkill.pp,
      });
    },
  },
  {
    id: "thunderclapAndFlashGodspeed",
    name: "벽력일섬 「신속」",
    desc: "전기타입 베기 기술의 위력이 1.5배, 우선도가 1 증가합니다.",
    cost: 3,
    unlockCondition: "벽력일섬 보유 시 등장",
    isEligible: (pokemon) => Boolean(pokemon?.hasSkill?.("벽력일섬")),
    // speedCheck.js(priCalculate), damageCalculate.js에 구현
  },
];
