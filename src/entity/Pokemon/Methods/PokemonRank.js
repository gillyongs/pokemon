import { getStatName, getStatName2, getMultiplier } from "../../../calc/rankStat";
export const PokemonRank = {
  // 부가효과(skillEffect.js), 끈적끈적네트(field.js), 메테오빔(skillUse.js)
  // 위협/불굴의검/방패(ability.js), 자기과신(damage.js), 지구력(onHit.js) 에서 사용
  applyRankChange(battle, enqueue, rankType, rankValue, abilText, isOpponent = false, isMoldBreaker = false) {
    // abilText: "[특성 위협]"
    // isOpponent: 상대방에 의한 랭크변화 여부 (클리어바디, 미러아머)
    // isMoldBreaker: 상대방 "기술"에 의한 랭크변화일때 상대방 특성이 틀깨기이면 true -> 끈끈넷은 틀깨기가 적용이 안되기에 따로 추가
    const rank = this.tempStatus.rank;

    if (this.abil?.name === "심술꾸러기") {
      rankValue = -rankValue;
    }

    // 클리어바디: 상대방에 의한 랭크 감소를 막음
    // 부가효과, 위협, 끈끈넷
    // 단, 틀깨기 포켓몬의 공격에 의한거면 막을 수 없음 (즉 끈끈넷은 막힘)
    if (isOpponent && rankValue < 0 && this.abil?.name === "클리어바디") {
      if (!isMoldBreaker) {
        enqueue(battle, `[특성 클리어바디] ${this.name}의 ${getStatName2(rankType)} 떨어지지 않았다!`, "rank_clearbody");
        return;
      }
    }

    // 미러아머: 상대방에 의한 랭크 감소를 반사함
    // 단, 틀깨기 포켓몬의 공격에 의한거면 반사되지 않음 (즉 끈끈넷은 반사됨)
    if (isOpponent && rankValue < 0 && this.abil?.name === "미러아머") {
      if (!isMoldBreaker) {
        enqueue(battle, `[특성 미러아머] ${this.name}의 미러아머로 능력 다운 효과를 되받아쳤다!`, "rank_mirror_armor");
        const enemy = this.team === "player" ? battle?.npc : battle?.player;
        if (enemy && !enemy.faint) {
          if (enemy.abil?.name === "클리어바디") {
            enqueue(battle, `[특성 클리어바디] ${enemy.name}의 ${getStatName2(rankType)} 떨어지지 않았다!`, "rank_mirror_clearbody");
          } else {
            // 미러아머로 반사한 랭크다운은 미러아머로 반사되지 않는다 (무한반사 방지)
            // isOpponent를 false로 호출하기에 무한반사 되지 않음
            enemy.rankUp(battle, enqueue, rankType, rankValue, null, false);
          }
        }
        return;
      }
    }

    if (rankType === "all") {
      const stats = ["atk", "def", "catk", "cdef", "speed"];
      stats.forEach((st) => {
        rank[st] += rankValue;
        if (rank[st] > 6) rank[st] = 6;
        if (rank[st] < -6) rank[st] = -6;
      });
    } else {
      // 상한/하한 검사
      let rankText2 = `${this.name}의 ${getStatName2(rankType)}`; //공격'은' 더 이상 올라갈 수 없다!
      if (rankValue < 0 && rank[rankType] <= -6) {
        enqueue(battle, `${rankText2} 더 이상 떨어질 수 없다!`, "rank_min_limit");
        return;
      }
      if (rankValue > 0 && rank[rankType] >= 6) {
        enqueue(battle, `${rankText2} 더 이상 올라갈 수 없다!`, "rank_max_limit");
        return;
      }

      rank[rankType] += rankValue;
      if (rank[rankType] > 6) rank[rankType] = 6;
      if (rank[rankType] < -6) rank[rankType] = -6;
    }

    let rankText = `${this.name}의 ${getStatName(rankType)}`; //공격'이' 크게 올랐다!

    if (rankValue > 2 || rankValue < -2) rankText += " 매우";
    else if (rankValue >= 2 || rankValue <= -2) rankText += " 크게";

    if (rankValue > 0) rankText += " 올라갔다!";
    if (rankValue < 0) rankText += " 떨어졌다!";

    if (abilText) rankText = `${abilText} ${rankText}`;

    const triggerSide = isOpponent ? (this.team === "player" ? "npc" : "player") : this.team;
    enqueue(battle, rankText, "rank_change", { triggerSide });

    // [시너지] 출정: 스피드가 랭크업할 때 공격과 특수공격도 같이 랭크업 (공/특공 모두 6랭크면 미발동)
    if ((rankType === "speed" || rankType === "all") && rankValue > 0 && this.hasAugment?.("warpath") && !this.faint) {
      const canAtkUp = this.canRankUp("atk", 1);
      const canCatkUp = this.canRankUp("catk", 1);
      if (canAtkUp && canCatkUp) {
        const delta = this.abil?.name === "심술꾸러기" ? -rankValue : rankValue;
        rank.atk = Math.max(-6, Math.min(6, (rank.atk ?? 0) + delta));
        rank.catk = Math.max(-6, Math.min(6, (rank.catk ?? 0) + delta));
        let warpathText = `${this.name}의 공격과 특수공격이`;
        if (delta > 2 || delta < -2) warpathText += " 매우";
        else if (delta >= 2 || delta <= -2) warpathText += " 크게";
        warpathText += delta > 0 ? " 올라갔다!" : " 떨어졌다!";
        enqueue(battle, `[시너지 출정] ${warpathText}`, "rank_change", { triggerSide: this.team });
      } else if (canAtkUp) {
        this.rankUp(battle, enqueue, "atk", rankValue, "[시너지 출정]", false);
      } else if (canCatkUp) {
        this.rankUp(battle, enqueue, "catk", rankValue, "[시너지 출정]", false);
      }
    }

    // 승기 / 오기: 상대에 의해 능력치가 떨어졌을 때 발동
    if (isOpponent && rankValue < 0) {
      // 끈끈넷에 발동하는거 맞음
      if (this.abil?.name === "승기") {
        this.rankUp(battle, enqueue, "catk", 2, "[특성 승기]", false);
      } else if (this.abil?.name === "오기") {
        this.rankUp(battle, enqueue, "atk", 2, "[특성 오기]", false);
      }
    }
  },

  canRankUp(statKey, direction = "up") {
    const rank = this.tempStatus.rank;
    let isUp = direction === "up" || (typeof direction === "number" ? direction > 0 : true);

    if (this.abil?.name === "심술꾸러기") {
      isUp = !isUp;
    }

    if (statKey === "all") {
      const stats = ["atk", "def", "catk", "cdef", "speed"];
      return stats.some((st) => (isUp ? (rank[st] ?? 0) < 6 : (rank[st] ?? 0) > -6));
    }

    const currentRank = rank[statKey] ?? 0;
    return isUp ? currentRank < 6 : currentRank > -6;
  },

  rankUp(battle, enqueue, rankType, rankValue, abilText, isOpponent, isMoldBreaker) {
    this.applyRankChange(battle, enqueue, rankType, rankValue, abilText, isOpponent, isMoldBreaker);
    this.checkWhiteHerb(battle, enqueue);
  },

  // 인파이트로 방,특방 떨군거 하양허브로 한번에 회복되게 하려고 함수 따로 팜
  rankUpMulti(battle, enqueue, rankArr, abilText, isOpponent, isMoldBreaker) {
    rankArr.forEach(({ stat, value }) => {
      this.applyRankChange(battle, enqueue, stat, value, abilText, isOpponent, isMoldBreaker);
    });

    this.checkWhiteHerb(battle, enqueue);
  },

  checkWhiteHerb(battle, enqueue) {
    // 하양허브: 마이너스가 된 능력치를 0으로 되돌린다 (발동 후 소모)
    // 인파이트처럼 여러 능력치가 동시에 떨어지는 경우 전부 되돌림
    if (this.item !== "하양허브" || this.faint) return;
    const rank = this.tempStatus.rank;
    const dropped = Object.keys(rank).filter((key) => rank[key] < 0);
    if (dropped.length === 0) return;
    dropped.forEach((key) => {
      rank[key] = 0;
    });
    this.consumeItem();
    enqueue(battle, `[아이템 하양허브] ${this.names("는")} 하양허브로 떨어진 능력을 원래대로 되돌렸다!`, "rank_white_herb");
    // 디버프를 받기 전 상태로 되돌리는게 아니라, 랭크다운된 능력치를 제로로 만드는게 맞음
  },

  maxStat() {
    // 가장 높은 능력치 종류를 리턴하는 함수 (ex: "speed")
    // 아이템, 특성은 반영되지 않고 기본 능력치와 랭크 변화만 적용된다
    // 고대활성, 비스트부스트에 사용
    const stat = this.stat;
    const ranks = this.tempStatus.rank;

    // 각 능력치별 랭크 보정값 반영
    const statWithMultiplier = {
      atk: stat.atk * getMultiplier(ranks.atk),
      def: stat.def * getMultiplier(ranks.def),
      catk: stat.catk * getMultiplier(ranks.catk),
      cdef: stat.cdef * getMultiplier(ranks.cdef),
      speed: stat.speed * getMultiplier(ranks.speed),
    };
    // 가장 큰 값의 key 리턴
    const [maxKey] = Object.entries(statWithMultiplier).reduce((prev, curr) => (curr[1] > prev[1] ? curr : prev));

    return maxKey;
  },

  resetRank() {
    Object.keys(this.tempStatus.rank).forEach((key) => {
      this.tempStatus.rank[key] = 0;
    });
  },
};
