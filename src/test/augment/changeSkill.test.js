import { createBattle } from "../../entity/Battle";
import { AUGMENT_LIST } from "../../entity/Augment/AugmentData";
import { getAllSkillSearch } from "../../entity/Skill/skillList";
import { useBattleStore } from "../../store/battleStore";

test("changeSkill (cost 3) candidates include atk/catk/natk/buf skills and exclude once/special skills", () => {
  const aug = AUGMENT_LIST.find((a) => a.id === "changeSkill");
  expect(aug).toBeDefined();
  expect(aug.name).toBe("기술 바꾸기");
  expect(aug.cost).toBe(3);

  const candidates = getAllSkillSearch();
  const names = new Set(candidates.map((s) => s.name));

  // Implemented atk, catk, natk, buf skills included
  expect(names.has("지진")).toBe(true);
  expect(names.has("섀도볼")).toBe(true);
  expect(names.has("도깨비불")).toBe(true);
  expect(names.has("방어")).toBe(true);

  // Excluded special / once / + / struggle skills
  expect(names.has("초절맹호살격난참")).toBe(false);
  expect(names.has("포화")).toBe(false);
  expect(names.has("궈렌다")).toBe(false);
  expect(names.has("만천화우")).toBe(false);
  expect(names.has("내려찍기")).toBe(false);
  expect(names.has("생츄어리")).toBe(false);
  expect(names.has("타임룰렛")).toBe(false);
  expect(names.has("반전술식")).toBe(false);
  expect(names.has("발버둥")).toBe(false);
  expect(names.has("임시스킬")).toBe(false);
  expect(names.has("기습+")).toBe(false);
  expect(names.has("물수리검+")).toBe(false);
});

test("changeSkill replaces chosen slot with selected skill and updates PP and texts", () => {
  const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"]);
  const p = battle.player;
  const aug = AUGMENT_LIST.find((a) => a.id === "changeSkill");
  const prevSkillName = p.skill[2].name;

  p.applyAugment(aug, battle, {
    replaceSlot: 2,
    replacedSkillName: prevSkillName,
    selectedSkillName: "섀도볼",
  });

  expect(p.skill[2].name).toBe("섀도볼");
  expect(p.skill[2].skillNumber).toBe(2);
  expect(p.pp[2]).toBe(p.skill[2].pp);

  const appliedAug = p.augments.find((a) => a.id === "changeSkill");
  expect(appliedAug.statusModalText(p, battle)).toContain("섀도볼");
  expect(appliedAug.screenText(p)).toContain("섀도볼");

  // Carryover to next round via initBattleRound preserves replaced skill
  useBattleStore.getState().initBattleRound({
    locationState: {
      team1: ["갸라도스", "팬텀", "럭키"],
      team2: ["윈디", "파르셀", "나인테일"],
      round: 2,
      mayhemMode: true,
      carriedAugments: {
        0: [
          {
            id: "changeSkill",
            replacedSlot: appliedAug.replacedSlot,
            replacedSkillName: appliedAug.replacedSkillName,
            selectedSkillName: appliedAug.selectedSkillName,
          },
        ],
      },
    },
    gameOption: { difficulty: "이지", teamOption: "자율", mayhemMode: true },
    queueObject: { initQueue: jest.fn(), enqueue: jest.fn() },
  });
  const nextBattle = useBattleStore.getState().battleLive;
  expect(nextBattle.player.skill[2].name).toBe("섀도볼");
});
