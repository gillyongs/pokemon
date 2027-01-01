# UI 수정 내역 백업 및 롤백 가이드

- **기준 커밋 (Base Commit)**: `9618ff2` (`HP 밸런스 조정`)
- **작성 시각**: 2026-12-22
- **목적**: 기준 커밋 이후 적용된 증강 선택 모달 개편, 하단 가방/증강 버튼 배치 변경, 전용 키보드 모달 추가, 모바일 브라우저 스크롤/뷰포트 제어 변경 내역을 정리해 추후 전체 또는 부분 롤백 시 즉시 참고할 수 있도록 보관합니다.

---

## 1. 한 번에 전체 되돌리기 (Git)

기준 커밋 `9618ff2` 상태로 UI 관련 변경을 모두 되돌리려면 아래 명령을 실행합니다.

```powershell
# 수정된 기존 파일 모두 기준 커밋으로 복구
git checkout 9618ff2 -- `
  src/component/battleScreen/AfterBattleTradeModal.js `
  src/component/battleScreen/BagModal.js `
  src/component/battleScreen/DebugLogModal.js `
  src/component/battleScreen/FieldStatusModal.js `
  src/component/battleScreen/GameResultModal.js `
  src/component/battleScreen/LogModal.js `
  src/component/battleScreen/RoundOptionsModal.js `
  src/component/battleScreen/ShopModal.js `
  src/component/battleScreen/TimeRouletteModal.js `
  src/component/battleScreen/TradeInfoModal.js `
  src/component/battleScreen/augment/AugmentGrantPreviewModal.js `
  src/component/battleScreen/augment/AugmentNoUnfairMissPreviewModal.js `
  src/component/battleScreen/augment/AugmentPokemonPreviewModal.js `
  src/component/battleScreen/augment/AugmentSelectModal.js `
  src/component/battleScreen/augment/AugmentStatusModal.js `
  src/component/battleScreen/augment/AugmentSynergyPreviewModal.js `
  src/component/battleScreen/augment/select/AugmentAllSkillModal.js `
  src/component/battleScreen/bottom/skill/Bottom-Skill.js `
  src/index.css `
  src/screen/BattleScreen.js

# 새로 추가된 전용 키보드 모달 삭제
Remove-Item -Recurse -Force src/component/battleScreen/common
```

> **참고**: `src/config/testMode.js`는 테스트 중 `testmode = true`로 변경되어 있으므로, 배포/기본값 복구 시 `git checkout 9618ff2 -- src/config/testMode.js` (`testmode = false`)로 함께 되돌립니다.

---

## 2. 변경 파일 목록 요약 (기준 커밋 `9618ff2` 대비)

### 수정된 파일 (21개)
| 파일 | 변경 영역 | 요약 |
| --- | --- | --- |
| `src/component/battleScreen/augment/AugmentSelectModal.js` | 증강 선택 UI 전체 | 하단 `57dvh` 도킹, 카드/목록 전환, 카드 푸터 고정, 스와이프/키보드 검색 연동 |
| `src/component/battleScreen/common/VirtualKeyboardModal.js` | **신규 파일** | 한글 두벌식·천지인·영문·숫자 전용 가상 키보드 모달 |
| `src/component/battleScreen/augment/select/AugmentAllSkillModal.js` | 기술 검색 입력 | OS 키보드 차단(`readOnly`, `inputMode="none"`) 및 `VirtualKeyboardModal` 연동 |
| `src/component/battleScreen/bottom/skill/Bottom-Skill.js` | 하단 버튼 내비 | `가방`(좌) ↔ `증강`(우) 순서에 맞춰 방향키 포커스 이동 맵 반전 |
| `src/screen/BattleScreen.js` | 배틀 화면 & 버튼 | `BagButton`/`AugmentStatusButton` 좌우 배치, `100dvh` 적용, 바디 스크롤 잠금 (`useEffect`) |
| `src/index.css` | 전역 스크롤 | `html, body { overscroll-behavior: none; }` |
| `src/config/testMode.js` | 테스트 설정 | `testmode = false` → `true` (테스트용 임시 변경) |
| `src/component/battleScreen/LogModal.js` | 모달 오버레이 | `height: 100dvh`, `touch-action: none; overscroll-behavior: none;` |
| `src/component/battleScreen/FieldStatusModal.js` | 모달 오버레이 | `height: 100dvh`, `touch-action: none; overscroll-behavior: none;` |
| `src/component/battleScreen/AfterBattleTradeModal.js` | 모달 오버레이 | `height: 100dvh`, `touch-action: none; overscroll-behavior: none;` |
| `src/component/battleScreen/TradeInfoModal.js` | 모달 오버레이 | `height: 100dvh`, `touch-action: none; overscroll-behavior: none;` |
| `src/component/battleScreen/GameResultModal.js` | 모달 오버레이 | `height: 100dvh`, `touch-action: none; overscroll-behavior: none;` |
| `src/component/battleScreen/RoundOptionsModal.js` | 모달 오버레이 | `height: 100dvh`, `touch-action: none; overscroll-behavior: none;` |
| `src/component/battleScreen/BagModal.js` | 모달 오버레이 | `touch-action: none; overscroll-behavior: none;` |
| `src/component/battleScreen/DebugLogModal.js` | 모달 오버레이 | `touch-action: none; overscroll-behavior: none;` |
| `src/component/battleScreen/ShopModal.js` | 모달 오버레이 | `touch-action: none; overscroll-behavior: none;` |
| `src/component/battleScreen/TimeRouletteModal.js` | 모달 오버레이 | `touch-action: none; overscroll-behavior: none;` |
| `src/component/battleScreen/augment/AugmentStatusModal.js` | 모달 오버레이 | `touch-action: none; overscroll-behavior: none;` |
| `src/component/battleScreen/augment/AugmentPokemonPreviewModal.js` | 모달 오버레이 | `touch-action: none; overscroll-behavior: none;` |
| `src/component/battleScreen/augment/AugmentSynergyPreviewModal.js` | 모달 오버레이 | `touch-action: none; overscroll-behavior: none;` |
| `src/component/battleScreen/augment/AugmentGrantPreviewModal.js` | 모달 오버레이 | `touch-action: none; overscroll-behavior: none;` |
| `src/component/battleScreen/augment/AugmentNoUnfairMissPreviewModal.js` | 모달 오버레이 | `touch-action: none; overscroll-behavior: none;` |

