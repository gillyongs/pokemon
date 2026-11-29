// Google Apps Script 웹 앱 배포 후 발급받은 URL을 아래에 붙여넣으세요.
// 예: "https://script.google.com/macros/s/AKfycb.../exec"
export const FEEDBACK_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbylASHD0hFcUcgrZHdrIZfqNP_q2d2or0jHzb5dli_T8eXJCcGkRfeC1bd8l4xAk9vnIg/exec";

export const FEEDBACK_MAX_NICKNAME_LENGTH = 10;
export const FEEDBACK_MAX_CONTENT_LENGTH = 300;
export const FEEDBACK_COOLDOWN_MS = 10000;

export const isFeedbackConfigured = () => Boolean(FEEDBACK_SCRIPT_URL && FEEDBACK_SCRIPT_URL.trim());

/**
 * Google Apps Script 웹 앱에서 건의 목록을 조회한다.
 * @returns {Promise<Array<{id: string|number, nickname: string, content: string, createdAt: string, reply?: string}>>}
 */
export const fetchFeedbackList = async () => {
  if (!isFeedbackConfigured()) {
    return [];
  }
  const url = `${FEEDBACK_SCRIPT_URL.trim()}?t=${Date.now()}`;
  const res = await fetch(url, { method: "GET" });
  if (!res.ok) {
    throw new Error(`건의 목록을 불러오지 못했습니다. (${res.status})`);
  }
  const data = await res.json();
  if (data?.ok === false) {
    throw new Error(data.error || "건의 목록 조회에 실패했습니다.");
  }
  return Array.isArray(data?.items) ? data.items : [];
};

/**
 * Google Apps Script 웹 앱으로 새 건의를 저장한다.
 * CORS preflight를 피하기 위해 text/plain으로 JSON 본문을 전송한다.
 */
export const submitFeedback = async ({ nickname, content }) => {
  if (!isFeedbackConfigured()) {
    throw new Error("Google Apps Script URL이 아직 설정되지 않았습니다.");
  }
  const cleanNickname = (nickname || "").trim().slice(0, FEEDBACK_MAX_NICKNAME_LENGTH) || "ㅇㅇ";
  const cleanContent = (content || "").trim().slice(0, FEEDBACK_MAX_CONTENT_LENGTH);
  if (!cleanContent) {
    throw new Error("내용을 입력해 주세요.");
  }

  const res = await fetch(FEEDBACK_SCRIPT_URL.trim(), {
    method: "POST",
    headers: {
      "Content-Type": "text/plain;charset=utf-8",
    },
    body: JSON.stringify({
      nickname: cleanNickname,
      content: cleanContent,
    }),
  });
  if (!res.ok) {
    throw new Error(`저장에 실패했습니다. (${res.status})`);
  }
  const data = await res.json();
  if (data?.ok === false) {
    throw new Error(data.error || "저장에 실패했습니다.");
  }
  return (
    data?.item || {
      id: Date.now(),
      nickname: cleanNickname,
      content: cleanContent,
      createdAt: new Date().toISOString(),
    }
  );
};
