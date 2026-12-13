import { app, BrowserWindow } from 'electron';
import { StartupCoordinator } from '@main/app/startupCoordinator';
import { registerAppIpcHandlers } from '@main/ipc/handlers/appIpcHandlers';
import { createMainWindow } from '@main/window/createMainWindow';

let startupCoordinator: StartupCoordinator | null = null;

app.whenReady().then(() => {
  startupCoordinator = new StartupCoordinator({
    userDataPath: app.getPath('userData')
  });
  startupCoordinator.initialize();

  registerAppIpcHandlers({
    getBootstrapStatus: () => startupCoordinator?.getStatus() ?? { ready: false, fatalError: null }
  });

  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('will-quit', () => {
  startupCoordinator?.shutdown();
  startupCoordinator = null;
});
