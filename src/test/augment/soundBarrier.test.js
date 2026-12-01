import { createBattle } from "../../entity/Battle";
import { AUGMENT_LIST } from "../../entity/Augment/AugmentData";
import { turnEnd } from "../../service/turnEnd";

test("soundBarrier grants 600 temporary shield to all allies, absorbs damage before HP, allows normal HP recovery, and decays 200 per turn", () => {
  const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
  const aug = AUGMENT_LIST.find((a) => a.id === "soundBarrier");
  expect(aug).toBeDefined();
  expect(aug.name).toBe("비트에 몸을 맡겨라!");
  expect(aug.cost).toBe("-");
  expect(aug.isEligible(battle.player, battle)).toBe(true);
  expect(aug.isEligible(battle.playerBench1, battle)).toBe(false);

  const p = battle.player;
  const maxHp = p.maxHp;
  p.hp = maxHp - 100;

  p.applyAugment(aug, battle);

  // All allies receive 600 shield without modifying maxHp
  expect(p.maxHp).toBe(maxHp);
  expect(p.totalShield).toBe(600);
  expect(p.shields[0].color).toBe("#38bdf8");
  expect(battle.playerBench1.totalShield).toBe(600);
  expect(battle.playerBench2.totalShield).toBe(600);

  // Recovering HP heals up to maxHp while preserving 600 shield
  p.recover(battle, 100, () => {});
  expect(p.hp).toBe(maxHp);
  expect(p.totalShield).toBe(600);

  // 200 damage consumes shield first (600 -> 400), HP untouched
  p.getDamage(battle, () => {}, 200, "200 데미지");
  expect(p.totalShield).toBe(400);
  expect(p.hp).toBe(maxHp);

  // 405 damage consumes remaining 400 shield and deals 5 damage to HP
  p.getDamage(battle, () => {}, 405, "405 데미지");
  expect(p.totalShield).toBe(0);
  expect(p.hp).toBe(maxHp - 5);

  // Re-apply and verify 200/turn decay at turn end
  p.applyAugment(aug, battle);
  expect(p.totalShield).toBe(600);
  turnEnd(battle, () => {});
  expect(p.totalShield).toBe(400);
  expect(battle.playerBench1.totalShield).toBe(400);
});

test("extensible shield supports damageScale and category-filtered shields (e.g., catk-only)", () => {
  const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
  const p = battle.player;
  const startHp = p.hp;

  // Half-damage shield: 200 incoming damage only costs 100 shield
  p.addShield({ id: "halfShield", amount: 300, damageScale: 0.5 });
  const r1 = p.absorbShieldDamage(200, { source: "attack", stype: "atk" });
  expect(r1).toEqual({ absorbed: 200, remaining: 0 });
  expect(p.totalShield).toBe(200);
  expect(p.hp).toBe(startHp);

  // Special-only shield ignores physical ("atk") damage and absorbs special ("catk") damage
  p.shields = [];
  p.addShield({ id: "magicShield", amount: 150, accepts: "catk" });
  const physRes = p.absorbShieldDamage(80, { source: "attack", stype: "atk" });
  expect(physRes).toEqual({ absorbed: 0, remaining: 80 });
  expect(p.totalShield).toBe(150);

  const specRes = p.absorbShieldDamage(100, { source: "attack", stype: "catk" });
  expect(specRes).toEqual({ absorbed: 100, remaining: 0 });
  expect(p.totalShield).toBe(50);
});
