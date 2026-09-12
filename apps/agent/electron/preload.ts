import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('photoboothAgent', {
  listCameras: () => ipcRenderer.invoke('camera:list'),
  listPrinters: () => ipcRenderer.invoke('printer:list'),
  onStatusChange: (callback: (status: unknown) => void) => {
    ipcRenderer.on('agent:status', (_event, value) => callback(value));
  }
});
