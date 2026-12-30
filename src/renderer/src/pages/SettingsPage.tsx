import { useState } from 'react';
import {
  useDiscoverySettings,
  useDiscoveryStatus,
  usePickFileMutation,
  useStartDiscoveryMutation,
  useUpdateDiscoverySettingsMutation
} from '@renderer/hooks/useLibrary';
import type { DiscoveryScanPathsConfig } from '@shared/platforms/types';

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

type ScanPathField = keyof DiscoveryScanPathsConfig;

interface ScanPathSectionConfig {
  field: ScanPathField;
  title: string;
  description: string;
  placeholder: string;
  addLabel: string;
  browseLabel: string;
}

const SCAN_PATH_SECTIONS: readonly ScanPathSectionConfig[] = [
  {
    field: 'steamRootPaths',
    title: 'Steam Root Folders',
    description: '비표준 드라이브에 설치된 Steam 루트 폴더를 지정합니다.',
    placeholder: 'e.g. D:\\Steam',
    addLabel: 'Add Steam Root',
    browseLabel: 'Browse Steam Root'
  },
  {
    field: 'steamLibraryPaths',
    title: 'Steam Additional Library Folders',
    description: 'Steam 라이브러리 폴더(steamapps 상위 폴더)를 직접 추가합니다.',
    placeholder: 'e.g. E:\\SteamLibrary',
    addLabel: 'Add Steam Library',
    browseLabel: 'Browse Steam Library'
  },
  {
    field: 'epicManifestPaths',
    title: 'Epic Games Manifest Folders',
    description: 'Epic Games *.item 매니페스트 폴더를 지정합니다.',
    placeholder: 'e.g. D:\\ProgramData\\Epic\\EpicGamesLauncher\\Data\\Manifests',
    addLabel: 'Add Epic Folder',
    browseLabel: 'Browse Epic Folder'
  }
];

