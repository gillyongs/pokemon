# 증강 등장(추첨) 로직 정리

현재 코드베이스에 구현되어 있는 증강 분류, 추첨 파이프라인, 가중치, 시너지 보정, 중복/배타 필터링 및 라운드 이월 규칙을 정리한 문서입니다.

---

## 1. 관련 파일 위치

| 역할 | 파일 경로 |
| :--- | :--- |
| 증강 데이터 · 조건 · 가중치 · 시너지 맵 · 배타 그룹 | `src/entity/Augment/AugmentData.js` |
| 증강 추첨 엔진 (`rollAugments`, `rollTeamAugments`, 시너지/가중치 계산) | `src/calc/augmentRoll.js` |
| 배틀 중 증강 선택 모달 & 테스트 모드 검색 자격 검사 | `src/component/battleScreen/augment/AugmentSelectModal.js` |
| 시너지 미리보기 모달(획득 가능/불가 표시) | `src/component/battleScreen/augment/AugmentSynergyPreviewModal.js` |
| 라운드 종료 증강 이월 모달 (`noCarryover` 처리) | `src/component/battleScreen/augment/AugmentCarryoverModal.js` |
| 증강 장착 · 시너지 공명 활성화/해제 | `src/entity/Pokemon/Methods/PokemonAugment.js` |
| 배틀 시작/종료 시 증강 롤 트리거 & 이월 복원 | `src/store/battleStore.js` |

---

## 2. 증강 분류 및 랜덤 풀 진입 조건

### 2-1. 증강 타입 구분 (`AugmentData.js`)
- **시너지 증강** (`synergy: true` 또는 `AUGMENT_SYNERGY_MAP` 키): 조건 만족 시 자동 부여. 랜덤 풀 제외.
- **저주/디버프 증강** (`curse: true` / `permanent: true`): 일반 랜덤 풀 제외.
- **버프 증강** (`buf: true`):
  - `cost === "-"`이면서 `weight !== "-"`이고 `isRandom !== false`인 **즉발형 버프**(예: `돌진`, `커져라!`, `나노강화제`, `넌 강해졌다 돌격해!`)만 랜덤 풀 진입 가능.
- **일반 증강** (`isNormalAugment(aug)`): 위 셋에 해당하지 않는 증강. 포켓몬당 **최대 3개 슬롯 제한**을 받음(단, `cost === "-"` 즉발형은 슬롯 제한/누적에서 제외).

### 2-2. `isRollableAugmentType(aug)` (`augmentRoll.js`)
랜덤 추첨 후보(`available`)가 되려면 아래 조건을 모두 만족해야 합니다.
1. `isRollableAugmentType(aug) === true` (일반 증강 또는 `buf && cost === "-" && weight !== "-" && isRandom !== false`)
2. `aug.isRandom !== false`
3. `aug.weight !== "-"`
4. `getAugmentWeight(aug, pokemon, battle) > 0`
5. `isFull` (일반 증강 3칸 보유 완료)인 경우 **`aug.cost === "-"`인 즉발형만** 허용
6. `!pokemon.hasAugment(aug.id)` (본인이 이미 보유한 증강 제외)
7. `typeof aug.isEligible !== "function"` 이거나 `aug.isEligible(pokemon, battle, team, options) === true`

---

## 3. 가중치 계산 (`getAugmentWeight`)

1. **교체 증강 균등 분배** (`REPLACEMENT_AUGMENT_IDS`, 총 9종):
   - 대상: `rouletteWheel`, `scout`, `marriedPokemon`, `magikarpJump`, `blackNight`, `sacrificeGod`, `threeBears`, `ninjaAppeared`, `geniusOfTransformation`
   - 포켓몬의 일반 증강 수 $n$에 따라 교체 증강 전체 합산 가중치를 $500 / (n + 1)$로 고정하고, 현재 풀에 남은 교체 증강 개수로 균등 분배합니다.
   - `jinanSangae` 또는 `rudePureLove` 보유 시 가중치 `0`으로 차단됩니다.
