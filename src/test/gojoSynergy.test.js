import { createBattle } from "../entity/Battle";
import { AUGMENT_LIST, getAugmentStatusName } from "../entity/Augment/AugmentData";
import { AUGMENT_SYNERGY_MAP } from "../entity/Augment/util/synergy";
import { getAugmentedStat } from "../calc/getStat";
import { allSkills } from "../entity/Skill/skillList";
import skillEffectSearch from "../entity/Skill/SkillEffect";

describe("천상천하 유아독존 시너지 (아오 / 아카 / 무라사키 / 무량공처 / 반전 술식 / 천상천하 유아독존)", () => {
  const findAug = (id) => AUGMENT_LIST.find((entry) => entry.id === id);

  test("시너지 구성 및 아오 / 아카 / 무라사키 / 반전술식 / 무위전변(연속기) 스펙 확인", () => {
    expect(AUGMENT_SYNERGY_MAP.heavenAndEarth).toEqual(["lapseBlue", "reversalRed", "hollowPurple", "unlimitedVoid", "reverseCursedTechnique"]);
    expect(findAug("nahIdWin")).toBeUndefined();

    const heavenAug = findAug("heavenAndEarth");
    expect(heavenAug.synergy).toBe(true);
    expect(heavenAug.isRandom).toBe(false);

    const reverseAug = findAug("reverseCursedTechnique");
    expect(reverseAug.name).toBe("반전 술식");
    expect(reverseAug.replaceSkillName).toBe("반전술식");

    const reverseSkill = allSkills.find((s) => s.name === "반전술식");
    expect(reverseSkill.type).toBe("에스퍼");
    expect(reverseSkill.stype).toBe("buf");
    expect(reverseSkill.feature?.once).toBe(true);

    expect(findAug("lapseBlue").replaceSkillName).toBe("아오");
    expect(findAug("reversalRed").replaceSkillName).toBe("아카");
    expect(findAug("hollowPurple").replaceSkillName).toBe("무라사키");
    expect(allSkills.find((s) => s.name === "아오")).toBeTruthy();
    expect(allSkills.find((s) => s.name === "아카")).toBeTruthy();
    expect(allSkills.find((s) => s.name === "무라사키")).toBeTruthy();
  });

  test("반전술식: 필드 위 두 포켓몬 HP 반전 (최대 HP - 현재 HP, 풀피면 기절)", () => {
    const battle = createBattle(["팬텀", "윈디", "갸라도스"], ["나인테일", "파르셀", "찌르호크"]);
    const player = battle.player;
    const npc = battle.npc;
    const enqueue = jest.fn();

    player.hp = 30;
    npc.hp = npc.maxHp; // 풀피

    skillEffectSearch("반전술식")(battle, enqueue);

    expect(player.hp).toBe(player.maxHp - 30);
    expect(npc.hp).toBe(0);
    expect(npc.faint).toBe(true);
  });

  test("천상천하 유아독존: 보유자 5배, 타 아군 절반(0.5배) 감소, 기절 시 이름 유지", () => {
    const battle = createBattle(["팬텀", "윈디", "갸라도스"], ["나인테일", "파르셀", "찌르호크"]);
    const holder = battle.player;
    const ally = battle.playerBench1;

    const baseHolderCatk = getAugmentedStat(holder, "catk", battle, false);
    const baseAllyAtk = getAugmentedStat(ally, "atk", battle, false);

    holder.applyAugment(findAug("heavenAndEarth"), battle);
    expect(getAugmentedStat(holder, "catk", battle, false)).toBe(Math.round(baseHolderCatk * 5));
    expect(getAugmentedStat(ally, "atk", battle, false)).toBe(Math.max(1, Math.round(baseAllyAtk * 0.5)));

    holder.faint = true;
    holder.hp = 0;
    expect(getAugmentStatusName(findAug("heavenAndEarth"), holder, battle)).toBe("천상천하 유아독존");
  });
});
