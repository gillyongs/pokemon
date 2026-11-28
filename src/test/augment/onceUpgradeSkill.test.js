import { createBattle } from "../../entity/Battle";
import { AUGMENT_LIST, isOnceUpgradeAugment, getOnceUpgradeSkillName } from "../../entity/Augment/AugmentData";
import { skillUse } from "../../service/skillUse";

test("once-upgrade augments (tigerSlash, dragonSnivel) share common builder and restore original skill after use", () => {
  expect(isOnceUpgradeAugment("tigerSlash")).toBe(true);
  expect(isOnceUpgradeAugment("dragonSnivel")).toBe(true);
  expect(isOnceUpgradeAugment("heavenAndEarth")).toBe(true);
  expect(isOnceUpgradeAugment("unlimitedVoid")).toBe(true);
  expect(isOnceUpgradeAugment("hinokamiKagura")).toBe(true);
  expect(isOnceUpgradeAugment("thunderBagua")).toBe(true);
  expect(isOnceUpgradeAugment("worldCuttingSlash")).toBe(true);
  expect(isOnceUpgradeAugment("domainExpansion")).toBe(true);
  expect(getOnceUpgradeSkillName("dragonSnivel")).toBe("용의 콧물");
  expect(getOnceUpgradeSkillName("heavenAndEarth")).toBe("천상천하유아독존");
  expect(getOnceUpgradeSkillName("unlimitedVoid")).toBe("무량공처");
  expect(getOnceUpgradeSkillName("hinokamiKagura")).toBe("히노카미카구라");
  expect(getOnceUpgradeSkillName("thunderBagua")).toBe("뇌명팔괘");
  expect(getOnceUpgradeSkillName("worldCuttingSlash")).toBe("세계를가르는참격");
  expect(getOnceUpgradeSkillName("domainExpansion")).toBe("영역전개");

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
  expect(p.skill[1].power).toBe(200);
  expect(p.skill[1].feature.once).toBe(true);

  battle.turn.atk = "player";
  battle.turn.def = "npc";
  battle.turn.atkSN = 1;
  battle.turn.fastActUser = "player";
  p.turn.useSkill = p.skill[1];

  skillUse(battle, () => {});
  expect(p.skill[1].name).toBe(origName);
  const augObj = p.augments.find((a) => a.id === "tigerSlash");
  expect(augObj.onceUpgradeUsed).toBe(true);
  expect(augObj.noCarryover).toBe(true);

  // 물리기/특수기 조건 및 타입별 가중치(80 / 120) 검증
  const specialPoke = battle.playerBench1; // 팬텀 (특수 포켓몬)
  expect(dragonSnivel.isEligible(p)).toBe(false); // 갸라도스는 물리 포켓몬
  expect(tigerSlash.isEligible(p)).toBe(true);
  expect(dragonSnivel.isEligible(specialPoke)).toBe(true);
  expect(tigerSlash.isEligible(specialPoke)).toBe(false);
  expect(dragonSnivel.weight({ type1: "물", type2: null })).toBe(80);
  expect(dragonSnivel.weight({ type1: "드래곤", type2: null })).toBe(120);
});
