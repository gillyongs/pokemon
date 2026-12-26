/**
 * [1회용 강화 기술 증강 모듈]
 * - 기술 슬롯 중 하나를 강력한 1회용 기술로 교체하고, 1회 사용 후 원래 기술/PP로 자동 복구(service/skillUse.js)
 * - ONCE_SPECIAL_ATTACK_SKILL_MAP은 ONCE_SPECIAL_ATTACK_AUGMENTS에서 자동 파생
 */
import { josa } from "josa";
import { getHalfStatWeight, isPhysicalPokemon, isSpecialPokemon } from "../util/augmentUtils";
import skillList from "../../Skill/skillList";

// 1회용 강화 기술 증강 공통 생성기 (name 필수, skillName 미입력 시 name 공백 제거값 사용)
const createOnceSpecialAttackAugment = ({ id, name, skillName, type, category = "atk", isSerial = false, cost = 2, weight: customWeight = null, skillDesc = null, desc = null, unlockCondition = null, isEligible: customIsEligible = null, excludeFromOneHitWonder = false }) => {
  const resolvedSkillName = skillName || String(name || "").replace(/\s+/g, "");
  const categoryKor = isSerial ? "연속기" : category === "all" ? "공격기" : category === "natk" || category === "buf" ? "변화기" : category === "atk" ? "물리기" : "특수기";
  const skillDescSuffix = skillDesc ? `\n${skillDesc}` : "";
  const resolvedUnlockCondition = unlockCondition ?? (typeof customIsEligible === "function" ? null : category === "atk" ? "물리형 포켓몬에게만 등장" : category === "catk" ? "특수형 포켓몬에게만 등장" : null);
  const defaultDesc = !isSerial && !excludeFromOneHitWonder && category !== "buf" && category !== "natk" ? `해당 포켓몬의 기술 중 하나를 위력 500의 강력한 ${type}타입 ${categoryKor}로 강화합니다.${skillDescSuffix}\n한번 사용 후 원래 기술로 되돌아갑니다.` : `해당 포켓몬의 기술 중 하나를 강력한 ${type}타입 ${categoryKor}와 교체합니다.${skillDescSuffix}\n한번 사용 후 원래 기술로 되돌아갑니다.`;
  return {
    id,
    name,
    replaceSkillName: resolvedSkillName,
    ...(excludeFromOneHitWonder ? { excludeFromOneHitWonder: true } : {}),
    ...(resolvedUnlockCondition ? { unlockCondition: resolvedUnlockCondition } : {}),
    desc: desc || defaultDesc,
    screenText: function (target, prevPokeName, options) {
      const prevSkillName = options?.replacedSkillName || this?.replacedSkillName || "기존 기술";
      const names = target?.names ? target.names("는") : "포켓몬은";
      return josa(`[증강] ${names} ${prevSkillName}#{을} ${resolvedSkillName}#{으로} 강화했다!`);
    },
    logModalText: function (target, prevPokeName, options) {
      const prevSkillName = options?.replacedSkillName || this?.replacedSkillName || "기존 기술";
      const names = target?.names ? target.names("는") : "포켓몬은";
      return josa(`${names} ${prevSkillName}#{을} ${resolvedSkillName}#{으로} 강화했다!`);
    },
    statusModalText: function (pokemon, battle, options) {
      const augOnPoke = pokemon?.augments?.find((a) => a && a.id === id);
      const prevSkillName = options?.replacedSkillName || this?.replacedSkillName || augOnPoke?.replacedSkillName;
      if (prevSkillName) {
        return josa(`${prevSkillName}#{을} ${resolvedSkillName}#{으로} 강화했습니다.${skillDescSuffix}\n한번 사용 후 원래 기술로 되돌아갑니다.`);
      }
      return this.desc;
    },
    cost,
    weight:
      customWeight ||
      ((pokemon) => {
        if (category === "buf" || category === "natk") return 50;
        if (pokemon?.type1 === type || pokemon?.type2 === type) return 120;
        return 10;
      }),
    isEligible: (pokemon) => {
      const matchesCategory = typeof customIsEligible === "function" ? customIsEligible(pokemon) : category === "all" ? true : category === "atk" ? isPhysicalPokemon(pokemon) : isSpecialPokemon(pokemon);
      return matchesCategory && !pokemon.hasSkill(resolvedSkillName) && Boolean(pokemon?.hasOnceSpecialAttackSlot?.());
    },
    onApply: function (pokemon, battle, options) {
      if (!pokemon?.skill || options?.onceSpecialAttackUsed || options?.tigerSlashUsed || this?.onceSpecialAttackUsed || this?.tigerSlashUsed) return;
      const slot = Number(options?.replaceSlot || options?.chosenSlot || this?.replacedSlot) || 4;
      const prevSkill = pokemon.skill[slot];
      if (!prevSkill || !pokemon.canApplyOnceSpecialAttack?.(slot)) return;
      const prevSkillName = options?.replacedSkillName || prevSkill?.name || "기존 기술";
      const prevPp = pokemon.pp?.[slot];

      this.replacedSlot = slot;
      this.replacedSkillName = prevSkillName;
      const augOnPoke = pokemon.augments?.find((a) => a && a.id === id);
      if (augOnPoke) {
        augOnPoke.replacedSlot = slot;
        augOnPoke.replacedSkillName = prevSkillName;
      }

      pokemon.replaceSkill(slot, resolvedSkillName, {
        onceSpecialAttackAugmentId: id,
        baseSkillSnapshot: { ...prevSkill },
        prevPpSnapshot: typeof prevPp === "number" ? prevPp : prevSkill.pp,
      });
    },
  };
};

