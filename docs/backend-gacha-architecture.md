# 계정 · 가챠 · 교환 · PvP 백엔드 전환 설계서

현재 순수 React SPA + GitHub Pages(`gillyongs.github.io/pokemon`) + Google Sheets(피드백/방문자 로그) 구조에서 다음 단계로 확장하기 위한 아키텍처 및 유효성 검증(Validation) 설계 문서입니다.

- **1차 목표**: Google 로그인 → 기본 포켓몬 N종 지급 → 보유 포켓몬 팀 편성 및 배틀 진행 → 라운드 클리어 인게임 화폐 보상 → 가챠(뽑기) 순환 루프 (`custom` 화면은 `testmode`일 때만 접근 허용)
- **2차 목표**: 유저 간 포켓몬 교환(Trade), 비동기/실시간 PvP 확장
- **인프라 방향**: 무료 티어 중심의 서버리스/관리형 호스팅

---

## 1. 현재 코드베이스 현황 및 전환 포인트

| 구분        | 현재 파일                                                       | 현황 및 확장 시 변경 포인트                                                                                   |
| :---------- | :-------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------ |
| 라우팅      | `src/App.js`                                                    | `/`, `/battle`, `/custom` 3개 라우트 운영 중. `/custom`에 `testmode` + 권한 가드 없음                         |
| 테스트 모드 | `src/config/testMode.js`                                        | `testmode = true`가 기본값이며 `window.setTestmode` 노출. 운영 빌드에서는 기본 비활성화 필요                  |
| 팀 커스텀   | `src/screen/CustomScreen.js`                                    | 전체 샘플 자유 선택 + 상대 팀 임의 지정 구조. 일반 유저용 **보유 박스 덱 편성 UI**와 분리 필요                |
| 전투 엔진   | `src/entity/Battle.js`, `src/calc/`, `src/service/`, `src/npc/` | DOM/`window` 의존성이 거의 없어 백엔드(Node/Deno/Edge)와 그대로 공유 가능                                     |
| 난수 처리   | `src/calc/`, `src/service/`, `src/entity/`, `src/npc/`          | `Math.random` 75개소 사용 중 → 시드 기반 PRNG(`battle.rand()`)로 치환 시 서버 리플레이 검증 & PvP 동기화 가능 |
| 외부 연동   | `src/config/analytics.js`, `src/config/feedbackBoard.js`        | Google Apps Script를 통해 Google Sheets에 방문/피드백 기록 중 (계정·재화 DB로는 부적합)                       |

### 기존 Google Sheets(Apps Script) 활용 한계

- **트랜잭션(ACID) 부재**: 가챠 연타·네트워크 재시도 시 화폐 1회 차감 + 포켓몬 중복 지급, 교환 시 복사/증발 버그 방어 불가
- **인증·권한 제어 불가**: Google OAuth 토큰 검증 및 유저별 행 소유권 제어(RLS) 미지원
- **응답 지연**: 콜드 스타트 및 실행 할당량으로 게임 루프(덱 저장, 가챠, 보상 정산)에 부적합
- **권장**: Google Sheets는 현행처럼 **피드백/운영 보조 로그 용도**로만 유지하고, 게임 상태·재화·보유 포켓몬은 RDB(PostgreSQL)로 분리

---

## 2. 클라이언트 vs 백엔드 역할 분담 (어디까지 서버에서 처리할 것인가)

### 1단계: 계정 · 가챠 · 싱글 플레이(PvE)

| 기능 영역          | 클라이언트 (React / GitHub Pages)                             | 백엔드 서버 (API / Edge Functions / DB)                                                                                    |
| :----------------- | :------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------- |
| **인증 / 초기화**  | Google 로그인, JWT 세션 유지                                  | OAuth 토큰 검증, 유저 row 생성, **스타터 포켓몬 N종 최초 1회 지급**                                                        |
| **가챠(뽑기)**     | 가챠 배너 UI, 결과 연출 애니메이션                            | 확률표/천장(Pity) 계산, **화폐 조건부 차감**, 중복 처리, 보유 박스 INSERT                                                  |
| **팀 편성**        | 보유 포켓몬 중 3마리 선택, 기술·노력치·성격·특성·도구 편집 UI | 저장 전 **유효성 검증** (실제 소유 여부, 기술/노력치/특성/도구 적법성 검사)                                                |
| **`/custom` 화면** | `testmode`일 때만 라우트 및 진입 버튼 표시                    | `/custom`에서 들어간 비인가 데이터는 **배틀 시작/보상 API에서 원천 거부**                                                  |
| **싱글 배틀 진행** | 턴 진행 UI, 스프라이트·애니메이션, 로컬 `battleStart.js` 실행 | - 배틀 시작 시 `run_id`, `seed`, 적 팀 확정 발급<br>- 라운드 종료 시 **행동 로그(`actionLog`) 리플레이 검증 후 보상 정산** |

