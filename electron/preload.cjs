const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  setMode: (mode) => ipcRenderer.invoke('window:set-mode', mode),
  setBarOptions: (opts) => ipcRenderer.invoke('window:set-bar-options', opts),
  setClickThrough: (enabled) => ipcRenderer.invoke('window:set-click-through', enabled),
  getDisplays: () => ipcRenderer.invoke('window:get-displays'),
  onClickThroughChanged: (cb) => {
    const handler = (_event, enabled) => cb(Boolean(enabled));
    ipcRenderer.on('window:click-through-changed', handler);
    return () => ipcRenderer.removeListener('window:click-through-changed', handler);
  },
  minimize: () => ipcRenderer.invoke('window:minimize'),
  toggleMaximize: () => ipcRenderer.invoke('window:toggle-maximize'),
  hideToTray: () => ipcRenderer.invoke('window:hide-to-tray'),
  close: () => ipcRenderer.invoke('window:close'),
  toggleVisibility: () => ipcRenderer.invoke('window:toggle-visibility'),
  writeSaveFile: (jsonString) => ipcRenderer.invoke('save:write', jsonString),
  readSaveFile: () => ipcRenderer.invoke('save:read'),
  openSaveFolder: () => ipcRenderer.invoke('save:open-folder'),
  unlockSteamAchievement: (achId) => ipcRenderer.invoke('steam:unlock-achievement', achId),
  getSteamStatus: () => ipcRenderer.invoke('steam:status'),
});