---

## 3. 기능별 상세 변경 내역 및 부분 롤백 방법

### A. 증강 선택 모달(`AugmentSelectModal.js`) UI 개편
- **하단 도킹 레이아웃 (`$isBottomDocked={!isSubViewOpen}`)**:
  - 기본 증강 선택 화면은 하단 `BOTTOM` 영역(`height: 57dvh`, `border-radius: 12px 12px 0 0`, 상단 그라데이션 라인 `::before` 제거)에 맞춰 배치하고 모달 외부 배경(`ModalOverlay`)을 `transparent`로 변경.
  - 스킬 교체·스카우트·퀴즈·큐브 등 서브 뷰(`isSubViewOpen`)가 열릴 때는 기존처럼 화면 중앙 모달(`430px × 580px`, 어두운 배경)로 표시.
- **헤더 구성 (`HeaderArea`, `HeaderTopRow`)**:
  - 좌측(`TitleGroup`): `증강 선택` 제목(`1.09rem`) + 현재 선택 중인 포켓몬 스프라이트(`HeaderSelectedPokemonImg`, `40px × 40px`, `margin: -10px 0 -4px -4px`).
  - 우측(`HeaderRightGroup`): `흐리게` 버튼(`HeaderPeekButton`, 클릭 시 모달을 `opacity: 0.15`로 낮추고 모달 상단에 `선명하게 보기` 버튼 표시; 모달 클릭 시 복귀) + `X` 닫기 버튼.
  - 테스트 모드 전체 목록(`showAllList`) 시 `SearchContainer`와 `FilterMenu`(`top: calc(100% + 6px)`, 아래 방향으로 열림)를 `HeaderArea` 내부에 배치.
- **상단 플로팅 바 (`TopFloatingBar`)**:
  - 모달 바로 위 좌측에 `선명하게 보기`(`isPeekMode` 시), 우측에 테스트 모드 `리롤` 버튼과 `test` 전체 목록 전환 버튼을 배치.
- **카드 크게 보기(캐러셀) vs 목록 보기**:
  - `isCarouselMode` 상태(`localStorage` `augment_select_view_mode`) 추가.
  - 캐러셀 카드(`CarouselBigCard`): 상단 페이지네이션(`CarouselPagination` `1/10`), 좌우 사각형 화살표(`CarouselNavButton`, `Bottom-Info.js` 스타일), 아이콘 `70px`, 내부 스크롤(`CarouselCardBody`), 하단 고정 푸터(`CarouselCardFooter`: `선택` + `연계정보`/`시너지정보`/`상세정보`).
  - 목록 보기(`ListStageOuter`): 전체 너비(`padding: 0 2px`) 유지, 화살표 UI 제거, 좌우 스와이프(`diffX >= 56 && diffX > diffY * 1.6`)로 포켓몬별 목록(일반/테스트 전체 목록 모두) 전환.
- **하단 도킹 바 (`BottomDockRow`, `height: 6dvh`)**:
  - 좌우 `가방`·`증강` 버튼 사이에 `[카드↔목록 전환 버튼(BottomViewToggleButton)]` + `[포켓몬1] [포켓몬2] [포켓몬3]`(`EntryContainer`, 이름 제거 및 `EntryDetailOverlay`/`EntryDetailButton` 카드 내부 맞춤) 배치.
- **부분 롤백**:
  ```powershell
  git checkout 9618ff2 -- src/component/battleScreen/augment/AugmentSelectModal.js
  ```