### 2단계: 유저 간 포켓몬 교환(Trade)

- **전면 서버 DB 트랜잭션 처리**: 두 유저가 제시한 포켓몬을 잠금(`locked_in_trade_id`) 처리하고, 양쪽 모두 최종 확인을 눌렀을 때 단일 DB 트랜잭션으로 `owner_id`를 원자적으로 맞교환합니다.

### 3단계: PvP 확장 전략 (비동기 → 실시간 2단계 접근 권장)

1. **비동기 PvP (아레나 / 고스트 대전) — 1차 추천**
   - 상대 유저가 서버에 등록해 둔 덱 스냅샷을 매칭받아 클라이언트 AI(`npcChoice`)와 대전합니다.
   - 종료 후 `actionLog`를 서버에서 리플레이 검증하여 승패 및 랭킹 점수(MMR)를 반영합니다.
   - **장점**: WebSocket 상시 연결 서버나 방 관리 비용 없이 거의 0원으로 PvP 콘텐츠 오픈 가능.
2. **실시간 PvP — 2차 확장**
   - 양쪽 클라이언트는 **매 턴 행동(기술/교체/기믹/가방)만 서버로 전송**합니다.
   - **서버가 직접 코어 전투 엔진(`battleStart`)을 실행**하고 결과 이벤트 큐만 양쪽에 브로드캐스트합니다.
   - 상대 정보·난수 시드를 클라이언트에 노출하지 않아 패킷 스니핑/확률 조작을 원천 차단할 수 있습니다.

---

## 3. 호스팅 및 DB 스택 비교 (무료 티어 중심)

프론트엔드는 기존 **GitHub Pages**를 그대로 무료 유지하고, 백엔드만 서버리스 무료 티어를 붙이는 구성이 가장 현실적입니다.

| 후보 스택                                                                | 무료 한도 요약                                                                       | 장점                                                                                                                     | 단점 / 주의사항                                                                                              |
| :----------------------------------------------------------------------- | :----------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------- |
| **Supabase (추천 1순위)**<br>Auth + Postgres + Edge Functions + Realtime | DB 500MB, MAU 5만 명, Edge Functions 월 50만 회, Realtime 동접 200 / 월 200만 메시지 | - Google OAuth 내장<br>- Postgres 트랜잭션/RPC로 가챠·교환 원자성 보장<br>- Realtime 기본 탑재로 향후 교환/PvP 연결 수월 | 7일간 요청 없으면 프로젝트 일시중지(Pause) → GitHub Actions 일일 헬스체크 cron 등으로 방지 가능              |
| **Cloudflare Workers + Neon Postgres**                                   | Workers 일 10만 요청, Neon Postgres 0.5GB(Pause 없음)                                | - Workers 일일 호출 한도가 매우 크고 콜드 스타트 없음<br>- 향후 Durable Objects로 실시간 PvP 방 구축에 유리              | Google OAuth 검증·JWT 발급을 직접(또는 경량 라이브러리로) 구현해야 함                                        |
| **Firebase (Spark/Blaze)**                                               | Auth/Firestore 무료, 단 Cloud Functions는 Blaze(결제 카드 등록) 필수                 | Google 생태계 친화적                                                                                                     | 서버 검증용 Cloud Functions 사용 시 과금 계정(Blaze) 연결 필수, NoSQL이라 교환/원장 트랜잭션 설계가 번거로움 |
| **Render / Koyeb 무료 웹서버**                                           | 소형 컨테이너 무료 1대                                                               | 기존 Express/Node 서버 그대로 배포 가능                                                                                  | 15분 무응답 시 슬립(콜드 스타트 30초+ 지연) → 게임 경험 저하                                                 |

### 최종 권장 구성 및 트래픽 분리 구조

```text
[사용자 브라우저]
   │
   ├─(1) UI, JS 번들, 포켓몬/아이템 이미지(/public/img/*), 전투 연산
   │      └─▶ GitHub Pages (무료 정적 CDN — 이미지·코드 전송은 DB 트래픽 0)
   │
   └─(2) 로그인, 보유 포켓몬 조회, 가챠, 배틀 시작/라운드 보상, 교환
          └─▶ Supabase (Auth + Postgres DB + Edge Functions)
                또는 Cloudflare Workers + Neon Postgres
```