2. **일반/즉발 증강 가중치**:
   - `aug.weight`(또는 `aug.getWeight`)가 함수이면 `(pokemon, battle)`을 넘겨 동적으로 계산합니다.
   - 값이 `undefined`이면 기본값 `100`, `"-"` / `false` / `null` / `0 이하`면 풀에서 제외됩니다.

---

## 4. 추첨 파이프라인

### 4-1. 단일 포켓몬 추첨 (`rollAugments(pokemon, count = 3, battle, options)`)
1. `available` 필터링으로 후보 풀 생성.
2. **최우선 0번 슬롯 계산** (`getPriorityTopAugment`):
   - `smashDown` 보유 시 현재 `smashDownStage + 1` 단계 후속 즉발 증강(`1~6단계`).
   - 플라엣테(`0670`) 또는 단단지(`0213`)가 `진화의휘석`을 지닌 경우 `eviolite` 증강.
   - 단, `isFull` 상태이면서 해당 증강이 일반 증강이면 0번 고정 제외.
3. **시너지 보정 증강 계산** (`getForcedSynergyAugment`): 조건 충족 시 1칸 우선 확보.
4. **슬롯 채우기 순서**:
   1. `priorityTop`이 있으면 먼저 추가 + `MUTUALLY_EXCLUSIVE_MAP` 배타 증강 제거.
   2. `isFull`이면 `anvilStat`(모루) 추가 / 아니면 `forced`(시너지 보정) 추가 + 배타 제거.
   3. 팀에 `gamblingAddict`(도박 중독)가 있으면 `GAMBLE_BONUS_AUGMENT_IDS` (`russianRoulette`, `oddEven`, `highRiskHighReturn`) 중 1개 가중치 추첨 추가 + 배타 제거.
   4. 남은 칸을 `pool`에서 가중치 랜덤 추첨 (`pickWeightedIndex`) + 뽑힐 때마다 배타 제거.
5. 결과 배열을 Fisher-Yates 셔플로 섞은 뒤:
   - `isFull`이면 `anvilStat`을 강제로 **0번 인덱스(최상단)** 로 이동(없었으면 마지막 칸 대체 삽입).
   - `priorityTop`이 있으면 강제로 **0번 인덱스(최상단)** 로 이동(없었으면 마지막 칸 대체 삽입).

### 4-2. 팀 전체 동시 추첨 (`rollTeamAugments(team, battle, options)`)
`AugmentSelectModal`에서 팀 3마리의 선택지를 동시에 생성할 때 사용합니다.
- 전체 루프 동안 `globalPickedIds = new Set()`을 공유하여 **한 모달 안에서 포켓몬 간 선택지 중복을 최대한 회피**합니다.
- 각 포켓몬마다 `available` 필터링 후, 풀을 두 그룹으로 나눕니다:
  - `unused`: 앞 포켓몬 선택지에 아직 나오지 않은 증강 (`!globalPickedIds.has(id)`)
  - `already`: 앞 포켓몬 선택지에 이미 나온 증강 (`globalPickedIds.has(id)`)
- 채우기 우선순위:
  1. `priorityTop` (공유 풀 `globalPickedIds`에 등록하지 않음)
  2. `isFull`이면 `anvilStat` (`globalPickedIds` 미등록) / 아니면 `forced` (`globalPickedIds`에 등록)
  3. `gamblingAddict` 보정 픽 (`gambleUnused` 우선, 없으면 `gambleAlready`)
  4. `unused`에서 부족분 채우기 (`globalPickedIds`에 등록)
  5. `unused`가 고갈되어 3칸이 안 채워졌을 때만 `already`에서 폴백 채우기
- 셔플 후 `isFull` → `anvilStat` 최상단, `priorityTop` → 최상단 배치.

---

## 5. 시너지 보정 등장 (`getForcedSynergyAugment`)

포켓몬이 시너지 재료 증강을 모으기 시작했을 때 나머지 재료를 확률적으로 1칸 확정 등장시키는 로직입니다.

