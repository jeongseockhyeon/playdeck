import { EmptyState } from '@renderer/components/feedback/EmptyState';

export function LibraryPage(): React.JSX.Element {
  return (
    <EmptyState
      title="Library"
      description="등록된 게임이 아직 없습니다."
      hint="Phase 1에서 Steam / Epic 자동 검색 및 수동 게임 등록이 연결됩니다."
    />
  );
}