- **프론트엔드**: GitHub Pages (`gillyongs.github.io/pokemon`) 유지
- **백엔드 + DB + 인증 + 실시간**: **Supabase Free Plan** (또는 Edge 검증 트래픽이 매우 커지면 API 레이어만 **Cloudflare Workers**로 분리)

### 사용자 폭증 시 과금 여부 (요금 폭탄 안전성)

| 서비스 (무료 티어)                |   카드 등록   |  한도 초과 시 요금 청구?  | 초과 시 실제 동작                                                                                                    |
| :-------------------------------- | :-----------: | :-----------------------: | :------------------------------------------------------------------------------------------------------------------- |
| **GitHub Pages**                  |    불필요     |      **청구 안 됨**       | 월 100GB 소프트 한도 초과 시 안내 또는 일시적 속도 제한(비상업 개인 프로젝트 기준 과금 없음)                         |
| **Supabase Free Plan**            |    불필요     | **청구 안 됨** (0원 고정) | 한도(DB 500MB, MAU 5만, Egress 등) 초과 시 경고 + 유예 후 **자동 과금 없이 읽기 전용/API 제한** → 다음 달 1일 초기화 |
| **Cloudflare Workers Free**       |    불필요     |      **청구 안 됨**       | 일 10만 요청 초과 시 **Hard Stop** (`Error 1027` / 429·5xx 에러 반환) → `00:00 UTC` 자동 초기화                      |
| **Neon Postgres Free**            |    불필요     |      **청구 안 됨**       | 월 Compute/용량 한도 초과 시 추가 쿼리 차단 (다음 달 초기화)                                                         |
| ⚠️ **Firebase Blaze / 유료 전환** | **카드 필수** |    **청구될 수 있음**     | Blaze(Functions 필수)나 유료 플랜에서 **Spend Cap(지출 상한)**을 끄면 폭증 시 과금 가능                              |

- **무료 한도 절약 4원칙**:
  1. 이미지·에셋은 절대 Supabase Storage에 두지 않고 `public/img/` (GitHub Pages) 유지 (DB Egress 절약)
  2. 매 턴마다 DB를 호출하지 않고 배틀 시작 1회 / 라운드 종료 1회만 호출
  3. 마스터 데이터(`PokemonData`, `PokemonSkillList`, `AugmentData`)는 DB가 아닌 JS 번들 상수 유지
  4. 가챠·보상 API에 유저당 Rate Limit 및 프론트 디바운싱 적용

---

## 4. DB 테이블 설계 (초안)

| 테이블명           | 주요 컬럼                                                                                                                                                                                                                        | 역할 및 제약 조건                                   |
| :----------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------- |
| `users`            | `id` (UUID, Auth UID), `nickname`, `gold` (`CHECK (gold >= 0)`), `pity_counts` (JSONB), `starter_claimed` (bool), `role` (`'user' \| 'admin'`), `created_at`                                                                     | 유저 프로필, 잔액, 천장, 최초 스타터 수령 여부      |
| `user_pokemons`    | `id` (UUID), `owner_id` (FK), `unique_key`, `sample_name`, `custom_config` (JSONB), `preset_augments` (JSONB), `obtained_from` (`'starter' \| 'gacha' \| 'trade'`), `is_tradeable` (bool), `locked_in_trade_id` (UUID, nullable) | 보유 포켓몬 인스턴스. 교환 시 `owner_id`만 스왑     |
| `user_teams`       | `id`, `user_id`, `slot_index`, `pokemon_ids` (`uuid[3]`), `mode` (`'normal' \| 'mayhem'`)                                                                                                                                        | 유저가 편성한 3마리 덱                              |
| `battle_runs`      | `id` (UUID), `user_id`, `team_snapshot` (JSONB), `seed` (bigint), `mode`, `difficulty`, `current_round`, `status` (`'active' \| 'cleared' \| 'failed'`), `created_at`                                                            | 현재/과거 런 세션, 난수 시드, 덱 스냅샷             |
| `run_round_claims` | `id`, `run_id` (FK), `round` (int), `reward_gold` (int), `claimed_at`                                                                                                                                                            | `UNIQUE (run_id, round)`로 중복 보상 수령 원천 차단 |
| `currency_ledger`  | `id`, `user_id`, `delta` (int), `reason`, `ref_id`, `created_at`                                                                                                                                                                 | 모든 재화 증감 감사 로그 (보상·가챠·환급 추적)      |
| `trades`           | `id`, `sender_id`, `receiver_id`, `sender_pokemon_ids`, `receiver_pokemon_ids`, `sender_confirmed`, `receiver_confirmed`, `status`                                                                                               | 2단계 확정(Two-phase confirm) 기반 포켓몬 교환 상태 |

