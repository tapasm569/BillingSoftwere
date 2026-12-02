const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('posAPI', {
  isDesktop: true,
  googleSignIn: () => ipcRenderer.invoke('google-signin'),
  lookupGstin: (payload) => ipcRenderer.invoke('lookup-gstin', payload),
  silentPrint: (options) => ipcRenderer.invoke('silent-print', options || {}),
  saveBackup: (jsonString) => ipcRenderer.invoke('save-backup', jsonString),
  getAppInfo: () => ipcRenderer.invoke('get-app-info')
});
