const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  printReceipt: (options) => ipcRenderer.send('print-receipt', options),
  openExternal: (url) => ipcRenderer.send('open-external', url),
  getApiUrl: () => ipcRenderer.sendSync('get-api-url'),
  isElectron: true,
  platform: process.platform,
  version: process.versions.electron
});
