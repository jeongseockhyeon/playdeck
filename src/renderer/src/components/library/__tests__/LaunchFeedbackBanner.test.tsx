import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { LaunchFeedbackBanner } from '@renderer/components/library/LaunchFeedbackBanner';
import type { LaunchGameResultDto } from '@shared/launch/types';

describe('LaunchFeedbackBanner', () => {
  it('presents alternative installations without auto-selecting and allows launch or set default', () => {
    const onLaunchAlternative = vi.fn();
    const onSetDefaultAndLaunch = vi.fn();
    const result: LaunchGameResultDto = {
      status: 'ALTERNATIVE_REQUIRED',
      gameId: 'g-1',
      unavailableInstallationId: 'inst-steam',
      reason: 'Default Steam installation is missing.',
      alternatives: [
        {
          installationId: 'inst-epic',
          platformKey: 'epic',
          installationPath: 'C:\\Epic\\Hades',
          executablePath: 'C:\\Epic\\Hades\\Hades.exe'
        }
      ]
    };

    render(
      <LaunchFeedbackBanner
        result={result}
        errorMessage={null}
        onLaunchAlternative={onLaunchAlternative}
        onSetDefaultAndLaunch={onSetDefaultAndLaunch}
        onDismiss={vi.fn()}
      />
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('기본 설치본을 실행할 수 없습니다.');
    expect(alert).toHaveTextContent('Default Steam installation is missing.');
    expect(alert).toHaveTextContent('C:\\Epic\\Hades\\Hades.exe');

    fireEvent.click(screen.getByRole('button', { name: 'Launch This Installation' }));
    expect(onLaunchAlternative).toHaveBeenCalledWith('g-1', 'inst-epic');

    fireEvent.click(screen.getByRole('button', { name: 'Set as Default & Launch' }));
    expect(onSetDefaultAndLaunch).toHaveBeenCalledWith('g-1', 'inst-epic');
  });

  it('displays failure details and toggles diagnostic details', () => {
    const onDismiss = vi.fn();
    const result: LaunchGameResultDto = {
      status: 'FAILED',
      failure: {
        gameId: 'g-2',
        installationId: 'inst-2',
        title: 'Celeste',
        targetPath: 'C:\\Games\\Celeste\\Celeste.exe',
        occurredAt: '2026-12-27T05:00:00.000Z',
        reason: 'Executable file does not exist.',
        diagnosticDetails: 'ENOENT: no such file or directory'
      }
    };

    render(
      <LaunchFeedbackBanner
        result={result}
        errorMessage={null}
        onLaunchAlternative={vi.fn()}
        onSetDefaultAndLaunch={vi.fn()}
        onDismiss={onDismiss}
      />
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('게임 실행 실패: Celeste');
    expect(alert).toHaveTextContent('C:\\Games\\Celeste\\Celeste.exe');
    expect(alert).toHaveTextContent('2026-12-27T05:00:00.000Z');
    expect(alert).toHaveTextContent('Executable file does not exist.');
    expect(screen.queryByText('ENOENT: no such file or directory')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Show Diagnostics' }));
    expect(screen.getByText('ENOENT: no such file or directory')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
