import { createBattle } from "../../entity/Battle";
import { AUGMENT_LIST, AUGMENT_SYNERGY_MAP, getAugmentScreenText, getBlockedAugmentIdsForPokemon, getMaxAugmentSlots, getSynergyThreshold, isAugmentSlotsFull } from "../../entity/Augment/AugmentData";
import { rollTeamAugments, getForcedSynergyAugment } from "../../entity/Augment/util/augmentRoll";
import { getAugmentedStat } from "../../calc/getStat";
import { criticalCalculate } from "../../calc/criticalCalculate";
import { resolveTriggerBanner } from "../../util/triggerBannerResolver";

describe("team augment rules and slot behavior", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("blocks teammate-held augments, round buffs, and single-synergy sets, while allowing cross-synergy overlaps", () => {
    const battle = createBattle(["팬텀", "갸라도스", "윈디"], ["나인테일", "파르셀", "럭키"]);
    const [p1, p2, p3] = [battle.player, battle.playerBench1, battle.playerBench2];

    const ludens = AUGMENT_LIST.find((a) => a.id === "ludensEcho");
    const rush = AUGMENT_LIST.find((a) => a.id === "rush");
    p1.applyAugment(ludens, battle);
    p2.applyAugment(rush, battle);

    // p2/p3 cannot roll ludensEcho, rabadonsDeathcap, voidStaff, or rush
    const blockedForP2 = getBlockedAugmentIdsForPokemon(p2, battle);
    expect(blockedForP2.has("ludensEcho")).toBe(true);
    expect(blockedForP2.has("rabadonsDeathcap")).toBe(true);
    expect(blockedForP2.has("voidStaff")).toBe(true);

    const blockedForP3 = getBlockedAugmentIdsForPokemon(p3, battle);
    expect(blockedForP3.has("rush")).toBe(true);
    expect(blockedForP3.has("ludensEcho")).toBe(true);
    expect(blockedForP3.has("rabadonsDeathcap")).toBe(true);
    expect(blockedForP3.has("voidStaff")).toBe(true);

    const rolledP3 = rollTeamAugments([p3], battle, { count: 50 })[p3.originalIndex];
    expect(rolledP3.some((a) => ["ludensEcho", "rabadonsDeathcap", "voidStaff", "rush"].includes(a.id))).toBe(false);
  });

  test("cross-synergy unlocks only for holders of matching synergy augments and stays blocked for blank teammate C", () => {
    const battle = createBattle(["갸라도스", "윈디", "럭키"], ["팬텀", "파르셀", "나인테일"]);
    const [p1, p2, p3] = [battle.player, battle.playerBench1, battle.playerBench2];

    const spiritVisage = AUGMENT_LIST.find((a) => a.id === "spiritVisage");
    const sunfireCape = AUGMENT_LIST.find((a) => a.id === "sunfireCape");
    const aThousandBlazingSuns = AUGMENT_LIST.find((a) => a.id === "aThousandBlazingSuns");
    p1.applyAugment(spiritVisage, battle);
    p1.applyAugment(sunfireCape, battle);
    p2.applyAugment(aThousandBlazingSuns, battle);

    // B (holds aThousandBlazingSuns -> praiseTheSun & superheatedGladius): gets sunfireCape, sunfireAegis, sunBreathing; blocked from giantAbsorption-only
    const blockedForP2 = getBlockedAugmentIdsForPokemon(p2, battle);
    expect(blockedForP2.has("thornmail")).toBe(true);
    expect(blockedForP2.has("warmogsArmor")).toBe(true);
    expect(blockedForP2.has("sunfireCape")).toBe(false);
    expect(blockedForP2.has("sunfireAegis")).toBe(false);
    expect(blockedForP2.has("sunBreathing")).toBe(false);

    // C (holds nothing): ALL giantAbsorption, praiseTheSun, superheatedGladius augments are blocked
    const blockedForP3 = getBlockedAugmentIdsForPokemon(p3, battle);
    ["thornmail", "warmogsArmor", "spiritVisage", "sunfireAegis", "sunfireCape", "aThousandBlazingSuns", "sunBreathing", "salamandra", "flamingKatana"].forEach((id) => {
      expect(blockedForP3.has(id)).toBe(true);
    });

    // Self-owned cross-synergy augment is still blocked for A
    const blockedForP1 = getBlockedAugmentIdsForPokemon(p1, battle);
    expect(blockedForP1.has("sunfireCape")).toBe(true);
    expect(blockedForP1.has("sunfireAegis")).toBe(false);
  });

  test("anvilStat only appears when slots are full and always takes slot 0 even with smashDown upgrade", () => {
    const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
    const p1 = battle.player;
    const anvilStat = AUGMENT_LIST.find((a) => a.id === "anvilStat");

    expect(isAugmentSlotsFull(p1, battle)).toBe(false);
    expect(anvilStat.isEligible(p1, battle)).toBe(false);
    expect(rollTeamAugments([p1], battle, { count: 100 })[p1.originalIndex].some((a) => a.id === "anvilStat")).toBe(false);

    // Fill 3 slots including smashDown
    const smashDown = AUGMENT_LIST.find((a) => a.id === "smashDown");
    const normals = AUGMENT_LIST.filter((a) => a.cost !== "-" && a.id !== "smashDown" && a.weight !== "-" && !a.buf && !a.curse && !a.synergy).slice(0, 2);
    p1.applyAugment(smashDown, battle, { replaceSlot: 1 });
    normals.forEach((n) => p1.applyAugment(n, battle));

    expect(isAugmentSlotsFull(p1, battle)).toBe(true);
    expect(anvilStat.isEligible(p1, battle)).toBe(true);

    const fullRoll = rollTeamAugments([p1], battle)[p1.originalIndex];
    expect(fullRoll[0].id).toBe("anvilStat");
    expect(fullRoll[1].id).toBe("hardSmashDown");

    const teamMap = rollTeamAugments([p1, battle.playerBench1, battle.playerBench2], battle);
    const p1Key = p1.originalIndex ?? p1.id ?? 0;
    expect(teamMap[p1Key][0].id).toBe("anvilStat");
    expect(teamMap[p1Key][1].id).toBe("hardSmashDown");
  });

  test("removes eviolite priority top logic and uses 50%/30% forced synergy rates", () => {
    const battle = createBattle(["플라엣테", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
    const floette = battle.player;
    floette.item = "진화의휘석";
    const rolled = rollTeamAugments([floette], battle)[floette.originalIndex];
    expect(rolled.some((a) => a.id === "eviolite")).toBe(false);

    // Synergy rate: 1 owned -> 50% (0.49 passes, 0.51 fails)
    const gengar = battle.playerBench1;
    gengar.applyAugment(AUGMENT_LIST.find((a) => a.id === "ludensEcho"), battle);
    jest.spyOn(Math, "random").mockReturnValueOnce(0.51);
    expect(getForcedSynergyAugment(gengar, null, battle)).toBeNull();
    jest.spyOn(Math, "random").mockReturnValueOnce(0.49).mockReturnValueOnce(0);
    expect(getForcedSynergyAugment(gengar, null, battle)).not.toBeNull();

    // 2 owned -> 30% (0.31 fails, 0.29 passes)
    gengar.applyAugment(AUGMENT_LIST.find((a) => a.id === "rabadonsDeathcap"), battle);
    jest.spyOn(Math, "random").mockReturnValueOnce(0.31);
    expect(getForcedSynergyAugment(gengar, null, battle)).toBeNull();
    jest.spyOn(Math, "random").mockReturnValueOnce(0.29).mockReturnValueOnce(0);
    expect(getForcedSynergyAugment(gengar, null, battle)?.id).toBe("voidStaff");

    // Different synergies (1 + 1 = 2 owned) -> 30% union of both synergies' missing augments
    const hardBattle = createBattle(["팬텀", "갸라도스", "윈디"], ["나인테일", "파르셀", "럭키"], { difficulty: "하드", mayhemMode: true });
    const p = hardBattle.player;
    p.applyAugment(AUGMENT_LIST.find((a) => a.id === "ludensEcho"), hardBattle);
    p.applyAugment(AUGMENT_LIST.find((a) => a.id === "metronome"), hardBattle);
    jest.spyOn(Math, "random").mockReturnValueOnce(0.31);
    expect(getForcedSynergyAugment(p, null, hardBattle)).toBeNull();
    jest.spyOn(Math, "random").mockReturnValueOnce(0.29).mockReturnValueOnce(0);
    const unionPicked = getForcedSynergyAugment(p, null, hardBattle);
    expect(["rabadonsDeathcap", "voidStaff", "doubleMetronome", "tripleMetronome"]).toContain(unionPicked?.id);

    // Once any synergy is activated (even with free slots in Hard mode) -> disabled (null)
    p.applyAugment(AUGMENT_LIST.find((a) => a.id === "rabadonsDeathcap"), hardBattle);
    p.applyAugment(AUGMENT_LIST.find((a) => a.id === "voidStaff"), hardBattle);
    expect(p.hasAugment("mejaisSoulstealer")).toBe(true);
    jest.spyOn(Math, "random").mockReturnValueOnce(0.01).mockReturnValueOnce(0);
    expect(getForcedSynergyAugment(p, null, hardBattle)).toBeNull();
  });

  test("supports dynamic extraAugmentSlots in getMaxAugmentSlots and applyAugment", () => {
    const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
    const p1 = battle.player;
    expect(getMaxAugmentSlots(p1, battle)).toBe(3);

    p1.extraAugmentSlots = 1;
    expect(getMaxAugmentSlots(p1, battle)).toBe(4);

    const normals = AUGMENT_LIST.filter((a) => a.cost !== "-" && a.weight !== "-" && !a.buf && !a.curse && !a.synergy).slice(0, 4);
    normals.slice(0, 3).forEach((n) => expect(p1.applyAugment(n, battle)).toBe(true));
    expect(isAugmentSlotsFull(p1, battle)).toBe(false);
    expect(p1.applyAugment(normals[3], battle)).toBe(true);
    expect(isAugmentSlotsFull(p1, battle)).toBe(true);
  });

  test("scales base augment slots by battle difficulty (이지 3, 노말 4, 하드 5)", () => {
    const easyBattle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"], { difficulty: "이지", mayhemMode: true });
    const normalBattle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"], { difficulty: "노말", mayhemMode: true });
    const hardBattle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"], { difficulty: "하드", mayhemMode: true });

    expect(getMaxAugmentSlots(easyBattle.player, easyBattle)).toBe(3);
    expect(getMaxAugmentSlots(normalBattle.player, normalBattle)).toBe(4);
    expect(getMaxAugmentSlots(hardBattle.player, hardBattle)).toBe(5);

    hardBattle.player.extraAugmentSlots = 2;
    expect(getMaxAugmentSlots(hardBattle.player, hardBattle)).toBe(7);

    const normals = AUGMENT_LIST.filter((a) => a.cost !== "-" && a.weight !== "-" && !a.buf && !a.curse && !a.synergy && typeof a.isEligible !== "function").slice(0, 5);
    normals.slice(0, 4).forEach((n) => expect(normalBattle.player.applyAugment(n, normalBattle)).toBe(true));
    expect(isAugmentSlotsFull(normalBattle.player, normalBattle)).toBe(true);
    expect(normalBattle.player.applyAugment(normals[4], normalBattle)).toBe(false);
  });

  test("party buffs (haste, sharpEyes, hyperBody) grant round buff objects to whole team including holder and persist on teammates if holder is replaced", () => {
    const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"], { difficulty: "하드", mayhemMode: true });
    const [p1, p2] = [battle.player, battle.playerBench1];

    const p2BaseAtk = getAugmentedStat(p2, "atk", battle);
    const p2BaseDef = getAugmentedStat(p2, "def", battle);
    const p2BaseSpeed = getAugmentedStat(p2, "speed", battle);
    const p2BaseMaxHp = p2.maxHp;

    p1.applyAugment(AUGMENT_LIST.find((a) => a.id === "echoOfHero"), battle);
    p1.applyAugment(AUGMENT_LIST.find((a) => a.id === "millenniumShield"), battle);
    p1.applyAugment(AUGMENT_LIST.find((a) => a.id === "haste"), battle);
    p1.applyAugment(AUGMENT_LIST.find((a) => a.id === "sharpEyes"), battle);
    p1.applyAugment(AUGMENT_LIST.find((a) => a.id === "hyperBody"), battle);

    expect(p1.hasAugment("mapleWarrior")).toBe(true);
    // Holder has both source augment and round buff
    expect(p1.hasAugment("haste")).toBe(true);
    expect(p1.hasAugment("hasteBuff")).toBe(true);
    expect(p1.hasAugment("sharpEyes")).toBe(true);
    expect(p1.hasAugment("sharpEyesBuff")).toBe(true);
    expect(p1.hasAugment("hyperBody")).toBe(true);
    expect(p1.hasAugment("hyperBodyBuff")).toBe(true);
    // Teammate receives round buffs without legacy flags
    expect(p2.hasAugment("hasteBuff")).toBe(true);
    expect(p2.hasAugment("sharpEyesBuff")).toBe(true);
    expect(p2.hasAugment("hyperBodyBuff")).toBe(true);
    expect(p2.hasHyperBodyBuff).toBeUndefined();

    // echoOfHero (*1.4) + mapleWarrior (*1.15)
    expect(getAugmentedStat(p2, "atk", battle)).toBe(Math.round(Math.round(p2BaseAtk * 1.4) * 1.15));
    // mapleWarrior (*1.15) + millenniumShield (*2)
    expect(getAugmentedStat(p2, "def", battle)).toBe(Math.round(Math.round(p2BaseDef * 1.15) * 2));
    // hasteBuff (+40) + mapleWarrior (*1.15)
    expect(getAugmentedStat(p2, "speed", battle)).toBe(Math.round((p2BaseSpeed + 40) * 1.15));
    expect(p2.maxHp).toBe(Math.round(p2BaseMaxHp * 1.6));

    // sharpEyesBuff grants +15% crit even without battle arg
    jest.spyOn(Math, "random").mockReturnValueOnce(0.15);
    expect(criticalCalculate(0, p2)).toBe(true);

    // If p1 loses augments (e.g. replaced), p2 keeps round buffs for the battle
    p1.augments = [];
    expect(p2.hasAugment("hasteBuff")).toBe(true);
    expect(p2.hasAugment("sharpEyesBuff")).toBe(true);
    expect(p2.hasAugment("hyperBodyBuff")).toBe(true);
    expect(getAugmentedStat(p2, "speed", battle)).toBe(p2BaseSpeed + 40);
    expect(p2.maxHp).toBe(Math.round(p2BaseMaxHp * 1.6));
  });

  test("all synergies (including 4-component gamblingAddict) activate at 3 components", () => {
    Object.entries(AUGMENT_SYNERGY_MAP).forEach(([synergyId, requiredIds]) => {
      expect(getSynergyThreshold(synergyId, requiredIds)).toBe(3);
    });

    const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"], { difficulty: "하드", mayhemMode: true });
    const p1 = battle.player;
    ["lifeIsOneShot", "allOrNothing", "revolution"].forEach((id) => {
      p1.applyAugment(AUGMENT_LIST.find((a) => a.id === id), battle, { targetStat: "atk" });
    });
    expect(p1.hasAugment("gamblingAddict")).toBe(true);

    // Multiline augment name (revolution) resolves trigger banner cleanly
    const revAug = AUGMENT_LIST.find((a) => a.id === "revolution");
    const screenText = getAugmentScreenText(revAug, p1, "", { revolutionResult: "success" });
    const resolved = resolveTriggerBanner(battle, screenText, "bs_aug_gain", { triggerPokemon: p1 });
    expect(resolved.triggerBanner?.augmentId).toBe("revolution");
    expect(resolved.triggerBanner?.name).toBe("실패하면 반역, 성공하면 혁명 아닙니까!");
  });
});
