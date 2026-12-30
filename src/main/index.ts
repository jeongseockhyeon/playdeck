import { app, BrowserWindow } from 'electron';
import { StartupCoordinator } from '@main/app/startupCoordinator';
import { BackgroundTaskCoordinator } from '@main/application/background/backgroundTaskCoordinator';
import { DiscoverySessionService } from '@main/application/discovery/discoverySessionService';
import { GameLaunchService } from '@main/application/launch/gameLaunchService';
import { DiscoverySyncService } from '@main/application/library/discoverySyncService';
import { LibraryService } from '@main/application/library/libraryService';
import { ManualRegistrationService } from '@main/application/library/manualRegistrationService';
import { DiscoverySettingsService } from '@main/application/settings/discoverySettingsService';
import { registerAppIpcHandlers } from '@main/ipc/handlers/appIpcHandlers';
import { registerDialogIpcHandlers } from '@main/ipc/handlers/dialogIpcHandlers';
import { registerLaunchIpcHandlers } from '@main/ipc/handlers/launchIpcHandlers';
import { registerLibraryIpcHandlers } from '@main/ipc/handlers/libraryIpcHandlers';
import { registerSettingsIpcHandlers } from '@main/ipc/handlers/settingsIpcHandlers';
import { createMainWindow } from '@main/window/createMainWindow';

let startupCoordinator: StartupCoordinator | null = null;
let backgroundTaskCoordinator: BackgroundTaskCoordinator | null = null;

app.whenReady().then(() => {
  startupCoordinator = new StartupCoordinator({
    userDataPath: app.getPath('userData')
  });
  const bootstrapStatus = startupCoordinator.initialize();

  backgroundTaskCoordinator = new BackgroundTaskCoordinator();

  registerAppIpcHandlers({
    getBootstrapStatus: () => startupCoordinator?.getStatus() ?? { ready: false, fatalError: null }
  });
  registerDialogIpcHandlers();

  const dbManager = startupCoordinator.getDatabaseManager();
  if (bootstrapStatus.ready && dbManager) {
    const libraryService = new LibraryService(dbManager);
    const manualRegistrationService = new ManualRegistrationService(dbManager);
    const discoverySyncService = new DiscoverySyncService(dbManager);
    const discoverySettingsService = new DiscoverySettingsService(dbManager);
    const discoverySessionService = new DiscoverySessionService({
      taskCoordinator: backgroundTaskCoordinator,
      syncService: discoverySyncService,
      getDiscoveryPayload: () => discoverySettingsService.toWorkerPayload()
    });

    const gameLaunchService = new GameLaunchService({ dbManager });

    registerLibraryIpcHandlers({
      libraryService,
      manualRegistrationService,
      discoverySyncService,
      discoverySessionService
    });

    registerLaunchIpcHandlers({ gameLaunchService });
    registerSettingsIpcHandlers({ discoverySettingsService });
  }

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
  void backgroundTaskCoordinator?.shutdownAll();
  backgroundTaskCoordinator = null;
  startupCoordinator?.shutdown();
  startupCoordinator = null;
});
