import { createBattle } from "../../entity/Battle";
import { AUGMENT_LIST, isOnceSpecialAttackAugment, getOnceSpecialAttackSkillName } from "../../entity/Augment/AugmentData";
import { skillUse } from "../../service/skillUse";

test("once-upgrade augments (tigerSlash, dragonSnivel) share common builder and restore original skill after use", () => {
  expect(isOnceSpecialAttackAugment("tigerSlash")).toBe(true);
  expect(isOnceSpecialAttackAugment("dragonSnivel")).toBe(true);
  expect(isOnceSpecialAttackAugment("heavenAndEarth")).toBe(true);
  expect(isOnceSpecialAttackAugment("unlimitedVoid")).toBe(true);
  expect(isOnceSpecialAttackAugment("hinokamiKagura")).toBe(true);
  expect(isOnceSpecialAttackAugment("thunderBagua")).toBe(true);
  expect(isOnceSpecialAttackAugment("worldCuttingSlash")).toBe(true);
  expect(isOnceSpecialAttackAugment("domainExpansion")).toBe(true);
  expect(isOnceSpecialAttackAugment("honoikazuchi")).toBe(true);
  expect(isOnceSpecialAttackAugment("chaosThunderSword")).toBe(true);
  expect(isOnceSpecialAttackAugment("mancheonhwau")).toBe(true);
  expect(isOnceSpecialAttackAugment("gworenda")).toBe(true);
  expect(isOnceSpecialAttackAugment("justiceRainsFromAbove")).toBe(true);
  expect(getOnceSpecialAttackSkillName("dragonSnivel")).toBe("용의 콧물");
  expect(getOnceSpecialAttackSkillName("heavenAndEarth")).toBe("천상천하유아독존");
  expect(getOnceSpecialAttackSkillName("unlimitedVoid")).toBe("무량공처");
  expect(getOnceSpecialAttackSkillName("hinokamiKagura")).toBe("히노카미카구라");
  expect(getOnceSpecialAttackSkillName("thunderBagua")).toBe("뇌명팔괘");
  expect(getOnceSpecialAttackSkillName("worldCuttingSlash")).toBe("세계를가르는참격");
  expect(getOnceSpecialAttackSkillName("domainExpansion")).toBe("영역전개");
  expect(getOnceSpecialAttackSkillName("honoikazuchi")).toBe("화뢰신");
  expect(getOnceSpecialAttackSkillName("chaosThunderSword")).toBe("카오스번개검");
  expect(getOnceSpecialAttackSkillName("mancheonhwau")).toBe("만천화우");
  expect(getOnceSpecialAttackSkillName("gworenda")).toBe("궈렌다");
  expect(getOnceSpecialAttackSkillName("justiceRainsFromAbove")).toBe("포화");

  const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
  const p = battle.player;
  const origName = p.skill[1].name;

  const tigerSlash = AUGMENT_LIST.find((a) => a.id === "tigerSlash");
  const dragonSnivel = AUGMENT_LIST.find((a) => a.id === "dragonSnivel");
  expect(tigerSlash).toBeDefined();
  expect(dragonSnivel).toBeDefined();
  expect(tigerSlash.cost).toBe(3);

  p.applyAugment(tigerSlash, battle, { replaceSlot: 1 });
  expect(p.skill[1].name).toBe("초절맹호살격난참");
  expect(p.skill[1].type).toBe("격투");
  expect(p.skill[1].stype).toBe("atk");
  expect(p.skill[1].power).toBe(250);
  expect(p.skill[1].feature.once).toBe(true);

  battle.turn.atk = "player";
  battle.turn.def = "npc";
  battle.turn.atkSN = 1;
  battle.turn.fastActUser = "player";
  p.turn.useSkill = p.skill[1];

  skillUse(battle, () => {});
  expect(p.skill[1].name).toBe(origName);
  const augObj = p.augments.find((a) => a.id === "tigerSlash");
  expect(augObj.onceSpecialAttackUsed).toBe(true);
  expect(augObj.noCarryover).toBe(true);

  // 물리기/특수기 조건 및 타입별 가중치(80 / 120) 검증
  const specialPoke = battle.playerBench1; // 팬텀 (특수 포켓몬)
  expect(dragonSnivel.isEligible(p)).toBe(false); // 갸라도스는 물리 포켓몬
  expect(tigerSlash.isEligible(p)).toBe(true);
  expect(dragonSnivel.isEligible(specialPoke)).toBe(true);
  expect(tigerSlash.isEligible(specialPoke)).toBe(false);
  expect(dragonSnivel.weight({ type1: "물", type2: null })).toBe(80);
  expect(dragonSnivel.weight({ type1: "드래곤", type2: null })).toBe(120);

  const honoikazuchi = AUGMENT_LIST.find((a) => a.id === "honoikazuchi");
  expect(honoikazuchi).toBeDefined();
  expect(honoikazuchi.name).toBe("번개의 호흡 제7형 화뢰신");
  expect(honoikazuchi.isEligible(p)).toBe(true);
  expect(honoikazuchi.isEligible(specialPoke)).toBe(false);
  expect(honoikazuchi.weight({ type1: "전기", type2: null })).toBe(120);
  p.applyAugment(honoikazuchi, battle, { replaceSlot: 2 });
  expect(p.skill[2].name).toBe("화뢰신");
  expect(p.skill[2].type).toBe("전기");
  expect(p.skill[2].stype).toBe("atk");
  expect(p.skill[2].power).toBe(250);
  expect(p.skill[2].feature.once).toBe(true);

  const chaosThunderSword = AUGMENT_LIST.find((a) => a.id === "chaosThunderSword");
  expect(chaosThunderSword).toBeDefined();
  expect(chaosThunderSword.name).toBe("카오스번개검");
  expect(chaosThunderSword.isEligible(p)).toBe(false);
  expect(chaosThunderSword.isEligible(specialPoke)).toBe(true);
  expect(chaosThunderSword.weight({ type1: "전기", type2: null })).toBe(120);
  specialPoke.applyAugment(chaosThunderSword, battle, { replaceSlot: 1 });
  expect(specialPoke.skill[1].name).toBe("카오스번개검");
  expect(specialPoke.skill[1].type).toBe("전기");
  expect(specialPoke.skill[1].stype).toBe("catk");
  expect(specialPoke.skill[1].power).toBe(250);
  expect(specialPoke.skill[1].feature.once).toBe(true);

  const mancheonhwau = AUGMENT_LIST.find((a) => a.id === "mancheonhwau");
  expect(mancheonhwau).toBeDefined();
  expect(mancheonhwau.name).toBe("만천화우");
  expect(mancheonhwau.isEligible(p)).toBe(true);
  expect(mancheonhwau.isEligible(specialPoke)).toBe(true);
  expect(mancheonhwau.weight({ type1: "독", type2: null })).toBe(120);
  p.applyAugment(mancheonhwau, battle, { replaceSlot: 3 });
  expect(p.skill[3].name).toBe("만천화우");
  expect(p.skill[3].type).toBe("독");
  expect(p.skill[3].stype).toBe("atk");
  expect(p.skill[3].power).toBe(50);
  expect(p.skill[3].feature.serial).toBe("five");
  expect(p.skill[3].skillEffectList).toContainEqual({ name: "맹독", probability: 100 });
  expect(p.skill[3].feature.once).toBe(true);

  const gworenda = AUGMENT_LIST.find((a) => a.id === "gworenda");
  expect(gworenda).toBeDefined();
  expect(gworenda.name).toBe("궈렌다!!!!!");
  expect(gworenda.isEligible(p)).toBe(true);
  expect(gworenda.isEligible(specialPoke)).toBe(true);
  const steelPhysicalPoke = createBattle(["메타그로스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]).player;
  expect(gworenda.isEligible(steelPhysicalPoke)).toBe(true);
  expect(gworenda.weight({ type1: "강철", type2: null })).toBe(120);
  specialPoke.applyAugment(gworenda, battle, { replaceSlot: 2 });
  expect(specialPoke.skill[2].name).toBe("궈렌다");
  expect(specialPoke.skill[2].type).toBe("강철");
  expect(specialPoke.skill[2].stype).toBe("catk");
  expect(specialPoke.skill[2].power).toBe(50);
  expect(specialPoke.skill[2].feature.serial).toBe("five");
  expect(specialPoke.skill[2].feature.once).toBe(true);

  // 궈렌다 5회 타격 후 원래 기술 복구 검증
  const b2 = createBattle(["팬텀", "갸라도스", "럭키"], ["럭키", "윈디", "파르셀"]);
  const attacker = b2.player;
  const defender = b2.npc;
  const origSlot1 = attacker.skill[1].name;
  attacker.applyAugment(gworenda, b2, { replaceSlot: 1 });
  b2.turn.atk = "player";
  b2.turn.def = "npc";
  b2.turn.atkSN = 1;
  b2.turn.fastActUser = "player";
  attacker.turn.useSkill = attacker.skill[1];
  const logs = [];
  skillUse(b2, (_bt, text) => logs.push(text));
  expect(defender.faint ? logs.length : logs.filter((t) => /^\([1-5]타\)/.test(t)).length).toBe(5);
  expect(attacker.skill[1].name).toBe(origSlot1);

  const justice = AUGMENT_LIST.find((a) => a.id === "justiceRainsFromAbove");
  expect(justice).toBeDefined();
  expect(justice.name).toBe("하늘에서 정의가 빗발친다!");
  expect(justice.isEligible(p)).toBe(false);
  expect(justice.isEligible(specialPoke)).toBe(true);
  expect(justice.weight({ type1: "불꽃", type2: null })).toBe(120);
  specialPoke.applyAugment(justice, battle, { replaceSlot: 3 });
  expect(specialPoke.skill[3].name).toBe("포화");
  expect(specialPoke.skill[3].type).toBe("불꽃");
  expect(specialPoke.skill[3].stype).toBe("catk");
  expect(specialPoke.skill[3].power).toBe(250);
  expect(justice.skill?.feature?.once).toBeUndefined();
  expect(specialPoke.skill[3].feature.once).toBe(true);
});

test("mancheonhwau and gworenda use higher of atk/catk and mancheonhwau applies toxic on each hit", () => {
  const { isAdaptiveAtkSkill, getHigherAtkStat } = require("../../calc/damageCalculate");
  const skillList = require("../../entity/Skill/SkillList").default;
  const mancheon = skillList.search("만천화우");
  const gworendaSkill = skillList.search("궈렌다");

  expect(isAdaptiveAtkSkill(mancheon)).toBe(true);
  expect(isAdaptiveAtkSkill(gworendaSkill)).toBe(true);
  expect(getHigherAtkStat(200, 100)).toBe("atk");
  expect(getHigherAtkStat(100, 200)).toBe("catk");

  // 만천화우 5타 + 맹독 매 타격 발동 + 높은 공격 스탯(catk) 사용 검증
  const b = createBattle(["팬텀", "갸라도스", "럭키"], ["럭키", "윈디", "파르셀"]);
  const attacker = b.player;
  const defender = b.npc;
  const mancheonAug = AUGMENT_LIST.find((a) => a.id === "mancheonhwau");
  const origSlot1 = attacker.skill[1].name;
  attacker.applyAugment(mancheonAug, b, { replaceSlot: 1 });
  b.turn.atk = "player";
  b.turn.def = "npc";
  b.turn.atkSN = 1;
  b.turn.fastActUser = "player";
  attacker.turn.useSkill = attacker.skill[1];
  const ailmentModule = require("../../service/ailment");
  const ailmentSpy = jest.spyOn(ailmentModule, "applyAilment");
  const logs = [];
  skillUse(b, (_bt, text) => logs.push(text));
  expect(attacker.turn.useSkill.stype).toBe("catk");
  expect(defender.faint ? logs.length : logs.filter((t) => /^\([1-5]타\)/.test(t)).length).toBe(5);
  expect(ailmentSpy.mock.calls.filter((call) => call[0] === "맹독").length).toBe(5);
  expect(defender.ailment?.mpoison).not.toBeNull();
  expect(attacker.skill[1].name).toBe(origSlot1);
  ailmentSpy.mockRestore();
});
