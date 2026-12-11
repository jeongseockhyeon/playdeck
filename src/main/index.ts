import { app, BrowserWindow } from 'electron';
import { bootstrapDatabase } from '@main/infrastructure/database/bootstrapDatabase';
import type { SqliteDatabaseManager } from '@main/infrastructure/database/sqliteConnection';
import { registerAppIpcHandlers } from '@main/ipc/handlers/appIpcHandlers';
import { createMainWindow } from '@main/window/createMainWindow';

let databaseManager: SqliteDatabaseManager | null = null;

app.whenReady().then(() => {
  const { dbManager } = bootstrapDatabase(app.getPath('userData'));
  databaseManager = dbManager;

  registerAppIpcHandlers();
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('will-quit', () => {
  databaseManager?.close();
  databaseManager = null;
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
