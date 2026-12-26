import { checkPassiveEndure } from "../../../service/damage/endure";
import { restoreDynamax } from "../../Skill/DymaxMove";

export const PokemonGetDamage = {
  addShield(shieldConfig) {
    if (!this.shields) this.shields = [];
    const rawAmount = Math.max(0, Math.floor(Number(shieldConfig?.amount || 0)));
    const caster = shieldConfig?.source || this;
    const spiritMult = this.hasAugment?.("spiritVisage") && shieldConfig?.id !== "iAmYourShield" ? 1.5 : 1;
    const rescueMult = caster?.hasAugment?.("rescueHood") && shieldConfig?.id !== "iAmYourShield" ? 2 : 1;
    const amount = Math.round(rawAmount * spiritMult * rescueMult);
    if (amount <= 0) return null;

    const rawMax = Math.floor(Number(shieldConfig.maxAmount || rawAmount));
    const computedMax = Math.max(amount, Math.round(rawMax * spiritMult * rescueMult));
    const entry = {
      id: shieldConfig.id || `shield_${Date.now()}`,
      name: shieldConfig.name || "보호막",
      amount,
      maxAmount: computedMax,
      decayPerTurn: Math.max(0, Math.floor(Number(shieldConfig.decayPerTurn || 0))),
      damageScale: typeof shieldConfig.damageScale === "number" ? shieldConfig.damageScale : 1,
      accepts: shieldConfig.accepts || "all",
      color: shieldConfig.color || "#38bdf8",
      stripeColor: shieldConfig.stripeColor || null,
      ...(shieldConfig.removeOnAttack ? { removeOnAttack: true } : {}),
    };

    const existingIdx = this.shields.findIndex((s) => s.id === entry.id);
    if (existingIdx !== -1 && shieldConfig.accumulate) {
      const existing = this.shields[existingIdx];
      existing.amount += amount;
      existing.maxAmount = Math.max(existing.maxAmount || 0, existing.amount);
      return existing;
    }
    if (existingIdx !== -1 && !shieldConfig.stack) {
      this.shields[existingIdx] = entry;
    } else {
      this.shields.push(entry);
    }
    return entry;
  },

  _doesShieldAccept(shield, context = {}) {
    const { accepts } = shield;
    if (!accepts || accepts === "all") return true;
    if (typeof accepts === "function") return Boolean(accepts(context));
    if (accepts === "atk" || accepts === "catk") return context?.stype === accepts;
    if (accepts === "direct") return context?.source === "direct";
    return true;
  },

  absorbShieldDamage(damage, context = {}) {
    let remaining = Math.max(0, Math.floor(Number(damage || 0)));
    if (remaining <= 0 || !Array.isArray(this.shields) || this.shields.length === 0) {
      return { absorbed: 0, remaining };
    }

    let totalAbsorbed = 0;
    for (const shield of this.shields) {
      if (remaining <= 0) break;
      if (!shield || shield.amount <= 0 || !this._doesShieldAccept(shield, context)) continue;

      const scale = typeof shield.damageScale === "number" && shield.damageScale > 0 ? shield.damageScale : 1;
      const maxAbsorbable = scale === 1 ? shield.amount : Math.floor(shield.amount / scale);
      const absorbed = Math.min(remaining, Math.max(1, maxAbsorbable));
      const shieldCost = scale === 1 ? absorbed : Math.min(shield.amount, Math.ceil(absorbed * scale));

      shield.amount = Math.max(0, shield.amount - shieldCost);
      if (shield.removeOnAttack && context?.source === "attack") {
        shield.amount = 0;
      }
      remaining -= absorbed;
      totalAbsorbed += absorbed;
    }

    this.shields = this.shields.filter((s) => s && s.amount > 0);
    return { absorbed: totalAbsorbed, remaining };
  },

  decayShields() {
    if (!Array.isArray(this.shields) || this.shields.length === 0) return [];
    const expired = [];
    this.shields.forEach((shield) => {
      if (!shield || shield.amount <= 0 || !shield.decayPerTurn) return;
      shield.amount = Math.max(0, shield.amount - shield.decayPerTurn);
      if (shield.amount === 0) {
        expired.push(shield);
      }
    });
    this.shields = this.shields.filter((s) => s && s.amount > 0);
    return expired;
  },

  getDamage(battle, enqueue, damageValue, text, context = {}) {
    // 기준 = 급소 없음, 탈 안 까임, 멀스 적용 안됨
    // field: 스텔스록
    // onHit: 특성(철가시), 울멧
    // turnEnd: 상태이상(독, 화상), 씨뿌리기, 마그마스톰
    // skillEffect: 생구, 무릎차기 빗나감, 반동, 대다출동
    const rawDamage = Math.floor(damageValue);
    const { remaining: damage } = this.absorbShieldDamage(rawDamage, { source: "direct", ...context });
    const prevHp = this.hp;
    let actualDamage = 0;
    let endureResult = null;

    if (damage > 0 && this.hp - damage <= 0) {
      endureResult = checkPassiveEndure(this);
    }

    if (endureResult) {
      // [증강] 하지만 버텨냈다(사전발동), 아무일도 없었다, 에어맨이 쓰러지지않아
      actualDamage = Math.max(0, prevHp - 1);
    } else if (damage > 0) {
      actualDamage = this._applyDamage(damage);
    }

    if (actualDamage > 0 && this.turn) {
      this.turn.damagedThisTurn = true; // 워모그, 화강암 방패
    }

    if (text) {
      enqueue(battle, text, "poke_get_dmg");
    }

    if (endureResult) {
      enqueue(battle, endureResult.endureText, endureResult.endureKey);
    }

    if (this.hp <= 0) {
      this.handleFaint(battle, enqueue);
    }
    if (this.hp > 0) {
      this.tryJamung(battle, enqueue);
    }

    return actualDamage;
  },

  _applyDamage(damage) {
    const prevHp = this.hp;
    this.hp = Math.max(this.hp - damage, 0);
    return prevHp - this.hp; // 실제 입은 데미지 (흡혈 계산용)
  },

  // 기절 처리
  handleFaint(battle, enqueue) {
    // damage (attack, confuse, getDamage)
    // 길동무, 치유소원 & 초승달춤, 자폭, 목숨걸기, [증강] 러시안룰렛/동귀어진에서도 사용
    this.hp = 0;
    this.faint = true;
    this.shields = [];
    // resetTurn은 하지 않는다
    this.resetAilment();
    restoreDynamax(this);
    this.resetTempStatus();

    // 메자이의 영혼약탈자: 기절 시 중첩 3개 감소 (스냅샷 반영을 위해 enqueue 직전에 처리)
    if (this.hasAugment?.("mejaisSoulstealer")) {
      const mejaiAug = this.augments?.find((a) => a.id === "mejaisSoulstealer");
      const curStack = Number(this.mejaiStack ?? mejaiAug?.mejaiStack ?? 0);
      const nextStack = Math.max(0, curStack - 3);
      this.mejaiStack = nextStack;
      if (mejaiAug) {
        mejaiAug.mejaiStack = nextStack;
      }
    }
    enqueue(battle, `${this.names("는")} 쓰러졌다!`, "poke_faint");

    const opposingActive = this === battle?.npc ? battle?.player : this === battle?.player ? battle?.npc : null;
    const damagedList = Array.isArray(this.damagedBy) ? this.damagedBy.filter(Boolean) : [];
    const addStack = (poke, augId, stackKey, delta) => {
      const aug = poke.augments?.find((a) => a && a.id === augId);
      const next = Number(poke[stackKey] ?? aug?.[stackKey] ?? 0) + delta;
      poke[stackKey] = next;
      if (aug) aug[stackKey] = next;
      return next;
    };
    damagedList.forEach((pokemon) => {
      const isKo = pokemon === opposingActive;
      const delta = isKo ? 2 : 1;
      if (pokemon.hasAugment?.("driveLens")) {
        addStack(pokemon, "driveLens", "driveLensStack", delta);
        enqueue(battle, `[증강 드라이브렌즈] ${pokemon.name}의 특수공격이 증가했다!`, isKo ? "ko_drive_lens" : "assist_drive_lens", { triggerPokemon: pokemon });
      }
      if (pokemon.hasAugment?.("accelList")) {
        addStack(pokemon, "accelList", "accelListStack", delta);
        enqueue(battle, `[증강 액샐리스트] ${pokemon.name}의 공격이 증가했다!`, isKo ? "ko_accel_list" : "assist_accel_list", { triggerPokemon: pokemon });
      }
    });
    this.damagedBy = [];

    if (battle?.duelActive && (this === battle.player || this === battle.npc)) {
      battle.duelActive = false;
      const winnerSide = this === battle.npc ? "player" : "npc";
      const winnerPoke = battle[winnerSide];
      if (winnerPoke && !winnerPoke.faint && winnerPoke.hp > 0) {
        if (!battle.duelWinCount) battle.duelWinCount = { player: 0, npc: 0 };
        battle.duelWinCount[winnerSide] = (battle.duelWinCount[winnerSide] || 0) + 1;
        enqueue(battle, `[증강 일기토] ${winnerSide === "player" ? "우리" : "상대"} 편이 일기토에서 승리하여 이번 라운드 동안 모든 능력치가 2배가 되었다!`, "aug_duel_win");
      }
    }

    if (battle?.domainExpansionActive && (this === battle.player || this === battle.npc)) {
      battle.domainExpansionActive = false;
    }

    // 델타스트림 / 시작의바다 / 끝의대지 기절 시 날씨 종료 처리
    battle.emit("pokemonLeave", { leavingPokemon: this, enqueue, reason: "faint" });
  },

  tryJamung(battle, enqueue) {
    // [증강] 회개 해야지?: HP가 절반 이하가 되면 즉시 최대 회복 & 못 슬롯/데미지 증가
    if (this.hasAugment?.("rememberPunishment") && !this.faint && this.hp > 0 && !this.tempStatus?.healBlock) {
      const maxHp = this.maxHp;
      if (this.hp <= Math.floor(maxHp / 2)) {
        if (!this.agument) this.agument = {};
        const nextStack = Number(this.agument.punishmentStack || 0) + 1;
        this.agument.punishmentStack = nextStack;
        const targetNailCount = Math.min(4, 2 + nextStack);
        const curSlots = Array.isArray(this.godsProvidenceNailSlots) ? [...this.godsProvidenceNailSlots].map(Number) : [];
        const remaining = [1, 2, 3, 4].filter((s) => Boolean(this.skill?.[s]) && !curSlots.includes(s));
        if (curSlots.length < targetNailCount && remaining.length > 0) {
          const extraSlot = remaining[Math.floor(Math.random() * remaining.length)];
          this.godsProvidenceNailSlots = [...curSlots, extraSlot].sort((a, b) => a - b);
        }
        this.recover(battle, maxHp, enqueue, `[증강 회개 해야지?] ${this.names("는")} 체력을 최대로 회복했다!`);
      }
    }

    // attackDmage에서도 사용
    const atkTeam = this.team === "npc" ? "player" : "npc";
    const atkPokemon = battle[atkTeam];
    const atkAbil = atkPokemon.abil?.name;

    const noBerryAbil = ["혼연일체(흑)", "혼연일체(백)", "긴장감"];
    if (noBerryAbil.includes(atkAbil)) return;

    if (this.item === "자뭉열매" && !this.tempStatus?.healBlock) {
      const maxHp = this.maxHp;
      if (this.hp <= Math.floor(maxHp / 2)) {
        this.recover(battle, Math.floor(maxHp / 4), enqueue, `[아이템 자뭉열매] ${this.names("는")} 자뭉열매로 인해 조금 회복했다!`);
        this.consumeItem();
      }
    }
  },
};
