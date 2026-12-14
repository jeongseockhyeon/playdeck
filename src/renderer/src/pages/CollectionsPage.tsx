import { EmptyState } from '@renderer/components/feedback/EmptyState';

export function CollectionsPage(): React.JSX.Element {
  return (
    <EmptyState
      title="Collections"
      description="생성된 컬렉션이 없습니다."
      hint="게임을 주제나 상태별로 묶는 사용자 정의 컬렉션을 만들 수 있습니다."
    />
  );
}
