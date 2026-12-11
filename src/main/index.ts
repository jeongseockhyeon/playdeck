import { app, BrowserWindow } from 'electron';
import { registerAppIpcHandlers } from '@main/ipc/handlers/appIpcHandlers';
import { createMainWindow } from '@main/window/createMainWindow';

app.whenReady().then(() => {
  registerAppIpcHandlers();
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
