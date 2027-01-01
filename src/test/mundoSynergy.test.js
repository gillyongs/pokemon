import { createBattle } from "../entity/Battle";
import { AUGMENT_LIST, getAugmentDesc, getAugmentStatusModalText } from "../entity/Augment/AugmentData";
import { AUGMENT_SYNERGY_MAP } from "../entity/Augment/util/synergy";
import { getSynergyAugmentUnobtainableReason } from "../component/battleScreen/augment/AugmentSynergyPreviewModal";
import { damageCalculate } from "../calc/damageCalculate";
import { getAugmentWeight } from "../entity/Augment/util/augmentRoll";
import { getHalfStatWeight } from "../entity/Augment/util/augmentUtils";
import { applyAilment, ailmentAbleCheck } from "../service/ailment";
import { turnEnd } from "../service/turnEnd";
import skillEffectSearch from "../entity/Skill/SkillEffect";

describe("문도! 가고싶은대로 간다! 시너지 세트", () => {
  const findAug = (id) => AUGMENT_LIST.find((entry) => entry.id === id);

  test("시너지 구성, 가중치(HP 절반), 아이콘 등록 확인", () => {
    expect(AUGMENT_SYNERGY_MAP.mundoGoesWhereHePleases).toEqual(["infectedCleaver", "sadism", "masochism", "maximumDosage"]);

    const battle = createBattle(["럭키", "팬텀", "윈디"], ["갸라도스", "찌르호크", "나인테일"]);
    const blissey = battle.player;
    const expectedHpWeight = getHalfStatWeight("hp")(blissey, battle);

    ["infectedCleaver", "sadism", "masochism", "maximumDosage"].forEach((id) => {
      const aug = findAug(id);
      expect(aug).toBeTruthy();
      expect(getAugmentWeight(aug, blissey, battle)).toBeGreaterThanOrEqual(expectedHpWeight);
    });
  });

  test("오염된 대형 식칼(오염된대형식칼): 위력 10 강철타입 공격기 + 상대 최대 HP 35% 추가 데미지 + 사디즘/마조히즘 적용", () => {
    const battle = createBattle(["윈디", "럭키", "갸라도스"], ["나인테일", "팬텀", "찌르호크"]);
    const attacker = battle.player;
    const defender = battle.npc;

    attacker.applyAugment(findAug("infectedCleaver"), battle, { replaceSlot: 1, chosenSlot: 1 });
    expect(attacker.skill[1].name).toBe("오염된대형식칼");
    expect(attacker.skill[1].type).toBe("강철");
    expect(attacker.skill[1].power).toBe(10);

    battle.turn.atk = "player";
    battle.turn.def = "npc";
    battle.turn.atkSN = 1;
    attacker.turn.critical = false;
    defender.hp = 50;

    const randomSpy = jest.spyOn(Math, "random").mockReturnValue(0.5);
    try {
      const baseWithCleaver = damageCalculate(battle, 0, true);
      expect(baseWithCleaver).toBeGreaterThanOrEqual(Math.max(1, Math.floor(defender.maxHp * 0.35)));

      attacker.applyAugment(findAug("sadism"), battle);
      const withSadism = damageCalculate(battle, 0, true);
      expect(withSadism - baseWithCleaver).toBe(Math.floor(attacker.maxHp * 0.5));
    } finally {
      randomSpy.mockRestore();
    }
  });

  test("사디즘 & 마조히즘: 사디즘은 최대 HP 절반, 마조히즘은 잃은 HP 전체 추가 데미지", () => {
    const battle = createBattle(["윈디", "럭키", "갸라도스"], ["나인테일", "파르셀", "찌르호크"]);
    const attacker = battle.player;
    const defender = battle.npc;

    battle.turn.atk = "player";
    battle.turn.def = "npc";
    const atkSlot = [1, 2, 3, 4].find((s) => attacker.skill[s]?.stype === "atk" || attacker.skill[s]?.stype === "catk");
    battle.turn.atkSN = atkSlot;
    attacker.turn.critical = false;

    const randomSpy = jest.spyOn(Math, "random").mockReturnValue(0.5);
    try {
      const baseDmg = damageCalculate(battle, 0, true);

      attacker.applyAugment(findAug("sadism"), battle);
      const withSadism = damageCalculate(battle, 0, true);
      expect(withSadism - baseDmg).toBe(Math.floor(attacker.maxHp * 0.5));

      attacker.applyAugment(findAug("masochism"), battle);
      attacker.hp = attacker.maxHp - 80;
      const withBoth = damageCalculate(battle, 0, true);
      expect(withBoth - baseDmg).toBe(Math.floor(attacker.maxHp * 0.5) + 80);
    } finally {
      randomSpy.mockRestore();
    }
  });

  test("연속기 사용 시 몰왕·사디즘·마조히즘·난폭한일격·속도는곧무게는 절반 적용, 밤의수확자·거인의흡수는 예외", () => {
    const battle = createBattle(["개굴닌자", "럭키", "갸라도스"], ["나인테일", "파르셀", "찌르호크"], { difficulty: "하드" });
    const attacker = battle.player;
    const defender = battle.npc;
    attacker.extraAugmentSlots = 10;

    battle.turn.atk = "player";
    battle.turn.def = "npc";
    const shurikenSlot = [1, 2, 3, 4].find((s) => attacker.skill[s]?.name === "물수리검");
    battle.turn.atkSN = shurikenSlot;
    attacker.turn.critical = false;

    const randomSpy = jest.spyOn(Math, "random").mockReturnValue(0.5);
    try {
      const baseDmg = damageCalculate(battle, 1, true);

      attacker.applyAugment(findAug("bladeOfTheRuinedKing"), battle);
      expect(damageCalculate(battle, 1, true) - baseDmg).toBe(Math.floor(defender.hp * 0.3 * 0.5));

      const afterBotrk = damageCalculate(battle, 1, true);
      attacker.applyAugment(findAug("sadism"), battle);
      expect(damageCalculate(battle, 1, true) - afterBotrk).toBe(Math.floor(attacker.maxHp * 0.5 * 0.5));

      const afterSadism = damageCalculate(battle, 1, true);
      attacker.applyAugment(findAug("masochism"), battle);
      attacker.hp = attacker.maxHp - 80;
      expect(damageCalculate(battle, 1, true) - afterSadism).toBe(40);

      const afterMasochism = damageCalculate(battle, 1, true);
      attacker.applyAugment(findAug("brutalStrikes"), battle);
      expect(damageCalculate(battle, 1, true) - afterMasochism).toBe(Math.floor(attacker.stat.def * 0.5 * 0.5));

      const afterBrutal = damageCalculate(battle, 1, true);
      attacker.applyAugment(findAug("speedIsWeight"), battle);
      expect(damageCalculate(battle, 1, true) - afterBrutal).toBe(Math.floor(attacker.stat.speed * 0.5 * 0.5));

      const afterSpeedWeight = damageCalculate(battle, 1, true);
      attacker.applyAugment(findAug("nightHarvester"), battle);
      expect(damageCalculate(battle, 1, true) - afterSpeedWeight).toBe(Math.floor(attacker.stat.speed * 0.2));

      const afterHarvester = damageCalculate(battle, 1, true);
      const sadismBefore = Math.floor(attacker.maxHp * 0.5 * 0.5);
      attacker.applyAugment(findAug("giantAbsorption"), battle);
      const sadismDelta = Math.floor(attacker.maxHp * 0.5 * 0.5) - sadismBefore;
      expect(damageCalculate(battle, 1, true) - afterHarvester).toBe(Math.max(1, Math.floor(attacker.maxHp * 0.05)) + sadismDelta);
    } finally {
      randomSpy.mockRestore();
    }
  });

  test("화학 물질 투여: 잃은 HP만큼 최대 HP 증가 및 회복, 3턴간 매 턴 최대 HP의 70% 회복", () => {
    const battle = createBattle(["럭키", "윈디", "갸라도스"], ["나인테일", "파르셀", "찌르호크"]);
    const player = battle.player;
    const enqueue = jest.fn();

    const originMaxHp = player.maxHp;
    const missing = 100;
    player.hp = originMaxHp - missing;

    player.applyAugment(findAug("maximumDosage"), battle, { replaceSlot: 4, chosenSlot: 4 });
    expect(player.skill[4].name).toBe("화학물질투여");

    battle.turn.atk = "player";
    battle.turn.def = "npc";
    skillEffectSearch("화학물질투여")(battle, enqueue);

    // 최대 HP +100, HP도 +100 회복 (원래 최대 HP로 회복)
    expect(player.maxHp).toBe(originMaxHp + missing);
    expect(player.hp).toBe(originMaxHp);
    expect(player.tempStatus.chemicalDosageTurns).toBe(3);

    // 턴 종료마다 3턴 동안 최대 HP의 70% 회복
    player.hp = 10;
    turnEnd(battle, enqueue);
    expect(player.hp).toBe(10 + Math.floor(player.maxHp * 0.7));
    expect(player.tempStatus.chemicalDosageTurns).toBe(2);

    turnEnd(battle, enqueue);
    turnEnd(battle, enqueue);
    expect(player.tempStatus.chemicalDosageTurns).toBeNull();
  });

  test("문도! 가고싶은대로 간다!: 상태이상에 걸린 뒤 제거 및 최대 HP 15% 회복 (ailmentAbleCheck 통과)", () => {
    const battle = createBattle(["럭키", "윈디", "갸라도스"], ["팬텀", "파르셀", "찌르호크"]);
    const player = battle.player;
    const npc = battle.npc;
    const enqueue = jest.fn();

    player.applyAugment(findAug("mundoGoesWhereHePleases"), battle);
    expect(ailmentAbleCheck(battle, "화상", player, npc)).toBe(true);

    player.hp = Math.floor(player.maxHp * 0.5);
    const beforeHp = player.hp;

    applyAilment("화상", battle, "player", enqueue);
    expect(player.ailment.burn).toBeNull();
    expect(player.hp).toBe(beforeHp + Math.floor(player.maxHp * 0.15));
    const burnLogs = enqueue.mock.calls.map((c) => c[1]).join("\n");
    expect(burnLogs).toContain("화상을 입었다");
    expect(burnLogs).toContain("상태이상을 제거했다!");

    const afterBurnHp = player.hp;
    applyAilment("혼란", battle, "player", enqueue);
    expect(player.tempStatus.confuse).toBeNull();
    expect(player.hp).toBe(afterBurnHp + Math.floor(player.maxHp * 0.15));
  });

  test("필살기 증강 설명 순서 & 돌격조끼 착용 중 변화기 증강 프리뷰 문구", () => {
    const battle = createBattle(["윈디", "럭키", "갸라도스"], ["팬텀", "파르셀", "찌르호크"]);
    const player = battle.player;

    const maxDosageAug = findAug("maximumDosage");
    expect(getAugmentDesc(maxDosageAug, player, battle).trim().endsWith("한번 사용 후 원래 기술로 되돌아갑니다.")).toBe(true);
    const statusText = getAugmentStatusModalText(maxDosageAug, player, battle, { replacedSkillName: "몸통박치기" });
    expect(statusText.trim().endsWith("한번 사용 후 원래 기술로 되돌아갑니다.")).toBe(true);

    player.item = "돌격조끼";
    expect(getSynergyAugmentUnobtainableReason(maxDosageAug, player, battle)).toBe("돌격조끼를 지니지 않을 때 등장");
  });
});
