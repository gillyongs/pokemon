import { getRandomTeam } from "../calc/randomTeam";
import { abilObject, noRandomAbil } from "../entity/Ability";
import { getAllSkillSearch } from "../entity/Skill/skillList";

// 전역 testmode 및 선택된 NPC 행동 관리
export let testmode = false;
export let selectedNpcAct = null;
export const testValue = {
  searchAugmentWord: "유나",
};

const listeners = new Set();
let testmodeBeforeAutoTest = null;

export const AUTO_TEST_PRESET_PLAYER_TEAM = [
  {
    sampleName: "한카리아스",
    item: "생명의구슬",
    abil: "까칠한피부",
    skills: { 1: "아이언헤드", 2: "깨물어부수기", 3: "암석봉인", 4: "아이스스피너" },
  },
  {
    sampleName: "핫삼",
    item: "금속코트",
    abil: "테크니션",
    skills: { 1: "불릿펀치", 2: "덤벼들기", 3: "암석봉인", 4: "브레이브버드" },
  },
  {
    sampleName: "엠페르트 (특수)",
    item: "생명의구슬",
    abil: "승기",
    skills: { 1: "러스터캐논", 2: "냉동빔", 3: "문포스", 4: "악의파동" },
  },
];

export const AUTO_TEST_PRESET_NPC_TEAM = [
  {
    sampleName: "맘모꾸리",
    item: "생명의구슬",
    abil: "둔감",
    skills: { 1: "고드름떨구기", 2: "얼음뭉치", 3: "스톤샤워", 4: "깨물어부수기" },
  },
  {
    sampleName: "디아루가",
    item: "생명의구슬",
    abil: "프레셔",
    skills: { 1: "러스터캐논", 2: "파워젬", 3: "냉동빔", 4: "악의파동" },
  },
  {
    sampleName: "엘레이드",
    item: "생명의구슬",
    abil: "예리함",
    skills: { 1: "아이언헤드", 2: "소울크래시", 3: "덤벼들기", 4: "스톤샤워" },
  },
];

const FULL_RANDOM_EXCLUDED_SKILLS = new Set(["테라버스트", "앙코르", "발버둥"]);

const pickRandomItem = (arr) => arr[Math.floor(Math.random() * arr.length)];

const pickRandomSkills = (pool, count = 4) => {
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  const picked = copy.slice(0, count);
  return {
    1: picked[0],
    2: picked[1],
    3: picked[2],
    4: picked[3],
  };
};

export const getAutoTestFullRandomTeams = () => {
  const abilPool = Object.keys(abilObject).filter((name) => !noRandomAbil.includes(name));
  const skillPool = getAllSkillSearch()
    .map((sk) => sk.name)
    .filter((name) => !FULL_RANDOM_EXCLUDED_SKILLS.has(name));

  const buildRandomTeam = () =>
    getRandomTeam(3).map((sampleName) => ({
      sampleName,
      abil: pickRandomItem(abilPool),
      skills: pickRandomSkills(skillPool, 4),
    }));

  return {
    team1: buildRandomTeam(),
    team2: buildRandomTeam(),
  };
};

export const getAutoTestPresetTeams = () => ({
  team1: AUTO_TEST_PRESET_PLAYER_TEAM.map((entry) => ({ ...entry, skills: { ...entry.skills } })),
  team2: AUTO_TEST_PRESET_NPC_TEAM.map((entry) => ({ ...entry, skills: { ...entry.skills } })),
});

export let autoTestActive = false;
export let autoTestConfig = {
  difficulty: "테스트",
  teamOption: "랜덤",
  mayhemMode: true,
  autoPreset: true,
  fullRandom: false,
  randomNpcAi: false,
  playerHpMultiplier: 1,
  tickSeconds: 0.1,
};
const autoTestListeners = new Set();

export const normalizeAutoTestConfig = (partial = {}) => {
  const rawHp = Number(partial.playerHpMultiplier ?? autoTestConfig.playerHpMultiplier ?? 1);
  const playerHpMultiplier = Number.isFinite(rawHp) ? Math.min(100, Math.max(1, Math.round(rawHp))) : 1;
  const rawTick = Number(partial.tickSeconds ?? autoTestConfig.tickSeconds ?? 0.1);
  const tickSeconds = Number.isFinite(rawTick) ? Math.min(5, Math.max(0.01, Math.round(rawTick * 100) / 100)) : 0.1;
  return {
    difficulty: partial.difficulty ?? autoTestConfig.difficulty ?? "테스트",
    teamOption: partial.teamOption ?? autoTestConfig.teamOption ?? "랜덤",
    mayhemMode: partial.mayhemMode ?? autoTestConfig.mayhemMode ?? true,
    autoPreset: partial.autoPreset ?? autoTestConfig.autoPreset ?? true,
    fullRandom: partial.fullRandom ?? autoTestConfig.fullRandom ?? false,
    randomNpcAi: partial.randomNpcAi ?? autoTestConfig.randomNpcAi ?? false,
    playerHpMultiplier,
    tickSeconds,
  };
};

export const setAutoTestConfig = (partial = {}) => {
  autoTestConfig = normalizeAutoTestConfig(partial);
  if (typeof window !== "undefined") {
    window.__autoTestConfig = autoTestConfig;
  }
  autoTestListeners.forEach((fn) => fn(autoTestActive, autoTestConfig));
};

export const setAutoTestActive = (val) => {
  const nextActive = !!val;
  const prevActive = autoTestActive;
  autoTestActive = nextActive;
  if (typeof window !== "undefined") {
    window.__autoTestActive = autoTestActive;
  }

  if (nextActive && !prevActive) {
    testmodeBeforeAutoTest = testmode;
    if (testmode !== false) {
      setTestmode(false);
    }
  } else if (!nextActive && prevActive) {
    const restoreVal = testmodeBeforeAutoTest !== null ? testmodeBeforeAutoTest : true;
    testmodeBeforeAutoTest = null;
    if (testmode !== restoreVal) {
      setTestmode(restoreVal);
    }
  }

  autoTestListeners.forEach((fn) => fn(autoTestActive, autoTestConfig));
};

export const subscribeAutoTest = (listener) => {
  autoTestListeners.add(listener);
  return () => autoTestListeners.delete(listener);
};

const setTestmode = (val) => {
  testmode = val;
  if (typeof window !== "undefined") {
    window.testmode = val;
  }
  listeners.forEach((listener) => listener({ testmode, selectedNpcAct }));
};

export const setSelectedNpcAct = (val) => {
  selectedNpcAct = val;
  if (typeof window !== "undefined") {
    window.selectedNpcAct = val;
  }
  listeners.forEach((listener) => listener({ testmode, selectedNpcAct }));
};

export const subscribeTestMode = (listener) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

if (typeof window !== "undefined") {
  window.testmode = testmode;
  window.testValue = testValue;
  window.selectedNpcAct = selectedNpcAct;
  window.setTestmode = setTestmode;
  window.setSelectedNpcAct = setSelectedNpcAct;
}
