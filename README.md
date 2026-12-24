# drumrumrum

pnpm 워크스페이스 모노레포입니다. Next.js 뷰어는 `apps/web`, Hono API와 로컬 D1 스키마는 `apps/api`, 공개 악보 계약과 V3·V4 변환기는 `packages/contracts`와 `packages/score-core`에 있습니다. 공통 TypeScript 설정은 `tsconfig.base.json`을 확장합니다.

## V4 적용과 V3 호환성

[로컬 채보 엔진](tools/v4/README.md)은 MP3 한 곡에서 드럼 분리, 템포와 마디 검출, Dettato 분석, 신호 결합, 1인용 편곡과 난이도별 V4 JSON·MIDI 생성까지 수행합니다. Python 환경과 두 모델 경로를 준비한 뒤 저장소 루트에서 실행합니다.

~~~sh
python -B tools/v4/transcribe.py "<원본.mp3>" --title "<곡명>" --artist "<가수>" --out "<저장소 밖의 새 곡 폴더>"
~~~

출력한 곡 폴더를 `convert:v4`로 검증하거나 [로컬 운영자 도구](apps/api/README.md)의 `register-v4`로 등록합니다. 웹과 API는 발행된 악보를 읽습니다. 기존 V3는 `schemaVersion=1`, V4는 `schemaVersion=2`입니다. 곡별 이력 번호인 `revision`은 이 규격 번호와 독립적입니다.

~~~sh
pnpm --filter @drumrumrum/score-core verify:v4 "<세 곡 폴더가 있는 V4 경로>"
pnpm --filter @drumrumrum/score-core convert:v4 "<V4 곡 폴더>" sample-song 2 "<새 출력 파일 경로>"
~~~

한 마디에서 `step`의 단위는 16분음표입니다. V4는 0부터 15.5까지 0.5 간격을 허용합니다. 강약선은 시작 위치의 첫 타격에 `dynamic`으로 연결하고 악센트와 고스트 노트는 해당 타격에 표시합니다. 재생 강도는 편곡 단계에서 결정한 velocity를 따릅니다.

## V3 로컬 검증

[로컬 API 실행 및 악보 등록·발행·회수](apps/api/README.md)

루트에서 의존성을 설치한 뒤 다음 명령을 실행합니다. 경로는 로컬 절대 경로로 바꿉니다.

~~~sh
pnpm typecheck
pnpm test
pnpm --filter @drumrumrum/api db:local
pnpm --filter @drumrumrum/score-core verify:v3 "<levels-v3 경로>"
pnpm --filter @drumrumrum/score-core convert:v3 "<곡 폴더>" sample-song 1 "<새 출력 파일 경로>"
~~~

- db:local은 별도 Wrangler 설정으로 로컬 D1에만 SQL 변경 이력을 적용합니다. 새 마이그레이션 생성 방법은 [API 작업 규칙](apps/api/AGENTS.md)을 참고하세요.
- verify:v3는 horizon, 486, oort 세 폴더를 읽습니다. 일반 테스트는 실험 파일 없이 합성 데이터로 실행됩니다.
- convert:v3는 한 곡의 beginner, middle, advanced 하위 폴더에서 song.json을 읽습니다. 마디는 1부터, 마디 안 타격 위치는 0부터 15까지입니다. 두 악기 보기와 원본 이벤트를 대조하고 세 등급을 공개 규격으로 묶습니다. 시간축과 손발 배정은 검증에만 사용합니다.
- 출력 파일은 저장소 밖을 지정하세요. 이미 있는 파일은 덮어쓰지 않습니다. 이 명령은 등록이나 배포를 수행하지 않습니다. 아래 기존 웹 예제의 채보 절차는 V3 변환과 별개입니다.

## 개발 환경

프로젝트 루트의 `mise.toml`에서 Node.js와 pnpm 버전을 관리합니다. mise를 설치한 뒤 루트에서 다음 명령을 실행합니다.

```sh
mise trust
mise install
mise exec -- pnpm install --frozen-lockfile
```

셸에서 mise를 활성화했다면 아래 명령을 바로 실행할 수 있습니다. 활성화하지 않았다면 `mise exec -- pnpm dev`처럼 실행합니다.

## 개발 명령

