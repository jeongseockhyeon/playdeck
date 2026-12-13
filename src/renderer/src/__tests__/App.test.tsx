import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import App from '@renderer/App';
import { useUiStore } from '@renderer/stores/uiStore';

function renderAppWithBridge() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false
      }
    }
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  );
}

describe('App', () => {
  afterEach(() => {
    useUiStore.setState({ isSidebarCollapsed: false });
    vi.restoreAllMocks();
  });

  it('renders PlayDeck status via typed preload bridge and toggles Zustand UI state', async () => {
    window.playdeck = {
      app: {
        getHealth: vi.fn().mockResolvedValue({
          ok: true,
          correlationId: 'cid-health',
          data: { status: 'ok', uptimeSeconds: 12, timestamp: '2026-12-09T00:00:00.000Z' }
        }),
        getVersion: vi.fn().mockResolvedValue({
          ok: true,
          correlationId: 'cid-version',
          data: { name: 'PlayDeck', version: '0.1.0', electron: '35.7.5', node: '22.0.0' }
        }),
        getBootstrapStatus: vi.fn().mockResolvedValue({
          ok: true,
          correlationId: 'cid-bootstrap',
          data: { ready: true, fatalError: null }
        }),
        quit: vi.fn().mockResolvedValue({
          ok: true,
          correlationId: 'cid-quit',
          data: { quitting: true }
        })
      }
    };

    renderAppWithBridge();

    expect(screen.getByRole('heading', { name: 'PlayDeck' })).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByTestId('app-version')).toHaveTextContent('Version: v0.1.0');
      expect(screen.getByTestId('app-health')).toHaveTextContent('Health: ok');
    });

    const toggleButton = screen.getByRole('button', { name: 'Collapse Sidebar' });
    fireEvent.click(toggleButton);
    expect(screen.getByRole('button', { name: 'Expand Sidebar' })).toBeInTheDocument();
  });
});
