/**
 * [일반 증강 (etc) 공통 규칙]
 * - 별도 카테고리 태그 없음 (AugmentSelectModal의 '필터: etc'에 표시, 기본 weight 미지정 시 100 자동 부여)
 * - 개별 특이사항:
 *   - anvilStat(모루 능력치): 일반 증강 슬롯이 꽉 찼을 때(isAugmentSlotsFull)만 등장하며
 *     0번 슬롯 최상단 확정 + 본인/팀 중복 차단 예외(중복 획득 가능)
 *   - revivePiece / maxRevive: 상호 배타 그룹(동시 등장 불가), 기절한 포켓몬에게만 등장
 *   - swordAndShield / specialSwordAndShield / ksante / hhgghgg: 스탯 치환 4종 상호 배타 그룹
 *   - terastalOrb / dynamaxBand: 일반 파일에 속하지만 기믹 증강 규칙 + terastal/dynamax와 4종 상호 배타 그룹 적용
 *   - lifePartner / soulMinion: 교체 증강 보너스 전용 (isRandom: false, weight: "-")
 *   - letsPlayProperly / ampItUp: ampItUp은 letsPlayProperly 보유 + 버프 비활성 상태일 때만 등장
 */
import { abilObject, noRandomAbil } from "../../Ability";
import { josa } from "josa";
import { getHighestStatInfo } from "../../../calc/getStat";
import { isDynamaxAble } from "../../Skill/DymaxMove";
import { isTeraAble } from "../../Skill/Terastal";
import { findAugmentById } from "../util/augmentRegistry";
import { isAugmentSlotsFull } from "../augmentRules";
import { isGimmickAugmentBlocked } from "../augmentGimmick";
import { hasPokemonName, getPokemonSkills, hasAttackSkill, getAttackSkills, hasSomeAbil, hasSomeItem, isTankPokemon, isPhysicalPokemon, canPickStatSwapAugment, hasStatRatioDiff, getStatCompareDesc, canInflictBurn } from "../augmentHelpers";
import { resolveCurrentSkillName, getAnvilStatsStatusDesc, getArcaneSwordFullName, hasArcaneShadeSword, getArcaneSwordData } from "../specialMechanics";

