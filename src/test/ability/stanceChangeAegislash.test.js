import { createBattle } from "../../entity/Battle";
import { skillUse } from "../../service/skillUse";
import { switchPokemon } from "../../service/switch";
import { getAugmentedStat } from "../../calc/getStat";
import skillList from "../../entity/Skill/skillList";
import { getSkillListForPokemon } from "../../entity/Skill/PokemonSkillList";

test("Aegislash Stance Change switches between Shield and Blade Formes on attack, King's Shield, and switch", () => {
  const battle = createBattle(["킬가르도", "팬텀", "럭키"], ["갸라도스", "윈디", "파르셀"]);
  const aegislash = battle.player;
  const opp = battle.npc;

  // Starts in Shield Forme (right image: 0681.webp via img_id=null)
  expect(aegislash.uniqueKey).toBe("0681");
  expect(aegislash.img_id).toBeNull();
  expect(aegislash.item).toBe("먹다남은음식");
  expect(aegislash.role).toBe("물리딜탱");
  expect(aegislash.abil.name).toBe("배틀스위치");

  const shieldAtk = aegislash.stat.atk;
  const shieldDef = aegislash.stat.def;
  expect(shieldDef).toBeGreaterThan(shieldAtk);

  // Learnset registered
  const learnsetNames = getSkillListForPokemon(aegislash).map((s) => s.name);
  expect(learnsetNames).toContain("폴터가이스트");
  expect(learnsetNames).toContain("킹실드");
  expect(learnsetNames).toContain("성스러운칼");
  expect(learnsetNames).toContain("야습");

  // Using an attack move switches to Blade Forme (left image: 0681-b.webp)
  battle.turn.atk = "player";
  battle.turn.def = "npc";
  battle.turn.atkSN = 1;
  battle.turn.fastActUser = "player";
  aegislash.turn.useSkill = aegislash.skill[4]; // 야습
  skillUse(battle, () => {});

  expect(aegislash.img_id).toBe("0681-b");
  expect(aegislash.stat.atk).toBeGreaterThan(shieldAtk);
  expect(aegislash.stat.def).toBeLessThan(shieldDef);

  // Using King's Shield switches back to Shield Forme and lowers contact attacker's atk
  aegislash.resetTurn();
  opp.resetTurn();
  battle.turn.atk = "player";
  battle.turn.def = "npc";
  battle.turn.atkSN = 1;
  battle.turn.fastActUser = "player";
  aegislash.turn.useSkill = aegislash.skill[2]; // 킹실드
  skillUse(battle, () => {});

  expect(aegislash.img_id).toBeNull();
  expect(aegislash.stat.atk).toBe(shieldAtk);
  expect(aegislash.stat.def).toBe(shieldDef);
  expect(aegislash.turn.protect).toBe(true);
  expect(aegislash.turn.kingsShield).toBe(true);

  // Opponent uses a contact attack -> blocked & atk drops by 1
  battle.turn.atk = "npc";
  battle.turn.def = "player";
  opp.skill[1] = { ...skillList.search("폭포오르기") };
  opp.turn.useSkill = opp.skill[1];
  const aegislashHpBefore = aegislash.hp;
  skillUse(battle, () => {});

  expect(aegislash.hp).toBe(aegislashHpBefore);
  expect(opp.tempStatus.rank.atk).toBe(-1);

  // Attacking again enters Blade Forme, then even if King's Shield fails (e.g. high protectUse), it still reverts to Shield Forme
  aegislash.resetTurn();
  battle.turn.atk = "player";
  battle.turn.def = "npc";
  aegislash.turn.useSkill = aegislash.skill[3]; // 성스러운칼
  skillUse(battle, () => {});
  expect(aegislash.img_id).toBe("0681-b");

  const origRandom = Math.random;
  Math.random = () => 0.99; // force consecutive protect failure
  try {
    aegislash.resetTurn();
    aegislash.tempStatus.protectUse = 2;
    battle.turn.atk = "player";
    battle.turn.def = "npc";
    aegislash.turn.useSkill = aegislash.skill[2]; // 킹실드 (실패해도 실드폼 복귀)
    skillUse(battle, () => {});
  } finally {
    Math.random = origRandom;
  }
  expect(aegislash.img_id).toBeNull();
  expect(aegislash.stat.def).toBe(shieldDef);

  // Attacking again enters Blade Forme, then switching out resets to Shield Forme
  aegislash.resetTurn();
  battle.turn.atk = "player";
  battle.turn.def = "npc";
  aegislash.turn.useSkill = aegislash.skill[3]; // 성스러운칼
  skillUse(battle, () => {});
  expect(aegislash.img_id).toBe("0681-b");

  switchPokemon(battle, "player", "playerBench1");
  expect(aegislash.img_id).toBeNull();
  expect(aegislash.stat.atk).toBe(shieldAtk);
  expect(aegislash.stat.def).toBe(shieldDef);
});

