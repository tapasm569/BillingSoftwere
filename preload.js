const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('posAPI', {
  isSalespersonApp: () => ipcRenderer.invoke('is-salesperson-app'),
  googleSignIn: () => ipcRenderer.invoke('google-signin'),
  lookupGstin: (payload) => ipcRenderer.invoke('lookup-gstin', payload),
  silentPrint: () => ipcRenderer.invoke('silent-print'),
  saveBackup: (jsonText) => ipcRenderer.invoke('save-backup', jsonText)
});