---

## 5. Validation(유효성 검증) 체크리스트 및 구현 방법

클라이언트 패킷·로컬 상태는 언제든 조작될 수 있으므로, **보유 목록·재화·승패가 변하는 모든 요청**은 아래 기준으로 서버에서 검증합니다.

### ① 인증 및 `/custom` 접근 제어

- **API 인증**: Body의 `userId`는 신뢰하지 않고, `Authorization: Bearer <JWT>`에서 검증된 `auth.uid()`만 사용.
- **테스트 모드 제한**:
  - `process.env.NODE_ENV !== "production"` 또는 서버 `users.role === 'admin'`인 경우에만 `/custom` 라우트와 `testmode` UI 활성화.
  - 설령 클라이언트를 변조해 `/custom`을 열더라도, 실제 보상·랭킹이 기록되는 배틀 API는 DB에 존재하는 `user_pokemons`만 허용.

### ② 스타터 지급 & 다계정 어뷰징 방지

- **중복 지급 차단**: `UPDATE users SET starter_claimed = true WHERE id = uid AND starter_claimed = false`가 성공한 경우에만 스타터 N종을 `INSERT`.
- **교환 악용 방지**: 스타터로 지급된 포켓몬은 `is_tradeable = false`로 설정해 부계정 생성 후 본계정으로 무한 이체하는 어뷰징 차단.

### ③ 팀 편성 및 커스터마이징 검증 (`Team Validation`)

프론트엔드의 마스터 데이터(`PokemonData.js`, `PokemonSkillList.js`, `Ability.js`, `Item.js`)와 검증 로직을 **공유 모듈**로 분리해 서버에서도 동일하게 검사합니다.

1. 제출된 `pokemon_ids` 3개에 중복이 없고, 모두 `owner_id === uid`이며 `locked_in_trade_id IS NULL`인지 확인.
2. 각 포켓몬의 커스텀 설정 검증:
   - 노력치(EV): 각 스탯 `0 <= ev <= 252`, 총합 `<= 510`
   - 기술: 4슬롯 중복 없이 해당 포켓몬의 `getSkillListForPokemon(poke)` 구현 기술 범위 내인지 (`noLearnSkill` 제외)
   - 특성: `PokemonData`상 해당 포켓몬이 가질 수 있는 특성 목록에 포함되는지
   - 도구: 허용된 도구 목록에 속하는지
   - 모드 규칙: 일반 모드 덱에 아수라장 전용 샘플(`augmentItems`)·전용 증강이 섞여 있지 않은지

### ④ PvE 라운드 보상 및 증강 검증 (`Replay Validation`)

클라이언트가 단순히 `"5라운드 이겼으니 골드 주세요"`라고 보내는 방식은 쉽게 위변조되므로 **시드 기반 리플레이 검증**을 적용합니다.

1. **세션 발급 (`POST /battle/start`)**:
   - 서버가 `seed`와 적 팀 정보를 생성해 `battle_runs`에 저장하고 클라이언트에 전달.
2. **행동 로그 기반 리플레이 (`POST /battle/claim-round`)**:
   - 클라이언트는 매 턴 입력(`attack slot`, `switch index`, `mega/z/tera/dynamax`, `bag item`, `augment pick`)을 순서대로 `actionLog`로 기록해 서버에 제출.
   - 서버는 DB의 `team_snapshot` + `seed` + `actionLog`를 **헤드리스 배틀 엔진(`battleStart`, `rollAugments`)으로 1회 고속 재실행**하여:
     - 선택한 증강/상점 구매가 실제 시드와 잔액에서 가능한 선택지였는지,
     - 실제 시뮬레이션 결과가 플레이어 승리로 끝났는지,
     - `우우우 쌀쌀쌀!` 등 보상 배율 증강 보유 여부와 중첩 횟수가 진짜인지 확인한 뒤 보상을 지급합니다.
3. **멱등성 및 이상 탐지**:
   - `run_round_claims`의 `UNIQUE (run_id, round)` 제약으로 같은 라운드 중복 수령 차단.
   - 비정상적으로 짧은 클리어 간격(턴 수 대비 타임스탬프 체크) 및 일일 획득 상한 이상치 로깅.

