import { trackDailyVisit, trackRunRound, getKstDateString } from "../config/analytics";
import "../config/testMode";

describe("analytics tracking", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.setTestmode(false);
    global.fetch = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({ ok: true }) }));
  });

  afterEach(() => {
    window.setTestmode(true);
  });

  test("does not track when testmode is true", () => {
    window.setTestmode(true);
    expect(trackDailyVisit()).toBe(false);
    expect(trackRunRound({ round: 1, isNewRun: true })).toBeNull();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test("trackDailyVisit sends visit once per KST day", () => {
    expect(trackDailyVisit()).toBe(true);
    expect(global.fetch).toHaveBeenCalledTimes(1);
    const body = JSON.parse(global.fetch.mock.calls[0][1].body);
    expect(body.type).toBe("visit");
    expect(body.date).toBe(getKstDateString());
    expect(body.clientId).toBeTruthy();

    // Second call same day should not re-send
    expect(trackDailyVisit()).toBe(false);
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  test("trackRunRound reuses runId across rounds and creates new runId on round 1", () => {
    const r1 = trackRunRound({ round: 1, difficulty: "노말", mayhemMode: true, isNewRun: true });
    const r2 = trackRunRound({ round: 2, difficulty: "노말", mayhemMode: true, isNewRun: false });
    expect(r1).toBe(r2);

    const rNew = trackRunRound({ round: 1, difficulty: "하드", mayhemMode: false, isNewRun: true });
    expect(rNew).not.toBe(r1);
    expect(global.fetch).toHaveBeenCalledTimes(3);
  });
});
