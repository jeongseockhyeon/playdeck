import type { PlayDeckApi } from '@shared/ipc/contracts';

declare global {
  interface Window {
    playdeck: PlayDeckApi;
  }
}

export {};