export const NORMAL_AUGMENTS = [
  {
    id: "restAndStrike",
    name: "쉬었다 때리기",
    statusName: function (pokemon) {
      return pokemon?.tempStatus?.restAndStrikeReady ? `${this.name} (준비됨)` : this.name;
    },
    desc: "이번 턴 상대를 공격하지 않았을 경우 다음 턴 공격의 데미지가 2배가 됩니다.",
    cost: 3,
    // damageCalculate.js, turnEnd.js에 구현
  },
  {
    id: "doubleUpChance",
    name: "더블 업 찬스!",
    desc: "기술이 빗나가거나 방어에 막혔을 경우 다시 한번 공격을 실행합니다.\n해당 공격의 데미지는 2배가 됩니다.",
    cost: 0,
    isEligible: (pokemon) => hasAttackSkill(pokemon),
    // skillCheck.js, damageCalculate.js에 구현
  },
  {
    id: "childrenOfDarkness",
    name: "어둠의 자식들",
    desc: "모든 능력치가 1.5배 상승합니다.\n날씨가 쾌청상태일 경우 모든 능력치가 절반으로 감소합니다.",
    cost: 3,
    isEligible: (pokemon) => !["가뭄", "진홍빛고동", "끝의대지", "엽록소", "선파워", "선가드", "리프가드", "수확", "플라워기프트", "고대활성"].some((abil) => hasSomeAbil(pokemon, abil)),
    // getStat.js에 구현
  },
  {
    id: "fatalStrike",
    name: "치명적인 일격",
    desc: "사용한 기술이 급소에 맞았을 경우, 해당 기술은 계속 급소에 적중합니다.",
    cost: 0,
    isEligible: (pokemon) => hasAttackSkill(pokemon),
    // skillUse.js 및 damageCalculate.js에 구현
  },
  {
    id: "focusOne",
    name: "한놈만",
    desc: "맨 처음 공격한 상대에게 2배의 데미지를 입힙니다. 그 외에 상대에겐 0.8배의 데미지를 입힙니다.",
    cost: 3,
    isEligible: (pokemon) => hasAttackSkill(pokemon),
    statusModalText: function (pokemon) {
      const targetName = pokemon.focusOneTarget;
      if (targetName) {
        return `${this.desc}\n(현재 타깃 대상: ${targetName})`;
      }
      return this.desc;
    },
    // damageCalculate.js 및 skillUse.js에 구현
  },
  {
    id: "noUnfairMiss",
    name: "억까 방지",
    desc: "명중률이 80% 이상인 기술이 절대 빗나가지 않습니다.",
    cost: 0,
    //명중률이 80~99인 기술이 존재할 때만 등장
    isEligible: (pokemon) => getPokemonSkills(pokemon).some((sk) => typeof sk?.accur === "number" && sk.accur >= 80 && sk.accur <= 99),
    // accuracyCalculate.js에 구현
  },
  {
    id: "letsExplodeTogether",
    name: "함께 폭사하자",
    desc: "상대의 공격으로 기절했을 때, 공격받기 전 남은 HP만큼 상대에게 데미지를 줍니다",
    cost: 1,
    isEligible: (pokemon) => !hasSomeAbil(pokemon, "내용물분출") && !hasSomeItem(pokemon, "기합의띠"),
    // damage.js에 구현
  },
  {
    id: "choiceAndFocus",
    name: "선택과 집중",
    desc: "선택한 공격기의 위력이 2배가 됩니다.\n다른 기술의 위력은 0.5배로 감소합니다.",
    cost: 3,
    isEligible: (pokemon) => !pokemon?.hasAugment?.("choiceAndFocus") && hasAttackSkill(pokemon),
    screenText: function (target, prevPokeName, options) {
      const skillName = options?.chosenSkillName || this?.chosenSkillName || target?.choiceAndFocusSkillName;
      return skillName ? `[증강] ${skillName}의 위력이 증가하였다!` : "[증강] 선택한 기술의 위력이 증가하였다!";
    },
    logModalText: function (target, prevPokeName, options) {
      const skillName = options?.chosenSkillName || this?.chosenSkillName || target?.choiceAndFocusSkillName;
      return skillName ? `${skillName}의 위력이 증가하였다!` : "기술의 위력이 증가하였다!";
    },
    statusModalText: function (pokemon, battle, options) {
      const skillName = options?.chosenSkillName || this?.chosenSkillName || pokemon?.choiceAndFocusSkillName;
      return skillName ? `${skillName}의 위력이 증가하였습니다.\n다른 기술의 위력은 0.5배로 감소합니다.` : "선택한 공격기의 위력이 2배가 됩니다.\n다른 기술의 위력은 0.5배로 감소합니다.";
    },
    onApply: function (pokemon, battle, options) {
      if (!pokemon?.skill) return;
      const rawChosenSkillName = options?.chosenSkillName || options?.choiceAndFocusSkillName || options?.replacedSkillName;
      const chosenSkillName = resolveCurrentSkillName(pokemon, rawChosenSkillName);
      let slot = Number(options?.chosenSlot || options?.replaceSlot);
      if (!slot && chosenSkillName) {
        slot = [1, 2, 3, 4].find((s) => pokemon.skill[s]?.name === chosenSkillName);
      }
      if (!slot) {
        slot = [1, 2, 3, 4].find((s) => pokemon.skill[s] && (pokemon.skill[s].stype === "atk" || pokemon.skill[s].stype === "catk"));
      }
      const targetSkill = pokemon.skill[slot];
      const finalSkillName = targetSkill?.name || chosenSkillName || "공격기";
      this.chosenSkillName = finalSkillName;
      this.chosenSlot = slot;
      pokemon.choiceAndFocusSkillName = finalSkillName;
      pokemon.choiceAndFocusSlot = slot;
      if (options && typeof options === "object") {
        options.chosenSkillName = finalSkillName;
        options.chosenSlot = slot;
      }
    },
  },
  {
    id: "zeroSumGame",
    name: "제로섬게임",
    desc: "랜덤한 기술 하나의 위력이 2배가 됩니다.\n다른 기술 하나의 위력이 0.5배가 됩니다.",
    cost: 0,
    unlockCondition: "공격 기술을 2개 이상 보유 시 등장",
    isEligible: (pokemon) => !pokemon?.hasAugment?.("zeroSumGame") && getAttackSkills(pokemon).length >= 2,
    screenText: function (target, prevPokeName, options) {
      const buff = options?.zeroSumBuffSkillName || this?.zeroSumBuffSkillName || target?.zeroSumBuffSkillName;
      const nerf = options?.zeroSumNerfSkillName || this?.zeroSumNerfSkillName || target?.zeroSumNerfSkillName;
      if (buff && nerf) {
        return `[증강] ${buff}의 위력이 2배, ${nerf}의 위력이 0.5배가 되었다!`;
      }
      return "[증강] 제로섬게임의 효과가 적용되었다!";
    },
    logModalText: function (target, prevPokeName, options) {
      const buff = options?.zeroSumBuffSkillName || this?.zeroSumBuffSkillName || target?.zeroSumBuffSkillName;
      const nerf = options?.zeroSumNerfSkillName || this?.zeroSumNerfSkillName || target?.zeroSumNerfSkillName;
      if (buff && nerf) {
        return `${buff}의 위력이 2배, ${nerf}의 위력이 0.5배가 되었다!`;
      }
      return "랜덤한 기술 하나의 위력이 2배, 다른 기술 하나의 위력이 0.5배가 되었다!";
    },
    statusModalText: function (pokemon, battle, options) {
      const buff = options?.zeroSumBuffSkillName || this?.zeroSumBuffSkillName || pokemon?.zeroSumBuffSkillName;
      const nerf = options?.zeroSumNerfSkillName || this?.zeroSumNerfSkillName || pokemon?.zeroSumNerfSkillName;
      if (buff && nerf) {
        return `${buff}의 위력이 2배가 됩니다.\n${nerf}의 위력은 0.5배로 감소합니다.`;
      }
      return "랜덤한 기술 하나의 위력이 2배가 됩니다.\n다른 기술 하나의 위력이 0.5배가 됩니다.";
    },
    onApply: function (pokemon, battle, options) {
      if (!pokemon?.skill) return;
      let buffSkillName = resolveCurrentSkillName(pokemon, options?.zeroSumBuffSkillName);
      let nerfSkillName = resolveCurrentSkillName(pokemon, options?.zeroSumNerfSkillName);

      if (!buffSkillName || !nerfSkillName) {
        const attackSkills = getAttackSkills(pokemon);
        if (attackSkills.length >= 2) {
          const shuffled = [...attackSkills].sort(() => Math.random() - 0.5);
          buffSkillName = shuffled[0].name;
          nerfSkillName = shuffled[1].name;
        } else if (attackSkills.length === 1) {
          buffSkillName = attackSkills[0].name;
        }
      }

      this.zeroSumBuffSkillName = buffSkillName;
      this.zeroSumNerfSkillName = nerfSkillName;
      pokemon.zeroSumBuffSkillName = buffSkillName;
      pokemon.zeroSumNerfSkillName = nerfSkillName;
      if (options && typeof options === "object") {
        options.zeroSumBuffSkillName = buffSkillName;
        options.zeroSumNerfSkillName = nerfSkillName;
      }
    },
  },
  {
    id: "allInDefense",
    name: "아픈 건 싫으니까 방어력에 올인하려고 합니다.",
    desc: "공격과 특수공격, 스피드가 절반이 됩니다.\n방어와 특수방어가 2배가 됩니다.",
    cost: 2,
    isEligible: (pokemon) => isTankPokemon(pokemon),
    // getStat.js에 구현
  },
  {
    id: "rudePureLove",
    name: "무례하긴, 순애야.",
    desc: "모든 능력치가 1.3배 증가하는 영구적인 버프를 얻습니다. 해당 포켓몬은 엔트리에서 교체할 수 없습니다.",
    cost: "-",
    isEligible: (pokemon, battle) => {
      if (battle?.teamOption !== "트레이드") return false;
      return !battle.hasAugmentOnTeam?.(pokemon, "jinanSangae");
    },
    onApply: function (pokemon, battle, options) {
      if (!pokemon) return;
      const buffAug = findAugmentById("jinanSangae");
      pokemon.applyAugment(buffAug, battle, options);
    },
  },
  {
    id: "jinanSangae",
    name: "진안상애",
    desc: "모든 능력치가 1.3배 증가합니다.\n해당 포켓몬은 엔트리에서 교체할 수 없습니다.",
    buf: true,
    permanent: true,
    isRandom: false,
    weight: "-",
    isEligible: () => false,
  },
  {
    id: "onePunchMan",
    name: "진심 펀치",
    desc: "공격 기술의 위력이 999배 증가합니다.",
    cost: 999,
    weight: 10,
    // damageCalculate.js에 구현
  },
  {
    id: "afterYou",
    name: "뒷일은 부탁합니다.",
    desc: "해당 포켓몬이 기절하여 쓰러졌을 경우, 교체로 나온 다음 포켓몬의 모든 능력이 1랭크 상승합니다.",
    cost: 1,
    // switch.js에 구현
  },
  {
    id: "believeInMyself",
    name: "나를 믿는 내가 최강이다!",
    desc: "아군의 남은 포켓몬 수가 상대보다 적을 때, 해당 포켓몬의 모든 능력치가 2배로 증가합니다.",
    cost: 0,
    // damageCalculate.js, speedCheck.js에 구현
  },
  {
    id: "unboundChoice",
    name: "구애받지않는",
    desc: "기술 고정 효과를 받지 않습니다.",
    cost: 1,
    weight: 300,
    isEligible: (pokemon) => Boolean((pokemon?.item && pokemon.item.startsWith("구애")) || pokemon?.abil?.name === "무아지경"),
    onApply: (pokemon) => {
      if (pokemon?.tempStatus) {
        pokemon.tempStatus.onlySkill = null;
      }
    },
    // skillUse에서 스킬 고정 안되게, skillButton에서 사용할수 없다 안나오게 구현
  },
  {
    id: "grandmasChiliOil",
    name: "할머니의 고추기름",
    desc: "화상을 입힐 확률이 5배 증가합니다.\n추가로 화상 데미지가 5배 증가합니다.",
    cost: 3,
    // 적에게 화상을 입힐 수 있을때만 등장
    isEligible: (pokemon) => canInflictBurn(pokemon),
  },
  {
    id: "axeOfDespair",
    name: "데몬의 도끼",
    desc: "장착 몬스터의 공격력을 100 올린다.",
    cost: 1,
    weight: (pokemon) => (isTankPokemon(pokemon) ? 30 : 100),
    isEligible: (pokemon) => isPhysicalPokemon(pokemon),
  },
  {
    id: "powerOfKing",
    name: "그 힘이야말로 왕인 까닭이다",
    desc: "해당 포켓몬의 공격과 특수공격을 최대 500만큼 올립니다. 수치 50당 코스트가 1 증가합니다.",
    screenText: function (target, prevPokeName, options) {
      const bonus = Number(options?.kingStatBonus ?? this?.kingStatBonus ?? target?.kingStatBonus ?? 50);
      return `[증강] 공격과 특수공격을 ${bonus} 얻었다!`;
    },
    logModalText: function (target, prevPokeName, options) {
      const bonus = Number(options?.kingStatBonus ?? this?.kingStatBonus ?? target?.kingStatBonus ?? 50);
      const cost = Number(options?.kingCost ?? this?.cost ?? bonus / 50);
      return `공격과 특수공격을 ${bonus} 획득하였습니다.`;
    },
    statusModalText: function (pokemon, battle, options) {
      const bonus = Number(options?.kingStatBonus ?? this?.kingStatBonus ?? pokemon?.kingStatBonus ?? 50);
      const cost = Number(options?.kingCost ?? this?.cost ?? bonus / 50);
      return `공격과 특수공격을 ${bonus} 획득하였습니다.`;
    },
    cost: "?",
    onApply: function (pokemon, battle, options) {
      if (!pokemon) return;
      const bonus = Number(options?.kingStatBonus ?? this?.kingStatBonus ?? 50);
      const cost = Number(options?.kingCost ?? this?.cost ?? bonus / 50);
      this.kingStatBonus = bonus;
      this.cost = cost;
      pokemon.kingStatBonus = bonus;
    },
  },
  {
    id: "swordEnhance",
    name: "검 강화하기",
    desc: "검을 강화하여 강화 단계에 따라 공격과 특수공격을 획득합니다.",
    selDesc: function () {
      return "검을 강화하여 강화 단계에 따라 공격과 특수공격을 획득합니다.";
    },
    screenText: function (target, prevPokeName, options) {
      const failed = Boolean(options?.swordFailed ?? this?.swordFailed ?? target?.swordFailed);
      const level = Number(options?.swordLevel ?? this?.swordLevel ?? target?.swordLevel ?? 0);
      const bonusAtk = options?.swordBonusAtk !== undefined ? Number(options.swordBonusAtk) : this?.swordBonusAtk !== undefined ? Number(this.swordBonusAtk) : target?.swordBonusAtk !== undefined ? Number(target.swordBonusAtk) : failed ? 0 : 20 + level * 20;
      return failed ? "[증강] 강화에 실패하였다..." : `[증강] 검 강화에 성공하여 공격과 특수공격을 ${bonusAtk} 얻었다!`;
    },
    logModalText: function (target, prevPokeName, options) {
      const failed = Boolean(options?.swordFailed ?? this?.swordFailed ?? target?.swordFailed);
      const level = Number(options?.swordLevel ?? this?.swordLevel ?? target?.swordLevel ?? 0);
      const bonusAtk = options?.swordBonusAtk !== undefined ? Number(options.swordBonusAtk) : this?.swordBonusAtk !== undefined ? Number(this.swordBonusAtk) : target?.swordBonusAtk !== undefined ? Number(target.swordBonusAtk) : failed ? 0 : 20 + level * 20;
      return failed ? "강화에 실패하였다..." : `검 강화에 성공하여 공격과 특수공격을 ${bonusAtk} 얻었다!`;
    },
    statusModalText: function (pokemon, battle, options) {
      const failed = Boolean(options?.swordFailed ?? this?.swordFailed ?? pokemon?.swordFailed);
      const level = Number(options?.swordLevel ?? this?.swordLevel ?? pokemon?.swordLevel ?? 0);
      const bonusAtk = options?.swordBonusAtk !== undefined ? Number(options.swordBonusAtk) : this?.swordBonusAtk !== undefined ? Number(this.swordBonusAtk) : pokemon?.swordBonusAtk !== undefined ? Number(pokemon.swordBonusAtk) : failed ? 0 : 20 + level * 20;
      if (failed) return "강화에 실패하였습니다.";
      return `검 강화에 성공하여 공격과 특수공격을 ${bonusAtk} 획득하였습니다.`;
    },
    cost: 1,
    onApply: function (pokemon, battle, options) {
      const level = Number(options?.swordLevel ?? 0);
      const failed = Boolean(options?.swordFailed ?? false);
      const bonusAtk = options?.swordBonusAtk !== undefined ? Number(options.swordBonusAtk) : failed ? 0 : 20 + level * 20;
      const sName = options?.swordName;

      this.swordLevel = level;
      this.swordFailed = failed;
      this.swordBonusAtk = bonusAtk;
      this.swordName = sName;
      pokemon.swordLevel = level;
      pokemon.swordFailed = failed;
      pokemon.swordBonusAtk = bonusAtk;
      pokemon.swordName = sName;
    },
  },
  {
    id: "arcaneShadeSword",
    name: "아케인셰이드 투핸드소드",
    cost: 3,
    desc: "검을 원하는 주문서로 강화할 수 있습니다.\n이후 추가 강화 증강이 등장합니다.",
    screenText: function (target, prevPokeName, options) {
      const { atk, catk, speed, starBonus, name } = getArcaneSwordData(target, this, options);
      let statText = `공격 +${atk + starBonus}, 특공 +${catk + starBonus}`;
      if (speed > 0) statText += `, 스피드 +${speed}`;
      return `[증강] ${name} 강화 완료!\n(${statText})`;
    },
    logModalText: function (pokemon, battle, options) {
      const { atk, catk, speed, starBonus, name } = getArcaneSwordData(pokemon, this, options);
      let statText = `공격 +${atk + starBonus}, 특공 +${catk + starBonus}`;
      if (speed > 0) statText += `, 스피드 +${speed}`;
      return `${name}로 강화하여 ${statText}을 획득했습니다.`;
    },
    statusModalText: function (pokemon, battle, options) {
      const { atk, catk, speed, starCount, starBonus, hasSoul, cubeLines } = getArcaneSwordData(pokemon, this, options);
      let statText = `공격 +${atk + starBonus} 특공 +${catk + starBonus}`;
      if (speed > 0) statText += ` 스피드 +${speed}`;
      if (hasSoul) statText += `\n공격 +30% 특공 +30%`;
      if (cubeLines && cubeLines.length > 0) {
        statText += `\n[잠재능력]\n` + cubeLines.map((l) => l.text).join("\n");
      }
      return `${statText}`;
    },
    onApply: function (pokemon, battle, options) {
      const { successes, atk, catk, speed, starCount, hasSoul, name, cubeLines, cubeStats } = getArcaneSwordData(pokemon, this, options);

      this.name = name;
      this.shortName = name;
      this.hasGreatTuskSoul = hasSoul;
      this.arcaneStarCount = starCount;
      this.arcaneSuccessCount = successes;
      this.arcaneScrollAtk = atk;
      this.arcaneScrollCatk = catk;
      this.arcaneScrollSpeed = speed;
      this.arcaneSwordName = name;

      pokemon.hasGreatTuskSoul = hasSoul;
      pokemon.arcaneStarCount = starCount;
      pokemon.arcaneSuccessCount = successes;
      pokemon.arcaneScrollAtk = atk;
      pokemon.arcaneScrollCatk = catk;
      pokemon.arcaneScrollSpeed = speed;
      pokemon.arcaneSwordName = name;

      const lines = cubeLines || options?.cubeLines || this.cubeLines || pokemon?.cubeLines;
      const stats = cubeStats || options?.cubeStats || this.cubeStats || pokemon?.cubeStats;
      const hasCube = Boolean(options?.hasRolledCube || this.hasRolledCube || pokemon?.hasRolledCube || (lines && lines.length > 0));

      if (lines && lines.length > 0) {
        this.cubeLines = lines;
        this.cubeStats = stats;
        this.hasRolledCube = true;
        pokemon.cubeLines = lines;
        pokemon.cubeStats = stats;
        pokemon.hasRolledCube = true;
      } else if (hasCube) {
        this.hasRolledCube = true;
        pokemon.hasRolledCube = true;
      }
    },
  },
  {
    id: "greatTuskSoul",
    name: "위대한 엄니의 소울",
    desc: "아케인셰이드 투핸드소드에 공격 +30%, 특수공격 +30% 효과를 부여합니다.",
    cost: "-",
    weight: (pokemon) => (hasArcaneShadeSword(pokemon) && !getArcaneSwordData(pokemon).hasSoul ? 300 : 0),
    isEligible: (pokemon) => hasArcaneShadeSword(pokemon) && !getArcaneSwordData(pokemon).hasSoul,
    screenText: function (target) {
      return `[증강] ${target?.name}의 검에 위대한 엄니의 소울이 깃들었다!`;
    },
    logModalText: function (pokemon) {
      return "검에 위대한 엄니의 소울을 부여하여 공격과 특수공격을 30% 증가시킵니다.";
    },
    onApply: function (pokemon, battle, options) {
      const { swordAug, successes, starCount } = getArcaneSwordData(pokemon, this, options);
      const newName = getArcaneSwordFullName({ starCount, hasSoul: true, scrollCount: successes });

      pokemon.hasGreatTuskSoul = true;
      pokemon.arcaneSwordName = newName;

      if (swordAug && typeof swordAug === "object") {
        swordAug.name = newName;
        swordAug.shortName = newName;
        swordAug.hasGreatTuskSoul = true;
        swordAug.arcaneSwordName = newName;
      }
    },
  },
  {
    id: "starforce",
    name: "스타포스",
    desc: "별의 힘으로 아케인셰이드 투핸드소드를 강화합니다.",
    cost: "-",
    weight: (pokemon) => {
      if (!hasArcaneShadeSword(pokemon)) return 0;
      const { starCount } = getArcaneSwordData(pokemon);
      if (starCount >= 25) return 0;
      return Math.max((10 - starCount) * 20, 0) + 10;
    },
    isEligible: (pokemon) => hasArcaneShadeSword(pokemon) && getArcaneSwordData(pokemon).starCount < 25,
    screenText: function (target, prevPokeName, options) {
      const { starCount } = getArcaneSwordData(target, this, options);
      return `[증강] ${target?.name}의 검이 [★${starCount}]성으로 강화되었다!`;
    },
    logModalText: function (pokemon, battle, options) {
      const { starCount } = getArcaneSwordData(pokemon, this, options);
      return `스타포스 강화를 통해 검을 [★${starCount}]성으로 강화했습니다. (공격 +${starCount * 10}, 특수공격 +${starCount * 10})`;
    },
    onApply: function (pokemon, battle, options) {
      const { swordAug, starCount, name } = getArcaneSwordData(pokemon, this, options);

      pokemon.arcaneStarCount = starCount;
      pokemon.arcaneSwordName = name;

      if (swordAug && typeof swordAug === "object") {
        swordAug.name = name;
        swordAug.shortName = name;
        swordAug.arcaneStarCount = starCount;
        swordAug.arcaneSwordName = name;
      }
    },
  },
  {
    id: "cleanSlateScroll",
    name: "순백의 주문서",
    desc: function (pokemon) {
      if (!pokemon || !hasArcaneShadeSword(pokemon)) {
        return "아케인셰이드 투핸드소드의 주문서 적용 실패로 차감된 업그레이드 가능 횟수를 회복시킵니다. 이후 다시 강화를 진행할 수 있습니다.";
      }
      const { name, failCount } = getArcaneSwordData(pokemon);
      return `${name}의 주문서 적용 실패로 차감된 업그레이드 가능 횟수 ${failCount}회를 회복시킵니다. 이후 다시 강화를 진행할 수 있습니다.`;
    },
    cost: "-",
    weight: (pokemon) => {
      if (!hasArcaneShadeSword(pokemon)) return 0;
      const { failCount } = getArcaneSwordData(pokemon);
      return failCount * 20;
    },
    isEligible: (pokemon) => hasArcaneShadeSword(pokemon) && getArcaneSwordData(pokemon).failCount > 0,
    screenText: function (target, prevPokeName, options) {
      const { atk, catk, speed, starBonus, name } = getArcaneSwordData(target, this, options);
      let statText = `공격 +${atk + starBonus}, 특공 +${catk + starBonus}`;
      if (speed > 0) statText += `, 스피드 +${speed}`;
      return `[증강] ${name} 강화 완료!\n(${statText})`;
    },
    logModalText: function (pokemon, battle, options) {
      const { name } = getArcaneSwordData(pokemon, this, options);
      return `순백의 주문서로 재강화를 진행하여 ${name}을 완성했습니다.`;
    },
    onApply: function (pokemon, battle, options) {
      const { swordAug, successes, atk, catk, speed, name } = getArcaneSwordData(pokemon, this, options);

      pokemon.arcaneSuccessCount = successes;
      pokemon.arcaneScrollAtk = atk;
      pokemon.arcaneScrollCatk = catk;
      pokemon.arcaneScrollSpeed = speed;
      pokemon.arcaneSwordName = name;

      if (swordAug && typeof swordAug === "object") {
        swordAug.name = name;
        swordAug.shortName = name;
        swordAug.arcaneSuccessCount = successes;
        swordAug.arcaneScrollAtk = atk;
        swordAug.arcaneScrollCatk = catk;
        swordAug.arcaneScrollSpeed = speed;
        swordAug.arcaneSwordName = name;
      }
    },
  },
  {
    id: "cube",
    name: "큐브",
    desc: "장비 아이템의 잠재능력을 새롭게 설정시켜주는 신비한 큐브를 10개 획득합니다.",
    cost: "-",
    weight: (pokemon) => {
      if (!hasArcaneShadeSword(pokemon)) return 0;
      const hasLines = pokemon?.cubeLines?.length > 0 || Boolean(pokemon?.hasRolledCube);
      return hasLines ? 30 : 150;
    },
    isEligible: (pokemon) => hasArcaneShadeSword(pokemon),
    screenText: `[증강] 신비한 큐브를 사용하여 검의 잠재능력을 부여하였다!`,
    logModalText: `신비한 큐브를 사용하여 검에 잠재능력을 부여했습니다.`,
    onApply: function (pokemon, battle, options) {
      const { swordAug } = getArcaneSwordData(pokemon, this, options);
      const lines = options?.cubeLines || [];
      const stats = options?.cubeStats || pokemon.cubeStats;

      pokemon.cubeLines = lines;
      pokemon.cubeStats = stats;
      pokemon.hasRolledCube = true;

      if (swordAug && typeof swordAug === "object") {
        swordAug.cubeLines = lines;
        swordAug.cubeStats = stats;
        swordAug.hasRolledCube = true;
      }
    },
  },
  {
    id: "nullifyGetto",
    name: "이 공격 무효일세",
    desc: "해당 포켓몬에게 무효 타입을 하나 추가합니다.",
    screenText: function (target, prevPokeName, options) {
      const nullType = options?.selectedType || this?.selectedType || target?._nullifyType || "";
      const names = target ? target.names("는") : "포켓몬은";
      return `[증강] ${names} ${nullType} 타입 무효 효과를 얻었다!`;
    },
    logModalText: function (target, prevPokeName, options) {
      const nullType = options?.selectedType || this?.selectedType || target?._nullifyType || "";
      const names = target ? target.names("는") : "포켓몬은";
      return `${names} ${nullType} 타입 무효 효과를 얻었다!`;
    },
    statusModalText: function (pokemon) {
      const chosen = this?.selectedType || pokemon?._nullifyType || pokemon?.augments?.find((a) => a.id === "nullifyGetto")?.selectedType;
      return `${chosen} 타입 무효 효과를 획득하였습니다.`;
    },
    cost: 1,
    onApply: function (pokemon, battle, options) {
      this.selectedType = options?.selectedType;
    },
    // typeEffectCalculate.js에 구현
  },
  {
    id: "abilityInversion",
    name: "특성의 역전",
    desc: "기본 특성과 메가진화 특성을 교환합니다.",
    screenText: function (target) {
      return `[증강] ${target?.name}의 기본 특성과 메가진화 특성이 뒤바뀌었다!`;
    },
    cost: 0,
    weight: 300,
    // 선파워 리자몽Y와 예리함 엘레이드
    isEligible: (pokemon) => {
      const isCharizardY = (hasPokemonName(pokemon, "리자몽") || pokemon?.sampleName?.includes("리자몽")) && pokemon?.item === "리자몽나이트Y";
      const isGallade = (hasPokemonName(pokemon, "엘레이드") || pokemon?.sampleName?.includes("엘레이드")) && pokemon?.item === "엘레이드나이트";
      return isCharizardY || isGallade;
    },
    onApply: function (pokemon) {
      if (!pokemon || !pokemon.megaData) return;
      const baseAbilName = pokemon.abil.name;
      const megaAbilName = pokemon.megaData.abil;
      pokemon.changeAbil(megaAbilName);
      pokemon.megaAbil = baseAbilName;
    },
  },
  {
    id: "anvilStat",
    name: "모루 능력치",
    desc: "누적되는 추가 능력치를 획득합니다.",
    selDesc: function () {
      return "누적되는 추가 능력치를 획득합니다.";
    },
    screenText: function (target, prevPokeName, options) {
      const statLabels = { atk: "공격", catk: "특공", def: "방어", cdef: "특방", speed: "스피드" };
      const pickedStat = options?.pickedStat || this?.pickedStat;
      const pickedAmount = options?.pickedAmount || this?.pickedAmount;
      const statLabel = statLabels[pickedStat] || "능력치";
      const pokeName = target?.name || "포켓몬";
      return pickedStat && pickedAmount ? josa(`[증강] 능력치 파편으로 ${pokeName}의 ${statLabel}#{이} ${pickedAmount} 올랐다!`) : `[증강] ${target ? target.names("는") : "포켓몬은"} 모루 능력치를 획득했다!`;
    },
    logModalText: function (target, prevPokeName, options) {
      const statLabels = { atk: "공격", catk: "특공", def: "방어", cdef: "특방", speed: "스피드" };
      const pickedStat = options?.pickedStat || this?.pickedStat;
      const pickedAmount = options?.pickedAmount || this?.pickedAmount;
      const statLabel = statLabels[pickedStat] || "능력치";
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

      const STAT_KEYS = ["atk", "catk", "def", "cdef", "speed"];
      const pickedStat = options?.pickedStat || STAT_KEYS[Math.floor(Math.random() * STAT_KEYS.length)];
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
  {
    id: "swordAndShield",
    name: "오른손엔 방패 왼손엔 검",
    desc: function (pokemon, battle) {
      return getStatCompareDesc(pokemon, "atk", "def", battle);
    },
    cost: 2,
    isEligible: (pokemon, battle) => canPickStatSwapAugment(pokemon) && isPhysicalPokemon(pokemon) && hasStatRatioDiff(pokemon, "atk", "def", 1.5, battle),
    // damageCalculate.js에 구현
  },
  {
    id: "ksante",
    name: "체력 4700 방어력 329 마저201 인 챔피언👤이 저지불가🚫, 쉴드🛡, 벽🧱 넘기는 거 있고요. 에어본🌪 있고, 심지어 쿨타임은 1️⃣초밖에 안되고 마나🧙♂️는 1️⃣5️⃣ 들고 w는 심지어 변신💫하면 쿨 초기화에다가 패시브는 고정피해🗡가 들어가며 그 다음에 방마저🥋 올리면📈 올릴수록📈 스킬 가속⏰이 생기고! q에 스킬가속⏰이 생기고 스킬 속도🚀가 빨라지고📈 그 다음에 공격력🗡 계수가 있어가지고 W가 그 이익-으아아아악😱",
    desc: function (pokemon, battle) {
      return getStatCompareDesc(pokemon, "def", "cdef", battle);
    },
    cost: 3,
    weight: (pokemon) => (isTankPokemon(pokemon) ? 200 : 30),
    shortName: "그 긴거",
    isEligible: (pokemon, battle) => canPickStatSwapAugment(pokemon) && hasStatRatioDiff(pokemon, "def", "cdef", 1.5, battle),
    // damageCalculate.js에 구현
  },
  {
    id: "hhgghgg",
    name: "H.H.G.G.H.G.G",
    desc: function (pokemon, battle) {
      const highest = getHighestStatInfo(pokemon, battle);
      if (highest) {
        return `항상 가장 높은 값의 능력치를 사용합니다. (${highest.label} ${highest.displayValue})`;
      }
      return "항상 가장 높은 값의 능력치를 사용합니다.";
    },
    cost: 10,
    weight: 20,
    isEligible: canPickStatSwapAugment,
    // damageCalculate.js, speedCheck.js에 구현
  },
  {
    id: "lifePartner",
    name: "인생의 동반자",
    desc: "모든 능력치가 1.1배 증가합니다.",
    cost: 0,
    isRandom: false,
    weight: "-",
    isEligible: () => false,
  },
  {
    id: "soulMinion",
    name: "영혼의 심복",
    desc: "모든 능력치가 1.5배 증가합니다.",
    buf: true,
    permanent: true,
    isRandom: false,
    weight: "-",
    isEligible: () => false,
  },
  {
    id: "eviolite",
    isEligible: () => false,
    name: "진화의 휘석",
    desc: "지닌 물건을 진화의 휘석과 교체합니다.\n해당 포켓몬이 진화의 휘석 효과를 받습니다.",
    cost: 0,
    isRandom: false,
    weight: "-",
    onApply: function (pokemon) {
      if (pokemon) {
        pokemon.item = "진화의휘석";
      }
    },
  },
  {
    id: "landClaim",
    isEligible: () => false,
    name: "땅따먹기",
    desc: "해당 포켓몬이 땅타입 기술을 무효화 가능한 횟수 당 피격 데미지가 20% 감소합니다.\n비행 테라스탈 상태면 추가로 20% 감소합니다.",
    cost: 0,
    isRandom: false,
    weight: "-",
    shiftUp: true,
    imageOptions: { shiftUp: true, offsetY: -3.5, scale: 1.15 },
  },
  {
    id: "luckyRecovery",
    name: "운 좋은 회복",
    desc: "상대 포켓몬을 공격한 턴 30% 확률로 최대 HP의 30%를 회복합니다.",
    cost: 1,
  },
  {
    id: "rampagingPower",
    name: "폭주하는 힘",
    desc: "적을 쓰러뜨렸을 경우 다음 턴까지 모든 능력치가 2배 증가합니다.",
    cost: 1,
  },
  {
    id: "armorBreak",
    name: "방어구 부수기",
    desc: "적을 공격하여 데미지를 줄때마다 적의 방어와 특수방어를 5% 깎습니다.\n최대 15번 중첩됩니다.",
    cost: 0,
  },
  {
    id: "readyToDie",
    name: "레디 투 다이",
    desc: "해당 포켓몬을 향한 모든 기술이 필중이 됩니다. 피격 데미지가 40% 증가하지만 공격 데미지가 2배로 증가합니다.",
    cost: 0,
  },
  {
    id: "hugePower",
    name: "천하장사",
    desc: "현재 포켓몬의 특성을 천하장사로 변경합니다.\n(물리기술의 위력이 2배가 됩니다.)",
    cost: 3,
    isEligible: (pokemon) => pokemon?.abil?.name !== "천하장사" && isPhysicalPokemon(pokemon),
    onApply: (pokemon) => {
      pokemon.changeAbil("천하장사");
    },
  },
  {
    id: "randomAbility",
    name: "특성 야바위",
    desc: "현재 포켓몬의 특성을 랜덤으로 변경합니다.",
    selDesc: function () {
      return "현재 포켓몬의 특성을 무작위 특성으로 변경합니다.";
    },
    screenText: function (target, prevPokeName, options) {
      const abilName = options?.pickedAbility || this?.pickedAbility || target?.pickedAbility || target?.abil?.name || target?.abil;
      const pokeName = target?.name || "포켓몬";
      return abilName ? josa(`[증강] ${pokeName}의 특성이 ${abilName}#{으로} 바뀌었다!`) : `[증강] ${pokeName}의 특성이 바뀌었다!`;
    },
    logModalText: function (target, prevPokeName, options) {
      const abilName = options?.pickedAbility || this?.pickedAbility || target?.pickedAbility || target?.abil?.name || target?.abil;
      const pokeName = target?.name || "포켓몬";
      return abilName ? josa(`${pokeName}의 특성이 ${abilName}#{으로} 바뀌었다!`) : "현재 포켓몬의 특성을 무작위 특성으로 변경합니다.";
    },
    statusModalText: function (pokemon) {
      const abilName = this?.pickedAbility || pokemon?.pickedAbility || pokemon?.abil?.name || pokemon?.abil;
      return abilName ? `특성이 ${abilName}으로 변경되었습니다.` : "현재 포켓몬의 특성을 무작위 특성으로 변경합니다.";
    },
    cost: 0,
    isRandom: false,
    onApply: function (pokemon, battle, options) {
      const picked =
        options?.pickedAbility ||
        (() => {
          const pool = Object.keys(abilObject).filter((a) => !noRandomAbil.includes(a) && a !== (pokemon?.abil?.name || pokemon?.abil));
          return pool[Math.floor(Math.random() * pool.length)];
        })();
      pokemon.changeAbil(picked);
      this.pickedAbility = picked;
    },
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
    id: "pokemonQuiz",
    name: "포켓몬 퀴즈",
    desc: "퀴즈를 맞출 경우 모든 능력치가 1.3배 증가하는 영구적인 버프를 얻습니다.",
    cost: "-",
    isEligible: (pokemon) => {
      if (!pokemon) return false;
      const hasExpertOrQuiz =
        typeof pokemon.hasAugment === "function"
          ? pokemon.hasAugment("pokemonQuizExpert") || pokemon.hasAugment("pokemonQuiz")
          : (pokemon.augments || []).some((a) => {
              const id = typeof a === "string" ? a : a?.id;
              return id === "pokemonQuizExpert" || id === "pokemonQuiz";
            });
      return !hasExpertOrQuiz;
    },
    screenText: function (target, prevPokeName, options) {
      const targetName = typeof target?.names === "function" ? target.names("는") : `${target?.name || "포켓몬"}은`;
      if (options?.isCorrect) {
        return ["정답!", `[증강] ${targetName} 퀴즈를 맞추고 영구 버프를 획득하였다!`];
      }
      return ["오답!", `[증강] ${targetName} 퀴즈를 틀려 아무런 효과도 얻지 못했다...`];
    },
    logModalText: function (target, prevPokeName, options) {
      if (options?.isCorrect) {
        return `퀴즈를 맞추고 모든 능력치가 1.3배 증가하는 영구 버프를 획득했습니다.`;
      }
      return `퀴즈를 맞추지 못해 버프를 획득하지 못했습니다.`;
    },

    onApply: function (pokemon, battle, options) {
      if (options?.isCorrect) {
        pokemon.applyAugment("pokemonQuizExpert", battle);
      }
    },
  },
  {
    id: "pokemonQuizExpert",
    name: "포켓몬을 잘 아는",
    desc: "모든 능력치가 1.3배 증가합니다.",
    buf: true,
    permanent: true,
    isRandom: false,
    weight: "-",
  },
  {
    id: "terastalOrb",
    name: "테라스탈오브",
    statusName: function (pokemon, battle) {
      const side = pokemon?.team === "npc" ? "npc" : "player";
      const used = Boolean(pokemon?.isTera || battle?.system?.teraUsed?.[side]);
      return `${this.name} (${used ? "사용됨" : "사용 가능"})`;
    },
    desc: "해당 포켓몬의 지닌 물건을 테라스탈오브와 교체합니다. 원하는 타입으로 테라스탈 할 수 있습니다.",
    screenText: function (target, prevPokeName, options) {
      return josa(`[증강] ${target.names("는")} 지닌 물건을 테라스탈오브와 교체했다!`);
    },
    logModalText: function (target, prevPokeName, options) {
      const augOnPoke = target?.augments?.find((a) => a.id === "terastalOrb");
      const chosenType = options?.selectedType || this?.selectedType || augOnPoke?.selectedType || target?.teraType || "노말";
      const names = target?.names ? target.names("는") : "포켓몬은";
      return `${names} 지닌 물건을 ${chosenType}타입 테라스탈오브와 교체했다!`;
    },
    statusModalText: function (pokemon, battle, options) {
      const augOnPoke = pokemon?.augments?.find((a) => a.id === "terastalOrb");
      const chosenType = options?.selectedType || this?.selectedType || augOnPoke?.selectedType || pokemon?.teraType;
      if (chosenType) {
        return `지닌 물건을 테라스탈오브와 교체합니다. 배틀 중 1번 ${chosenType} 타입으로 테라스탈 할 수 있습니다.`;
      }
      return this.desc;
    },
    cost: 3,
    isEligible: (pokemon, battle, team) => {
      if (!isTeraAble(pokemon, battle)) return false;
      if (isGimmickAugmentBlocked(pokemon, "terastalOrb", battle, team)) return false;
      return true;
    },
    onApply: function (pokemon, battle, options) {
      const chosenType = options?.selectedType || this?.selectedType || pokemon?.teraType || pokemon?.type1 || "노말";
      this.selectedType = chosenType;
      const augOnPoke = pokemon?.augments?.find((a) => a && a.id === "terastalOrb");
      if (augOnPoke) {
        augOnPoke.selectedType = chosenType;
      }
      if (options && typeof options === "object") {
        options.selectedType = chosenType;
      }
      if (pokemon) {
        pokemon.teraType = chosenType;
        pokemon.item = "테라스탈오브";
      }
      if (battle) {
        if (!battle.roundGimmickAugments) {
          battle.roundGimmickAugments = { terastal: false, dynamax: false };
        }
        battle.roundGimmickAugments.terastal = true;
      }
    },
  },
  {
    id: "dynamaxBand",
    name: "다이버섯",
    statusName: function (pokemon, battle) {
      const side = pokemon?.team === "npc" ? "npc" : "player";
      const used = Boolean(pokemon?.tempStatus?.dynamax > 0 || battle?.system?.dynamaxUsed?.[side]);
      return `${this.name} (${used ? "사용됨" : "사용 가능"})`;
    },
    desc: "해당 포켓몬의 지닌 물건을 다이버섯과 교체합니다.\n배틀 중 한번 다이맥스 할 수 있습니다.",
    screenText: function (target) {
      const names = target?.names ? target.names("는") : "포켓몬은";
      return josa(`[증강] ${names} 지닌 물건을 다이버섯#{으로} 교체했다!`);
    },
    logModalText: function (target) {
      const names = target?.names ? target.names("는") : "포켓몬은";
      return josa(`${names} 지닌 물건을 다이버섯#{으로} 교체했다!`);
    },
    cost: 5,
    isEligible: (pokemon, battle, team) => {
      if (!isDynamaxAble(pokemon, battle)) return false;
      if (isGimmickAugmentBlocked(pokemon, "dynamaxBand", battle, team)) return false;
      return true;
    },
    onApply: function (pokemon, battle) {
      if (pokemon) {
        pokemon.item = "다이버섯";
      }
      if (battle) {
        if (!battle.roundGimmickAugments) {
          battle.roundGimmickAugments = { terastal: false, dynamax: false };
        }
        battle.roundGimmickAugments.dynamax = true;
      }
    },
  },
  {
    id: "letsPlayProperly",
    name: "제대로 놀아보자!",
    statusName: function (pokemon) {
      const turns = pokemon?.agument?.ampItUpTurns;
      return turns > 0 ? `${this.name} (${turns}턴)` : this.name;
    },
    desc: "해당 포켓몬이 필드 위에 있을 경우 매 턴 모든 아군 포켓몬의 HP를 20만큼 회복합니다. 해당 포켓몬이 교체 대기중일 경우 모든 아군 포켓몬의 스피드를 25% 증가시킵니다.",
    statusModalText: function (pokemon) {
      if (pokemon?.agument?.ampItUpTurns > 0) {
        return "볼륨을 높여라로 강화되어 해당 포켓몬이 필드 위에 있을 경우 매 턴 모든 아군 포켓몬의 HP를 52만큼 회복합니다. 해당 포켓몬이 교체 대기중일 경우 모든 아군 포켓몬의 스피드를 60% 증가시킵니다.";
      }
      return this.desc;
    },
    cost: 7,
    // turnEnd.js, getStat.js에 구현
  },
  {
    id: "ampItUp",
    name: "볼륨을 높여라!",
    desc: "제대로 놀아보자!의 효과를 3턴동안 강화합니다. HP 회복량이 52로, 스피드 증가량이 60%로 증가합니다.",
    cost: "-",
    weight: 200,
    isEligible: (pokemon) => Boolean(pokemon && !pokemon.faint && pokemon.hp > 0 && pokemon.hasAugment?.("letsPlayProperly") && !(pokemon.agument?.ampItUpTurns > 0)),
    onApply: function (pokemon) {
      if (!pokemon) return;
      if (!pokemon.agument) pokemon.agument = {};
      pokemon.agument.ampItUpTurns = 3;
    },
    // turnEnd.js, getStat.js에 구현
  },
];