- `pnpm install --frozen-lockfile` 의존성 설치
- `pnpm dev` 웹(http://127.0.0.1:3147)과 로컬 Hono API(8787)를 함께 실행합니다. 먼저 로컬 D1 마이그레이션과 발행을 완료하세요. 개발 중 /api/*는 로컬 Worker로 전달됩니다. 정적 웹만 배포하면 API가 연결되지 않으므로 실제 배포 전 같은 도메인에 /api/* Worker와 D1 바인딩을 구성해야 합니다.
- `pnpm typecheck` 전체 타입 검사
- `pnpm test` 악보 데이터 검증
- `pnpm build` 검증 후 정적 빌드. 배포할 폴더는 `apps/web/out`입니다.
- `pnpm test:browser` 개발 서버 실행 중 Chrome으로 뷰어를 검사하고 루트 samples의 PDF를 갱신합니다.

### 실제 발행 악보 브라우저 확인

로컬 서버를 실행한 상태에서 루트의 `pnpm --filter @drumrumrum/web test:v4`로 발행된 horizon, 486, oort의 검색, 난이도별 직접 URL, V4 표기, 모바일 마지막 마디, 여러 페이지 인쇄 레이아웃을 검사합니다. V3 검증은 `test:v3`를 사용합니다. 인쇄 결과는 메모리에서만 검사합니다. 기존 웹 예제 테스트는 `DRUMLY_SAMPLE_DIR` 환경 변수로 PDF 저장 폴더를 지정할 수 있습니다.

## Cloudflare Workers 배포

저장소 루트에서 실행합니다. 처음 사용하는 환경에서는 `npx wrangler login`으로 `drumumum` Worker가 있는 계정에 로그인합니다.

- `npx wrangler deploy --dry-run`으로 업로드 없이 빌드와 설정을 확인합니다.
- `npx wrangler deploy`로 테스트와 정적 빌드를 실행한 뒤 `apps/web/out`을 `drumumum`에 배포합니다. 커밋하지 않은 로컬 변경도 포함됩니다.

Cloudflare Workers Builds에서 Git 자동 배포를 사용하면 루트 디렉터리를 저장소 루트로 두고 배포 명령을 `npx wrangler deploy`로 설정합니다. `wrangler.jsonc`에서 `pnpm build`를 실행하므로 중복 빌드를 피하려면 대시보드의 별도 빌드 명령을 비워 둡니다.

## 기존 웹 예제 채보 절차

공유 가능한 음원을 운영자가 Astra 6.3에 직접 전달한다. 아래 지시문과 apps/web/app/song.json을 형식 예시로 첨부한다. 결과를 검수한 뒤 apps/web/app/song.json에 반영한다. 현재 버전은 한 곡, 고정 BPM, 4/4박자, 4마디 단위 구간만 표시한다. 원본이 다른 경우 임의로 잘라내지 않는다. 24마디를 넘길 때는 인쇄 미리보기에서 페이지 구성을 확인한다.

## Astra 6.3 지시문

첨부 음원만 듣고 드럼 파트를 초급, 중급, 고급 세 버전으로 편곡해 줘. 웹 검색이나 크롤링은 하지 마. 원곡의 박자, BPM, 첫 박, 마디 수, 구간 경계를 먼저 확인하고 세 버전에서 똑같이 유지해. 불확실한 위치는 타임코드와 함께 별도 보고하고 추정으로 채우지 마. 가변 템포, 4/4 이외 박자, 못갖춘마디, 쉼표나 셋잇단음표 등 아래 형식으로 표현할 수 없는 경우에는 해당 구간을 먼저 보고해.

- 초급은 기본 8비트, 킥 최대 3회/마디, 스네어 2·4박. 한 박의 킥 연타는 최대 2회. 오픈 하이햇, 고스트 노트, 16분음표 제외. 필인은 끝 1~2박만 8분음표 2~4타. 스네어와 탐 중 두 종류 이내로 제한하고 긴 필인은 끝 강세를 보존해 줄여 줘. 예시 S S / T F.
- 중급은 8비트에 엇박 킥과 오픈 하이햇 허용. 연속 16분음표 최대 한 박. 고스트 노트 제외. 필인은 마지막 1~2박에 4~6타, 탐 두 개까지. 예시 S T / S S T F.
- 고급은 16분음표, 고스트 노트, 킥과 손의 교차 허용. 필인은 마지막 두 박 이내 최대 8타. 원곡의 악센트와 탐 이동 순서를 우선해. 예시 S G S K / T T F K.
- 필인은 원곡의 전환 지점에만 배치하고 끝난 직후 첫 박을 정확하게 맞춰. 두 손으로 동시에 세 악기를 치는 조합은 제외해. 빠른 곡은 느린 재생으로도 검토해.

예시 JSON과 같은 구조로 출력해. title, artist, bpm, parts(4마디당 구간 이름 하나), levels(초급, 중급, 고급 순으로 name과 bars)를 사용해. bars의 각 마디는 네 문자열의 배열이야. 각 문자열은 한 박이고 공백으로 분리한 1, 2, 4개 토큰은 각각 4분, 8분, 16분음표야. 한 토큰 안의 글자는 동시에 연주해. H 닫힌 하이햇, O 열린 하이햇, C 크래시, D 라이드, S 스네어, G 스네어 고스트 노트, T 하이 탐, F 플로어 탐, K 킥. 예시 ["HK H","HS H","HK HK","S T"].

## 검수

pnpm test로 마디 정렬, 음표 코드, 세분 박자와 일부 난이도 제한을 검사한다. 필인의 음악적 적합성과 실제 연주 가능성은 원음과 각 단계 재생을 대조해 수동 확인한다.