export function SettingsPage(): React.JSX.Element {
  const settingsQuery = useDiscoverySettings();
  const discoveryStatusQuery = useDiscoveryStatus();
  const updateMutation = useUpdateDiscoverySettingsMutation();
  const pickFileMutation = usePickFileMutation();
  const startDiscoveryMutation = useStartDiscoveryMutation();

  const [draftInputs, setDraftInputs] = useState<Record<ScanPathField, string>>({
    steamRootPaths: '',
    steamLibraryPaths: '',
    epicManifestPaths: ''
  });
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const scanPaths: DiscoveryScanPathsConfig = settingsQuery.data?.scanPaths ?? {
    steamRootPaths: [],
    steamLibraryPaths: [],
    epicManifestPaths: []
  };
  const detectedPaths = settingsQuery.data?.detectedPaths ?? [];

  const activeTaskStatus = discoveryStatusQuery.data?.activeTask?.status ?? null;
  const isDiscoveryActive =
    activeTaskStatus === 'QUEUED' ||
    activeTaskStatus === 'RUNNING' ||
    activeTaskStatus === 'CANCELLING';

  const persistPaths = async (nextConfig: DiscoveryScanPathsConfig, notice: string) => {
    setErrorMessage(null);
    setFeedbackMessage(null);
    try {
      await updateMutation.mutateAsync(nextConfig);
      setFeedbackMessage(notice);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : '스캔 경로 설정을 저장하지 못했습니다.'
      );
    }
  };

  const handleAddPath = async (field: ScanPathField, rawPath: string) => {
    const trimmed = rawPath.trim();
    if (!trimmed) {
      return;
    }

    const nextConfig: DiscoveryScanPathsConfig = {
      ...scanPaths,
      [field]: [...scanPaths[field], trimmed]
    };

    await persistPaths(nextConfig, '스캔 경로가 즉시 저장되었습니다.');
    setDraftInputs((prev) => ({ ...prev, [field]: '' }));
  };

  const handleBrowseAndAdd = async (field: ScanPathField, title: string) => {
    setErrorMessage(null);
    try {
      const result = await pickFileMutation.mutateAsync({
        kind: 'directory',
        title
      });
      if (!result.canceled && result.filePath) {
        await handleAddPath(field, result.filePath);
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : '폴더 선택을 열지 못했습니다.');
    }
  };

  const handleRemovePath = async (field: ScanPathField, targetPath: string) => {
    const nextConfig: DiscoveryScanPathsConfig = {
      ...scanPaths,
      [field]: scanPaths[field].filter((item) => item !== targetPath)
    };
    await persistPaths(nextConfig, '스캔 경로가 삭제되어 즉시 반영되었습니다.');
  };

  const handleRescan = async () => {
    setErrorMessage(null);
    setFeedbackMessage(null);
    try {
      await startDiscoveryMutation.mutateAsync();
      setFeedbackMessage('백그라운드 라이브러리 재스캔을 시작했습니다.');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : '재스캔을 시작하지 못했습니다.');
    }
  };

  return (
    <section className="settings-shell" aria-label="Settings">
      <header className="settings-shell__header">
        <h2>Settings</h2>
        <p>PlayDeck 환경설정 및 플랫폼 게임 검색 경로를 관리합니다.</p>
      </header>

      <ul className="settings-shell__categories">
        {SETTINGS_CATEGORIES.map((category) => (
          <li key={category} className="settings-shell__category-item">
            {category}
          </li>
        ))}
      </ul>

      <section className="settings-discovery" aria-label="Platforms and Game Discovery Settings">
        <header className="settings-discovery__header">
          <div>
            <h3>Platforms &amp; Game Discovery</h3>
            <p>
              자동·레지스트리 탐지 결과와 사용자 지정 다중 드라이브 스캔 경로를 병합해 게임을
              탐색합니다.
            </p>
          </div>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => void handleRescan()}
            disabled={isDiscoveryActive || startDiscoveryMutation.isPending}
          >
            {isDiscoveryActive ? 'Scanning...' : 'Rescan Library'}
          </button>
        </header>

        {errorMessage ? (
          <div className="feedback-alert feedback-alert--error" role="alert">
            {errorMessage}
          </div>
        ) : null}

        {feedbackMessage ? (
          <div className="feedback-banner feedback-banner--info" role="status">
            <div className="feedback-banner__content">
              <p>{feedbackMessage}</p>
            </div>
          </div>
        ) : null}

        <div className="settings-discovery__detected">
          <h4>Auto &amp; Registry Detection Status</h4>
          {settingsQuery.isLoading ? (
            <p className="settings-discovery__muted">탐지 상태를 불러오는 중입니다...</p>
          ) : detectedPaths.length === 0 ? (
            <p className="settings-discovery__muted">탐지된 기본/레지스트리 경로가 없습니다.</p>
          ) : (
            <ul className="settings-detected-list">
              {detectedPaths.map((item) => (
                <li
                  key={`${item.platformKey}:${item.source}:${item.path}`}
                  className="settings-detected-item"
                >
                  <div>
                    <span className="badge badge--platform">
                      {item.platformKey === 'steam' ? 'Steam' : 'Epic'}
                    </span>{' '}
                    <span className="badge badge--platform">{item.source}</span>{' '}
                    <span className="settings-path-text">{item.path}</span>
                  </div>
                  <span className={`badge ${item.exists ? 'badge--running' : 'badge--missing'}`}>
                    {item.exists ? 'Detected' : 'Not Found'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="settings-discovery__sections">
          {SCAN_PATH_SECTIONS.map((section) => {
            const entries = scanPaths[section.field];
            return (
              <article key={section.field} className="settings-path-card">
                <div className="settings-path-card__header">
                  <h4>{section.title}</h4>
                  <p>{section.description}</p>
                </div>

                <div className="settings-path-card__controls">
                  <input
                    type="text"
                    className="input"
                    aria-label={section.title}
                    placeholder={section.placeholder}
                    value={draftInputs[section.field]}
                    onChange={(event) =>
                      setDraftInputs((prev) => ({
                        ...prev,
                        [section.field]: event.target.value
                      }))
                    }
                  />
                  <button
                    type="button"
                    className="btn"
                    onClick={() => void handleAddPath(section.field, draftInputs[section.field])}
                    disabled={updateMutation.isPending || !draftInputs[section.field].trim()}
                  >
                    {section.addLabel}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => void handleBrowseAndAdd(section.field, section.title)}
                    disabled={pickFileMutation.isPending || updateMutation.isPending}
                  >
                    {section.browseLabel}
                  </button>
                </div>

                {entries.length === 0 ? (
                  <p className="settings-discovery__muted">등록된 사용자 지정 경로가 없습니다.</p>
                ) : (
                  <ul className="settings-path-list">
                    {entries.map((entryPath) => (
                      <li key={entryPath} className="settings-path-item">
                        <span className="settings-path-text">{entryPath}</span>
                        <button
                          type="button"
                          className="btn btn--sm"
                          onClick={() => void handleRemovePath(section.field, entryPath)}
                          disabled={updateMutation.isPending}
                          aria-label={`Remove ${entryPath}`}
                        >
                          Remove
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </section>
  );
}
