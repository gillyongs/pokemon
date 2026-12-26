export const PokemonRecover = {
  _doRecover(battle, recoverValue, { enqueue, text, silent = false, skipRescueHood = false } = {}) {
    if (this.hp <= 0) return; // 이미 기절했으면 무시

    // 사이코노이즈 회복 봉인 상태
    if (this.tempStatus?.healBlock) {
      return;
    }

    const maxHp = this.maxHp;

    // 풀피 상태
    if (this.hp >= maxHp) {
      if (!silent && enqueue) {
        if (text && text.includes("씨뿌리기")) {
          enqueue(battle, text, "heal_seed_full");
        } else {
          enqueue(battle, "더 이상 회복할 수 없다!", "heal_already_full");
        }
      }
      return;
    }

    // 회복량 계산
    let amount = Math.floor(recoverValue || 0);
    if (amount <= 0) return;

    // 정령의 형상: 해당 포켓몬이 받는 모든 회복 효과가 50% 증가합니다.
    if (this.hasAugment?.("spiritVisage")) {
      amount = Math.round(amount * 1.5);
    }

    // 구원: 해당 포켓몬이 자신 및 아군에게 부여하는 회복 효과가 2배가 됩니다.
    if (!skipRescueHood && this.hasAugment?.("rescueHood")) {
      amount = Math.round(amount * 2);
    }

    // [증강] 태양의 호흡 (화상 중첩 시 회복량 70% 감소)
    if (this.ailment?.burn >= 2) {
      amount = Math.floor(amount * 0.3);
    }

    this.hp = Math.min(maxHp, this.hp + amount);

    if (!silent && enqueue) {
      enqueue(battle, text ?? `${this.names("는")} 체력을 회복했다!`, "heal_recover");
    }
  },

  recover(battle, recoverValue, enqueue, text, options = {}) {
    // turnEnd: 그래스필드, 희망사항, 씨뿌리기, 먹다남은음식
    // skillEffect: 회복, 아침햇살, 흡수(데스윙)
    this._doRecover(battle, recoverValue, { enqueue, text, silent: false, skipRescueHood: Boolean(options?.skipRescueHood) });
  },

  recoverNoText(battle, recoverValue, enqueue, options = {}) {
    // 회복 텍스트가 화면에 뜨지 않는 경우
    // ex: 특성 재생력
    this._doRecover(battle, recoverValue, { silent: true, skipRescueHood: Boolean(options?.skipRescueHood) });
  },

  handleResurrection(battle, recoverValue = 0.5, enqueue, option = {}) {
    const maxHp = this.maxHp;
    const targetHp = recoverValue <= 1 ? Math.max(1, Math.floor(maxHp * recoverValue)) : Math.min(maxHp, Math.floor(recoverValue));

    this.faint = false;
    this.hp = targetHp;

    this.resetAilment();
    this.resetTurn();
    this.resetUseItem?.();
    this.resetTempStatus();

    if (enqueue && !option.silent) {
      enqueue(battle, option.text ?? `${this.names("는")} 다시 싸울 수 있게 되었다!`, "heal_resurrect");
    }

    return targetHp;
  },
};
