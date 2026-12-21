import { hasSynergyStackOptions, syncPokemonSynergies } from "../../Augment/util/synergy";
import { findAugmentById } from "../../Augment/util/augmentRegistry";
import { AUGMENT_TYPE, getAugmentType, getMaxAugmentSlots, getNormalAugmentCount, isSkillAugment, isExclusiveAugment } from "../../Augment/util/augmentRules";

export const PokemonAugment = {
  // 특정 증강을 지니고 있는지 체크
  hasAugment(nameOrId) {
    if (!this.augments || !Array.isArray(this.augments)) return false;
    const cleanTarget = typeof nameOrId === "string" ? nameOrId.replace(/\s/g, "") : null;
    return this.augments.some((aug) => {
      if (typeof aug === "string") return aug === nameOrId || (cleanTarget && aug.replace(/\s/g, "") === cleanTarget);
      return aug.id === nameOrId || aug.name === nameOrId || (cleanTarget && aug.name && aug.name.replace(/\s/g, "") === cleanTarget);
    });
  },

  // 증강 추가
  // battleStore: 증강 선택, 다음 라운드 이월, 아수라장 샘플 고유 증강
  // 증강을 추가로 얻는 증강들: 하이리스크하이리턴 / 무례하긴순애야, 포켓몬퀴즈 / 교체쪽 다수 /
  applyAugment(augment, battle, options) {
    if (!this.augments) {
      this.augments = [];
    }
    const augId = typeof augment === "string" ? augment : augment.id;
    const fullAug = findAugmentById(augId);
    const augObj = typeof augment === "object" ? { ...(fullAug || {}), ...augment } : { ...(fullAug || {}), id: augment };
    const isInstant = augObj.cost === "-";

    const augType = getAugmentType(augObj);
    if (augType === AUGMENT_TYPE.CURSE) {
      augObj.curse = true;
      delete augObj.buf;
      delete augObj.synergy;
    } else if (augType === AUGMENT_TYPE.SYNERGY) {
      augObj.synergy = true;
      augObj.isForced = true; // 직접 선택되거나 적용된 시너지는 조건 없이 무조건 활성화
      delete augObj.buf;
      delete augObj.curse;
    } else if (augType === AUGMENT_TYPE.BUFF) {
      augObj.buf = true;
      delete augObj.curse;
      delete augObj.synergy;
    }

    // 일반 증강만 최대 슬롯 제한 적용 (버프, 저주, 시너지, 기술, 전용 증강은 슬롯 제한 없음)
    if (augType === AUGMENT_TYPE.NORMAL && !isSkillAugment(augObj) && !isExclusiveAugment(augObj)) {
      if (getNormalAugmentCount(this) >= getMaxAugmentSlots(this, battle) && !isInstant) return false;
    }
    if (!isInstant && this.hasAugment(augId)) {
      if ((augObj.buf || augObj.synergy) && hasSynergyStackOptions(options)) {
        const existingBuf = this.augments.find((a) => a.id === augId);
        if (existingBuf && typeof existingBuf.onApply === "function") {
          existingBuf.onApply(this, battle, options);
        }
      }
      return false;
    }

    // 코스트 '-'인 일반 즉발형 증강은 누적되지 않음 (단, 버프는 라운드 동안 유지)
    if (!isInstant || augObj.buf) {
      if (options?.acquiredOrder !== undefined) {
        augObj.acquiredOrder = options.acquiredOrder;
      } else if (augObj.acquiredOrder === undefined) {
        this._augmentCounter = (this._augmentCounter || 0) + 1;
        augObj.acquiredOrder = this._augmentCounter;
      }
      if (Array.isArray(this.augments) && Object.isExtensible(this.augments)) {
        this.augments.push(augObj);
      } else {
        this.augments = [...(this.augments || []), augObj];
      }
    }

    if (typeof augObj === "object" && augObj.onApply) {
      augObj.onApply(this, battle, options);
    }

    // 3종 증강 세트 공명 시너지 체크 (조건 충족 시 활성화, 미충족 시 비활성화)
    syncPokemonSynergies(this, battle);

    return true;
  },

  // applyAugment 이후 시너지 활성화 여부 확인
};
