# 코스트 제거에 따른 특이사항 있는 증강 목록

증강 코스트 UI 및 다음 라운드 이월 코스트 제한을 제거함에 따라, 기존에 코스트 기반 밸런스/메커니즘에 의존하던 증강과 라운드 한정(`noCarryover`) 증강을 정리한 문서입니다.

---

## 1. 코스트 수치 자체가 핵심 메커니즘인 증강 (2종 — 리밸런스 필요)

| ID | 증강명 | 기존 메커니즘 | 코스트 제거 후 특이사항 | 관련 파일 |
| :--- | :--- | :--- | :--- | :--- |
| `powerOfKing` | 그 힘이야말로 왕인 까닭이다 | 공격/특수공격 +50~500 선택, 수치 50당 코스트 +1 | 패널티가 사라져 무조건 최대치(`+500`)를 선택하게 됨 | `src/entity/Augment/list/normalAugments.js`, `src/component/battleScreen/augment/select/AugmentPowerOfKingView.js` |
| `revolution` | 실패하면 반역, 성공하면 혁명 아닙니까! | 코스트 1당 성공 확률 +10% (성공 시 올스탯 2배 / 실패 시 0.5배) | 패널티가 사라져 무조건 `100%`를 선택하게 됨 | `src/entity/Augment/list/synergyAugments.js`, `src/component/battleScreen/augment/select/AugmentRevolutionView.js` |

---

## 2. 기존 고코스트(4 이상)로 초반 이월이 제한되던 증강 (16종)

기존 1라운드 이월 상한(3pt)으로 초반 이월이 불가능했으나, 코스트 제한 삭제로 1라운드부터 제한 없이 다음 라운드로 유지할 수 있는 증강 목록입니다.

| 기존 코스트 | ID | 증강명 |
| :---: | :--- | :--- |
| 13 | `giantSoldierOfStone` | 암석거인 |
| 12 | `waterOmotics` | 물의 조종자 |
| 10 | `annoyingDog` | 짜증나는 개 |
| 10 | `hhgghgg` | H.H.G.G.H.G.G |
| 8 | `holyElfBlessing` | 홀리엘프의 축복 |
| 7 | `letsPlayProperly` | 제대로 놀아보자! |
| 5 | `haste` | 헤이스트 |
| 5 | `powerBond` | 파워 본드 |
| 5 | `limiterRemoval` | 리미터 해제 |
| 5 | `futureFusion` | 미래융합－퓨처 퓨전 |
| 5 | `swiftStrike` | 질풍참 |
| 5 | `overkill` | 오버킬 |
| 5 | `dynamaxBand` | 다이버섯 |
| 5 | `ryuuYoWagaTekiWoKurae` | 류요 와가테키오 쿠라에! |
| 5 | `eternamax` | 무한 다이맥스 |
| 4 | `maxAirstream` | 다이제트 |

*(참고: 기존 `cost: 999`로 이월을 막던 `onePunchMan` `진심 펀치`는 `buf: true`, `cost: "-"`, `noCarryover: true` 라운드 한정 버프로 변경 완료)*

---

## 3. 라운드 한정(`noCarryover: true`) 증강 (18종 — 다음 라운드 이월 불가)

- **라운드 한정 버프 (4종)**:
  - `onePunchMan` (진심 펀치 — 이번 라운드 동안 공격 기술 위력 999배)
  - `nanoEnhancer` (나노강화제)
  - `rush` (돌진)
  - `growUp` (커져라!)
- **즉발 / 가방 / 상점 증강 (14종)**:
  - `tigerMarkBulletSupply` (맹호표탄 보급), `oneDollar` (1달러), `fourDollars` (4딸라!), `monsterReborn` (죽은 자의 소생), `youArePoweredUp` (넌 강해졌다 돌격해!), `bagRevivePiece` (기력의 조각), `bagMaxRevive` (기력의 덩어리), `bagFullRestore` (회복약), `bagGoldenOrb` (금구슬), `bagMerchantTicket` (떠돌이 상인 호출권), `rainbowAllOutAttack` (무지개색 총공격이다!), `wanderingMerchant` (떠돌이 상인), `gemShop` (주얼 상점), `potionShop` (물약 상점)

---

## 4. 내부 판별용 `cost: "-"` 유지 참고

- 코드 내부에서 `cost: "-"`는 UI 코스트 표시가 아니라 **일반 슬롯을 차지하지 않는 즉발형/버프/저주 증강**을 구분하는 내부 플래그(`isInstant`)로 사용 중이므로(`augmentRoll.js`, `PokemonAugment.js`, `AugmentSelectModal.js`) 내부 데이터 필드는 유지되어 있습니다.
