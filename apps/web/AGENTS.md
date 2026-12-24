<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# drumrumrum 프론트엔드 작업 규칙

`apps/web` 전체에 적용한다. TypeScript strict 모드와 Next.js App Router의 정적 내보내기를 유지한다. Next.js 문서는 앱의 `apps/web/node_modules/next/dist/docs/`에서 찾을 수 있다.

## 1. 라우트와 클라이언트 경계

- 모든 `page.tsx`와 `layout.tsx`는 서버 컴포넌트로 유지한다. 두 파일에 `"use client"`를 선언하지 않는다.
- Page는 경로 파라미터 처리, 초기 데이터 준비, 화면 조합을 맡는다. Layout은 공통 레이아웃과 children 배치를 맡는다. 클라이언트 Provider가 필요하면 별도 컴포넌트로 분리해 필요한 하위 트리만 감싼다.
- 상태, 이벤트, 브라우저 API가 필요하면 상호작용에 필요한 가장 작은 단위를 별도 클라이언트 컴포넌트로 만든다. 서버에서 직접 불러오는 클라이언트 진입점에만 `"use client"`를 붙인다.
- 서버에서 클라이언트로는 React가 직렬화할 수 있는 값만 전달한다. 이벤트 콜백과 오디오 객체는 클라이언트에서 만든다. 브라우저 API는 사용자 이벤트나 effect에서 호출한다.
- 정적 내보내기에서는 서버 컴포넌트가 빌드 시 실행된다. 요청별 서버 실행을 전제로 하는 코드를 추가하지 않는다.

## 2. 기능별 구성과 역할

### 폴더 구조

```text
app/
  layout.tsx
  page.tsx
  fills/page.tsx
  _domain/
    scoreViewer/
      controller/ScoreViewerController.tsx
      types.ts
    fills/
      controller/FillsController.tsx
      view/PracticeOptionsView.tsx
      view/ExerciseHeaderView.tsx
      utils/exerciseLoops.ts
      utils/fillHands.ts
      utils/shuffleFills.ts
      practice.ts
      types.ts
      fills.test.ts
  _components/
    ScoreView.tsx
    ScoreRowView.tsx
    StaffView.tsx
    ToolbarView.tsx
    PlaybackControlsView.tsx
  _hooks/
    useScorePlayback.ts
    usePlayback.ts
    useBarLoop.ts
  _utils/
    audio/
    rhythm.ts
    formatTime.ts
  types.ts
  constants.ts
  viewer.test.ts
```

- 라우트 폴더는 URL 구조를 따른다. 예를 들어 `app/fills/page.tsx`는 `/fills`의 서버 진입점으로, 연습 데이터를 준비하고 `FillsController`와 공통 내비게이션을 조합한다.
- 기능 구현은 `app/_domain/<기능명>/`에 모은다. 기능 전용 데이터, 타입, 상수, 테스트도 해당 도메인에 둔다. 위 트리는 주요 파일만 보여 준다. `controller/`, `view/`, `hooks/`, `utils/`는 필요할 때만 만들고, 정적 표시에는 View 하나로 충분하다.
- 여러 도메인이 공유하는 View는 `app/_components/`, 훅은 `app/_hooks/`, 유틸은 `app/_utils/`에 둔다. 공통 타입과 상수는 각각 `app/types.ts`, `app/constants.ts`에 둔다.

### 도메인 간 의존성

- **도메인 간 직접 import를 금지한다.** `_domain/fills`와 `_domain/scoreViewer`는 서로의 Controller, View, 훅, 유틸, 데이터, 타입, 상수를 가져올 수 없다. `import type`에도 같은 규칙을 적용하며 경로 별칭이나 재수출로 우회하지 않는다.
- 각 도메인은 자신의 코드와 공통 코드를 사용할 수 있다. 공통 코드는 `_domain`에 의존하지 않는다. 여러 도메인의 화면을 함께 배치해야 하면 Page에서 조합한다.

### 공통 컴포넌트 분리 기준

- 한 도메인에서만 쓰는 View는 해당 도메인의 `view/`에 둔다. 두 개 이상의 도메인에서 실제로 사용하고 표시 방식이나 상호작용이 같은 이유로 함께 바뀔 때 공통 View로 옮긴다.
- 레이아웃만 같다면 공통 View에 `children`이나 이름이 있는 슬롯을 둔다. 예를 들어 `FillsController`는 `ToolbarView`의 `children`으로 `PracticeOptionsView`를 넣고, 각 행의 `heading`으로 `ExerciseHeaderView`를 전달한다.
- 공통 View에 `isFillPractice` 같은 도메인 판별 플래그를 추가하지 않는다. 손 순서 계산, 랜덤 필인 교체, 난이도 변경 시 재생 초기화는 필인 도메인에서 처리한다. UI 구조나 조작 방식이 독립적으로 바뀌면 도메인별 View로 분리한다.