test("Aegislash (Immortal Armament) switches forms with Intrepid Sword / Dauntless Shield rank changes", () => {
  const battle = createBattle(["킬가르도 (불멸의무구)", "팬텀", "럭키"], ["갸라도스", "윈디", "파르셀"]);
  const aegislash = battle.player;

  expect(aegislash.uniqueKey).toBe("0681-k");
  expect(aegislash.img_id).toBeNull();
  expect(aegislash.abil.name).toBe("불멸의무구");
  expect(aegislash.item).toBe("먹다남은음식");
  expect(aegislash.role).toBe("물리딜탱");

  const shieldAtk = aegislash.stat.atk;
  const shieldDef = aegislash.stat.def;

  // Starts in 불멸의방패폼 -> getAugmentedStat applies def * 1.5, atk / 1.5
  expect(getAugmentedStat(aegislash, "atk", battle)).toBe(Math.max(1, Math.floor(shieldAtk / 1.5)));
  expect(getAugmentedStat(aegislash, "def", battle)).toBe(Math.round(shieldDef * 1.5));

  const logs = [];
  const enqueue = (_bt, text) => logs.push(text);

  // Attack -> 불요의검폼 (0681-k-b), getAugmentedStat applies atk * 1.5, def / 1.5, logs only (no rank change)
  battle.turn.atk = "player";
  battle.turn.def = "npc";
  battle.turn.atkSN = 1;
  battle.turn.fastActUser = "player";
  aegislash.turn.useSkill = aegislash.skill[4]; // 야습
  skillUse(battle, enqueue);

  expect(aegislash.img_id).toBe("0681-k-b");
  expect(aegislash.stat.atk).toBeGreaterThan(shieldAtk);
  expect(aegislash.stat.def).toBeLessThan(shieldDef);
  expect(getAugmentedStat(aegislash, "atk", battle)).toBe(Math.round(aegislash.stat.atk * 1.5));
  expect(getAugmentedStat(aegislash, "def", battle)).toBe(Math.max(1, Math.floor(aegislash.stat.def / 1.5)));
  expect(aegislash.tempStatus.rank.atk).toBe(0);
  expect(aegislash.tempStatus.rank.def).toBe(0);
  expect(logs.some((t) => t.includes("[특성 불요의검]") && t.includes("공격이 올라갔다!"))).toBe(true);
  expect(logs.some((t) => t.includes("방어가 떨어졌다!"))).toBe(true);

  // King's Shield -> 불멸의방패폼 (0681-k), getAugmentedStat applies def * 1.5, atk / 1.5
  logs.length = 0;
  aegislash.resetTurn();
  battle.turn.atk = "player";
  battle.turn.def = "npc";
  aegislash.turn.useSkill = aegislash.skill[2]; // 킹실드
  skillUse(battle, enqueue);

  expect(aegislash.img_id).toBeNull();
  expect(aegislash.stat.atk).toBe(shieldAtk);
  expect(aegislash.stat.def).toBe(shieldDef);
  expect(getAugmentedStat(aegislash, "atk", battle)).toBe(Math.max(1, Math.floor(shieldAtk / 1.5)));
  expect(getAugmentedStat(aegislash, "def", battle)).toBe(Math.round(shieldDef * 1.5));
  expect(aegislash.tempStatus.rank.atk).toBe(0);
  expect(aegislash.tempStatus.rank.def).toBe(0);
  expect(logs.some((t) => t.includes("[특성 불굴의방패]") && t.includes("방어가 올라갔다!"))).toBe(true);
  expect(logs.some((t) => t.includes("공격이 떨어졌다!"))).toBe(true);

  // Attack again, then switch out resets to shield form
  aegislash.resetTurn();
  battle.turn.atk = "player";
  battle.turn.def = "npc";
  aegislash.turn.useSkill = aegislash.skill[3]; // 성스러운칼
  skillUse(battle, () => {});
  expect(aegislash.img_id).toBe("0681-k-b");

  switchPokemon(battle, "player", "playerBench1");
  expect(aegislash.img_id).toBeNull();
  expect(aegislash.stat.atk).toBe(shieldAtk);
  expect(aegislash.stat.def).toBe(shieldDef);
});
