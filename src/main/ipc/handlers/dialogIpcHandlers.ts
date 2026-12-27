import { BrowserWindow, dialog, type OpenDialogOptions } from 'electron';
import { registerIpcHandler, type IpcRegistrar } from '@main/ipc/registerIpcHandler';
import { IPC_CHANNELS } from '@shared/ipc/channels';
import {
  PickFileDialogSchema,
  type PickFileDialogInput,
  type PickFileDialogResultDto
} from '@shared/ipc/contracts';

export type FilePickerFn = (input: PickFileDialogInput) => Promise<PickFileDialogResultDto>;

export interface DialogIpcHandlersOptions {
  pickFile?: FilePickerFn;
  registrar?: IpcRegistrar;
}

function buildOpenDialogOptions(input: PickFileDialogInput): OpenDialogOptions {
  if (input.kind === 'directory') {
    return {
      title: input.title ?? 'Select Directory',
      defaultPath: input.defaultPath,
      properties: ['openDirectory']
    };
  }

  if (input.kind === 'image') {
    return {
      title: input.title ?? 'Select Artwork Image',
      defaultPath: input.defaultPath,
      properties: ['openFile'],
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'ico'] }]
    };
  }

  return {
    title: input.title ?? 'Select Game Executable',
    defaultPath: input.defaultPath,
    properties: ['openFile'],
    filters: [
      { name: 'Executables', extensions: ['exe', 'bat', 'cmd', 'lnk'] },
      { name: 'All Files', extensions: ['*'] }
    ]
  };
}

async function defaultPickFile(input: PickFileDialogInput): Promise<PickFileDialogResultDto> {
  const options = buildOpenDialogOptions(input);
  const focusedWindow = BrowserWindow.getFocusedWindow();
  const result = focusedWindow
    ? await dialog.showOpenDialog(focusedWindow, options)
    : await dialog.showOpenDialog(options);

  return {
    canceled: result.canceled,
    filePath: result.canceled ? null : (result.filePaths[0] ?? null)
  };
}

/**
 * Registers typed, Zod-validated allowlist IPC handlers for native file/directory pickers.
 */
export function registerDialogIpcHandlers(options: DialogIpcHandlersOptions = {}): void {
  const { pickFile = defaultPickFile, registrar } = options;

  registerIpcHandler({
    channel: IPC_CHANNELS.DIALOG_PICK_FILE,
    schema: PickFileDialogSchema,
    registrar,
    handler: (input) => pickFile(input)
  });
}
