import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import type { AppBootstrapStatusDto, AppHealthDto, AppVersionDto } from '@shared/ipc/contracts';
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

export function useAppBootstrapStatus(): UseQueryResult<AppBootstrapStatusDto> {
  return useQuery({
    queryKey: ['app', 'bootstrapStatus'],
    queryFn: async () => unwrapIpcResult(await getBridgeApi().app.getBootstrapStatus())
  });
}

export function useAppHealth(enabled = true): UseQueryResult<AppHealthDto> {
  return useQuery({
    queryKey: ['app', 'health'],
    enabled,
    queryFn: async () => unwrapIpcResult(await getBridgeApi().app.getHealth())
  });
}

export function useAppVersion(enabled = true): UseQueryResult<AppVersionDto> {
  return useQuery({
    queryKey: ['app', 'version'],
    enabled,
    queryFn: async () => unwrapIpcResult(await getBridgeApi().app.getVersion())
  });
}
