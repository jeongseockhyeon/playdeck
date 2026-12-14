const SETTINGS_CATEGORIES = [
  'General',
  'Appearance',
  'Library',
  'Platforms',
  'Game Discovery',
  'Statistics',
  'Data',
  'About'
] as const;

export function SettingsPage(): React.JSX.Element {
  return (
    <section className="settings-shell" aria-label="Settings">
      <header className="settings-shell__header">
        <h2>Settings</h2>
        <p>PlayDeck 환경설정 카테고리 골격입니다.</p>
      </header>
      <ul className="settings-shell__categories">
        {SETTINGS_CATEGORIES.map((category) => (
          <li key={category} className="settings-shell__category-item">
            {category}
          </li>
        ))}
      </ul>
    </section>
  );
}
