import { EmptyState } from '@renderer/components/feedback/EmptyState';

export function StatisticsPage(): React.JSX.Element {
  return (
    <EmptyState
      title="Statistics"
      description="기록된 런처 플레이 세션이 아직 없습니다."
      hint="게임을 실행하면 런처 세션 기반의 플레이 시간 및 통계가 여기에 표시됩니다."
    />
  );
}
