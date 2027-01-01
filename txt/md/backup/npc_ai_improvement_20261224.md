# NPC AI 개편 수정 내역 및 롤백 가이드 (2026-12-24)

## 개요
NPC AI가 랭크업만 반복하다가 공격하지 못하고 쓰러지거나, 교체를 무한 반복(핑퐁)하던 문제를 해결하고, 이전 턴 행동 감점·확률적 선택·플레이어 행동/교체 예측을 반영한 개편 내역입니다.

---

## 수정된 파일 및 변경 요약

### 1. [src/entity/Battle.js](file:///c:/Users/khs20/pokemon/src/entity/Battle.js)
- **추가 (`Battle.constructor`)**:
  - `this.npcAiHistory` 객체 초기화 추가 (`lastChoice`, `lastSkillName`, `lastActiveIndex`, `lastSwitchedOutIndex`, `consecutiveSwitches`, `consecutiveRankUps`, `lastTurnCount`).
- **롤백 방법**:
  - `Battle` 생성자에서 `this.npcAiHistory = { ... };` 블록 삭제.

### 2. [src/service/battleStart.js](file:///c:/Users/khs20/pokemon/src/service/battleStart.js)
- **추가**:
  - `battleStart` 턴 시작 시 `if (!options?.skipNpcHistory) { recordNpcAiHistory(battle, npcActNumber); }` 호출.
  - 파일 하단에 `recordNpcAiHistory` 헬퍼 함수 추가 (교체 시 `consecutiveSwitches` 증가 / `lastSwitchedOutIndex` 기록, 기술 사용 시 연속 랭크업 수 `consecutiveRankUps` 및 `lastSkillName` 기록).
- **롤백 방법**:
  - `recordNpcAiHistory(battle, npcActNumber)` 호출문 및 하단 함수 정의 삭제.

### 3. [src/npc/npc.js](file:///c:/Users/khs20/pokemon/src/npc/npc.js)
- **정리**:
  - 미사용 import `npcAiRandom`, 미사용 변수 `let before = null;`, 도달 불가 디버그 `return` 제거.
- **롤백 방법**:
  - 필요 시 이전 `npcAiRandom` import 및 디버그 코드 복구 (실제 런타임 동작 변화 없음).

### 4. [src/npc/ai/calculateSkillScore.js](file:///c:/Users/khs20/pokemon/src/npc/ai/calculateSkillScore.js)
- **추가 함수**:
  - `estimatePlayerThreat(bt)`: 플레이어의 공개된 기술/구애 고정/충전/반동/스피드를 기준으로 NPC 대상 예상 최대 데미지(`maxDmg`), 일격사 위협(`canOhkoNpc`), 2타 위협(`canTwoHitNpc`), 선공 여부(`isPlayerFaster`), `isPlayerCharging`, `isPlayerRecharging` 계산.
- **수정 (`calculateSkillScore` / `rankScoreCalculate`)**:
  - **랭크업 과잉 방지**:
    - 기존 랭크(`curRank === 1`)일 때 점감(`0.45배`).
    - NPC 남은 HP 비율(`hpRatio`)별 감쇠 (`<0.25`: `0`, `<0.45`: `0.3`, `<0.7`: `0.7`).
    - 상대 위협별 감쇠 (`isPlayerRecharging`: `1.25`, `canOhkoNpc`: `0.1`, `canTwoHitNpc && isPlayerFaster`: `0.4`).
    - 연속 랭크업(`consecutiveRankUps`) 감쇠 (`>=2`: `0.15`, `===1`: `0.45`).
    - `stat === "all"` 랭크업에도 `hpFactor * consecFactor` 동일 적용.
  - **플레이어 행동 예측 보정**:
    - 상대 충전 중(`isPlayerCharging`): 방어 계열 기술 `+90`.
    - 상대 반동 휴식 중(`isPlayerRecharging`): 방어 `-200`, 비공격기 `×1.2`.
    - 상대가 더 빠르고 OHKO 위협(`canOhkoNpc && isPlayerFaster`): 우선도 > 0 공격기 `+50`, 비공격기(방어 제외) `×0.3`.
  - **이전 턴 동일 행동 반복 감점**:
    - 동일 포켓몬이 직전 턴과 같은 기술을 고를 때 공격기 `×0.85`, 변화기 `×0.35` (`skipRepeatPenalty` / 구애 고정 / 1회성 필살기 제외).
  - **기존 버그 수정**:
    - `트릭`: `if (score)` → `if (value > 0)` (기존에 항상 `0`이라 미동작하던 문제 해결).
    - `구속`: `player.tempStatus.switchLock !== null` → `=== null`.
    - `하품`: 상대에게 이미 다른 상태이상이 없을 때(`!playerHasAnyAilment`)만 가산점 부여.