export const ONCE_SPECIAL_ATTACK_AUGMENTS = [
  // 단발 화력 기술 (기본 코스트 2)
  // createOnceSpecialAttackAugment({ id: "tigerSlash", name: '"호랭이를 잡을라 그랬으믄! 느그도 잡아먹힐 각오를 했어야제!"', skillName: "초절맹호살격난참", type: "격투", category: "all" }),
  createOnceSpecialAttackAugment({ id: "bitterTasteOfFear", name: "공포의쓴맛", type: "격투", category: "all" }),
  createOnceSpecialAttackAugment({ id: "unlimitedVoid", name: "무량공처", type: "에스퍼", category: "all" }),
  createOnceSpecialAttackAugment({ id: "galaxyImpact", name: "갤럭시임팩트", type: "노말", category: "all" }),
  createOnceSpecialAttackAugment({ id: "hollowPurple", name: "허식 「무라사키」", skillName: "무라사키", type: "고스트", category: "all" }),
  createOnceSpecialAttackAugment({ id: "honoikazuchi", name: "화뢰신", type: "전기", category: "all", desc: "해당 포켓몬의 기술 중 하나를 위력 500의 강력한 전기타입 베기 기술로 강화합니다.\n한번 사용 후 원래 기술로 되돌아갑니다." }),
  createOnceSpecialAttackAugment({ id: "finituraFettuccia", name: "피니투라 페투치아", type: "페어리", category: "all" }),
  createOnceSpecialAttackAugment({ id: "centipedeDance", name: "백족사복", type: "벌레", category: "all" }),
  createOnceSpecialAttackAugment({ id: "birdMissile", name: "한번만 버드 미사일을 쏘게 해줘!", skillName: "버드미사일", type: "비행", category: "all" }),
  createOnceSpecialAttackAugment({
    id: "cheongcheonDaejeong",
    name: "청천대정",
    type: "격투",
    category: "all",
    desc: "해당 포켓몬의 기술 중 하나를 위력 300의 강력한 격투타입 공격기와 교체합니다. 상대의 능력 변화에 관계없이 데미지를 줍니다. (우선도 +1)\n한번 사용 후 원래 기술로 되돌아갑니다.",
    skillDesc: "상대의 능력 변화에 관계없이 데미지를 줍니다. (우선도 +1)",
  }),
  createOnceSpecialAttackAugment({ id: "cheonmaDeathBeam", name: "천마 데스빔", type: "악", category: "all" }),
  createOnceSpecialAttackAugment({ id: "dragonSnivel", name: "용의콧물", type: "드래곤", category: "all" }),
  createOnceSpecialAttackAugment({ id: "cocytusBreath", name: "썰렁포", type: "얼음", category: "all" }),
  createOnceSpecialAttackAugment({ id: "manilaClam", name: "바지락조개", type: "물", category: "all" }),
  createOnceSpecialAttackAugment({ id: "tengaiShinsei", name: "천애진성", type: "바위", category: "all" }),
  createOnceSpecialAttackAugment({ id: "maehwaManrihyang", name: "매화만리향", type: "풀", category: "all" }),
  createOnceSpecialAttackAugment({ id: "greatEarthquake", name: "대지진", type: "땅", category: "all" }),
  createOnceSpecialAttackAugment({ id: "dragonSunHalo", name: "히노카미 카구라", type: "불꽃", category: "all", desc: "해당 포켓몬의 기술 중 하나를 위력 500의 강력한 불꽃타입 베기 기술로 강화합니다.\n한번 사용 후 원래 기술로 되돌아갑니다." }),
  createOnceSpecialAttackAugment({ id: "gigaDrillBreak", name: "기가 드릴 브레이크", type: "강철", category: "all" }),
  createOnceSpecialAttackAugment({ id: "venomDemon", name: "베놈 데몬", type: "독", category: "all" }),

  // 연속기
  createOnceSpecialAttackAugment({ id: "justiceRainsFromAbove", name: "하늘에서 정의가 빗발친다!", skillName: "포화", type: "불꽃", category: "all", isSerial: true, cost: 3 }),
  createOnceSpecialAttackAugment({ id: "mancheonhwau", name: "만천화우", type: "독", category: "all", isSerial: true, cost: 3, unlockCondition: "교체 가능한 기술 보유 시 등장", isEligible: () => true }),
  createOnceSpecialAttackAugment({ id: "gworenda", name: "궈렌다!!!!", skillName: "에볼루션리절트버스트", type: "강철", category: "all", isSerial: true, cost: 3, isEligible: () => true }),
  createOnceSpecialAttackAugment({ id: "chaosThunderSword", name: "카오스번개검", type: "전기", category: "all", isSerial: true, cost: 3, unlockCondition: "교체 가능한 기술 보유 시 등장" }),
  createOnceSpecialAttackAugment({ id: "worldCuttingSlash", name: "용린(龍鱗), 반발(反発), 한 쌍의 유성", skillName: "세계를가르는참격", type: "노말", category: "all", isSerial: true, cost: 3 }),
  createOnceSpecialAttackAugment({ id: "idleTransfiguration", name: "무위전변", type: "고스트", category: "all", isSerial: true, cost: 3 }),
  createOnceSpecialAttackAugment({ id: "meteor", name: "메테오", type: "바위", category: "all", isSerial: true, cost: 3 }),
  createOnceSpecialAttackAugment({ id: "hokutoHyakuretsuken", name: "북두백렬권", type: "격투", category: "all", isSerial: true, cost: 3 }),
  createOnceSpecialAttackAugment({
    id: "nibiru",
    name: "원시생명체 니비루",
    skillName: "니비루",
    type: "바위",
    category: "all",
    cost: 3,
    desc: "해당 포켓몬의 기술 중 하나를 위력 300의 강력한 바위타입 공격기와 교체합니다. 공격 후 상대 필드를 스텔스록 상태로 만듭니다.\n한번 사용 후 원래 기술로 되돌아갑니다.",
    skillDesc: "공격 후 상대 필드에 스텔스록을 설치합니다.",
  }),

  // 특수 효과 1회용 공격기 (원 히트 원더 제외)
  createOnceSpecialAttackAugment({
    id: "unstoppableForce",
    name: "멈출수없는힘",
    type: "바위",
    category: "all",
    cost: 3,
    desc: "해당 포켓몬의 기술 중 하나를 위력 300의 강력한 바위타입 공격기와 교체합니다. 상대를 반드시 풀죽게 만듭니다. (우선도 +1)\n한번 사용 후 원래 기술로 되돌아갑니다.",
    skillDesc: "상대를 반드시 풀죽게 만듭니다. (우선도 +1)",
    excludeFromOneHitWonder: true,
  }),
  createOnceSpecialAttackAugment({
    id: "onslaughtOfShadows",
    name: "그림자의 맹습",
    skillName: "그림자의맹습",
    type: "고스트",
    category: "all",
    cost: 3,
    skillDesc: "상대를 반드시 풀죽게 만듭니다. (우선도 +1)",
    excludeFromOneHitWonder: true,
  }),
  createOnceSpecialAttackAugment({
    id: "lapseBlue",
    name: "술식 순전 「아오」",
    skillName: "아오",
    type: "불꽃",
    category: "all",
    cost: 3,
    desc: "해당 포켓몬의 기술 중 하나를 위력 300의 강력한 불꽃타입 공격기와 교체합니다. 공격 후 아군 포켓몬과 교체합니다. (우선도 +1)\n한번 사용 후 원래 기술로 되돌아갑니다.",
    skillDesc: "공격 후 아군 포켓몬과 교체합니다. (우선도 +1)",
    excludeFromOneHitWonder: true,
  }),
  createOnceSpecialAttackAugment({
    id: "reversalRed",
    name: "술식 반전 「아카」",
    skillName: "아카",
    type: "물",
    category: "all",
    cost: 3,
    desc: "해당 포켓몬의 기술 중 하나를 위력 300의 강력한 물타입 공격기와 교체합니다. 공격 후 상대 포켓몬을 교체시킵니다. (우선도 +1)\n한번 사용 후 원래 기술로 되돌아갑니다.",
    skillDesc: "공격 후 상대 포켓몬을 교체시킵니다. (우선도 +1)",
    excludeFromOneHitWonder: true,
  }),
  createOnceSpecialAttackAugment({
    id: "reverseCursedTechnique",
    name: "반전 술식",
    skillName: "반전술식",
    type: "에스퍼",
    category: "buf",
    cost: 3,
    skillDesc: "필드 위 두 포켓몬의 HP를 반전시킵니다.",
    isEligible: () => true,
  }),
  createOnceSpecialAttackAugment({
    id: "mortalStrike",
    name: "필멸자의 일격",
    skillName: "필멸자의일격",
    type: "강철",
    category: "all",
    cost: 3,
    desc: "해당 포켓몬의 기술 중 하나를 위력 300의 강력한 강철타입 공격기와 교체합니다. 방어와 특수방어 중 높은 쪽을 사용하여 공격하며 상대를 반드시 풀죽게 만듭니다. (우선도 +1)\n한번 사용 후 원래 기술로 되돌아갑니다.",
    skillDesc: "방어와 특수방어 중 높은 쪽을 사용하여 공격하며 상대를 반드시 풀죽게 만듭니다. (우선도 +1)",
    excludeFromOneHitWonder: true,
  }),

  // 변화기 (시너지 소속)
  createOnceSpecialAttackAugment({
    id: "ryuuYoWagaTekiWoKurae",
    name: "류요 와가테키오 쿠라에!",
    skillName: "용의일격",
    type: "드래곤",
    category: "buf",
    cost: 5,
    skillDesc: "상대 필드에 용의 영혼을 소환하여 11턴 동안 66의 고정 데미지를 입힙니다.",
    isEligible: () => true,
  }),
  createOnceSpecialAttackAugment({
    id: "primordialBurst",
    name: "태초의 폭발",
    skillName: "태초의폭발",
    type: "악",
    category: "catk",
    cost: 5,
    skillDesc: "극악무도 중첩 1당 위력이 10 증가합니다.",
    unlockCondition: "극악무도 증강 보유 시 등장",
    isEligible: (pokemon) => isSpecialPokemon(pokemon) && Boolean(pokemon?.hasAugment?.("phenomenalEvil")),
  }),
  createOnceSpecialAttackAugment({
    id: "maximumDosage",
    name: "화학 물질 투여",
    skillName: "화학물질투여",
    type: "독",
    category: "buf",
    cost: 4,
    weight: getHalfStatWeight("hp"),
    skillDesc: "잃은 HP만큼 최대 HP가 증가하고 해당 수치만큼 회복하며, 3턴간 매 턴 최대 HP의 70%만큼 회복합니다.",
    isEligible: () => true,
  }),
];