### 역할별 책임

| 역할       | 맡는 일                                                                                                 | 분리할 일                                                |
| ---------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Controller | 훅을 조합하고 여러 View가 공유하는 상태와 이벤트를 연결한다. 결과를 각 View의 props로 변환한다.         | SVG 세부 마크업, 오디오 스케줄링, 직접적인 네트워크 요청 |
| View       | 전달받은 값으로 UI를 그린다. 접근성, 키보드 입력, 표시 형식을 처리하고 사용자 의도를 콜백으로 전달한다. | 데이터 조회, 도메인 상태 변경 정책, 다른 Controller 호출 |
| Hook       | 한 가지 동작의 상태 전이와 외부 시스템 동기화를 담당한다. 필요한 값과 명명된 동작을 반환한다.           | 화면 배치, 여러 독립 기능의 일괄 관리                    |
| Utils      | 시간 변환, 박자 계산처럼 React 없이 실행할 수 있는 순수 함수를 둔다.                                    | React 훅 호출, UI 상태 보관                              |

- 의존 방향은 `Controller → View`와 `Controller → Hook`이다. View는 다른 View를 조합할 수 있다. Hook은 다른 Hook과 유틸을 사용할 수 있다. View와 Hook에서 Controller를 가져오지 않는다.
- View 내부에만 영향을 주는 포커스나 펼침 상태는 View에 둘 수 있다. 여러 View가 같은 값을 사용하면 가장 가까운 공통 Controller에서 한 번만 관리한다. props로 계산할 수 있는 값을 별도 state로 복제하지 않는다.
- 파일과 컴포넌트 이름은 `<기능>Controller.tsx`, `<대상>View.tsx`로 맞춘다. 훅은 `use<동작>.ts`로 명명한다. props 타입은 소비하는 컴포넌트 옆에 선언하고, 기능 내부에서 공유하는 타입은 해당 기능의 `types.ts`에 둔다. 타입과 상수는 파일을 분리한다. 기능 내부에서 공유하는 상수는 `constants.ts`에 두고, `types.ts`에는 타입만 선언한다.
- 한 파일에는 React 컴포넌트를 하나만 선언한다. 내부에서만 쓰는 작은 컴포넌트도 별도 파일로 분리한다.
- 컴포넌트 내부에서 함수를 작성할 때는 `function` 키워드 대신 `const` 화살표 함수를 사용한다.
- View에는 필요한 값과 `onSeek(barIndex)`, `onPlay()` 같은 콜백만 전달한다. 전체 훅 반환값이나 상태 setter를 그대로 넘기지 않는다.
- 타이머, 이벤트 리스너, 애니메이션 프레임, 오디오 연결은 생성한 훅이 정리한다. 의존성이 바뀌거나 컴포넌트가 해제될 때 중복 실행과 누수가 없도록 한다.
- 클라이언트 API 호출은 TanStack Query로 하고, 해당 기능의 `hooks/api`에 조회·변경 훅을 둔다. 컴포넌트나 effect에서 직접 `fetch`하지 않는다. 미리 빈 모듈이나 라이브러리를 추가하지 않는다.
- 조회는 `useSuspenseQuery`나 `useSuspenseInfiniteQuery`를 기본으로 쓴다. 로딩 화면은 `Suspense`가, 오류 화면과 재시도는 `QueryErrorBoundary`가 맡는다. 로딩이나 오류가 화면을 가리면 안 되는 보조 데이터에만 `useQuery` 계열을 쓴다.
- 정적 내보내기 빌드 중에는 API를 호출할 수 없으므로 suspense 조회 훅은 먼저 `use(browser(이유))`를 호출한다. 이미 보이는 목록에 다음 페이지를 붙일 때의 로딩과 오류는 목록 안에 표시한다.

## 3. 책임을 나누는 판단 기준

컴포넌트가 바뀌는 이유를 한 문장으로 설명한다. 서로 독립적으로 변경하거나 테스트할 수 있는 동작이 섞이면 분리한다. 줄 수만으로 나누거나 props를 그대로 전달하는 Controller를 만들지 않는다.

예를 들어 악보에서 마디를 선택하면 다음 순서로 처리한다.

1. `StaffView`는 클릭과 키보드 입력을 같은 `onSelectBar(barIndex)` 이벤트로 전달한다.
2. `ScoreViewerController`는 `useScorePlayback`을 한 번 호출해 악보에는 `onSelectBar`, 재생 바에는 `onSeek`를 연결한다.
3. `usePlayback`은 재생 위치와 예약된 오디오를 갱신한다. 재생 위치를 두 View가 공유하므로 악보 커서와 재생 바가 함께 움직인다.

이 구조에서 음표 모양 변경은 View, 재생 타이밍 변경은 Hook, 난이도 변경 시 재생 위치 유지 여부는 Controller에서 다룬다.

## 4. 가독성과 예측 가능성