- **롤백 방법**:
  - `estimatePlayerThreat` import/호출 제거, `rankScoreCalculate`를 단순 `npc.tempStatus.rank[stat] < 2` 방식으로 복원, 예측/반복 감점 블록 제거, 버그 수정 3건 되돌림.

### 5. [src/npc/ai/easy.js](file:///c:/Users/khs20/pokemon/src/npc/ai/easy.js)
- **오류 수정**:
  - `createSkObj` 내 `predBt`와 `estimatePlayerSwitch` 내 `predSim`의 스왑 시 클론 내부의 기존 `player` 참조를 보존하고, `predBt.turn.atkSN = sn; predBt.npc.turn.useSkill = predBt.npc.skill[sn];`를 세팅해 `damageCalculate` 중 `originSkill` `undefined` 오류(`Cannot read properties of undefined (reading 'type')`)를 해결했습니다.
- **추가 테스트**:
  - [src/npc/aiFuzz.test.js](file:///c:/Users/khs20/pokemon/src/npc/aiFuzz.test.js): 랜덤 3:3 배틀 1,500판(10,165턴) 퍼징 테스트 통과 (`uniqueErrors=0`).
- **추가 함수**:
  - `estimatePlayerSwitch(base, choices, playerThreat)`: 플레이어 교체 불가/충전/반동 여부를 확인하고, 현 필드 플레이어의 피격 위험도 및 벤치의 반감/무효 착지 가능성을 바탕으로 교체 확률(`0 ~ 0.35`)과 예상 벤치(`playerBench1`/`playerBench2`) 추론.
  - `selectWeightedChoice(skObj)`:
    - `score <= 0` 제외 후 `score >= maxScore * 0.5` 컷오프 적용 (예: `100 vs 20`이면 `20` 배제, `100 vs 80`이면 모두 후보 유지).
    - 남은 후보 간 `Math.pow(score / maxScore, 2.5)` 가중치 비율로 확률 추첨.
    - 양수 점수 후보가 없으면 기존 `getHighestScoreKey(skObj)`로 폴백.
- **수정 (`createSkObj` / `calculatePokemonSwitchScore` / `calculateTypeScore`)**:
  - `createSkObj`: `playerThreat` 전달 및 플레이어 교체 예측 시 기대값 블렌딩(`(1 - prob) * 현대상점수 + prob * 예측벤치점수`), 장판/자벞 전개 소폭 가산점.
  - `calculateTypeScore`: `maxHp` 대신 현재 `hp` 비중(`effectiveHp`) 사용, 분모 `1000 → 2500` 및 상한 `120` 제한으로 교체 점수 과대 팽창 방지.
  - `calculatePokemonSwitchScore`: 교체 기회비용 `-20`, 쌓인 랭크업 손실 `-20 × 양수랭크합`, 저체력(`<=25%`) 장판 진입 `-40`, 연속 교체 감점 `-60 × consecutiveSwitches`, 직전 퇴장 포켓몬 핑퐁 복귀 `-60`.
- **롤백 방법**:
  - `npcAiEasy` 끝부분 `selectWeightedChoice(skObj)`를 `getHighestScoreKey(skObj)`로 되돌리고, `estimatePlayerSwitch` 호출 및 `calculatePokemonSwitchScore`/`calculateTypeScore` 추가 패널티를 제거.

---

## Git 기준 일괄 롤백 명령어 (참고)
작업 직전 커밋 상태로 한 번에 되돌리려면 아래 파일들만 체크아웃하면 됩니다:
```powershell
git checkout -- src/entity/Battle.js src/service/battleStart.js src/npc/npc.js src/npc/ai/calculateSkillScore.js src/npc/ai/easy.js
```