// 1회용 강화 기술 증강 ID -> 기술명 매핑 (ONCE_SPECIAL_ATTACK_AUGMENTS에서 자동 파생)
export const ONCE_SPECIAL_ATTACK_SKILL_MAP = Object.fromEntries(ONCE_SPECIAL_ATTACK_AUGMENTS.filter((aug) => aug.replaceSkillName).map((aug) => [aug.id, aug.replaceSkillName]));

// 단발 고위력 공격기 기술 목록 반환 (원 히트 원더 선택 후보)
export const getSingleOnceSpecialAttackSkills = () => {
  const seen = new Set();
  return ONCE_SPECIAL_ATTACK_AUGMENTS.filter((aug) => aug.replaceSkillName && !aug.excludeFromOneHitWonder)
    .map((aug) => skillList.search(aug.replaceSkillName))
    .filter((sk) => {
      if (!sk || !sk.name || seen.has(sk.name)) return false;
      if (sk.stype !== "atk" && sk.stype !== "catk") return false;
      if (sk.feature?.serial) return false;
      seen.add(sk.name);
      return true;
    });
};

export const isOnceSpecialAttackAugment = (augId) => Boolean(augId && (ONCE_SPECIAL_ATTACK_SKILL_MAP[augId] || augId === "oneHitWonder"));
export const getOnceSpecialAttackSkillName = (augId) => ONCE_SPECIAL_ATTACK_SKILL_MAP[augId] || null;
