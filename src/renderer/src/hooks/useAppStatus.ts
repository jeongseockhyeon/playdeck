import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import type { AppHealthDto, AppVersionDto } from '@shared/ipc/contracts';
import type { IpcResult } from '@shared/ipc/errors';

function unwrapIpcResult<T>(result: IpcResult<T>): T {
  if (!result.ok) {
    throw new Error(`${result.error.code}: ${result.error.message}`);
  }
  return result.data;
}

function getBridgeApi() {
  if (!window.playdeck) {
    throw new Error('PlayDeck preload bridge is unavailable.');
  }
  return window.playdeck;
}

export function useAppHealth(): UseQueryResult<AppHealthDto> {
  return useQuery({
    queryKey: ['app', 'health'],
    queryFn: async () => unwrapIpcResult(await getBridgeApi().app.getHealth())
  });
}

export function useAppVersion(): UseQueryResult<AppVersionDto> {
  return useQuery({
    queryKey: ['app', 'version'],
    queryFn: async () => unwrapIpcResult(await getBridgeApi().app.getVersion())
  });
}