1. `AUGMENT_SYNERGY_MAP` 순회:
   - 본인 또는 팀이 이미 해당 시너지 버프(`buffId`)를 보유 중이면 제외 (`pokemon.hasAugment(buffId) || pokemon.hasAugmentOnTeam(buffId)`).
   - 해당 포켓몬의 보유 개수 `owned.length >= threshold`(대부분 3) 이거나 남은 재료(`missing`)가 없으면 제외.
2. **예외 규칙**: 서로 다른 시너지의 증강을 각각 1개씩 총 2개 이상 보유 중일 때는 보정을 적용하지 않습니다.
   - 단, 보유한 1개의 증강이 2개 시너지에 동시에 속한 경우(교차 시너지)는 정상 작동.
3. **발동 확률**:
   - 특정 시너지를 **2개** 보유 중이면 **50%** 확률로 `missing` 중 1개 등장.
   - 시너지 증강을 **1개**만 보유 중이면 **70%** 확률로 `missing` 중 1개 등장.
4. 위 확률 판정을 통과하면 `availablePool`에 있는 `missingCandidates` 중 무작위 1개를 선택합니다.

---

## 6. 상호 배타 및 중복·자격 제한 현황

### 6-1. `MUTUALLY_EXCLUSIVE_AUGMENT_GROUPS` (한 롤 내 동시 출현 방지)
현재 5개 그룹만 정의되어 있으며, 추첨 루프에서 하나가 뽑히면 같은 그룹의 다른 증강을 `pool`(`unused`/`already`)에서 제거합니다.
1. `["revivePiece", "maxRevive"]`
2. 교체 증강 9종: `["marriedPokemon", "rouletteWheel", "scout", "magikarpJump", "blackNight", "sacrificeGod", "threeBears", "ninjaAppeared", "geniusOfTransformation"]`
3. 능력치 전환 4종: `["swordAndShield", "specialSwordAndShield", "ksante", "hhgghgg"]`
4. 테라스탈·다이맥스 4종: `["terastal", "terastalOrb", "dynamax", "dynamaxBand"]`
5. 나노강화제 2종: `["nanoEnhancer", "youArePoweredUp"]`

### 6-2. 개별 `isEligible` 내 팀 단위 제한 목록

| 분류 | 증강 ID | 제한 조건 |
| :--- | :--- | :--- |
| 팀 중복 금지 (`hasAugmentOnTeam`) | `smallCuteCreature`, `smallCuteCreature2`, `smallCuteCreature3` | 팀 내 동일 ID 보유 시 차단 + 이전 단계가 팀에 있어야 다음 단계 등장 |
| 팀 중복 금지 (`hasAugmentOnTeam`) | `giantSoldierOfStone`, `waterOmotics`, `holyElfBlessing` | 팀 내 동일 ID 보유 시 차단 |
| 팀 중복 금지 (`hasAugmentOnTeam`) | `powerBond` | 강철 타입 + 팀 내 미보유 |
| 팀 중복 금지 (`hasAugmentOnTeam`) | `hyperBody`, `haste`, `sharpEyes` | 팀 내 동일 ID 보유 시 차단 |
| 팀 파생 차단 (`hasAugmentOnTeam`) | `rudePureLove` | 팀 내 `jinanSangae` 보유 시 차단 (트레이드 모드 전용) |
| 팀 파생 차단 (`hasAugmentOnTeam`) | `furubeYurayura` | 팀 내 `butItRefused` 보유 시 차단 |
| 기믹 팀/라운드 중복 차단 | `dynamax`, `terastal`, `terastalOrb`, `dynamaxBand` | `hasTeamGimmickItemOrAugment` + `battle.roundGimmickAugments` |
| 팀 내 포켓몬 중복 차단 | 교체 증강 11종 (`legendaryTitan`, `soaring`, `klinklangGear`, `mewtwoStrikesBack`, `veteranPrivilege`, `threeThousandYears`, `evioliteShuckle`, `magikarpJump`, `blackNight`, `ninjaAppeared`, `geniusOfTransformation`) | `hasPokemonOnTeam`으로 해당 도감 번호가 이미 팀에 있으면 차단 (모두 HP 50% 이상 조건 동반) |

