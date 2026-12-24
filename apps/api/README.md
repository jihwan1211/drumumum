# Drumly 악보 API와 로컬 발행

모든 명령은 apps/api에서 실행한다. 초기화와 조회, 운영자 도구는 wrangler.local.json의 로컬 D1을 사용한다. 웹 개발 서버는 /api 요청을 로컬 Worker로 전달한다. 운영 배포에는 별도의 Worker 경로와 D1 바인딩이 필요하다.

## 조회

`pnpm db:local`로 마이그레이션을 적용한 뒤 `pnpm dev`로 로컬 Worker를 시작한다. 기본 주소는 http://127.0.0.1:8787 이다. 개발 서버가 출력한 주소를 우선한다.

| 요청 예시 | 동작 |
|---|---|
| GET /api/v1/songs?q=테스트&difficulty=middle&limit=20 | 공개 곡을 ID 오름차순으로 반환한다. 다음 페이지는 nextCursor를 cursor로 전달한다. |
| GET /api/v1/songs/sample | 현재 공개 버전 번호, 난이도와 마디 정보를 제공한다. |
| GET /api/v1/songs/sample/arrangements/middle?revision=1 | 상세에서 받은 버전에 맞는 악보 타격을 반환한다. |

버전이 바뀌면 409를 받고 상세부터 다시 요청한다. 미발행·회수·없는 데이터는 404, 입력 오류는 400, 쓰기 요청은 405다. 오류에는 내부 경로와 SQL을 포함하지 않는다. 응답 계약은 [OpenAPI](openapi.json)에 있다. 계약 수정 시 `pnpm openapi`를 실행하고 변경 사항을 검토한다. `pnpm test`는 명세 비교와 임시 D1 테스트를 수행한다. `pnpm build`는 명세 생성과 Worker 번들 검사만 수행한다.

## 운영자 CLI

등록 시 한 곡 폴더 아래 beginner, middle, advanced의 song.json 세 개를 읽는다. V3는 `register`, V4는 `register-v4`로 등록한다. 내부 검증 필드가 있는 각 버전의 원본 JSON을 사용한다. 음원과 MIDI, PDF는 필요하지 않다. ID는 영문, 숫자, 밑줄, 하이픈으로 1~96자다. 기존 ID의 제목과 가수는 유지한다.

~~~sh
pnpm library register sample 1 "<V3 곡 폴더 절대 경로>"
pnpm library publish sample 1 none "최초 검수"
pnpm library register-v4 sample 2 "<V4 곡 폴더 절대 경로>"
pnpm library publish sample 2 1 "V4 편곡 검수"
pnpm library restore sample 1 2 "이전 버전 복구"
pnpm library withdraw sample 1 "공개 중지"
pnpm library restore sample 2 none "재검수 완료"
~~~

- 등록은 초안을 만든다. 기존 버전에 덮어쓰지 않는다. 등록 후와 발행 직전에 세 등급과 체크섬을 검사한다.
- publish와 restore는 대상 버전 다음에 예상 현재 공개 버전을 받는다. 공개된 버전이 없으면 none을 쓴다. restore는 과거 발행 이력이 있는 버전만 선택한다.
- withdraw는 예상 현재 버전만 받는다. 모든 전환은 사유가 필요하며 포인터 변경과 로그를 한 트랜잭션에 반영한다.
- 검증용 악보와 로컬 D1 파일을 커밋하거나 외부에 전송하지 않는다. 원격 DB와 공개 배포는 별도 검토 대상이다.

## 이 PC에서 문서 보안 확인

검증용 세 곡은 기존 PoC의 음원 읽기 방식과 저장된 WAV 프레임 수가 일치했다. 원본 JSON → 변환 → 로컬 D1 → HTTP 응답에서 9개 편곡의 타격 정보를 대조했다. 기존 scores.html의 48쪽은 Chrome 오프라인 화면 및 인쇄 CSS에서 로드됐다. 기존 저장 PDF는 일반 PDF 헤더로 읽히지 않았다. 물리 출력과 새 PDF 저장·재열람은 검증하지 않았다.

새 음원이나 다른 저장 위치에 같은 결과를 보장하지 않는다. 처리 전 허용된 앱에서 입력 파일을 열고, 생성물은 저장 후 다시 읽어 확인한다. DRM 정책에 따라 차단된 경우 담당자에게 허용된 처리 절차를 확인한다. 서비스는 악보 데이터만 조회하며 PDF를 입력으로 사용하지 않는다.
