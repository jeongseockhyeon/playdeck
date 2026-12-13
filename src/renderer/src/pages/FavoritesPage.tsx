import { EmptyState } from '@renderer/components/feedback/EmptyState';

export function FavoritesPage(): React.JSX.Element {
  return (
    <EmptyState
      title="Favorites"
      description="즐겨찾기에 추가된 게임이 없습니다."
      hint="라이브러리에서 즐겨찾기로 표시한 게임만 모아볼 수 있습니다."
    />
  );
}
