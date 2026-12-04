const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('posAPI', {
  isSalespersonApp: () => ipcRenderer.invoke('is-salesperson-app'),
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),
  checkAppUpdate: () => ipcRenderer.invoke('check-app-update'),
  downloadAppUpdate: (payload) => ipcRenderer.invoke('download-app-update', payload),
  openExternalUrl: (urlStr) => ipcRenderer.invoke('open-external-url', urlStr),
  exportGstCaBundle: (payload) => ipcRenderer.invoke('export-gst-ca-bundle', payload),
  googleSignIn: () => ipcRenderer.invoke('google-signin'),
  lookupGstin: (payload) => ipcRenderer.invoke('lookup-gstin', payload),
  gstPortalCaptcha: () => ipcRenderer.invoke('gst-portal-captcha'),
  gstPortalLookup: (payload) => ipcRenderer.invoke('gst-portal-lookup', payload),
  silentPrint: () => ipcRenderer.invoke('silent-print'),
  saveBackup: (jsonText) => ipcRenderer.invoke('save-backup', jsonText)
});
