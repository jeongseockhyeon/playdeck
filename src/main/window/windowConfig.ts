import { join } from 'path';
import type { BrowserWindowConstructorOptions, WebPreferences } from 'electron';

/**
 * Enforced security defaults for all PlayDeck renderer windows.
 * Keeps Node/IPC isolated behind the typed preload boundary.
 */
export function createMainWindowWebPreferences(preloadPath: string): WebPreferences {
  return {
    preload: preloadPath,
    contextIsolation: true,
    nodeIntegration: false,
    sandbox: true
  };
}

/**
 * Default BrowserWindow options for the primary PlayDeck window.
 */
export function createMainWindowOptions(
  preloadPath = join(__dirname, '../preload/index.js')
): BrowserWindowConstructorOptions {
  return {
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 640,
    show: false,
    autoHideMenuBar: true,
    webPreferences: createMainWindowWebPreferences(preloadPath)
  };
}