---

### B. 하단 `가방` · `증강` 버튼 좌우 위치 교체
- **`src/screen/BattleScreen.js`**:
  - `BagButton`을 좌측(`left: 1vw`), `AugmentStatusButton`을 우측(`right: 1vw`)에 배치하고, 증강 선택 모달이 열려 있어도 클릭 가능하도록 `$elevated={Boolean(augmentModalOpen)}`(`z-index: 10005`) 적용.
- **`src/component/battleScreen/bottom/skill/Bottom-Skill.js`**:
  - 방향키 포커스 전환 맵(`transitions`)에서 `bag`과 `augment`의 좌/우/상/하 연결 방향 교체.
- **부분 롤백**:
  ```powershell
  git checkout 9618ff2 -- src/component/battleScreen/bottom/skill/Bottom-Skill.js
  ```
  (및 `BattleScreen.js`의 `BagButton`/`AugmentStatusButton` `left`/`right`/`$elevated` 부분 복구)

---

### C. 전용 키보드 모달 (`VirtualKeyboardModal.js`)
- **목적**: 모바일 브라우저(삼성 인터넷 등)에서 `<input>` 터치 시 OS 키보드가 올라오면서 하단 브라우저 툴바가 활성화되는 문제를 원천 차단.
- **구현 (`src/component/battleScreen/common/VirtualKeyboardModal.js`)**:
  - 한글 두벌식 + 천지인(`두벌식`↔`천지인` 전환, `localStorage` `virtual_kb_ko_layout` 저장) + 영문(`한/영`) + 숫자 행 + 자모 단위 백스페이스 + 물리 키보드 동시 지원.
  - `Overlay` 클릭 시 `e.stopPropagation()` 처리해 상위 모달(`AugmentAllSkillModal` 등)이 같이 닫히지 않도록 처리.
- **연동 위치**:
  - `AugmentSelectModal.js` (`SearchInput`에 `readOnly`, `inputMode="none"`, 클릭 시 오픈)
  - `AugmentAllSkillModal.js` (`SearchInput`에 `readOnly`, `inputMode="none"`, 클릭 시 오픈)
- **부분 롤백**:
  ```powershell
  git checkout 9618ff2 -- src/component/battleScreen/augment/select/AugmentAllSkillModal.js
  Remove-Item -Recurse -Force src/component/battleScreen/common
  ```
  (및 `AugmentSelectModal.js`에서 `VirtualKeyboardModal` 제거 후 `SearchInput` `onChange`/`onKeyDown` 복구)

---

### D. 모바일 브라우저 뷰포트 & 모달 외부 스크롤 차단
- **`src/index.css`**: `html, body { overscroll-behavior: none; }` 추가.
- **`src/screen/BattleScreen.js`**:
  - 마운트 `useEffect`에서 `html`/`body`를 `position: fixed; inset: 0; overflow: hidden; height: 100dvh;`로 잠금(언마운트 시 복구).
  - `BATTLE`, `BOTTOM`, `AugmentStatusButton`에 `100dvh`, `57dvh`, `49.5dvh`, `6dvh` 동적 뷰포트 단위 추가.
- **전체 배틀 모달 오버레이**:
  - `LogModal`, `FieldStatusModal`, `AugmentStatusModal`, `BagModal`, `AfterBattleTradeModal`, `TradeInfoModal`, `ShopModal`, `GameResultModal`, `RoundOptionsModal`, `DebugLogModal`, `TimeRouletteModal`, `AugmentAllSkillModal`, `AugmentPokemonPreviewModal`, `AugmentSynergyPreviewModal`, `AugmentGrantPreviewModal`, `AugmentNoUnfairMissPreviewModal`에 `touch-action: none; overscroll-behavior: none;` (및 전체 화면 모달에 `height: 100dvh;`) 적용.
- **부분 롤백**:
  ```powershell
  git checkout 9618ff2 -- `
    src/index.css `
    src/screen/BattleScreen.js `
    src/component/battleScreen/AfterBattleTradeModal.js `
    src/component/battleScreen/BagModal.js `
    src/component/battleScreen/DebugLogModal.js `
    src/component/battleScreen/FieldStatusModal.js `
    src/component/battleScreen/GameResultModal.js `
    src/component/battleScreen/LogModal.js `
    src/component/battleScreen/RoundOptionsModal.js `
    src/component/battleScreen/ShopModal.js `
    src/component/battleScreen/TimeRouletteModal.js `
    src/component/battleScreen/TradeInfoModal.js `
    src/component/battleScreen/augment/AugmentGrantPreviewModal.js `
    src/component/battleScreen/augment/AugmentNoUnfairMissPreviewModal.js `
    src/component/battleScreen/augment/AugmentPokemonPreviewModal.js `
    src/component/battleScreen/augment/AugmentStatusModal.js `
    src/component/battleScreen/augment/AugmentSynergyPreviewModal.js
  ```
