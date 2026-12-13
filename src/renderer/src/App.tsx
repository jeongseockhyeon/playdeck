import { EmptyState } from '@renderer/components/feedback/EmptyState';
import { FatalErrorScreen } from '@renderer/components/feedback/FatalErrorScreen';
import { AppShell } from '@renderer/components/layout/AppShell';
import { useAppBootstrapStatus } from '@renderer/hooks/useAppStatus';

export function App(): React.JSX.Element {
  const bootstrapQuery = useAppBootstrapStatus();

  if (bootstrapQuery.isLoading) {
    return (
      <main className="main-content">
        <EmptyState title="PlayDeck" description="애플리케이션 상태를 확인하고 있습니다..." />
      </main>
    );
  }

  if (bootstrapQuery.isError) {
    return (
      <main className="main-content">
        <EmptyState
          title="초기화 상태를 불러올 수 없습니다"
          description="Main Process와의 통신에 실패했습니다."
          hint="앱을 다시 실행해 주세요."
        />
      </main>
    );
  }

  const bootstrapStatus = bootstrapQuery.data;
  if (bootstrapStatus && !bootstrapStatus.ready && bootstrapStatus.fatalError) {
    return (
      <FatalErrorScreen
        error={bootstrapStatus.fatalError}
        onQuit={() => {
          void window.playdeck?.app.quit();
        }}
      />
    );
  }

  return <AppShell />;
}

export default App;
