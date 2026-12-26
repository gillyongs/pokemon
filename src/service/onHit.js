import { applyAilment } from "./ailment";
import { random } from "../util/randomCheck";
import { typeCheckOnBattle } from "../calc/typeEffectCalculate";
import { josa } from "josa";
import { getSkillDisplayName } from "../entity/Skill/Skill";
import { getAugmentedStat } from "../calc/getStat";
import { getMultiplier } from "../calc/rankStat";

export const applyOnHitEvents = (battle, enqueue, substitute, isDisguiseHit = false, override = null) => {
  // 피격시 마다 발동되는 특성, 아이템, 부가효과 모음
  // 연속기면 여러번 터진다
  // 독치장(킬라플로르), 울퉁불퉁멧, 철가시(까칠한피부), 정전기, 풍선 터짐
  // [증강] 연습이 치명타를 낳는다, 맞은 거 까먹기, 가시갑옷, 태양불꽃망토

  const atk = battle.turn.atk;
  const atkPokemon = override?.atkPokemon || battle[battle.turn.atk];
  const defPokemon = override?.defPokemon || battle[battle.turn.def];
  const useSkill = override?.skill || atkPokemon?.turn?.useSkill;

  if (defPokemon.item === "풍선") {
    //기절하거나 탁떨, 대타출동 상태중에 맞아도 풍선은 무조건 터진다
    const text = `[아이템 풍선] ${defPokemon.name}의 풍선이 터졌다!`;
    defPokemon.consumeItem();
    enqueue(battle, text, "hit_balloon_pop");
  }

  // [증강] 연습이 치명타를 낳는다: 공격 시마다 스택 1 누적, 급소 적중 시 스피드 1랭크 상승
  if (atkPokemon.hasAugment("practiceMakesCritical")) {
    const nextStack = Number(atkPokemon.practiceCritStack ?? 0) + 1;
    atkPokemon.practiceCritStack = nextStack;
    const practiceAug = atkPokemon.augments?.find((a) => a && a.id === "practiceMakesCritical");
    if (practiceAug) practiceAug.practiceCritStack = nextStack;
    if (atkPokemon.turn?.critical && !atkPokemon.faint) {
      atkPokemon.rankUp(battle, enqueue, "speed", 1, "[증강 연습이 치명타를 낳는다]");
    }
  }

  // [증강] 극악무도: 상대를 공격할 때마다 중첩 1 누적 (중첩 1당 특수공격 +10)
  if (atkPokemon.hasAugment("phenomenalEvil")) {
    const nextStack = Number(atkPokemon.phenomenalEvilStack ?? 0) + 1;
    atkPokemon.phenomenalEvilStack = nextStack;
    const evilAug = atkPokemon.augments?.find((a) => a && a.id === "phenomenalEvil");
    if (evilAug) evilAug.phenomenalEvilStack = nextStack;
  }

  if (substitute) return;
  // 대타출동 상태로 맞을땐 대부분의 피격 이벤트가 발생하지 않음

  const recentDamageGet = Number(defPokemon.turn?.recentDamageGet || 0);
  if (recentDamageGet > 0 && defPokemon.hasAugment?.("forgetGettingHit") && !defPokemon.faint && defPokemon.hp > 0) {
    const healAmount = Math.max(1, Math.floor(recentDamageGet * 0.7));
    defPokemon.recover(battle, healAmount, enqueue, `[증강 맞은 거 까먹기] ${defPokemon.names("는")} 맞은걸 까먹었다!`);
  }

  // [증강] 악착벨트: 상대의 공격을 맞을 때마다 방어와 특수방어가 영구적으로 10 증가
  if (defPokemon.hasAugment?.("tenacityBelt") && !defPokemon.faint && defPokemon.hp > 0) {
    const nextStack = Number(defPokemon.tenacityBeltStack ?? 0) + 1;
    defPokemon.tenacityBeltStack = nextStack;
    const beltAug = defPokemon.augments?.find((a) => a && a.id === "tenacityBelt");
    if (beltAug) beltAug.tenacityBeltStack = nextStack;
  }

  const noBerryAbil = ["혼연일체(흑)", "혼연일체(백)", "긴장감"];
  if (defPokemon.item === "슈케열매" && useSkill.type === "땅" && !noBerryAbil.includes(atkPokemon.abil?.name)) {
    // 뎀감 자체는 damageCalculate에서 적용
    const typeDamage = typeCheckOnBattle(battle, useSkill, atkPokemon, defPokemon);
    if (typeDamage > 1) {
      defPokemon.consumeItem();
      enqueue(battle, `[아이템 슈케열매] ${defPokemon.names("는")} 슈케열매로 땅타입 기술의 위력을 반감시켰다!`, "hit_shuca_berry");
    }
  }

  // 악키열매 (물리 기술 피격 시 방어 1랭크 상승)
  // 탁떨 맞으면 발동 안함.
  // 악타입 반감 열매는 발동 하는게 맞음
  // 7세대의 악마 증강 보유 시 탈이 벗겨지는 공격에도 발동
  const canTriggerDisguiseBerry = !isDisguiseHit || defPokemon.hasAugment?.("devilOfGen7");
  if (canTriggerDisguiseBerry && defPokemon.item === "악키열매" && !defPokemon.faint && useSkill.stype === "atk" && useSkill.name !== "탁쳐서떨구기" && !noBerryAbil.includes(atkPokemon.abil?.name)) {
    if (defPokemon.canRankUp("def", "up")) {
      defPokemon.consumeItem();
      defPokemon.rankUp(battle, enqueue, "def", 1, "[아이템 악키열매]");
    }
  }

  // 타라프열매 (특수 기술 피격 시 특수방어 1랭크 상승)
  if (canTriggerDisguiseBerry && defPokemon.item === "타라프열매" && !defPokemon.faint && useSkill.stype === "catk" && useSkill.name !== "탁쳐서떨구기" && !noBerryAbil.includes(atkPokemon.abil?.name)) {
    if (defPokemon.canRankUp("cdef", "up")) {
      defPokemon.consumeItem();
      defPokemon.rankUp(battle, enqueue, "cdef", 1, "[아이템 타라프열매]");
    }
  }

  if (defPokemon.abil?.name === "전기로바꾸기" && !defPokemon.faint && !defPokemon.tempStatus.changeElectronic && (useSkill.stype === "atk" || useSkill.stype === "catk")) {
    defPokemon.tempStatus.changeElectronic = true;
    const chargeMsg = "[특성 전기로바꾸기] " + defPokemon.names("는") + " 공격에 맞아 충전되었다!";
    enqueue(battle, chargeMsg, "hit_electromorphosis");
  }

  if (defPokemon.abil?.name === "열교환" && !defPokemon.faint && useSkill.type === "불꽃" && (useSkill.stype === "atk" || useSkill.stype === "catk")) {
    defPokemon.rankUp(battle, enqueue, "atk", 1, "[특성 열교환]");
    // 데미지 무효 효과는 없음
  }

  if (defPokemon.abil?.name === "지구력" && !defPokemon.faint && (useSkill.stype === "atk" || useSkill.stype === "catk")) {
    // 공격 기술에 맞을 때마다 방어 1랭크 상승 (연속기면 여러번)
    // 지구력, 꺠어진갑옷 틀꺠기랑 상관없이 발동됨
    defPokemon.rankUp(battle, enqueue, "def", 1, "[특성 지구력]");
  }

  if (defPokemon.abil?.name === "깨어진갑옷" && !defPokemon.faint && useSkill.stype === "atk") {
    // 물리 공격을 맞았을 때 방어 1랭크 하락, 스피드 2랭크 상승
    defPokemon.rankUpMulti(
      battle,
      enqueue,
      [
        { stat: "def", value: -1 },
        { stat: "speed", value: 2 },
      ],
      "[특성 깨어진갑옷]"
    );
  }

  if (defPokemon.abil?.name === "독치장") {
    if (useSkill.stype === "atk") {
      // 물리 공격에만 발생 (접촉 상관 x)
      // 킬라플로르가 고속스핀을 맞음 -> 독압정이 깔리고 고속스핀 부가효과 발동
      const field = battle.field[atk];
      if (!field.poisonSpikes) {
        field.poisonSpikes = 1; // 독압정
        let sRockText;
        if (atk === "npc") {
          sRockText = "[특성 독치장] 상대의 발밑에 독압정이 뿌려졌다!";
        } else {
          sRockText = "[특성 독치장] 아군의 발밑에 독압정이 뿌려졌다!";
        }
        enqueue(battle, sRockText, "hit_toxic_debris_1");
      } else if (field.poisonSpikes === 1) {
        field.poisonSpikes = 2; // 맹독압정
        let sRockText;
        if (atk === "npc") {
          sRockText = "[특성 독치장] 상대의 발밑에 맹독압정이 뿌려졌다!";
        } else {
          sRockText = "[특성 독치장] 아군의 발밑에 맹독압정이 뿌려졌다!";
        }
        enqueue(battle, sRockText, "hit_toxic_debris_2");
      }
    }
  }

  if (defPokemon.abil?.name === "저주받은바디" && !atkPokemon.faint && !atkPokemon.tempStatus.disable && !(atkPokemon.tempStatus?.dynamax > 0) && useSkill.name && useSkill.name !== "발버둥") {
    if (random(30, defPokemon)) {
      atkPokemon.tempStatus.disable = useSkill.name;
      atkPokemon.tempStatus.disableTurnRemain = 4;
      // 역린은 기술 봉인당하면 끊긴다 (혼란 디메리트 없음)
      if (atkPokemon.auto !== null) {
        atkPokemon.auto = null;
        atkPokemon.autoSN = null;
      }
      enqueue(battle, `[특성 저주받은바디] ${atkPokemon.name}의 ${josa(`${getSkillDisplayName(useSkill)}#{가}`)} 봉인되었다!`, "hit_cursed_body");
    }
  }

  // 접촉 관련 ==============================================================================

  let touch = useSkill.feature?.touch;
  if (useSkill.feature?.punch && atkPokemon.item === "펀치글러브") {
    touch = false;
  }
  if (defPokemon.abil?.name === "불꽃몸" && touch && !atkPokemon.faint) {
    const chiliMult = defPokemon.hasAugment?.("grandmasChiliOil") ? 5 : 1;
    const flameBodyChance = Math.min(100, 30 * chiliMult);
    if (random(flameBodyChance, defPokemon)) {
      applyAilment("화상", battle, battle.turn.atk, enqueue, `[특성 불꽃몸] ${atkPokemon.names("는")} 화상을 입었다!`);
    }
  }
  if (defPokemon.abil?.name === "정전기" && touch && !atkPokemon.faint) {
    if (random(30, defPokemon)) {
      applyAilment("마비", battle, battle.turn.atk, enqueue, `[특성 정전기] ${atkPokemon.names("는")} 마비되어 기술을 쓰기 어려워졌다!`);
    }
  }
  const atkMaxHp = atkPokemon.maxHp;
  // 철가시, 울퉁불퉁멧
  if (defPokemon.abil?.feature?.hanka && touch && !atkPokemon.faint) {
    const text = "[특성 " + defPokemon.abil.name + "] " + atkPokemon.names("는") + " 상처를 입었다!";
    atkPokemon.getDamage(battle, enqueue, atkMaxHp / 8, text);
    // 별 상관은 없지만 해당 특성이 울멧보다 먼저
  }
  if (defPokemon.item === "울퉁불퉁멧" && touch && !atkPokemon.faint) {
    const text = `[아이템 울퉁불퉁멧] ${atkPokemon.names("는")} 울퉁불퉁멧 때문에 데미지를 입었다!`;
    atkPokemon.getDamage(battle, enqueue, atkMaxHp / 6, text);
    // 철가시 1/8, 울멧 1/6 맞음
  }
  // 증강 관련 (접촉 여부 무관) ===========================================================
  // [증강] 태양불꽃망토: 피격 시 적에게 화상을 입힌다
  if (defPokemon.hasAugment?.("sunfireCape") && !atkPokemon.faint) {
    applyAilment("화상", battle, battle.turn.atk, enqueue, `[증강 태양불꽃망토] ${atkPokemon.names("는")} 화상을 입었다!`);
  }
  // [증강] 태양불꽃방패: 피격 시 적에게 화상을 입힌다
  if (defPokemon.hasAugment?.("sunfireAegis") && !atkPokemon.faint) {
    applyAilment("화상", battle, battle.turn.atk, enqueue, `[증강 태양불꽃방패] ${atkPokemon.names("는")} 화상을 입었다!`);
  }
  // [증강] 모든 기술에 대한 적응: 상대방에게 공격받을 때 해당 기술을 기억
  if (defPokemon.hasAugment?.("adaptToAllSkills") && !defPokemon.faint && useSkill?.name && (useSkill.stype === "atk" || useSkill.stype === "catk")) {
    if (!Array.isArray(defPokemon.adaptedSkillNames)) {
      defPokemon.adaptedSkillNames = [];
    }
    if (!defPokemon.adaptedSkillNames.includes(useSkill.name)) {
      defPokemon.adaptedSkillNames.push(useSkill.name);
      const adaptAug = defPokemon.augments?.find((a) => a.id === "adaptToAllSkills");
      if (adaptAug) {
        adaptAug.adaptedSkillNames = [...defPokemon.adaptedSkillNames];
      }
      enqueue(battle, josa(`[증강 모든 기술에 대한 적응] ${defPokemon.names("는")} ${useSkill.name}#{을} 기억했다!`), "adapt_skill_remember");
    }
  }
  // [증강] 가시갑옷: 적에게 공격을 받을 때 상대방에게 자신의 방어 수치의 절반만큼 피해를 준다
  if (defPokemon.hasAugment?.("thornmail") && !atkPokemon.faint) {
    const baseDef = getAugmentedStat(defPokemon, "def", battle);
    const defRankMult = getMultiplier(defPokemon?.tempStatus?.rank?.def ?? 0);
    const curDef = Math.floor(baseDef * defRankMult);
    const thornDamage = Math.max(1, Math.floor(curDef * 0.5));
    const text = "[증강 가시갑옷] " + atkPokemon.names("는") + " 가시갑옷 때문에 데미지를 입었다!";
    atkPokemon.getDamage(battle, enqueue, thornDamage, text);
  }
  // [증강] 뒷골목의 규칙: 적에게 공격을 받을 시 반격하여 살아있는 아군 수 * 10%만큼 상대 현재 HP의 피해를 입힌다 (1명=10%, 2명=20%, 3명=30%)
  if (defPokemon.hasAugment?.("backAlleyRules") && !atkPokemon.faint && atkPokemon.hp > 0) {
    const side = defPokemon.team === "npc" ? "npc" : "player";
    const aliveCount = Math.max(1, battle?.getAlivePokemonCount?.(side) ?? 1);
    const counterDamage = Math.max(1, Math.floor(atkPokemon.hp * (aliveCount * 0.1)));
    const text = `[증강 뒷골목의 규칙] ${atkPokemon.names("는")} 반격에 당했다!`;
    atkPokemon.getDamage(battle, enqueue, counterDamage, text);
  }
};
