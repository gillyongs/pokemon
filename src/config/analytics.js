import { FEEDBACK_SCRIPT_URL, isFeedbackConfigured } from "./feedbackBoard";
import { testmode, autoTestActive } from "./testMode";

const CLIENT_ID_KEY = "pokemon_client_id";
const LAST_VISIT_DATE_KEY = "pokemon_last_visit_date";
const CURRENT_RUN_ID_KEY = "pokemon_current_run_id";

export const getKstDateString = (nowMs = Date.now()) => {
  const kst = new Date(nowMs + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
};

const makeRandomId = (prefix) => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

export const getOrCreateClientId = () => {
  try {
    let id = window.localStorage.getItem(CLIENT_ID_KEY);
    if (!id) {
      id = makeRandomId("u");
      window.localStorage.setItem(CLIENT_ID_KEY, id);
    }
    return id;
  } catch {
    return makeRandomId("u");
  }
};

export const getOrCreateRunId = (forceNew = false) => {
  try {
    if (!forceNew) {
      const existing = window.sessionStorage.getItem(CURRENT_RUN_ID_KEY);
      if (existing) return existing;
    }
    const nextId = makeRandomId("r");
    window.sessionStorage.setItem(CURRENT_RUN_ID_KEY, nextId);
    return nextId;
  } catch {
    return makeRandomId("r");
  }
};

const postAnalytics = (payload) => {
  if (testmode !== false || autoTestActive || !isFeedbackConfigured() || typeof fetch !== "function") return;
  try {
    fetch(FEEDBACK_SCRIPT_URL.trim(), {
      method: "POST",
      headers: {
        "Content-Type": "text/plain;charset=utf-8",
      },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // 분석 전송 실패는 게임 진행에 영향을 주지 않음
  }
};

export const trackDailyVisit = () => {
  if (typeof window === "undefined" || testmode !== false || autoTestActive) return false;
  const today = getKstDateString();
  try {
    const lastVisit = window.localStorage.getItem(LAST_VISIT_DATE_KEY);
    if (lastVisit === today) return false;
    window.localStorage.setItem(LAST_VISIT_DATE_KEY, today);
  } catch {
    // ignore storage errors
  }

  postAnalytics({
    type: "visit",
    date: today,
    clientId: getOrCreateClientId(),
  });
  return true;
};

export const trackRunRound = ({ round = 1, difficulty = "노말", mayhemMode = false, teamOption = "자율", result = "playing", isNewRun = false } = {}) => {
  if (typeof window === "undefined" || testmode !== false || autoTestActive) return null;
  const runId = getOrCreateRunId(Boolean(isNewRun));
  postAnalytics({
    type: "runProgress",
    runId,
    clientId: getOrCreateClientId(),
    date: getKstDateString(),
    round: Number(round) || 1,
    difficulty,
    mayhemMode: Boolean(mayhemMode),
    teamOption,
    result,
  });
  return runId;
};
