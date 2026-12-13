import { APP_NAME } from '@shared/constants/app';
import { useAppHealth, useAppVersion } from '@renderer/hooks/useAppStatus';
import { CollectionsPage } from '@renderer/pages/CollectionsPage';
import { FavoritesPage } from '@renderer/pages/FavoritesPage';
import { LibraryPage } from '@renderer/pages/LibraryPage';
import { SettingsPage } from '@renderer/pages/SettingsPage';
import { StatisticsPage } from '@renderer/pages/StatisticsPage';
import { useUiStore, type NavSection } from '@renderer/stores/uiStore';

const NAV_ITEMS: ReadonlyArray<{ id: NavSection; label: string }> = [
  { id: 'library', label: 'Library' },
  { id: 'statistics', label: 'Statistics' },
  { id: 'favorites', label: 'Favorites' },
  { id: 'collections', label: 'Collections' },
  { id: 'settings', label: 'Settings' }
];

function renderActivePage(activeNav: NavSection): React.JSX.Element {
  switch (activeNav) {
    case 'library':
      return <LibraryPage />;
    case 'statistics':
      return <StatisticsPage />;
    case 'favorites':
      return <FavoritesPage />;
    case 'collections':
      return <CollectionsPage />;
    case 'settings':
      return <SettingsPage />;
  }
}

export function AppShell(): React.JSX.Element {
  const activeNav = useUiStore((state) => state.activeNav);
  const setActiveNav = useUiStore((state) => state.setActiveNav);
  const isSidebarCollapsed = useUiStore((state) => state.isSidebarCollapsed);
  const toggleSidebar = useUiStore((state) => state.toggleSidebar);

  const versionQuery = useAppVersion();
  const healthQuery = useAppHealth();

  return (
    <div className="app-shell">
      <aside
        className={`sidebar ${isSidebarCollapsed ? 'sidebar--collapsed' : ''}`}
        aria-label="Primary navigation"
      >
        <div className="sidebar__header">
          <h1 className="sidebar__brand">{isSidebarCollapsed ? 'PD' : APP_NAME}</h1>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={toggleSidebar}
            aria-label={isSidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            {isSidebarCollapsed ? '>' : '<'}
          </button>
        </div>

        <nav className="sidebar__nav">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${activeNav === item.id ? 'nav-item--active' : ''}`}
              aria-current={activeNav === item.id ? 'page' : undefined}
              onClick={() => setActiveNav(item.id)}
            >
              {isSidebarCollapsed ? item.label.slice(0, 1) : item.label}
            </button>
          ))}
        </nav>

        <footer className="sidebar__footer" aria-label="Application status">
          <p data-testid="app-version">
            {versionQuery.data ? `v${versionQuery.data.version}` : 'Loading...'}
          </p>
          <p data-testid="app-health">
            {healthQuery.data ? `Health: ${healthQuery.data.status}` : 'Checking...'}
          </p>
        </footer>
      </aside>

      <main className="main-content">{renderActivePage(activeNav)}</main>
    </div>
  );
}
