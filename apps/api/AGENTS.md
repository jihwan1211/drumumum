# Drumly API 작업 규칙

- 공개 서비스는 읽기 전용이다. 인증, 음원 제공, 운영자 쓰기 경로는 현재 범위에 없다.
- 도메인별로 modules/songs, modules/arrangements를 사용한다. Route에서 Zod 입력을 검증하고 Controller가 HTTP와 일반 값을 변환한다. Service는 Hono, D1, Drizzle을 import하지 않고 저장소 인터페이스에 의존한다. 구현은 infrastructure/database에 두고 진입점에서 주입한다.
- 새 경로는 packages/contracts의 공개 스키마와 오류 정의를 먼저 추가한다. 응답에 내부 데이터와 손발 배정을 노출하지 않는다. API 도입 시 OpenAPI와 성공·실패 테스트를 함께 갱신한다.
- 스키마 변경은 이 디렉터리에서 pnpm db:generate로 SQL과 스냅샷을 생성하고 검토한다. 빈 로컬 DB 및 기존 DB에서 pnpm db:local로 확인한다. 적용 이력이 있는 SQL은 수정하지 않는다.
- wrangler.local.json은 로컬 검증 전용이다. 원격 DB 작업은 대상 계정과 DB, 백업 및 복구 계획을 확인하고 사용자 승인 후 별도로 진행한다. 테스트에서 원격 자원을 사용하지 않는다.
- 루트에서 pnpm typecheck 및 pnpm test를 실행한다. 서비스는 가짜 저장소로, 쿼리는 로컬 DB로 검증한다. 실음원과 실제 채보 결과는 저장소에 넣지 않는다.
