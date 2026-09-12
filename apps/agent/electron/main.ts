import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'path';
import { LocalAgentApplication } from '../src/main';

let mainWindow: BrowserWindow | null = null;
let agentApp: LocalAgentApplication | null = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1024,
    height: 768,
    title: 'Photobooth Hardware Agent v2.0',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  mainWindow.loadURL('http://localhost:3000/booth/setup');

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  agentApp = new LocalAgentApplication();
  await agentApp.start();

  createWindow();

  ipcMain.handle('camera:list', async () => {
    return agentApp?.getCameraManager().listAllDevices();
  });

  ipcMain.handle('printer:list', async () => {
    return agentApp?.getPrinterManager().discoverPrinters();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    agentApp?.stop();
    app.quit();
  }
});
