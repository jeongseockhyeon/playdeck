# PlayDeck 기술 검증 목록

**상태:** OPEN 항목. 해당 기능 구현 전에 검증해야 합니다.

| ID | 영역 | 검증 항목 | 주요 담당 | 우선순위 |
|---|---|---|---|---|
| VERIFY-01 | Steam | 로컬 라이브러리/설치 검색 및 메타데이터 출처 동작 | DEV / QA | 높음 |
| VERIFY-02 | Epic | Manifest 검색, 설치 경로, 실행 방식 | DEV / QA | 높음 |
| VERIFY-03 | Process | 다중 프로세스 게임 생명주기 및 신뢰할 수 있는 종료 판정 | DEV / QA | 높음 |
| VERIFY-04 | Power | 절전/최대 절전 제외 및 복귀 복구 | DEV / QA | 높음 |
| VERIFY-05 | SQLite | 최소 지원 버전, WAL 동작, JSON 함수, Snapshot 방식 | DEV / QA | 높음 |
| VERIFY-06 | Migration | Driver, Migration Runner, Checksum, 업그레이드/롤백 전략 | DEV / QA | 높음 |
| VERIFY-07 | Update | 다운로드 재개, 설치 실패, 롤백 가능성 | DEVOPS / QA | 중간 |
| VERIFY-08 | Metadata | 외부 메타데이터 제공자, API 약관, Rate Limit, 매칭 품질 | PM / DEV | 중간 |
| VERIFY-09 | Worker | 작업 격리 및 취소를 위한 Utility Process vs Worker Thread | DEV | 중간 |
| VERIFY-10 | Files | 이미지 참조, Orphan 정리, 안전한 파일 이동/복구 | DEV / QA | 중간 |
| VERIFY-11 | Windows UX | 알림, Tray 생명주기, 자동 시작, 창 복원 | DEV / QA | 중간 |

## 검증 절차

각 항목에 대해:
1. 테스트한 정확한 환경과 버전을 기록합니다.
2. 실험 내용과 재현 가능한 단계를 설명합니다.
3. 실패를 포함한 관찰 결과를 기록합니다.
4. 문서화된 동작과 경험적으로 관찰한 동작을 구분합니다.
5. 영향을 받는 `FEATURES.md`, `ARCHITECTURE.md`, `ADR.md` 문서를 갱신합니다.
6. 가능한 경우 자동화 테스트를 추가합니다.
7. 동결된 제품 요구사항을 조용히 변경하지 않습니다.

## 배포 차단 검증

기능을 배포하기 전에 해당 기능과 관련된 높음(High) 우선순위 항목을 해결해야 합니다. 지원하지 않는 플랫폼 기능은 제품 동작과 UI에서 명시해야 합니다.