- 새 로직과 테스트는 TypeScript로 작성한다. `any`를 피하고 외부 입력은 `unknown`에서 검증해 타입을 좁힌다. 관련 함수와 훅은 반환 구조와 실패 표현을 통일한다. 예를 들어 검증 결과는 `{ ok: true } | { ok: false; reason: string }`으로 구분한다.
- 의미를 추측해야 하는 숫자는 사용하는 로직 옆에서 단위와 역할이 드러나는 상수로 정의한다. 예를 들어 4/4박자에서 16분음표 단위의 한 마디 길이는 `STEPS_PER_BAR`, 오디오 예약 시간은 `LOOKAHEAD_SECONDS`로 표현한다.
- 복잡한 조건은 `canStartPlayback`처럼 판단의 의미가 드러나는 변수나 함수로 표현한다. 중첩 삼항식은 조기 반환, `if` 또는 `switch`로 풀어 쓴다. 간단한 일회성 표시 조건과 작은 정책 표는 사용하는 곳에 둔다.
- 조건에 따라 UI 구조나 상호작용이 크게 달라지면 경로별 컴포넌트로 나눈다. 문구나 색상만 달라지면 같은 View에서 처리한다.
- 함수 이름과 인자로 예상할 수 있는 동작만 수행한다. 조회 함수에 로깅, 저장, 화면 이동을 숨기지 않는다. 추가 동작은 호출 흐름에서 명시한다. 라이브러리를 감싼 함수는 `fetchScoreWithAuth`처럼 추가 역할을 이름에 드러낸다.

## 5. 응집성과 결합도

- 기능을 기준으로 코드를 모으고 그 안에서 역할을 나눈다. 두 기능의 코드 모양이 비슷해도 변경 이유가 다르면 중복을 허용한다. 같은 정책을 공유하고 함께 변경될 때만 공통화한다.
- 확인 창과 요청이 이어지는 복잡한 상호작용은 전용 Controller로 묶는다. View는 확인·취소 의도를 전달하고 Controller는 실행 순서를 정한다. 요청과 진행 상태는 Hook이 관리한다.
- 상태와 구독은 소비하는 범위로 좁힌다. 예를 들어 재생 위치와 전체 화면 상태는 별도 훅으로 관리한다. 재생 위치가 바뀔 때마다 관련 없는 도구 모음까지 갱신되지 않도록 구독 위치를 정한다.
- 중간 컴포넌트가 사용하지 않는 props를 계속 전달하면 `children`이나 이름이 있는 슬롯으로 조합한다. 예를 들어 Controller가 재생 바를 만들어 레이아웃의 `controls`에 넣으면 레이아웃은 `onSeek`를 알 필요가 없다.
- 독립적이거나 비동기 확인이 필요한 입력은 필드 단위로 검증한다. 반복 구간의 시작 마디와 끝 마디처럼 서로 의존하는 값은 폼 단위에서 함께 검증한다.

## 6. 성능과 접근성

- 재생 중 자주 바뀌는 상태부터 렌더링 범위를 확인한다. 비용이 큰 계산이나 반복 렌더링이 확인된 곳에 `React.memo`, `useMemo`, `useCallback`을 선택적으로 적용한다.
- 긴 목록은 가상화를 검토한다. 악보를 가상화할 때 인쇄에는 화면 밖 마디까지 모두 포함하고 키보드로 이동한 마디가 화면에 나타나는지 확인한다.
- 기본 HTML 요소의 의미와 동작을 우선한다. 아이콘 버튼에는 접근 가능한 이름을 제공한다. SVG 마디처럼 직접 만든 컨트롤에는 적절한 역할과 이름, 보이는 포커스, 키보드 조작을 제공한다. 버튼 역할이면 Enter와 Space로도 실행할 수 있어야 한다.

## 7. 변경 후 확인

- 변경한 라우트의 서버 경계, 상태 소유자, effect 정리 여부를 검토한다. 기존 코드가 규칙과 다르면 작업 범위 내에서 바로잡고 무관한 기능까지 일괄 변경하지 않는다.
- 컴포넌트와 훅의 동작을 바꾸면 단위 테스트를 추가하거나 갱신한다. 여러 컴포넌트에 걸친 사용자 흐름은 통합 테스트로 검증하고 기존 테스트 범위를 유지한다. View는 표시와 사용자 입력, Controller는 연결 결과, Hook은 상태 전이와 정리 동작을 검증한다.
- 코드 변경 후 루트에서 `pnpm typecheck`와 `pnpm test`를 실행한다. 라우트나 서버·클라이언트 경계를 바꾸면 `pnpm build`로 정적 내보내기도 확인한다.
- 뷰어 상호작용이나 인쇄 변경 시 `pnpm dev`로 서버를 띄우고 다른 터미널에서 `pnpm test:browser`를 실행한다. 이 검사는 루트 `samples/`의 PDF를 갱신한다.
