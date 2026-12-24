const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('plainTerminal', {
  createSession: options => ipcRenderer.invoke('session:create', options),
  write: (id, data) => ipcRenderer.send('session:input', { id, data }),
  resize: (id, cols, rows) => ipcRenderer.send('session:resize', { id, cols, rows }),
  close: id => ipcRenderer.send('session:close', { id }),
  listShells: () => ipcRenderer.invoke('shell:list'),
  platform: () => ipcRenderer.invoke('app:platform'),
  onData: callback => { const listener = (_event, value) => callback(value); ipcRenderer.on('pty:data', listener); return () => ipcRenderer.removeListener('pty:data', listener); },
  onExit: callback => { const listener = (_event, value) => callback(value); ipcRenderer.on('pty:exit', listener); return () => ipcRenderer.removeListener('pty:exit', listener); }
});
