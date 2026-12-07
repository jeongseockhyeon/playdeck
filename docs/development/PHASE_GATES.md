# PlayDeck Phase 및 단계별 완료 기준

이 문서는 `docs/product/ROADMAP.md`의 **Phase 0~4**를 실행할 때 공통으로 적용하는 완료 기준(Definition of Done) 가이드입니다. 세부 작업 목록은 루트 `TASKS.md` 및 `docs/tasks/phase-*.md`에서 관리합니다.

## 1. 공통 완료 기준 (Phase DoD)

모든 Phase가 다음 Phase로 넘어가기 전에 아래 기준을 확인합니다.
- 해당 Phase의 `docs/tasks/phase-X.md` 내 필수 `[DEV]`, `[QA]`, `[DEVOPS]` 태스크 완료
- 관련 Unit/Repository/E2E 테스트 및 Lint/Type Check 실행 결과 기록 (미실행 항목은 사유 명시)
- 보안·오류·취소·복구 경로 점검
- 변경된 구조/결정이 있을 경우 `docs/architecture/ADR.md` 및 `docs/development/VERIFICATION_REGISTER.md` 갱신
- Blocking 결함이 없거나 사용자가 처리 방침을 확인함
- 사용자가 직접 앱을 구동해 보고 Phase 종료 및 다음 Phase 기획 진행을 결정함

## 2. Roadmap Phase ↔ 주요 구현 마일스톤 매핑

| Phase | 목표 | 핵심 산출물 및 검증 포인트 | 세부 태스크 문서 |
|---|---|---|---|
| **Phase 0** | 기반 구축 | 저장소 초기화, Electron+React+TS Shell, Typed Preload/IPC, SQLite+Migration 기반, 로깅/오류 모델, 기본 CI | `docs/tasks/phase-0-foundation.md` |
| **Phase 1** | 핵심 라이브러리 | Steam/Epic Adapter, 수동 등록, 중복 해결, 기본 Grid 라이브러리, 검색/정렬/필터/즐겨찾기/컬렉션, 실행 | `PM` 세션에서 생성 |
| **Phase 2** | 게임 경험 | 상세 대시보드(Overview/Statistics/Screenshots/Tags), 아트워크, 사용자 메타데이터 재정의 | `PM` 세션에서 생성 |
| **Phase 3** | 세션 추적 | 프로세스 모니터링, 다중 프로세스/절전 제외, 비정상 종료 복구, 수동 편집, 통계 | `PM` 세션에서 생성 |
| **Phase 4** | 데이터 안전 및 배포 | 백업/복구, 무결성 검증, 알림, 진단 보고서, Stable 업데이트, Windows 패키징/회귀 테스트 | `PM` 세션에서 생성 |
