import { contextBridge, ipcRenderer } from 'electron';
import { createPlayDeckApi } from '@preload/api';

const playDeckApi = createPlayDeckApi((channel, payload) => ipcRenderer.invoke(channel, payload));

contextBridge.exposeInMainWorld('playdeck', playDeckApi);
