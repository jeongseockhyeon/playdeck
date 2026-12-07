# PlayDeck 데이터 모델 명세

**상태:** 초기 스키마 존재. 최종 구현 검토 필요.

## 1. 소유권과 영속성

- SQLite는 런처가 소유하는 로컬 데이터의 Source of Truth입니다.
- Main Process가 DB 연결과 모든 쓰기 작업을 소유합니다.
- Renderer와 Background Worker는 Typed IPC/Application Service를 사용하며 SQLite에 직접 질의하지 않습니다.
- 명시적인 Migration을 사용하며 기존 스키마를 임의로 수정하지 않습니다.
- 플랫폼 원본 데이터와 사용자 재정의를 분리해 보존합니다.

## 2. 도메인

1. Game / Installation / Platform
2. PlaySession / Process Monitoring
3. Image / Metadata / Tags / Collections
4. Library Layout / Settings / Backup & Restore
5. Notifications / Logging / Diagnostics / Updates / Runtime State

## 3. 핵심 엔티티 개념

### Game
사용자 라이브러리의 통합 논리 게임을 나타냅니다. 단일 플랫폼 설치본과 동일한 개념이 아닙니다.

### Platform
Steam 또는 Epic Games와 같은 지원 런처/플랫폼 연동을 나타냅니다.

### GameInstallation
Game의 플랫폼 설치본 또는 직접 등록 실행 대상을 나타냅니다. 하나의 Game은 여러 Installation을 가질 수 있습니다.

### PlaySession
런처가 관찰한 플레이 구간입니다. Game에 속하며 선택적으로 Installation을 참조할 수 있습니다. 런처 통계의 공식 원천입니다.

### SessionProcess
세션의 일부로 관찰된 프로세스를 나타냅니다. 프로세스 하나가 게임 하나와 같다고 가정하거나 최초 프로세스 종료가 세션 종료라고 가정하지 않습니다.

### GameImage / ImageUsage
이미지 자산과 사용 역할을 나타냅니다. 카드 아트워크와 Hero 아트워크는 독립적으로 선택할 수 있습니다. 파일 소유권과 물리적 정리는 공유 참조를 고려해야 합니다.

### Metadata
플랫폼 원본 값과 사용자 재정의를 구분합니다. 화면 표시에서는 사용자 재정의를 우선하며 동기화가 이를 덮어쓰지 않습니다.

### Tags / Collections
즐겨찾기는 Boolean, 태그는 라벨, 컬렉션은 사용자 정의 그룹입니다. 서로 대체 가능한 개념이 아닙니다.

### LibraryLayout
MVP는 기본 Grid 상태를 저장합니다. 더 넓은 설계에 고급 자유 배치 엔티티가 존재하더라도 MVP 구현을 강제해서는 안 됩니다.

### AppSettings
Key-value JSON 설정입니다. 기본값은 애플리케이션 코드/스키마에 두고 사용자 재정의만 저장합니다. 인증 정보를 평문으로 저장하지 않습니다.

### Backups / Restore History
백업 메타데이터, 물리 아카이브의 존재 여부, 복구 이력을 분리합니다.

### Notifications / Logs / Diagnostics / Updates
알림은 구조화된 DB 레코드입니다. 로그는 일별 파일과 DB 메타데이터로 관리합니다. 진단 보고서는 보존되는 산출물입니다. 업데이트는 명시적 생명주기 상태를 가집니다.

### AppRuntimeState
비정상 종료 후 복구하거나 재시작 대기 작업을 완료하는 데 필요한 최소 상태만 저장합니다.

## 4. 참조 무결성 규칙

- Game의 기본 Installation은 반드시 해당 Game에 속해야 합니다.
- PlaySession의 선택적 Installation은 반드시 동일 Game에 속해야 합니다.
- Game 영구 삭제 전에 레이아웃 참조를 Placeholder로 변환합니다.
- 물리 이미지 삭제 전에 Image Usage 참조를 정리합니다.
- 사용자 데이터가 조용히 연쇄 삭제될 수 있는 곳에는 RESTRICT를 사용합니다.
- 다중 엔티티 삭제 및 복구 작업은 Service 수준 트랜잭션으로 처리합니다.

## 5. Game 영구 삭제 — 승인된 정책

전용 Application Service가 종속 데이터 정리와 Game 삭제를 수행합니다. 실제 게임 설치 파일과 플랫폼 소유 데이터는 삭제하지 않습니다. 플레이 이력 보존 여부는 사용자가 선택합니다. 레이아웃 참조는 Placeholder가 됩니다.

현재 스키마의 FK 제약으로 인해 Repository 직접 삭제가 아니라 오케스트레이션된 삭제 흐름이 필요합니다.

## 6. 백업 이력 — 승인된 정책

자동 아카이브 파일은 보존 정책에 따라 삭제할 수 있지만 백업/복구 이력과 메타데이터는 유지합니다. 메타데이터 레코드는 파일이 더 이상 존재하지 않는 상태를 표현할 수 있어야 합니다. 관련 FK 동작과 상태 필드를 검토합니다.

권장 구현 방향:
- 명시적인 unavailable/expired 파일 상태를 가진 백업 메타데이터 행을 유지하거나 적절한 경우 nullable 파일 참조를 사용합니다.
- 복구 이력에는 백업 식별자/이름/버전/시각의 Snapshot을 보존합니다.
- 과거 이력 FK가 필요한 물리 아카이브 정리를 우발적으로 막지 않도록 합니다.
- 복구 전 안전 백업은 안전한 완료 시점까지 보호합니다.

## 7. 파일시스템 일관성

- DB 레코드와 물리 파일은 별도 리소스입니다.
- 외부 사용자 이미지를 백업 아카이브로 복사합니다.
- 모든 DB 참조를 확인하기 전에는 물리 이미지를 삭제하지 않습니다.
- 저장소 이동/복구에는 단계적 파일 작업과 복구 메타데이터를 사용합니다.
- 디스크에서 파일이 사라져도 사용자 이력에서 조용히 제거하지 않고 누락 상태로 표현합니다.

## 8. 초기 스키마 검증

`docs/database/game_launcher_001_initial_schema.sql`은 SQLite 3.46.1에서 생성 및 테스트되었습니다.
- 테이블 33개, 인덱스 9개, 트리거 5개
- 스키마 생성 성공
- `PRAGMA foreign_key_check` 통과
- `PRAGMA integrity_check` 결과 `ok`
- 일부 Deferred FK 및 Trigger 흐름 통과

이는 전체 기능 통합 테스트가 아닙니다. 운영 Migration 전에 제안 필드와 삭제/백업 의미를 검토해야 합니다.

## 9. 미해결 스키마 검토 항목

- 백업 파일 보존 정책과 Restore History FK 동작
- Game 삭제 종속성 정리 순서
- 이미지 Orphan/참조 정리
- 세션 프로세스 식별 및 중복 PID 처리
- 제안된 `deleted_at`, `is_tracking_target` 필드
- 세션 일시정지 표현
- 알림 해결 상태 필드
- 업데이트 시도 이력
- SQLite JSON 함수 최소 버전
- Migration Runner, Migration Checksum, 업그레이드 테스트