### 6-3. 주요 특수 자격 조건
- **배틀 선두 전용 (`isBattlePlayerActive`)**: `strongestAttackFirst`(배틀 시작 증강 한정), `furubeYurayura`, `dynamax`, `terastal`, `russianRoulette`, `oddEven`, `tailwind`, `intimidate`, `stealthRock`, `stickyWeb`, `heroesNeverDie`, `nanoEnhancer`, `youArePoweredUp`, `soundBarrier`, `nigerundayo` 등.
- **1회성 250위력/연타 증강 (`createOnceUpgradeAugment`)**: `mancheonhwau`, `gworenda`는 조건 없이 등장, 그 외는 물리/특수 판별(`isPhysicalPokemon` / `isSpecialPokemon`).
- **상태이상 조건**: `sunBreathing` · `grandmasChiliOil`은 `canInflictBurn`, `godok`은 `canInflictPoison`.

---

## 7. 라운드 이월과 시너지 공명

- **시너지 공명 (`PokemonAugment.checkAugmentSynergies`)**:
  - 증강 획득/제거 시 `AUGMENT_SYNERGY_MAP`을 검사해 `ownedCount >= threshold`이면 시너지 버프를 자동 부여합니다.
  - `somehowWorkOut`만 예외적으로 `team.some(...)`을 검사해 팀 합산으로 판정하며, 나머지 시너지는 **해당 포켓몬 1마리의 보유 증강** 기준으로 판정합니다.
  - `echoOfHero`, `mapleWarrior`, `millenniumShield`, `somehowWorkOut`은 팀 내 1마리에게만 시너지 버프 객체가 부여됩니다.
- **라운드 이월 (`AugmentCarryoverModal.js`, `battleStore.js`)**:
  - `cost === "-"`이면서 `buf`가 아닌 일반 즉발형은 `pokemon.augments`에 저장되지 않습니다.
  - `buf: true` + `noCarryover: true`인 즉발형 버프(`rush`, `growUp`, `nanoEnhancer`, `youArePoweredUp` 등)는 해당 라운드 동안만 `augments`에 유지되고, 다음 라운드로 이월되지 않아 다음 라운드에 다시 등장할 수 있습니다.

---

## 8. 현재 구조에서 확인된 미비점 (개선 검토 사항)

1. **타 팀원 보유 증강 및 시너지 세트 미차단**:
   - 위 6-2의 일부 증강을 제외하면, 다른 팀원이 `ludensEcho`를 가지고 있어도 나머지 팀원에게 `ludensEcho`, `rabadonsDeathcap`, `voidStaff`가 그대로 등장합니다.
2. **시너지 미리보기 모달 불일치 (`AugmentSynergyPreviewModal.js`)**:
   - `checkSynergyAugmentUnobtainable`가 본인 보유 / `MUTUALLY_EXCLUSIVE_MAP` / `isEligible`만 검사하므로, 팀 차단 규칙 추가 시 이곳도 함께 동기화해야 합니다.
3. **교차 시너지 연쇄 차단 여부**:
   - `sunfireCape`, `sunfireAegis`, `aThousandBlazingSuns`, `butItRefused`, `gworenda` 등 복수 시너지에 걸친 증강을 팀 단위로 막을 때 연관된 다른 시너지까지 같이 차단되는 점을 고려해야 합니다.
4. **즉발형(`cost === "-"`) 제외 원칙**:
   - `모루`, `돌진`, `나노강화제`, `비트에 몸을 맡겨라!`, `궈렌다` 같은 `cost === "-"` 즉발형은 팀 차단에서 제외해야 풀 고갈이나 같은 라운드 내 사용 제약을 피할 수 있습니다.