> [!NOTE]
> 초기 MVP 단계에서 75개소 난수 시드화를 한 번에 적용하기 부담스럽다면, 우선 **(1) 팀/소유권 서버 검증 + (2) 난이도/라운드별 보상 테이블 서버 고정 + (3) `(run_id, round)` 중복 수령 방지 + (4) 일일 상한 및 기본 스키마 검증**으로 빠르게 1차 오픈한 뒤, 2차로 `battle.rand()` 시드 리플레이 검증을 붙이는 단계적 도입도 가능합니다.

### ⑤ 가챠(뽑기) 트랜잭션 검증

- 반드시 DB 트랜잭션(Postgres RPC) 내부에서 **조건부 차감** 선행:
  ```sql
  UPDATE users
  SET gold = gold - v_cost
  WHERE id = v_uid AND gold >= v_cost
  RETURNING gold, pity_counts;
  ```
- 영향을 받은 행이 0개면 즉시 실패 반환(동시 연타 시 더블 스펜딩 방지).
- 확률 추첨은 서버의 암호학적 난수(`crypto.getRandomValues`)로만 수행하고, 결과를 `user_pokemons`와 `currency_ledger`에 함께 기록.

### ⑥ 교환(Trade) 2단계 검증

1. 교환 제안 시 양측 포켓몬의 `is_tradeable = true` 및 `locked_in_trade_id IS NULL`을 확인하고 즉시 잠금 설정.
2. **미끼 교체(Scam) 방지**: 한쪽이라도 제시 포켓몬이나 조건을 수정하면 `sender_confirmed`, `receiver_confirmed`를 **양쪽 모두 `false`로 자동 초기화**.
3. 양쪽 모두 `true`가 된 시점에 단일 트랜잭션 내에서 잠금·소유권을 재검증한 뒤 `owner_id`를 맞교환하고 잠금 해제.

---

## 6. 추천 도입 순서 및 마이그레이션 로드맵

### 권장 전략: 증강 먼저 구현 + 최소 사전 작업 병행

- 현재 `testmode` + `/custom`이 열려 있는 상태가 **새 증강/샘플 개발 및 밸런싱 테스트에 가장 빠르며**, 아수라장 샘플(`augmentItems`)과 경제/상점 증강이 갖춰져야 가챠 풀·보상 밸런스를 정확히 잡을 수 있습니다.
- 단, 앞으로 증강을 추가할 때 **2가지 사전 규칙**만 먼저 적용하면 백엔드 도입 시 재작업을 없앨 수 있습니다:
  1. `Battle`에 `rand()` 래퍼를 먼저 만들어 두고, **신규 증강부터는 `Math.random()` 대신 `battle.rand()` 사용**
  2. `AugmentData.js` 등 신규 로직에서 전역 `window` / `document`를 참조하지 않고 `pokemon`, `battle`, `team` 인자만 사용

### Step A. 게임 코어 완성 (현재 단계)

1. `Battle`에 `battle.rand()` 헬퍼 도입 (초기 구현은 `Math.random()` 위임).
2. 남은 신규 증강, 아수라장 전용 샘플, 가방/상점 아이템 추가 및 밸런스 테스트 완료.

### Step B. 백엔드 연결 & 가챠/스타터 MVP (첫 백엔드 도입)

1. **Supabase 연동 + Google OAuth 로그인** 연결 (인증 흐름 및 `users` 프로필 우선 확보).
2. `src/config/testMode.js` 운영 환경 기본값 `false` 분리 및 `src/App.js` `/custom` 라우트 가드 적용.
3. **신규 유저 스타터 N마리 지급** 및 **보유 포켓몬 박스 덱 편성 UI** 구축 (기존 `CustomScreen.js` 모달 재활용).
4. **배틀 시작 + 라운드 보상 화폐 지급 API + 가챠 뽑기 DB 트랜잭션** 연동 (초기에는 `소유권/팀 검증 + 중복 수령 차단 + 일일 상한`으로 빠르게 루프 완성).

### Step C. 검증 고도화 & 소셜 확장

1. `src/calc/`, `src/service/`, `src/entity/`, `src/npc/`의 기존 `Math.random` 75개소를 `battle.rand()` 시드 PRNG로 통일하고 **시드 리플레이 검증** 연결.
2. `trades` 테이블 기반 **유저 간 포켓몬 교환(Trade)** 트랜잭션 구현.
3. 방어 덱 스냅샷 기반 **비동기 PvP 아레나** 우선 도입 후, 필요 시 Supabase Realtime(또는 Cloudflare Durable Objects) 기반 **실시간 PvP** 확장.
