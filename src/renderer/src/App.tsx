import { APP_NAME } from '@shared/constants/app';
import { useAppHealth, useAppVersion } from '@renderer/hooks/useAppStatus';
import { useUiStore } from '@renderer/stores/uiStore';

export function App(): React.JSX.Element {
  const healthQuery = useAppHealth();
  const versionQuery = useAppVersion();
  const isSidebarCollapsed = useUiStore((state) => state.isSidebarCollapsed);
  const toggleSidebar = useUiStore((state) => state.toggleSidebar);

  return (
    <main>
      <h1>{APP_NAME}</h1>
      <p>Local-first PC game library launcher</p>

      <section aria-label="Application status">
        <p data-testid="app-version">
          Version: {versionQuery.data ? `v${versionQuery.data.version}` : 'Loading...'}
        </p>
        <p data-testid="app-health">
          Health: {healthQuery.data ? healthQuery.data.status : 'Checking...'}
        </p>
      </section>

      <button type="button" onClick={toggleSidebar}>
        {isSidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
      </button>
    </main>
  );
}

export default App;
