import { createBattle } from "../../entity/Battle";
import { AUGMENT_LIST, AUGMENT_TYPE, getAugmentType } from "../../entity/Augment/AugmentData";
import { rollTeamAugments } from "../../entity/Augment/util/augmentRoll";
import { turnEnd } from "../../service/turnEnd";

test("knockout augment selection still appears when every player Pokemon has three augments", () => {
  const battle = createBattle(["갸라도스", "팬텀", "럭키"], ["윈디", "파르셀", "나인테일"], { mayhemMode: true });
  const fullAugments = AUGMENT_LIST.filter((augment) => augment.cost !== "-" && getAugmentType(augment) === AUGMENT_TYPE.NORMAL).slice(0, 3);
  const playerTeam = [battle.player, battle.playerBench1, battle.playerBench2];
  playerTeam.forEach((pokemon) => {
    pokemon.augments = [...fullAugments];
  });
  battle.player.turn.knockedOutNpcThisTurn = true;

  const queued = [];
  turnEnd(battle, (_, text, id, options) => queued.push({ text, id, options }));

  expect(queued.some(({ id, options }) => id === "end_ko_augment" && options.isAugment)).toBe(true);
  expect(rollTeamAugments([battle.player], battle)[battle.player.originalIndex].some(({ id }) => id === "anvilStat")).toBe(true);
});
