const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('plainTerminal', {
  onQuitRequest: callback => { ipcRenderer.on('app:confirm-quit', () => callback()); },
  onWindowShape: callback => { ipcRenderer.on('app:window-shape', (_event, square) => callback(square)); },
  onWindowState: callback => { ipcRenderer.on('app:window-state', (_event, maximized) => callback(maximized)); },
  controlWindow: action => { if (['minimize', 'toggle-maximize', 'close'].includes(action)) ipcRenderer.send('window:control', action); },
  respondToQuit: approved => ipcRenderer.send('app:quit-response', approved),
  setLanguage: language => ipcRenderer.send('app:language', language),
  startup: () => ipcRenderer.invoke('app:startup'),
  openAdministrator: profile => ipcRenderer.invoke('app:open-administrator', profile),
  createSession: options => ipcRenderer.invoke('session:create', options),
  write: (id, data) => ipcRenderer.send('session:input', { id, data }),
  resize: (id, cols, rows) => ipcRenderer.send('session:resize', { id, cols, rows }),
  close: id => ipcRenderer.send('session:close', { id }),
  listShells: () => ipcRenderer.invoke('shell:list'),
  platform: () => ipcRenderer.invoke('app:platform'),
  readClipboard: () => ipcRenderer.invoke('clipboard:read'),
  writeClipboard: text => ipcRenderer.send('clipboard:write', text),
  onData: callback => { const listener = (_event, value) => callback(value); ipcRenderer.on('pty:data', listener); return () => ipcRenderer.removeListener('pty:data', listener); },
  onExit: callback => { const listener = (_event, value) => callback(value); ipcRenderer.on('pty:exit', listener); return () => ipcRenderer.removeListener('pty:exit', listener); }
});
