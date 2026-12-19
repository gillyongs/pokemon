import { AUGMENT_LIST, AUGMENT_TYPE, getAugmentType } from "../entity/Augment/AugmentData";
import {
  BUFF_AUGMENTS,
  PERMANENT_BUFF_AUGMENTS,
  PERMANENT_CURSE_AUGMENT,
} from "../entity/Augment/list/buffAugments";
import { NORMAL_AUGMENTS } from "../entity/Augment/list/normalAugments";
import { SYNERGY_AUGMENTS } from "../entity/Augment/list/synergyAugments";

describe("버프 증강 카테고리", () => {
  test("assigns the buff category to all buff lists and the curse entry", () => {
    const sourceAugments = [
      ...BUFF_AUGMENTS,
      ...PERMANENT_BUFF_AUGMENTS,
      PERMANENT_CURSE_AUGMENT,
    ];
    const registeredAugments = sourceAugments.map((augment) =>
      AUGMENT_LIST.find((registered) => registered.id === augment.id)
    );

    expect(registeredAugments.every((augment) => augment.categories.includes("buff"))).toBe(true);
    expect(getAugmentType(PERMANENT_CURSE_AUGMENT)).toBe(AUGMENT_TYPE.CURSE);
  });

  test("applies noFirst to regular buffs but not permanent entries", () => {
    const regularBuff = AUGMENT_LIST.find((augment) => augment.id === "axeOfDespair");
    const permanentBuff = AUGMENT_LIST.find((augment) => augment.id === "rudePureLove");
    const permanentCurse = AUGMENT_LIST.find((augment) => augment.id === "highRiskCurse");

    expect(regularBuff.noFirst).toBe(true);
    expect(permanentBuff.noFirst).toBeUndefined();
    expect(permanentCurse.noFirst).toBeUndefined();
  });

  test("registers the moved augments only in the buff list", () => {
    const movedIds = ["revolution", "onePunchMan", "allOrNothing"];
    const movedAugments = movedIds.map((id) => AUGMENT_LIST.find((augment) => augment.id === id));

    expect(movedAugments.every((augment) => augment.categories.includes("buff"))).toBe(true);
    expect(NORMAL_AUGMENTS.some((augment) => movedIds.includes(augment.id))).toBe(false);
    expect(SYNERGY_AUGMENTS.some((augment) => movedIds.includes(augment.id))).toBe(false);
    expect(AUGMENT_LIST.find((augment) => augment.id === "allOrNothing").noFirst).toBe(true);
    expect(AUGMENT_LIST.find((augment) => augment.id === "onePunchMan").noFirst).toBe(true);
    expect(AUGMENT_LIST.find((augment) => augment.id === "revolution").noFirst).toBe(true);
  });
});
